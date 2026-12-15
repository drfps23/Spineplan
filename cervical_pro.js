// ============================================================================
// MÓDULO INDEPENDIENTE V3 (cervical_pro.js):
// 6. PERFIL SAGITAL CERVICAL Y PLACA ACDF (UNIFICADO EN POSICIÓN #6)
// - Unifica el módulo 6 nativo (C2-C7, cSVA, C2 Tilt) con los parámetros
//   cervicales avanzados (T1 Slope, C0-C2, Mismatch T1S − CL) y el material
//   de síntesis (Placa Cervical Anterior ACDF 1–4 niveles) en una sola tarjeta
//   ubicada exactamente en la posición #6 (entre 5 y 7. Osteotomías).
// - Reutiliza automáticamente cualquier medición C2-C7 / cSVA / C2 Tilt ya
//   trazada para evitar choques o duplicados.
// - Panel flotante en pantalla (#sp-cerv-float-panel) + API getCervicalProSummary()
// ============================================================================

(function() {
    try {
        const TOOL_META = {
            cerv_t1s:  { pts: 2, color: '#38bdf8' },
            cerv_cl:   { pts: 4, color: '#34d399' },
            cerv_c0c2: { pts: 4, color: '#c084fc' }
        };

        const PLATE_PRESETS = {
            1: { heightMm: 22, screws: 4 },
            2: { heightMm: 38, screws: 6 },
            3: { heightMm: 54, screws: 8 },
            4: { heightMm: 70, screws: 10 }
        };

        const nativeRefs = {
            oldCard: null,
            clBtn: null,
            adoptedCount: 0
        };

        const state = {
            activeSubTool: null,   // 'cerv_t1s' | 'cerv_cl' | 'cerv_c0c2' | 'cerv_plate'
            tempPoints: [],
            hoverPt: null,
            selectedPlateId: null,
            plateLevels: 2,        // 1..4
            plateColor: 'titanium', // 'titanium' | 'blue'
            plateScrewLenMm: 14,
            plateScrewAngDeg: 14,
            plateRotDeg: 0,
            plateScaleMul: 1.0,
            plateDir: 1,           // 1 = anterior derecha, -1 = anterior izquierda
            showLabels: true,
            floatOpen: false,
            floatCollapsed: false
        };

        let plateDragState = null;
        let lastTapTs = 0;

        if (typeof I18N !== 'undefined') {
            Object.assign(I18N.en, {
                mod_6_unified: "6. Cervical Sagittal Profile & ACDF Plate",
                cerv_sub: "C2-C7, cSVA, T1 Slope, C0-C2, T1S-CL & Anterior Plate",
                cerv_btn_panel: "📐 Live Cervical & ACDF Panel",
                cerv_base_hdr: "Base Cervical Measurements",
                cerv_adv_hdr: "Advanced Alignment (T1S • C0-C2 • Mismatch)",
                cerv_btn_t1s: "📐 T1 Slope (2 pts)",
                cerv_btn_cl: "📐 C2-C7 CL (4 pts)",
                cerv_btn_c0c2: "📐 C0-C2 Angle (4 pts)",
                cerv_btn_plate: "🔩 Place ACDF Plate",
                cerv_btn_cancel: "❌ Cancel Trace",
                cerv_plate_hdr: "Fixation • Anterior Cervical Plate (ACDF)",
                cerv_lvl_lbl: "Levels:",
                cerv_slen_lbl: "Screw length:",
                cerv_sang_lbl: "Divergence:",
                cerv_scale_lbl: "Visual scale:",
                cerv_clear: "Clear"
            });
            Object.assign(I18N.es, {
                mod_6_unified: "6. Perfil Sagital Cervical y Placa ACDF",
                cerv_sub: "C2-C7, cSVA, T1 Slope, C0-C2, T1S-CL y Placa Anterior",
                cerv_btn_panel: "📐 Panel Cervical y Placa ACDF (En Pantalla)",
                cerv_base_hdr: "Mediciones Cervicales Base",
                cerv_adv_hdr: "Parámetros Avanzados (T1S • C0-C2 • Mismatch)",
                cerv_btn_t1s: "📐 T1 Slope (2 pts)",
                cerv_btn_cl: "📐 Lordosis C2-C7 (4 pts)",
                cerv_btn_c0c2: "📐 Ángulo C0-C2 (4 pts)",
                cerv_btn_plate: "🔩 Colocar Placa ACDF",
                cerv_btn_cancel: "❌ Cancelar Trazado",
                cerv_plate_hdr: "Material de Síntesis • Placa ACDF",
                cerv_lvl_lbl: "Niveles:",
                cerv_slen_lbl: "Largo tornillo:",
                cerv_sang_lbl: "Divergencia:",
                cerv_scale_lbl: "Tamaño visual:",
                cerv_clear: "Limpiar"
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

        function esc(s) {
            return String(s || '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;');
        }

        function isTouchLike() {
            return ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
        }

        function closeMobileSidebarSafe() {
            if (typeof window._spCloseMobileDrawer === 'function') {
                window._spCloseMobileDrawer();
                return;
            }
            try {
                if (window.innerWidth >= 1100) return;
                const sidebar = document.querySelector('aside, #sidebar, #left-sidebar, #tools-sidebar, #tool-panel');
                if (!sidebar) return;
                const st = window.getComputedStyle(sidebar);
                const r = sidebar.getBoundingClientRect();
                const isOverlapping = (st.position === 'fixed' || st.position === 'absolute') &&
                                      st.display !== 'none' && st.visibility !== 'hidden' &&
                                      r.width > 120 && r.right > 60 && r.left >= -20;
                if (!isOverlapping) return;
                if (typeof window.closeSidebar === 'function') { window.closeSidebar(); return; }
                const backdrop = document.querySelector('#sidebar-backdrop, #mobile-backdrop, .sidebar-backdrop, [id*="backdrop"]');
                if (backdrop && window.getComputedStyle(backdrop).display !== 'none') { backdrop.click(); return; }
                const headerBtns = Array.from(document.querySelectorAll('header button'));
                const hamburger = headerBtns.find(b => /[☰≡]/.test((b.textContent || '').trim()));
                if (hamburger) { hamburger.click(); return; }
                if (typeof window.toggleSidebar === 'function') window.toggleSidebar();
            } catch (e) {}
        }

        function getCervMeasurements(measList) {
            const list = measList || (typeof measurements !== 'undefined' ? measurements : []);
            if (!Array.isArray(list)) return [];
            return list.filter(m => m && TOOL_META[m.type] && Array.isArray(m.points) && m.points.length === TOOL_META[m.type].pts);
        }

        function getPlates(measList) {
            const list = measList || (typeof measurements !== 'undefined' ? measurements : []);
            if (!Array.isArray(list)) return [];
            return list.filter(m => m && m.type === 'cerv_plate');
        }

        function getSelectedPlate() {
            const list = getPlates();
            if (!list.length) return null;
            return list.find(p => p.id === state.selectedPlateId) || list[list.length - 1];
        }

        function mmToPx(mm, cmPerPx, scaleMul) {
            const mul = (typeof scaleMul === 'number' && scaleMul > 0) ? scaleMul : 1.0;
            if (cmPerPx && cmPerPx > 0) return ((mm / 10) / cmPerPx) * mul;
            const imgH = (typeof bgImage !== 'undefined' && bgImage) ? (bgImage.naturalHeight || bgImage.height || 1000) : 1000;
            return mm * (imgH / 460) * mul;
        }

        // ====================================================================
        // 0. LOCALIZACIÓN EXACTA DEL MÓDULO 6 NATIVO PARA UNIFICACIÓN EN SLOT #6
        // ====================================================================
        function getSidebarCardsContainer() {
            const mod6 = document.querySelector('[data-i18n="mod_6"]');
            if (mod6 && mod6.parentElement && mod6.parentElement.parentNode) return mod6.parentElement.parentNode;
            const mod7 = document.querySelector('[data-i18n="mod_7"]');
            if (mod7 && mod7.parentElement && mod7.parentElement.parentNode) return mod7.parentElement.parentNode;
            return null;
        }

        function findNativeModule6Card(container) {
            if (!container) return null;
            const byI18n = document.querySelector('[data-i18n="mod_6"]');
            if (byI18n && byI18n.parentElement && byI18n.parentElement.id !== 'sp-cerv-card') {
                return byI18n.parentElement;
            }
            const cards = Array.from(container.children).filter(el => el && el.tagName === 'DIV' && el.id !== 'sp-cerv-card');
            return cards.find(card => {
                const hdr = card.firstElementChild;
                if (!hdr) return false;
                const txt = (hdr.textContent || '').trim().toLowerCase();
                return /^6\.\s*/.test(txt) || /perfil\s*sagital\s*cervical|cervical\s*sagittal/i.test(txt);
            }) || null;
        }

        function findFallbackAnchorForSlot6(container) {
            if (!container) return null;
            const cards = Array.from(container.children).filter(el => el && el.tagName === 'DIV' && el.id !== 'sp-cerv-card');
            // Insertar justo antes de "7. Osteotomías" si no se encontró el módulo 6
            const ostCard = cards.find(c => {
                const t = (c.firstElementChild ? c.firstElementChild.textContent : '').trim().toLowerCase();
                return /^7\.\s*osteotom/.test(t) || /osteotom[ií]as/.test(t);
            });
            if (ostCard) return { ref: ostCard, mode: 'before' };
            // O justo después de "5. Perfil Teórico Ideal"
            const mod5Card = cards.find(c => {
                const t = (c.firstElementChild ? c.firstElementChild.textContent : '').trim().toLowerCase();
                return /^5\.\s*/.test(t) || /perfil\s*te[oó]rico|theoretical\s*profile/.test(t);
            });
            if (mod5Card) return { ref: mod5Card, mode: 'after' };
            return null;
        }

        function triggerNativeOrFallbackCL() {
            if (state.activeSubTool) startOrCancelCervTool(state.activeSubTool);
            if (nativeRefs.clBtn) {
                closeMobileSidebarSafe();
                nativeRefs.clBtn.click();
                return;
            }
            startOrCancelCervTool('cerv_cl');
        }

        // ====================================================================
        // 1. CÁLCULOS CERVICALES UNIFICADOS (RESPETA PARÁMETROS YA MEDIDOS)
        // ====================================================================
        function parseNum(v) {
            if (v === undefined || v === null || v === '') return null;
            if (typeof v === 'number') return isFinite(v) ? v : null;
            const m = String(v).replace(',', '.').match(/-?\d+(\.\d+)?/);
            return m ? parseFloat(m[0]) : null;
        }

        function computeHorizontalAngle(pts) {
            if (!pts || pts.length < 2) return null;
            const pL = (pts[0].x <= pts[1].x) ? pts[0] : pts[1];
            const pR = (pts[0].x <= pts[1].x) ? pts[1] : pts[0];
            if (Math.hypot(pR.x - pL.x, pR.y - pL.y) < 2) return null;
            const deg = Math.abs((Math.atan2(pR.y - pL.y, pR.x - pL.x) * 180) / Math.PI);
            return Math.round(deg * 10) / 10;
        }

        function computeCobbAngle(pts) {
            if (!pts || pts.length < 4) return null;
            const a1 = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
            const a2 = Math.atan2(pts[3].y - pts[2].y, pts[3].x - pts[2].x);
            let deg = Math.abs(((a1 - a2) * 180) / Math.PI);
            while (deg > 180) deg -= 180;
            if (deg > 90) deg = 180 - deg;
            return Math.round(deg * 10) / 10;
        }

        function getCervicalSummary() {
            const list = getCervMeasurements();
            const lastOf = (tp) => {
                const f = list.filter(m => m.type === tp);
                return f.length ? f[f.length - 1] : null;
            };

            const t1sM  = lastOf('cerv_t1s');
            const clM   = lastOf('cerv_cl');
            const c0c2M = lastOf('cerv_c0c2');

            const res = (typeof window.currentResults === 'object' && window.currentResults) ? window.currentResults : {};

            // T1 Slope: propio o si existiera en currentResults
            let t1s = t1sM ? computeHorizontalAngle(t1sM.points) : parseNum(res['T1S'] ?? res['T1 Slope']);

            // Lordosis Cervical C2-C7 (CL): toma primero la medición nativa de Módulo 6 si ya fue medida, o nuestra cerv_cl
            let cl = parseNum(res['C2-C7'] ?? res['CL'] ?? res['C2-C7 (CL)']);
            if (cl !== null) cl = Math.round(Math.abs(cl) * 10) / 10;
            if (cl === null && clM) cl = computeCobbAngle(clM.points);

            // C2 Tilt y cSVA ya medidos en el módulo 6 base
            const c2Tilt = parseNum(res['C2 Tilt']);
            const csvaRaw = (res['cSVA'] !== undefined && res['cSVA'] !== null && res['cSVA'] !== '') ? String(res['cSVA']) : null;

            const c0c2 = c0c2M ? computeCobbAngle(c0c2M.points) : null;

            let mismatch = null;
            let mismatchColor = '#94a3b8';
            let mismatchCatEs = '-';
            let mismatchCatEn = '-';
            if (t1s !== null && cl !== null) {
                mismatch = Math.round((t1s - cl) * 10) / 10;
                const absM = Math.abs(mismatch);
                if (absM <= 15) {
                    mismatchColor = '#34d399'; mismatchCatEs = 'Armónico'; mismatchCatEn = 'Matched';
                } else if (absM <= 20) {
                    mismatchColor = '#fbbf24'; mismatchCatEs = 'Límite'; mismatchCatEn = 'Borderline';
                } else {
                    mismatchColor = '#fb7185'; mismatchCatEs = 'Desbalance'; mismatchCatEn = 'Mismatch';
                }
            }

            const plates = getPlates();
            return {
                t1s, cl, c0c2, c2Tilt, csvaRaw,
                mismatch, mismatchColor, mismatchCatEs, mismatchCatEn,
                platesCount: plates.length
            };
        }

        window.getCervicalProSummary = getCervicalSummary;

        // ====================================================================
        // 2. RENDERIZADO DE MÉTRICAS Y PLACA CERVICAL ANTERIOR (ACDF)
        // ====================================================================
        function drawPill(targetCtx, text, x, y, borderHex, textHex, sc) {
            targetCtx.save();
            targetCtx.font = `bold ${10.5 / sc}px sans-serif`;
            const tw = targetCtx.measureText(text).width;
            const padX = 5 / sc;
            const boxH = 16.5 / sc;
            targetCtx.fillStyle = 'rgba(2, 6, 23, 0.88)';
            targetCtx.beginPath();
            if (targetCtx.roundRect) targetCtx.roundRect(x, y - boxH / 2, tw + padX * 2, boxH, 4 / sc);
            else targetCtx.rect(x, y - boxH / 2, tw + padX * 2, boxH);
            targetCtx.fill();
            targetCtx.strokeStyle = borderHex;
            targetCtx.lineWidth = 1.15 / sc;
            targetCtx.stroke();
            targetCtx.fillStyle = textHex;
            targetCtx.textAlign = 'left';
            targetCtx.textBaseline = 'middle';
            targetCtx.fillText(text, x + padX, y);
            targetCtx.restore();
        }

        function drawDot(targetCtx, pt, fillHex, sc, isLive) {
            if (!isLive) return;
            targetCtx.save();
            targetCtx.beginPath();
            targetCtx.arc(pt.x, pt.y, (isTouchLike() ? 4.8 : 3.8) / sc, 0, 2 * Math.PI);
            targetCtx.fillStyle = fillHex;
            targetCtx.fill();
            targetCtx.lineWidth = 1.2 / sc;
            targetCtx.strokeStyle = '#0f172a';
            targetCtx.stroke();
            targetCtx.restore();
        }

        function drawCervMetric(targetCtx, m, sc, isLive) {
            const clr = TOOL_META[m.type].color;
            targetCtx.save();

            if (m.type === 'cerv_t1s') {
                const deg = computeHorizontalAngle(m.points);
                if (deg === null) { targetCtx.restore(); return; }
                const pL = (m.points[0].x <= m.points[1].x) ? m.points[0] : m.points[1];
                const pR = (m.points[0].x <= m.points[1].x) ? m.points[1] : m.points[0];

                const refY = Math.max(pL.y, pR.y);
                targetCtx.beginPath();
                targetCtx.moveTo(pL.x - 14 / sc, refY);
                targetCtx.lineTo(pR.x + 14 / sc, refY);
                targetCtx.strokeStyle = 'rgba(148, 163, 184, 0.65)';
                targetCtx.lineWidth = 1.2 / sc;
                targetCtx.setLineDash([4 / sc, 4 / sc]);
                targetCtx.stroke();
                targetCtx.setLineDash([]);

                targetCtx.beginPath();
                targetCtx.moveTo(pL.x, pL.y);
                targetCtx.lineTo(pR.x, pR.y);
                targetCtx.strokeStyle = clr;
                targetCtx.lineWidth = 2.1 / sc;
                targetCtx.stroke();

                drawDot(targetCtx, pL, clr, sc, isLive);
                drawDot(targetCtx, pR, clr, sc, isLive);

                if (!m.textPos) m.textPos = { x: pR.x + 14 / sc, y: (pL.y + pR.y) / 2 };
                drawPill(targetCtx, `T1 Slope: ${deg.toFixed(1)}°`, m.textPos.x, m.textPos.y, clr, '#e0f2fe', sc);
            } else if (m.type === 'cerv_cl' || m.type === 'cerv_c0c2') {
                const deg = computeCobbAngle(m.points);
                if (deg === null) { targetCtx.restore(); return; }
                const [p0, p1, p2, p3] = m.points;

                [[p0, p1], [p2, p3]].forEach(([a, b]) => {
                    targetCtx.beginPath();
                    targetCtx.moveTo(a.x, a.y);
                    targetCtx.lineTo(b.x, b.y);
                    targetCtx.strokeStyle = clr;
                    targetCtx.lineWidth = 2.1 / sc;
                    targetCtx.stroke();
                    drawDot(targetCtx, a, clr, sc, isLive);
                    drawDot(targetCtx, b, clr, sc, isLive);
                });

                const mx1 = (p0.x + p1.x) / 2, my1 = (p0.y + p1.y) / 2;
                const mx2 = (p2.x + p3.x) / 2, my2 = (p2.y + p3.y) / 2;
                targetCtx.beginPath();
                targetCtx.moveTo(mx1, my1);
                targetCtx.lineTo(mx2, my2);
                targetCtx.strokeStyle = 'rgba(203, 213, 225, 0.45)';
                targetCtx.lineWidth = 1.1 / sc;
                targetCtx.setLineDash([4 / sc, 4 / sc]);
                targetCtx.stroke();
                targetCtx.setLineDash([]);

                if (!m.textPos) m.textPos = { x: Math.max(p0.x, p1.x, p2.x, p3.x) + 12 / sc, y: (my1 + my2) / 2 };
                const tag = m.type === 'cerv_cl' ? 'C2-C7 (CL)' : 'C0-C2';
                drawPill(targetCtx, `${tag}: ${deg.toFixed(1)}°`, m.textPos.x, m.textPos.y, clr, '#f8fafc', sc);
            }
            targetCtx.restore();
        }

        function getPlateDimensionsPx(plate, cmVal, sc) {
            const preset = PLATE_PRESETS[plate.levels || 2] || PLATE_PRESETS[2];
            const hPx = Math.max(22 / sc, mmToPx(preset.heightMm, cmVal, plate.scaleMul || 1.0));
            const thickPx = Math.max(3.6 / sc, mmToPx(2.8, cmVal, plate.scaleMul || 1.0));
            const sLenPx = Math.max(12 / sc, mmToPx(plate.screwLenMm || 14, cmVal, plate.scaleMul || 1.0));
            return { hPx, thickPx, sLenPx, screwPairs: (plate.levels || 2) + 1 };
        }

        function getPlateHandleWorld(plate, cmVal, sc) {
            const { hPx } = getPlateDimensionsPx(plate, cmVal, sc);
            const rad = ((plate.rotDeg || 0) * Math.PI) / 180;
            const dist = (hPx / 2) + (16 / sc);
            return {
                x: plate.x + Math.sin(rad) * dist,
                y: plate.y - Math.cos(rad) * dist
            };
        }

        function drawAcdfPlate(targetCtx, plate, cmVal, sc, isSelected, isLive) {
            const { hPx, thickPx, sLenPx, screwPairs } = getPlateDimensionsPx(plate, cmVal, sc);
            const dir = plate.dir || 1;
            const screwDirX = -dir;
            const rotRad = ((plate.rotDeg || 0) * Math.PI) / 180;
            const isBlue = plate.colorKey === 'blue';
            const cDark  = isBlue ? '#0c4a6e' : '#334155';
            const cMid   = isBlue ? '#0284c7' : '#94a3b8';
            const cLight = isBlue ? '#bae6fd' : '#f8fafc';
            const divRad = ((Number(plate.screwAngDeg) || 14) * Math.PI) / 180;

            targetCtx.save();
            targetCtx.translate(plate.x, plate.y);
            targetCtx.rotate(rotRad);

            if (isLive && isSelected) {
                targetCtx.save();
                targetCtx.strokeStyle = 'rgba(250, 204, 21, 0.78)';
                targetCtx.lineWidth = 1.4 / sc;
                targetCtx.setLineDash([3 / sc, 3 / sc]);
                targetCtx.strokeRect(-thickPx - 4 / sc, -hPx / 2 - 4 / sc, thickPx * 2 + 8 / sc, hPx + 8 / sc);
                targetCtx.restore();
            }

            const sWidth = Math.max(2.0 / sc, thickPx * 0.72);
            for (let i = 0; i < screwPairs; i++) {
                const frac = screwPairs > 1 ? (i / (screwPairs - 1)) : 0.5;
                const sy = (-hPx * 0.39) + frac * (hPx * 0.78);

                let ang = 0;
                if (i === 0) ang = -divRad;
                else if (i === screwPairs - 1) ang = divRad;

                const tx = screwDirX * Math.cos(ang) * sLenPx;
                const ty = sy + Math.sin(ang) * sLenPx;

                targetCtx.save();
                targetCtx.beginPath();
                targetCtx.moveTo(0, sy);
                targetCtx.lineTo(tx, ty);
                targetCtx.strokeStyle = cDark;
                targetCtx.lineWidth = sWidth + 1.1 / sc;
                targetCtx.lineCap = 'round';
                targetCtx.stroke();

                targetCtx.strokeStyle = cMid;
                targetCtx.lineWidth = sWidth;
                targetCtx.stroke();

                targetCtx.strokeStyle = cLight;
                targetCtx.lineWidth = sWidth * 0.35;
                targetCtx.stroke();

                const steps = 5;
                targetCtx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
                targetCtx.lineWidth = Math.max(0.6 / sc, sWidth * 0.25);
                for (let k = 1; k < steps; k++) {
                    const u = k / steps;
                    const rx = tx * u;
                    const ry = sy + (ty - sy) * u;
                    const nx = -Math.sin(ang) * screwDirX;
                    const ny = Math.cos(ang);
                    targetCtx.beginPath();
                    targetCtx.moveTo(rx - nx * sWidth * 0.5, ry - ny * sWidth * 0.5);
                    targetCtx.lineTo(rx + nx * sWidth * 0.5, ry + ny * sWidth * 0.5);
                    targetCtx.stroke();
                }
                targetCtx.restore();
            }

            const plateGrad = targetCtx.createLinearGradient(-thickPx, 0, thickPx, 0);
            plateGrad.addColorStop(0.0, cDark);
            plateGrad.addColorStop(0.45, cLight);
            plateGrad.addColorStop(0.80, cMid);
            plateGrad.addColorStop(1.0, cDark);

            targetCtx.beginPath();
            if (targetCtx.roundRect) targetCtx.roundRect(-thickPx / 2, -hPx / 2, thickPx, hPx, thickPx * 0.45);
            else targetCtx.rect(-thickPx / 2, -hPx / 2, thickPx, hPx);
            targetCtx.fillStyle = plateGrad;
            targetCtx.fill();
            targetCtx.strokeStyle = '#0f172a';
            targetCtx.lineWidth = 0.9 / sc;
            targetCtx.stroke();

            for (let i = 0; i < screwPairs; i++) {
                const frac = screwPairs > 1 ? (i / (screwPairs - 1)) : 0.5;
                const sy = (-hPx * 0.39) + frac * (hPx * 0.78);
                targetCtx.beginPath();
                targetCtx.arc(0, sy, Math.max(1.5 / sc, thickPx * 0.48), 0, 2 * Math.PI);
                targetCtx.fillStyle = '#0f172a';
                targetCtx.fill();
                targetCtx.strokeStyle = cLight;
                targetCtx.lineWidth = 0.7 / sc;
                targetCtx.stroke();
            }

            targetCtx.restore();

            if (isLive && isSelected) {
                const hPos = getPlateHandleWorld(plate, cmVal, sc);
                targetCtx.save();
                targetCtx.beginPath();
                targetCtx.moveTo(plate.x, plate.y);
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
                const preset = PLATE_PRESETS[plate.levels || 2] || PLATE_PRESETS[2];
                const lbl = `ACDF ${plate.levels}N (${preset.screws}T • ${plate.screwLenMm}mm)`;
                targetCtx.save();
                targetCtx.font = `bold ${9.5 / sc}px sans-serif`;
                targetCtx.textAlign = dir > 0 ? 'left' : 'right';
                targetCtx.textBaseline = 'middle';
                targetCtx.shadowColor = 'rgba(0,0,0,0.95)';
                targetCtx.shadowBlur = 3 / sc;
                targetCtx.fillStyle = cLight;
                targetCtx.fillText(lbl, plate.x + dir * (thickPx + 8 / sc), plate.y);
                targetCtx.restore();
            }
        }

        function drawCervPreview(targetCtx, sc) {
            if (!state.activeSubTool || state.activeSubTool === 'cerv_plate' || !state.tempPoints.length) return;
            const pts = state.tempPoints;
            const clr = TOOL_META[state.activeSubTool].color;
            targetCtx.save();
            pts.forEach(p => {
                targetCtx.beginPath();
                targetCtx.arc(p.x, p.y, 4.5 / sc, 0, 2 * Math.PI);
                targetCtx.fillStyle = clr;
                targetCtx.fill();
                targetCtx.strokeStyle = '#0f172a';
                targetCtx.lineWidth = 1.2 / sc;
                targetCtx.stroke();
            });
            if (pts.length >= 2) {
                targetCtx.beginPath();
                targetCtx.moveTo(pts[0].x, pts[0].y);
                targetCtx.lineTo(pts[1].x, pts[1].y);
                targetCtx.strokeStyle = clr;
                targetCtx.lineWidth = 2 / sc;
                targetCtx.stroke();
            }
            if ((pts.length === 1 || pts.length === 3) && state.hoverPt) {
                const last = pts[pts.length - 1];
                targetCtx.beginPath();
                targetCtx.moveTo(last.x, last.y);
                targetCtx.lineTo(state.hoverPt.x, state.hoverPt.y);
                targetCtx.strokeStyle = clr;
                targetCtx.lineWidth = 1.6 / sc;
                targetCtx.setLineDash([4 / sc, 3 / sc]);
                targetCtx.stroke();
            }
            targetCtx.restore();
        }

        function drawAllCervicalItems(targetCtx, measList, cmVal, sc) {
            const isLive = (typeof ctx !== 'undefined' && targetCtx === ctx);
            getCervMeasurements(measList).forEach(m => drawCervMetric(targetCtx, m, sc, isLive));
            getPlates(measList).forEach(p => drawAcdfPlate(targetCtx, p, cmVal, sc, p.id === state.selectedPlateId, isLive));
            if (isLive) drawCervPreview(targetCtx, sc);
        }

        // ====================================================================
        // 3. TRAZADO Y COLOCACIÓN DE MÉTRICAS Y PLACA ACDF
        // ====================================================================
        function getStepPrompt(subTool, stepIdx) {
            const isEs = isEsLang();
            if (subTool === 'cerv_t1s') {
                return stepIdx === 0
                    ? (isEs ? '📐 T1 Slope (1/2): Borde posterior del platillo superior de T1.' : '📐 T1 Slope (1/2): Posterior edge of T1 superior endplate.')
                    : (isEs ? '📐 T1 Slope (2/2): Borde anterior del platillo superior de T1.' : '📐 T1 Slope (2/2): Anterior edge of T1 superior endplate.');
            }
            if (subTool === 'cerv_cl') {
                const es = ['📐 C2-C7 (1/4): Borde posterior platillo inferior C2.', '📐 C2-C7 (2/4): Borde anterior platillo inferior C2.', '📐 C2-C7 (3/4): Borde posterior platillo inferior C7.', '📐 C2-C7 (4/4): Borde anterior platillo inferior C7.'];
                const en = ['📐 C2-C7 (1/4): Posterior edge of C2 inferior endplate.', '📐 C2-C7 (2/4): Anterior edge of C2 inferior endplate.', '📐 C2-C7 (3/4): Posterior edge of C7 inferior endplate.', '📐 C2-C7 (4/4): Anterior edge of C7 inferior endplate.'];
                return (isEs ? es : en)[Math.min(3, stepIdx)];
            }
            if (subTool === 'cerv_c0c2') {
                const es = ['📐 C0-C2 (1/4): Borde posterior paladar duro (McGregor).', '📐 C0-C2 (2/4): Punto más caudal de la curva occipital.', '📐 C0-C2 (3/4): Borde posterior platillo inferior C2.', '📐 C0-C2 (4/4): Borde anterior platillo inferior C2.'];
                const en = ['📐 C0-C2 (1/4): Posterior hard palate (McGregor line).', '📐 C0-C2 (2/4): Lowest point of occipital curve.', '📐 C0-C2 (3/4): Posterior edge of C2 inferior endplate.', '📐 C0-C2 (4/4): Anterior edge of C2 inferior endplate.'];
                return (isEs ? es : en)[Math.min(3, stepIdx)];
            }
            if (subTool === 'cerv_plate') {
                return isEs
                    ? `🔩 Placa ACDF (${state.plateLevels} niv.): Toca la cara anterior de los cuerpos cervicales.`
                    : `🔩 ACDF Plate (${state.plateLevels} lvl): Tap the anterior surface of the cervical bodies.`;
            }
            return '';
        }

        function startOrCancelCervTool(subTool) {
            if (state.activeSubTool === subTool) {
                state.activeSubTool = null;
                state.tempPoints = [];
                state.hoverPt = null;
                if (typeof deactivateTool === 'function') deactivateTool();
                refreshAllCervUI();
                if (typeof draw === 'function') draw();
                return;
            }
            if (typeof bgImage === 'undefined' || !bgImage) {
                if (typeof updateStatus === 'function') {
                    updateStatus(isEsLang() ? '⚠️ Carga una radiografía cervical lateral primero.' : '⚠️ Load a lateral cervical X-Ray first.', true);
                }
                return;
            }
            state.activeSubTool = subTool;
            state.tempPoints = [];
            state.hoverPt = null;
            if (typeof activateTool === 'function') activateTool('cervical_pro', subTool, subTool);
            closeMobileSidebarSafe();
            openOrToggleCervPanel(true);
            refreshAllCervUI();
            if (typeof updateStatus === 'function') updateStatus(getStepPrompt(subTool, 0));
        }

        function handleCervTap(logX, logY) {
            const now = Date.now();
            if (now - lastTapTs < 190) return;
            lastTapTs = now;

            if (state.activeSubTool === 'cerv_plate') {
                const defaultDir = (typeof gazeDirection !== 'undefined' && gazeDirection) ? gazeDirection : 1;
                const newPlate = {
                    id: Date.now() + Math.floor(Math.random() * 1000),
                    type: 'cerv_plate',
                    x: logX,
                    y: logY,
                    levels: state.plateLevels,
                    colorKey: state.plateColor,
                    screwLenMm: state.plateScrewLenMm,
                    screwAngDeg: state.plateScrewAngDeg,
                    rotDeg: state.plateRotDeg,
                    scaleMul: state.plateScaleMul,
                    dir: defaultDir
                };
                measurements.push(newPlate);
                if (typeof stageData !== 'undefined' && stageData[currentStage]) stageData[currentStage].measurements = measurements;
                state.selectedPlateId = newPlate.id;
                state.plateDir = defaultDir;
                state.activeSubTool = null;
                if (typeof deactivateTool === 'function') deactivateTool();
                refreshAllCervUI();
                if (typeof draw === 'function') draw();
                if (typeof updateStatus === 'function') {
                    updateStatus(isEsLang()
                        ? `✅ Placa ACDF (${newPlate.levels} niv.) colocada. Arrastra la placa para mover o el punto amarillo para inclinar.`
                        : `✅ ACDF Plate (${newPlate.levels} lvl) placed. Drag plate to move or yellow handle to tilt.`);
                }
                return;
            }

            const spec = TOOL_META[state.activeSubTool];
            if (!spec) return;

            state.tempPoints.push({ x: logX, y: logY });
            if (state.tempPoints.length < spec.pts) {
                if (typeof updateStatus === 'function') updateStatus(getStepPrompt(state.activeSubTool, state.tempPoints.length));
                refreshAllCervUI();
                if (typeof draw === 'function') draw();
                return;
            }

            const finishedType = state.activeSubTool;
            const pts = state.tempPoints.map(p => ({ x: p.x, y: p.y }));
            measurements = measurements.filter(m => m.type !== finishedType);
            measurements.push({
                id: Date.now() + Math.floor(Math.random() * 1000),
                type: finishedType,
                points: pts
            });
            if (typeof stageData !== 'undefined' && stageData[currentStage]) stageData[currentStage].measurements = measurements;

            state.activeSubTool = null;
            state.tempPoints = [];
            state.hoverPt = null;
            if (typeof deactivateTool === 'function') deactivateTool();
            refreshAllCervUI();
            if (typeof draw === 'function') draw();
        }

        function applyPlateProp(prop, val) {
            const sel = getSelectedPlate();
            if (!sel) return;
            sel[prop] = val;
            if (typeof draw === 'function') draw();
            refreshAllCervUI();
        }

        function loadStateFromPlate(p) {
            if (!p) return;
            state.selectedPlateId = p.id;
            state.plateLevels = p.levels || 2;
            state.plateColor = p.colorKey || 'titanium';
            state.plateScrewLenMm = p.screwLenMm || 14;
            state.plateScrewAngDeg = p.screwAngDeg || 14;
            state.plateRotDeg = p.rotDeg || 0;
            state.plateScaleMul = p.scaleMul || 1.0;
            state.plateDir = p.dir || 1;
            refreshAllCervUI();
        }

        // ====================================================================
        // 4. PANEL FLOTANTE EN PANTALLA (#sp-cerv-float-panel) + TARJETA #6 UNIFICADA
        // ====================================================================
        function buildCervMetricsHtml() {
            const isEs = isEsLang();
            const s = getCervicalSummary();
            const rows = [];
            if (s.c2Tilt !== null) {
                rows.push(`<div class="flex justify-between"><span class="text-gray-400">C2 Tilt:</span><strong class="text-cyan-300">${s.c2Tilt.toFixed(1)}°</strong></div>`);
            }
            if (s.csvaRaw !== null) {
                rows.push(`<div class="flex justify-between"><span class="text-gray-400">cSVA:</span><strong class="text-amber-300">${esc(s.csvaRaw)}</strong></div>`);
            }
            rows.push(`<div class="flex justify-between"><span class="text-gray-400">T1 Slope (T1S):</span><strong class="text-sky-300">${s.t1s !== null ? s.t1s.toFixed(1) + '°' : '-'}</strong></div>`);
            rows.push(`<div class="flex justify-between"><span class="text-gray-400">C2-C7 (CL):</span><strong class="text-emerald-300">${s.cl !== null ? s.cl.toFixed(1) + '°' : '-'}</strong></div>`);
            if (s.mismatch !== null) {
                rows.push(`<div class="flex justify-between"><span class="text-gray-400">Mismatch (T1S − CL):</span><strong style="color:${s.mismatchColor}">${s.mismatch.toFixed(1)}° (${esc(isEs ? s.mismatchCatEs : s.mismatchCatEn)})</strong></div>`);
            } else {
                rows.push(`<div class="flex justify-between"><span class="text-gray-400">Mismatch (T1S − CL):</span><span class="text-gray-500">-</span></div>`);
            }
            rows.push(`<div class="flex justify-between"><span class="text-gray-400">C0-C2 (McGregor):</span><strong class="text-purple-300">${s.c0c2 !== null ? s.c0c2.toFixed(1) + '°' : '-'}</strong></div>`);
            return rows.join('');
        }

        function ensureFloatingCervPanel() {
            let panel = document.getElementById('sp-cerv-float-panel');
            if (panel) return panel;

            const container = document.getElementById('canvas-container') || document.body;
            const lvlBtns = [1, 2, 3, 4].map(n =>
                `<button type="button" data-cerv-fl-lvl="${n}" class="flex-1 py-0.5 rounded text-[10px] font-bold bg-gray-800 text-gray-300 border border-gray-700">${n}N</button>`
            ).join('');

            panel = document.createElement('div');
            panel.id = 'sp-cerv-float-panel';
            panel.className = 'hidden absolute top-14 right-2 sm:right-3 bg-gray-950/95 border border-purple-500/85 rounded-xl shadow-2xl z-40 backdrop-blur-md select-none text-xs text-gray-200 overflow-hidden';
            panel.style.width = window.innerWidth < 640 ? '272px' : '305px';
            panel.style.maxWidth = '94vw';

            panel.innerHTML = `
                <div id="sp-cerv-fl-hdr" class="flex items-center justify-between gap-2 bg-gray-900 px-3 py-2 border-b border-gray-800 cursor-move">
                    <div class="flex items-center gap-1.5 pointer-events-none">
                        <span>🦴</span>
                        <span id="sp-cerv-fl-title" class="font-bold text-purple-300 text-[11.5px]">Perfil Cervical y Placa ACDF</span>
                    </div>
                    <div class="flex items-center gap-1">
                        <button type="button" id="sp-cerv-fl-min" class="text-gray-300 hover:text-white bg-gray-800 rounded px-1.5 py-0.5 text-[11px] font-bold leading-none">−</button>
                        <button type="button" id="sp-cerv-fl-close" class="text-gray-300 hover:text-white bg-gray-800 rounded px-1.5 py-0.5 text-[11px] font-bold leading-none">&times;</button>
                    </div>
                </div>
                <div id="sp-cerv-fl-body" class="p-2.5 space-y-2 cursor-default max-h-[76vh] overflow-y-auto">
                    <div id="sp-cerv-fl-step" class="hidden bg-amber-950/60 border border-amber-500/70 rounded-lg px-2 py-1 text-[10px] text-amber-200 font-bold"></div>

                    <div class="grid grid-cols-3 gap-1">
                        <button type="button" id="cerv-fl-t1s" class="bg-sky-900/70 hover:bg-sky-700 text-sky-100 border border-sky-500/60 rounded py-1 text-[10px] font-bold">T1 Slope</button>
                        <button type="button" id="cerv-fl-cl" class="bg-emerald-900/70 hover:bg-emerald-700 text-emerald-100 border border-emerald-500/60 rounded py-1 text-[10px] font-bold">C2-C7</button>
                        <button type="button" id="cerv-fl-c0c2" class="bg-purple-900/70 hover:bg-purple-700 text-purple-100 border border-purple-500/60 rounded py-1 text-[10px] font-bold">C0-C2</button>
                    </div>

                    <div id="sp-cerv-fl-metrics" class="bg-gray-900/90 border border-gray-800 rounded-lg p-2 space-y-0.5 text-[10.5px]"></div>

                    <div class="bg-gray-900/80 border border-sky-800/60 rounded-lg p-2 space-y-1.5">
                        <div class="flex items-center justify-between gap-1">
                            <span class="text-[10px] font-bold text-sky-300 uppercase">Placa ACDF</span>
                            <div class="flex items-center gap-1">
                                <button type="button" id="cerv-fl-col-ti" class="px-1.5 py-0.5 rounded text-[9.5px] font-bold">Ti</button>
                                <button type="button" id="cerv-fl-col-bl" class="px-1.5 py-0.5 rounded text-[9.5px] font-bold">Azul</button>
                                <button type="button" id="cerv-fl-flip" title="Voltear lado anterior / Flip anterior side" class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-gray-800 hover:bg-gray-700 text-amber-300 border border-gray-700">⇄</button>
                            </div>
                        </div>
                        <div class="flex gap-1">${lvlBtns}</div>
                        <button type="button" id="cerv-fl-place-plate" class="w-full bg-sky-600 hover:bg-sky-500 text-white font-extrabold py-1.5 rounded text-[11px] border border-sky-400 shadow">🔩 Colocar Placa ACDF</button>
                        <div class="grid grid-cols-2 gap-2 pt-0.5">
                            <div>
                                <div class="flex justify-between text-[9.5px] text-gray-400"><span>Torn.</span><span id="cerv-fl-slen-v" class="text-sky-300 font-bold">14mm</span></div>
                                <input type="range" id="cerv-fl-slen" min="10" max="20" step="1" value="14" class="w-full accent-sky-400">
                            </div>
                            <div>
                                <div class="flex justify-between text-[9.5px] text-gray-400"><span>Esc.</span><span id="cerv-fl-sc-v" class="text-purple-300 font-bold">1.0×</span></div>
                                <input type="range" id="cerv-fl-sc" min="60" max="150" step="5" value="100" class="w-full accent-purple-400">
                            </div>
                        </div>
                        <div class="flex justify-end pt-0.5">
                            <button type="button" id="cerv-fl-del-plate" class="bg-red-900/75 hover:bg-red-700 text-red-100 font-bold px-2 py-0.5 rounded text-[10px]">🗑️ Placa</button>
                        </div>
                    </div>
                </div>
            `;

            container.appendChild(panel);

            ['mousedown', 'touchstart', 'pointerdown', 'wheel'].forEach(ev => {
                panel.addEventListener(ev, e => e.stopPropagation(), { passive: ev === 'wheel' || ev === 'touchstart' });
            });

            const hdr = document.getElementById('sp-cerv-fl-hdr');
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
                panel.style.top = `${Math.max(4, Math.min(ph - 42, dragP.oy + (cy - dragP.sy)))}px`;
            };
            const endD = () => { dragP = null; };

            hdr.addEventListener('mousedown', e => { if (e.target.tagName !== 'BUTTON') startD(e.clientX, e.clientY); });
            window.addEventListener('mousemove', e => { if (dragP) moveD(e.clientX, e.clientY); });
            window.addEventListener('mouseup', endD);
            hdr.addEventListener('touchstart', e => { if (e.target.tagName !== 'BUTTON' && e.touches.length === 1) startD(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
            window.addEventListener('touchmove', e => { if (dragP && e.touches.length === 1) moveD(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
            window.addEventListener('touchend', endD);

            document.getElementById('sp-cerv-fl-close').onclick = () => { state.floatOpen = false; panel.classList.add('hidden'); };
            document.getElementById('sp-cerv-fl-min').onclick = () => {
                state.floatCollapsed = !state.floatCollapsed;
                document.getElementById('sp-cerv-fl-body').classList.toggle('hidden', state.floatCollapsed);
                document.getElementById('sp-cerv-fl-min').innerText = state.floatCollapsed ? '+' : '−';
            };

            document.getElementById('cerv-fl-t1s').onclick = () => startOrCancelCervTool('cerv_t1s');
            document.getElementById('cerv-fl-cl').onclick  = triggerNativeOrFallbackCL;
            document.getElementById('cerv-fl-c0c2').onclick = () => startOrCancelCervTool('cerv_c0c2');
            document.getElementById('cerv-fl-place-plate').onclick = () => startOrCancelCervTool('cerv_plate');
            panel.querySelectorAll('[data-cerv-fl-lvl]').forEach(btn => {
                btn.onclick = () => {
                    state.plateLevels = Number(btn.getAttribute('data-cerv-fl-lvl')) || 2;
                    applyPlateProp('levels', state.plateLevels);
                    refreshAllCervUI();
                };
            });
            document.getElementById('cerv-fl-col-ti').onclick = () => { state.plateColor = 'titanium'; applyPlateProp('colorKey', 'titanium'); refreshAllCervUI(); };
            document.getElementById('cerv-fl-col-bl').onclick = () => { state.plateColor = 'blue'; applyPlateProp('colorKey', 'blue'); refreshAllCervUI(); };
            document.getElementById('cerv-fl-flip').onclick = () => {
                const sel = getSelectedPlate();
                if (sel) { sel.dir = sel.dir === -1 ? 1 : -1; state.plateDir = sel.dir; if (typeof draw === 'function') draw(); }
                else state.plateDir = state.plateDir === -1 ? 1 : -1;
            };
            document.getElementById('cerv-fl-slen').addEventListener('input', function() {
                state.plateScrewLenMm = Number(this.value) || 14;
                applyPlateProp('screwLenMm', state.plateScrewLenMm);
            });
            document.getElementById('cerv-fl-sc').addEventListener('input', function() {
                state.plateScaleMul = (Number(this.value) || 100) / 100;
                applyPlateProp('scaleMul', state.plateScaleMul);
            });
            document.getElementById('cerv-fl-del-plate').onclick = () => {
                const sel = getSelectedPlate();
                if (!sel) return;
                measurements = measurements.filter(m => m.id !== sel.id);
                if (typeof stageData !== 'undefined' && stageData[currentStage]) stageData[currentStage].measurements = measurements;
                const rem = getPlates();
                state.selectedPlateId = rem.length ? rem[rem.length - 1].id : null;
                refreshAllCervUI();
                if (typeof draw === 'function') draw();
            };

            return panel;
        }

        function openOrToggleCervPanel(forceOpen) {
            const panel = ensureFloatingCervPanel();
            state.floatOpen = forceOpen ? true : !state.floatOpen;
            if (state.floatOpen) {
                closeMobileSidebarSafe();
                state.floatCollapsed = false;
                document.getElementById('sp-cerv-fl-body').classList.remove('hidden');
                document.getElementById('sp-cerv-fl-min').innerText = '−';
                panel.classList.remove('hidden');
                refreshAllCervUI();
            } else {
                panel.classList.add('hidden');
            }
        }

        function refreshAllCervUI() {
            const isEs = isEsLang();
            const metricsHtml = buildCervMetricsHtml();
            ['sp-cerv-side-metrics', 'sp-cerv-fl-metrics'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.innerHTML = metricsHtml;
            });

            document.querySelectorAll('[data-cerv-lvl], [data-cerv-fl-lvl]').forEach(btn => {
                const n = Number(btn.getAttribute('data-cerv-lvl') || btn.getAttribute('data-cerv-fl-lvl'));
                const act = n === state.plateLevels;
                btn.className = act
                    ? 'flex-1 py-0.5 rounded text-[10px] font-extrabold bg-sky-600 text-white border border-sky-400'
                    : 'flex-1 py-0.5 rounded text-[10px] font-semibold bg-gray-800 text-gray-300 border border-gray-700 hover:bg-gray-700';
            });

            const isTi = state.plateColor !== 'blue';
            [['cerv-col-ti', 'cerv-col-bl'], ['cerv-fl-col-ti', 'cerv-fl-col-bl']].forEach(([iTi, iBl]) => {
                const a = document.getElementById(iTi), b = document.getElementById(iBl);
                if (a && b) {
                    a.className = isTi ? 'px-1.5 py-0.5 rounded text-[9.5px] font-bold bg-slate-600 text-white border border-slate-300' : 'px-1.5 py-0.5 rounded text-[9.5px] font-semibold bg-gray-800 text-gray-400 border border-gray-700';
                    b.className = !isTi ? 'px-1.5 py-0.5 rounded text-[9.5px] font-bold bg-sky-600 text-white border border-sky-300' : 'px-1.5 py-0.5 rounded text-[9.5px] font-semibold bg-gray-800 text-gray-400 border border-gray-700';
                }
            });

            const setBtn = (id, subTool, txt, cls) => {
                const b = document.getElementById(id);
                if (!b) return;
                if (state.activeSubTool === subTool) {
                    b.innerText = isEs ? '❌ Cancelar' : '❌ Cancel';
                    b.className = cls.replace(/bg-[a-z]+-\d+(\/\d+)?/g, 'bg-rose-700') + ' ring-1 ring-rose-400';
                } else {
                    b.innerText = txt;
                    b.className = cls;
                }
            };

            setBtn('cerv-btn-t1s', 'cerv_t1s', tr('cerv_btn_t1s', '📐 T1 Slope'), 'tool-btn w-full border border-sky-500/70 bg-sky-950/40 hover:bg-sky-800/60 text-sky-200 rounded px-2 py-1.5 text-[11px] font-bold');
            setBtn('cerv-btn-cl', 'cerv_cl', tr('cerv_btn_cl', '📐 C2-C7 CL'), 'tool-btn w-full border border-emerald-500/70 bg-emerald-950/40 hover:bg-emerald-800/60 text-emerald-200 rounded px-2 py-1.5 text-[11px] font-bold');
            setBtn('cerv-btn-c0c2', 'cerv_c0c2', tr('cerv_btn_c0c2', '📐 C0-C2'), 'tool-btn w-full border border-purple-500/70 bg-purple-950/40 hover:bg-purple-800/60 text-purple-200 rounded px-2 py-1.5 text-[11px] font-bold');
            setBtn('cerv-btn-plate', 'cerv_plate', tr('cerv_btn_plate', '🔩 Place ACDF Plate'), 'tool-btn w-full border border-sky-400 bg-sky-700/70 hover:bg-sky-600 text-white rounded px-2 py-1.5 text-xs font-extrabold');

            setBtn('cerv-fl-t1s', 'cerv_t1s', 'T1 Slope', 'bg-sky-900/70 hover:bg-sky-700 text-sky-100 border border-sky-500/60 rounded py-1 text-[10px] font-bold');
            setBtn('cerv-fl-cl', 'cerv_cl', 'C2-C7', 'bg-emerald-900/70 hover:bg-emerald-700 text-emerald-100 border border-emerald-500/60 rounded py-1 text-[10px] font-bold');
            setBtn('cerv-fl-c0c2', 'cerv_c0c2', 'C0-C2', 'bg-purple-900/70 hover:bg-purple-700 text-purple-100 border border-purple-500/60 rounded py-1 text-[10px] font-bold');
            setBtn('cerv-fl-place-plate', 'cerv_plate', isEs ? `🔩 Colocar Placa (${state.plateLevels}N)` : `🔩 Place Plate (${state.plateLevels}L)`, 'w-full bg-sky-600 hover:bg-sky-500 text-white font-extrabold py-1.5 rounded text-[11px] border border-sky-400 shadow');

            const sl1 = document.getElementById('cerv-slen-sl'), slv1 = document.getElementById('cerv-slen-v');
            if (sl1 && slv1) { sl1.value = state.plateScrewLenMm; slv1.innerText = `${state.plateScrewLenMm} mm`; }
            const flSl = document.getElementById('cerv-fl-slen'), flSlV = document.getElementById('cerv-fl-slen-v');
            if (flSl && flSlV) { flSl.value = state.plateScrewLenMm; flSlV.innerText = `${state.plateScrewLenMm}mm`; }

            const sa1 = document.getElementById('cerv-sang-sl'), sav1 = document.getElementById('cerv-sang-v');
            if (sa1 && sav1) { sa1.value = state.plateScrewAngDeg; sav1.innerText = `${state.plateScrewAngDeg}°`; }

            const sc1 = document.getElementById('cerv-sc-sl'), scv1 = document.getElementById('cerv-sc-v');
            if (sc1 && scv1) { sc1.value = Math.round(state.plateScaleMul * 100); scv1.innerText = `${state.plateScaleMul.toFixed(2)}×`; }
            const flSc = document.getElementById('cerv-fl-sc'), flScV = document.getElementById('cerv-fl-sc-v');
            if (flSc && flScV) { flSc.value = Math.round(state.plateScaleMul * 100); flScV.innerText = `${state.plateScaleMul.toFixed(1)}×`; }

            const stepBox = document.getElementById('sp-cerv-fl-step');
            if (stepBox) {
                if (state.activeSubTool) {
                    stepBox.textContent = getStepPrompt(state.activeSubTool, state.tempPoints.length);
                    stepBox.classList.remove('hidden');
                } else {
                    stepBox.classList.add('hidden');
                }
            }
            const flTitle = document.getElementById('sp-cerv-fl-title');
            if (flTitle) flTitle.textContent = isEs ? 'Perfil Cervical y Placa ACDF' : 'Cervical Profile & ACDF Plate';
        }

        function injectUnifiedCervicalCard() {
            const old = document.getElementById('sp-cerv-card');
            if (old) old.remove();

            const container = getSidebarCardsContainer();
            if (!container) return;

            const nativeMod6 = findNativeModule6Card(container);
            const fallbackAnchor = nativeMod6 ? null : findFallbackAnchorForSlot6(container);

            const lvlBtns = [1, 2, 3, 4].map(n =>
                `<button type="button" data-cerv-lvl="${n}" class="flex-1 py-0.5 rounded text-[10px] font-bold bg-gray-800 text-gray-300 border border-gray-700">${n}N</button>`
            ).join('');

            const card = document.createElement('div');
            card.id = 'sp-cerv-card';
            card.className = 'border border-purple-700/80 rounded-lg overflow-hidden';
            card.innerHTML = `
                <div class="bg-purple-900/35 px-3 py-2 text-sm font-semibold text-purple-300" data-i18n="mod_6_unified">6. Cervical Sagittal Profile & ACDF Plate</div>
                <div class="p-3 bg-gray-900/50 space-y-2.5">
                    <span class="text-[10px] text-gray-400 uppercase tracking-wider block" data-i18n="cerv_sub">C2-C7, cSVA, T1 Slope, C0-C2, T1S-CL & Anterior Plate</span>

                    <button type="button" id="cerv-btn-panel" class="w-full border border-purple-500 bg-purple-600/25 hover:bg-purple-600 text-purple-200 hover:text-white rounded px-2 py-2 text-xs font-bold transition-colors shadow" data-i18n="cerv_btn_panel">📐 Live Cervical & ACDF Panel</button>

                    <!-- Bloque A: Mediciones nativas adoptadas del Módulo 6 (sin choques ni duplicados) -->
                    <div id="sp-cerv-base-box" class="hidden bg-gray-950/80 border border-gray-800 rounded-lg p-2 space-y-1.5">
                        <span class="text-[10px] font-bold uppercase text-cyan-300 block" data-i18n="cerv_base_hdr">Base Cervical Measurements</span>
                        <div id="sp-cerv-native-slot" class="space-y-1.5"></div>
                    </div>

                    <!-- Bloque B: Parámetros avanzados + Lectura unificada (toma en cuenta lo ya medido) -->
                    <div class="bg-gray-950/80 border border-gray-800 rounded-lg p-2 space-y-1.5">
                        <span class="text-[10px] font-bold uppercase text-purple-300 block" data-i18n="cerv_adv_hdr">Advanced Alignment (T1S • C0-C2 • Mismatch)</span>
                        <div class="space-y-1">
                            <button type="button" id="cerv-btn-t1s" data-i18n="cerv_btn_t1s">📐 T1 Slope (2 pts)</button>
                            <button type="button" id="cerv-btn-cl" data-i18n="cerv_btn_cl">📐 C2-C7 CL (4 pts)</button>
                            <button type="button" id="cerv-btn-c0c2" data-i18n="cerv_btn_c0c2">📐 C0-C2 Angle (4 pts)</button>
                        </div>
                        <div id="sp-cerv-side-metrics" class="pt-1.5 border-t border-gray-800 space-y-0.5 text-[10.5px]"></div>
                    </div>

                    <!-- Bloque C: Material de síntesis separado abajo (Placa Cervical Anterior ACDF) -->
                    <div class="bg-gray-950/80 border border-sky-800/60 rounded-lg p-2 space-y-1.5">
                        <div class="flex items-center justify-between gap-1">
                            <span class="text-[10px] font-bold uppercase text-sky-300" data-i18n="cerv_plate_hdr">Fixation • Anterior Cervical Plate (ACDF)</span>
                            <div class="flex items-center gap-1">
                                <button type="button" id="cerv-col-ti">Ti</button>
                                <button type="button" id="cerv-col-bl">Azul</button>
                            </div>
                        </div>
                        <div class="flex items-center gap-1.5">
                            <span class="text-[10px] text-gray-400" data-i18n="cerv_lvl_lbl">Levels:</span>
                            <div class="flex gap-1 flex-1">${lvlBtns}</div>
                        </div>
                        <button type="button" id="cerv-btn-plate" data-i18n="cerv_btn_plate">🔩 Place ACDF Plate</button>
                        <div class="space-y-1">
                            <div class="flex justify-between text-[10px]"><span class="text-gray-400" data-i18n="cerv_slen_lbl">Screw length:</span><span id="cerv-slen-v" class="font-bold text-sky-300">14 mm</span></div>
                            <input type="range" id="cerv-slen-sl" min="10" max="20" step="1" value="14" class="w-full accent-sky-400">
                        </div>
                        <div class="space-y-1">
                            <div class="flex justify-between text-[10px]"><span class="text-gray-400" data-i18n="cerv_sang_lbl">Divergence:</span><span id="cerv-sang-v" class="font-bold text-emerald-300">14°</span></div>
                            <input type="range" id="cerv-sang-sl" min="0" max="25" step="1" value="14" class="w-full accent-emerald-400">
                        </div>
                        <div class="space-y-1">
                            <div class="flex justify-between text-[10px]"><span class="text-gray-400" data-i18n="cerv_scale_lbl">Visual scale:</span><span id="cerv-sc-v" class="font-bold text-purple-300">1.00×</span></div>
                            <input type="range" id="cerv-sc-sl" min="60" max="150" step="5" value="100" class="w-full accent-purple-400">
                        </div>
                        <div class="flex justify-end pt-0.5">
                            <button type="button" id="cerv-btn-clear" data-i18n="cerv_clear" class="bg-red-900/60 hover:bg-red-700 text-red-200 border border-red-800 rounded px-2 py-0.5 text-[9.5px] font-bold">Clear</button>
                        </div>
                    </div>
                </div>
            `;

            // Insertar EXACTAMENTE en posición #6 (reemplazando visualmente al módulo 6 original)
            if (nativeMod6 && nativeMod6.parentNode === container) {
                container.insertBefore(card, nativeMod6);
                nativeRefs.oldCard = nativeMod6;

                // Mover los controles reales del módulo 6 dentro de #sp-cerv-native-slot conservando sus eventos nativos
                const nativeBodyKids = Array.from(nativeMod6.children).slice(1);
                const slotEl = card.querySelector('#sp-cerv-native-slot');
                const baseBox = card.querySelector('#sp-cerv-base-box');

                if (nativeBodyKids.length && slotEl) {
                    nativeBodyKids.forEach(node => {
                        node.style.display = '';
                        node.style.padding = '0';
                        node.style.background = 'transparent';
                        slotEl.appendChild(node);
                    });

                    const adoptedBtns = Array.from(slotEl.querySelectorAll('button'));
                    nativeRefs.adoptedCount = adoptedBtns.length;
                    if (adoptedBtns.length > 0 && baseBox) {
                        baseBox.classList.remove('hidden');
                        // Detectar si el módulo 6 ya trae su propio botón de Lordosis C2-C7 para no duplicarlo
                        nativeRefs.clBtn = adoptedBtns.find(b => {
                            const meta = `${b.id || ''} ${b.getAttribute('onclick') || ''} ${b.getAttribute('data-i18n') || ''} ${b.textContent || ''}`.toLowerCase();
                            return /c2[\s-]*c7|lordosis\s*cerv|cerv.*lord/.test(meta);
                        }) || null;

                        if (nativeRefs.clBtn) {
                            const dupClBtn = card.querySelector('#cerv-btn-cl');
                            if (dupClBtn) dupClBtn.classList.add('hidden');
                        }
                    }
                }

                // Ocultar definitivamente el cascarón antiguo del módulo 6
                nativeMod6.dataset.spMergedHidden = '1';
                nativeMod6.style.display = 'none';
            } else if (fallbackAnchor) {
                if (fallbackAnchor.mode === 'before') {
                    container.insertBefore(card, fallbackAnchor.ref);
                } else {
                    container.insertBefore(card, fallbackAnchor.ref.nextSibling);
                }
            } else {
                container.appendChild(card);
            }

            document.getElementById('cerv-btn-panel').onclick = () => openOrToggleCervPanel(false);
            document.getElementById('cerv-btn-t1s').onclick   = () => startOrCancelCervTool('cerv_t1s');
            document.getElementById('cerv-btn-cl').onclick    = triggerNativeOrFallbackCL;
            document.getElementById('cerv-btn-c0c2').onclick  = () => startOrCancelCervTool('cerv_c0c2');
            document.getElementById('cerv-btn-plate').onclick = () => startOrCancelCervTool('cerv_plate');

            card.querySelectorAll('[data-cerv-lvl]').forEach(btn => {
                btn.onclick = () => {
                    state.plateLevels = Number(btn.getAttribute('data-cerv-lvl')) || 2;
                    applyPlateProp('levels', state.plateLevels);
                    refreshAllCervUI();
                };
            });
            document.getElementById('cerv-col-ti').onclick = () => { state.plateColor = 'titanium'; applyPlateProp('colorKey', 'titanium'); refreshAllCervUI(); };
            document.getElementById('cerv-col-bl').onclick = () => { state.plateColor = 'blue'; applyPlateProp('colorKey', 'blue'); refreshAllCervUI(); };
            document.getElementById('cerv-slen-sl').addEventListener('input', function() { state.plateScrewLenMm = Number(this.value) || 14; applyPlateProp('screwLenMm', state.plateScrewLenMm); });
            document.getElementById('cerv-sang-sl').addEventListener('input', function() { state.plateScrewAngDeg = Number(this.value) || 14; applyPlateProp('screwAngDeg', state.plateScrewAngDeg); });
            document.getElementById('cerv-sc-sl').addEventListener('input', function() { state.plateScaleMul = (Number(this.value) || 100) / 100; applyPlateProp('scaleMul', state.plateScaleMul); });
            document.getElementById('cerv-btn-clear').onclick = () => {
                measurements = measurements.filter(m => !m || (!TOOL_META[m.type] && m.type !== 'cerv_plate'));
                if (typeof stageData !== 'undefined' && stageData[currentStage]) stageData[currentStage].measurements = measurements;
                state.selectedPlateId = null;
                refreshAllCervUI();
                if (typeof draw === 'function') draw();
            };

            refreshAllCervUI();
        }

        // ====================================================================
        // 5. HIT-TEST, ARRASTRE TÁCTIL/MOUSE DE LA PLACA Y ENGANCHES
        // ====================================================================
        function hitTestPlate(x, y, touchBoost) {
            const sc = baseScale * zoomScale;
            const plates = getPlates();
            const rHandle = (touchBoost ? 24 : 15) / sc;
            const pad = (touchBoost ? 18 : 11) / sc;

            for (let i = plates.length - 1; i >= 0; i--) {
                const p = plates[i];
                if (p.id === state.selectedPlateId) {
                    const h = getPlateHandleWorld(p, window.cmPerPx, sc);
                    if (Math.hypot(x - h.x, y - h.y) < rHandle) {
                        return { type: 'plateRot', item: p, offX: 0, offY: 0 };
                    }
                }
                const { hPx, thickPx, sLenPx } = getPlateDimensionsPx(p, window.cmPerPx, sc);
                const rot = -((p.rotDeg || 0) * Math.PI) / 180;
                const lx = (x - p.x) * Math.cos(rot) - (y - p.y) * Math.sin(rot);
                const ly = (x - p.x) * Math.sin(rot) + (y - p.y) * Math.cos(rot);
                const dir = p.dir || 1;
                const minX = dir > 0 ? (-sLenPx * 0.7 - pad) : (-thickPx - pad);
                const maxX = dir > 0 ? (thickPx + pad) : (sLenPx * 0.7 + pad);
                if (lx >= minX && lx <= maxX && Math.abs(ly) <= (hPx / 2 + pad)) {
                    return { type: 'plateMove', item: p, offX: p.x - x, offY: p.y - y };
                }
            }
            return null;
        }

        function applyPlateDrag(pos) {
            if (!plateDragState || !plateDragState.item) return false;
            const p = plateDragState.item;
            if (plateDragState.type === 'plateMove') {
                p.x = pos.x + plateDragState.offX;
                p.y = pos.y + plateDragState.offY;
                draw();
                return true;
            }
            if (plateDragState.type === 'plateRot') {
                const deg = Math.max(-55, Math.min(55, Math.round((Math.atan2(pos.x - p.x, -(pos.y - p.y)) * 180) / Math.PI)));
                p.rotDeg = deg;
                state.plateRotDeg = deg;
                draw();
                return true;
            }
            return false;
        }

        if (typeof draw === 'function') {
            const prevDraw = draw;
            draw = function() {
                prevDraw.apply(this, arguments);
                if (typeof bgImage !== 'undefined' && bgImage) {
                    const sc = baseScale * zoomScale;
                    ctx.save(); ctx.translate(panX, panY); ctx.scale(sc, sc);
                    drawAllCervicalItems(ctx, measurements, window.cmPerPx, sc);
                    ctx.restore();
                }
                refreshAllCervUI();
            };
        }

        if (typeof renderStageOnContext === 'function') {
            const prevRender = renderStageOnContext;
            renderStageOnContext = function(cCtx, sData, panXVal, panYVal, sc) {
                const res = prevRender.apply(this, arguments);
                if (sData && sData.bgImage && sData.measurements) {
                    cCtx.save(); cCtx.translate(panXVal, panYVal); cCtx.scale(sc, sc);
                    drawAllCervicalItems(cCtx, sData.measurements, sData.cmPerPx, sc);
                    cCtx.restore();
                }
                return res;
            };
        }

        if (typeof checkHit === 'function') {
            const prevHit = checkHit;
            checkHit = function(x, y) {
                const pHit = hitTestPlate(x, y, isTouchLike());
                if (pHit) {
                    loadStateFromPlate(pHit.item);
                    return { type: pHit.type, item: pHit.item };
                }
                const sc = baseScale * zoomScale;
                const r = (isTouchLike() ? 22 : 14) / sc;
                const items = getCervMeasurements();
                for (let i = items.length - 1; i >= 0; i--) {
                    const m = items[i];
                    if (m.textPos && x >= m.textPos.x - 6 / sc && x <= m.textPos.x + 145 / sc && y >= m.textPos.y - 12 / sc && y <= m.textPos.y + 12 / sc) {
                        return { type: 'text', item: m };
                    }
                    for (let j = 0; j < m.points.length; j++) {
                        if (Math.hypot(x - m.points[j].x, y - m.points[j].y) < r) {
                            return { type: 'point', item: m, index: j };
                        }
                    }
                }
                return prevHit.apply(this, arguments);
            };
        }

        if (typeof canvas !== 'undefined' && canvas) {
            let cervClickStart = null;

            canvas.addEventListener('mousedown', function(e) {
                if (e.button !== 0 || !bgImage) return;
                const pos = getLogicalPos(e);
                if (state.activeSubTool && activeTool === 'cervical_pro') {
                    cervClickStart = { x: e.clientX, y: e.clientY, logX: pos.x, logY: pos.y };
                    return;
                }
                if (!activeTool) {
                    const pHit = hitTestPlate(pos.x, pos.y, false);
                    if (pHit) {
                        plateDragState = pHit;
                        loadStateFromPlate(pHit.item);
                        e.stopImmediatePropagation();
                        e.preventDefault();
                    }
                }
            }, true);

            canvas.addEventListener('mousemove', function(e) {
                if (!bgImage) return;
                if (plateDragState && e.buttons === 1) {
                    e.stopImmediatePropagation();
                    e.preventDefault();
                    applyPlateDrag(getLogicalPos(e));
                    return;
                }
                if (state.activeSubTool && activeTool === 'cervical_pro') {
                    state.hoverPt = getLogicalPos(e);
                    draw();
                }
            }, true);

            window.addEventListener('mouseup', function(e) {
                if (plateDragState) { plateDragState = null; return; }
                if (!cervClickStart) return;
                const start = cervClickStart;
                cervClickStart = null;
                if (state.activeSubTool && activeTool === 'cervical_pro' && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 12) {
                    handleCervTap(start.logX, start.logY);
                }
            }, true);

            canvas.addEventListener('touchstart', function(e) {
                if (!bgImage || e.touches.length !== 1) { plateDragState = null; return; }
                const t0 = e.touches[0];
                const pos = getLogicalPos(t0);
                if (state.activeSubTool && activeTool === 'cervical_pro') {
                    cervClickStart = { x: t0.clientX, y: t0.clientY, logX: pos.x, logY: pos.y };
                    return;
                }
                if (!activeTool) {
                    const pHit = hitTestPlate(pos.x, pos.y, true);
                    if (pHit) {
                        plateDragState = pHit;
                        loadStateFromPlate(pHit.item);
                        e.stopImmediatePropagation();
                        e.preventDefault();
                    }
                }
            }, { capture: true, passive: false });

            canvas.addEventListener('touchmove', function(e) {
                if (!bgImage || !plateDragState || e.touches.length !== 1) return;
                e.stopImmediatePropagation();
                e.preventDefault();
                applyPlateDrag(getLogicalPos(e.touches[0]));
            }, { capture: true, passive: false });

            window.addEventListener('touchend', function(e) {
                if (plateDragState) { plateDragState = null; return; }
                if (!cervClickStart) return;
                const start = cervClickStart;
                cervClickStart = null;
                const t0 = (e.changedTouches && e.changedTouches[0]) ? e.changedTouches[0] : null;
                if (t0 && state.activeSubTool && activeTool === 'cervical_pro' && Math.hypot(t0.clientX - start.x, t0.clientY - start.y) < 16) {
                    handleCervTap(start.logX, start.logY);
                }
            }, true);
        }

        if (typeof deactivateTool === 'function') {
            const prevDeact = deactivateTool;
            deactivateTool = function() {
                state.activeSubTool = null;
                state.tempPoints = [];
                state.hoverPt = null;
                const r = prevDeact.apply(this, arguments);
                refreshAllCervUI();
                return r;
            };
        }

        if (typeof switchStage === 'function') {
            const prevSw = switchStage;
            switchStage = function() {
                state.activeSubTool = null;
                state.tempPoints = [];
                state.hoverPt = null;
                const r = prevSw.apply(this, arguments);
                refreshAllCervUI();
                return r;
            };
        }

        if (typeof setLanguage === 'function') {
            const prevLang = setLanguage;
            setLanguage = function(lang) {
                const r = prevLang.apply(this, arguments);
                refreshAllCervUI();
                return r;
            };
        }

        injectUnifiedCervicalCard();
        if (typeof setLanguage === 'function' && typeof currentLang === 'string') {
            setLanguage(currentLang);
        }
    } catch (err) {
        console.warn('Módulo cervical_pro V2:', err);
    }
})();
