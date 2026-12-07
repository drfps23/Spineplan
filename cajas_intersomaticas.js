// ============================================================================
// MÓDULO INDEPENDIENTE V4 (cajas_intersomaticas.js): CAJAS INTERSOMÁTICAS PRO
// - NUEVO V4: Panel flotante EN VIVO sobre la radiografía (PC, tablet y celular)
//   con cierre automático del menú lateral en móvil/tablet para ver el cambio en vivo
// - NUEVO V4: Corrección segmentaria y recálculo lumbar 100% blindados en tablet/iPad:
//   * Compatible con WebKit/Safari (clamping seguro de coordenadas en drawImage)
//   * Protege mediciones contra restauración de _basePoints por osteotomia.js
//   * Zona lumbar inteligente que asegura recálculo real de L4-S1 y L1-S1 en cualquier Rx
//   * Arrastre y rotación táctil fluidos (sin que la tablet haga scroll o paneo al mover)
// ============================================================================

(function() {
    try {
        const APPROACH_PRESETS = {
            TLIF: {
                latLenMm: 24, apWidthMm: 20, heightMm: 9, angleDeg: 8,
                gainFactor: 0.65, region: 'lumbar',
                angles: [0, 4, 8, 12],
                defLevel: 'L4-L5'
            },
            ALIF: {
                latLenMm: 30, apWidthMm: 34, heightMm: 12, angleDeg: 15,
                gainFactor: 0.85, region: 'lumbar',
                angles: [8, 12, 15, 20],
                defLevel: 'L5-S1'
            },
            XLIF: {
                latLenMm: 20, apWidthMm: 42, heightMm: 10, angleDeg: 10,
                gainFactor: 0.75, region: 'lumbar',
                angles: [6, 10, 12, 15],
                defLevel: 'L3-L4'
            },
            ACDF: {
                latLenMm: 13, apWidthMm: 15, heightMm: 6, angleDeg: 7,
                gainFactor: 0.75, region: 'cervical',
                angles: [0, 4, 7, 10],
                defLevel: 'C5-C6'
            }
        };

        const LEVELS_LIST = ['C3-C4', 'C4-C5', 'C5-C6', 'C6-C7', 'L1-L2', 'L2-L3', 'L3-L4', 'L4-L5', 'L5-S1'];

        const state = {
            approach: 'ALIF',
            view: 'lateral',        // 'lateral' | 'ap'
            material: 'titanium',   // 'titanium' | 'peek'
            level: 'L5-S1',
            heightMm: 12,
            depthMm: 30,
            angleDeg: 15,
            rotDeg: 0,
            scaleMul: 1.0,
            dir: 1,                 // 1 = anterior derecha, -1 = anterior izquierda (lateral)
            showLabels: true,
            simPct: 0,              // 0–100% corrección segmentaria aplicada
            placing: false,
            floatOpen: false,
            floatCollapsed: false,
            selectedId: null
        };

        window.cageSimActive = false;
        window._preCageBaseResults = null;

        let cageDragState = null;   // { type: 'cageMove'|'cageRot', item, offsetDx, offsetDy }
        let lastPlaceTs = 0;
        let cachedField = null;
        let exportActiveStageImg = null;
        let wasSimActive = false;

        if (typeof I18N !== 'undefined') {
            Object.assign(I18N.en, {
                mod_7c_cage: "7C. Interbody Cages (ALIF / TLIF / XLIF)",
                cage_sub: "Compact Anatomy & Live Segmental Recalculation",
                cage_btn_lat: "🧱 Place Cage (Lateral)",
                cage_btn_ap: "🧱 Place Cage (AP)",
                cage_btn_stop: "✅ Stop Placing",
                cage_btn_panel: "📐 Live Correction Panel (On Screen)",
                cage_mat_ti: "3D Titanium",
                cage_mat_peek: "PEEK (Markers)",
                cage_lvl_lbl: "Disc Level:",
                cage_ang_lbl: "Lordosis (°):",
                cage_h_lbl: "Height:",
                cage_w_lbl: "Depth / Width:",
                cage_scale_lbl: "Visual Size:",
                cage_rot_lbl: "Tilt / Rotation:",
                cage_lbl_chk: "Show labels",
                cage_proj_hdr: "Segmental Correction (Live Angles)",
                cage_sim_lbl: "Applied Correction:",
                cage_sim_apply: "✅ Apply Correction",
                cage_sim_revert: "↩️ Revert to Original",
                cage_proj_note: "Moves lumbar lines & recalculates angles without harsh cuts",
                cage_del_one: "🗑️ Delete",
                cage_del_all: "Clear All"
            });
            Object.assign(I18N.es, {
                mod_7c_cage: "7C. Cajas Intersomáticas (ALIF / TLIF / XLIF)",
                cage_sub: "Tamaño Compacto y Recálculo Lumbar en Vivo",
                cage_btn_lat: "🧱 Colocar Caja (Lateral)",
                cage_btn_ap: "🧱 Colocar Caja (AP)",
                cage_btn_stop: "✅ Terminar Colocación",
                cage_btn_panel: "📐 Panel en Vivo (Corrección en Pantalla)",
                cage_mat_ti: "Titanio 3D",
                cage_mat_peek: "PEEK (Pines Rx)",
                cage_lvl_lbl: "Nivel Discal:",
                cage_ang_lbl: "Lordosis (°):",
                cage_h_lbl: "Altura:",
                cage_w_lbl: "Profund. / Ancho:",
                cage_scale_lbl: "Tamaño visual:",
                cage_rot_lbl: "Inclinación:",
                cage_lbl_chk: "Mostrar etiquetas",
                cage_proj_hdr: "Corrección Segmentaria (Mediciones en Vivo)",
                cage_sim_lbl: "Nivel de Corrección:",
                cage_sim_apply: "✅ Aplicar Corrección",
                cage_sim_revert: "↩️ Quitar Corrección",
                cage_proj_note: "Mueve líneas lumbares y recalcula ángulos sin corte brusco",
                cage_del_one: "🗑️ Borrar",
                cage_del_all: "Limpiar"
            });
        }

        function isEsLang() {
            try {
                if (typeof currentLang === 'string') return currentLang.toLowerCase().startsWith('es');
                if (window.__spLang) return window.__spLang === 'es';
            } catch (e) {}
            return false;
        }

        function tr(key, fallback) {
            if (typeof t === 'function') {
                const v = t(key);
                if (v && v !== key) return v;
            }
            return fallback;
        }

        function isTouchLike() {
            return ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
        }

        // Cierra el cajón lateral solo si está superpuesto sobre la radiografía (móvil/tablet)
        function closeOverlaySidebarIfOpen() {
            try {
                if (window.innerWidth >= 1100) return;
                const sidebar = document.querySelector('aside, #sidebar, #left-sidebar, #tools-sidebar, #tool-panel');
                if (!sidebar) return;
                const st = window.getComputedStyle(sidebar);
                const r = sidebar.getBoundingClientRect();
                const isOverlapping = (st.position === 'fixed' || st.position === 'absolute') &&
                                      st.display !== 'none' &&
                                      st.visibility !== 'hidden' &&
                                      r.width > 120 && r.right > 60 && r.left >= -20;
                if (!isOverlapping) return;

                if (typeof window.closeSidebar === 'function') {
                    window.closeSidebar();
                    return;
                }
                const backdrop = document.querySelector('#sidebar-backdrop, #mobile-backdrop, .sidebar-backdrop, [id*="backdrop"]');
                if (backdrop && window.getComputedStyle(backdrop).display !== 'none') {
                    backdrop.click();
                    return;
                }
                const menuBtn = document.querySelector('#mobile-menu-btn, #btn-menu, #toggle-sidebar, header button[onclick*="sidebar" i], header button[onclick*="menu" i]');
                if (menuBtn) {
                    menuBtn.click();
                    return;
                }
                const headerBtns = Array.from(document.querySelectorAll('header button'));
                const hamburger = headerBtns.find(b => /[☰≡]/.test((b.textContent || '').trim()));
                if (hamburger) {
                    hamburger.click();
                    return;
                }
                if (typeof window.toggleSidebar === 'function') {
                    window.toggleSidebar();
                }
            } catch (e) {}
        }

        window._spCloseMobileDrawer = closeOverlaySidebarIfOpen;

        function getCages(measList) {
            const list = measList || (typeof measurements !== 'undefined' ? measurements : []);
            return Array.isArray(list) ? list.filter(m => m && m.type === 'cage') : [];
        }

        function getLateralActiveCages(measList) {
            return getCages(measList).filter(c => c.view !== 'ap' && (Number(c.angleDeg) || 0) > 0);
        }

        function getSelectedCage() {
            const list = getCages();
            if (!list.length) return null;
            return list.find(c => c.id === state.selectedId) || list[list.length - 1];
        }

        function getImgDims(img) {
            if (!img) return { w: 1000, h: 1200 };
            return {
                w: img.naturalWidth || img.width || 1000,
                h: img.naturalHeight || img.height || 1200
            };
        }

        function mmToPx(mm, stageCm, scaleMul, refHeightFallback) {
            const mul = (typeof scaleMul === 'number' && scaleMul > 0) ? scaleMul : 1.0;
            if (stageCm && stageCm > 0) {
                return ((mm / 10) / stageCm) * mul;
            }
            const imgH = (typeof bgImage !== 'undefined' && bgImage) ? getImgDims(bgImage).h : (refHeightFallback || 1200);
            const pxPerMm = imgH / 920;
            return mm * pxPerMm * mul;
        }

        function smoothstep(t) {
            const c = Math.max(0, Math.min(1, t));
            return c * c * (3 - 2 * c);
        }

        // ====================================================================
        // 1. CAMPO BIOMECÁNICO CONTINUO (IDÉNTICO PARA IMAGEN Y MEDICIONES)
        // ====================================================================
        function findLumbarSpanAboveCages(measList, lowestCageY, imgH) {
            // Detecta hasta qué altura llegan las mediciones lumbares (L1-S1 / L4-S1) para asegurar 100% de lordosis en toda la zona lumbar
            let minLumbarY = lowestCageY - imgH * 0.36;
            if (Array.isArray(measList)) {
                measList.forEach(m => {
                    if (!m || !Array.isArray(m.points)) return;
                    const label = `${m.type || ''} ${m.title || ''} ${m.subType || ''}`.toLowerCase();
                    if (/l1|l4|ll|lordos/.test(label)) {
                        m.points.forEach(p => {
                            if (p && typeof p.y === 'number' && p.y < lowestCageY && (lowestCageY - p.y) < imgH * 0.72) {
                                if (p.y < minLumbarY) minLumbarY = p.y - imgH * 0.02;
                            }
                        });
                    }
                });
            }
            return Math.max(imgH * 0.34, Math.min(imgH * 0.72, lowestCageY - minLumbarY));
        }

        function buildCageDeformationField(imgH, stageCm, measList) {
            const alpha = (state.simPct || 0) / 100;
            if (alpha <= 0 || window.ostSimActive) return null;

            const latCages = getLateralActiveCages(measList);
            if (!latCages.length) return null;

            const H = Math.max(100, imgH || 1200);
            const cages = latCages.slice().sort((a, b) => b.y - a.y);
            const dynamicLumbarConstZone = findLumbarSpanAboveCages(measList, cages[0].y, H);

            let xpSum = 0;
            const cageParams = cages.map(c => {
                const preset = APPROACH_PRESETS[c.approach] || APPROACH_PRESETS.TLIF;
                const hPx = mmToPx(c.heightMm || 10, stageCm, c.scaleMul || 1.0, H);
                const wPx = mmToPx(c.depthMm || 26, stageCm, c.scaleMul || 1.0, H);
                const dir = c.dir || 1;
                const netRad = ((Number(c.angleDeg) || 0) * preset.gainFactor * alpha * Math.PI) / 180;
                const phi = -dir * netRad;
                const hRamp = Math.max(hPx * 1.1, H * 0.016);
                const yBot = c.y + hPx * 0.10;
                const yTop = yBot - hRamp;
                const isCerv = (c.approach === 'ACDF' || String(c.level || '').toUpperCase().startsWith('C'));
                const constZone = isCerv ? (H * 0.22) : dynamicLumbarConstZone;
                const taperZone = H * (isCerv ? 0.18 : 0.34);

                xpSum += (c.x - dir * wPx * 0.25);
                return { c, phi, hRamp, yBot, yTop, constZone, taperZone };
            });

            const xp = xpSum / cageParams.length;

            function psiAt(y) {
                let total = 0;
                for (let i = 0; i < cageParams.length; i++) {
                    const p = cageParams[i];
                    if (Math.abs(p.phi) < 1e-6) continue;
                    if (y >= p.yBot) continue;
                    if (y > p.yTop) {
                        const t = (p.yBot - y) / p.hRamp;
                        total += p.phi * smoothstep(t);
                    } else {
                        const sAbove = p.yTop - y;
                        if (sAbove <= p.constZone) {
                            total += p.phi;
                        } else {
                            const u = smoothstep((sAbove - p.constZone) / p.taperZone);
                            total += p.phi * (1 - 0.65 * u);
                        }
                    }
                }
                return total;
            }

            const N = 240;
            const step = H / N;
            const psiArr = new Float64Array(N + 1);
            const dxArr = new Float64Array(N + 1);
            const dyArr = new Float64Array(N + 1);

            for (let i = N; i >= 0; i--) {
                const y = i * step;
                psiArr[i] = psiAt(y);
                if (i < N) {
                    const psiMid = 0.5 * (psiArr[i] + psiArr[i + 1]);
                    dxArr[i] = dxArr[i + 1] + Math.sin(psiMid) * step;
                    dyArr[i] = dyArr[i + 1] + (1 - Math.cos(psiMid)) * step;
                }
            }

            function sample(y) {
                const yc = Math.max(0, Math.min(H, y));
                const f = yc / step;
                const idx = Math.min(N - 1, Math.floor(f));
                const t = f - idx;
                return {
                    psi: psiArr[idx] + (psiArr[idx + 1] - psiArr[idx]) * t,
                    dx:  dxArr[idx]  + (dxArr[idx + 1]  - dxArr[idx])  * t,
                    dy:  dyArr[idx]  + (dyArr[idx + 1]  - dyArr[idx])  * t
                };
            }

            function transform(x, y) {
                const s = sample(y);
                const u = x - xp;
                const cosP = Math.cos(s.psi);
                const sinP = Math.sin(s.psi);
                return {
                    x: xp + s.dx + u * cosP,
                    y: y + s.dy + u * sinP,
                    psi: s.psi
                };
            }

            function invert(tx, ty) {
                let bx = tx;
                let by = ty;
                for (let k = 0; k < 5; k++) {
                    const fwd = transform(bx, by);
                    bx += (tx - fwd.x);
                    by += (ty - fwd.y);
                }
                return { x: bx, y: by };
            }

            return { xp, H, sample, transform, invert };
        }

        // ====================================================================
        // 2. SINCRONIZACIÓN DE MEDICIONES (PROTEGIDA CONTRA _basePoints DE OSTEOTOMÍA)
        // ====================================================================
        function restoreAllCageBaseMeasurements(measList) {
            if (!Array.isArray(measList)) return;
            measList.forEach(m => {
                if (!m || m.type === 'cage') return;
                if (Array.isArray(m._cageBasePoints)) {
                    m.points = m._cageBasePoints.map(p => ({ x: p.x, y: p.y }));
                    if (Array.isArray(m._cageOrigOstBase)) {
                        m._basePoints = m._cageOrigOstBase.map(p => ({ x: p.x, y: p.y }));
                        delete m._cageOrigOstBase;
                    } else if (Array.isArray(m._basePoints) && m._basePoints.length === m.points.length) {
                        m._basePoints = m.points.map(p => ({ x: p.x, y: p.y }));
                    }
                    delete m._cageBasePoints;
                }
                if (m._cageBaseTextPos) {
                    m.textPos = { x: m._cageBaseTextPos.x, y: m._cageBaseTextPos.y };
                    delete m._cageBaseTextPos;
                }
                if (Array.isArray(m._cageBaseScrewVecs)) {
                    m.screwVecs = m._cageBaseScrewVecs.map(v => v ? { dx: v.dx, dy: v.dy } : null);
                    delete m._cageBaseScrewVecs;
                }
            });
            window.cageSimActive = false;
            window._preCageBaseResults = null;
            wasSimActive = false;
            cachedField = null;
        }

        function applyCageKinematics(measList, imgH) {
            if (!Array.isArray(measList)) return;

            const field = buildCageDeformationField(imgH, window.cmPerPx, measList);
            cachedField = field;

            if (!field) {
                if (wasSimActive) restoreAllCageBaseMeasurements(measList);
                return;
            }

            if (!wasSimActive) {
                try {
                    window._preCageBaseResults = JSON.parse(JSON.stringify(window.currentResults || {}));
                } catch (e) {
                    window._preCageBaseResults = Object.assign({}, window.currentResults || {});
                }
            }

            const activeDrag = (typeof dragObj !== 'undefined' && dragObj && dragObj.item) ? dragObj : null;
            if (activeDrag && activeDrag.item.type !== 'cage') {
                const it = activeDrag.item;
                if (activeDrag.type === 'point' && Array.isArray(it._cageBasePoints) && it.points && it.points[activeDrag.index]) {
                    const inv = field.invert(it.points[activeDrag.index].x, it.points[activeDrag.index].y);
                    it._cageBasePoints[activeDrag.index] = { x: inv.x, y: inv.y };
                } else if (activeDrag.type === 'text' && it._cageBaseTextPos && it.textPos) {
                    const inv = field.invert(it.textPos.x, it.textPos.y);
                    it._cageBaseTextPos = { x: inv.x, y: inv.y };
                }
            }

            const curDrawing = (typeof currentMeasurement !== 'undefined') ? currentMeasurement : null;

            measList.forEach(m => {
                if (!m || m.type === 'cage' || m.type === 'osteotomy') return;
                if (m === curDrawing) return;
                if (!Array.isArray(m.points) || !m.points.length) return;

                if (!Array.isArray(m._cageBasePoints) || m._cageBasePoints.length !== m.points.length) {
                    if (wasSimActive) {
                        m._cageBasePoints = m.points.map(p => field.invert(p.x, p.y));
                    } else {
                        m._cageBasePoints = m.points.map(p => ({ x: p.x, y: p.y }));
                    }
                    if (Array.isArray(m._basePoints)) {
                        m._cageOrigOstBase = m._basePoints.map(p => ({ x: p.x, y: p.y }));
                    }
                }
                if (m.textPos && !m._cageBaseTextPos) {
                    m._cageBaseTextPos = wasSimActive
                        ? field.invert(m.textPos.x, m.textPos.y)
                        : { x: m.textPos.x, y: m.textPos.y };
                }
                if (m.type === 'rod' && m.subType !== 'coronal' && Array.isArray(m.screwVecs)) {
                    if (!Array.isArray(m._cageBaseScrewVecs) || m._cageBaseScrewVecs.length !== m.screwVecs.length) {
                        m._cageBaseScrewVecs = m.screwVecs.map(v => v ? { dx: v.dx, dy: v.dy } : null);
                    }
                }

                for (let i = 0; i < m._cageBasePoints.length; i++) {
                    const bp = m._cageBasePoints[i];
                    const trPt = field.transform(bp.x, bp.y);
                    m.points[i] = { x: trPt.x, y: trPt.y };

                    if (m.type === 'rod' && m.subType !== 'coronal' && Array.isArray(m._cageBaseScrewVecs) && m._cageBaseScrewVecs[i]) {
                        const bv = m._cageBaseScrewVecs[i];
                        const c = Math.cos(trPt.psi);
                        const s = Math.sin(trPt.psi);
                        m.screwVecs[i] = {
                            dx: bv.dx * c - bv.dy * s,
                            dy: bv.dx * s + bv.dy * c
                        };
                    }
                }

                // Sincronizar _basePoints mientras cageSimActive está activo para que osteotomia.js no revierta m.points
                if (!window.ostSimActive && Array.isArray(m._basePoints) && m._basePoints.length === m.points.length) {
                    m._basePoints = m.points.map(p => ({ x: p.x, y: p.y }));
                }

                if (m._cageBaseTextPos) {
                    const trTxt = field.transform(m._cageBaseTextPos.x, m._cageBaseTextPos.y);
                    m.textPos = { x: trTxt.x, y: trTxt.y };
                }
            });

            window.cageSimActive = true;
            wasSimActive = true;
        }

        // ====================================================================
        // 3. INTERCEPTOR DE IMAGEN (SAFARI / iPadOS / ANDROID SAFE)
        // ====================================================================
        const prevCageDrawImage = CanvasRenderingContext2D.prototype.drawImage;
        CanvasRenderingContext2D.prototype.drawImage = function(img, x, y) {
            const isTargetLive = (typeof bgImage !== 'undefined' && img === bgImage && typeof ctx !== 'undefined' && this === ctx);
            const isTargetExport = (exportActiveStageImg && img === exportActiveStageImg);

            if (
                (arguments.length === 3 || arguments.length === 5) && x === 0 && y === 0 &&
                (isTargetLive || isTargetExport) &&
                cachedField && state.simPct > 0 && !window.ostSimActive
            ) {
                const dims = getImgDims(img);
                const iw = dims.w;
                const ih = dims.h;
                if (iw > 10 && ih > 10) {
                    const dstW = (arguments.length === 5 && arguments[3] > 0) ? arguments[3] : (img.width || iw);
                    const dstH = (arguments.length === 5 && arguments[4] > 0) ? arguments[4] : (img.height || ih);
                    const scaleX = dstW / iw;
                    const scaleY = dstH / ih;

                    const field = cachedField;
                    const strips = 120;
                    const stripH = dstH / strips;

                    for (let i = 0; i < strips; i++) {
                        const sy = i * stripH;
                        const midY = sy + stripH / 2;
                        const sMid = field.sample(midY);
                        const sPrev = field.sample(Math.max(0, sy));
                        const sNext = field.sample(Math.min(dstH, sy + stripH));
                        const dPsi = Math.abs(sNext.psi - sPrev.psi);

                        const padHalf = Math.min(24, Math.max(1.0, dPsi * dstW * 0.45));
                        const dstTop = Math.max(0, sy - padHalf);
                        const dstBot = Math.min(dstH, sy + stripH + padHalf);
                        const sliceDstH = dstBot - dstTop;
                        if (sliceDstH < 0.5) continue;

                        // Clamping estricto en espacio natural de imagen (evita IndexSizeError en iPad/Safari)
                        const srcY = Math.max(0, Math.min(ih - 1, dstTop / scaleY));
                        const srcBot = Math.max(srcY + 1, Math.min(ih, dstBot / scaleY));
                        const srcH = srcBot - srcY;
                        if (srcH < 0.5) continue;

                        const localTopY = (srcY * scaleY) - midY;
                        const drawSliceH = srcH * scaleY;

                        this.save();
                        this.translate(field.xp + sMid.dx, midY + sMid.dy);
                        this.rotate(sMid.psi);
                        prevCageDrawImage.call(
                            this, img,
                            0, srcY, iw, srcH,
                            -field.xp, localTopY, iw * scaleX, drawSliceH
                        );
                        this.restore();
                    }
                    return;
                }
            }
            return prevCageDrawImage.apply(this, arguments);
        };

        // ====================================================================
        // 4. RESULTADOS EN VIVO (SINCRONIZADOS EN PANEL FLOTANTE Y BARRA 7C)
        // ====================================================================
        function computeEstimatedSummary(measList) {
            const cages = getCages(measList);
            const factorSim = state.simPct > 0 ? (state.simPct / 100) : 1;
            let nomLum = 0, netLum = 0, nomCerv = 0, netCerv = 0;
            cages.forEach(c => {
                const preset = APPROACH_PRESETS[c.approach] || APPROACH_PRESETS.TLIF;
                const ang = Number(c.angleDeg) || 0;
                const net = ang * preset.gainFactor * factorSim;
                const lvl = String(c.level || '').toUpperCase();
                if (c.approach === 'ACDF' || lvl.startsWith('C')) {
                    nomCerv += ang; netCerv += net;
                } else {
                    nomLum += ang; netLum += net;
                }
            });
            return {
                count: cages.length,
                nomLum: Math.round(nomLum),
                netLum: Math.round(netLum * 10) / 10,
                nomCerv: Math.round(nomCerv),
                netCerv: Math.round(netCerv * 10) / 10
            };
        }

        function fmtNum(v, unit) {
            if (typeof v !== 'number' || isNaN(v)) return null;
            const n = (typeof fmtInt === 'function') ? fmtInt(v) : Math.round(v);
            return `${n}${unit || ''}`;
        }

        function buildProjectionHtml() {
            const est = computeEstimatedSummary();
            const isEs = isEsLang();

            if (est.count === 0) {
                return `<div class="text-[10px] text-gray-500 italic">${isEs ? 'Coloca una caja en el disco y pulsa "✅ Aplicar Corrección".' : 'Place a cage in a disc space and click "✅ Apply Correction".'}</div>`;
            }

            const lines = [];
            if (est.nomLum > 0) {
                lines.push(`<div class="flex justify-between"><span>${isEs ? 'Cuña lumbar (est.):' : 'Lumbar wedge (est.):'}</span><strong class="text-amber-300">+${est.nomLum}° (+${est.netLum.toFixed(1)}°)</strong></div>`);
            }
            if (est.nomCerv > 0) {
                lines.push(`<div class="flex justify-between"><span>${isEs ? 'Cuña cervical (est.):' : 'Cervical wedge (est.):'}</span><strong class="text-cyan-300">+${est.nomCerv}° (+${est.netCerv.toFixed(1)}°)</strong></div>`);
            }

            if (window.cageSimActive && window._preCageBaseResults && window.currentResults) {
                const base = window._preCageBaseResults;
                const live = window.currentResults;
                const trackKeys = [
                    { k: 'L4-S1', lbl: 'L4-S1', u: '°' },
                    { k: 'L1-S1', lbl: 'L1-S1 (LL)', u: '°' },
                    { k: 'L1-PA', lbl: 'L1-PA', u: '°' },
                    { k: 'T4-PA', lbl: 'T4-PA', u: '°' },
                    { k: 'GT',    lbl: 'Global Tilt', u: '°' },
                    { k: 'C2-C7', lbl: 'C2-C7', u: '°' }
                ];

                let anyLiveRow = false;
                trackKeys.forEach(item => {
                    if (typeof base[item.k] === 'number' && typeof live[item.k] === 'number') {
                        anyLiveRow = true;
                        const bTxt = fmtNum(base[item.k], item.u);
                        const lTxt = fmtNum(live[item.k], item.u);
                        const delta = Math.round(live[item.k] - base[item.k]);
                        const dStr = delta === 0 ? '' : ` (${delta > 0 ? '+' : ''}${delta}${item.u})`;
                        lines.push(`<div class="flex justify-between"><span>${item.lbl}:</span><strong class="text-emerald-300">${bTxt} → ${lTxt}<span class="text-sky-300">${dStr}</span></strong></div>`);
                    }
                });

                if (typeof base['T4-PA'] === 'number' && typeof base['L1-PA'] === 'number' &&
                    typeof live['T4-PA'] === 'number' && typeof live['L1-PA'] === 'number') {
                    anyLiveRow = true;
                    const bMis = Math.round(base['T4-PA'] - base['L1-PA']);
                    const lMis = Math.round(live['T4-PA'] - live['L1-PA']);
                    lines.push(`<div class="flex justify-between"><span>Mismatch (T4-L1):</span><strong class="text-emerald-300">${bMis}° → ${lMis}°</strong></div>`);
                }

                if (base['SVA'] !== undefined && live['SVA'] !== undefined) {
                    anyLiveRow = true;
                    lines.push(`<div class="flex justify-between"><span>SVA:</span><strong class="text-emerald-300">${base['SVA']} → ${live['SVA']}</strong></div>`);
                }

                if (!anyLiveRow) {
                    lines.push(`<div class="text-[9.5px] text-sky-300/90 pt-0.5">${isEs ? '💡 Mide L1-S1, L4-S1 o L1-PA para ver aquí su recálculo en vivo.' : '💡 Measure L1-S1, L4-S1, or L1-PA to see live angles here.'}</div>`);
                }
            } else {
                lines.push(`<div class="text-[9.5px] text-amber-200/85 pt-0.5">${isEs ? 'Pulsa "✅ Aplicar Corrección" para actualizar mediciones y Rx.' : 'Click "✅ Apply Correction" to update measurements & X-ray.'}</div>`);
            }

            return lines.join('');
        }

        function updateProjectionUI() {
            const html = buildProjectionHtml();
            const sideBox = document.getElementById('cage-proj-body');
            if (sideBox) sideBox.innerHTML = html;
            const floatBox = document.getElementById('cage-fl-proj');
            if (floatBox) floatBox.innerHTML = html;
        }

        // ====================================================================
        // 5. RENDERIZADO COMPACTO Y REALISTA DE LA CAJA (LATERAL Y AP)
        // ====================================================================
        function getCageVisualPose(cage, field) {
            if (!field || cage.view === 'ap') {
                return { x: cage.x, y: cage.y, psi: 0 };
            }
            return field.transform(cage.x, cage.y);
        }

        function getCageHandleWorld(cage, stageCm, sc, imgH, field) {
            const pose = getCageVisualPose(cage, field);
            const wPx = mmToPx(cage.depthMm || 26, stageCm, cage.scaleMul || 1.0, imgH);
            const dir = cage.view === 'lateral' ? (cage.dir || 1) : 1;
            const rad = ((cage.rotDeg || 0) * Math.PI) / 180 + pose.psi;
            const dist = (wPx / 2) + (14 / sc);
            return {
                x: pose.x + Math.cos(rad) * dist * dir,
                y: pose.y + Math.sin(rad) * dist * dir
            };
        }

        function drawInterbodyCage(targetCtx, cage, stageCm, sc, isSelected, isLiveCanvas, imgH, field) {
            const isLat = cage.view !== 'ap';
            const isTi = cage.material !== 'peek';
            const dir = isLat ? (cage.dir || 1) : 1;
            const pose = getCageVisualPose(cage, field);

            const wPx = Math.max(8 / sc, mmToPx(cage.depthMm || 26, stageCm, cage.scaleMul || 1.0, imgH));
            const hPx = Math.max(4 / sc, mmToPx(cage.heightMm || 10, stageCm, cage.scaleMul || 1.0, imgH));
            const halfW = wPx / 2;
            const angDeg = Math.max(0, Math.min(25, Number(cage.angleDeg) || 0));
            const angRad = (angDeg * Math.PI) / 180;

            const deltaH = isLat ? Math.min(hPx * 0.48, Math.tan(angRad / 2) * wPx) : 0;
            const hAnt = (hPx / 2) + deltaH;
            const hPost = Math.max(hPx * 0.22, (hPx / 2) - deltaH);

            const xAnt = halfW * dir;
            const xPost = -halfW * dir;
            const rotRad = ((cage.rotDeg || 0) * Math.PI) / 180 + pose.psi;

            targetCtx.save();
            targetCtx.translate(pose.x, pose.y);
            targetCtx.rotate(rotRad);

            if (isLiveCanvas && isSelected) {
                targetCtx.save();
                targetCtx.shadowColor = '#facc15';
                targetCtx.shadowBlur = 8 / sc;
                targetCtx.strokeStyle = 'rgba(250, 204, 21, 0.80)';
                targetCtx.lineWidth = 1.4 / sc;
                targetCtx.beginPath();
                targetCtx.rect(-halfW - 2.5 / sc, -Math.max(hAnt, hPost) - 2.5 / sc, wPx + 5 / sc, Math.max(hAnt, hPost) * 2 + 5 / sc);
                targetCtx.stroke();
                targetCtx.restore();
            }

            if (isLat) {
                const drawTrapezoidPath = (insetX, insetY) => {
                    const xa = xAnt - dir * insetX;
                    const xp = xPost + dir * insetX;
                    const ha = Math.max(0.8 / sc, hAnt - insetY);
                    const hp = Math.max(0.8 / sc, hPost - insetY);
                    targetCtx.beginPath();
                    targetCtx.moveTo(xp, -hp);
                    targetCtx.lineTo(xa, -ha);
                    targetCtx.lineTo(xa, ha);
                    targetCtx.lineTo(xp, hp);
                    targetCtx.closePath();
                };

                if (isTi) {
                    const grad = targetCtx.createLinearGradient(0, -hAnt, 0, hAnt);
                    grad.addColorStop(0.0, '#475569');
                    grad.addColorStop(0.25, '#cbd5e1');
                    grad.addColorStop(0.50, '#f8fafc');
                    grad.addColorStop(0.75, '#94a3b8');
                    grad.addColorStop(1.0, '#334155');

                    targetCtx.globalAlpha = 0.90;
                    drawTrapezoidPath(0, 0);
                    targetCtx.fillStyle = grad;
                    targetCtx.fill();
                    targetCtx.strokeStyle = '#0f172a';
                    targetCtx.lineWidth = Math.max(0.8 / sc, hPx * 0.08);
                    targetCtx.stroke();

                    drawTrapezoidPath(wPx * 0.22, hPx * 0.24);
                    targetCtx.fillStyle = 'rgba(15, 23, 42, 0.55)';
                    targetCtx.fill();
                    targetCtx.strokeStyle = 'rgba(226, 232, 240, 0.65)';
                    targetCtx.lineWidth = Math.max(0.55 / sc, hPx * 0.05);
                    targetCtx.stroke();

                    targetCtx.beginPath();
                    const xInA = xAnt - dir * (wPx * 0.24);
                    const xInP = xPost + dir * (wPx * 0.24);
                    targetCtx.moveTo(xInP, -(hPost * 0.45));
                    targetCtx.lineTo(xInA, hAnt * 0.45);
                    targetCtx.moveTo(xInP, hPost * 0.45);
                    targetCtx.lineTo(xInA, -(hAnt * 0.45));
                    targetCtx.strokeStyle = 'rgba(203, 213, 225, 0.45)';
                    targetCtx.lineWidth = Math.max(0.5 / sc, hPx * 0.045);
                    targetCtx.stroke();

                    const teeth = Math.max(3, Math.min(7, Math.round(wPx / (4 / sc))));
                    targetCtx.strokeStyle = '#e2e8f0';
                    targetCtx.lineWidth = Math.max(0.6 / sc, hPx * 0.055);
                    for (let i = 1; i < teeth; i++) {
                        const t = i / teeth;
                        const tx = xPost + (xAnt - xPost) * t;
                        const ty = hPost + (hAnt - hPost) * t;
                        targetCtx.beginPath();
                        targetCtx.moveTo(tx, -ty);
                        targetCtx.lineTo(tx - dir * (1.0 / sc), -ty - (1.1 / sc));
                        targetCtx.moveTo(tx, ty);
                        targetCtx.lineTo(tx - dir * (1.0 / sc), ty + (1.1 / sc));
                        targetCtx.stroke();
                    }

                    if (cage.approach === 'ALIF') {
                        targetCtx.beginPath();
                        targetCtx.moveTo(xAnt - dir * (wPx * 0.08), -hAnt * 0.42);
                        targetCtx.lineTo(xAnt - dir * (wPx * 0.34), -hAnt * 1.28);
                        targetCtx.moveTo(xAnt - dir * (wPx * 0.08), hAnt * 0.42);
                        targetCtx.lineTo(xAnt - dir * (wPx * 0.34), hAnt * 1.28);
                        targetCtx.strokeStyle = '#38bdf8';
                        targetCtx.lineWidth = Math.max(1.1 / sc, hPx * 0.10);
                        targetCtx.lineCap = 'round';
                        targetCtx.stroke();
                    }
                } else {
                    targetCtx.globalAlpha = 0.92;
                    drawTrapezoidPath(0, 0);
                    targetCtx.fillStyle = 'rgba(217, 179, 112, 0.22)';
                    targetCtx.fill();
                    targetCtx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
                    targetCtx.lineWidth = Math.max(0.9 / sc, hPx * 0.08);
                    targetCtx.setLineDash([2.5 / sc, 2 / sc]);
                    targetCtx.stroke();
                    targetCtx.setLineDash([]);

                    targetCtx.strokeStyle = '#ffffff';
                    targetCtx.fillStyle = '#ffffff';
                    targetCtx.lineWidth = Math.max(1.2 / sc, hPx * 0.11);
                    targetCtx.lineCap = 'round';

                    const pAx = xAnt - dir * (wPx * 0.14);
                    targetCtx.beginPath();
                    targetCtx.moveTo(pAx, -hAnt * 0.58);
                    targetCtx.lineTo(pAx, hAnt * 0.58);
                    targetCtx.stroke();

                    const pPx = xPost + dir * (wPx * 0.14);
                    targetCtx.beginPath();
                    targetCtx.moveTo(pPx, -hPost * 0.58);
                    targetCtx.lineTo(pPx, hPost * 0.58);
                    targetCtx.stroke();

                    targetCtx.beginPath();
                    targetCtx.arc(0, 0, Math.max(1.3 / sc, hPx * 0.11), 0, 2 * Math.PI);
                    targetCtx.fill();
                }

                if (state.simPct > 0 && angDeg > 0) {
                    const preset = APPROACH_PRESETS[cage.approach] || APPROACH_PRESETS.TLIF;
                    const netDeg = Math.round(angDeg * preset.gainFactor * (state.simPct / 100) * 10) / 10;
                    const arcR = Math.max(wPx * 0.58, 12 / sc);
                    const halfArc = ((netDeg * Math.PI) / 180) * 0.7;
                    targetCtx.save();
                    targetCtx.strokeStyle = '#34d399';
                    targetCtx.lineWidth = 1.25 / sc;
                    targetCtx.beginPath();
                    if (dir > 0) targetCtx.arc(xPost, 0, arcR, -halfArc, halfArc);
                    else targetCtx.arc(xPost, 0, arcR, Math.PI - halfArc, Math.PI + halfArc);
                    targetCtx.stroke();
                    targetCtx.restore();
                }
            } else {
                const rCorn = Math.min(hPx * 0.35, wPx * 0.18);
                const drawRounded = (x, y, w, h, r) => {
                    targetCtx.beginPath();
                    if (targetCtx.roundRect) targetCtx.roundRect(x, y, w, h, r);
                    else targetCtx.rect(x, y, w, h);
                };

                if (isTi) {
                    const grad = targetCtx.createLinearGradient(0, -hPx / 2, 0, hPx / 2);
                    grad.addColorStop(0.0, '#475569');
                    grad.addColorStop(0.3, '#cbd5e1');
                    grad.addColorStop(0.5, '#f8fafc');
                    grad.addColorStop(0.75, '#94a3b8');
                    grad.addColorStop(1.0, '#334155');

                    targetCtx.globalAlpha = 0.90;
                    drawRounded(-halfW, -hPx / 2, wPx, hPx, rCorn);
                    targetCtx.fillStyle = grad;
                    targetCtx.fill();
                    targetCtx.strokeStyle = '#0f172a';
                    targetCtx.lineWidth = Math.max(0.8 / sc, hPx * 0.08);
                    targetCtx.stroke();

                    const dualWin = (cage.approach === 'XLIF' || cage.approach === 'ALIF');
                    targetCtx.fillStyle = 'rgba(15, 23, 42, 0.55)';
                    if (dualWin) {
                        const winW = wPx * 0.28, winH = hPx * 0.46;
                        drawRounded(-wPx * 0.36, -winH / 2, winW, winH, rCorn * 0.4); targetCtx.fill();
                        drawRounded(wPx * 0.08, -winH / 2, winW, winH, rCorn * 0.4); targetCtx.fill();
                    } else {
                        const winW = wPx * 0.46, winH = hPx * 0.46;
                        drawRounded(-winW / 2, -winH / 2, winW, winH, rCorn * 0.4); targetCtx.fill();
                    }
                } else {
                    targetCtx.globalAlpha = 0.92;
                    drawRounded(-halfW, -hPx / 2, wPx, hPx, rCorn);
                    targetCtx.fillStyle = 'rgba(217, 179, 112, 0.22)';
                    targetCtx.fill();
                    targetCtx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
                    targetCtx.lineWidth = Math.max(0.9 / sc, hPx * 0.08);
                    targetCtx.setLineDash([2.5 / sc, 2 / sc]);
                    targetCtx.stroke();
                    targetCtx.setLineDash([]);

                    targetCtx.strokeStyle = '#ffffff';
                    targetCtx.lineWidth = Math.max(1.2 / sc, hPx * 0.11);
                    targetCtx.lineCap = 'round';
                    [-wPx * 0.34, 0, wPx * 0.34].forEach(mx => {
                        targetCtx.beginPath();
                        targetCtx.moveTo(mx, -hPx * 0.32);
                        targetCtx.lineTo(mx, hPx * 0.32);
                        targetCtx.stroke();
                    });
                }
            }

            targetCtx.restore();

            if (isLiveCanvas && isSelected) {
                const hPos = getCageHandleWorld(cage, stageCm, sc, imgH, field);
                targetCtx.save();
                targetCtx.beginPath();
                targetCtx.moveTo(pose.x, pose.y);
                targetCtx.lineTo(hPos.x, hPos.y);
                targetCtx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
                targetCtx.lineWidth = 1.1 / sc;
                targetCtx.setLineDash([2.5 / sc, 2 / sc]);
                targetCtx.stroke();
                targetCtx.setLineDash([]);

                targetCtx.beginPath();
                targetCtx.arc(hPos.x, hPos.y, (isTouchLike() ? 5.2 : 4.0) / sc, 0, 2 * Math.PI);
                targetCtx.fillStyle = '#facc15';
                targetCtx.fill();
                targetCtx.lineWidth = 1.1 / sc;
                targetCtx.strokeStyle = '#0f172a';
                targetCtx.stroke();
                targetCtx.restore();
            }

            if (state.showLabels) {
                const matTag = isTi ? 'Ti' : 'PEEK';
                const preset = APPROACH_PRESETS[cage.approach] || APPROACH_PRESETS.TLIF;
                const gainTxt = (isLat && state.simPct > 0 && angDeg > 0)
                    ? ` → +${(angDeg * preset.gainFactor * (state.simPct / 100)).toFixed(1)}°`
                    : '';
                const lbl = `${cage.approach} ${cage.level || ''} (${cage.heightMm}mm • ${cage.angleDeg}° ${matTag}${gainTxt})`.trim();
                targetCtx.save();
                targetCtx.font = `bold ${9.0 / sc}px sans-serif`;
                targetCtx.textAlign = dir > 0 ? 'left' : 'right';
                targetCtx.textBaseline = 'middle';
                targetCtx.shadowColor = 'rgba(0,0,0,0.95)';
                targetCtx.shadowBlur = 3 / sc;
                targetCtx.fillStyle = (state.simPct > 0 && isLat) ? '#6ee7b7' : (isTi ? '#bae6fd' : '#fde68a');
                const offX = (halfW + (9 / sc)) * dir;
                targetCtx.fillText(lbl, pose.x + offX, pose.y);
                targetCtx.restore();
            }
        }

        function drawAllCages(targetCtx, measList, stageCm, sc, imgH, field) {
            const cages = getCages(measList);
            if (!cages.length) return;
            const isLiveCanvas = (typeof ctx !== 'undefined' && targetCtx === ctx);
            cages.forEach(c => {
                drawInterbodyCage(targetCtx, c, stageCm, sc, c.id === state.selectedId, isLiveCanvas, imgH, field);
            });
        }

        // ====================================================================
        // 6. PANEL FLOTANTE EN VIVO SOBRE LA RADIOGRAFÍA (PC, TABLET Y CELULAR)
        // ====================================================================
        function ensureFloatingCagePanel() {
            let panel = document.getElementById('sp-cage-float-panel');
            if (panel) return panel;

            const container = document.getElementById('canvas-container') || document.body;
            const lvlOpts = LEVELS_LIST.map(l => `<option value="${l}">${l}</option>`).join('');
            const appBtns = ['ALIF', 'TLIF', 'XLIF', 'ACDF'].map(a =>
                `<button type="button" data-cage-fl-app="${a}" class="flex-1 py-0.5 rounded text-[10px] font-bold bg-gray-800 text-gray-300 border border-gray-700">${a}</button>`
            ).join('');

            panel = document.createElement('div');
            panel.id = 'sp-cage-float-panel';
            panel.className = 'hidden absolute top-14 right-2 sm:right-3 bg-gray-950/95 border border-amber-500/85 rounded-xl shadow-2xl z-40 backdrop-blur-md select-none text-xs text-gray-200 overflow-hidden';
            panel.style.width = window.innerWidth < 640 ? '262px' : '295px';
            panel.style.maxWidth = '92vw';

            panel.innerHTML = `
                <div id="sp-cage-fl-hdr" class="flex items-center justify-between gap-2 bg-gray-900 px-3 py-2 border-b border-gray-800 cursor-move">
                    <div class="flex items-center gap-1.5 pointer-events-none">
                        <span>🧱</span>
                        <span id="sp-cage-fl-title" class="font-bold text-amber-300 text-[11.5px]">Caja Intersomática (En Vivo)</span>
                    </div>
                    <div class="flex items-center gap-1">
                        <button type="button" id="sp-cage-fl-min" class="text-gray-300 hover:text-white bg-gray-800 rounded px-1.5 py-0.5 text-[11px] font-bold leading-none">−</button>
                        <button type="button" id="sp-cage-fl-close" class="text-gray-300 hover:text-white bg-gray-800 rounded px-1.5 py-0.5 text-[11px] font-bold leading-none">&times;</button>
                    </div>
                </div>
                <div id="sp-cage-fl-body" class="p-2.5 space-y-2 cursor-default max-h-[72vh] overflow-y-auto">
                    <button type="button" id="cage-fl-sim-btn" class="w-full py-2 px-3 rounded-lg text-xs font-extrabold bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-400 shadow">✅ Aplicar Corrección</button>

                    <div class="space-y-1">
                        <div class="flex justify-between text-[10px]">
                            <span id="cage-fl-sim-lbl" class="text-gray-300">Nivel de Corrección:</span>
                            <span id="cage-fl-sim-val" class="font-bold text-emerald-300">0%</span>
                        </div>
                        <input type="range" id="cage-fl-sim-slider" min="0" max="100" step="5" value="0" class="w-full accent-emerald-400 cursor-pointer">
                    </div>

                    <div id="cage-fl-proj" class="bg-emerald-950/35 border border-emerald-700/50 rounded-lg p-2 text-[10.5px] text-gray-200 space-y-0.5"></div>

                    <div class="border-t border-gray-800 pt-2 space-y-1.5">
                        <div class="flex gap-1">${appBtns}</div>
                        <div class="flex items-center justify-between gap-1.5">
                            <select id="cage-fl-level" class="bg-gray-900 border border-gray-700 rounded px-1.5 py-0.5 text-[10.5px] text-white font-bold">${lvlOpts}</select>
                            <div class="flex items-center gap-1">
                                <button type="button" id="cage-fl-ti" class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-sky-700 text-white">Ti</button>
                                <button type="button" id="cage-fl-peek" class="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-gray-800 text-gray-300">PEEK</button>
                                <button type="button" id="cage-fl-flip" title="Voltear lado anterior / Flip anterior side" class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-gray-800 hover:bg-gray-700 text-amber-300 border border-gray-700">⇄</button>
                            </div>
                        </div>
                        <div id="cage-fl-angles" class="flex gap-1"></div>
                        <div class="grid grid-cols-2 gap-2 pt-0.5">
                            <div>
                                <div class="flex justify-between text-[9.5px] text-gray-400"><span>Alt.</span><span id="cage-fl-h-val" class="text-amber-300 font-bold">12mm</span></div>
                                <input type="range" id="cage-fl-h-slider" min="4" max="18" step="1" value="12" class="w-full accent-amber-400">
                            </div>
                            <div>
                                <div class="flex justify-between text-[9.5px] text-gray-400"><span>Esc.</span><span id="cage-fl-s-val" class="text-indigo-300 font-bold">1.0×</span></div>
                                <input type="range" id="cage-fl-s-slider" min="50" max="150" step="5" value="100" class="w-full accent-indigo-400">
                            </div>
                        </div>
                        <div class="flex justify-between items-center gap-1.5 pt-1">
                            <button type="button" id="cage-fl-add" class="flex-1 bg-amber-700/80 hover:bg-amber-600 text-white font-bold py-1 px-2 rounded text-[10px]">+ Otra Caja</button>
                            <button type="button" id="cage-fl-del" class="bg-red-900/75 hover:bg-red-700 text-red-100 font-bold py-1 px-2 rounded text-[10px]">🗑️</button>
                        </div>
                    </div>
                </div>
            `;

            container.appendChild(panel);

            // Aislamiento total de eventos táctiles/mouse del panel flotante respecto al canvas
            ['mousedown', 'touchstart', 'pointerdown', 'wheel'].forEach(ev => {
                panel.addEventListener(ev, e => e.stopPropagation(), { passive: ev === 'wheel' || ev === 'touchstart' });
            });

            // Arrastre limpio desde cabecera (PC, tablet y celular)
            const hdr = document.getElementById('sp-cage-fl-hdr');
            let dragP = null;
            const startD = (cx, cy) => {
                const r = panel.getBoundingClientRect();
                const pr = (panel.offsetParent || document.body).getBoundingClientRect();
                panel.style.right = 'auto';
                panel.style.left = `${r.left - pr.left}px`;
                panel.style.top = `${r.top - pr.top}px`;
                dragP = { sx: cx, sy: cy, ox: r.left - pr.left, oy: r.top - pr.top };
            };
            const moveD = (cx, cy) => {
                if (!dragP) return;
                const pw = panel.offsetParent ? panel.offsetParent.clientWidth : window.innerWidth;
                const ph = panel.offsetParent ? panel.offsetParent.clientHeight : window.innerHeight;
                panel.style.left = `${Math.max(4, Math.min(pw - panel.offsetWidth - 4, dragP.ox + (cx - dragP.sx)))}px`;
                panel.style.top = `${Math.max(4, Math.min(ph - 44, dragP.oy + (cy - dragP.sy)))}px`;
            };
            const endD = () => { dragP = null; };

            hdr.addEventListener('mousedown', e => { if (e.target.tagName !== 'BUTTON') startD(e.clientX, e.clientY); });
            window.addEventListener('mousemove', e => { if (dragP) moveD(e.clientX, e.clientY); });
            window.addEventListener('mouseup', endD);

            hdr.addEventListener('touchstart', e => { if (e.target.tagName !== 'BUTTON' && e.touches.length === 1) startD(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
            window.addEventListener('touchmove', e => { if (dragP && e.touches.length === 1) moveD(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
            window.addEventListener('touchend', endD);

            document.getElementById('sp-cage-fl-close').onclick = () => {
                state.floatOpen = false;
                panel.classList.add('hidden');
            };
            document.getElementById('sp-cage-fl-min').onclick = () => {
                state.floatCollapsed = !state.floatCollapsed;
                document.getElementById('sp-cage-fl-body').classList.toggle('hidden', state.floatCollapsed);
                document.getElementById('sp-cage-fl-min').innerText = state.floatCollapsed ? '+' : '−';
            };
            document.getElementById('cage-fl-sim-btn').onclick = () => setSimPct(state.simPct > 0 ? 0 : 100);
            document.getElementById('cage-fl-sim-slider').addEventListener('input', function() { setSimPct(Number(this.value) || 0); });

            panel.querySelectorAll('[data-cage-fl-app]').forEach(btn => {
                btn.onclick = () => selectApproachPreset(btn.getAttribute('data-cage-fl-app'), true);
            });
            document.getElementById('cage-fl-level').onchange = function() {
                state.level = this.value;
                applyPropToSelected('level', state.level);
                refreshCageUI();
            };
            document.getElementById('cage-fl-ti').onclick = () => { state.material = 'titanium'; applyPropToSelected('material', 'titanium'); refreshCageUI(); };
            document.getElementById('cage-fl-peek').onclick = () => { state.material = 'peek'; applyPropToSelected('material', 'peek'); refreshCageUI(); };
            document.getElementById('cage-fl-flip').onclick = flipSelectedCageDir;
            document.getElementById('cage-fl-h-slider').addEventListener('input', function() {
                state.heightMm = Number(this.value) || 10;
                applyPropToSelected('heightMm', state.heightMm);
                refreshCageUI();
            });
            document.getElementById('cage-fl-s-slider').addEventListener('input', function() {
                state.scaleMul = (Number(this.value) || 100) / 100;
                const sel = getSelectedCage();
                if (sel) sel.scaleMul = state.scaleMul;
                else getCages().forEach(c => { c.scaleMul = state.scaleMul; });
                if (typeof draw === 'function') draw();
                refreshCageUI();
            });
            document.getElementById('cage-fl-add').onclick = () => startOrStopCagePlacement(state.view || 'lateral');
            document.getElementById('cage-fl-del').onclick = deleteSelectedCage;

            return panel;
        }

        function openFloatingCagePanel(forceOpen) {
            const panel = ensureFloatingCagePanel();
            state.floatOpen = forceOpen ? true : !state.floatOpen;
            if (state.floatOpen) {
                closeOverlaySidebarIfOpen();
                state.floatCollapsed = false;
                document.getElementById('sp-cage-fl-body').classList.remove('hidden');
                document.getElementById('sp-cage-fl-min').innerText = '−';
                panel.classList.remove('hidden');
                refreshCageUI();
            } else {
                panel.classList.add('hidden');
            }
        }

        // ====================================================================
        // 7. SINCRONIZACIÓN UI Y ACCIONES
        // ====================================================================
        function applyPropToSelected(prop, val) {
            const sel = getSelectedCage();
            if (!sel) return;
            sel[prop] = val;
            if (typeof draw === 'function') draw();
            updateProjectionUI();
        }

        function flipSelectedCageDir() {
            const sel = getSelectedCage();
            if (sel) {
                sel.dir = (sel.dir === -1) ? 1 : -1;
                state.dir = sel.dir;
                if (typeof draw === 'function') draw();
            } else {
                state.dir = (state.dir === -1) ? 1 : -1;
            }
        }

        function deleteSelectedCage() {
            const sel = getSelectedCage();
            if (!sel) return;
            measurements = measurements.filter(m => m.id !== sel.id);
            if (typeof stageData !== 'undefined' && stageData[currentStage]) stageData[currentStage].measurements = measurements;
            const rem = getCages();
            state.selectedId = rem.length ? rem[rem.length - 1].id : null;
            if (!getLateralActiveCages().length) state.simPct = 0;
            if (typeof draw === 'function') draw();
            refreshCageUI();
        }

        function selectApproachPreset(appKey, syncSelected) {
            const p = APPROACH_PRESETS[appKey];
            if (!p) return;
            state.approach = appKey;
            state.heightMm = p.heightMm;
            state.depthMm = state.view === 'ap' ? p.apWidthMm : p.latLenMm;
            state.angleDeg = p.angleDeg;
            state.level = p.defLevel;

            if (syncSelected) {
                const sel = getSelectedCage();
                if (sel) {
                    sel.approach = appKey;
                    sel.heightMm = state.heightMm;
                    sel.depthMm = state.depthMm;
                    sel.angleDeg = state.angleDeg;
                    sel.level = state.level;
                    if (typeof draw === 'function') draw();
                }
            }
            refreshCageUI();
        }

        function loadStateFromCage(cage) {
            if (!cage) return;
            state.selectedId = cage.id;
            state.approach = cage.approach || 'ALIF';
            state.view = cage.view || 'lateral';
            state.material = cage.material || 'titanium';
            state.level = cage.level || 'L4-L5';
            state.heightMm = Number(cage.heightMm) || 10;
            state.depthMm = Number(cage.depthMm) || 26;
            state.angleDeg = Number(cage.angleDeg) || 8;
            state.rotDeg = Number(cage.rotDeg) || 0;
            state.scaleMul = Number(cage.scaleMul) || 1.0;
            state.dir = cage.dir || 1;
            refreshCageUI();
        }

        function setSimPct(newPct) {
            if (newPct > 0 && window.ostSimActive) {
                if (typeof updateStatus === 'function') {
                    updateStatus(isEsLang()
                        ? '⚠️ Desactiva primero la simulación de osteotomía para aplicar la corrección de caja.'
                        : '⚠️ Disable osteotomy simulation first before applying cage correction.', true);
                }
                return;
            }
            if (newPct > 0 && !getLateralActiveCages().length) {
                if (typeof updateStatus === 'function') {
                    updateStatus(isEsLang()
                        ? '⚠️ Coloca primero una caja en vista Lateral con ángulo > 0°.'
                        : '⚠️ Place a Lateral cage with lordosis angle > 0° first.', true);
                }
                return;
            }

            // Si había corrección coronal residual de otra placa, limpiarla para que no bloquee la simulación lateral
            if (newPct > 0 && window.coronalCorrPct > 0) {
                window.coronalCorrPct = 0;
            }

            state.simPct = Math.max(0, Math.min(100, Number(newPct) || 0));

            // Si el usuario tocó Aplicar desde la barra lateral en celular/tablet, abrir el panel flotante y cerrar el menú
            if (state.simPct > 0 && window.innerWidth < 1100 && !state.floatOpen) {
                openFloatingCagePanel(true);
            }

            if (typeof draw === 'function') draw();
            refreshCageUI();

            if (typeof updateStatus === 'function') {
                if (state.simPct > 0) {
                    updateStatus(isEsLang()
                        ? `✅ Corrección intersomática aplicada (${state.simPct}%). Mediciones lumbares recalculadas en vivo.`
                        : `✅ Interbody correction applied (${state.simPct}%). Lumbar measurements recalculated live.`);
                } else {
                    updateStatus(isEsLang()
                        ? '↩️ Corrección retirada. Mediciones restauradas a tus valores originales.'
                        : '↩️ Correction reverted. Original baseline measurements restored.');
                }
            }
        }

        function refreshCageUI() {
            const isEs = isEsLang();
            const isOn = state.simPct > 0;

            document.querySelectorAll('[data-cage-app], [data-cage-fl-app]').forEach(btn => {
                const key = btn.getAttribute('data-cage-app') || btn.getAttribute('data-cage-fl-app');
                const active = key === state.approach;
                btn.className = active
                    ? 'flex-1 py-1 rounded text-[10px] font-bold bg-amber-600 text-white border border-amber-400'
                    : 'flex-1 py-1 rounded text-[10px] font-semibold bg-gray-800 text-gray-300 border border-gray-700 hover:bg-gray-700';
            });

            const mTi = document.getElementById('cage-mat-ti');
            const mPk = document.getElementById('cage-mat-peek');
            const fTi = document.getElementById('cage-fl-ti');
            const fPk = document.getElementById('cage-fl-peek');
            const isTi = state.material === 'titanium';
            if (mTi && mPk) {
                mTi.className = isTi ? 'flex-1 py-1 rounded text-[10px] font-bold bg-sky-700 text-white border border-sky-400' : 'flex-1 py-1 rounded text-[10px] font-semibold bg-gray-800 text-gray-300 border border-gray-700';
                mPk.className = !isTi ? 'flex-1 py-1 rounded text-[10px] font-bold bg-amber-700 text-white border border-amber-400' : 'flex-1 py-1 rounded text-[10px] font-semibold bg-gray-800 text-gray-300 border border-gray-700';
            }
            if (fTi && fPk) {
                fTi.className = isTi ? 'px-1.5 py-0.5 rounded text-[10px] font-bold bg-sky-700 text-white border border-sky-400' : 'px-1.5 py-0.5 rounded text-[10px] font-semibold bg-gray-800 text-gray-300 border border-gray-700';
                fPk.className = !isTi ? 'px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-700 text-white border border-amber-400' : 'px-1.5 py-0.5 rounded text-[10px] font-semibold bg-gray-800 text-gray-300 border border-gray-700';
            }

            const bLat = document.getElementById('btn-cage-lat');
            const bAp  = document.getElementById('btn-cage-ap');
            if (bLat) bLat.innerText = (state.placing && state.view === 'lateral') ? tr('cage_btn_stop', '✅ Stop') : tr('cage_btn_lat', '🧱 Lateral');
            if (bAp)  bAp.innerText  = (state.placing && state.view === 'ap')      ? tr('cage_btn_stop', '✅ Stop') : tr('cage_btn_ap', '🧱 AP');

            // Ángulos en sidebar y en panel flotante
            const p = APPROACH_PRESETS[state.approach] || APPROACH_PRESETS.ALIF;
            ['cage-angle-pills', 'cage-fl-angles'].forEach(wrapId => {
                const wrap = document.getElementById(wrapId);
                if (!wrap) return;
                wrap.innerHTML = p.angles.map(a => {
                    const act = Number(state.angleDeg) === a;
                    const cls = act
                        ? 'flex-1 py-1 rounded text-[10px] font-bold bg-emerald-600 text-white border border-emerald-400'
                        : 'flex-1 py-1 rounded text-[10px] font-semibold bg-gray-800 text-gray-300 border border-gray-700 hover:bg-gray-700';
                    return `<button type="button" data-cage-ang="${a}" class="${cls}">${a}°</button>`;
                }).join('');
                wrap.querySelectorAll('[data-cage-ang]').forEach(b => {
                    b.onclick = () => {
                        state.angleDeg = Number(b.getAttribute('data-cage-ang'));
                        applyPropToSelected('angleDeg', state.angleDeg);
                        refreshCageUI();
                    };
                });
            });

            ['cage-level-sel', 'cage-fl-level'].forEach(id => { const el = document.getElementById(id); if (el) el.value = state.level; });

            const hSl = document.getElementById('cage-h-slider'), hVal = document.getElementById('cage-h-val');
            if (hSl && hVal) { hSl.value = state.heightMm; hVal.innerText = `${state.heightMm} mm`; }
            const fhSl = document.getElementById('cage-fl-h-slider'), fhVal = document.getElementById('cage-fl-h-val');
            if (fhSl && fhVal) { fhSl.value = state.heightMm; fhVal.innerText = `${state.heightMm}mm`; }

            const wSl = document.getElementById('cage-w-slider'), wVal = document.getElementById('cage-w-val');
            if (wSl && wVal) { wSl.value = state.depthMm; wVal.innerText = `${state.depthMm} mm`; }

            const sSl = document.getElementById('cage-scale-slider'), sVal = document.getElementById('cage-scale-val');
            if (sSl && sVal) { sSl.value = Math.round(state.scaleMul * 100); sVal.innerText = `${state.scaleMul.toFixed(2)}×`; }
            const fsSl = document.getElementById('cage-fl-s-slider'), fsVal = document.getElementById('cage-fl-s-val');
            if (fsSl && fsVal) { fsSl.value = Math.round(state.scaleMul * 100); fsVal.innerText = `${state.scaleMul.toFixed(1)}×`; }

            const rSl = document.getElementById('cage-rot-slider'), rVal = document.getElementById('cage-rot-val');
            if (rSl && rVal) { rSl.value = Math.round(state.rotDeg); rVal.innerText = `${Math.round(state.rotDeg)}°`; }

            const simBtnTxt = isOn ? tr('cage_sim_revert', '↩️ Revert to Original') : tr('cage_sim_apply', '✅ Apply Correction');
            const simBtnCls = isOn
                ? 'w-full py-2 px-3 rounded-lg text-xs font-extrabold bg-amber-600 hover:bg-amber-500 text-white border border-amber-300 shadow transition-colors'
                : 'w-full py-2 px-3 rounded-lg text-xs font-extrabold bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-400 shadow transition-colors';

            ['cage-sim-slider', 'cage-fl-sim-slider'].forEach(id => { const el = document.getElementById(id); if (el) el.value = state.simPct; });
            ['cage-sim-val', 'cage-fl-sim-val'].forEach(id => { const el = document.getElementById(id); if (el) el.innerText = `${state.simPct}%`; });
            ['cage-sim-toggle', 'cage-fl-sim-btn'].forEach(id => {
                const el = document.getElementById(id);
                if (el) { el.innerText = simBtnTxt; el.className = simBtnCls; }
            });

            const flTitle = document.getElementById('sp-cage-fl-title');
            if (flTitle) flTitle.innerText = isEs ? `Caja ${state.approach} • ${state.level}` : `${state.approach} Cage • ${state.level}`;
            const flLbl = document.getElementById('cage-fl-sim-lbl');
            if (flLbl) flLbl.innerText = tr('cage_sim_lbl', isEs ? 'Nivel de Corrección:' : 'Applied Correction:');
            const flAdd = document.getElementById('cage-fl-add');
            if (flAdd) flAdd.innerText = isEs ? '+ Otra Caja' : '+ Add Cage';

            updateProjectionUI();
        }

        function startOrStopCagePlacement(viewMode) {
            if (state.placing && state.view === viewMode) {
                state.placing = false;
                if (typeof deactivateTool === 'function') deactivateTool();
                refreshCageUI();
                return;
            }
            if (typeof bgImage === 'undefined' || !bgImage) {
                if (typeof updateStatus === 'function') {
                    updateStatus(isEsLang() ? '⚠️ Carga una radiografía primero.' : '⚠️ Load an X-Ray first.', true);
                }
                return;
            }
            state.view = viewMode;
            const p = APPROACH_PRESETS[state.approach] || APPROACH_PRESETS.ALIF;
            state.depthMm = viewMode === 'ap' ? p.apWidthMm : p.latLenMm;
            state.placing = true;
            if (typeof activateTool === 'function') {
                activateTool('cage', `${state.approach} Cage`, viewMode);
            }
            closeOverlaySidebarIfOpen();
            refreshCageUI();
            if (typeof updateStatus === 'function') {
                updateStatus(isEsLang()
                    ? `🧱 Toca el espacio discal para colocar la caja ${state.approach} (${viewMode === 'ap' ? 'AP' : 'Lateral'}).`
                    : `🧱 Tap the disc space to place the ${state.approach} cage (${viewMode === 'ap' ? 'AP' : 'Lateral'}).`);
            }
        }

        function placeCageAt(logX, logY) {
            const now = Date.now();
            if (now - lastPlaceTs < 250) return;
            lastPlaceTs = now;

            const basePos = (cachedField && state.view !== 'ap') ? cachedField.invert(logX, logY) : { x: logX, y: logY };
            const defaultDir = (typeof gazeDirection !== 'undefined' && gazeDirection) ? gazeDirection : 1;

            const newCage = {
                id: Date.now() + Math.floor(Math.random() * 1000),
                type: 'cage',
                approach: state.approach,
                view: state.view,
                material: state.material,
                level: state.level,
                x: basePos.x,
                y: basePos.y,
                heightMm: state.heightMm,
                depthMm: state.depthMm,
                angleDeg: state.angleDeg,
                rotDeg: state.rotDeg,
                scaleMul: state.scaleMul,
                dir: defaultDir
            };

            measurements.push(newCage);
            if (typeof stageData !== 'undefined' && stageData[currentStage]) stageData[currentStage].measurements = measurements;
            state.selectedId = newCage.id;
            state.placing = false;
            if (typeof deactivateTool === 'function') deactivateTool();
            if (typeof draw === 'function') draw();

            // Abrir el panel flotante en pantalla automáticamente (funciona igual en PC, tablet y celular)
            openFloatingCagePanel(true);

            if (typeof updateStatus === 'function') {
                updateStatus(isEsLang()
                    ? `✅ Caja ${newCage.approach} (${newCage.level}, ${newCage.angleDeg}°) colocada. Usa el panel en pantalla para aplicar la corrección en vivo.`
                    : `✅ ${newCage.approach} cage (${newCage.level}, ${newCage.angleDeg}°) placed. Use the on-screen panel to apply live correction.`);
            }
        }

        function injectCageCard() {
            const old = document.getElementById('sp-cage-card');
            if (old) old.remove();
            const rsHeader = document.querySelector('[data-i18n="mod_7"]');
            if (!rsHeader || !rsHeader.parentElement || !rsHeader.parentElement.parentNode) return;

            const appBtns = ['ALIF', 'TLIF', 'XLIF', 'ACDF'].map(a =>
                `<button type="button" data-cage-app="${a}" class="flex-1 py-1 rounded text-[10px] font-semibold bg-gray-800 text-gray-300 border border-gray-700">${a}</button>`
            ).join('');

            const lvlOpts = LEVELS_LIST.map(l => `<option value="${l}">${l}</option>`).join('');

            const card = document.createElement('div');
            card.id = 'sp-cage-card';
            card.className = 'border border-amber-700/80 rounded-lg overflow-hidden';
            card.innerHTML = `
                <div class="bg-amber-900/35 px-3 py-2 text-sm font-semibold text-amber-300" data-i18n="mod_7c_cage">7C. Interbody Cages (ALIF / TLIF / XLIF)</div>
                <div class="p-3 bg-gray-900/50 space-y-2">
                    <span class="text-[10px] text-gray-400 uppercase tracking-wider block" data-i18n="cage_sub">Compact Anatomy & Live Segmental Recalculation</span>

                    <div class="flex gap-1">${appBtns}</div>

                    <div class="grid grid-cols-2 gap-1.5">
                        <button type="button" id="btn-cage-lat" class="tool-btn border border-amber-500/70 bg-amber-950/40 rounded px-2 py-1.5 text-[11px] text-amber-200 hover:bg-amber-700/60 font-bold" data-i18n="cage_btn_lat">🧱 Place Cage (Lateral)</button>
                        <button type="button" id="btn-cage-ap" class="tool-btn border border-orange-500/70 bg-orange-950/40 rounded px-2 py-1.5 text-[11px] text-orange-200 hover:bg-orange-700/60 font-bold" data-i18n="cage_btn_ap">🧱 Place Cage (AP)</button>
                    </div>

                    <button type="button" id="btn-cage-float-panel" class="w-full border border-emerald-500 bg-emerald-700/25 hover:bg-emerald-600 text-emerald-200 hover:text-white rounded px-2 py-2 text-xs font-bold transition-colors shadow" data-i18n="cage_btn_panel">📐 Live Correction Panel (On Screen)</button>

                    <div class="flex items-center gap-1.5">
                        <button type="button" id="cage-mat-ti" data-i18n="cage_mat_ti" class="flex-1 py-1 rounded text-[10px] font-bold bg-sky-700 text-white border border-sky-400">3D Titanium</button>
                        <button type="button" id="cage-mat-peek" data-i18n="cage_mat_peek" class="flex-1 py-1 rounded text-[10px] font-semibold bg-gray-800 text-gray-300 border border-gray-700">PEEK (Markers)</button>
                        <button type="button" id="cage-flip-dir" title="Flip anterior orientation / Voltear orientación" class="px-2 py-1 rounded text-[10px] font-bold bg-gray-800 hover:bg-gray-700 text-amber-300 border border-gray-700">⇄</button>
                    </div>

                    <div class="bg-gray-950/80 border border-gray-800 rounded-lg p-2.5 space-y-2">
                        <div class="flex items-center justify-between gap-2">
                            <span class="text-[10px] text-gray-400" data-i18n="cage_lvl_lbl">Disc Level:</span>
                            <select id="cage-level-sel" class="bg-gray-900 border border-gray-700 rounded px-2 py-0.5 text-[11px] text-white font-bold outline-none">${lvlOpts}</select>
                        </div>

                        <div class="space-y-1">
                            <span class="text-[10px] text-gray-400 block" data-i18n="cage_ang_lbl">Lordosis (°):</span>
                            <div id="cage-angle-pills" class="flex gap-1"></div>
                        </div>

                        <div class="space-y-1">
                            <div class="flex justify-between text-[10px]"><span class="text-gray-400" data-i18n="cage_h_lbl">Height:</span><span id="cage-h-val" class="font-bold text-amber-300">12 mm</span></div>
                            <input type="range" id="cage-h-slider" min="4" max="18" step="1" value="12" class="w-full accent-amber-400 cursor-pointer">
                        </div>

                        <div class="space-y-1">
                            <div class="flex justify-between text-[10px]"><span class="text-gray-400" data-i18n="cage_w_lbl">Depth / Width:</span><span id="cage-w-val" class="font-bold text-sky-300">30 mm</span></div>
                            <input type="range" id="cage-w-slider" min="8" max="50" step="1" value="30" class="w-full accent-sky-400 cursor-pointer">
                        </div>

                        <div class="space-y-1">
                            <div class="flex justify-between text-[10px]"><span class="text-gray-400" data-i18n="cage_scale_lbl">Visual Size:</span><span id="cage-scale-val" class="font-bold text-indigo-300">1.00×</span></div>
                            <input type="range" id="cage-scale-slider" min="50" max="150" step="5" value="100" class="w-full accent-indigo-400 cursor-pointer">
                        </div>

                        <div class="space-y-1">
                            <div class="flex justify-between text-[10px]"><span class="text-gray-400" data-i18n="cage_rot_lbl">Tilt / Rotation:</span><span id="cage-rot-val" class="font-bold text-emerald-300">0°</span></div>
                            <input type="range" id="cage-rot-slider" min="-45" max="45" step="1" value="0" class="w-full accent-emerald-400 cursor-pointer">
                        </div>

                        <div class="flex items-center justify-between pt-0.5 gap-2">
                            <label class="flex items-center gap-1.5 text-[10px] text-gray-300 cursor-pointer select-none">
                                <input type="checkbox" id="cage-show-lbl" checked class="accent-amber-500 w-3.5 h-3.5">
                                <span data-i18n="cage_lbl_chk">Show labels</span>
                            </label>
                            <div class="flex gap-1">
                                <button type="button" id="cage-del-one" data-i18n="cage_del_one" class="bg-red-900/70 hover:bg-red-700 text-red-200 px-2 py-0.5 rounded text-[10px] font-bold">🗑️ Delete</button>
                                <button type="button" id="cage-del-all" data-i18n="cage_del_all" class="bg-gray-800 hover:bg-gray-700 text-gray-300 px-2 py-0.5 rounded text-[10px] font-semibold">Clear All</button>
                            </div>
                        </div>
                    </div>

                    <div class="bg-emerald-950/35 border border-emerald-700/60 rounded-lg p-2.5 space-y-2">
                        <span class="text-[10px] font-bold text-emerald-300 uppercase tracking-wide block" data-i18n="cage_proj_hdr">Segmental Correction (Live Angles)</span>
                        <button type="button" id="cage-sim-toggle">✅ Apply Correction</button>
                        <div class="space-y-1">
                            <div class="flex justify-between text-[10px]">
                                <span class="text-gray-300" data-i18n="cage_sim_lbl">Applied Correction:</span>
                                <span id="cage-sim-val" class="font-bold text-emerald-300">0%</span>
                            </div>
                            <input type="range" id="cage-sim-slider" min="0" max="100" step="5" value="0" class="w-full accent-emerald-400 cursor-pointer">
                        </div>
                        <div id="cage-proj-body" class="text-[11px] text-gray-200 space-y-0.5 border-t border-emerald-800/60 pt-1.5"></div>
                        <div class="text-[9.5px] text-gray-400" data-i18n="cage_proj_note">Moves lumbar lines & recalculates angles without harsh cuts</div>
                    </div>
                </div>
            `;

            rsHeader.parentElement.parentNode.insertBefore(card, rsHeader.parentElement);

            card.querySelectorAll('[data-cage-app]').forEach(btn => {
                btn.onclick = () => selectApproachPreset(btn.getAttribute('data-cage-app'), true);
            });
            document.getElementById('btn-cage-lat').onclick = () => startOrStopCagePlacement('lateral');
            document.getElementById('btn-cage-ap').onclick  = () => startOrStopCagePlacement('ap');
            document.getElementById('btn-cage-float-panel').onclick = () => openFloatingCagePanel(true);

            document.getElementById('cage-mat-ti').onclick = () => { state.material = 'titanium'; applyPropToSelected('material', 'titanium'); refreshCageUI(); };
            document.getElementById('cage-mat-peek').onclick = () => { state.material = 'peek'; applyPropToSelected('material', 'peek'); refreshCageUI(); };
            document.getElementById('cage-flip-dir').onclick = flipSelectedCageDir;

            document.getElementById('cage-level-sel').onchange = function() { state.level = this.value; applyPropToSelected('level', state.level); refreshCageUI(); };
            document.getElementById('cage-h-slider').addEventListener('input', function() { state.heightMm = Number(this.value) || 10; applyPropToSelected('heightMm', state.heightMm); refreshCageUI(); });
            document.getElementById('cage-w-slider').addEventListener('input', function() { state.depthMm = Number(this.value) || 26; applyPropToSelected('depthMm', state.depthMm); refreshCageUI(); });
            document.getElementById('cage-scale-slider').addEventListener('input', function() {
                state.scaleMul = (Number(this.value) || 100) / 100;
                const sel = getSelectedCage();
                if (sel) sel.scaleMul = state.scaleMul;
                else getCages().forEach(c => { c.scaleMul = state.scaleMul; });
                if (typeof draw === 'function') draw();
                refreshCageUI();
            });
            document.getElementById('cage-rot-slider').addEventListener('input', function() { state.rotDeg = Number(this.value) || 0; applyPropToSelected('rotDeg', state.rotDeg); refreshCageUI(); });
            document.getElementById('cage-show-lbl').addEventListener('change', function() { state.showLabels = !!this.checked; if (typeof draw === 'function') draw(); });

            document.getElementById('cage-sim-toggle').onclick = () => setSimPct(state.simPct > 0 ? 0 : 100);
            document.getElementById('cage-sim-slider').addEventListener('input', function() { setSimPct(Number(this.value) || 0); });

            document.getElementById('cage-del-one').onclick = deleteSelectedCage;
            document.getElementById('cage-del-all').onclick = () => {
                measurements = measurements.filter(m => m.type !== 'cage');
                if (typeof stageData !== 'undefined' && stageData[currentStage]) stageData[currentStage].measurements = measurements;
                state.selectedId = null;
                state.simPct = 0;
                if (typeof draw === 'function') draw();
                refreshCageUI();
            };

            refreshCageUI();
        }

        // ====================================================================
        // 8. ENGANCHES CON DRAW, EXPORT, HIT-TEST Y ARRASTRE TÁCTIL DIRECTO
        // ====================================================================
        if (typeof draw === 'function') {
            const prevDraw = draw;
            draw = function() {
                if (typeof bgImage !== 'undefined' && bgImage) {
                    applyCageKinematics(measurements, getImgDims(bgImage).h);
                }
                prevDraw.apply(this, arguments);
                if (typeof bgImage !== 'undefined' && bgImage) {
                    const sc = baseScale * zoomScale;
                    ctx.save(); ctx.translate(panX, panY); ctx.scale(sc, sc);
                    drawAllCages(ctx, measurements, window.cmPerPx, sc, getImgDims(bgImage).h, cachedField);
                    ctx.restore();
                    updateProjectionUI();
                }
            };
        }

        if (typeof renderStageOnContext === 'function') {
            const prevRender = renderStageOnContext;
            renderStageOnContext = function(cCtx, sData, panXVal, panYVal, sc) {
                const isLiveStageExport = !!(sData && sData.bgImage && typeof bgImage !== 'undefined' && sData.bgImage === bgImage && state.simPct > 0 && cachedField);
                exportActiveStageImg = isLiveStageExport ? sData.bgImage : null;
                let res;
                try {
                    res = prevRender.apply(this, arguments);
                } finally {
                    exportActiveStageImg = null;
                }
                if (sData && sData.bgImage && sData.measurements) {
                    const fld = isLiveStageExport ? cachedField : null;
                    cCtx.save(); cCtx.translate(panXVal, panYVal); cCtx.scale(sc, sc);
                    drawAllCages(cCtx, sData.measurements, sData.cmPerPx, sc, getImgDims(sData.bgImage).h, fld);
                    cCtx.restore();
                }
                return res;
            };
        }

        if (typeof switchStage === 'function') {
            const prevSwitchStage = switchStage;
            switchStage = function(nextStage) {
                if (typeof currentStage !== 'undefined' && nextStage !== currentStage && state.simPct > 0) {
                    state.simPct = 0;
                    restoreAllCageBaseMeasurements(measurements);
                }
                const r = prevSwitchStage.apply(this, arguments);
                refreshCageUI();
                return r;
            };
        }

        if (typeof resetAllStudy === 'function') {
            const prevReset = resetAllStudy;
            resetAllStudy = function() {
                state.simPct = 0;
                state.selectedId = null;
                window.cageSimActive = false;
                window._preCageBaseResults = null;
                wasSimActive = false;
                cachedField = null;
                const r = prevReset.apply(this, arguments);
                refreshCageUI();
                return r;
            };
        }

        function hitTestCage(x, y, touchBoost) {
            const sc = baseScale * zoomScale;
            const cages = getCages();
            const imgH = (typeof bgImage !== 'undefined' && bgImage) ? getImgDims(bgImage).h : 1200;
            const handleR = (touchBoost ? 24 : 16) / sc;
            const pad = (touchBoost ? 18 : 11) / sc;

            for (let i = cages.length - 1; i >= 0; i--) {
                const c = cages[i];
                const pose = getCageVisualPose(c, cachedField);
                if (c.id === state.selectedId) {
                    const h = getCageHandleWorld(c, window.cmPerPx, sc, imgH, cachedField);
                    if (Math.hypot(x - h.x, y - h.y) < handleR) {
                        return { type: 'cageRot', item: c, offsetDx: 0, offsetDy: 0 };
                    }
                }
                const wPx = mmToPx(c.depthMm || 26, window.cmPerPx, c.scaleMul || 1.0, imgH);
                const hPx = mmToPx(c.heightMm || 10, window.cmPerPx, c.scaleMul || 1.0, imgH);
                const rot = -(((c.rotDeg || 0) * Math.PI) / 180 + pose.psi);
                const lx = (x - pose.x) * Math.cos(rot) - (y - pose.y) * Math.sin(rot);
                const ly = (x - pose.x) * Math.sin(rot) + (y - pose.y) * Math.cos(rot);
                if (Math.abs(lx) <= (wPx / 2 + pad) && Math.abs(ly) <= (hPx / 2 + pad)) {
                    return { type: 'cageMove', item: c, offsetDx: pose.x - x, offsetDy: pose.y - y };
                }
            }
            return null;
        }

        if (typeof checkHit === 'function') {
            const prevHit = checkHit;
            checkHit = function(x, y) {
                const hit = hitTestCage(x, y, isTouchLike());
                if (hit) {
                    loadStateFromCage(hit.item);
                    return { type: hit.type, item: hit.item };
                }
                return prevHit.apply(this, arguments);
            };
        }

        function applyCageDragPos(pos) {
            if (!cageDragState || !cageDragState.item) return false;
            const c = cageDragState.item;
            if (cageDragState.type === 'cageMove') {
                const targetVisX = pos.x + cageDragState.offsetDx;
                const targetVisY = pos.y + cageDragState.offsetDy;
                if (cachedField && c.view !== 'ap') {
                    const inv = cachedField.invert(targetVisX, targetVisY);
                    c.x = inv.x;
                    c.y = inv.y;
                } else {
                    c.x = targetVisX;
                    c.y = targetVisY;
                }
                draw();
                return true;
            }
            if (cageDragState.type === 'cageRot') {
                const pose = getCageVisualPose(c, cachedField);
                const dir = c.view === 'lateral' ? (c.dir || 1) : 1;
                let dx = (pos.x - pose.x) * dir;
                let dy = (pos.y - pose.y) * dir;
                let deg = ((Math.atan2(dy, dx) - pose.psi) * 180) / Math.PI;
                deg = Math.max(-45, Math.min(45, Math.round(deg)));
                c.rotDeg = deg;
                state.rotDeg = deg;
                const rSl = document.getElementById('cage-rot-slider');
                const rVal = document.getElementById('cage-rot-val');
                if (rSl && rVal) { rSl.value = deg; rVal.innerText = `${deg}°`; }
                draw();
                return true;
            }
            return false;
        }

        if (typeof canvas !== 'undefined' && canvas) {
            let cageClickStart = null;

            canvas.addEventListener('mousedown', function(e) {
                if (e.button !== 0 || !bgImage) return;
                const pos = getLogicalPos(e);
                if (state.placing && activeTool === 'cage') {
                    cageClickStart = { x: e.clientX, y: e.clientY, logX: pos.x, logY: pos.y };
                    return;
                }
                if (!activeTool) {
                    const hit = hitTestCage(pos.x, pos.y, false);
                    if (hit) {
                        cageDragState = hit;
                        loadStateFromCage(hit.item);
                        e.stopImmediatePropagation();
                        e.preventDefault();
                    }
                }
            }, true);

            canvas.addEventListener('mousemove', function(e) {
                if (!bgImage || !cageDragState || e.buttons !== 1) return;
                e.stopImmediatePropagation();
                e.preventDefault();
                applyCageDragPos(getLogicalPos(e));
            }, true);

            window.addEventListener('mouseup', function(e) {
                if (cageDragState) {
                    cageDragState = null;
                    return;
                }
                if (!cageClickStart) return;
                const start = cageClickStart;
                cageClickStart = null;
                if (state.placing && activeTool === 'cage' && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 12) {
                    placeCageAt(start.logX, start.logY);
                }
            }, true);

            canvas.addEventListener('touchstart', function(e) {
                if (!bgImage || e.touches.length !== 1) { cageDragState = null; return; }
                const t0 = e.touches[0];
                const pos = getLogicalPos(t0);
                if (state.placing && activeTool === 'cage') {
                    cageClickStart = { x: t0.clientX, y: t0.clientY, logX: pos.x, logY: pos.y };
                    return;
                }
                if (!activeTool) {
                    const hit = hitTestCage(pos.x, pos.y, true);
                    if (hit) {
                        cageDragState = hit;
                        loadStateFromCage(hit.item);
                        e.stopImmediatePropagation();
                        e.preventDefault();
                    }
                }
            }, { capture: true, passive: false });

            canvas.addEventListener('touchmove', function(e) {
                if (!bgImage || !cageDragState || e.touches.length !== 1) return;
                e.stopImmediatePropagation();
                e.preventDefault();
                applyCageDragPos(getLogicalPos(e.touches[0]));
            }, { capture: true, passive: false });

            window.addEventListener('touchend', function(e) {
                if (cageDragState) {
                    cageDragState = null;
                    return;
                }
                if (!cageClickStart) return;
                const start = cageClickStart;
                cageClickStart = null;
                const t0 = (e.changedTouches && e.changedTouches[0]) ? e.changedTouches[0] : null;
                if (t0 && state.placing && activeTool === 'cage' && Math.hypot(t0.clientX - start.x, t0.clientY - start.y) < 16) {
                    placeCageAt(start.logX, start.logY);
                }
            }, true);
        }

        if (typeof deactivateTool === 'function') {
            const prevDeact = deactivateTool;
            deactivateTool = function() {
                state.placing = false;
                const r = prevDeact.apply(this, arguments);
                refreshCageUI();
                return r;
            };
        }

        if (typeof setLanguage === 'function') {
            const prevLang = setLanguage;
            setLanguage = function(lang) {
                const r = prevLang.apply(this, arguments);
                refreshCageUI();
                return r;
            };
        }

        injectCageCard();
        if (typeof setLanguage === 'function' && typeof currentLang === 'string') {
            setLanguage(currentLang);
        }
    } catch (err) {
        console.warn('Módulo cajas_intersomaticas V4:', err);
    }
})();
