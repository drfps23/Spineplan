// ============================================================================
// MÓDULO INDEPENDIENTE V1 (implantes_avanzados.js):
// 7D. FIJACIÓN ESPINOPÉLVICA (S2AI / ILÍACO) Y PRÓTESIS DE DISCO ARTIFICIAL (ADR)
// - Tornillos Espinopélvicos (2 clics: entrada → trayectoria/punta):
//   * S2AI (S2 Alar-Iliac): 7.5 / 8.5 / 9.5 / 10.5 mm × 70–100 mm, rosca realista
//   * Tornillo Ilíaco (EIPS): con conector lateral (Offset 0 / 15 / 25 / 35 mm)
//     hacia la barra lumbar; arrastre completo + tirador amarillo de punta y
//     tirador celeste de conector en PC, tablet y celular
// - Prótesis de Disco Artificial (ADR — 1 clic en el espacio discal):
//   * ADR Cervical (C3-C7): 5 / 6 / 7 mm, platillos Ti/CoCr + núcleo móvil UHMWPE
//   * ADR Lumbar (L4-S1): 10 / 12 / 14 mm, lordosis 6° / 9° / 11° con quillas
//   * Arrastre libre, tirador amarillo de rotación, escala y volteo anterior (⇄)
// - Panel flotante en pantalla (#sp-adv-imp-panel) + API getAdvancedImplantsSummary()
// ============================================================================

(function() {
    try {
        const SCREW_COLORS = {
            titanium: { dark: '#334155', mid: '#94a3b8', light: '#f8fafc', tulip: '#cbd5e1' },
            blue:     { dark: '#0c4a6e', mid: '#0284c7', light: '#bae6fd', tulip: '#38bdf8' },
            gold:     { dark: '#713f12', mid: '#ca8a04', light: '#fef08a', tulip: '#eab308' },
            emerald:  { dark: '#064e3b', mid: '#059669', light: '#a7f3d0', tulip: '#10b981' }
        };

        const ADR_LEVELS = {
            cerv: ['C3-C4', 'C4-C5', 'C5-C6', 'C6-C7'],
            lumb: ['L3-L4', 'L4-L5', 'L5-S1']
        };

        const state = {
            activeMode: null,        // 's2ai' | 'iliac' | 'adr_cerv' | 'adr_lumb'
            tempPt: null,            // Primer clic para tornillos S2AI / Ilíaco
            hoverPt: null,
            selectedId: null,
            // Parámetros de tornillos espinopélvicos
            pelvicDiamMm: 8.5,       // 7.5 | 8.5 | 9.5 | 10.5
            pelvicLenMm: 90,         // 65..110
            pelvicOffsetMm: 25,      // 0 | 15 | 25 | 35 (activo en Ilíaco; opcional en S2AI)
            pelvicColor: 'gold',
            pelvicSide: 'Izq',       // 'Izq' | 'Der'
            // Parámetros de Prótesis ADR
            adrCervLevel: 'C5-C6',
            adrCervH: 6,             // 5 | 6 | 7 mm
            adrLumbLevel: 'L5-S1',
            adrLumbH: 12,            // 10 | 12 | 14 mm
            adrLumbLord: 9,          // 6 | 9 | 11 deg
            adrView: 'sag',          // 'sag' | 'ap'
            adrScaleMul: 1.0,
            adrDir: 1,               // +1 anterior derecha, -1 anterior izquierda
            showLabels: true,
            floatOpen: false,
            floatCollapsed: false
        };

        let dragState = null; // { type: 'screwMove'|'screwTip'|'screwOff'|'adrMove'|'adrRot', item, offX, offY }
        let lastTapTs = 0;

        if (typeof I18N !== 'undefined') {
            Object.assign(I18N.en, {
                mod_7d_adv: "7D. Pelvic Fixation (S2AI / Iliac) & ADR",
                adv_sub: "Spinopelvic Screws w/ Offset & Artificial Disc (ADR)",
                adv_btn_panel: "📐 Live S2AI / Iliac & ADR Panel",
                adv_pelv_hdr: "Spinopelvic Fixation (2 Clicks)",
                adv_btn_s2ai: "🔩 S2AI Screw",
                adv_btn_iliac: "🔩 Iliac + Offset",
                adv_adr_hdr: "Artificial Disc Replacement (ADR • 1 Click)",
                adv_btn_adr_c: "💿 Cervical ADR",
                adv_btn_adr_l: "💿 Lumbar ADR",
                adv_clear: "Clear All"
            });
            Object.assign(I18N.es, {
                mod_7d_adv: "7D. Fijación Pélvica (S2AI / Ilíaco) y Prótesis ADR",
                adv_sub: "Tornillos Espinopélvicos con Conector y Disco Artificial (ADR)",
                adv_btn_panel: "📐 Panel S2AI / Ilíaco y ADR (En Pantalla)",
                adv_pelv_hdr: "Fijación Espinopélvica (2 Clics)",
                adv_btn_s2ai: "🔩 Tornillo S2AI",
                adv_btn_iliac: "🔩 Ilíaco + Conector",
                adv_adr_hdr: "Prótesis de Disco Artificial (ADR • 1 Clic)",
                adv_btn_adr_c: "💿 ADR Cervical",
                adv_btn_adr_l: "💿 ADR Lumbar",
                adv_clear: "Limpiar"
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

        function mmToPx(mm, cmPerPx, scaleMul) {
            const mul = (typeof scaleMul === 'number' && scaleMul > 0) ? scaleMul : 1.0;
            if (cmPerPx && cmPerPx > 0) return ((mm / 10) / cmPerPx) * mul;
            const imgH = (typeof bgImage !== 'undefined' && bgImage) ? (bgImage.naturalHeight || bgImage.height || 1000) : 1000;
            return mm * (imgH / 520) * mul;
        }

        function pxToMm(px, cmPerPx) {
            if (cmPerPx && cmPerPx > 0) return Math.round(px * cmPerPx * 10);
            const imgH = (typeof bgImage !== 'undefined' && bgImage) ? (bgImage.naturalHeight || bgImage.height || 1000) : 1000;
            return Math.round(px / (imgH / 520));
        }

        function getPelvicScrews(measList) {
            const list = measList || (typeof measurements !== 'undefined' ? measurements : []);
            if (!Array.isArray(list)) return [];
            return list.filter(m => m && m.type === 'pelvic_screw' && m.pHead && m.pTip);
        }

        function getAdrImplants(measList) {
            const list = measList || (typeof measurements !== 'undefined' ? measurements : []);
            if (!Array.isArray(list)) return [];
            return list.filter(m => m && m.type === 'adr_disc');
        }

        function getSelectedItem() {
            const all = [...getPelvicScrews(), ...getAdrImplants()];
            if (!all.length) return null;
            return all.find(x => x.id === state.selectedId) || all[all.length - 1];
        }

        // API pública para reporte_pdf-v11.js e investigación
        window.getAdvancedImplantsSummary = function(measListOpt) {
            const list = measListOpt || (typeof measurements !== 'undefined' ? measurements : []);
            const pelvic = getPelvicScrews(list).map(s => ({
                id: s.id,
                subType: s.subType || 's2ai',
                side: s.side || '',
                diamMm: Number(s.diamMm) || 8.5,
                lenMm: pxToMm(Math.hypot(s.pTip.x - s.pHead.x, s.pTip.y - s.pHead.y), window.cmPerPx),
                offsetMm: Number(s.offsetMm) || 0
            }));
            const adrs = getAdrImplants(list).map(a => ({
                id: a.id,
                region: a.region || 'lumb',
                level: a.level || '',
                heightMm: Number(a.heightMm) || 10,
                lordosisDeg: Number(a.lordosisDeg) || 0
            }));
            return { pelvic, adrs };
        };

        // ====================================================================
        // 1. RENDERIZADO REALISTA: TORNILLOS S2AI / ILÍACOS + CONECTOR OFFSET
        // ====================================================================
        function getOffsetEndWorld(s, cmVal, sc) {
            const offMm = Number(s.offsetMm) || 0;
            if (offMm <= 0) return null;
            if (s.offVec && isFinite(s.offVec.dx) && isFinite(s.offVec.dy)) {
                return { x: s.pHead.x + s.offVec.dx, y: s.pHead.y + s.offVec.dy };
            }
            const offPx = Math.max(10 / sc, mmToPx(offMm, cmVal, 1.0));
            const dirX = (s.pTip.x >= s.pHead.x) ? -1 : 1; // Por defecto el conector apunta hacia línea media (opuesto a la punta lateral)
            return { x: s.pHead.x + dirX * offPx, y: s.pHead.y - offPx * 0.15 };
        }

        function drawPelvicScrew(targetCtx, s, cmVal, sc, isSelected, isLive) {
            const pH = s.pHead, pT = s.pTip;
            const dx = pT.x - pH.x, dy = pT.y - pH.y;
            const len = Math.hypot(dx, dy);
            if (len < 6) return;

            const ang = Math.atan2(dy, dx);
            const pal = SCREW_COLORS[s.colorKey] || SCREW_COLORS.gold;
            const diamMm = Number(s.diamMm) || 8.5;
            const shaftW = cmVal && cmVal > 0
                ? Math.max(4.0 / sc, Math.min(len * 0.24, (diamMm / 10) / cmVal))
                : Math.max(5.0 / sc, Math.min(len * 0.19, len * 0.11 * (diamMm / 8.5)));
            const halfW = shaftW / 2;
            const coreHalfW = halfW * 0.68;
            const tulipBack = Math.min(len * 0.16, shaftW * 1.45);
            const tulipFront = Math.min(len * 0.08, shaftW * 0.52);
            const tulipH = halfW * 1.68;
            const neckEnd = tulipFront + shaftW * 0.45;
            const tipStart = Math.max(neckEnd + shaftW * 0.8, len - shaftW * 1.35);

            // 1. Conector lateral (Offset Connector) si está activo
            const offEnd = getOffsetEndWorld(s, cmVal, sc);
            if (offEnd) {
                targetCtx.save();
                const barW = Math.max(2.6 / sc, shaftW * 0.46);
                targetCtx.beginPath();
                targetCtx.moveTo(pH.x, pH.y);
                targetCtx.lineTo(offEnd.x, offEnd.y);
                targetCtx.strokeStyle = '#0f172a';
                targetCtx.lineWidth = barW + 1.6 / sc;
                targetCtx.lineCap = 'round';
                targetCtx.stroke();

                targetCtx.strokeStyle = '#94a3b8';
                targetCtx.lineWidth = barW;
                targetCtx.stroke();

                targetCtx.strokeStyle = '#f8fafc';
                targetCtx.lineWidth = barW * 0.35;
                targetCtx.stroke();

                // Pinza / clamp del conector en el extremo hacia la barra
                const clampR = Math.max(4.4 / sc, shaftW * 0.62);
                targetCtx.beginPath();
                targetCtx.arc(offEnd.x, offEnd.y, clampR, 0, 2 * Math.PI);
                targetCtx.fillStyle = '#38bdf8';
                targetCtx.fill();
                targetCtx.lineWidth = 1.2 / sc;
                targetCtx.strokeStyle = '#0f172a';
                targetCtx.stroke();

                targetCtx.beginPath();
                targetCtx.arc(offEnd.x, offEnd.y, clampR * 0.42, 0, 2 * Math.PI);
                targetCtx.fillStyle = '#0f172a';
                targetCtx.fill();
                targetCtx.restore();
            }

            // 2. Cuerpo y rosca del tornillo S2AI / Ilíaco
            targetCtx.save();
            targetCtx.translate(pH.x, pH.y);
            targetCtx.rotate(ang);
            targetCtx.globalAlpha = 0.94;

            if (isLive && isSelected) {
                targetCtx.save();
                targetCtx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
                targetCtx.lineWidth = 1.5 / sc;
                targetCtx.setLineDash([3.5 / sc, 3 / sc]);
                targetCtx.strokeRect(-tulipBack - 3 / sc, -tulipH - 3 / sc, len + tulipBack + 6 / sc, tulipH * 2 + 6 / sc);
                targetCtx.restore();
            }

            const grad = targetCtx.createLinearGradient(0, -halfW, 0, halfW);
            grad.addColorStop(0.0, pal.dark);
            grad.addColorStop(0.28, pal.mid);
            grad.addColorStop(0.50, pal.light);
            grad.addColorStop(0.75, pal.mid);
            grad.addColorStop(1.0, pal.dark);

            targetCtx.beginPath();
            targetCtx.moveTo(tulipFront, -coreHalfW * 0.88);
            targetCtx.lineTo(neckEnd, -coreHalfW);
            targetCtx.lineTo(tipStart, -coreHalfW * 0.9);
            targetCtx.lineTo(len, 0);
            targetCtx.lineTo(tipStart, coreHalfW * 0.9);
            targetCtx.lineTo(neckEnd, coreHalfW);
            targetCtx.lineTo(tulipFront, coreHalfW * 0.88);
            targetCtx.closePath();
            targetCtx.fillStyle = grad;
            targetCtx.fill();
            targetCtx.strokeStyle = pal.dark;
            targetCtx.lineWidth = Math.max(0.7 / sc, shaftW * 0.08);
            targetCtx.stroke();

            // Rosca helicoidal de alta densidad (hueso cortical sacroilíaco / ilíaco)
            const threadSpan = tipStart - neckEnd;
            const pitch = Math.max(shaftW * 0.42, 2.4 / sc);
            const cnt = Math.max(5, Math.floor(threadSpan / pitch));
            const ap = threadSpan / cnt;
            for (let i = 0; i < cnt; i++) {
                const x0 = neckEnd + i * ap;
                const xm = x0 + ap * 0.48;
                const x1 = x0 + ap * 0.96;
                const cy = halfW * 1.10;
                targetCtx.beginPath();
                targetCtx.moveTo(x0, -coreHalfW * 0.9);
                targetCtx.lineTo(xm, -cy);
                targetCtx.lineTo(x1, -coreHalfW * 0.9);
                targetCtx.closePath();
                targetCtx.fillStyle = pal.light;
                targetCtx.fill();

                targetCtx.beginPath();
                targetCtx.moveTo(x0 + ap * 0.14, coreHalfW * 0.9);
                targetCtx.lineTo(Math.min(tipStart, xm + ap * 0.22), cy);
                targetCtx.lineTo(Math.min(tipStart, x1 + ap * 0.14), coreHalfW * 0.9);
                targetCtx.closePath();
                targetCtx.fillStyle = pal.mid;
                targetCtx.fill();
            }

            // Tulipa poliaxial
            const tGrad = targetCtx.createLinearGradient(0, -tulipH, 0, tulipH);
            tGrad.addColorStop(0.0, pal.dark);
            tGrad.addColorStop(0.35, pal.tulip);
            tGrad.addColorStop(0.55, pal.light);
            tGrad.addColorStop(1.0, pal.dark);

            targetCtx.beginPath();
            if (targetCtx.roundRect) targetCtx.roundRect(-tulipBack, -tulipH, tulipBack + tulipFront, tulipH * 2, Math.min(tulipH * 0.45, 4 / sc));
            else targetCtx.rect(-tulipBack, -tulipH, tulipBack + tulipFront, tulipH * 2);
            targetCtx.fillStyle = tGrad;
            targetCtx.fill();
            targetCtx.strokeStyle = '#0f172a';
            targetCtx.lineWidth = Math.max(0.9 / sc, shaftW * 0.10);
            targetCtx.stroke();

            targetCtx.beginPath();
            targetCtx.arc(0, 0, halfW * 0.56, 0, 2 * Math.PI);
            targetCtx.fillStyle = '#0f172a';
            targetCtx.fill();

            targetCtx.restore();

            // Tiradores interactivos en lienzo vivo
            if (isLive) {
                targetCtx.save();
                targetCtx.beginPath();
                targetCtx.arc(pT.x, pT.y, (isTouchLike() ? 5.2 : 4.0) / sc, 0, 2 * Math.PI);
                targetCtx.fillStyle = '#facc15';
                targetCtx.fill();
                targetCtx.lineWidth = 1.2 / sc;
                targetCtx.strokeStyle = '#0f172a';
                targetCtx.stroke();
                targetCtx.restore();
            }

            // Etiqueta técnica con tamaño real
            if (state.showLabels) {
                const lenMmReal = cmVal && cmVal > 0 ? Math.round(len * cmVal * 10) : Math.round(len);
                const unit = (cmVal && cmVal > 0) ? 'mm' : 'px';
                const tagBase = s.subType === 'iliac' ? (isEsLang() ? 'Ilíaco' : 'Iliac') : 'S2AI';
                const offTxt = (offEnd && Number(s.offsetMm) > 0) ? ` +Off ${Math.round(pxToMm(Math.hypot(offEnd.x - pH.x, offEnd.y - pH.y), cmVal))}mm` : '';
                const sideTxt = s.side ? ` ${s.side}` : '';
                const txt = `${tagBase}${sideTxt} ${diamMm}×${lenMmReal}${unit}${offTxt}`;
                const dirX = pT.x >= pH.x ? 1 : -1;

                targetCtx.save();
                targetCtx.font = `bold ${10 / sc}px sans-serif`;
                targetCtx.textAlign = dirX > 0 ? 'left' : 'right';
                targetCtx.textBaseline = 'middle';
                targetCtx.shadowColor = 'rgba(0,0,0,0.95)';
                targetCtx.shadowBlur = 3.5 / sc;
                targetCtx.fillStyle = pal.light;
                targetCtx.fillText(txt, pT.x + dirX * (8 / sc), pT.y);
                targetCtx.restore();
            }
        }

        // ====================================================================
        // 2. RENDERIZADO REALISTA: PRÓTESIS DE DISCO ARTIFICIAL (ADR)
        // ====================================================================
        function getAdrBoxPx(a, cmVal, sc) {
            const isCerv = a.region === 'cerv';
            const depthMm = isCerv ? 15 : 28;
            const widthApMm = isCerv ? 16 : 34;
            const wMm = (a.view === 'ap') ? widthApMm : depthMm;
            const hMm = Number(a.heightMm) || (isCerv ? 6 : 12);
            const wPx = Math.max(18 / sc, mmToPx(wMm, cmVal, a.scaleMul || 1.0));
            const hPx = Math.max(8 / sc, mmToPx(hMm, cmVal, a.scaleMul || 1.0));
            return { wPx, hPx, isCerv };
        }

        function getAdrRotHandleWorld(a, cmVal, sc) {
            const { wPx } = getAdrBoxPx(a, cmVal, sc);
            const rad = ((a.rotDeg || 0) * Math.PI) / 180;
            const dist = (wPx / 2) + (15 / sc);
            const dir = a.dir || 1;
            return {
                x: a.x + Math.cos(rad) * dist * dir,
                y: a.y + Math.sin(rad) * dist * dir
            };
        }

        function drawAdrDisc(targetCtx, a, cmVal, sc, isSelected, isLive) {
            const { wPx, hPx, isCerv } = getAdrBoxPx(a, cmVal, sc);
            const dir = a.dir || 1; // +1 = cara anterior a la derecha
            const rotRad = ((a.rotDeg || 0) * Math.PI) / 180;
            const lordDeg = (a.view === 'ap' || isCerv) ? 0 : (Number(a.lordosisDeg) || 9);
            const halfW = wPx / 2;
            const halfH = hPx / 2;
            const wedgeDelta = Math.tan((lordDeg * Math.PI) / 360) * halfW;
            const hAnt = halfH + wedgeDelta;
            const hPost = Math.max(halfH * 0.45, halfH - wedgeDelta);
            const plateT = Math.max(2.0 / sc, hPx * 0.24);
            const keelH = isCerv ? Math.max(1.8 / sc, hPx * 0.22) : Math.max(3.2 / sc, hPx * 0.34);

            targetCtx.save();
            targetCtx.translate(a.x, a.y);
            targetCtx.rotate(rotRad);
            if (dir < 0 && a.view !== 'ap') targetCtx.scale(-1, 1);

            if (isLive && isSelected) {
                targetCtx.save();
                targetCtx.strokeStyle = 'rgba(250, 204, 21, 0.80)';
                targetCtx.lineWidth = 1.4 / sc;
                targetCtx.setLineDash([3 / sc, 3 / sc]);
                targetCtx.strokeRect(-halfW - 4 / sc, -hAnt - keelH - 3 / sc, wPx + 8 / sc, (hAnt + keelH) * 2 + 6 / sc);
                targetCtx.restore();
            }

            // 1. Núcleo móvil central UHMWPE / PEEK (translúcido azulado con dome articular)
            const coreW = wPx * 0.66;
            const coreH = Math.max(2.5 / sc, (hAnt + hPost) * 0.56);
            const coreGrad = targetCtx.createRadialGradient(0, 0, coreH * 0.1, 0, 0, coreW * 0.6);
            coreGrad.addColorStop(0.0, 'rgba(186, 230, 253, 0.92)');
            coreGrad.addColorStop(0.65, 'rgba(56, 189, 248, 0.72)');
            coreGrad.addColorStop(1.0, 'rgba(14, 116, 144, 0.85)');

            targetCtx.beginPath();
            targetCtx.ellipse(0, 0, coreW / 2, coreH / 2, 0, 0, 2 * Math.PI);
            targetCtx.fillStyle = coreGrad;
            targetCtx.fill();
            targetCtx.strokeStyle = '#e0f2fe';
            targetCtx.lineWidth = 0.9 / sc;
            targetCtx.stroke();

            // Línea marcadora radiopaca dentro del núcleo
            targetCtx.beginPath();
            targetCtx.moveTo(-coreW * 0.28, 0);
            targetCtx.lineTo(coreW * 0.28, 0);
            targetCtx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
            targetCtx.lineWidth = 1.1 / sc;
            targetCtx.stroke();

            // 2. Platillo metálico superior (CoCr / Titanio con quilla/dientes)
            const metalGrad = targetCtx.createLinearGradient(-halfW, 0, halfW, 0);
            metalGrad.addColorStop(0.0, '#475569');
            metalGrad.addColorStop(0.35, '#cbd5e1');
            metalGrad.addColorStop(0.55, '#f8fafc');
            metalGrad.addColorStop(1.0, '#334155');

            // Superior
            targetCtx.beginPath();
            targetCtx.moveTo(-halfW, -hPost);
            targetCtx.lineTo(halfW, -hAnt);
            targetCtx.lineTo(halfW, -hAnt + plateT);
            targetCtx.lineTo(-halfW, -hPost + plateT);
            targetCtx.closePath();
            targetCtx.fillStyle = metalGrad;
            targetCtx.fill();
            targetCtx.strokeStyle = '#0f172a';
            targetCtx.lineWidth = 0.9 / sc;
            targetCtx.stroke();

            // Inferior
            targetCtx.beginPath();
            targetCtx.moveTo(-halfW, hPost);
            targetCtx.lineTo(halfW, hAnt);
            targetCtx.lineTo(halfW, hAnt - plateT);
            targetCtx.lineTo(-halfW, hPost - plateT);
            targetCtx.closePath();
            targetCtx.fillStyle = metalGrad;
            targetCtx.fill();
            targetCtx.stroke();

            // Quilla central (Lumbar) o dientes de fijación cortical (Cervical)
            targetCtx.fillStyle = '#cbd5e1';
            targetCtx.strokeStyle = '#0f172a';
            targetCtx.lineWidth = 0.8 / sc;
            if (isCerv) {
                [-0.25, 0.15].forEach(f => {
                    const kx = f * wPx;
                    const kyTop = -((hPost + hAnt) / 2);
                    const kyBot = ((hPost + hAnt) / 2);
                    targetCtx.beginPath();
                    targetCtx.moveTo(kx - 2.2 / sc, kyTop);
                    targetCtx.lineTo(kx, kyTop - keelH);
                    targetCtx.lineTo(kx + 2.2 / sc, kyTop);
                    targetCtx.closePath();
                    targetCtx.fill(); targetCtx.stroke();

                    targetCtx.beginPath();
                    targetCtx.moveTo(kx - 2.2 / sc, kyBot);
                    targetCtx.lineTo(kx, kyBot + keelH);
                    targetCtx.lineTo(kx + 2.2 / sc, kyBot);
                    targetCtx.closePath();
                    targetCtx.fill(); targetCtx.stroke();
                });
            } else {
                const kw = wPx * 0.44;
                const kyTop = -((hPost + hAnt) / 2);
                const kyBot = ((hPost + hAnt) / 2);
                targetCtx.beginPath();
                targetCtx.moveTo(-kw / 2, kyTop);
                targetCtx.lineTo(-kw * 0.36, kyTop - keelH);
                targetCtx.lineTo(kw * 0.36, kyTop - keelH);
                targetCtx.lineTo(kw / 2, kyTop);
                targetCtx.closePath();
                targetCtx.fill(); targetCtx.stroke();

                targetCtx.beginPath();
                targetCtx.moveTo(-kw / 2, kyBot);
                targetCtx.lineTo(-kw * 0.36, kyBot + keelH);
                targetCtx.lineTo(kw * 0.36, kyBot + keelH);
                targetCtx.lineTo(kw / 2, kyBot);
                targetCtx.closePath();
                targetCtx.fill(); targetCtx.stroke();
            }

            targetCtx.restore();

            // Tirador amarillo de rotación cuando está seleccionada
            if (isLive && isSelected) {
                const hPos = getAdrRotHandleWorld(a, cmVal, sc);
                targetCtx.save();
                targetCtx.beginPath();
                targetCtx.moveTo(a.x, a.y);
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
                const lordTxt = (!isCerv && a.lordosisDeg) ? ` • ${a.lordosisDeg}°` : '';
                const lbl = `ADR ${a.level || ''} (${a.heightMm}mm${lordTxt})`.trim();
                targetCtx.save();
                targetCtx.font = `bold ${9.8 / sc}px sans-serif`;
                targetCtx.textAlign = dir > 0 ? 'left' : 'right';
                targetCtx.textBaseline = 'middle';
                targetCtx.shadowColor = 'rgba(0,0,0,0.95)';
                targetCtx.shadowBlur = 3 / sc;
                targetCtx.fillStyle = '#7dd3fc';
                targetCtx.fillText(lbl, a.x + dir * (halfW + 10 / sc), a.y);
                targetCtx.restore();
            }
        }

        function drawPlacementPreview(targetCtx, sc) {
            if (!state.activeMode || !state.tempPt || !state.hoverPt) return;
            if (state.activeMode !== 's2ai' && state.activeMode !== 'iliac') return;

            targetCtx.save();
            targetCtx.beginPath();
            targetCtx.moveTo(state.tempPt.x, state.tempPt.y);
            targetCtx.lineTo(state.hoverPt.x, state.hoverPt.y);
            targetCtx.strokeStyle = '#facc15';
            targetCtx.lineWidth = 2.2 / sc;
            targetCtx.setLineDash([5 / sc, 3 / sc]);
            targetCtx.stroke();
            targetCtx.setLineDash([]);

            targetCtx.beginPath();
            targetCtx.arc(state.tempPt.x, state.tempPt.y, 4.5 / sc, 0, 2 * Math.PI);
            targetCtx.fillStyle = '#facc15';
            targetCtx.fill();

            const lenPx = Math.hypot(state.hoverPt.x - state.tempPt.x, state.hoverPt.y - state.tempPt.y);
            const lenTxt = (window.cmPerPx && window.cmPerPx > 0)
                ? `${Math.round(lenPx * window.cmPerPx * 10)} mm`
                : `${Math.round(lenPx)} px`;
            targetCtx.font = `bold ${11 / sc}px sans-serif`;
            targetCtx.fillStyle = '#fde047';
            targetCtx.shadowColor = '#000';
            targetCtx.shadowBlur = 4 / sc;
            targetCtx.fillText(`${state.activeMode === 'iliac' ? 'Ilíaco' : 'S2AI'} ${state.pelvicDiamMm}×${lenTxt}`, state.hoverPt.x + 10 / sc, state.hoverPt.y - 10 / sc);
            targetCtx.restore();
        }

        function drawAllAdvancedImplants(targetCtx, measList, cmVal, sc) {
            const isLive = (typeof ctx !== 'undefined' && targetCtx === ctx);
            getPelvicScrews(measList).forEach(s => drawPelvicScrew(targetCtx, s, cmVal, sc, s.id === state.selectedId, isLive));
            getAdrImplants(measList).forEach(a => drawAdrDisc(targetCtx, a, cmVal, sc, a.id === state.selectedId, isLive));
            if (isLive) drawPlacementPreview(targetCtx, sc);
        }

        // ====================================================================
        // 3. ACTIVACIÓN, COLOCACIÓN Y EDICIÓN EN VIVO
        // ====================================================================
        function getPromptForMode(mode) {
            const isEs = isEsLang();
            if (mode === 's2ai') {
                return state.tempPt
                    ? (isEs ? '🔩 S2AI (2/2): Toca la punta hacia el techo acetabular / ilion.' : '🔩 S2AI (2/2): Tap trajectory tip toward acetabular roof / ilium.')
                    : (isEs ? '🔩 S2AI (1/2): Toca el punto de entrada en S2 (entre forámenes S1–S2).' : '🔩 S2AI (1/2): Tap entry point on S2 (between S1–S2 foramina).');
            }
            if (mode === 'iliac') {
                return state.tempPt
                    ? (isEs ? '🔩 Tornillo Ilíaco (2/2): Toca la punta sobre la escotadura ciática.' : '🔩 Iliac Screw (2/2): Tap tip above the sciatic notch.')
                    : (isEs ? '🔩 Tornillo Ilíaco (1/2): Toca la entrada en la EIPS (con conector offset).' : '🔩 Iliac Screw (1/2): Tap PSIS entry point (with offset connector).');
            }
            if (mode === 'adr_cerv') {
                return isEs
                    ? `💿 ADR Cervical (${state.adrCervLevel} • ${state.adrCervH}mm): Toca el centro del espacio discal.`
                    : `💿 Cervical ADR (${state.adrCervLevel} • ${state.adrCervH}mm): Tap center of disc space.`;
            }
            if (mode === 'adr_lumb') {
                return isEs
                    ? `💿 ADR Lumbar (${state.adrLumbLevel} • ${state.adrLumbH}mm • ${state.adrLumbLord}°): Toca el centro del espacio discal.`
                    : `💿 Lumbar ADR (${state.adrLumbLevel} • ${state.adrLumbH}mm • ${state.adrLumbLord}°): Tap center of disc space.`;
            }
            return '';
        }

        function startOrCancelAdvTool(mode) {
            if (state.activeMode === mode) {
                state.activeMode = null;
                state.tempPt = null;
                state.hoverPt = null;
                if (typeof deactivateTool === 'function') deactivateTool();
                refreshAdvUI();
                if (typeof draw === 'function') draw();
                return;
            }
            if (typeof bgImage === 'undefined' || !bgImage) {
                if (typeof updateStatus === 'function') {
                    updateStatus(isEsLang() ? '⚠️ Carga una radiografía primero.' : '⚠️ Load an X-Ray first.', true);
                }
                return;
            }
            state.activeMode = mode;
            state.tempPt = null;
            state.hoverPt = null;
            if (mode === 'iliac' && state.pelvicOffsetMm === 0) state.pelvicOffsetMm = 25;
            if (mode === 's2ai') state.pelvicOffsetMm = 0;

            if (typeof activateTool === 'function') activateTool('adv_imp', mode, mode);
            closeMobileSidebarSafe();
            openOrToggleAdvPanel(true);
            refreshAdvUI();
            if (typeof updateStatus === 'function') updateStatus(getPromptForMode(mode));
        }

        function handleAdvTap(logX, logY) {
            const now = Date.now();
            if (now - lastTapTs < 190) return;
            lastTapTs = now;

            if (state.activeMode === 's2ai' || state.activeMode === 'iliac') {
                if (!state.tempPt) {
                    state.tempPt = { x: logX, y: logY };
                    if (typeof updateStatus === 'function') updateStatus(getPromptForMode(state.activeMode));
                    refreshAdvUI();
                    if (typeof draw === 'function') draw();
                    return;
                }
                const pH = { x: state.tempPt.x, y: state.tempPt.y };
                const pT = { x: logX, y: logY };
                if (Math.hypot(pT.x - pH.x, pT.y - pH.y) < 5) return;

                const offMm = state.activeMode === 'iliac' ? (state.pelvicOffsetMm || 25) : state.pelvicOffsetMm;
                let offVec = null;
                if (offMm > 0) {
                    const offPx = mmToPx(offMm, window.cmPerPx, 1.0);
                    const dirX = (pT.x >= pH.x) ? -1 : 1;
                    offVec = { dx: dirX * offPx, dy: -offPx * 0.15 };
                }

                const newScrew = {
                    id: Date.now() + Math.floor(Math.random() * 1000),
                    type: 'pelvic_screw',
                    subType: state.activeMode,
                    side: state.pelvicSide,
                    diamMm: state.pelvicDiamMm,
                    offsetMm: offMm,
                    colorKey: state.pelvicColor,
                    pHead: pH,
                    pTip: pT,
                    offVec
                };
                measurements.push(newScrew);
                if (typeof stageData !== 'undefined' && stageData[currentStage]) stageData[currentStage].measurements = measurements;

                state.selectedId = newScrew.id;
                state.activeMode = null;
                state.tempPt = null;
                state.hoverPt = null;
                if (typeof deactivateTool === 'function') deactivateTool();
                refreshAdvUI();
                if (typeof draw === 'function') draw();
                if (typeof updateStatus === 'function') {
                    updateStatus(isEsLang()
                        ? `✅ Tornillo ${newScrew.subType === 'iliac' ? 'Ilíaco' : 'S2AI'} colocado. Arrastra la cabeza para mover o el punto amarillo para largo.`
                        : `✅ ${newScrew.subType === 'iliac' ? 'Iliac' : 'S2AI'} screw placed. Drag head to move or yellow tip for length.`);
                }
                return;
            }

            if (state.activeMode === 'adr_cerv' || state.activeMode === 'adr_lumb') {
                const isCerv = state.activeMode === 'adr_cerv';
                const defDir = (typeof gazeDirection !== 'undefined' && gazeDirection) ? gazeDirection : 1;
                const newAdr = {
                    id: Date.now() + Math.floor(Math.random() * 1000),
                    type: 'adr_disc',
                    region: isCerv ? 'cerv' : 'lumb',
                    level: isCerv ? state.adrCervLevel : state.adrLumbLevel,
                    heightMm: isCerv ? state.adrCervH : state.adrLumbH,
                    lordosisDeg: isCerv ? 0 : state.adrLumbLord,
                    view: state.adrView,
                    scaleMul: state.adrScaleMul,
                    rotDeg: 0,
                    dir: defDir,
                    x: logX,
                    y: logY
                };
                measurements.push(newAdr);
                if (typeof stageData !== 'undefined' && stageData[currentStage]) stageData[currentStage].measurements = measurements;

                state.selectedId = newAdr.id;
                state.adrDir = defDir;
                state.activeMode = null;
                if (typeof deactivateTool === 'function') deactivateTool();
                refreshAdvUI();
                if (typeof draw === 'function') draw();
                if (typeof updateStatus === 'function') {
                    updateStatus(isEsLang()
                        ? `✅ Prótesis ADR ${newAdr.level} colocada. Arrastra para mover o usa el tirador amarillo para rotar.`
                        : `✅ ADR ${newAdr.level} placed. Drag to position or use yellow handle to rotate.`);
                }
            }
        }

        function syncStateFromSelected(item) {
            if (!item) return;
            state.selectedId = item.id;
            if (item.type === 'pelvic_screw') {
                state.pelvicDiamMm = item.diamMm || 8.5;
                state.pelvicOffsetMm = Number(item.offsetMm) || 0;
                state.pelvicColor = item.colorKey || 'gold';
                state.pelvicSide = item.side || 'Izq';
            } else if (item.type === 'adr_disc') {
                if (item.region === 'cerv') {
                    state.adrCervLevel = item.level || 'C5-C6';
                    state.adrCervH = item.heightMm || 6;
                } else {
                    state.adrLumbLevel = item.level || 'L5-S1';
                    state.adrLumbH = item.heightMm || 12;
                    state.adrLumbLord = item.lordosisDeg || 9;
                }
                state.adrView = item.view || 'sag';
                state.adrScaleMul = item.scaleMul || 1.0;
                state.adrDir = item.dir || 1;
            }
            refreshAdvUI();
        }

        function updateSelectedPelvicOffset(newOffMm) {
            state.pelvicOffsetMm = newOffMm;
            const sel = getSelectedItem();
            if (sel && sel.type === 'pelvic_screw') {
                sel.offsetMm = newOffMm;
                if (newOffMm <= 0) {
                    sel.offVec = null;
                } else {
                    const offPx = mmToPx(newOffMm, window.cmPerPx, 1.0);
                    if (sel.offVec && Math.hypot(sel.offVec.dx, sel.offVec.dy) > 1) {
                        const m = Math.hypot(sel.offVec.dx, sel.offVec.dy);
                        sel.offVec = { dx: (sel.offVec.dx / m) * offPx, dy: (sel.offVec.dy / m) * offPx };
                    } else {
                        const dirX = (sel.pTip.x >= sel.pHead.x) ? -1 : 1;
                        sel.offVec = { dx: dirX * offPx, dy: -offPx * 0.15 };
                    }
                }
                if (typeof draw === 'function') draw();
            }
            refreshAdvUI();
        }

        // ====================================================================
        // 4. PANEL FLOTANTE (#sp-adv-imp-panel) + TARJETA LATERAL 7D
        // ====================================================================
        function ensureFloatingAdvPanel() {
            let panel = document.getElementById('sp-adv-imp-panel');
            if (panel) return panel;

            const container = document.getElementById('canvas-container') || document.body;
            panel = document.createElement('div');
            panel.id = 'sp-adv-imp-panel';
            panel.className = 'hidden absolute top-14 right-2 sm:right-3 bg-gray-950/95 border border-amber-500/85 rounded-xl shadow-2xl z-40 backdrop-blur-md select-none text-xs text-gray-200 overflow-hidden';
            panel.style.width = window.innerWidth < 640 ? '280px' : '318px';
            panel.style.maxWidth = '94vw';

            const diamBtns = [7.5, 8.5, 9.5, 10.5].map(d =>
                `<button type="button" data-adv-diam="${d}" class="flex-1 py-0.5 rounded text-[10px] font-bold">${d}</button>`
            ).join('');
            const offBtns = [0, 15, 25, 35].map(o =>
                `<button type="button" data-adv-off="${o}" class="flex-1 py-0.5 rounded text-[10px] font-bold">${o === 0 ? 'Off' : o + 'mm'}</button>`
            ).join('');

            panel.innerHTML = `
                <div id="sp-adv-fl-hdr" class="flex items-center justify-between gap-2 bg-gray-900 px-3 py-2 border-b border-gray-800 cursor-move">
                    <div class="flex items-center gap-1.5 pointer-events-none">
                        <span>🔩</span>
                        <span id="sp-adv-fl-title" class="font-bold text-amber-300 text-[11.5px]">S2AI / Ilíaco y Prótesis ADR</span>
                    </div>
                    <div class="flex items-center gap-1">
                        <button type="button" id="sp-adv-fl-min" class="text-gray-300 hover:text-white bg-gray-800 rounded px-1.5 py-0.5 text-[11px] font-bold leading-none">−</button>
                        <button type="button" id="sp-adv-fl-close" class="text-gray-300 hover:text-white bg-gray-800 rounded px-1.5 py-0.5 text-[11px] font-bold leading-none">&times;</button>
                    </div>
                </div>
                <div id="sp-adv-fl-body" class="p-2.5 space-y-2 cursor-default max-h-[76vh] overflow-y-auto">
                    <div id="sp-adv-fl-step" class="hidden bg-amber-950/60 border border-amber-500/70 rounded-lg px-2 py-1 text-[10px] text-amber-200 font-bold"></div>

                    <!-- Bloque Espinopélvico (S2AI / Ilíaco) -->
                    <div class="bg-gray-900/85 border border-amber-700/50 rounded-lg p-2 space-y-1.5">
                        <div class="flex items-center justify-between">
                            <span class="text-[10px] font-bold uppercase text-amber-300">S2AI / Ilíaco</span>
                            <div class="flex items-center gap-1">
                                <button type="button" data-adv-side="Izq" class="px-1.5 py-0.5 rounded text-[9.5px] font-bold">Izq</button>
                                <button type="button" data-adv-side="Der" class="px-1.5 py-0.5 rounded text-[9.5px] font-bold">Der</button>
                            </div>
                        </div>
                        <div class="grid grid-cols-2 gap-1.5">
                            <button type="button" id="adv-fl-s2ai" class="bg-amber-700/85 hover:bg-amber-600 text-white font-extrabold py-1 rounded text-[10.5px]">🔩 S2AI</button>
                            <button type="button" id="adv-fl-iliac" class="bg-orange-700/85 hover:bg-orange-600 text-white font-extrabold py-1 rounded text-[10.5px]">🔩 Ilíaco+Off</button>
                        </div>
                        <div class="space-y-1">
                            <div class="text-[9.5px] text-gray-400">Ø (mm):</div>
                            <div class="flex gap-1">${diamBtns}</div>
                        </div>
                        <div class="space-y-1">
                            <div class="text-[9.5px] text-gray-400">Conector lateral (Offset):</div>
                            <div class="flex gap-1">${offBtns}</div>
                        </div>
                    </div>

                    <!-- Bloque Prótesis de Disco Artificial (ADR) -->
                    <div class="bg-gray-900/85 border border-sky-700/50 rounded-lg p-2 space-y-1.5">
                        <div class="flex items-center justify-between gap-1">
                            <span class="text-[10px] font-bold uppercase text-sky-300">Prótesis ADR</span>
                            <div class="flex items-center gap-1">
                                <button type="button" data-adv-view="sag" class="px-1.5 py-0.5 rounded text-[9.5px] font-bold">Sag</button>
                                <button type="button" data-adv-view="ap" class="px-1.5 py-0.5 rounded text-[9.5px] font-bold">AP</button>
                                <button type="button" id="adv-fl-flip" title="Voltear lado anterior / Flip" class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-gray-800 hover:bg-gray-700 text-amber-300 border border-gray-700">⇄</button>
                            </div>
                        </div>
                        <div class="grid grid-cols-2 gap-1.5">
                            <button type="button" id="adv-fl-adr-c" class="bg-sky-700/90 hover:bg-sky-600 text-white font-extrabold py-1 rounded text-[10.5px]">💿 ADR Cerv.</button>
                            <button type="button" id="adv-fl-adr-l" class="bg-cyan-700/90 hover:bg-cyan-600 text-white font-extrabold py-1 rounded text-[10.5px]">💿 ADR Lumb.</button>
                        </div>
                        <div class="grid grid-cols-3 gap-1 text-[10px]">
                            <select id="adv-fl-lvl" class="bg-gray-950 border border-gray-700 rounded px-1 py-0.5 text-white font-bold"></select>
                            <select id="adv-fl-h" class="bg-gray-950 border border-gray-700 rounded px-1 py-0.5 text-sky-300 font-bold"></select>
                            <select id="adv-fl-lord" class="bg-gray-950 border border-gray-700 rounded px-1 py-0.5 text-emerald-300 font-bold">
                                <option value="6">6°</option>
                                <option value="9" selected>9°</option>
                                <option value="11">11°</option>
                            </select>
                        </div>
                        <div class="space-y-0.5">
                            <div class="flex justify-between text-[9.5px] text-gray-400"><span>Escala ADR:</span><span id="adv-fl-sc-v" class="text-sky-300 font-bold">1.0×</span></div>
                            <input type="range" id="adv-fl-sc" min="65" max="150" step="5" value="100" class="w-full accent-sky-400">
                        </div>
                    </div>

                    <!-- Lista compacta + borrar -->
                    <div id="sp-adv-fl-list" class="space-y-1 max-h-28 overflow-y-auto"></div>
                </div>
            `;

            container.appendChild(panel);

            ['mousedown', 'touchstart', 'pointerdown', 'wheel'].forEach(ev => {
                panel.addEventListener(ev, e => e.stopPropagation(), { passive: ev === 'wheel' || ev === 'touchstart' });
            });

            const hdr = document.getElementById('sp-adv-fl-hdr');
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

            document.getElementById('sp-adv-fl-close').onclick = () => { state.floatOpen = false; panel.classList.add('hidden'); };
            document.getElementById('sp-adv-fl-min').onclick = () => {
                state.floatCollapsed = !state.floatCollapsed;
                document.getElementById('sp-adv-fl-body').classList.toggle('hidden', state.floatCollapsed);
                document.getElementById('sp-adv-fl-min').innerText = state.floatCollapsed ? '+' : '−';
            };

            document.getElementById('adv-fl-s2ai').onclick  = () => startOrCancelAdvTool('s2ai');
            document.getElementById('adv-fl-iliac').onclick = () => startOrCancelAdvTool('iliac');
            document.getElementById('adv-fl-adr-c').onclick = () => startOrCancelAdvTool('adr_cerv');
            document.getElementById('adv-fl-adr-l').onclick = () => startOrCancelAdvTool('adr_lumb');

            panel.querySelectorAll('[data-adv-diam]').forEach(b => {
                b.onclick = () => {
                    state.pelvicDiamMm = Number(b.getAttribute('data-adv-diam')) || 8.5;
                    const sel = getSelectedItem();
                    if (sel && sel.type === 'pelvic_screw') { sel.diamMm = state.pelvicDiamMm; if (typeof draw === 'function') draw(); }
                    refreshAdvUI();
                };
            });
            panel.querySelectorAll('[data-adv-off]').forEach(b => {
                b.onclick = () => updateSelectedPelvicOffset(Number(b.getAttribute('data-adv-off')) || 0);
            });
            panel.querySelectorAll('[data-adv-side]').forEach(b => {
                b.onclick = () => {
                    state.pelvicSide = b.getAttribute('data-adv-side');
                    const sel = getSelectedItem();
                    if (sel && sel.type === 'pelvic_screw') { sel.side = state.pelvicSide; if (typeof draw === 'function') draw(); }
                    refreshAdvUI();
                };
            });
            panel.querySelectorAll('[data-adv-view]').forEach(b => {
                b.onclick = () => {
                    state.adrView = b.getAttribute('data-adv-view');
                    const sel = getSelectedItem();
                    if (sel && sel.type === 'adr_disc') { sel.view = state.adrView; if (typeof draw === 'function') draw(); }
                    refreshAdvUI();
                };
            });
            document.getElementById('adv-fl-flip').onclick = () => {
                const sel = getSelectedItem();
                if (sel && sel.type === 'adr_disc') { sel.dir = sel.dir === -1 ? 1 : -1; state.adrDir = sel.dir; if (typeof draw === 'function') draw(); }
                else state.adrDir = state.adrDir === -1 ? 1 : -1;
            };
            document.getElementById('adv-fl-lvl').onchange = function() {
                const sel = getSelectedItem();
                const isCerv = (state.activeMode === 'adr_cerv') || (sel && sel.type === 'adr_disc' && sel.region === 'cerv');
                if (isCerv) state.adrCervLevel = this.value;
                else state.adrLumbLevel = this.value;
                if (sel && sel.type === 'adr_disc') { sel.level = this.value; if (typeof draw === 'function') draw(); }
                refreshAdvUI();
            };
            document.getElementById('adv-fl-h').onchange = function() {
                const val = Number(this.value) || 10;
                const sel = getSelectedItem();
                const isCerv = (state.activeMode === 'adr_cerv') || (sel && sel.type === 'adr_disc' && sel.region === 'cerv');
                if (isCerv) state.adrCervH = val;
                else state.adrLumbH = val;
                if (sel && sel.type === 'adr_disc') { sel.heightMm = val; if (typeof draw === 'function') draw(); }
                refreshAdvUI();
            };
            document.getElementById('adv-fl-lord').onchange = function() {
                state.adrLumbLord = Number(this.value) || 9;
                const sel = getSelectedItem();
                if (sel && sel.type === 'adr_disc' && sel.region === 'lumb') { sel.lordosisDeg = state.adrLumbLord; if (typeof draw === 'function') draw(); }
                refreshAdvUI();
            };
            document.getElementById('adv-fl-sc').addEventListener('input', function() {
                state.adrScaleMul = (Number(this.value) || 100) / 100;
                const sel = getSelectedItem();
                if (sel && sel.type === 'adr_disc') { sel.scaleMul = state.adrScaleMul; if (typeof draw === 'function') draw(); }
                document.getElementById('adv-fl-sc-v').innerText = `${state.adrScaleMul.toFixed(1)}×`;
            });

            return panel;
        }

        function openOrToggleAdvPanel(forceOpen) {
            const panel = ensureFloatingAdvPanel();
            state.floatOpen = forceOpen ? true : !state.floatOpen;
            if (state.floatOpen) {
                closeMobileSidebarSafe();
                state.floatCollapsed = false;
                document.getElementById('sp-adv-fl-body').classList.remove('hidden');
                document.getElementById('sp-adv-fl-min').innerText = '−';
                panel.classList.remove('hidden');
                refreshAdvUI();
            } else {
                panel.classList.add('hidden');
            }
        }

        function refreshAdvUI() {
            const isEs = isEsLang();
            const sel = getSelectedItem();
            const isCervCtx = (state.activeMode === 'adr_cerv') || (sel && sel.type === 'adr_disc' && sel.region === 'cerv');

            // Botones activos de modo
            const setBtn = (id, mode, txt, cls) => {
                const b = document.getElementById(id);
                if (!b) return;
                if (state.activeMode === mode) {
                    b.innerText = isEs ? '❌ Cancelar' : '❌ Cancel';
                    b.className = cls.replace(/bg-[a-z]+-\d+(\/\d+)?/g, 'bg-rose-700') + ' ring-1 ring-rose-400';
                } else {
                    b.innerText = txt;
                    b.className = cls;
                }
            };

            setBtn('adv-btn-s2ai', 's2ai', tr('adv_btn_s2ai', '🔩 S2AI'), 'tool-btn border border-amber-500/80 bg-amber-950/40 hover:bg-amber-700/60 text-amber-200 rounded px-1.5 py-1.5 text-[11px] font-bold');
            setBtn('adv-btn-iliac', 'iliac', tr('adv_btn_iliac', '🔩 Iliac+Offset'), 'tool-btn border border-orange-500/80 bg-orange-950/40 hover:bg-orange-700/60 text-orange-200 rounded px-1.5 py-1.5 text-[11px] font-bold');
            setBtn('adv-btn-adr-c', 'adr_cerv', tr('adv_btn_adr_c', '💿 Cervical ADR'), 'tool-btn border border-sky-500/80 bg-sky-950/40 hover:bg-sky-700/60 text-sky-200 rounded px-1.5 py-1.5 text-[11px] font-bold');
            setBtn('adv-btn-adr-l', 'adr_lumb', tr('adv_btn_adr_l', '💿 Lumbar ADR'), 'tool-btn border border-cyan-500/80 bg-cyan-950/40 hover:bg-cyan-700/60 text-cyan-200 rounded px-1.5 py-1.5 text-[11px] font-bold');

            setBtn('adv-fl-s2ai', 's2ai', '🔩 S2AI', 'bg-amber-700/85 hover:bg-amber-600 text-white font-extrabold py-1 rounded text-[10.5px]');
            setBtn('adv-fl-iliac', 'iliac', isEs ? '🔩 Ilíaco+Off' : '🔩 Iliac+Off', 'bg-orange-700/85 hover:bg-orange-600 text-white font-extrabold py-1 rounded text-[10.5px]');
            setBtn('adv-fl-adr-c', 'adr_cerv', isEs ? '💿 ADR Cerv.' : '💿 Cerv. ADR', 'bg-sky-700/90 hover:bg-sky-600 text-white font-extrabold py-1 rounded text-[10.5px]');
            setBtn('adv-fl-adr-l', 'adr_lumb', isEs ? '💿 ADR Lumb.' : '💿 Lumb. ADR', 'bg-cyan-700/90 hover:bg-cyan-600 text-white font-extrabold py-1 rounded text-[10.5px]');

            document.querySelectorAll('[data-adv-diam]').forEach(b => {
                const act = Number(b.getAttribute('data-adv-diam')) === Number(state.pelvicDiamMm);
                b.className = act ? 'flex-1 py-0.5 rounded text-[10px] font-extrabold bg-amber-600 text-white border border-amber-300' : 'flex-1 py-0.5 rounded text-[10px] font-semibold bg-gray-800 text-gray-300 border border-gray-700';
            });
            document.querySelectorAll('[data-adv-off]').forEach(b => {
                const act = Number(b.getAttribute('data-adv-off')) === Number(state.pelvicOffsetMm);
                b.className = act ? 'flex-1 py-0.5 rounded text-[10px] font-extrabold bg-sky-600 text-white border border-sky-300' : 'flex-1 py-0.5 rounded text-[10px] font-semibold bg-gray-800 text-gray-300 border border-gray-700';
            });
            document.querySelectorAll('[data-adv-side]').forEach(b => {
                const act = b.getAttribute('data-adv-side') === state.pelvicSide;
                b.className = act ? 'px-1.5 py-0.5 rounded text-[9.5px] font-extrabold bg-amber-600 text-white' : 'px-1.5 py-0.5 rounded text-[9.5px] font-semibold bg-gray-800 text-gray-400';
            });
            document.querySelectorAll('[data-adv-view]').forEach(b => {
                const act = b.getAttribute('data-adv-view') === state.adrView;
                b.className = act ? 'px-1.5 py-0.5 rounded text-[9.5px] font-extrabold bg-sky-600 text-white' : 'px-1.5 py-0.5 rounded text-[9.5px] font-semibold bg-gray-800 text-gray-400';
            });

            // Selectores ADR dinámicos (Cervical vs Lumbar)
            const lvlSel = document.getElementById('adv-fl-lvl');
            const hSel   = document.getElementById('adv-fl-h');
            const lSel   = document.getElementById('adv-fl-lord');
            if (lvlSel && hSel && lSel) {
                const lvls = isCervCtx ? ADR_LEVELS.cerv : ADR_LEVELS.lumb;
                const curL = isCervCtx ? state.adrCervLevel : state.adrLumbLevel;
                lvlSel.innerHTML = lvls.map(l => `<option value="${l}" ${l === curL ? 'selected' : ''}>${l}</option>`).join('');

                const hs = isCervCtx ? [5, 6, 7] : [10, 12, 14];
                const curH = isCervCtx ? state.adrCervH : state.adrLumbH;
                hSel.innerHTML = hs.map(h => `<option value="${h}" ${h === curH ? 'selected' : ''}>${h} mm</option>`).join('');

                lSel.disabled = isCervCtx;
                lSel.style.opacity = isCervCtx ? '0.45' : '1';
                lSel.value = String(state.adrLumbLord);
            }

            const scSl = document.getElementById('adv-fl-sc'), scV = document.getElementById('adv-fl-sc-v');
            if (scSl && scV) { scSl.value = Math.round(state.adrScaleMul * 100); scV.innerText = `${state.adrScaleMul.toFixed(1)}×`; }

            const stepBox = document.getElementById('sp-adv-fl-step');
            if (stepBox) {
                if (state.activeMode) {
                    stepBox.textContent = getPromptForMode(state.activeMode);
                    stepBox.classList.remove('hidden');
                } else {
                    stepBox.classList.add('hidden');
                }
            }

            // Lista de implantes colocados en tarjeta y panel flotante
            const screws = getPelvicScrews();
            const adrs = getAdrImplants();
            const rowsHtml = [
                ...screws.map(s => {
                    const isSel = s.id === state.selectedId;
                    const lenMm = pxToMm(Math.hypot(s.pTip.x - s.pHead.x, s.pTip.y - s.pHead.y), window.cmPerPx);
                    const tag = `${s.subType === 'iliac' ? (isEs ? 'Ilíaco' : 'Iliac') : 'S2AI'} ${s.side || ''} ${s.diamMm}×${lenMm}mm${s.offsetMm ? ' +Off' : ''}`;
                    return `<div data-adv-pick="${s.id}" class="flex items-center justify-between gap-1 px-2 py-1 rounded border ${isSel ? 'border-amber-400 bg-gray-800' : 'border-gray-800 bg-gray-900/70'} cursor-pointer text-[10.5px]">
                        <span class="font-bold text-amber-200 truncate">🔩 ${esc(tag)}</span>
                        <button type="button" data-adv-del="${s.id}" class="text-gray-400 hover:text-rose-400 font-bold px-1">&times;</button>
                    </div>`;
                }),
                ...adrs.map(a => {
                    const isSel = a.id === state.selectedId;
                    const tag = `ADR ${a.level} (${a.heightMm}mm${a.region === 'lumb' ? ' • ' + a.lordosisDeg + '°' : ''})`;
                    return `<div data-adv-pick="${a.id}" class="flex items-center justify-between gap-1 px-2 py-1 rounded border ${isSel ? 'border-sky-400 bg-gray-800' : 'border-gray-800 bg-gray-900/70'} cursor-pointer text-[10.5px]">
                        <span class="font-bold text-sky-200 truncate">💿 ${esc(tag)}</span>
                        <button type="button" data-adv-del="${a.id}" class="text-gray-400 hover:text-rose-400 font-bold px-1">&times;</button>
                    </div>`;
                })
            ].join('');

            const emptyHtml = `<div class="text-[10px] text-gray-500 italic">${isEs ? 'Sin tornillos S2AI/Ilíacos ni prótesis ADR colocados.' : 'No S2AI/Iliac screws or ADR discs placed yet.'}</div>`;
            ['sp-adv-side-list', 'sp-adv-fl-list'].forEach(id => {
                const el = document.getElementById(id);
                if (!el) return;
                el.innerHTML = rowsHtml || emptyHtml;
                el.querySelectorAll('[data-adv-pick]').forEach(row => {
                    row.onclick = () => {
                        const pid = Number(row.getAttribute('data-adv-pick'));
                        const found = [...getPelvicScrews(), ...getAdrImplants()].find(x => x.id === pid);
                        if (found) { syncStateFromSelected(found); if (typeof draw === 'function') draw(); }
                    };
                });
                el.querySelectorAll('[data-adv-del]').forEach(btn => {
                    btn.onclick = (e) => {
                        e.stopPropagation();
                        const did = Number(btn.getAttribute('data-adv-del'));
                        measurements = measurements.filter(m => m.id !== did);
                        if (typeof stageData !== 'undefined' && stageData[currentStage]) stageData[currentStage].measurements = measurements;
                        if (state.selectedId === did) state.selectedId = null;
                        refreshAdvUI();
                        if (typeof draw === 'function') draw();
                    };
                });
            });
        }

        function injectAdvCard() {
            const old = document.getElementById('sp-adv-imp-card');
            if (old) old.remove();

            const cageCard = document.getElementById('sp-cage-card');
            const mod7 = document.querySelector('[data-i18n="mod_7"]');
            const parent = (cageCard && cageCard.parentNode) || (mod7 && mod7.parentElement && mod7.parentElement.parentNode);
            if (!parent) return;

            const card = document.createElement('div');
            card.id = 'sp-adv-imp-card';
            card.className = 'border border-amber-600/80 rounded-lg overflow-hidden';
            card.innerHTML = `
                <div class="bg-amber-900/30 px-3 py-2 text-sm font-semibold text-amber-200" data-i18n="mod_7d_adv">7D. Pelvic Fixation (S2AI / Iliac) & ADR</div>
                <div class="p-3 bg-gray-900/50 space-y-2.5">
                    <span class="text-[10px] text-gray-400 uppercase tracking-wider block" data-i18n="adv_sub">Spinopelvic Screws w/ Offset & Artificial Disc (ADR)</span>

                    <button type="button" id="adv-btn-panel" class="w-full border border-amber-500 bg-amber-600/20 hover:bg-amber-600 text-amber-200 hover:text-white rounded px-2 py-2 text-xs font-bold transition-colors shadow" data-i18n="adv_btn_panel">📐 Live S2AI / Iliac & ADR Panel</button>

                    <div class="bg-gray-950/80 border border-gray-800 rounded-lg p-2 space-y-1.5">
                        <span class="text-[10px] font-bold uppercase text-amber-300 block" data-i18n="adv_pelv_hdr">Spinopelvic Fixation (2 Clicks)</span>
                        <div class="grid grid-cols-2 gap-1.5">
                            <button type="button" id="adv-btn-s2ai" data-i18n="adv_btn_s2ai">🔩 S2AI Screw</button>
                            <button type="button" id="adv-btn-iliac" data-i18n="adv_btn_iliac">🔩 Iliac + Offset</button>
                        </div>
                    </div>

                    <div class="bg-gray-950/80 border border-gray-800 rounded-lg p-2 space-y-1.5">
                        <span class="text-[10px] font-bold uppercase text-sky-300 block" data-i18n="adv_adr_hdr">Artificial Disc Replacement (ADR • 1 Click)</span>
                        <div class="grid grid-cols-2 gap-1.5">
                            <button type="button" id="adv-btn-adr-c" data-i18n="adv_btn_adr_c">💿 Cervical ADR</button>
                            <button type="button" id="adv-btn-adr-l" data-i18n="adv_btn_adr_l">💿 Lumbar ADR</button>
                        </div>
                    </div>

                    <div class="space-y-1.5">
                        <div id="sp-adv-side-list" class="space-y-1 max-h-36 overflow-y-auto"></div>
                        <div class="flex justify-end">
                            <button type="button" id="adv-btn-clear" data-i18n="adv_clear" class="bg-red-900/60 hover:bg-red-700 text-red-200 border border-red-800 rounded px-2 py-0.5 text-[9.5px] font-bold">Clear All</button>
                        </div>
                    </div>
                </div>
            `;

            // Colocar justo debajo de 7C. Cajas Intersomáticas
            if (cageCard && cageCard.parentNode === parent) {
                parent.insertBefore(card, cageCard.nextSibling);
            } else if (mod7 && mod7.parentElement && mod7.parentElement.parentNode === parent) {
                parent.insertBefore(card, mod7.parentElement.nextSibling);
            } else {
                parent.appendChild(card);
            }

            document.getElementById('adv-btn-panel').onclick = () => openOrToggleAdvPanel(false);
            document.getElementById('adv-btn-s2ai').onclick  = () => startOrCancelAdvTool('s2ai');
            document.getElementById('adv-btn-iliac').onclick = () => startOrCancelAdvTool('iliac');
            document.getElementById('adv-btn-adr-c').onclick = () => startOrCancelAdvTool('adr_cerv');
            document.getElementById('adv-btn-adr-l').onclick = () => startOrCancelAdvTool('adr_lumb');
            document.getElementById('adv-btn-clear').onclick = () => {
                measurements = measurements.filter(m => !m || (m.type !== 'pelvic_screw' && m.type !== 'adr_disc'));
                if (typeof stageData !== 'undefined' && stageData[currentStage]) stageData[currentStage].measurements = measurements;
                state.selectedId = null;
                refreshAdvUI();
                if (typeof draw === 'function') draw();
            };

            refreshAdvUI();
        }

        // ====================================================================
        // 5. HIT-TEST, ARRASTRE TÁCTIL/MOUSE Y ENGANCHES SEGUROS
        // ====================================================================
        function distToSeg(px, py, ax, ay, bx, by) {
            const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
            if (l2 < 1e-6) return Math.hypot(px - ax, py - ay);
            const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
            return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
        }

        function hitTestAdvanced(x, y, touchBoost) {
            const sc = baseScale * zoomScale;
            const rHandle = (touchBoost ? 24 : 15) / sc;
            const pad = (touchBoost ? 18 : 11) / sc;

            // 1. Prótesis ADR
            const adrs = getAdrImplants();
            for (let i = adrs.length - 1; i >= 0; i--) {
                const a = adrs[i];
                if (a.id === state.selectedId) {
                    const h = getAdrRotHandleWorld(a, window.cmPerPx, sc);
                    if (Math.hypot(x - h.x, y - h.y) < rHandle) return { type: 'adrRot', item: a, offX: 0, offY: 0 };
                }
                const { wPx, hPx } = getAdrBoxPx(a, window.cmPerPx, sc);
                const rot = -((a.rotDeg || 0) * Math.PI) / 180;
                const lx = (x - a.x) * Math.cos(rot) - (y - a.y) * Math.sin(rot);
                const ly = (x - a.x) * Math.sin(rot) + (y - a.y) * Math.cos(rot);
                if (Math.abs(lx) <= (wPx / 2 + pad) && Math.abs(ly) <= (hPx / 2 + pad)) {
                    return { type: 'adrMove', item: a, offX: a.x - x, offY: a.y - y };
                }
            }

            // 2. Tornillos S2AI / Ilíaco
            const screws = getPelvicScrews();
            for (let i = screws.length - 1; i >= 0; i--) {
                const s = screws[i];
                if (Math.hypot(x - s.pTip.x, y - s.pTip.y) < rHandle) {
                    return { type: 'screwTip', item: s, offX: 0, offY: 0 };
                }
                const offEnd = getOffsetEndWorld(s, window.cmPerPx, sc);
                if (offEnd && Math.hypot(x - offEnd.x, y - offEnd.y) < rHandle) {
                    return { type: 'screwOff', item: s, offX: 0, offY: 0 };
                }
                if (Math.hypot(x - s.pHead.x, y - s.pHead.y) < rHandle || distToSeg(x, y, s.pHead.x, s.pHead.y, s.pTip.x, s.pTip.y) < pad) {
                    return { type: 'screwMove', item: s, offX: s.pHead.x - x, offY: s.pHead.y - y };
                }
            }

            return null;
        }

        function applyAdvDrag(pos) {
            if (!dragState || !dragState.item) return false;
            const it = dragState.item;

            if (dragState.type === 'screwTip') {
                it.pTip.x = pos.x;
                it.pTip.y = pos.y;
                draw();
                return true;
            }
            if (dragState.type === 'screwOff') {
                it.offVec = { dx: pos.x - it.pHead.x, dy: pos.y - it.pHead.y };
                it.offsetMm = Math.max(5, pxToMm(Math.hypot(it.offVec.dx, it.offVec.dy), window.cmPerPx));
                draw();
                return true;
            }
            if (dragState.type === 'screwMove') {
                const nx = pos.x + dragState.offX, ny = pos.y + dragState.offY;
                const ddx = nx - it.pHead.x, ddy = ny - it.pHead.y;
                it.pHead.x = nx; it.pHead.y = ny;
                it.pTip.x += ddx; it.pTip.y += ddy;
                draw();
                return true;
            }
            if (dragState.type === 'adrMove') {
                it.x = pos.x + dragState.offX;
                it.y = pos.y + dragState.offY;
                draw();
                return true;
            }
            if (dragState.type === 'adrRot') {
                const dir = it.dir || 1;
                let deg = Math.round((Math.atan2(pos.y - it.y, (pos.x - it.x) * dir) * 180) / Math.PI);
                if (dir < 0) deg = -deg;
                it.rotDeg = Math.max(-55, Math.min(55, deg));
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
                    drawAllAdvancedImplants(ctx, measurements, window.cmPerPx, sc);
                    ctx.restore();
                }
                refreshAdvUI();
            };
        }

        if (typeof renderStageOnContext === 'function') {
            const prevRender = renderStageOnContext;
            renderStageOnContext = function(cCtx, sData, panXVal, panYVal, sc) {
                const res = prevRender.apply(this, arguments);
                if (sData && sData.bgImage && sData.measurements) {
                    cCtx.save(); cCtx.translate(panXVal, panYVal); cCtx.scale(sc, sc);
                    drawAllAdvancedImplants(cCtx, sData.measurements, sData.cmPerPx, sc);
                    cCtx.restore();
                }
                return res;
            };
        }

        if (typeof checkHit === 'function') {
            const prevHit = checkHit;
            checkHit = function(x, y) {
                const h = hitTestAdvanced(x, y, isTouchLike());
                if (h) {
                    syncStateFromSelected(h.item);
                    return { type: h.type, item: h.item };
                }
                return prevHit.apply(this, arguments);
            };
        }

        if (typeof canvas !== 'undefined' && canvas) {
            let advClickStart = null;

            canvas.addEventListener('mousedown', function(e) {
                if (e.button !== 0 || !bgImage) return;
                const pos = getLogicalPos(e);
                if (state.activeMode && activeTool === 'adv_imp') {
                    advClickStart = { x: e.clientX, y: e.clientY, logX: pos.x, logY: pos.y };
                    return;
                }
                if (!activeTool) {
                    const h = hitTestAdvanced(pos.x, pos.y, false);
                    if (h) {
                        dragState = h;
                        syncStateFromSelected(h.item);
                        e.stopImmediatePropagation();
                        e.preventDefault();
                    }
                }
            }, true);

            canvas.addEventListener('mousemove', function(e) {
                if (!bgImage) return;
                if (dragState && e.buttons === 1) {
                    e.stopImmediatePropagation();
                    e.preventDefault();
                    applyAdvDrag(getLogicalPos(e));
                    return;
                }
                if (state.activeMode && activeTool === 'adv_imp' && state.tempPt) {
                    state.hoverPt = getLogicalPos(e);
                    draw();
                }
            }, true);

            window.addEventListener('mouseup', function(e) {
                if (dragState) { dragState = null; return; }
                if (!advClickStart) return;
                const start = advClickStart;
                advClickStart = null;
                if (state.activeMode && activeTool === 'adv_imp' && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 12) {
                    handleAdvTap(start.logX, start.logY);
                }
            }, true);

            canvas.addEventListener('touchstart', function(e) {
                if (!bgImage || e.touches.length !== 1) { dragState = null; return; }
                const t0 = e.touches[0];
                const pos = getLogicalPos(t0);
                if (state.activeMode && activeTool === 'adv_imp') {
                    advClickStart = { x: t0.clientX, y: t0.clientY, logX: pos.x, logY: pos.y };
                    return;
                }
                if (!activeTool) {
                    const h = hitTestAdvanced(pos.x, pos.y, true);
                    if (h) {
                        dragState = h;
                        syncStateFromSelected(h.item);
                        e.stopImmediatePropagation();
                        e.preventDefault();
                    }
                }
            }, { capture: true, passive: false });

            canvas.addEventListener('touchmove', function(e) {
                if (!bgImage || !dragState || e.touches.length !== 1) return;
                e.stopImmediatePropagation();
                e.preventDefault();
                applyAdvDrag(getLogicalPos(e.touches[0]));
            }, { capture: true, passive: false });

            window.addEventListener('touchend', function(e) {
                if (dragState) { dragState = null; return; }
                if (!advClickStart) return;
                const start = advClickStart;
                advClickStart = null;
                const t0 = (e.changedTouches && e.changedTouches[0]) ? e.changedTouches[0] : null;
                if (t0 && state.activeMode && activeTool === 'adv_imp' && Math.hypot(t0.clientX - start.x, t0.clientY - start.y) < 16) {
                    handleAdvTap(start.logX, start.logY);
                }
            }, true);
        }

        if (typeof deactivateTool === 'function') {
            const prevDeact = deactivateTool;
            deactivateTool = function() {
                state.activeMode = null;
                state.tempPt = null;
                state.hoverPt = null;
                const r = prevDeact.apply(this, arguments);
                refreshAdvUI();
                return r;
            };
        }

        if (typeof switchStage === 'function') {
            const prevSw = switchStage;
            switchStage = function() {
                state.activeMode = null;
                state.tempPt = null;
                state.hoverPt = null;
                state.selectedId = null;
                const r = prevSw.apply(this, arguments);
                refreshAdvUI();
                return r;
            };
        }

        if (typeof setLanguage === 'function') {
            const prevLang = setLanguage;
            setLanguage = function(lang) {
                const r = prevLang.apply(this, arguments);
                refreshAdvUI();
                return r;
            };
        }

        injectAdvCard();
        if (typeof setLanguage === 'function' && typeof currentLang === 'string') {
            setLanguage(currentLang);
        }
    } catch (err) {
        console.warn('Módulo implantes_avanzados V1:', err);
    }
})();
