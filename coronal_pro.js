// ============================================================================
// MÓDULO INDEPENDIENTE V4 (coronal_pro.js): PLANO CORONAL, BALANCE Y BENDING
// - UNIFICACIÓN LIMPIA: Incorpora Ángulo de Cobb Coronal y Cefálicas Femorales
//   y oculta automáticamente la tarjeta antigua "10. Plano Coronal"
// - Plomada Coronal configurable C7-S1 / T7-S1 (centro C7 o T7 → centro S1)
//   con distancia horizontal en cm/mm (o px) y sincronización con BaoC7_X / BaoS1_X
// - Balance de Hombros (Ángulo Clavicular CA), T1 Tilt, Cefálicas Femorales y
//   Oblicuidad Pélvica (PO)
// - NUEVO V4:
//   * AVT (Apical Vertebral Translation / Traslación de la Vértebra Apical)
//     Torácica (AVT-T) y Lumbar (AVT-L) en cm respecto a línea vertical C7PL/CSVL
//   * Longitud Espinal Vertical T1–T12 y T1–L5 en cm (calibrador horizontal/vertical)
//   * Soporte Pre-Op / Post-Op en window.getCoronalProSummary(measOpt, cmOpt)
// - Flexibilidad en Bending (%) para 3 curvas + Panel flotante en pantalla
// ============================================================================

(function() {
    try {
        const BEND_STORAGE_KEY = 'sp_cor_bending_v1';

        const CURVE_DEFS = [
            { id: 'pt',  nameEs: 'Torácica Proximal',     nameEn: 'Proximal Thoracic',    shortEs: 'T. Prox',  shortEn: 'PT' },
            { id: 'mt',  nameEs: 'Torácica Principal',    nameEn: 'Main Thoracic',        shortEs: 'T. Princ', shortEn: 'MT' },
            { id: 'tll', nameEs: 'Toracolumbar / Lumbar', nameEn: 'Thoracolumbar / Lumb', shortEs: 'TL / L',   shortEn: 'TL/L' }
        ];

        const TOOL_META = {
            cor_cobb_ap:    { pts: 4, color: '#38bdf8' },
            cor_femoral:    { pts: 2, color: '#22d3ee' },
            cor_plumb:      { pts: 2, color: '#38bdf8' },
            cor_t1:         { pts: 2, color: '#a78bfa' },
            cor_shoulder:   { pts: 2, color: '#f59e0b' },
            cor_pelvic:     { pts: 2, color: '#10b981' },
            cor_avt_t:      { pts: 2, color: '#f97316' },
            cor_avt_l:      { pts: 2, color: '#fb7185' },
            cor_len_t1t12:  { pts: 2, color: '#2dd4bf' },
            cor_len_t1l5:   { pts: 2, color: '#818cf8' },
            cor_cobb_bend:  { pts: 4, color: '#f472b6' }
        };

        const nativeRefs = {
            oldCard: null,
            cobbBtn: null,
            femoralBtn: null
        };

        function loadSavedBendings() {
            try {
                const raw = localStorage.getItem(BEND_STORAGE_KEY);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (parsed && typeof parsed === 'object') return parsed;
                }
            } catch (e) {}
            return {
                pt:  { standing: '', bending: '' },
                mt:  { standing: '', bending: '' },
                tll: { standing: '', bending: '' }
            };
        }

        const state = {
            plumbRef: 'C7-S1',        // 'C7-S1' | 'T7-S1'
            activeSubTool: null,
            bendTargetCurve: 'mt',
            bendTargetField: 'bending',
            tempPoints: [],
            hoverPt: null,
            selectedId: null,
            floatOpen: false,
            floatCollapsed: false,
            bendings: loadSavedBendings()
        };

        let lastTapTs = 0;

        if (typeof I18N !== 'undefined') {
            Object.assign(I18N.en, {
                mod_7e_cor: "7E. Coronal Plane, Balance & Bending",
                cor_sub: "Cobb, AVT, T1-T12 / T1-L5 Length, Balance & Bending",
                cor_btn_panel: "📐 Live Coronal & Bending Panel",
                cor_btn_cobb_ap: "📐 Coronal Cobb",
                cor_btn_fem: "🦴 Femoral Heads",
                cor_plumb_lbl: "Coronal Plumb Line:",
                cor_btn_plumb: "📏 Plumb Line",
                cor_btn_t1: "📐 T1 Tilt",
                cor_btn_sh: "⚖️ Shoulders (CA)",
                cor_btn_pel: "🦴 Pelvic Obliq.",
                cor_avt_len_hdr: "AVT & Spinal Length (cm)",
                cor_btn_avt_t: "↔️ AVT Thoracic",
                cor_btn_avt_l: "↔️ AVT Lumbar",
                cor_btn_t1t12: "↕️ Length T1–T12",
                cor_btn_t1l5: "↕️ Length T1–L5",
                cor_btn_cancel: "❌ Cancel Trace",
                cor_bend_hdr: "Bending Flexibility (%)",
                cor_clear: "Clear Coronal"
            });
            Object.assign(I18N.es, {
                mod_7e_cor: "7E. Plano Coronal, Balance y Flexibilidad",
                cor_sub: "Cobb, AVT, Long. T1-T12 / T1-L5, Balance y Bending",
                cor_btn_panel: "📐 Panel Coronal y Bending (En Pantalla)",
                cor_btn_cobb_ap: "📐 Ángulo de Cobb",
                cor_btn_fem: "🦴 Cefálicas Femorales",
                cor_plumb_lbl: "Plomada Coronal:",
                cor_btn_plumb: "📏 Plomada",
                cor_btn_t1: "📐 T1 Tilt",
                cor_btn_sh: "⚖️ Hombros (CA)",
                cor_btn_pel: "🦴 Oblic. Pélvica",
                cor_avt_len_hdr: "AVT y Longitud Espinal (cm)",
                cor_btn_avt_t: "↔️ AVT Torácica",
                cor_btn_avt_l: "↔️ AVT Lumbar",
                cor_btn_t1t12: "↕️ Long. T1–T12",
                cor_btn_t1l5: "↕️ Long. T1–L5",
                cor_btn_cancel: "❌ Cancelar Trazado",
                cor_bend_hdr: "Flexibilidad en Bending (%)",
                cor_clear: "Limpiar Coronal"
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

        function persistBendings() {
            try { localStorage.setItem(BEND_STORAGE_KEY, JSON.stringify(state.bendings)); } catch (e) {}
        }

        function getCorMeasurements(measList) {
            const list = measList || (typeof measurements !== 'undefined' ? measurements : []);
            if (!Array.isArray(list)) return [];
            return list.filter(m => m && TOOL_META[m.type] && Array.isArray(m.points) && m.points.length === TOOL_META[m.type].pts);
        }

        // ====================================================================
        // 0. ABSORBER Y OCULTAR EL ANTIGUO MÓDULO "PLANO CORONAL" DE index.html
        // ====================================================================
        function absorbAndHideLegacyCoronalCard() {
            const mod7 = document.querySelector('[data-i18n="mod_7"]');
            const container = (mod7 && mod7.parentElement && mod7.parentElement.parentNode) ? mod7.parentElement.parentNode : null;
            if (!container) return;

            const cards = Array.from(container.children).filter(el => el && el.tagName === 'DIV');
            for (const card of cards) {
                if (card.id === 'sp-cor-card' || card.id === 'sp-rot-card' || card.id === 'sp-cage-card' || card.id === 'sp-cerv-card' || card.id === 'sp-adv-imp-card' || card.id === 'sp-proj-filter-bar') continue;
                const hdr = card.firstElementChild;
                if (!hdr) continue;
                const hdrTxt = (hdr.textContent || '').toLowerCase();
                const hdrI18n = (hdr.getAttribute('data-i18n') || '').toLowerCase();

                // Identificar EXCLUSIVAMENTE el antiguo módulo "10. Plano Coronal" (nunca tocar Roussouly ni Abelin-Genevois)
                const isLegacyCoronal =
                    (/plano\s*coronal|coronal\s*plane|an[aá]lisis\s*coronal|coronal\s*analysis|escoliosis\s*\(ap\)/i.test(hdrTxt) ||
                     /^mod_cor/i.test(hdrI18n)) &&
                    !/7b|7c|7d|7e|roussouly|abelin|genevois|\bgap\b|\bbao\b|espondilolist|mapeo|tornillo|screw|barra|rod|asc-r|vbt|rotaci|osteotom|sagital|cervic|b[aá]sic|p[eé]lvic/.test(hdrTxt);

                if (!isLegacyCoronal) continue;

                nativeRefs.oldCard = card;
                const btns = Array.from(card.querySelectorAll('button'));
                btns.forEach(b => {
                    const meta = `${b.id || ''} ${b.getAttribute('onclick') || ''} ${b.getAttribute('data-i18n') || ''} ${b.textContent || ''}`.toLowerCase();
                    if (!nativeRefs.cobbBtn && /cobb/.test(meta)) {
                        nativeRefs.cobbBtn = b;
                    }
                    if (!nativeRefs.femoralBtn && /femoral|cef[aá]lic|cabeza|head|lld|discrep/.test(meta)) {
                        nativeRefs.femoralBtn = b;
                    }
                });

                card.dataset.spMergedHidden = '1';
                card.style.display = 'none';
                break;
            }
        }

        function triggerCoronalCobbTool() {
            if (state.activeSubTool) {
                startOrCancelCoronalTool(state.activeSubTool);
            }
            if (nativeRefs.cobbBtn) {
                closeMobileSidebarSafe();
                nativeRefs.cobbBtn.click();
                return;
            }
            if (typeof activateTool === 'function' && typeof window.currentResults !== 'undefined') {
                try {
                    const fnStr = (typeof draw === 'function') ? draw.toString() : '';
                    if (fnStr.includes('cobb_coronal')) {
                        closeMobileSidebarSafe();
                        activateTool('cobb_coronal', 'Cobb Coronal');
                        return;
                    }
                } catch (e) {}
            }
            startOrCancelCoronalTool('cor_cobb_ap');
        }

        function triggerFemoralHeadsTool() {
            if (state.activeSubTool) {
                startOrCancelCoronalTool(state.activeSubTool);
            }
            if (nativeRefs.femoralBtn) {
                closeMobileSidebarSafe();
                nativeRefs.femoralBtn.click();
                return;
            }
            startOrCancelCoronalTool('cor_femoral');
        }

        // ====================================================================
        // 1. CÁLCULOS GEOMÉTRICOS CORONALES (PLOMADA, AVT, LONGITUD, BENDING)
        // ====================================================================
        function formatDistValue(pxVal, cmPerPx, forceCm) {
            const absPx = Math.abs(pxVal);
            if (cmPerPx && cmPerPx > 0) {
                const cm = absPx * cmPerPx;
                const mm = cm * 10;
                return {
                    cm: Math.round(cm * 10) / 10,
                    mm: Math.round(mm),
                    shortTxt: (forceCm || cm >= 1) ? `${cm.toFixed(1)} cm` : `${Math.round(mm)} mm`,
                    cmTxt: `${cm.toFixed(1)} cm`,
                    fullTxt: `${cm.toFixed(1)} cm (${Math.round(mm)} mm)`,
                    calibrated: true
                };
            }
            return {
                cm: null, mm: null,
                shortTxt: `${Math.round(absPx)} px`,
                cmTxt: `${Math.round(absPx)} px`,
                fullTxt: `${Math.round(absPx)} px`,
                calibrated: false
            };
        }

        function computePlumb(m, cmPerPx) {
            if (!m || !m.points || m.points.length < 2) return null;
            const pTop = m.points[0];
            const pS1  = m.points[1];
            const dx = pTop.x - pS1.x;
            const dist = formatDistValue(dx, cmPerPx, false);
            const isEs = isEsLang();
            const dirTxt = Math.abs(dx) < 1.5
                ? (isEs ? 'Centrado' : 'Centered')
                : (dx > 0 ? (isEs ? 'Der. pant.' : 'R-scr') : (isEs ? 'Izq. pant.' : 'L-scr'));

            let statusColor = '#38bdf8';
            if (dist.calibrated) {
                statusColor = dist.cm <= 2.0 ? '#34d399' : (dist.cm <= 4.0 ? '#fbbf24' : '#fb7185');
            }
            const label = m.subLabel || 'C7-S1';
            return {
                label, dx, dist, dirTxt, statusColor,
                text: `${dist.shortTxt}${Math.abs(dx) >= 1.5 ? ' (' + dirTxt + ')' : ''}`
            };
        }

        function computeAvt(m, cmPerPx) {
            if (!m || !m.points || m.points.length < 2) return null;
            const pApex = m.points[0]; // Centro vértebra apical
            const pRef  = m.points[1]; // Línea de referencia vertical (C7PL o CSVL/S1)
            const dx = pApex.x - pRef.x;
            const dist = formatDistValue(dx, cmPerPx, true); // Siempre en cm cuando está calibrado
            const isEs = isEsLang();
            const dirTxt = Math.abs(dx) < 1.5
                ? (isEs ? 'Centrado' : 'Centered')
                : (dx > 0 ? (isEs ? 'Der. pant.' : 'R-scr') : (isEs ? 'Izq. pant.' : 'L-scr'));
            const isThor = (m.type === 'cor_avt_t');
            const label = isThor ? 'AVT-T' : 'AVT-L';
            return {
                label,
                isThor,
                dx,
                dist,
                dirTxt,
                cm: dist.cm,
                text: `${dist.cmTxt}${Math.abs(dx) >= 1.5 ? ' (' + dirTxt + ')' : ''}`
            };
        }

        function computeSpinalLength(m, cmPerPx) {
            if (!m || !m.points || m.points.length < 2) return null;
            const pTop = m.points[0].y <= m.points[1].y ? m.points[0] : m.points[1];
            const pBot = m.points[0].y <= m.points[1].y ? m.points[1] : m.points[0];
            const dy = Math.abs(pBot.y - pTop.y);
            if (dy < 2) return null;
            const dist = formatDistValue(dy, cmPerPx, true); // Siempre en cm cuando está calibrado
            const isT1T12 = (m.type === 'cor_len_t1t12');
            const label = isT1T12 ? 'T1–T12' : 'T1–L5';
            return {
                label,
                isT1T12,
                pTop,
                pBot,
                dy,
                dist,
                cm: dist.cm,
                text: dist.cmTxt
            };
        }

        function computeHorizontalTilt(m, cmPerPx) {
            if (!m || !m.points || m.points.length < 2) return null;
            const pL = (m.points[0].x <= m.points[1].x) ? m.points[0] : m.points[1];
            const pR = (m.points[0].x <= m.points[1].x) ? m.points[1] : m.points[0];
            const dx = pR.x - pL.x;
            const dy = pR.y - pL.y;
            if (Math.hypot(dx, dy) < 2) return null;

            const degAbs = Math.abs((Math.atan2(dy, dx) * 180) / Math.PI);
            const degRounded = Math.round(degAbs * 10) / 10;
            const distH = formatDistValue(dy, cmPerPx, false);
            const isEs = isEsLang();
            const highSide = Math.abs(dy) < 1.5
                ? (isEs ? 'Nivelado' : 'Level')
                : (pL.y < pR.y ? (isEs ? '↑ Izq' : '↑ L') : (isEs ? '↑ Der' : '↑ R'));

            return {
                pL, pR, degAbs: degRounded, distH, highSide,
                text: m.type === 'cor_t1'
                    ? `${degRounded.toFixed(1)}° (${highSide})`
                    : `${degRounded.toFixed(1)}° • ΔH ${distH.shortTxt} (${highSide})`
            };
        }

        function computeCobbFrom4Pts(pts) {
            if (!pts || pts.length < 4) return null;
            const a1 = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
            const a2 = Math.atan2(pts[3].y - pts[2].y, pts[3].x - pts[2].x);
            let deg = Math.abs(((a1 - a2) * 180) / Math.PI);
            while (deg > 180) deg -= 180;
            if (deg > 90) deg = 180 - deg;
            return Math.round(deg * 10) / 10;
        }

        function computeCurveFlexibility(standingVal, bendingVal) {
            const st = parseFloat(String(standingVal).replace(',', '.'));
            const bd = parseFloat(String(bendingVal).replace(',', '.'));
            if (!isFinite(st) || st <= 0 || !isFinite(bd) || bd < 0) {
                return { standing: isFinite(st) ? st : null, bending: isFinite(bd) ? bd : null, flexPct: null, catEs: '-', catEn: '-', color: '#94a3b8' };
            }
            const pct = Math.round(((st - bd) / st) * 100);
            let catEs, catEn, color;
            if (pct >= 50) { catEs = 'Flexible'; catEn = 'Flexible'; color = '#34d399'; }
            else if (pct >= 25) { catEs = 'Moderada'; catEn = 'Moderate'; color = '#fbbf24'; }
            else { catEs = 'Rígida'; catEn = 'Rigid'; color = '#fb7185'; }
            return { standing: st, bending: bd, flexPct: pct, catEs, catEn, color };
        }

        function detectLatestCoronalCobbOnCanvas() {
            if (typeof measurements === 'undefined' || !Array.isArray(measurements)) return null;
            const cobbs = measurements.filter(m =>
                m && (m.type === 'cor_cobb_bend' || m.type === 'cor_cobb_ap' || m.type === 'cobb_coronal' || m.type === 'cobb') &&
                Array.isArray(m.points) && m.points.length === 4
            );
            if (!cobbs.length) return null;
            const last = cobbs[cobbs.length - 1];
            const deg = computeCobbFrom4Pts(last.points);
            return deg !== null ? Math.round(deg) : null;
        }

        // API pública (acepta measList y cmPerPx opcionales para comparar Pre-Op vs Post-Op en PDF)
        window.getCoronalProSummary = function(measListOpt, cmPerPxOpt) {
            const list = getCorMeasurements(measListOpt);
            const cmVal = (cmPerPxOpt !== undefined) ? cmPerPxOpt : (window.cmPerPx || null);
            const lastOf = (tp) => {
                const f = list.filter(m => m.type === tp);
                return f.length ? f[f.length - 1] : null;
            };
            const plumbM  = lastOf('cor_plumb');
            const t1M     = lastOf('cor_t1');
            const shM     = lastOf('cor_shoulder');
            const pelM    = lastOf('cor_pelvic');
            const femM    = lastOf('cor_femoral');
            const avtTM   = lastOf('cor_avt_t');
            const avtLM   = lastOf('cor_avt_l');
            const t1t12M  = lastOf('cor_len_t1t12');
            const t1l5M   = lastOf('cor_len_t1l5');

            const bendings = CURVE_DEFS.map(def => {
                const rec = state.bendings[def.id] || {};
                const fl = computeCurveFlexibility(rec.standing, rec.bending);
                return { id: def.id, nameEs: def.nameEs, nameEn: def.nameEn, ...fl };
            });

            return {
                plumb:    plumbM ? computePlumb(plumbM, cmVal) : null,
                t1Tilt:   t1M    ? computeHorizontalTilt(t1M, cmVal) : null,
                shoulder: shM    ? computeHorizontalTilt(shM, cmVal) : null,
                pelvic:   pelM   ? computeHorizontalTilt(pelM, cmVal) : (femM ? computeHorizontalTilt(femM, cmVal) : null),
                femoral:  femM   ? computeHorizontalTilt(femM, cmVal) : null,
                avtT:     avtTM  ? computeAvt(avtTM, cmVal) : null,
                avtL:     avtLM  ? computeAvt(avtLM, cmVal) : null,
                lenT1T12: t1t12M ? computeSpinalLength(t1t12M, cmVal) : null,
                lenT1L5:  t1l5M  ? computeSpinalLength(t1l5M, cmVal) : null,
                bendings
            };
        };

        // ====================================================================
        // 2. RENDERIZADO EN LIENZO (PLOMADA, AVT, LONGITUD T1-T12/T1-L5, ETC.)
        // ====================================================================
        function drawPillLabel(targetCtx, text, x, y, borderHex, textHex, sc) {
            targetCtx.save();
            targetCtx.font = `bold ${10.5 / sc}px sans-serif`;
            const tw = targetCtx.measureText(text).width;
            const padX = 5 / sc;
            const boxH = 17 / sc;
            const bx = x;
            const by = y - boxH / 2;

            targetCtx.fillStyle = 'rgba(2, 6, 23, 0.88)';
            targetCtx.beginPath();
            if (targetCtx.roundRect) targetCtx.roundRect(bx, by, tw + padX * 2, boxH, 4 / sc);
            else targetCtx.rect(bx, by, tw + padX * 2, boxH);
            targetCtx.fill();
            targetCtx.strokeStyle = borderHex;
            targetCtx.lineWidth = 1.15 / sc;
            targetCtx.stroke();

            targetCtx.fillStyle = textHex;
            targetCtx.textAlign = 'left';
            targetCtx.textBaseline = 'middle';
            targetCtx.fillText(text, bx + padX, y);
            targetCtx.restore();
        }

        function drawEndpointDot(targetCtx, pt, fillHex, sc, isLive) {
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

        function drawSingleCoronalItem(targetCtx, m, cmVal, sc, isLive) {
            targetCtx.save();

            if (m.type === 'cor_plumb') {
                const calc = computePlumb(m, cmVal);
                if (!calc) { targetCtx.restore(); return; }
                const pTop = m.points[0];
                const pS1  = m.points[1];
                const minY = Math.min(pTop.y, pS1.y) - 24 / sc;
                const maxY = Math.max(pTop.y, pS1.y) + 24 / sc;

                if (typeof window.currentResults === 'object' && window.currentResults) {
                    window.currentResults['BaoC7_X'] = pTop.x;
                    window.currentResults['BaoS1_X'] = pS1.x;
                }

                targetCtx.beginPath();
                targetCtx.moveTo(pS1.x, maxY);
                targetCtx.lineTo(pS1.x, minY);
                targetCtx.strokeStyle = 'rgba(52, 211, 153, 0.82)';
                targetCtx.lineWidth = 1.5 / sc;
                targetCtx.setLineDash([5 / sc, 4 / sc]);
                targetCtx.stroke();

                targetCtx.beginPath();
                targetCtx.moveTo(pTop.x, pTop.y);
                targetCtx.lineTo(pTop.x, pS1.y + 18 / sc);
                targetCtx.strokeStyle = calc.statusColor;
                targetCtx.lineWidth = 1.8 / sc;
                targetCtx.setLineDash([6 / sc, 3 / sc]);
                targetCtx.stroke();
                targetCtx.setLineDash([]);

                const barY = pS1.y - (pS1.y - pTop.y) * 0.16;
                targetCtx.beginPath();
                targetCtx.moveTo(pS1.x, barY);
                targetCtx.lineTo(pTop.x, barY);
                targetCtx.strokeStyle = '#ffffff';
                targetCtx.lineWidth = 2.2 / sc;
                targetCtx.stroke();

                const cap = 5 / sc;
                [pS1.x, pTop.x].forEach(ex => {
                    targetCtx.beginPath();
                    targetCtx.moveTo(ex, barY - cap);
                    targetCtx.lineTo(ex, barY + cap);
                    targetCtx.stroke();
                });

                [pTop, pS1].forEach((pt, idx) => {
                    const cr = 6 / sc;
                    targetCtx.beginPath();
                    targetCtx.moveTo(pt.x - cr, pt.y); targetCtx.lineTo(pt.x + cr, pt.y);
                    targetCtx.moveTo(pt.x, pt.y - cr); targetCtx.lineTo(pt.x, pt.y + cr);
                    targetCtx.strokeStyle = idx === 0 ? '#facc15' : '#34d399';
                    targetCtx.lineWidth = 1.4 / sc;
                    targetCtx.stroke();
                    drawEndpointDot(targetCtx, pt, idx === 0 ? '#facc15' : '#34d399', sc, isLive);
                });

                if (!m.textPos) m.textPos = { x: Math.max(pTop.x, pS1.x) + 14 / sc, y: barY };
                drawPillLabel(targetCtx, `${calc.label}: ${calc.text}`, m.textPos.x, m.textPos.y, calc.statusColor, '#f8fafc', sc);
            } else if (m.type === 'cor_avt_t' || m.type === 'cor_avt_l') {
                const calc = computeAvt(m, cmVal);
                if (!calc) { targetCtx.restore(); return; }
                const pApex = m.points[0];
                const pRef  = m.points[1];
                const clr = TOOL_META[m.type].color;

                // Línea vertical de referencia (C7PL / CSVL) pasando por pRef.x hasta la altura del ápice
                const vMinY = Math.min(pApex.y, pRef.y) - 22 / sc;
                const vMaxY = Math.max(pApex.y, pRef.y) + 22 / sc;
                targetCtx.beginPath();
                targetCtx.moveTo(pRef.x, vMinY);
                targetCtx.lineTo(pRef.x, vMaxY);
                targetCtx.strokeStyle = 'rgba(226, 232, 240, 0.58)';
                targetCtx.lineWidth = 1.35 / sc;
                targetCtx.setLineDash([5 / sc, 4 / sc]);
                targetCtx.stroke();
                targetCtx.setLineDash([]);

                // Barra horizontal de traslación apical (AVT) a la altura exacta de pApex.y
                targetCtx.beginPath();
                targetCtx.moveTo(pRef.x, pApex.y);
                targetCtx.lineTo(pApex.x, pApex.y);
                targetCtx.strokeStyle = clr;
                targetCtx.lineWidth = 2.4 / sc;
                targetCtx.stroke();

                // Topes verticales en ambos extremos de la barra AVT
                const cap = 5.5 / sc;
                [pRef.x, pApex.x].forEach(ex => {
                    targetCtx.beginPath();
                    targetCtx.moveTo(ex, pApex.y - cap);
                    targetCtx.lineTo(ex, pApex.y + cap);
                    targetCtx.strokeStyle = clr;
                    targetCtx.lineWidth = 1.8 / sc;
                    targetCtx.stroke();
                });

                // Cruz en el centro de la vértebra apical
                const cr = 6.5 / sc;
                targetCtx.beginPath();
                targetCtx.moveTo(pApex.x - cr, pApex.y); targetCtx.lineTo(pApex.x + cr, pApex.y);
                targetCtx.moveTo(pApex.x, pApex.y - cr); targetCtx.lineTo(pApex.x, pApex.y + cr);
                targetCtx.strokeStyle = '#ffffff';
                targetCtx.lineWidth = 1.3 / sc;
                targetCtx.stroke();

                drawEndpointDot(targetCtx, pApex, clr, sc, isLive);
                drawEndpointDot(targetCtx, pRef, '#cbd5e1', sc, isLive);

                if (!m.textPos) {
                    const outX = pApex.x >= pRef.x ? (pApex.x + 12 / sc) : (pRef.x + 12 / sc);
                    m.textPos = { x: outX, y: pApex.y };
                }
                drawPillLabel(targetCtx, `${calc.label}: ${calc.text}`, m.textPos.x, m.textPos.y, clr, '#fff7ed', sc);
            } else if (m.type === 'cor_len_t1t12' || m.type === 'cor_len_t1l5') {
                const calc = computeSpinalLength(m, cmVal);
                if (!calc) { targetCtx.restore(); return; }
                const { pTop, pBot, isT1T12 } = calc;
                const clr = TOOL_META[m.type].color;

                // Separación automática: T1–T12 a la izquierda y T1–L5 a la derecha para no solaparse
                const calX = isT1T12
                    ? (Math.min(pTop.x, pBot.x) - 28 / sc)
                    : (Math.max(pTop.x, pBot.x) + 28 / sc);

                // Líneas horizontales punteadas desde cada platillo hacia el calibrador vertical
                targetCtx.beginPath();
                targetCtx.moveTo(pTop.x, pTop.y);
                targetCtx.lineTo(calX, pTop.y);
                targetCtx.moveTo(pBot.x, pBot.y);
                targetCtx.lineTo(calX, pBot.y);
                targetCtx.strokeStyle = isT1T12 ? 'rgba(45, 212, 191, 0.72)' : 'rgba(129, 140, 248, 0.72)';
                targetCtx.lineWidth = 1.3 / sc;
                targetCtx.setLineDash([4 / sc, 3.5 / sc]);
                targetCtx.stroke();
                targetCtx.setLineDash([]);

                // Barra vertical sólida de longitud espinal
                targetCtx.beginPath();
                targetCtx.moveTo(calX, pTop.y);
                targetCtx.lineTo(calX, pBot.y);
                targetCtx.strokeStyle = clr;
                targetCtx.lineWidth = 2.3 / sc;
                targetCtx.stroke();

                // Flechas / topes horizontales en los extremos del calibrador
                const capW = 6 / sc;
                [pTop.y, pBot.y].forEach(ey => {
                    targetCtx.beginPath();
                    targetCtx.moveTo(calX - capW, ey);
                    targetCtx.lineTo(calX + capW, ey);
                    targetCtx.strokeStyle = clr;
                    targetCtx.lineWidth = 1.9 / sc;
                    targetCtx.stroke();
                });

                // Pequeñas cruces en los centros de los platillos (T1 y T12/L5)
                [pTop, pBot].forEach(pt => {
                    const cr = 5.5 / sc;
                    targetCtx.beginPath();
                    targetCtx.moveTo(pt.x - cr, pt.y); targetCtx.lineTo(pt.x + cr, pt.y);
                    targetCtx.moveTo(pt.x, pt.y - cr); targetCtx.lineTo(pt.x, pt.y + cr);
                    targetCtx.strokeStyle = clr;
                    targetCtx.lineWidth = 1.4 / sc;
                    targetCtx.stroke();
                    drawEndpointDot(targetCtx, pt, clr, sc, isLive);
                });

                const midY = (pTop.y + pBot.y) / 2;
                if (!m.textPos) {
                    m.textPos = {
                        x: isT1T12 ? (calX - 108 / sc) : (calX + 10 / sc),
                        y: midY
                    };
                }
                drawPillLabel(targetCtx, `${calc.label}: ${calc.text}`, m.textPos.x, m.textPos.y, clr, '#f8fafc', sc);
            } else if (m.type === 'cor_t1' || m.type === 'cor_shoulder' || m.type === 'cor_pelvic' || m.type === 'cor_femoral') {
                const calc = computeHorizontalTilt(m, cmVal);
                if (!calc) { targetCtx.restore(); return; }
                const clr = TOOL_META[m.type].color;
                const { pL, pR } = calc;

                const refY = Math.max(pL.y, pR.y);
                targetCtx.beginPath();
                targetCtx.moveTo(pL.x - 10 / sc, refY);
                targetCtx.lineTo(pR.x + 10 / sc, refY);
                targetCtx.strokeStyle = 'rgba(148, 163, 184, 0.58)';
                targetCtx.lineWidth = 1.1 / sc;
                targetCtx.setLineDash([4 / sc, 4 / sc]);
                targetCtx.stroke();
                targetCtx.setLineDash([]);

                targetCtx.beginPath();
                targetCtx.moveTo(pL.x, pL.y);
                targetCtx.lineTo(pR.x, pR.y);
                targetCtx.strokeStyle = clr;
                targetCtx.lineWidth = 2.0 / sc;
                targetCtx.stroke();

                if (m.type === 'cor_femoral') {
                    [pL, pR].forEach(pt => {
                        targetCtx.beginPath();
                        targetCtx.arc(pt.x, pt.y, 10 / sc, 0, 2 * Math.PI);
                        targetCtx.strokeStyle = 'rgba(34, 211, 238, 0.72)';
                        targetCtx.lineWidth = 1.3 / sc;
                        targetCtx.stroke();
                    });
                }

                drawEndpointDot(targetCtx, pL, clr, sc, isLive);
                drawEndpointDot(targetCtx, pR, clr, sc, isLive);

                const prefixMap = {
                    cor_t1: 'T1 Tilt',
                    cor_shoulder: isEsLang() ? 'Hombros' : 'Shoulders',
                    cor_pelvic: isEsLang() ? 'Pelvis' : 'Pelvic Obliq.',
                    cor_femoral: isEsLang() ? 'Cefálicas Fem.' : 'Femoral Heads'
                };
                if (!m.textPos) m.textPos = { x: pR.x + 12 / sc, y: (pL.y + pR.y) / 2 };
                drawPillLabel(targetCtx, `${prefixMap[m.type]}: ${calc.text}`, m.textPos.x, m.textPos.y, clr, '#f8fafc', sc);
            } else if (m.type === 'cor_cobb_bend' || m.type === 'cor_cobb_ap') {
                const deg = computeCobbFrom4Pts(m.points);
                if (deg === null) { targetCtx.restore(); return; }
                const [p0, p1, p2, p3] = m.points;
                const clr = TOOL_META[m.type].color;

                [[p0, p1], [p2, p3]].forEach(([a, b]) => {
                    targetCtx.beginPath();
                    targetCtx.moveTo(a.x, a.y);
                    targetCtx.lineTo(b.x, b.y);
                    targetCtx.strokeStyle = clr;
                    targetCtx.lineWidth = 2.0 / sc;
                    targetCtx.stroke();
                    drawEndpointDot(targetCtx, a, clr, sc, isLive);
                    drawEndpointDot(targetCtx, b, clr, sc, isLive);
                });

                const mx1 = (p0.x + p1.x) / 2, my1 = (p0.y + p1.y) / 2;
                const mx2 = (p2.x + p3.x) / 2, my2 = (p2.y + p3.y) / 2;
                targetCtx.beginPath();
                targetCtx.moveTo(mx1, my1);
                targetCtx.lineTo(mx2, my2);
                targetCtx.strokeStyle = m.type === 'cor_cobb_ap' ? 'rgba(56, 189, 248, 0.55)' : 'rgba(244, 114, 182, 0.55)';
                targetCtx.lineWidth = 1.2 / sc;
                targetCtx.setLineDash([4 / sc, 4 / sc]);
                targetCtx.stroke();
                targetCtx.setLineDash([]);

                if (!m.textPos) m.textPos = { x: Math.max(p0.x, p1.x, p2.x, p3.x) + 12 / sc, y: (my1 + my2) / 2 };
                const tag = m.subLabel || (m.type === 'cor_cobb_ap' ? 'Cobb AP' : 'Cobb Bending');
                drawPillLabel(targetCtx, `${tag}: ${Math.round(deg)}°`, m.textPos.x, m.textPos.y, clr, '#f8fafc', sc);
            }

            targetCtx.restore();
        }

        function drawPlacementPreview(targetCtx, sc) {
            if (!state.activeSubTool || !state.tempPoints.length) return;
            const pts = state.tempPoints;
            const clr = (TOOL_META[state.activeSubTool] && TOOL_META[state.activeSubTool].color) || '#38bdf8';

            targetCtx.save();
            pts.forEach(p => {
                targetCtx.beginPath();
                targetCtx.arc(p.x, p.y, 4.5 / sc, 0, 2 * Math.PI);
                targetCtx.fillStyle = clr;
                targetCtx.fill();
                targetCtx.lineWidth = 1.2 / sc;
                targetCtx.strokeStyle = '#0f172a';
                targetCtx.stroke();
            });

            if (state.activeSubTool === 'cor_plumb' && pts.length === 1 && state.hoverPt) {
                targetCtx.beginPath();
                targetCtx.moveTo(pts[0].x, pts[0].y);
                targetCtx.lineTo(pts[0].x, state.hoverPt.y);
                targetCtx.strokeStyle = '#38bdf8';
                targetCtx.lineWidth = 1.6 / sc;
                targetCtx.setLineDash([5 / sc, 3 / sc]);
                targetCtx.stroke();
                targetCtx.beginPath();
                targetCtx.moveTo(pts[0].x, state.hoverPt.y);
                targetCtx.lineTo(state.hoverPt.x, state.hoverPt.y);
                targetCtx.strokeStyle = '#ffffff';
                targetCtx.setLineDash([]);
                targetCtx.stroke();
            } else if ((state.activeSubTool === 'cor_avt_t' || state.activeSubTool === 'cor_avt_l') && pts.length === 1 && state.hoverPt) {
                // Vertical en hoverPt.x + horizontal en pts[0].y
                targetCtx.beginPath();
                targetCtx.moveTo(state.hoverPt.x, Math.min(pts[0].y, state.hoverPt.y) - 20 / sc);
                targetCtx.lineTo(state.hoverPt.x, Math.max(pts[0].y, state.hoverPt.y) + 20 / sc);
                targetCtx.strokeStyle = 'rgba(226, 232, 240, 0.65)';
                targetCtx.lineWidth = 1.4 / sc;
                targetCtx.setLineDash([5 / sc, 3 / sc]);
                targetCtx.stroke();
                targetCtx.beginPath();
                targetCtx.moveTo(pts[0].x, pts[0].y);
                targetCtx.lineTo(state.hoverPt.x, pts[0].y);
                targetCtx.strokeStyle = clr;
                targetCtx.lineWidth = 2.2 / sc;
                targetCtx.setLineDash([]);
                targetCtx.stroke();
                const dPrev = formatDistValue(pts[0].x - state.hoverPt.x, window.cmPerPx, true);
                drawPillLabel(targetCtx, `AVT: ${dPrev.cmTxt}`, state.hoverPt.x + 10 / sc, pts[0].y, clr, '#fff7ed', sc);
            } else if ((state.activeSubTool === 'cor_len_t1t12' || state.activeSubTool === 'cor_len_t1l5') && pts.length === 1 && state.hoverPt) {
                const isT1T12 = state.activeSubTool === 'cor_len_t1t12';
                const calX = isT1T12
                    ? (Math.min(pts[0].x, state.hoverPt.x) - 26 / sc)
                    : (Math.max(pts[0].x, state.hoverPt.x) + 26 / sc);
                targetCtx.beginPath();
                targetCtx.moveTo(pts[0].x, pts[0].y); targetCtx.lineTo(calX, pts[0].y);
                targetCtx.moveTo(state.hoverPt.x, state.hoverPt.y); targetCtx.lineTo(calX, state.hoverPt.y);
                targetCtx.strokeStyle = 'rgba(203, 213, 225, 0.6)';
                targetCtx.lineWidth = 1.3 / sc;
                targetCtx.setLineDash([4 / sc, 3 / sc]);
                targetCtx.stroke();
                targetCtx.beginPath();
                targetCtx.moveTo(calX, pts[0].y); targetCtx.lineTo(calX, state.hoverPt.y);
                targetCtx.strokeStyle = clr;
                targetCtx.lineWidth = 2.2 / sc;
                targetCtx.setLineDash([]);
                targetCtx.stroke();
                const dPrev = formatDistValue(state.hoverPt.y - pts[0].y, window.cmPerPx, true);
                drawPillLabel(targetCtx, `${isT1T12 ? 'T1–T12' : 'T1–L5'}: ${dPrev.cmTxt}`, calX + 10 / sc, (pts[0].y + state.hoverPt.y) / 2, clr, '#f8fafc', sc);
            } else if (state.activeSubTool === 'cor_cobb_bend' || state.activeSubTool === 'cor_cobb_ap') {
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
            } else if (pts.length === 1 && state.hoverPt) {
                targetCtx.beginPath();
                targetCtx.moveTo(pts[0].x, pts[0].y);
                targetCtx.lineTo(state.hoverPt.x, state.hoverPt.y);
                targetCtx.strokeStyle = clr;
                targetCtx.lineWidth = 1.8 / sc;
                targetCtx.setLineDash([4 / sc, 3 / sc]);
                targetCtx.stroke();
            }
            targetCtx.restore();
        }

        function drawAllCoronalItems(targetCtx, measList, cmVal, sc) {
            const isLive = (typeof ctx !== 'undefined' && targetCtx === ctx);
            const items = getCorMeasurements(measList);
            items.forEach(m => drawSingleCoronalItem(targetCtx, m, cmVal, sc, isLive));
            if (isLive && state.activeSubTool) drawPlacementPreview(targetCtx, sc);
        }

        // ====================================================================
        // 3. ACTIVACIÓN Y TRAZADO DE HERRAMIENTAS CORONALES
        // ====================================================================
        function getStepPrompt(subTool, stepIdx) {
            const isEs = isEsLang();
            if (subTool === 'cor_plumb') {
                const topName = state.plumbRef === 'T7-S1' ? 'T7' : 'C7';
                return stepIdx === 0
                    ? (isEs ? `📏 ${state.plumbRef} (1/2): Toca el CENTRO del cuerpo vertebral de ${topName}.` : `📏 ${state.plumbRef} (1/2): Tap the CENTER of the ${topName} vertebral body.`)
                    : (isEs ? `📏 ${state.plumbRef} (2/2): Toca el CENTRO del platillo superior de S1.` : `📏 ${state.plumbRef} (2/2): Tap the CENTER of the S1 superior endplate.`);
            }
            if (subTool === 'cor_avt_t') {
                return stepIdx === 0
                    ? (isEs ? '↔️ AVT Torácica (1/2): Toca el CENTRO de la vértebra apical torácica.' : '↔️ Thoracic AVT (1/2): Tap the CENTER of the thoracic apical vertebra.')
                    : (isEs ? '↔️ AVT Torácica (2/2): Toca la línea de plomada C7PL (centro de C7 o sobre la plomada).' : '↔️ Thoracic AVT (2/2): Tap the C7PL vertical reference (C7 center or plumb line).');
            }
            if (subTool === 'cor_avt_l') {
                return stepIdx === 0
                    ? (isEs ? '↔️ AVT Lumbar (1/2): Toca el CENTRO de la vértebra apical lumbar.' : '↔️ Lumbar AVT (1/2): Tap the CENTER of the lumbar apical vertebra.')
                    : (isEs ? '↔️ AVT Lumbar (2/2): Toca la línea CSVL (centro de S1 o sobre la línea media sacra).' : '↔️ Lumbar AVT (2/2): Tap the CSVL vertical reference (S1 center or CSVL).');
            }
            if (subTool === 'cor_len_t1t12') {
                return stepIdx === 0
                    ? (isEs ? '↕️ Longitud T1–T12 (1/2): Toca el centro del platillo SUPERIOR de T1.' : '↕️ T1–T12 Length (1/2): Tap the midpoint of the T1 SUPERIOR endplate.')
                    : (isEs ? '↕️ Longitud T1–T12 (2/2): Toca el centro del platillo INFERIOR de T12.' : '↕️ T1–T12 Length (2/2): Tap the midpoint of the T12 INFERIOR endplate.');
            }
            if (subTool === 'cor_len_t1l5') {
                return stepIdx === 0
                    ? (isEs ? '↕️ Longitud T1–L5 (1/2): Toca el centro del platillo SUPERIOR de T1.' : '↕️ T1–L5 Length (1/2): Tap the midpoint of the T1 SUPERIOR endplate.')
                    : (isEs ? '↕️ Longitud T1–L5 (2/2): Toca el centro del platillo INFERIOR de L5.' : '↕️ T1–L5 Length (2/2): Tap the midpoint of the L5 INFERIOR endplate.');
            }
            if (subTool === 'cor_femoral') {
                return stepIdx === 0
                    ? (isEs ? '🦴 Cefálicas Femorales (1/2): Toca el borde superior / centro de la cabeza femoral izquierda.' : '🦴 Femoral Heads (1/2): Tap the dome / center of the left femoral head.')
                    : (isEs ? '🦴 Cefálicas Femorales (2/2): Toca el punto homólogo en la cabeza femoral derecha.' : '🦴 Femoral Heads (2/2): Tap the homologous point on the right femoral head.');
            }
            if (subTool === 'cor_t1') {
                return stepIdx === 0
                    ? (isEs ? '📐 T1 Tilt (1/2): Toca el borde izquierdo del platillo superior de T1.' : '📐 T1 Tilt (1/2): Tap left border of T1 superior endplate.')
                    : (isEs ? '📐 T1 Tilt (2/2): Toca el borde derecho del platillo superior de T1.' : '📐 T1 Tilt (2/2): Tap right border of T1 superior endplate.');
            }
            if (subTool === 'cor_shoulder') {
                return stepIdx === 0
                    ? (isEs ? '⚖️ Hombros / CA (1/2): Toca el borde superior de la clavícula/coracoides izquierda.' : '⚖️ Shoulders / CA (1/2): Tap left clavicle/coracoid landmark.')
                    : (isEs ? '⚖️ Hombros / CA (2/2): Toca el punto homólogo derecho.' : '⚖️ Shoulders / CA (2/2): Tap right clavicle/coracoid landmark.');
            }
            if (subTool === 'cor_pelvic') {
                return stepIdx === 0
                    ? (isEs ? '🦴 Oblicuidad Pélvica (1/2): Toca la cresta ilíaca izquierda.' : '🦴 Pelvic Obliquity (1/2): Tap left iliac crest.')
                    : (isEs ? '🦴 Oblicuidad Pélvica (2/2): Toca la cresta ilíaca derecha.' : '🦴 Pelvic Obliquity (2/2): Tap right iliac crest.');
            }
            if (subTool === 'cor_cobb_ap' || subTool === 'cor_cobb_bend') {
                const isBend = (subTool === 'cor_cobb_bend');
                const cDef = CURVE_DEFS.find(c => c.id === state.bendTargetCurve) || CURVE_DEFS[1];
                const tag = isBend
                    ? `${isEs ? cDef.shortEs : cDef.shortEn} (${state.bendTargetField === 'standing' ? (isEs ? 'De pie' : 'Standing') : 'Bending'})`
                    : 'Cobb AP';
                const msgsEs = [
                    `📐 ${tag} (1/4): Borde izquierdo del platillo superior inclinado.`,
                    `📐 ${tag} (2/4): Borde derecho del platillo superior inclinado.`,
                    `📐 ${tag} (3/4): Borde izquierdo del platillo inferior inclinado.`,
                    `📐 ${tag} (4/4): Borde derecho del platillo inferior inclinado.`
                ];
                const msgsEn = [
                    `📐 ${tag} (1/4): Left edge of upper tilted endplate.`,
                    `📐 ${tag} (2/4): Right edge of upper tilted endplate.`,
                    `📐 ${tag} (3/4): Left edge of lower tilted endplate.`,
                    `📐 ${tag} (4/4): Right edge of lower tilted endplate.`
                ];
                return (isEs ? msgsEs : msgsEn)[Math.min(3, stepIdx)];
            }
            return '';
        }

        function startOrCancelCoronalTool(subTool) {
            if (state.activeSubTool === subTool) {
                state.activeSubTool = null;
                state.tempPoints = [];
                state.hoverPt = null;
                if (typeof deactivateTool === 'function') deactivateTool();
                refreshAllCoronalUI();
                if (typeof draw === 'function') draw();
                return;
            }
            if (typeof bgImage === 'undefined' || !bgImage) {
                if (typeof updateStatus === 'function') {
                    updateStatus(isEsLang() ? '⚠️ Carga una radiografía AP primero.' : '⚠️ Load an AP X-Ray first.', true);
                }
                return;
            }

            state.activeSubTool = subTool;
            state.tempPoints = [];
            state.hoverPt = null;
            if (typeof activateTool === 'function') {
                activateTool('coronal_pro', subTool, subTool);
            }
            closeMobileSidebarSafe();
            openOrToggleCoronalPanel(true);
            refreshAllCoronalUI();
            if (typeof updateStatus === 'function') updateStatus(getStepPrompt(subTool, 0));
        }

        function handleCoronalClickPoint(logX, logY) {
            const now = Date.now();
            if (now - lastTapTs < 190) return;
            lastTapTs = now;

            const spec = TOOL_META[state.activeSubTool];
            if (!spec) return;

            state.tempPoints.push({ x: logX, y: logY });
            const n = state.tempPoints.length;

            if (n < spec.pts) {
                if (typeof updateStatus === 'function') updateStatus(getStepPrompt(state.activeSubTool, n));
                refreshAllCoronalUI();
                if (typeof draw === 'function') draw();
                return;
            }

            const pts = state.tempPoints.map(p => ({ x: p.x, y: p.y }));
            const finishedType = state.activeSubTool;

            if (finishedType !== 'cor_cobb_bend' && finishedType !== 'cor_cobb_ap') {
                measurements = measurements.filter(m => m.type !== finishedType);
            }

            const cDef = CURVE_DEFS.find(c => c.id === state.bendTargetCurve) || CURVE_DEFS[1];
            const subLbl = finishedType === 'cor_plumb'
                ? state.plumbRef
                : (finishedType === 'cor_cobb_bend'
                    ? `${isEsLang() ? cDef.shortEs : cDef.shortEn} ${state.bendTargetField === 'standing' ? (isEsLang() ? 'Pie' : 'Stand') : 'Bend'}`
                    : (finishedType === 'cor_cobb_ap' ? 'Cobb AP' : finishedType));

            const newItem = {
                id: Date.now() + Math.floor(Math.random() * 1000),
                type: finishedType,
                subLabel: subLbl,
                points: pts
            };

            measurements.push(newItem);
            if (typeof stageData !== 'undefined' && stageData[currentStage]) {
                stageData[currentStage].measurements = measurements;
            }

            if (finishedType === 'cor_cobb_bend') {
                const deg = computeCobbFrom4Pts(pts);
                if (deg !== null) {
                    if (!state.bendings[state.bendTargetCurve]) state.bendings[state.bendTargetCurve] = { standing: '', bending: '' };
                    state.bendings[state.bendTargetCurve][state.bendTargetField] = String(Math.round(deg));
                    persistBendings();
                }
            }

            state.selectedId = newItem.id;
            state.activeSubTool = null;
            state.tempPoints = [];
            state.hoverPt = null;
            if (typeof deactivateTool === 'function') deactivateTool();

            refreshAllCoronalUI();
            if (typeof draw === 'function') draw();

            if (typeof updateStatus === 'function') {
                const sum = window.getCoronalProSummary();
                let doneMsg = isEsLang() ? '✅ Medición coronal registrada.' : '✅ Coronal measurement saved.';
                if (finishedType === 'cor_plumb' && sum.plumb) doneMsg = `✅ ${sum.plumb.label}: ${sum.plumb.text}`;
                else if (finishedType === 'cor_avt_t' && sum.avtT) doneMsg = `✅ AVT Torácica: ${sum.avtT.text}`;
                else if (finishedType === 'cor_avt_l' && sum.avtL) doneMsg = `✅ AVT Lumbar: ${sum.avtL.text}`;
                else if (finishedType === 'cor_len_t1t12' && sum.lenT1T12) doneMsg = `✅ Longitud T1–T12: ${sum.lenT1T12.text}`;
                else if (finishedType === 'cor_len_t1l5' && sum.lenT1L5) doneMsg = `✅ Longitud T1–L5: ${sum.lenT1L5.text}`;
                else if (finishedType === 'cor_femoral' && sum.femoral) doneMsg = `✅ ${isEsLang() ? 'Cefálicas Femorales' : 'Femoral Heads'}: ${sum.femoral.text}`;
                else if (finishedType === 'cor_t1' && sum.t1Tilt) doneMsg = `✅ T1 Tilt: ${sum.t1Tilt.text}`;
                else if (finishedType === 'cor_shoulder' && sum.shoulder) doneMsg = `✅ ${isEsLang() ? 'Hombros' : 'Shoulders'}: ${sum.shoulder.text}`;
                else if (finishedType === 'cor_pelvic' && sum.pelvic) doneMsg = `✅ ${isEsLang() ? 'Oblicuidad Pélvica' : 'Pelvic Obliquity'}: ${sum.pelvic.text}`;
                else if (finishedType === 'cor_cobb_bend' || finishedType === 'cor_cobb_ap') {
                    const deg = computeCobbFrom4Pts(pts);
                    doneMsg = `✅ ${subLbl}: ${Math.round(deg || 0)}°`;
                }
                updateStatus(doneMsg);
            }
        }

        // ====================================================================
        // 4. PANEL FLOTANTE EN PANTALLA (PLANO CORONAL + AVT + LONGITUD + BENDING)
        // ====================================================================
        function buildBendingTableHtml() {
            const isEs = isEsLang();
            return CURVE_DEFS.map(def => {
                const rec = state.bendings[def.id] || { standing: '', bending: '' };
                const fl = computeCurveFlexibility(rec.standing, rec.bending);
                const flexBadge = fl.flexPct !== null
                    ? `<span class="font-extrabold text-[10.5px]" style="color:${fl.color}">${fl.flexPct}%</span> <span class="text-[9px] text-gray-400">${esc(isEs ? fl.catEs : fl.catEn)}</span>`
                    : `<span class="text-gray-600">-</span>`;
                return `
                    <div class="bg-gray-900/85 border border-gray-800 rounded-lg p-1.5 space-y-1">
                        <div class="flex items-center justify-between gap-1">
                            <span class="text-[10px] font-bold text-gray-200">${esc(isEs ? def.nameEs : def.nameEn)}</span>
                            <div>${flexBadge}</div>
                        </div>
                        <div class="grid grid-cols-12 gap-1 items-center">
                            <div class="col-span-4 flex items-center gap-0.5">
                                <input type="number" min="0" max="150" step="1" data-cor-bend="${def.id}:standing" value="${esc(rec.standing)}" placeholder="${isEs ? 'Pie °' : 'Stand°'}" class="w-full bg-gray-950 border border-gray-700 rounded px-1.5 py-0.5 text-[10.5px] text-white font-bold outline-none focus:border-sky-500">
                            </div>
                            <div class="col-span-4 flex items-center gap-0.5">
                                <input type="number" min="0" max="150" step="1" data-cor-bend="${def.id}:bending" value="${esc(rec.bending)}" placeholder="Bend °" class="w-full bg-gray-950 border border-gray-700 rounded px-1.5 py-0.5 text-[10.5px] text-pink-200 font-bold outline-none focus:border-pink-500">
                            </div>
                            <div class="col-span-4 flex items-center justify-end gap-0.5">
                                <button type="button" data-cor-pull="${def.id}:standing" title="${isEs ? 'Leer Cobb actual de pantalla → De pie' : 'Pull current Cobb → Standing'}" class="bg-gray-800 hover:bg-sky-700 text-sky-300 hover:text-white border border-gray-700 rounded px-1 py-0.5 text-[9.5px] font-bold">📥P</button>
                                <button type="button" data-cor-pull="${def.id}:bending" title="${isEs ? 'Leer Cobb actual de pantalla → Bending' : 'Pull current Cobb → Bending'}" class="bg-gray-800 hover:bg-pink-700 text-pink-300 hover:text-white border border-gray-700 rounded px-1 py-0.5 text-[9.5px] font-bold">📥B</button>
                                <button type="button" data-cor-meas-bend="${def.id}" title="${isEs ? 'Medir Cobb Bending (4 clics) para esta curva' : 'Measure Bending Cobb (4 taps) for this curve'}" class="bg-pink-800/80 hover:bg-pink-600 text-white rounded px-1.5 py-0.5 text-[9.5px] font-bold">📐</button>
                            </div>
                        </div>
                    </div>
                `;
            }).join('');
        }

        function bindBendingContainerEvents(containerEl) {
            if (!containerEl) return;
            containerEl.querySelectorAll('[data-cor-bend]').forEach(inp => {
                inp.addEventListener('input', function() {
                    const [cid, field] = this.getAttribute('data-cor-bend').split(':');
                    if (!state.bendings[cid]) state.bendings[cid] = { standing: '', bending: '' };
                    state.bendings[cid][field] = this.value;
                    persistBendings();
                    refreshAllCoronalUI(this);
                });
            });

            containerEl.querySelectorAll('[data-cor-pull]').forEach(btn => {
                btn.onclick = () => {
                    const [cid, field] = btn.getAttribute('data-cor-pull').split(':');
                    const deg = detectLatestCoronalCobbOnCanvas();
                    if (deg === null) {
                        if (typeof updateStatus === 'function') {
                            updateStatus(isEsLang()
                                ? '⚠️ No hay ningún Cobb Coronal trazado en la placa actual. Trázalo o usa 📐.'
                                : '⚠️ No Coronal Cobb traced on current X-Ray. Trace one or tap 📐.', true);
                        }
                        return;
                    }
                    if (!state.bendings[cid]) state.bendings[cid] = { standing: '', bending: '' };
                    state.bendings[cid][field] = String(deg);
                    persistBendings();
                    refreshAllCoronalUI();
                    if (typeof updateStatus === 'function') updateStatus(`📥 Cobb ${deg}° → ${cid.toUpperCase()} (${field})`);
                };
            });

            containerEl.querySelectorAll('[data-cor-meas-bend]').forEach(btn => {
                btn.onclick = () => {
                    const cid = btn.getAttribute('data-cor-meas-bend');
                    state.bendTargetCurve = cid;
                    const rec = state.bendings[cid] || {};
                    state.bendTargetField = (!rec.standing) ? 'standing' : 'bending';
                    startOrCancelCoronalTool('cor_cobb_bend');
                };
            });
        }

        function ensureFloatingCoronalPanel() {
            let panel = document.getElementById('sp-cor-float-panel');
            if (panel) return panel;

            const container = document.getElementById('canvas-container') || document.body;
            panel = document.createElement('div');
            panel.id = 'sp-cor-float-panel';
            panel.className = 'hidden absolute top-14 right-2 sm:right-3 bg-gray-950/95 border border-sky-500/85 rounded-xl shadow-2xl z-40 backdrop-blur-md select-none text-xs text-gray-200 overflow-hidden';
            panel.style.width = window.innerWidth < 640 ? '284px' : '332px';
            panel.style.maxWidth = '94vw';

            panel.innerHTML = `
                <div id="sp-cor-fl-hdr" class="flex items-center justify-between gap-2 bg-gray-900 px-3 py-2 border-b border-gray-800 cursor-move">
                    <div class="flex items-center gap-1.5 pointer-events-none">
                        <span>⚖️</span>
                        <span id="sp-cor-fl-title" class="font-bold text-sky-300 text-[11.5px]">Plano Coronal y Bending</span>
                    </div>
                    <div class="flex items-center gap-1">
                        <button type="button" id="sp-cor-fl-min" class="text-gray-300 hover:text-white bg-gray-800 rounded px-1.5 py-0.5 text-[11px] font-bold leading-none">−</button>
                        <button type="button" id="sp-cor-fl-close" class="text-gray-300 hover:text-white bg-gray-800 rounded px-1.5 py-0.5 text-[11px] font-bold leading-none">&times;</button>
                    </div>
                </div>
                <div id="sp-cor-fl-body" class="p-2.5 space-y-2 cursor-default max-h-[78vh] overflow-y-auto">
                    <div id="sp-cor-fl-step" class="hidden bg-amber-950/60 border border-amber-500/70 rounded-lg px-2 py-1 text-[10px] text-amber-200 font-bold"></div>

                    <!-- Cobb Coronal + Cefálicas Femorales -->
                    <div class="grid grid-cols-2 gap-1.5">
                        <button type="button" id="cor-fl-btn-cobb" class="bg-sky-700/90 hover:bg-sky-600 text-white border border-sky-400/70 rounded py-1.5 px-2 text-[10.5px] font-extrabold">📐 Ángulo de Cobb</button>
                        <button type="button" id="cor-fl-btn-fem" class="bg-cyan-800/85 hover:bg-cyan-700 text-cyan-100 border border-cyan-500/70 rounded py-1.5 px-2 text-[10.5px] font-extrabold">🦴 Cefálicas Fem.</button>
                    </div>

                    <!-- Plomada C7-S1 / T7-S1 + Hombros / T1 / Pelvis -->
                    <div class="bg-gray-900/80 border border-gray-800 rounded-lg p-2 space-y-1.5">
                        <div class="flex items-center justify-between gap-1">
                            <div class="flex items-center gap-1">
                                <button type="button" data-cor-ref="C7-S1" class="px-1.5 py-0.5 rounded text-[10px] font-bold">C7-S1</button>
                                <button type="button" data-cor-ref="T7-S1" class="px-1.5 py-0.5 rounded text-[10px] font-bold">T7-S1</button>
                            </div>
                            <button type="button" id="cor-fl-btn-plumb" class="flex-1 bg-sky-700 hover:bg-sky-600 text-white font-bold px-2 py-1 rounded text-[10.5px]">📏 Plomada</button>
                        </div>
                        <div class="grid grid-cols-3 gap-1">
                            <button type="button" id="cor-fl-btn-t1" class="bg-violet-900/70 hover:bg-violet-700 text-violet-100 border border-violet-600/60 rounded py-1 text-[10px] font-bold">T1 Tilt</button>
                            <button type="button" id="cor-fl-btn-sh" class="bg-amber-900/70 hover:bg-amber-700 text-amber-100 border border-amber-600/60 rounded py-1 text-[10px] font-bold">Hombros</button>
                            <button type="button" id="cor-fl-btn-pel" class="bg-emerald-900/70 hover:bg-emerald-700 text-emerald-100 border border-emerald-600/60 rounded py-1 text-[10px] font-bold">Pelvis</button>
                        </div>

                        <!-- AVT (Torácica / Lumbar) y Longitud Espinal (T1-T12 / T1-L5) -->
                        <div class="pt-1.5 border-t border-gray-800 space-y-1">
                            <span id="sp-cor-fl-avt-hdr" class="text-[9.5px] font-bold uppercase text-orange-300 block">AVT y Longitud Espinal (cm)</span>
                            <div class="grid grid-cols-2 gap-1">
                                <button type="button" id="cor-fl-btn-avt-t" class="bg-orange-900/70 hover:bg-orange-700 text-orange-100 border border-orange-500/60 rounded py-1 text-[10px] font-bold">↔️ AVT Tor.</button>
                                <button type="button" id="cor-fl-btn-avt-l" class="bg-rose-900/70 hover:bg-rose-700 text-rose-100 border border-rose-500/60 rounded py-1 text-[10px] font-bold">↔️ AVT Lumb.</button>
                            </div>
                            <div class="grid grid-cols-2 gap-1">
                                <button type="button" id="cor-fl-btn-t1t12" class="bg-teal-900/70 hover:bg-teal-700 text-teal-100 border border-teal-500/60 rounded py-1 text-[10px] font-bold">↕️ T1–T12</button>
                                <button type="button" id="cor-fl-btn-t1l5" class="bg-indigo-900/70 hover:bg-indigo-700 text-indigo-100 border border-indigo-500/60 rounded py-1 text-[10px] font-bold">↕️ T1–L5</button>
                            </div>
                        </div>

                        <div id="sp-cor-fl-metrics" class="text-[10.5px] space-y-0.5 pt-1 border-t border-gray-800"></div>
                    </div>

                    <!-- Flexibilidad en Bending -->
                    <div class="space-y-1.5">
                        <div class="flex items-center justify-between">
                            <span id="sp-cor-fl-bend-hdr" class="text-[10px] font-bold uppercase text-pink-300">Flexibilidad en Bending (%)</span>
                            <button type="button" id="cor-fl-clear-bend" class="text-[9.5px] text-gray-400 hover:text-rose-400 font-bold">↺ Reset</button>
                        </div>
                        <div id="sp-cor-fl-bend-list" class="space-y-1.5"></div>
                        <div class="text-[9px] text-gray-500">📥P = leer Cobb a Pie • 📥B = leer Cobb a Bending • 📐 = medir 4 clics</div>
                    </div>
                </div>
            `;

            container.appendChild(panel);

            ['mousedown', 'touchstart', 'pointerdown', 'wheel'].forEach(ev => {
                panel.addEventListener(ev, e => e.stopPropagation(), { passive: ev === 'wheel' || ev === 'touchstart' });
            });

            const hdr = document.getElementById('sp-cor-fl-hdr');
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

            document.getElementById('sp-cor-fl-close').onclick = () => { state.floatOpen = false; panel.classList.add('hidden'); };
            document.getElementById('sp-cor-fl-min').onclick = () => {
                state.floatCollapsed = !state.floatCollapsed;
                document.getElementById('sp-cor-fl-body').classList.toggle('hidden', state.floatCollapsed);
                document.getElementById('sp-cor-fl-min').innerText = state.floatCollapsed ? '+' : '−';
            };

            document.getElementById('cor-fl-btn-cobb').onclick = triggerCoronalCobbTool;
            document.getElementById('cor-fl-btn-fem').onclick  = triggerFemoralHeadsTool;

            panel.querySelectorAll('[data-cor-ref]').forEach(btn => {
                btn.onclick = () => { state.plumbRef = btn.getAttribute('data-cor-ref'); refreshAllCoronalUI(); };
            });
            document.getElementById('cor-fl-btn-plumb').onclick = () => startOrCancelCoronalTool('cor_plumb');
            document.getElementById('cor-fl-btn-t1').onclick    = () => startOrCancelCoronalTool('cor_t1');
            document.getElementById('cor-fl-btn-sh').onclick    = () => startOrCancelCoronalTool('cor_shoulder');
            document.getElementById('cor-fl-btn-pel').onclick   = () => startOrCancelCoronalTool('cor_pelvic');
            document.getElementById('cor-fl-btn-avt-t').onclick = () => startOrCancelCoronalTool('cor_avt_t');
            document.getElementById('cor-fl-btn-avt-l').onclick = () => startOrCancelCoronalTool('cor_avt_l');
            document.getElementById('cor-fl-btn-t1t12').onclick = () => startOrCancelCoronalTool('cor_len_t1t12');
            document.getElementById('cor-fl-btn-t1l5').onclick  = () => startOrCancelCoronalTool('cor_len_t1l5');
            document.getElementById('cor-fl-clear-bend').onclick = () => {
                state.bendings = { pt: { standing: '', bending: '' }, mt: { standing: '', bending: '' }, tll: { standing: '', bending: '' } };
                persistBendings();
                refreshAllCoronalUI();
            };

            return panel;
        }

        function openOrToggleCoronalPanel(forceOpen) {
            const panel = ensureFloatingCoronalPanel();
            state.floatOpen = forceOpen ? true : !state.floatOpen;
            if (state.floatOpen) {
                closeMobileSidebarSafe();
                state.floatCollapsed = false;
                document.getElementById('sp-cor-fl-body').classList.remove('hidden');
                document.getElementById('sp-cor-fl-min').innerText = '−';
                panel.classList.remove('hidden');
                refreshAllCoronalUI();
            } else {
                panel.classList.add('hidden');
            }
        }

        // ====================================================================
        // 5. TARJETA LATERAL UNIFICADA + SINCRONIZACIÓN UI
        // ====================================================================
        function refreshAllCoronalUI(activeInputEl) {
            const isEs = isEsLang();
            const sum = window.getCoronalProSummary();

            document.querySelectorAll('[data-cor-ref]').forEach(btn => {
                const active = btn.getAttribute('data-cor-ref') === state.plumbRef;
                btn.className = active
                    ? 'px-2 py-0.5 rounded text-[10px] font-extrabold bg-sky-600 text-white border border-sky-400'
                    : 'px-2 py-0.5 rounded text-[10px] font-semibold bg-gray-800 text-gray-300 border border-gray-700 hover:bg-gray-700';
            });

            const setToolBtn = (id, subTool, normalTxt, normalCls) => {
                const b = document.getElementById(id);
                if (!b) return;
                if (state.activeSubTool === subTool) {
                    b.innerText = isEs ? '❌ Cancelar' : '❌ Cancel';
                    b.className = normalCls.replace(/bg-[a-z]+-\d+(\/\d+)?/g, 'bg-rose-700') + ' ring-1 ring-rose-400';
                } else {
                    b.innerText = normalTxt;
                    b.className = normalCls;
                }
            };

            setToolBtn('cor-btn-cobb-ap', 'cor_cobb_ap', tr('cor_btn_cobb_ap', '📐 Ángulo de Cobb'), 'tool-btn border border-sky-500/80 bg-sky-900/50 hover:bg-sky-700/70 text-sky-100 rounded px-1.5 py-1.5 text-[11px] font-bold');
            setToolBtn('cor-btn-fem', 'cor_femoral', tr('cor_btn_fem', '🦴 Cefálicas Femorales'), 'tool-btn border border-cyan-500/80 bg-cyan-900/50 hover:bg-cyan-700/70 text-cyan-100 rounded px-1.5 py-1.5 text-[11px] font-bold');
            setToolBtn('cor-btn-plumb', 'cor_plumb', `📏 ${state.plumbRef}`, 'tool-btn w-full border border-sky-500/80 bg-sky-950/50 hover:bg-sky-800/60 text-sky-200 rounded px-2 py-1.5 text-xs font-bold');
            setToolBtn('cor-btn-t1', 'cor_t1', tr('cor_btn_t1', '📐 T1 Tilt'), 'tool-btn border border-violet-500/70 bg-violet-950/40 hover:bg-violet-800/60 text-violet-200 rounded px-1.5 py-1.5 text-[11px] font-bold');
            setToolBtn('cor-btn-sh', 'cor_shoulder', tr('cor_btn_sh', '⚖️ Shoulders'), 'tool-btn border border-amber-500/70 bg-amber-950/40 hover:bg-amber-800/60 text-amber-200 rounded px-1.5 py-1.5 text-[11px] font-bold');
            setToolBtn('cor-btn-pel', 'cor_pelvic', tr('cor_btn_pel', '🦴 Pelvic Obliq.'), 'tool-btn border border-emerald-500/70 bg-emerald-950/40 hover:bg-emerald-800/60 text-emerald-200 rounded px-1.5 py-1.5 text-[11px] font-bold');
            setToolBtn('cor-btn-avt-t', 'cor_avt_t', tr('cor_btn_avt_t', '↔️ AVT Torácica'), 'tool-btn border border-orange-500/75 bg-orange-950/45 hover:bg-orange-800/60 text-orange-200 rounded px-1.5 py-1.5 text-[11px] font-bold');
            setToolBtn('cor-btn-avt-l', 'cor_avt_l', tr('cor_btn_avt_l', '↔️ AVT Lumbar'), 'tool-btn border border-rose-500/75 bg-rose-950/45 hover:bg-rose-800/60 text-rose-200 rounded px-1.5 py-1.5 text-[11px] font-bold');
            setToolBtn('cor-btn-t1t12', 'cor_len_t1t12', tr('cor_btn_t1t12', '↕️ Long. T1–T12'), 'tool-btn border border-teal-500/75 bg-teal-950/45 hover:bg-teal-800/60 text-teal-200 rounded px-1.5 py-1.5 text-[11px] font-bold');
            setToolBtn('cor-btn-t1l5', 'cor_len_t1l5', tr('cor_btn_t1l5', '↕️ Long. T1–L5'), 'tool-btn border border-indigo-500/75 bg-indigo-950/45 hover:bg-indigo-800/60 text-indigo-200 rounded px-1.5 py-1.5 text-[11px] font-bold');

            setToolBtn('cor-fl-btn-cobb', 'cor_cobb_ap', tr('cor_btn_cobb_ap', '📐 Cobb AP'), 'bg-sky-700/90 hover:bg-sky-600 text-white border border-sky-400/70 rounded py-1.5 px-2 text-[10.5px] font-extrabold');
            setToolBtn('cor-fl-btn-fem', 'cor_femoral', tr('cor_btn_fem', '🦴 Cefálicas Fem.'), 'bg-cyan-800/85 hover:bg-cyan-700 text-cyan-100 border border-cyan-500/70 rounded py-1.5 px-2 text-[10.5px] font-extrabold');
            setToolBtn('cor-fl-btn-plumb', 'cor_plumb', `📏 ${state.plumbRef}`, 'flex-1 bg-sky-700 hover:bg-sky-600 text-white font-bold px-2 py-1 rounded text-[10.5px]');
            setToolBtn('cor-fl-btn-t1', 'cor_t1', 'T1 Tilt', 'bg-violet-900/70 hover:bg-violet-700 text-violet-100 border border-violet-600/60 rounded py-1 text-[10px] font-bold');
            setToolBtn('cor-fl-btn-sh', 'cor_shoulder', isEs ? 'Hombros' : 'Shoulders', 'bg-amber-900/70 hover:bg-amber-700 text-amber-100 border border-amber-600/60 rounded py-1 text-[10px] font-bold');
            setToolBtn('cor-fl-btn-pel', 'cor_pelvic', 'Pelvis', 'bg-emerald-900/70 hover:bg-emerald-700 text-emerald-100 border border-emerald-600/60 rounded py-1 text-[10px] font-bold');
            setToolBtn('cor-fl-btn-avt-t', 'cor_avt_t', isEs ? '↔️ AVT Tor.' : '↔️ Thor. AVT', 'bg-orange-900/70 hover:bg-orange-700 text-orange-100 border border-orange-500/60 rounded py-1 text-[10px] font-bold');
            setToolBtn('cor-fl-btn-avt-l', 'cor_avt_l', isEs ? '↔️ AVT Lumb.' : '↔️ Lumb. AVT', 'bg-rose-900/70 hover:bg-rose-700 text-rose-100 border border-rose-500/60 rounded py-1 text-[10px] font-bold');
            setToolBtn('cor-fl-btn-t1t12', 'cor_len_t1t12', '↕️ T1–T12', 'bg-teal-900/70 hover:bg-teal-700 text-teal-100 border border-teal-500/60 rounded py-1 text-[10px] font-bold');
            setToolBtn('cor-fl-btn-t1l5', 'cor_len_t1l5', '↕️ T1–L5', 'bg-indigo-900/70 hover:bg-indigo-700 text-indigo-100 border border-indigo-500/60 rounded py-1 text-[10px] font-bold');

            const metricRows = [];
            const cobbVal = detectLatestCoronalCobbOnCanvas();
            if (cobbVal !== null) metricRows.push(`<div class="flex justify-between"><span class="text-gray-400">Cobb AP:</span><strong class="text-sky-300">${cobbVal}°</strong></div>`);
            if (sum.avtT) metricRows.push(`<div class="flex justify-between"><span class="text-gray-400">AVT-T:</span><strong class="text-orange-300">${esc(sum.avtT.text)}</strong></div>`);
            if (sum.avtL) metricRows.push(`<div class="flex justify-between"><span class="text-gray-400">AVT-L:</span><strong class="text-rose-300">${esc(sum.avtL.text)}</strong></div>`);
            if (sum.lenT1T12) metricRows.push(`<div class="flex justify-between"><span class="text-gray-400">${isEs ? 'Long. T1–T12:' : 'T1–T12 Length:'}</span><strong class="text-teal-300">${esc(sum.lenT1T12.text)}</strong></div>`);
            if (sum.lenT1L5) metricRows.push(`<div class="flex justify-between"><span class="text-gray-400">${isEs ? 'Long. T1–L5:' : 'T1–L5 Length:'}</span><strong class="text-indigo-300">${esc(sum.lenT1L5.text)}</strong></div>`);
            if (sum.femoral) metricRows.push(`<div class="flex justify-between"><span class="text-gray-400">${isEs ? 'Cefálicas Fem.:' : 'Femoral Heads:'}</span><strong class="text-cyan-300">${esc(sum.femoral.text)}</strong></div>`);
            if (sum.plumb) metricRows.push(`<div class="flex justify-between"><span class="text-gray-400">${esc(sum.plumb.label)}:</span><strong style="color:${sum.plumb.statusColor}">${esc(sum.plumb.text)}</strong></div>`);
            if (sum.t1Tilt) metricRows.push(`<div class="flex justify-between"><span class="text-gray-400">T1 Tilt:</span><strong class="text-violet-300">${esc(sum.t1Tilt.text)}</strong></div>`);
            if (sum.shoulder) metricRows.push(`<div class="flex justify-between"><span class="text-gray-400">${isEs ? 'Hombros (CA):' : 'Shoulders (CA):'}</span><strong class="text-amber-300">${esc(sum.shoulder.text)}</strong></div>`);
            if (sum.pelvic && (!sum.femoral || sum.pelvic !== sum.femoral)) metricRows.push(`<div class="flex justify-between"><span class="text-gray-400">${isEs ? 'Oblic. Pélvica:' : 'Pelvic Obliq.:'}</span><strong class="text-emerald-300">${esc(sum.pelvic.text)}</strong></div>`);

            const emptyMetricHtml = `<div class="text-[10px] text-gray-500 italic">${isEs ? 'Mide Cobb, AVT, T1–T12, T1–L5, Plomada, Hombros o Pelvis en la Rx AP.' : 'Measure Cobb, AVT, T1–T12, T1–L5, Plumb, Shoulders, or Pelvis on AP X-Ray.'}</div>`;
            const metricsHtml = metricRows.length ? metricRows.join('') : emptyMetricHtml;

            ['sp-cor-side-metrics', 'sp-cor-fl-metrics'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.innerHTML = metricsHtml;
            });

            const stepBox = document.getElementById('sp-cor-fl-step');
            if (stepBox) {
                if (state.activeSubTool) {
                    stepBox.textContent = getStepPrompt(state.activeSubTool, state.tempPoints.length);
                    stepBox.classList.remove('hidden');
                } else {
                    stepBox.classList.add('hidden');
                }
            }

            const flTitle = document.getElementById('sp-cor-fl-title');
            if (flTitle) flTitle.textContent = isEs ? 'Plano Coronal y Bending' : 'Coronal Plane & Bending';
            const flAvtHdr = document.getElementById('sp-cor-fl-avt-hdr');
            if (flAvtHdr) flAvtHdr.textContent = tr('cor_avt_len_hdr', isEs ? 'AVT y Longitud Espinal (cm)' : 'AVT & Spinal Length (cm)');
            const flBendHdr = document.getElementById('sp-cor-fl-bend-hdr');
            if (flBendHdr) flBendHdr.textContent = tr('cor_bend_hdr', isEs ? 'Flexibilidad en Bending (%)' : 'Bending Flexibility (%)');

            ['sp-cor-side-bend-list', 'sp-cor-fl-bend-list'].forEach(id => {
                const el = document.getElementById(id);
                if (!el) return;
                if (activeInputEl && el.contains(activeInputEl)) {
                    CURVE_DEFS.forEach((def, idx) => {
                        const row = el.children[idx];
                        if (!row) return;
                        const rec = state.bendings[def.id] || {};
                        const fl = computeCurveFlexibility(rec.standing, rec.bending);
                        const badgeWrap = row.querySelector('div > div');
                        if (badgeWrap) {
                            badgeWrap.innerHTML = fl.flexPct !== null
                                ? `<span class="font-extrabold text-[10.5px]" style="color:${fl.color}">${fl.flexPct}%</span> <span class="text-[9px] text-gray-400">${esc(isEs ? fl.catEs : fl.catEn)}</span>`
                                : `<span class="text-gray-600">-</span>`;
                        }
                    });
                    return;
                }
                el.innerHTML = buildBendingTableHtml();
                bindBendingContainerEvents(el);
            });
        }

        function injectCoronalCard() {
            const old = document.getElementById('sp-cor-card');
            if (old) old.remove();

            const anchor = document.getElementById('sp-rot-card') ||
                           (document.querySelector('[data-i18n="mod_7"]') && document.querySelector('[data-i18n="mod_7"]').parentElement);
            if (!anchor || !anchor.parentNode) return;

            const card = document.createElement('div');
            card.id = 'sp-cor-card';
            card.className = 'border border-sky-700/80 rounded-lg overflow-hidden';
            card.innerHTML = `
                <div class="bg-sky-900/35 px-3 py-2 text-sm font-semibold text-sky-300" data-i18n="mod_7e_cor">7E. Coronal Plane, Balance & Bending</div>
                <div class="p-3 bg-gray-900/50 space-y-2.5">
                    <span class="text-[10px] text-gray-400 uppercase tracking-wider block" data-i18n="cor_sub">Cobb, AVT, T1-T12 / T1-L5 Length, Balance & Bending</span>

                    <button type="button" id="cor-btn-panel" class="w-full border border-sky-500 bg-sky-600/25 hover:bg-sky-600 text-sky-200 hover:text-white rounded px-2 py-2 text-xs font-bold transition-colors shadow" data-i18n="cor_btn_panel">📐 Live Coronal & Bending Panel</button>

                    <div class="grid grid-cols-2 gap-1.5">
                        <button type="button" id="cor-btn-cobb-ap" data-i18n="cor_btn_cobb_ap">📐 Coronal Cobb</button>
                        <button type="button" id="cor-btn-fem" data-i18n="cor_btn_fem">🦴 Femoral Heads</button>
                    </div>

                    <div class="bg-gray-950/80 border border-gray-800 rounded-lg p-2 space-y-1.5">
                        <div class="flex items-center justify-between gap-1">
                            <span class="text-[10px] text-gray-400 font-bold uppercase" data-i18n="cor_plumb_lbl">Coronal Plumb Line:</span>
                            <div class="flex items-center gap-1">
                                <button type="button" data-cor-ref="C7-S1">C7-S1</button>
                                <button type="button" data-cor-ref="T7-S1">T7-S1</button>
                            </div>
                        </div>
                        <button type="button" id="cor-btn-plumb">📏 C7-S1</button>
                        <div class="grid grid-cols-3 gap-1">
                            <button type="button" id="cor-btn-t1" data-i18n="cor_btn_t1">📐 T1 Tilt</button>
                            <button type="button" id="cor-btn-sh" data-i18n="cor_btn_sh">⚖️ Shoulders</button>
                            <button type="button" id="cor-btn-pel" data-i18n="cor_btn_pel">🦴 Pelvic</button>
                        </div>

                        <div class="pt-1.5 border-t border-gray-800 space-y-1.5">
                            <span class="text-[10px] font-bold uppercase text-orange-300 block" data-i18n="cor_avt_len_hdr">AVT & Spinal Length (cm)</span>
                            <div class="grid grid-cols-2 gap-1">
                                <button type="button" id="cor-btn-avt-t" data-i18n="cor_btn_avt_t">↔️ AVT Thoracic</button>
                                <button type="button" id="cor-btn-avt-l" data-i18n="cor_btn_avt_l">↔️ AVT Lumbar</button>
                            </div>
                            <div class="grid grid-cols-2 gap-1">
                                <button type="button" id="cor-btn-t1t12" data-i18n="cor_btn_t1t12">↕️ Length T1–T12</button>
                                <button type="button" id="cor-btn-t1l5" data-i18n="cor_btn_t1l5">↕️ Length T1–L5</button>
                            </div>
                        </div>

                        <div id="sp-cor-side-metrics" class="pt-1 border-t border-gray-800 space-y-0.5 text-[10.5px]"></div>
                    </div>

                    <div class="bg-gray-950/80 border border-pink-800/50 rounded-lg p-2 space-y-1.5">
                        <div class="flex items-center justify-between">
                            <span class="text-[10px] font-bold uppercase text-pink-300" data-i18n="cor_bend_hdr">Bending Flexibility (%)</span>
                            <button type="button" id="cor-btn-clear" data-i18n="cor_clear" class="bg-red-900/60 hover:bg-red-700 text-red-200 border border-red-800 rounded px-2 py-0.5 text-[9.5px] font-bold">Clear</button>
                        </div>
                        <div id="sp-cor-side-bend-list" class="space-y-1.5"></div>
                    </div>
                </div>
            `;

            anchor.parentNode.insertBefore(card, anchor.nextSibling);

            document.getElementById('cor-btn-cobb-ap').onclick = triggerCoronalCobbTool;
            document.getElementById('cor-btn-fem').onclick     = triggerFemoralHeadsTool;
            card.querySelectorAll('[data-cor-ref]').forEach(btn => {
                btn.onclick = () => { state.plumbRef = btn.getAttribute('data-cor-ref'); refreshAllCoronalUI(); };
            });
            document.getElementById('cor-btn-panel').onclick = () => openOrToggleCoronalPanel(false);
            document.getElementById('cor-btn-plumb').onclick = () => startOrCancelCoronalTool('cor_plumb');
            document.getElementById('cor-btn-t1').onclick    = () => startOrCancelCoronalTool('cor_t1');
            document.getElementById('cor-btn-sh').onclick    = () => startOrCancelCoronalTool('cor_shoulder');
            document.getElementById('cor-btn-pel').onclick   = () => startOrCancelCoronalTool('cor_pelvic');
            document.getElementById('cor-btn-avt-t').onclick = () => startOrCancelCoronalTool('cor_avt_t');
            document.getElementById('cor-btn-avt-l').onclick = () => startOrCancelCoronalTool('cor_avt_l');
            document.getElementById('cor-btn-t1t12').onclick = () => startOrCancelCoronalTool('cor_len_t1t12');
            document.getElementById('cor-btn-t1l5').onclick  = () => startOrCancelCoronalTool('cor_len_t1l5');
            document.getElementById('cor-btn-clear').onclick = () => {
                measurements = measurements.filter(m => !m || !TOOL_META[m.type]);
                if (typeof stageData !== 'undefined' && stageData[currentStage]) stageData[currentStage].measurements = measurements;
                state.selectedId = null;
                refreshAllCoronalUI();
                if (typeof draw === 'function') draw();
            };

            absorbAndHideLegacyCoronalCard();
            refreshAllCoronalUI();
        }

        // ====================================================================
        // 6. ENGANCHES CON DRAW, EXPORT, HIT-TEST Y EVENTOS MOUSE / TÁCTIL
        // ====================================================================
        if (typeof draw === 'function') {
            const prevDraw = draw;
            draw = function() {
                prevDraw.apply(this, arguments);
                if (typeof bgImage !== 'undefined' && bgImage) {
                    const sc = baseScale * zoomScale;
                    ctx.save(); ctx.translate(panX, panY); ctx.scale(sc, sc);
                    drawAllCoronalItems(ctx, measurements, window.cmPerPx, sc);
                    ctx.restore();
                }
                if (state.floatOpen || document.getElementById('sp-cor-card')) {
                    const ae = document.activeElement;
                    const isEditingBend = !!(ae && ae.hasAttribute && ae.hasAttribute('data-cor-bend'));
                    if (!isEditingBend) refreshAllCoronalUI();
                }
            };
        }

        if (typeof renderStageOnContext === 'function') {
            const prevRender = renderStageOnContext;
            renderStageOnContext = function(cCtx, sData, panXVal, panYVal, sc) {
                const res = prevRender.apply(this, arguments);
                if (sData && sData.bgImage && sData.measurements) {
                    cCtx.save(); cCtx.translate(panXVal, panYVal); cCtx.scale(sc, sc);
                    drawAllCoronalItems(cCtx, sData.measurements, sData.cmPerPx, sc);
                    cCtx.restore();
                }
                return res;
            };
        }

        if (typeof checkHit === 'function') {
            const prevHit = checkHit;
            checkHit = function(x, y) {
                const sc = baseScale * zoomScale;
                const r = (isTouchLike() ? 22 : 14) / sc;
                const items = getCorMeasurements();
                for (let i = items.length - 1; i >= 0; i--) {
                    const m = items[i];
                    if (m.textPos) {
                        if (x >= m.textPos.x - 6 / sc && x <= m.textPos.x + 155 / sc && y >= m.textPos.y - 12 / sc && y <= m.textPos.y + 12 / sc) {
                            state.selectedId = m.id;
                            return { type: 'text', item: m };
                        }
                    }
                    for (let j = 0; j < m.points.length; j++) {
                        if (Math.hypot(x - m.points[j].x, y - m.points[j].y) < r) {
                            state.selectedId = m.id;
                            return { type: 'point', item: m, index: j };
                        }
                    }
                }
                return prevHit.apply(this, arguments);
            };
        }

        if (typeof canvas !== 'undefined' && canvas) {
            let corClickStart = null;

            canvas.addEventListener('mousedown', function(e) {
                if (e.button !== 0 || !bgImage) return;
                if (state.activeSubTool && activeTool === 'coronal_pro') {
                    const pos = getLogicalPos(e);
                    corClickStart = { x: e.clientX, y: e.clientY, logX: pos.x, logY: pos.y };
                }
            }, true);

            canvas.addEventListener('mousemove', function(e) {
                if (!bgImage || !state.activeSubTool || activeTool !== 'coronal_pro') return;
                state.hoverPt = getLogicalPos(e);
                draw();
            }, true);

            canvas.addEventListener('mouseup', function(e) {
                if (!corClickStart) return;
                const start = corClickStart;
                corClickStart = null;
                if (state.activeSubTool && activeTool === 'coronal_pro' && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 12) {
                    handleCoronalClickPoint(start.logX, start.logY);
                }
            }, true);

            canvas.addEventListener('touchstart', function(e) {
                if (!bgImage || e.touches.length !== 1) return;
                if (state.activeSubTool && activeTool === 'coronal_pro') {
                    const t0 = e.touches[0];
                    const pos = getLogicalPos(t0);
                    corClickStart = { x: t0.clientX, y: t0.clientY, logX: pos.x, logY: pos.y };
                }
            }, { passive: true });

            canvas.addEventListener('touchend', function(e) {
                if (!corClickStart) return;
                const start = corClickStart;
                corClickStart = null;
                const t0 = (e.changedTouches && e.changedTouches[0]) ? e.changedTouches[0] : null;
                if (t0 && state.activeSubTool && activeTool === 'coronal_pro' && Math.hypot(t0.clientX - start.x, t0.clientY - start.y) < 16) {
                    handleCoronalClickPoint(start.logX, start.logY);
                }
            }, { passive: true });
        }

        if (typeof deactivateTool === 'function') {
            const prevDeact = deactivateTool;
            deactivateTool = function() {
                state.activeSubTool = null;
                state.tempPoints = [];
                state.hoverPt = null;
                const r = prevDeact.apply(this, arguments);
                refreshAllCoronalUI();
                return r;
            };
        }

        if (typeof switchStage === 'function') {
            const prevSw = switchStage;
            switchStage = function() {
                state.activeSubTool = null;
                state.tempPoints = [];
                const r = prevSw.apply(this, arguments);
                refreshAllCoronalUI();
                return r;
            };
        }

        if (typeof setLanguage === 'function') {
            const prevLang = setLanguage;
            setLanguage = function(lang) {
                const r = prevLang.apply(this, arguments);
                absorbAndHideLegacyCoronalCard();
                refreshAllCoronalUI();
                return r;
            };
        }

        injectCoronalCard();
        document.addEventListener('sp-lang-sync', () => {
            absorbAndHideLegacyCoronalCard();
            refreshAllCoronalUI();
        });
        window.addEventListener('load', () => {
            absorbAndHideLegacyCoronalCard();
            setTimeout(absorbAndHideLegacyCoronalCard, 400);
            setTimeout(absorbAndHideLegacyCoronalCard, 1100);
        });
        if (typeof setLanguage === 'function' && typeof currentLang === 'string') {
            setLanguage(currentLang);
        }
    } catch (err) {
        console.warn('Módulo coronal_pro V4:', err);
    }
})();
