// ============================================================================
// MÓDULO INDEPENDIENTE V4 (rotacion_axial.js): ROTACIÓN AXIAL VERTEBRAL (2D)
// - SIN CONFUSIÓN DE LADOS: Clics 1 y 2 en los 2 bordes del cuerpo en CUALQUIER orden
//   (Izq→Der o Der→Izq) + Clic 3 en el pedículo más medial/visible.
// - NUEVO V4: Controles completos de medición DENTRO del panel flotante en pantalla
//   (PC, tablet y celular) sincronizados en ambos sentidos con el panel lateral 7D:
//   * Selector rápido de vértebra + botones ▲ / ▼ (paso manual nivel a nivel)
//   * Botón directo "🌀 Medir / ❌ Cancelar" + guía de pasos 1/3, 2/3, 3/3 en el recuadro
//   * Acciones rápidas por nivel medido (⇄ Grado IV y 🗑️ borrar) sin volver al menú
//   * Cierre automático del menú lateral en móvil/tablet + plegado inteligente de la
//     gráfica en pantallas angostas (<640px) durante los 3 toques, reabriendo al terminar
// - Columna vertebral rotacional estética + gráfica estilo EOS (-40° a +40°) en vivo
//   y exportación HD (.png) / PDF Pre-Op vs Post-Op.
// ============================================================================

(function() {
    try {
        const ALL_LEVELS = [
            'T1','T2','T3','T4','T5','T6','T7','T8','T9','T10','T11','T12',
            'L1','L2','L3','L4','L5'
        ];

        const GRADE_COLORS = {
            0: { hex: '#34d399', bar: '#38bdf8', bg: 'rgba(16,185,129,0.18)', text: '#6ee7b7' },
            1: { hex: '#38bdf8', bar: '#38bdf8', bg: 'rgba(56,189,248,0.18)', text: '#7dd3fc' },
            2: { hex: '#fbbf24', bar: '#38bdf8', bg: 'rgba(245,158,11,0.20)', text: '#fde68a' },
            3: { hex: '#fb923c', bar: '#fb923c', bg: 'rgba(249,115,22,0.22)', text: '#fdba74' },
            4: { hex: '#fb7185', bar: '#fb7185', bg: 'rgba(244,63,94,0.22)',  text: '#fda4af' }
        };

        const state = {
            selectedLevel: 'T12',
            fromLevel: 'T1',
            toLevel: 'L5',
            onlyMeasuredInChart: false,
            showSpineColumn: true,
            invertSign: false,
            showGuides: true,
            showLabels: true,
            livePanelOpen: false,
            livePanelCollapsed: false,
            livePanelMode: 'auto', // 'auto' | 'compare'
            placing: false,
            tempPoints: [],
            hoverPt: null,
            selectedId: null
        };

        let lastTapTs = 0;

        if (typeof I18N !== 'undefined') {
            Object.assign(I18N.en, {
                mod_7d_rot: "7D. Axial Rotation (Nash-Moe / Raimondi)",
                rot_sub: "Any Edge Order (L↔R) + Most Medial Pedicle",
                rot_lvl_pick: "Vertebra to measure:",
                rot_btn_start: "🌀 Measure Vertebra (3 Clicks)",
                rot_btn_cancel: "❌ Cancel Placement",
                rot_btn_chart: "📊 Spine & Rotation Panel (On Screen)",
                rot_btn_export: "📸 Export / Print AP Comparison",
                rot_lim_lbl: "Chart Limits:",
                rot_guides: "Nash-Moe guides",
                rot_labels: "Labels",
                rot_invert: "⇄ Flip Global L/R",
                rot_clear: "Clear All",
                rot_none: "Mark both body borders (any order), then tap the pedicle moving toward the center."
            });
            Object.assign(I18N.es, {
                mod_7d_rot: "7D. Rotación Axial (Nash-Moe / Raimondi)",
                rot_sub: "Bordes en Cualquier Orden + Pedículo más Medial",
                rot_lvl_pick: "Vértebra a medir:",
                rot_btn_start: "🌀 Medir Vértebra (3 Clics)",
                rot_btn_cancel: "❌ Cancelar Trazado",
                rot_btn_chart: "📊 Panel Columna y Gráfica (En Pantalla)",
                rot_btn_export: "📸 Exportar / Imprimir Comparativa AP",
                rot_lim_lbl: "Límites de Gráfica:",
                rot_guides: "Guías Nash-Moe",
                rot_labels: "Etiquetas",
                rot_invert: "⇄ Invertir Global",
                rot_clear: "Limpiar",
                rot_none: "Marca ambos bordes del cuerpo (en cualquier orden) y toca el pedículo que se acerca al centro."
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

        function isMobile() {
            return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
                   (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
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

        // ====================================================================
        // 1. MATEMÁTICA INTELIGENTE SIN DEPENDENCIA DEL ORDEN DE BORDES (L↔R)
        // ====================================================================
        function computeAxialRotation(pts, originSideOpt, invertGlobal) {
            if (!pts || pts.length < 3) return null;

            const pLeft  = (pts[0].x <= pts[1].x) ? pts[0] : pts[1];
            const pRight = (pts[0].x <= pts[1].x) ? pts[1] : pts[0];
            const pPed   = pts[2];

            const vx = pRight.x - pLeft.x;
            const vy = pRight.y - pLeft.y;
            const W = Math.hypot(vx, vy);
            if (W < 2) return null;

            const ux = vx / W;
            const uy = vy / W;
            const tiltRad = Math.atan2(vy, vx);

            const dFromLeft = (pPed.x - pLeft.x) * ux + (pPed.y - pLeft.y) * uy;
            const rLeft = Math.max(0.02, Math.min(0.98, dFromLeft / W));

            let resolvedOrigin = originSideOpt;
            if (resolvedOrigin !== 'left' && resolvedOrigin !== 'right') {
                resolvedOrigin = (rLeft <= 0.5) ? 'left' : 'right';
            }

            const pOrigin = (resolvedOrigin === 'left') ? pLeft : pRight;
            const pOpp    = (resolvedOrigin === 'left') ? pRight : pLeft;
            const rEff    = (resolvedOrigin === 'left') ? rLeft : (1 - rLeft);

            const rNeutral = 0.17;
            const shift = Math.max(0, rEff - rNeutral);
            const normS = Math.min(0.96, shift / 0.61);
            const degAbs = Math.min(55, Math.max(0, (Math.asin(normS) * 180) / Math.PI));
            const degRounded = Math.round(degAbs);

            let gradeNum = 0;
            let gradeRoman = '0';
            if (rEff <= 0.205) { gradeNum = 0; gradeRoman = '0'; }
            else if (rEff <= 0.30) { gradeNum = 1; gradeRoman = 'I'; }
            else if (rEff <= 0.44) { gradeNum = 2; gradeRoman = 'II'; }
            else if (rEff <= 0.54) { gradeNum = 3; gradeRoman = 'III'; }
            else { gradeNum = 4; gradeRoman = 'IV'; }

            let sign = (resolvedOrigin === 'left') ? 1 : -1;
            if (invertGlobal) sign = -sign;
            const signedDeg = degRounded === 0 ? 0 : (degRounded * sign);

            return {
                pLeft, pRight, pOrigin, pOpp,
                widthPx: W,
                ux, uy,
                nx: -uy, ny: ux,
                tiltRad,
                rLeft,
                ratio: rEff,
                originSide: resolvedOrigin,
                degAbs: degRounded,
                signedDeg,
                sign,
                gradeNum,
                gradeRoman,
                midX: (pLeft.x + pRight.x) / 2,
                midY: (pLeft.y + pRight.y) / 2
            };
        }

        function getRotMeasurements(measList) {
            const list = measList || (typeof measurements !== 'undefined' ? measurements : []);
            if (!Array.isArray(list)) return [];
            return list
                .filter(m => m && m.type === 'axial_rot' && Array.isArray(m.points) && m.points.length === 3)
                .sort((a, b) => ALL_LEVELS.indexOf(a.level) - ALL_LEVELS.indexOf(b.level));
        }

        function getStageMeasurements(stageKey) {
            const cur = (typeof currentStage !== 'undefined') ? currentStage : 'pre';
            if (stageKey === cur) return Array.isArray(measurements) ? measurements : [];
            if (typeof stageData !== 'undefined' && stageData && stageData[stageKey] && Array.isArray(stageData[stageKey].measurements)) {
                return stageData[stageKey].measurements;
            }
            return [];
        }

        function hasStageImage(stageKey) {
            const cur = (typeof currentStage !== 'undefined') ? currentStage : 'pre';
            if (stageKey === cur) return (typeof bgImage !== 'undefined' && !!bgImage);
            return !!(typeof stageData !== 'undefined' && stageData && stageData[stageKey] && stageData[stageKey].bgImage);
        }

        function getStageRotMap(stageKey) {
            const rots = getRotMeasurements(getStageMeasurements(stageKey));
            const map = {};
            rots.forEach(m => {
                const calc = computeAxialRotation(m.points, m.originSide || 'auto', state.invertSign);
                if (calc) map[m.level] = { item: m, ...calc };
            });
            return map;
        }

        function getSelectedRangeLevels(preMap, postMap) {
            let iFrom = ALL_LEVELS.indexOf(state.fromLevel);
            let iTo   = ALL_LEVELS.indexOf(state.toLevel);
            if (iFrom < 0) iFrom = 0;
            if (iTo < 0) iTo = ALL_LEVELS.length - 1;
            if (iFrom > iTo) { const tmp = iFrom; iFrom = iTo; iTo = tmp; }

            let slice = ALL_LEVELS.slice(iFrom, iTo + 1);
            if (state.onlyMeasuredInChart) {
                const filtered = slice.filter(lvl => (preMap && preMap[lvl]) || (postMap && postMap[lvl]));
                if (filtered.length > 0) slice = filtered;
            }
            return slice;
        }

        function setSelectedLevel(newLvl) {
            if (ALL_LEVELS.indexOf(newLvl) === -1) return;
            state.selectedLevel = newLvl;
            // Si estaba en modo trazado y cambió de vértebra antes de terminar, reiniciar puntos temporales para esa nueva vértebra
            if (state.placing) {
                state.tempPoints = [];
                state.hoverPt = null;
                if (typeof updateStatus === 'function') {
                    updateStatus(isEsLang()
                        ? `🌀 ${state.selectedLevel} — Paso 1/3: Toca un BORDE LATERAL del cuerpo vertebral.`
                        : `🌀 ${state.selectedLevel} — Step 1/3: Tap either LATERAL BORDER of the vertebral body.`);
                }
            }
            const existing = getRotMeasurements().find(m => m.level === newLvl);
            state.selectedId = existing ? existing.id : null;
            refreshRotationCardUI();
            if (state.livePanelOpen) updateLiveChartPanel();
            if (typeof draw === 'function') draw();
        }

        function stepSelectedLevel(delta) {
            const curIdx = ALL_LEVELS.indexOf(state.selectedLevel);
            const baseIdx = curIdx >= 0 ? curIdx : 11;
            const nextIdx = Math.max(0, Math.min(ALL_LEVELS.length - 1, baseIdx + delta));
            setSelectedLevel(ALL_LEVELS[nextIdx]);
        }

        function flipVertebraOriginById(id) {
            const rots = getRotMeasurements();
            const item = rots.find(x => x.id === id);
            if (!item) return;
            const curCalc = computeAxialRotation(item.points, item.originSide || 'auto', state.invertSign);
            item.originSide = (curCalc && curCalc.originSide === 'left') ? 'right' : 'left';
            state.selectedId = item.id;
            state.selectedLevel = item.level;
            refreshRotationCardUI();
            if (typeof draw === 'function') draw();
            if (state.livePanelOpen) updateLiveChartPanel();
        }

        function deleteVertebraById(id) {
            measurements = measurements.filter(x => x.id !== id);
            if (typeof stageData !== 'undefined' && stageData[currentStage]) stageData[currentStage].measurements = measurements;
            if (state.selectedId === id) state.selectedId = null;
            refreshRotationCardUI();
            if (typeof draw === 'function') draw();
            if (state.livePanelOpen) updateLiveChartPanel();
        }

        window.getAxialRotationSummary = function(stageKey) {
            const key = stageKey || (typeof currentStage !== 'undefined' ? currentStage : 'pre');
            return getStageRotMap(key);
        };

        // ====================================================================
        // 2. RENDERIZADO EN LIENZO AP (SEÑALIZACIÓN INDIVIDUAL DE VÉRTEBRAS)
        // ====================================================================
        function drawSingleAxialRotation(targetCtx, m, sc, isSelected, isLiveCanvas) {
            const calc = computeAxialRotation(m.points, m.originSide || 'auto', state.invertSign);
            if (!calc) return;
            const pOrig = calc.pOrigin;
            const pOpp  = calc.pOpp;
            const pPed  = m.points[2];
            const pal = GRADE_COLORS[calc.gradeNum] || GRADE_COLORS[1];

            targetCtx.save();

            if (isLiveCanvas && isSelected) {
                targetCtx.save();
                targetCtx.strokeStyle = 'rgba(250, 204, 21, 0.75)';
                targetCtx.lineWidth = 4.5 / sc;
                targetCtx.beginPath();
                targetCtx.moveTo(calc.pLeft.x, calc.pLeft.y);
                targetCtx.lineTo(calc.pRight.x, calc.pRight.y);
                targetCtx.stroke();
                targetCtx.restore();
            }

            if (state.showGuides) {
                const tickH = Math.min(calc.widthPx * 0.36, 20 / sc);
                const fracs = [0, 1 / 6, 2 / 6, 0.5, 1];
                fracs.forEach((f, idx) => {
                    const gx = pOrig.x + (pOpp.x - pOrig.x) * f;
                    const gy = pOrig.y + (pOpp.y - pOrig.y) * f;
                    const isEdgeOrMid = (idx === 0 || idx === 3 || idx === 4);
                    targetCtx.beginPath();
                    targetCtx.moveTo(gx - calc.nx * tickH, gy - calc.ny * tickH);
                    targetCtx.lineTo(gx + calc.nx * tickH, gy + calc.ny * tickH);
                    targetCtx.strokeStyle = idx === 3
                        ? 'rgba(248, 113, 113, 0.80)'
                        : (isEdgeOrMid ? 'rgba(226, 232, 240, 0.72)' : 'rgba(148, 163, 184, 0.42)');
                    targetCtx.lineWidth = (isEdgeOrMid ? 1.3 : 0.9) / sc;
                    if (idx === 1 || idx === 2) targetCtx.setLineDash([2.5 / sc, 2.5 / sc]);
                    else targetCtx.setLineDash([]);
                    targetCtx.stroke();
                });
                targetCtx.setLineDash([]);
            }

            targetCtx.beginPath();
            targetCtx.moveTo(calc.pLeft.x, calc.pLeft.y);
            targetCtx.lineTo(calc.pRight.x, calc.pRight.y);
            targetCtx.strokeStyle = pal.hex;
            targetCtx.lineWidth = 1.8 / sc;
            targetCtx.stroke();

            const dirSign = (calc.originSide === 'left') ? 1 : -1;
            const projX = pOrig.x + calc.ux * dirSign * (calc.ratio * calc.widthPx);
            const projY = pOrig.y + calc.uy * dirSign * (calc.ratio * calc.widthPx);
            targetCtx.beginPath();
            targetCtx.moveTo(pOrig.x, pOrig.y);
            targetCtx.lineTo(projX, projY);
            targetCtx.strokeStyle = '#ffffff';
            targetCtx.lineWidth = 2.2 / sc;
            targetCtx.stroke();

            targetCtx.beginPath();
            targetCtx.arc(pPed.x, pPed.y, (isTouchLike() ? 5.2 : 4.6) / sc, 0, 2 * Math.PI);
            targetCtx.fillStyle = pal.hex;
            targetCtx.fill();
            targetCtx.lineWidth = 1.4 / sc;
            targetCtx.strokeStyle = '#0f172a';
            targetCtx.stroke();

            if (isLiveCanvas) {
                [calc.pOrigin, calc.pOpp].forEach((pt, idx) => {
                    targetCtx.beginPath();
                    targetCtx.arc(pt.x, pt.y, (isTouchLike() ? 4.2 : 3.4) / sc, 0, 2 * Math.PI);
                    targetCtx.fillStyle = idx === 0 ? '#facc15' : '#cbd5e1';
                    targetCtx.fill();
                    targetCtx.lineWidth = 1.1 / sc;
                    targetCtx.strokeStyle = '#0f172a';
                    targetCtx.stroke();
                });
            }

            if (state.showLabels) {
                if (!m.textPos) {
                    const outSide = (calc.originSide === 'left') ? -1 : 1;
                    m.textPos = {
                        x: pOrig.x + outSide * (outSide < 0 ? 128 / sc : 16 / sc),
                        y: pOrig.y
                    };
                }
                const signTxt = calc.signedDeg > 0 ? `+${calc.signedDeg}°` : `${calc.signedDeg}°`;
                const arrow = calc.signedDeg > 0 ? '↻' : (calc.signedDeg < 0 ? '↺' : '•');
                const labelTxt = `${m.level}: ${signTxt} (G-${calc.gradeRoman}) ${arrow}`;

                targetCtx.font = `bold ${10.5 / sc}px sans-serif`;
                const tw = targetCtx.measureText(labelTxt).width;
                const padX = 5 / sc;
                const boxH = 16 / sc;
                const bx = m.textPos.x;
                const by = m.textPos.y - boxH / 2;

                targetCtx.beginPath();
                targetCtx.moveTo(pOrig.x, pOrig.y);
                targetCtx.lineTo(bx + (bx < pOrig.x ? tw + padX * 2 : 0), m.textPos.y);
                targetCtx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
                targetCtx.lineWidth = 0.9 / sc;
                targetCtx.stroke();

                targetCtx.fillStyle = 'rgba(2, 6, 23, 0.86)';
                targetCtx.beginPath();
                if (targetCtx.roundRect) targetCtx.roundRect(bx, by, tw + padX * 2, boxH, 4 / sc);
                else targetCtx.rect(bx, by, tw + padX * 2, boxH);
                targetCtx.fill();
                targetCtx.strokeStyle = pal.hex;
                targetCtx.lineWidth = 1.1 / sc;
                targetCtx.stroke();

                targetCtx.fillStyle = pal.text;
                targetCtx.textAlign = 'left';
                targetCtx.textBaseline = 'middle';
                targetCtx.fillText(labelTxt, bx + padX, m.textPos.y);
            }

            targetCtx.restore();
        }

        function drawPlacementPreview(targetCtx, sc) {
            if (!state.placing || !state.tempPoints.length) return;
            const pts = state.tempPoints;
            targetCtx.save();

            pts.forEach((p, idx) => {
                targetCtx.beginPath();
                targetCtx.arc(p.x, p.y, 4.8 / sc, 0, 2 * Math.PI);
                targetCtx.fillStyle = idx === 0 ? '#facc15' : '#38bdf8';
                targetCtx.fill();
                targetCtx.lineWidth = 1.3 / sc;
                targetCtx.strokeStyle = '#0f172a';
                targetCtx.stroke();
            });

            if (pts.length === 1 && state.hoverPt) {
                targetCtx.beginPath();
                targetCtx.moveTo(pts[0].x, pts[0].y);
                targetCtx.lineTo(state.hoverPt.x, state.hoverPt.y);
                targetCtx.strokeStyle = '#38bdf8';
                targetCtx.lineWidth = 1.6 / sc;
                targetCtx.setLineDash([4 / sc, 3 / sc]);
                targetCtx.stroke();
            } else if (pts.length === 2) {
                const pL = (pts[0].x <= pts[1].x) ? pts[0] : pts[1];
                const pR = (pts[0].x <= pts[1].x) ? pts[1] : pts[0];
                targetCtx.beginPath();
                targetCtx.moveTo(pL.x, pL.y);
                targetCtx.lineTo(pR.x, pR.y);
                targetCtx.strokeStyle = '#38bdf8';
                targetCtx.lineWidth = 2 / sc;
                targetCtx.stroke();

                const W = Math.hypot(pR.x - pL.x, pR.y - pL.y);
                if (W > 4) {
                    const ux = (pR.x - pL.x) / W, uy = (pR.y - pL.y) / W;
                    const nx = -uy, ny = ux;
                    const th = Math.min(W * 0.4, 22 / sc);
                    [0, 1 / 6, 2 / 6, 0.5, 4 / 6, 5 / 6, 1].forEach((f, idx) => {
                        const gx = pL.x + (pR.x - pL.x) * f;
                        const gy = pL.y + (pR.y - pL.y) * f;
                        const isMid = idx === 3;
                        const isEdge = (idx === 0 || idx === 6);
                        targetCtx.beginPath();
                        targetCtx.moveTo(gx - nx * th, gy - ny * th);
                        targetCtx.lineTo(gx + nx * th, gy + ny * th);
                        targetCtx.strokeStyle = isMid ? 'rgba(248,113,113,0.85)' : (isEdge ? 'rgba(226,232,240,0.75)' : 'rgba(148,163,184,0.35)');
                        targetCtx.lineWidth = (isMid || isEdge ? 1.3 : 0.9) / sc;
                        targetCtx.stroke();
                    });
                }

                if (state.hoverPt) {
                    const calc = computeAxialRotation([pL, pR, state.hoverPt], 'auto', state.invertSign);
                    if (calc) {
                        targetCtx.beginPath();
                        targetCtx.arc(state.hoverPt.x, state.hoverPt.y, 4.5 / sc, 0, 2 * Math.PI);
                        targetCtx.fillStyle = '#34d399';
                        targetCtx.fill();

                        const sTxt = calc.signedDeg > 0 ? `+${calc.signedDeg}°` : `${calc.signedDeg}°`;
                        targetCtx.font = `bold ${11 / sc}px sans-serif`;
                        targetCtx.fillStyle = '#fde047';
                        targetCtx.shadowColor = '#000';
                        targetCtx.shadowBlur = 4 / sc;
                        targetCtx.fillText(`${state.selectedLevel}: ${sTxt} (G-${calc.gradeRoman})`, state.hoverPt.x + 10 / sc, state.hoverPt.y - 10 / sc);
                    }
                }
            }

            targetCtx.restore();
        }

        function drawAllAxialRotations(targetCtx, measList, sc) {
            const isLive = (typeof ctx !== 'undefined' && targetCtx === ctx);
            const rots = getRotMeasurements(measList);
            rots.forEach(m => {
                drawSingleAxialRotation(targetCtx, m, sc, m.id === state.selectedId, isLive);
            });
            if (isLive && state.placing) {
                drawPlacementPreview(targetCtx, sc);
            }
        }

        // ====================================================================
        // 3. COLUMNA VERTEBRAL ROTACIONAL ESTÉTICA + GRÁFICA ESTILO EOS
        // ====================================================================
        function drawAxialVertebraIcon(g, cx, cy, r, tiltDir) {
            g.save();
            g.translate(cx, cy);
            g.rotate(tiltDir * 0.48);

            g.beginPath();
            g.ellipse(0, -r * 0.18, r * 0.48, r * 0.36, 0, 0, 2 * Math.PI);
            g.fillStyle = '#e2e8f0';
            g.fill();

            g.beginPath();
            g.arc(0, r * 0.22, r * 0.17, 0, 2 * Math.PI);
            g.fillStyle = '#020617';
            g.fill();

            g.strokeStyle = '#e2e8f0';
            g.lineWidth = Math.max(1.5, r * 0.14);
            g.lineCap = 'round';
            g.beginPath();
            g.moveTo(-r * 0.65, r * 0.14);
            g.lineTo(-r * 0.26, r * 0.18);
            g.moveTo(r * 0.65, r * 0.14);
            g.lineTo(r * 0.26, r * 0.18);
            g.moveTo(0, r * 0.36);
            g.lineTo(0, r * 0.78);
            g.stroke();

            g.strokeStyle = '#38bdf8';
            g.lineWidth = Math.max(1.2, r * 0.10);
            g.beginPath();
            if (tiltDir < 0) g.arc(0, 0, r * 0.92, Math.PI * 1.15, Math.PI * 1.65);
            else g.arc(0, 0, r * 0.92, Math.PI * 1.35, Math.PI * 1.85);
            g.stroke();

            g.restore();
        }

        function drawSchematicRotatedColumn(g, x, y, w, h, plotTop, plotBot, levels, rotMap, compact) {
            g.save();
            g.fillStyle = '#050912';
            g.fillRect(x, y, w, h);
            g.strokeStyle = '#1e293b';
            g.lineWidth = 1;
            g.strokeRect(x, y, w, h);

            g.fillStyle = '#94a3b8';
            g.font = `bold ${compact ? 9.5 : 11.5}px "Segoe UI", Arial, sans-serif`;
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.fillText(isEsLang() ? 'COLUMNA' : 'SPINE', x + w / 2, y + (compact ? 17 : 24));
            g.fillStyle = '#475569';
            g.font = `600 ${compact ? 8 : 9.5}px "Segoe UI", Arial, sans-serif`;
            g.fillText(isEsLang() ? 'Perfil Axial' : 'Axial Profile', x + w / 2, y + (compact ? 30 : 40));

            const centerX = x + w / 2;
            const plotH = Math.max(60, plotBot - plotTop);
            const n = Math.max(1, levels.length);
            const rowH = plotH / n;

            g.strokeStyle = 'rgba(51, 65, 85, 0.55)';
            g.lineWidth = 1;
            g.setLineDash([3, 3]);
            g.beginPath();
            g.moveTo(centerX, plotTop);
            g.lineTo(centerX, plotBot);
            g.stroke();
            g.setLineDash([]);

            const measuredEntries = levels.map(l => rotMap[l]).filter(Boolean);
            let refX = 0;
            let avgBodyW = 60;
            if (measuredEntries.length > 0) {
                const topEntry = measuredEntries[0];
                const botEntry = measuredEntries[measuredEntries.length - 1];
                refX = (topEntry.midX + botEntry.midX) / 2;
                avgBodyW = measuredEntries.reduce((a, r) => a + r.widthPx, 0) / measuredEntries.length;
                if (avgBodyW < 10) avgBodyW = 60;
            }

            let maxOffsetNorm = 0;
            measuredEntries.forEach(r => {
                const off = Math.abs((r.midX - refX) / avgBodyW);
                if (off > maxOffsetNorm) maxOffsetNorm = off;
            });

            const maxAllowedShift = w * 0.24;
            const shiftScale = maxOffsetNorm > 0.15 ? Math.min(w * 0.12, maxAllowedShift / maxOffsetNorm) : (w * 0.08);

            const nodes = levels.map((lvl, i) => {
                const ry = plotTop + (i + 0.5) * rowH;
                const rec = rotMap[lvl] || null;
                let cx = centerX;
                if (rec && measuredEntries.length >= 2) {
                    const dxPx = ((rec.midX - refX) / avgBodyW) * shiftScale;
                    cx = centerX + Math.max(-maxAllowedShift, Math.min(maxAllowedShift, dxPx));
                } else if (rec && rec.signedDeg !== 0) {
                    cx = centerX - Math.sign(rec.signedDeg) * Math.min(maxAllowedShift * 0.4, (rec.degAbs / 40) * (w * 0.10));
                }
                return { lvl, i, ry, cx, rec };
            });

            for (let i = 0; i < nodes.length; i++) {
                if (nodes[i].rec) continue;
                let prev = null, next = null;
                for (let p = i - 1; p >= 0; p--) { if (nodes[p].rec) { prev = nodes[p]; break; } }
                for (let q = i + 1; q < nodes.length; q++) { if (nodes[q].rec) { next = nodes[q]; break; } }
                if (prev && next) {
                    const t = (i - prev.i) / (next.i - prev.i);
                    nodes[i].cx = prev.cx + (next.cx - prev.cx) * t;
                } else if (prev) {
                    nodes[i].cx = centerX + (prev.cx - centerX) * Math.max(0, 1 - (i - prev.i) * 0.35);
                } else if (next) {
                    nodes[i].cx = centerX + (next.cx - centerX) * Math.max(0, 1 - (next.i - i) * 0.35);
                }
            }

            if (nodes.length >= 2) {
                g.save();
                g.strokeStyle = 'rgba(56, 189, 248, 0.35)';
                g.lineWidth = compact ? 2.2 : 3;
                g.lineCap = 'round';
                g.lineJoin = 'round';
                g.beginPath();
                g.moveTo(nodes[0].cx, nodes[0].ry);
                for (let i = 1; i < nodes.length; i++) {
                    const prev = nodes[i - 1], cur = nodes[i];
                    const midY = (prev.ry + cur.ry) / 2;
                    g.quadraticCurveTo(prev.cx, midY, cur.cx, cur.ry);
                }
                g.stroke();
                g.restore();
            }

            nodes.forEach(nd => {
                const lvlIdx = Math.max(0, ALL_LEVELS.indexOf(nd.lvl));
                const anatWidthFactor = 0.68 + (lvlIdx / (ALL_LEVELS.length - 1)) * 0.36;
                const vW = Math.max(compact ? 18 : 26, Math.min(w * 0.46, (w * 0.42) * anatWidthFactor));
                const vH = Math.max(compact ? 6.5 : 8.5, Math.min(compact ? 14 : 18, rowH * 0.72));
                const rCorn = Math.min(3.5, vH * 0.32);

                g.save();
                g.translate(nd.cx, nd.ry);

                if (nd.rec) {
                    const rec = nd.rec;
                    const pal = GRADE_COLORS[rec.gradeNum] || GRADE_COLORS[1];
                    const clampedTilt = Math.max(-0.48, Math.min(0.48, rec.tiltRad || 0));
                    g.rotate(clampedTilt);

                    const rotFrac = Math.max(-1, Math.min(1, rec.signedDeg / 45));
                    const lightStop = Math.max(0.18, Math.min(0.82, 0.50 - rotFrac * 0.28));
                    const bodyGrad = g.createLinearGradient(-vW / 2, 0, vW / 2, 0);
                    bodyGrad.addColorStop(0.0, '#1e293b');
                    bodyGrad.addColorStop(lightStop, rec.gradeNum >= 3 ? '#7c2d12' : (rec.gradeNum === 2 ? '#453411' : '#0f3a52'));
                    bodyGrad.addColorStop(Math.min(1, lightStop + 0.14), rec.gradeNum >= 3 ? '#fb923c' : (rec.gradeNum === 2 ? '#fbbf24' : '#38bdf8'));
                    bodyGrad.addColorStop(1.0, '#0f172a');

                    g.beginPath();
                    if (g.roundRect) g.roundRect(-vW / 2, -vH / 2, vW, vH, rCorn);
                    else g.rect(-vW / 2, -vH / 2, vW, vH);
                    g.fillStyle = bodyGrad;
                    g.fill();
                    g.strokeStyle = pal.hex;
                    g.lineWidth = compact ? 1.0 : 1.25;
                    g.stroke();

                    const spShiftX = rotFrac * (vW * 0.24);
                    g.beginPath();
                    g.ellipse(spShiftX, vH * 0.08, Math.max(1.2, vW * 0.055), Math.max(2.2, vH * 0.30), 0, 0, 2 * Math.PI);
                    g.fillStyle = 'rgba(241, 245, 249, 0.45)';
                    g.fill();

                    const pedConvX = -vW / 2 + rec.rLeft * vW;
                    const pedRx = Math.max(1.6, vW * 0.085);
                    const pedRy = Math.max(2.0, vH * 0.28);

                    g.beginPath();
                    g.ellipse(pedConvX, -vH * 0.06, pedRx, pedRy, 0, 0, 2 * Math.PI);
                    g.fillStyle = '#020617';
                    g.fill();
                    g.strokeStyle = '#ffffff';
                    g.lineWidth = compact ? 1.1 : 1.35;
                    g.stroke();

                    if (rec.gradeNum <= 2) {
                        const oppAlpha = rec.gradeNum === 0 ? 0.85 : (rec.gradeNum === 1 ? 0.50 : 0.22);
                        const oppSide = (rec.originSide === 'left') ? 1 : -1;
                        const pedConcX = oppSide * (vW * (0.33 + rec.gradeNum * 0.06));
                        const concRx = pedRx * (1 - rec.gradeNum * 0.28);
                        g.save();
                        g.globalAlpha = oppAlpha;
                        g.beginPath();
                        g.ellipse(pedConcX, -vH * 0.06, Math.max(0.8, concRx), pedRy * 0.92, 0, 0, 2 * Math.PI);
                        g.strokeStyle = '#cbd5e1';
                        g.lineWidth = compact ? 0.9 : 1.1;
                        g.stroke();
                        g.restore();
                    }
                } else {
                    g.beginPath();
                    if (g.roundRect) g.roundRect(-vW / 2, -vH / 2, vW, vH, rCorn);
                    else g.rect(-vW / 2, -vH / 2, vW, vH);
                    g.fillStyle = (nd.lvl === state.selectedLevel) ? 'rgba(56, 189, 248, 0.16)' : 'rgba(30, 41, 59, 0.32)';
                    g.fill();
                    g.strokeStyle = (nd.lvl === state.selectedLevel) ? 'rgba(56, 189, 248, 0.7)' : 'rgba(71, 85, 105, 0.35)';
                    g.lineWidth = 0.8;
                    g.stroke();

                    g.fillStyle = 'rgba(100, 116, 139, 0.35)';
                    g.beginPath();
                    g.arc(-vW * 0.30, 0, Math.max(1, vH * 0.14), 0, 2 * Math.PI);
                    g.arc(vW * 0.30, 0, Math.max(1, vH * 0.14), 0, 2 * Math.PI);
                    g.fill();
                }

                g.restore();
            });

            g.restore();
        }

        function drawEosRotationChartOnCanvas(g, x, y, w, h, levels, rotMap, titleStr, maxDegScale, compact, withSpineColumn) {
            const showCol = (withSpineColumn !== false);
            const colTrackW = showCol ? Math.round(w * (compact ? 0.30 : 0.29)) : 0;
            const gapTrack = showCol ? 4 : 0;
            const barX = x + colTrackW + gapTrack;
            const barW = w - colTrackW - gapTrack;

            const hdrH = compact ? 42 : 54;
            const plotTop = y + hdrH + 4;
            const plotBot = y + h - (compact ? 28 : 38);

            if (showCol && colTrackW >= 46) {
                drawSchematicRotatedColumn(g, x, y, colTrackW, h, plotTop, plotBot, levels, rotMap, compact);
            }

            g.save();
            g.fillStyle = '#070b14';
            g.fillRect(barX, y, barW, h);
            g.strokeStyle = '#1e293b';
            g.lineWidth = 1.2;
            g.strokeRect(barX, y, barW, h);

            const iconR = compact ? 11 : 16;
            drawAxialVertebraIcon(g, barX + (compact ? 20 : 32), y + (compact ? 21 : 28), iconR, -1);
            drawAxialVertebraIcon(g, barX + barW - (compact ? 20 : 32), y + (compact ? 21 : 28), iconR, 1);

            g.fillStyle = '#cbd5e1';
            g.font = `bold ${compact ? 11 : 13.5}px "Segoe UI", Arial, sans-serif`;
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.fillText(titleStr, barX + barW / 2, y + (compact ? 16 : 24));

            g.fillStyle = '#64748b';
            g.font = `600 ${compact ? 8 : 9.8}px "Segoe UI", Arial, sans-serif`;
            g.fillText(isEsLang() ? '2D • Raimondi / Nash-Moe' : '2D • Raimondi / Nash-Moe', barX + barW / 2, y + (compact ? 30 : 41));

            const plotH = Math.max(60, plotBot - plotTop);
            const padSide = compact ? 14 : 30;
            const centerX = barX + barW / 2;
            const halfW = (barW / 2) - padSide;

            const scaleMax = maxDegScale || 40;
            const pxPerDeg = halfW / scaleMax;

            g.strokeStyle = 'rgba(51, 65, 85, 0.45)';
            g.lineWidth = 1;
            const tickStep = compact ? 20 : 10;
            for (let d = -scaleMax; d <= scaleMax; d += tickStep) {
                const gx = centerX + d * pxPerDeg;
                g.beginPath();
                g.moveTo(gx, plotTop);
                g.lineTo(gx, plotBot);
                g.stroke();
            }

            g.strokeStyle = 'rgba(148, 163, 184, 0.75)';
            g.lineWidth = 1.3;
            g.beginPath();
            g.moveTo(centerX, plotTop);
            g.lineTo(centerX, plotBot);
            g.stroke();

            let apexLvl = null;
            let apexAbs = 0;
            levels.forEach(lvl => {
                const r = rotMap[lvl];
                if (r && r.degAbs > apexAbs) { apexAbs = r.degAbs; apexLvl = lvl; }
            });

            const n = Math.max(1, levels.length);
            const rowH = plotH / n;
            const barH = Math.max(compact ? 6 : 8, Math.min(compact ? 13 : 17, rowH * 0.62));
            const fontSz = Math.max(compact ? 8.2 : 9.5, Math.min(compact ? 10 : 12, rowH * 0.56));

            levels.forEach((lvl, i) => {
                const ry = plotTop + (i + 0.5) * rowH;
                const rec = rotMap[lvl];

                if (lvl === apexLvl && apexAbs >= 5) {
                    g.fillStyle = 'rgba(56, 189, 248, 0.10)';
                    g.fillRect(barX + 4, ry - rowH / 2, barW - 8, rowH);
                }

                if (rec) {
                    const deg = rec.signedDeg;
                    const clamped = Math.max(-scaleMax, Math.min(scaleMax, deg));
                    const bw = Math.max(deg === 0 ? 3 : 4, Math.abs(clamped) * pxPerDeg);
                    const pal = GRADE_COLORS[rec.gradeNum] || GRADE_COLORS[1];

                    const bx = deg >= 0 ? centerX : (centerX - bw);
                    const grad = g.createLinearGradient(bx, ry, bx + bw, ry);
                    if (rec.gradeNum >= 3) { grad.addColorStop(0, '#fb923c'); grad.addColorStop(1, '#fb7185'); }
                    else if (rec.gradeNum === 2) { grad.addColorStop(0, '#38bdf8'); grad.addColorStop(1, '#fbbf24'); }
                    else { grad.addColorStop(0, '#0284c7'); grad.addColorStop(1, '#38bdf8'); }

                    g.fillStyle = grad;
                    g.beginPath();
                    if (g.roundRect) g.roundRect(bx, ry - barH / 2, bw, barH, 2.5);
                    else g.rect(bx, ry - barH / 2, bw, barH);
                    g.fill();

                    g.font = `bold ${fontSz}px "Segoe UI", Arial, sans-serif`;
                    g.textBaseline = 'middle';
                    g.fillStyle = (lvl === apexLvl && apexAbs >= 5) ? '#fde047' : '#cbd5e1';
                    const valTxt = compact ? `${deg}°` : `${deg}° (${rec.gradeRoman})`;
                    if (deg >= 0) {
                        g.textAlign = 'right';
                        g.fillText(lvl, centerX - 5, ry);
                        g.textAlign = 'left';
                        g.fillStyle = pal.text;
                        g.fillText(valTxt, centerX + bw + 4, ry);
                    } else {
                        g.textAlign = 'left';
                        g.fillText(lvl, centerX + 5, ry);
                        g.textAlign = 'right';
                        g.fillStyle = pal.text;
                        g.fillText(valTxt, centerX - bw - 4, ry);
                    }
                } else {
                    g.fillStyle = (lvl === state.selectedLevel) ? '#38bdf8' : 'rgba(100, 116, 139, 0.35)';
                    g.beginPath();
                    g.arc(centerX, ry, (lvl === state.selectedLevel) ? 2.4 : 1.8, 0, 2 * Math.PI);
                    g.fill();
                    g.font = `600 ${Math.max(8, fontSz - 1)}px "Segoe UI", Arial, sans-serif`;
                    g.fillStyle = (lvl === state.selectedLevel) ? '#7dd3fc' : '#475569';
                    g.textAlign = 'right';
                    g.textBaseline = 'middle';
                    g.fillText(lvl, centerX - 6, ry);
                }
            });

            g.strokeStyle = '#64748b';
            g.lineWidth = 1.1;
            g.beginPath();
            g.moveTo(centerX - halfW, plotBot + 3);
            g.lineTo(centerX + halfW, plotBot + 3);
            g.stroke();

            g.font = `600 ${compact ? 8.2 : 9.8}px "Segoe UI", Arial, sans-serif`;
            g.fillStyle = '#94a3b8';
            g.textAlign = 'center';
            g.textBaseline = 'top';
            for (let d = -scaleMax; d <= scaleMax; d += tickStep) {
                const gx = centerX + d * pxPerDeg;
                g.beginPath();
                g.moveTo(gx, plotBot + 3);
                g.lineTo(gx, plotBot + 7);
                g.stroke();
                g.fillText(`${d}°`, gx, plotBot + 9);
            }

            g.restore();
        }

        // ====================================================================
        // 4. PANEL FLOTANTE EN VIVO (CON CONTROLES DE MEDICIÓN INTEGRADOS)
        // ====================================================================
        function ensureLiveChartPanel() {
            let panel = document.getElementById('sp-rot-live-panel');
            if (panel) return panel;

            const container = document.getElementById('canvas-container') || document.body;
            const lvlOpts = ALL_LEVELS.map(l => `<option value="${l}">${l}</option>`).join('');

            panel = document.createElement('div');
            panel.id = 'sp-rot-live-panel';
            panel.className = 'hidden absolute top-14 right-2 sm:right-3 bg-gray-950/95 border border-cyan-500/85 rounded-xl shadow-2xl z-40 backdrop-blur-md select-none text-xs text-gray-200 overflow-hidden';
            panel.style.width = window.innerWidth < 640 ? '292px' : '345px';
            panel.style.maxWidth = '94vw';

            panel.innerHTML = `
                <div id="sp-rot-live-hdr" class="flex items-center justify-between gap-2 bg-gray-900 px-3 py-2 border-b border-gray-800 cursor-move">
                    <div class="flex items-center gap-1.5 pointer-events-none">
                        <span>🌀</span>
                        <span id="sp-rot-live-title" class="font-bold text-cyan-300 text-[11.5px]">Columna y Rotación Axial</span>
                    </div>
                    <div class="flex items-center gap-1">
                        <button type="button" id="sp-rot-live-min" class="text-gray-300 hover:text-white bg-gray-800 rounded px-1.5 py-0.5 text-[11px] font-bold leading-none" title="Minimize / Expand">−</button>
                        <button type="button" id="sp-rot-live-close" class="text-gray-300 hover:text-white bg-gray-800 rounded px-1.5 py-0.5 text-[11px] font-bold leading-none" title="Close">&times;</button>
                    </div>
                </div>
                <div id="sp-rot-live-body" class="p-2.5 space-y-2 cursor-default max-h-[78vh] overflow-y-auto">
                    <!-- Barra de medición rápida integrada (PC, tablet y celular sin volver al menú izquierdo) -->
                    <div class="bg-cyan-950/45 border border-cyan-700/70 rounded-lg p-2 space-y-1.5">
                        <div class="flex items-center gap-1">
                            <button type="button" id="sp-rot-live-prev" title="Vértebra superior / Upper level" class="bg-gray-800 hover:bg-gray-700 text-cyan-200 border border-gray-700 rounded px-2 py-1 text-[11px] font-extrabold leading-none">▲</button>
                            <select id="sp-rot-live-lvl" class="bg-gray-900 border border-cyan-500/80 rounded px-2 py-1 text-xs text-cyan-200 font-extrabold outline-none min-w-[66px]">${lvlOpts}</select>
                            <button type="button" id="sp-rot-live-next" title="Vértebra inferior / Lower level" class="bg-gray-800 hover:bg-gray-700 text-cyan-200 border border-gray-700 rounded px-2 py-1 text-[11px] font-extrabold leading-none">▼</button>
                            <button type="button" id="sp-rot-live-measure" class="flex-1 bg-cyan-600 hover:bg-cyan-500 text-white border border-cyan-400 rounded px-2 py-1 text-[11px] font-extrabold transition-colors shadow">🌀 Medir</button>
                        </div>
                        <div id="sp-rot-live-sel-bar" class="flex items-center justify-between gap-1.5 text-[10px] min-h-[18px]"></div>
                    </div>

                    <!-- Sección de Gráfica + Columna (se oculta temporalmente en celulares <640px solo durante los 3 toques) -->
                    <div id="sp-rot-live-chart-sec" class="space-y-2">
                        <div class="flex items-center justify-between gap-1 text-[10px]">
                            <div class="flex items-center gap-1">
                                <button type="button" data-rl-mode="auto" class="px-1.5 py-0.5 rounded font-bold bg-cyan-600 text-white">Auto</button>
                                <button type="button" data-rl-mode="compare" class="px-1.5 py-0.5 rounded font-semibold bg-gray-800 text-gray-300">Pre/Post</button>
                            </div>
                            <div class="flex items-center gap-1">
                                <select id="sp-rot-live-from" class="bg-gray-900 border border-gray-700 rounded px-1 py-0.5 text-[10px] text-white font-bold">${lvlOpts}</select>
                                <span class="text-gray-500">→</span>
                                <select id="sp-rot-live-to" class="bg-gray-900 border border-gray-700 rounded px-1 py-0.5 text-[10px] text-white font-bold">${lvlOpts}</select>
                            </div>
                        </div>

                        <div class="bg-black rounded-lg overflow-hidden border border-gray-800 flex justify-center">
                            <canvas id="sp-rot-live-canvas" width="320" height="330" style="width:100%;height:auto;display:block;"></canvas>
                        </div>

                        <div id="sp-rot-live-kpi" class="bg-gray-900/90 border border-gray-800 rounded-lg px-2 py-1.5 text-[10.5px] text-gray-200 space-y-0.5"></div>

                        <div class="flex items-center justify-between gap-1.5 pt-0.5 flex-wrap">
                            <div class="flex items-center gap-2">
                                <label class="flex items-center gap-1 text-[10px] text-gray-300 cursor-pointer select-none">
                                    <input type="checkbox" id="sp-rot-live-col" checked class="accent-cyan-500 w-3 h-3">
                                    <span id="sp-rot-live-col-lbl">Columna</span>
                                </label>
                                <label class="flex items-center gap-1 text-[10px] text-gray-300 cursor-pointer select-none">
                                    <input type="checkbox" id="sp-rot-live-only" class="accent-cyan-500 w-3 h-3">
                                    <span id="sp-rot-live-only-lbl">Solo medidas</span>
                                </label>
                            </div>
                            <button type="button" id="sp-rot-live-export" class="bg-sky-700 hover:bg-sky-600 text-white font-bold px-2 py-1 rounded text-[10px] transition-colors">📸 Exportar / PDF</button>
                        </div>
                    </div>
                </div>
            `;

            container.appendChild(panel);

            ['mousedown', 'touchstart', 'pointerdown', 'wheel'].forEach(evt => {
                panel.addEventListener(evt, e => e.stopPropagation(), { passive: evt === 'wheel' || evt === 'touchstart' });
            });

            const hdr = document.getElementById('sp-rot-live-hdr');
            let dragPanel = null;
            const startDrag = (cx, cy) => {
                const r = panel.getBoundingClientRect();
                const pr = (panel.offsetParent || document.body).getBoundingClientRect();
                panel.style.right = 'auto';
                panel.style.left = `${r.left - pr.left}px`;
                panel.style.top = `${r.top - pr.top}px`;
                dragPanel = { sx: cx, sy: cy, ox: r.left - pr.left, oy: r.top - pr.top };
            };
            const moveDrag = (cx, cy) => {
                if (!dragPanel) return;
                const parentW = (panel.offsetParent ? panel.offsetParent.clientWidth : window.innerWidth);
                const parentH = (panel.offsetParent ? panel.offsetParent.clientHeight : window.innerHeight);
                const nx = Math.max(4, Math.min(parentW - panel.offsetWidth - 4, dragPanel.ox + (cx - dragPanel.sx)));
                const ny = Math.max(4, Math.min(parentH - 44, dragPanel.oy + (cy - dragPanel.sy)));
                panel.style.left = `${nx}px`;
                panel.style.top = `${ny}px`;
            };
            const endDrag = () => { dragPanel = null; };

            hdr.addEventListener('mousedown', (e) => { if (e.target.tagName !== 'BUTTON') startDrag(e.clientX, e.clientY); });
            window.addEventListener('mousemove', (e) => { if (dragPanel) moveDrag(e.clientX, e.clientY); });
            window.addEventListener('mouseup', endDrag);

            hdr.addEventListener('touchstart', (e) => { if (e.target.tagName !== 'BUTTON' && e.touches.length === 1) startDrag(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
            window.addEventListener('touchmove', (e) => { if (dragPanel && e.touches.length === 1) moveDrag(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
            window.addEventListener('touchend', endDrag);

            document.getElementById('sp-rot-live-close').onclick = () => {
                state.livePanelOpen = false;
                panel.classList.add('hidden');
            };
            document.getElementById('sp-rot-live-min').onclick = () => {
                state.livePanelCollapsed = !state.livePanelCollapsed;
                document.getElementById('sp-rot-live-body').classList.toggle('hidden', state.livePanelCollapsed);
                document.getElementById('sp-rot-live-min').innerText = state.livePanelCollapsed ? '+' : '−';
            };

            // Controles de medición rápida integrados en el panel flotante
            document.getElementById('sp-rot-live-prev').onclick = () => stepSelectedLevel(-1);
            document.getElementById('sp-rot-live-next').onclick = () => stepSelectedLevel(1);
            document.getElementById('sp-rot-live-lvl').onchange = function() { setSelectedLevel(this.value); };
            document.getElementById('sp-rot-live-measure').onclick = startOrCancelRotationPlacement;

            document.getElementById('sp-rot-live-from').onchange = function() {
                state.fromLevel = this.value;
                const sF = document.getElementById('rot-from-sel'); if (sF) sF.value = state.fromLevel;
                updateLiveChartPanel();
            };
            document.getElementById('sp-rot-live-to').onchange = function() {
                state.toLevel = this.value;
                const sT = document.getElementById('rot-to-sel'); if (sT) sT.value = state.toLevel;
                updateLiveChartPanel();
            };
            document.getElementById('sp-rot-live-col').onchange = function() {
                state.showSpineColumn = !!this.checked;
                updateLiveChartPanel();
            };
            document.getElementById('sp-rot-live-only').onchange = function() {
                state.onlyMeasuredInChart = !!this.checked;
                updateLiveChartPanel();
            };
            panel.querySelectorAll('[data-rl-mode]').forEach(btn => {
                btn.onclick = () => {
                    state.livePanelMode = btn.getAttribute('data-rl-mode');
                    updateLiveChartPanel();
                };
            });
            document.getElementById('sp-rot-live-export').onclick = openAxialRotationModal;

            return panel;
        }

        function updateLiveChartPanel() {
            const panel = document.getElementById('sp-rot-live-panel');
            if (!panel || !state.livePanelOpen) return;

            const isEs = isEsLang();
            const curRots = getRotMeasurements();
            const measuredSet = new Set(curRots.map(r => r.level));
            const preMap = getStageRotMap('pre');
            const postMap = getStageRotMap('post');
            const hasPre = Object.keys(preMap).length > 0;
            const hasPost = Object.keys(postMap).length > 0;
            const curStage = (typeof currentStage !== 'undefined') ? currentStage : 'pre';

            // 1. Sincronizar barra rápida de selección y botón Medir
            const flLvl = document.getElementById('sp-rot-live-lvl');
            if (flLvl) {
                Array.from(flLvl.options).forEach(opt => {
                    opt.text = measuredSet.has(opt.value) ? `${opt.value} ✓` : opt.value;
                });
                flLvl.value = state.selectedLevel;
            }

            const curIdx = ALL_LEVELS.indexOf(state.selectedLevel);
            const btnPrev = document.getElementById('sp-rot-live-prev');
            const btnNext = document.getElementById('sp-rot-live-next');
            if (btnPrev) btnPrev.disabled = (curIdx <= 0);
            if (btnNext) btnNext.disabled = (curIdx >= ALL_LEVELS.length - 1);

            const mBtn = document.getElementById('sp-rot-live-measure');
            if (mBtn) {
                if (state.placing) {
                    mBtn.innerText = isEs ? '❌ Cancelar' : '❌ Cancel';
                    mBtn.className = 'flex-1 bg-rose-700 hover:bg-rose-600 text-white border border-rose-400 rounded px-2 py-1 text-[11px] font-extrabold transition-colors shadow';
                } else {
                    const isAlready = measuredSet.has(state.selectedLevel);
                    mBtn.innerText = isAlready
                        ? (isEs ? `🔄 Re-medir ${state.selectedLevel}` : `🔄 Redo ${state.selectedLevel}`)
                        : (isEs ? `🌀 Medir ${state.selectedLevel}` : `🌀 Measure ${state.selectedLevel}`);
                    mBtn.className = 'flex-1 bg-cyan-600 hover:bg-cyan-500 text-white border border-cyan-400 rounded px-2 py-1 text-[11px] font-extrabold transition-colors shadow';
                }
            }

            // Barra de estado/acción del nivel seleccionado (guía de pasos 1/3..3/3 o acciones ⇄ y 🗑️)
            const selBar = document.getElementById('sp-rot-live-sel-bar');
            if (selBar) {
                if (state.placing) {
                    const stepN = state.tempPoints.length + 1;
                    const stepMsg = stepN === 1
                        ? (isEs ? `Paso 1/3: Toca un borde lateral de ${state.selectedLevel}` : `Step 1/3: Tap one lateral border of ${state.selectedLevel}`)
                        : (stepN === 2
                            ? (isEs ? `Paso 2/3: Toca el borde opuesto de ${state.selectedLevel}` : `Step 2/3: Tap the opposite border of ${state.selectedLevel}`)
                            : (isEs ? `Paso 3/3: Toca el centro del pedículo visible` : `Step 3/3: Tap the center of the visible pedicle`));
                    selBar.innerHTML = `<span class="text-amber-300 font-bold">👉 ${esc(stepMsg)}</span>`;
                } else {
                    const curItem = curRots.find(m => m.level === state.selectedLevel);
                    if (curItem) {
                        const calc = computeAxialRotation(curItem.points, curItem.originSide || 'auto', state.invertSign);
                        const pal = calc ? (GRADE_COLORS[calc.gradeNum] || GRADE_COLORS[1]) : GRADE_COLORS[1];
                        const sTxt = calc ? (calc.signedDeg > 0 ? `+${calc.signedDeg}°` : `${calc.signedDeg}°`) : '-';
                        const flipTip = isEs ? 'Cambiar lado de origen (Grado IV)' : 'Flip origin wall (Grade IV)';
                        selBar.innerHTML = `
                            <div class="flex items-center gap-1.5">
                                <span class="text-gray-400 font-semibold">${curItem.level}:</span>
                                <span class="font-extrabold" style="color:${pal.text}">${sTxt}</span>
                                <span class="text-[9.5px] px-1.5 py-0.2 rounded font-bold" style="background:${pal.bg};color:${pal.text}">G-${calc ? calc.gradeRoman : '0'}</span>
                            </div>
                            <div class="flex items-center gap-1">
                                <button type="button" id="sp-rot-live-sel-flip" title="${esc(flipTip)}" class="bg-gray-800 hover:bg-cyan-700 text-cyan-300 hover:text-white border border-gray-700 rounded px-1.5 py-0.5 text-[10px] font-bold">⇄ G-IV</button>
                                <button type="button" id="sp-rot-live-sel-del" title="${isEs ? 'Borrar nivel' : 'Delete level'}" class="bg-red-900/70 hover:bg-red-700 text-red-100 rounded px-1.5 py-0.5 text-[10px] font-bold">🗑️</button>
                            </div>
                        `;
                        const fBtn = document.getElementById('sp-rot-live-sel-flip');
                        const dBtn = document.getElementById('sp-rot-live-sel-del');
                        if (fBtn) fBtn.onclick = () => flipVertebraOriginById(curItem.id);
                        if (dBtn) dBtn.onclick = () => deleteVertebraById(curItem.id);
                    } else {
                        selBar.innerHTML = `<span class="text-gray-400">${isEs ? 'Usa ▲ / ▼ o la lista y toca Medir (3 clics).' : 'Use ▲ / ▼ or list and tap Measure (3 taps).'}</span>`;
                    }
                }
            }

            // En celulares angostos (<640px), ocultar temporalmente el gráfico durante los 3 toques para no tapar la Rx
            const chartSec = document.getElementById('sp-rot-live-chart-sec');
            const hideChartTemp = (state.placing && window.innerWidth < 640);
            if (chartSec) chartSec.classList.toggle('hidden', hideChartTemp);

            const titleEl = document.getElementById('sp-rot-live-title');
            if (titleEl) titleEl.innerText = isEs ? 'Columna y Rotación (En Vivo)' : 'Spine & Rotation (Live)';
            const colLbl = document.getElementById('sp-rot-live-col-lbl');
            if (colLbl) colLbl.innerText = isEs ? 'Columna' : 'Spine';
            const onlyLbl = document.getElementById('sp-rot-live-only-lbl');
            if (onlyLbl) onlyLbl.innerText = isEs ? 'Solo medidas' : 'Measured';
            const expBtn = document.getElementById('sp-rot-live-export');
            if (expBtn) expBtn.innerText = isEs ? '📸 Exportar / PDF' : '📸 Export / PDF';

            const fSel = document.getElementById('sp-rot-live-from');
            const tSel = document.getElementById('sp-rot-live-to');
            const cChk = document.getElementById('sp-rot-live-col');
            const oChk = document.getElementById('sp-rot-live-only');
            if (fSel) fSel.value = state.fromLevel;
            if (tSel) tSel.value = state.toLevel;
            if (cChk) cChk.checked = state.showSpineColumn;
            if (oChk) oChk.checked = state.onlyMeasuredInChart;

            const showCompare = (state.livePanelMode === 'compare' && (hasPre || hasPost));
            panel.style.width = hideChartTemp
                ? '290px'
                : (showCompare
                    ? (window.innerWidth < 640 ? '94vw' : '480px')
                    : (window.innerWidth < 640 ? '292px' : '345px'));

            if (hideChartTemp) return;

            panel.querySelectorAll('[data-rl-mode]').forEach(btn => {
                const m = btn.getAttribute('data-rl-mode');
                const act = (m === 'compare' && showCompare) || (m === 'auto' && !showCompare);
                btn.className = act
                    ? 'px-1.5 py-0.5 rounded font-bold bg-cyan-600 text-white'
                    : 'px-1.5 py-0.5 rounded font-semibold bg-gray-800 text-gray-300 hover:bg-gray-700';
            });

            const levels = getSelectedRangeLevels(preMap, postMap);
            let maxAbs = 35;
            levels.forEach(l => {
                if (preMap[l] && preMap[l].degAbs > maxAbs) maxAbs = preMap[l].degAbs;
                if (postMap[l] && postMap[l].degAbs > maxAbs) maxAbs = postMap[l].degAbs;
            });
            const scaleMax = maxAbs > 40 ? 50 : 40;

            const cEl = document.getElementById('sp-rot-live-canvas');
            const dpr = Math.min(2, window.devicePixelRatio || 1);
            const logicalW = showCompare ? 460 : 320;
            const logicalH = Math.max(220, Math.min(380, 82 + levels.length * 18));
            cEl.width = Math.round(logicalW * dpr);
            cEl.height = Math.round(logicalH * dpr);
            const g = cEl.getContext('2d');
            g.save();
            g.scale(dpr, dpr);
            g.fillStyle = '#020617';
            g.fillRect(0, 0, logicalW, logicalH);

            if (showCompare) {
                const half = Math.floor((logicalW - 6) / 2);
                drawEosRotationChartOnCanvas(g, 0, 0, half, logicalH, levels, preMap, 'PRE-OP', scaleMax, true, state.showSpineColumn);
                drawEosRotationChartOnCanvas(g, half + 6, 0, logicalW - half - 6, logicalH, levels, postMap, 'POST-OP', scaleMax, true, state.showSpineColumn);
            } else {
                const activeMap = curStage === 'post' ? postMap : preMap;
                const activeTitle = curStage === 'post'
                    ? (isEs ? 'ROTACIÓN POST-OP' : 'POST-OP ROTATION')
                    : (isEs ? 'ROTACIÓN PRE-OP' : 'PRE-OP ROTATION');
                drawEosRotationChartOnCanvas(g, 0, 0, logicalW, logicalH, levels, activeMap, activeTitle, scaleMax, true, state.showSpineColumn);
            }
            g.restore();

            const findApex = (mp) => {
                let best = null;
                levels.forEach(l => {
                    if (mp[l] && (!best || mp[l].degAbs > best.degAbs)) best = { level: l, ...mp[l] };
                });
                return best;
            };
            const aPre = findApex(preMap);
            const aPost = findApex(postMap);
            const kpiEl = document.getElementById('sp-rot-live-kpi');

            if (kpiEl) {
                const rows = [];
                if (aPre) {
                    rows.push(`<div class="flex justify-between"><span class="text-gray-400">${isEs ? 'Ápice Pre-Op:' : 'Pre-Op Apex:'}</span><strong class="text-emerald-400">${aPre.level} (${aPre.signedDeg > 0 ? '+' : ''}${aPre.signedDeg}° • G-${aPre.gradeRoman})</strong></div>`);
                }
                if (aPost) {
                    rows.push(`<div class="flex justify-between"><span class="text-gray-400">${isEs ? 'Ápice Post-Op:' : 'Post-Op Apex:'}</span><strong class="text-sky-400">${aPost.level} (${aPost.signedDeg > 0 ? '+' : ''}${aPost.signedDeg}° • G-${aPost.gradeRoman})</strong></div>`);
                }
                if (aPre && postMap[aPre.level]) {
                    const postAt = postMap[aPre.level];
                    const imp = aPre.degAbs - postAt.degAbs;
                    const pct = aPre.degAbs > 0 ? Math.round((imp / aPre.degAbs) * 100) : 0;
                    rows.push(`<div class="flex justify-between"><span class="text-gray-400">${isEs ? 'Desrotación:' : 'Derotation:'}</span><strong class="text-amber-300">${aPre.level}: ${aPre.degAbs}° → ${postAt.degAbs}° (${pct}%)</strong></div>`);
                }
                if (!rows.length) {
                    rows.push(`<div class="text-gray-500 italic text-[10px]">${isEs ? 'Mide vértebras en la placa AP para ver la columna y las barras en vivo.' : 'Measure vertebrae on the AP X-Ray to see the spine & bars live.'}</div>`);
                }
                kpiEl.innerHTML = rows.join('');
            }
        }

        function openOrToggleLiveChartPanel(forceOpen) {
            const panel = ensureLiveChartPanel();
            state.livePanelOpen = forceOpen ? true : !state.livePanelOpen;
            if (state.livePanelOpen) {
                closeMobileSidebarSafe();
                state.livePanelCollapsed = false;
                document.getElementById('sp-rot-live-body').classList.remove('hidden');
                document.getElementById('sp-rot-live-min').innerText = '−';
                panel.classList.remove('hidden');
                updateLiveChartPanel();
            } else {
                panel.classList.add('hidden');
            }
        }

        // ====================================================================
        // 5. COMPOSICIÓN HD Y MODAL DE EXPORTACIÓN / COMPARATIVA AP PRE-POST
        // ====================================================================
        function renderStageOffscreen(stageKey) {
            const cur = (typeof currentStage !== 'undefined') ? currentStage : 'pre';
            const st = (typeof stageData !== 'undefined' && stageData) ? stageData : { pre: {}, post: {} };
            const sData = (stageKey === cur)
                ? { bgImage, measurements, gazeDirection, cmPerPx: window.cmPerPx, ostSimActive: window.ostSimActive }
                : st[stageKey];
            if (!sData || !sData.bgImage) return null;

            const c = document.createElement('canvas');
            c.width = sData.bgImage.width;
            c.height = sData.bgImage.height;
            const oCtx = c.getContext('2d');
            if (typeof renderStageOnContext === 'function') {
                renderStageOnContext(oCtx, sData, 0, 0, 1);
            } else {
                oCtx.drawImage(sData.bgImage, 0, 0);
            }
            return c;
        }

        function buildExportCompositeCanvas(mode, anonymize) {
            const isEs = isEsLang();
            const preMap = getStageRotMap('pre');
            const postMap = getStageRotMap('post');
            const levels = getSelectedRangeLevels(preMap, postMap);

            const hasPre = hasStageImage('pre') || Object.keys(preMap).length > 0;
            const hasPost = hasStageImage('post') || Object.keys(postMap).length > 0;
            const isDual = (mode === 'compare' && hasPre && hasPost);

            let maxAbs = 35;
            levels.forEach(l => {
                if (preMap[l] && preMap[l].degAbs > maxAbs) maxAbs = preMap[l].degAbs;
                if (postMap[l] && postMap[l].degAbs > maxAbs) maxAbs = postMap[l].degAbs;
            });
            const scaleMax = maxAbs > 40 ? 50 : 40;

            const pad = 24;
            const gap = 20;
            const hdrH = 66;
            const imgH = 560;
            const chartH = Math.max(380, Math.min(560, 110 + levels.length * 25));
            const footH = 44;

            const colW = isDual ? 580 : 660;
            const outW = isDual ? (pad * 2 + colW * 2 + gap) : (pad * 2 + colW);
            const outH = hdrH + imgH + 16 + chartH + footH + pad;

            const out = document.createElement('canvas');
            out.width = outW;
            out.height = outH;
            const g = out.getContext('2d');

            g.fillStyle = '#020617';
            g.fillRect(0, 0, outW, outH);

            g.fillStyle = '#0f172a';
            g.fillRect(0, 0, outW, hdrH);
            g.fillStyle = '#1e293b';
            g.fillRect(0, hdrH - 2, outW, 2);

            g.font = 'bold 20px "Segoe UI", Arial, sans-serif';
            g.fillStyle = '#38bdf8';
            g.textAlign = 'left';
            g.textBaseline = 'middle';
            g.fillText('SpinePlan Pro • ' + (isEs ? 'Análisis de Rotación Axial (AP)' : 'Axial Rotation Analysis (AP)'), pad, 24);

            const cache = window._spPatientCache || {};
            const subRight = anonymize
                ? (isEs ? `Caso Anonimizado • Rango ${state.fromLevel}–${state.toLevel}` : `Anonymized Case • Range ${state.fromLevel}–${state.toLevel}`)
                : ([cache.name, cache.age, `${state.fromLevel}–${state.toLevel}`].filter(Boolean).join(' • ') || `${state.fromLevel}–${state.toLevel}`);

            g.font = '600 13px "Segoe UI", Arial, sans-serif';
            g.fillStyle = '#94a3b8';
            g.fillText(subRight, pad, 48);

            const drawColumn = (colX, stageKey, badgeTxt, badgeColor, rotMap) => {
                const imgY = hdrH + 14;
                g.fillStyle = '#000000';
                g.fillRect(colX, imgY, colW, imgH);
                g.strokeStyle = '#334155';
                g.lineWidth = 1.5;
                g.strokeRect(colX, imgY, colW, imgH);

                const stCan = renderStageOffscreen(stageKey);
                if (stCan) {
                    const ratio = Math.min((colW - 12) / stCan.width, (imgH - 12) / stCan.height);
                    const dw = Math.round(stCan.width * ratio);
                    const dh = Math.round(stCan.height * ratio);
                    const dx = colX + Math.round((colW - dw) / 2);
                    const dy = imgY + Math.round((imgH - dh) / 2);
                    g.drawImage(stCan, dx, dy, dw, dh);
                } else {
                    g.fillStyle = '#475569';
                    g.font = 'bold 14px "Segoe UI", Arial, sans-serif';
                    g.textAlign = 'center';
                    g.textBaseline = 'middle';
                    g.fillText(isEs ? 'Sin radiografía cargada' : 'No X-Ray loaded', colX + colW / 2, imgY + imgH / 2);
                }

                g.fillStyle = 'rgba(2, 6, 23, 0.85)';
                g.fillRect(colX + 12, imgY + 12, 130, 28);
                g.strokeStyle = badgeColor;
                g.lineWidth = 1.5;
                g.strokeRect(colX + 12, imgY + 12, 130, 28);
                g.font = 'bold 13px "Segoe UI", Arial, sans-serif';
                g.fillStyle = badgeColor;
                g.textAlign = 'center';
                g.textBaseline = 'middle';
                g.fillText(badgeTxt, colX + 12 + 65, imgY + 26);

                const chartY = imgY + imgH + 14;
                const cTitle = isEs ? 'ROTACIÓN AXIAL' : 'AXIAL ROTATION';
                drawEosRotationChartOnCanvas(g, colX, chartY, colW, chartH, levels, rotMap, cTitle, scaleMax, false, state.showSpineColumn);
            };

            if (isDual) {
                drawColumn(pad, 'pre', 'PRE-OP', '#10b981', preMap);
                drawColumn(pad + colW + gap, 'post', 'POST-OP', '#38bdf8', postMap);
            } else {
                const curKey = (typeof currentStage !== 'undefined') ? currentStage : 'pre';
                const singleKey = (curKey === 'post' && hasPost) ? 'post' : (hasPre ? 'pre' : 'post');
                drawColumn(pad, singleKey, singleKey === 'post' ? 'POST-OP' : 'PRE-OP', singleKey === 'post' ? '#38bdf8' : '#10b981', singleKey === 'post' ? postMap : preMap);
            }

            g.font = '600 11.5px "Segoe UI", Arial, sans-serif';
            g.fillStyle = '#64748b';
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            const footTxt = isEs
                ? 'Estimación radiográfica 2D (Raimondi / Nash-Moe) • Perfil esquemático de columna + grados axiales • SpinePlan Pro'
                : '2D Radiographic Estimate (Raimondi / Nash-Moe) • Schematic spine profile + axial degrees • SpinePlan Pro';
            g.fillText(footTxt, outW / 2, outH - 22);

            return out;
        }

        function openAxialRotationModal() {
            const old = document.getElementById('sp-rot-modal');
            if (old) old.remove();

            const isEs = isEsLang();
            const preMap = getStageRotMap('pre');
            const postMap = getStageRotMap('post');
            const hasPre = hasStageImage('pre') || Object.keys(preMap).length > 0;
            const hasPost = hasStageImage('post') || Object.keys(postMap).length > 0;

            let viewMode = (hasPre && hasPost) ? 'compare' : 'single';
            const lvlOpts = ALL_LEVELS.map(l => `<option value="${l}">${l}</option>`).join('');

            const modal = document.createElement('div');
            modal.id = 'sp-rot-modal';
            modal.style.zIndex = '2147483645';
            modal.className = 'fixed inset-0 bg-black/90 flex items-center justify-center p-2 sm:p-4 backdrop-blur-sm';
            modal.innerHTML = `
                <div class="bg-gray-900 border-2 border-cyan-500/80 rounded-xl max-w-5xl w-full max-h-[94vh] flex flex-col text-xs text-gray-200 shadow-2xl overflow-hidden" onclick="event.stopPropagation()">
                    <div class="flex flex-wrap justify-between items-center gap-2 bg-gray-950 px-4 py-3 border-b border-gray-800 shrink-0">
                        <div>
                            <h3 class="text-cyan-400 font-bold text-sm">📸 ${isEs ? 'Exportar e Imprimir Comparativa AP (Rotación Axial)' : 'Export & Print AP Comparison (Axial Rotation)'}</h3>
                            <p class="text-[10px] text-gray-400">${isEs ? 'Columna esquemática + Gráfica de barras (Raimondi / Nash-Moe 2D)' : 'Schematic spine + Bar chart (2D Raimondi / Nash-Moe)'}</p>
                        </div>
                        <button type="button" id="sp-rot-close" class="text-gray-300 hover:text-white bg-gray-800 rounded px-2.5 py-1 font-bold">&times;</button>
                    </div>

                    <div class="bg-gray-950/70 px-4 py-2 border-b border-gray-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
                        <div class="flex items-center gap-1.5 flex-wrap">
                            <button type="button" id="sp-rot-mode-single" class="px-2.5 py-1 rounded text-[11px] font-bold border">${isEs ? 'Vista Actual' : 'Current Stage'}</button>
                            <button type="button" id="sp-rot-mode-compare" ${!(hasPre && hasPost) ? 'disabled' : ''} class="px-2.5 py-1 rounded text-[11px] font-bold border ${!(hasPre && hasPost) ? 'opacity-40 cursor-not-allowed' : ''}">${isEs ? 'Comparativa AP (Pre vs Post)' : 'AP Comparison (Pre vs Post)'}</button>
                        </div>
                        <div class="flex items-center gap-2 flex-wrap">
                            <span class="text-[10px] text-gray-400 font-bold uppercase">${isEs ? 'Límites:' : 'Limits:'}</span>
                            <select id="sp-rot-m-from" class="bg-gray-900 border border-gray-700 rounded px-1.5 py-0.5 text-[11px] text-white font-bold">${lvlOpts}</select>
                            <span class="text-gray-500">→</span>
                            <select id="sp-rot-m-to" class="bg-gray-900 border border-gray-700 rounded px-1.5 py-0.5 text-[11px] text-white font-bold">${lvlOpts}</select>
                            <label class="flex items-center gap-1 text-[10.5px] text-cyan-300 cursor-pointer select-none ml-1">
                                <input type="checkbox" id="sp-rot-m-col" ${state.showSpineColumn ? 'checked' : ''} class="accent-cyan-500 w-3.5 h-3.5">
                                <span>${isEs ? 'Columna' : 'Spine'}</span>
                            </label>
                            <label class="flex items-center gap-1 text-[10.5px] text-gray-300 cursor-pointer select-none">
                                <input type="checkbox" id="sp-rot-m-only" ${state.onlyMeasuredInChart ? 'checked' : ''} class="accent-cyan-500 w-3.5 h-3.5">
                                <span>${isEs ? 'Solo medidas' : 'Measured only'}</span>
                            </label>
                            <label class="flex items-center gap-1 text-[10.5px] text-emerald-300 cursor-pointer select-none">
                                <input type="checkbox" id="sp-rot-m-anon" checked class="accent-emerald-500 w-3.5 h-3.5">
                                <span>${isEs ? 'Anonimizar' : 'Anonymize'}</span>
                            </label>
                        </div>
                    </div>

                    <div class="p-3.5 overflow-y-auto space-y-3 flex-1">
                        <div id="sp-rot-kpi" class="grid grid-cols-1 sm:grid-cols-3 gap-2"></div>
                        <div class="bg-black border border-gray-800 rounded-xl p-2 flex justify-center">
                            <img id="sp-rot-preview-img" src="" alt="Axial Rotation Chart" class="max-w-full max-h-[54vh] object-contain rounded">
                        </div>
                        <div class="bg-gray-950/90 border border-gray-800 rounded-xl p-3">
                            <div class="text-[11px] font-bold text-cyan-400 uppercase mb-2">${isEs ? 'Detalle Individual por Vértebra (Dentro de los Límites Elegidos)' : 'Individual Vertebra Breakdown (Within Selected Limits)'}</div>
                            <div id="sp-rot-table-wrap" class="overflow-x-auto"></div>
                        </div>
                        <div id="sp-rot-status" class="text-[11px] text-emerald-300 min-h-[16px]"></div>
                    </div>

                    <div class="bg-gray-950 px-4 py-3 border-t border-gray-800 flex flex-wrap justify-end gap-2 shrink-0">
                        <button type="button" id="sp-rot-print" class="bg-emerald-700 hover:bg-emerald-600 text-white font-bold py-2 px-3.5 rounded-lg text-xs">🖨️ ${isEs ? 'Imprimir / PDF' : 'Print / PDF'}</button>
                        <button type="button" id="sp-rot-dl" class="bg-cyan-600 hover:bg-cyan-500 text-white font-bold py-2 px-4 rounded-lg text-xs">📸 ${isEs ? 'Guardar / Compartir Imagen HD (.png)' : 'Save / Share HD Image (.png)'}</button>
                    </div>
                </div>
            `;

            modal.addEventListener('click', () => modal.remove());
            document.body.appendChild(modal);

            document.getElementById('sp-rot-m-from').value = state.fromLevel;
            document.getElementById('sp-rot-m-to').value   = state.toLevel;

            let latestCanvas = null;

            const renderModalContent = () => {
                const bS = document.getElementById('sp-rot-mode-single');
                const bC = document.getElementById('sp-rot-mode-compare');
                bS.className = viewMode === 'single'
                    ? 'px-2.5 py-1 rounded text-[11px] font-bold border bg-cyan-600 text-white border-cyan-400'
                    : 'px-2.5 py-1 rounded text-[11px] font-semibold border bg-gray-800 text-gray-300 border-gray-700 hover:bg-gray-700';
                bC.className = viewMode === 'compare'
                    ? 'px-2.5 py-1 rounded text-[11px] font-bold border bg-cyan-600 text-white border-cyan-400'
                    : 'px-2.5 py-1 rounded text-[11px] font-semibold border bg-gray-800 text-gray-300 border-gray-700 ' + (bC.disabled ? 'opacity-40 cursor-not-allowed' : 'hover:bg-gray-700');

                const anon = document.getElementById('sp-rot-m-anon').checked;
                latestCanvas = buildExportCompositeCanvas(viewMode, anon);
                document.getElementById('sp-rot-preview-img').src = latestCanvas.toDataURL('image/jpeg', 0.90);

                const pMap = getStageRotMap('pre');
                const qMap = getStageRotMap('post');
                const lvls = getSelectedRangeLevels(pMap, qMap);

                const findApex = (mp) => {
                    let best = null;
                    lvls.forEach(l => {
                        if (mp[l] && (!best || mp[l].degAbs > best.degAbs)) best = { level: l, ...mp[l] };
                    });
                    return best;
                };

                const apexPre = findApex(pMap);
                const apexPost = findApex(qMap);

                let derotText = '-';
                if (apexPre && qMap[apexPre.level]) {
                    const postAtApex = qMap[apexPre.level];
                    const diffAbs = apexPre.degAbs - postAtApex.degAbs;
                    const pct = apexPre.degAbs > 0 ? Math.round((diffAbs / apexPre.degAbs) * 100) : 0;
                    derotText = `${apexPre.level}: ${apexPre.degAbs}° → ${postAtApex.degAbs}° (${pct}%)`;
                }

                document.getElementById('sp-rot-kpi').innerHTML = `
                    <div class="bg-gray-950 border border-gray-800 rounded-lg p-2.5">
                        <div class="text-[10px] text-gray-400 uppercase font-bold">${isEs ? 'Ápice Pre-Op' : 'Pre-Op Apex'}</div>
                        <div class="text-sm font-extrabold text-emerald-400 mt-0.5">${apexPre ? `${apexPre.level}: ${apexPre.signedDeg > 0 ? '+' : ''}${apexPre.signedDeg}° (G-${apexPre.gradeRoman})` : '-'}</div>
                    </div>
                    <div class="bg-gray-950 border border-gray-800 rounded-lg p-2.5">
                        <div class="text-[10px] text-gray-400 uppercase font-bold">${isEs ? 'Ápice Post-Op' : 'Post-Op Apex'}</div>
                        <div class="text-sm font-extrabold text-sky-400 mt-0.5">${apexPost ? `${apexPost.level}: ${apexPost.signedDeg > 0 ? '+' : ''}${apexPost.signedDeg}° (G-${apexPost.gradeRoman})` : '-'}</div>
                    </div>
                    <div class="bg-gray-950 border border-gray-800 rounded-lg p-2.5">
                        <div class="text-[10px] text-gray-400 uppercase font-bold">${isEs ? 'Desrotación Apical' : 'Apical Derotation'}</div>
                        <div class="text-sm font-extrabold text-amber-300 mt-0.5">${esc(derotText)}</div>
                    </div>
                `;

                const rows = lvls.filter(l => pMap[l] || qMap[l]).map(l => {
                    const a = pMap[l];
                    const b = qMap[l];
                    const fmtCell = (r) => {
                        if (!r) return '<span class="text-gray-600">-</span>';
                        const pal = GRADE_COLORS[r.gradeNum] || GRADE_COLORS[1];
                        const s = r.signedDeg > 0 ? `+${r.signedDeg}°` : `${r.signedDeg}°`;
                        return `<span style="color:${pal.text};font-weight:700">${s}</span> <span class="text-[10px] px-1.5 py-0.5 rounded" style="background:${pal.bg};color:${pal.text}">G-${r.gradeRoman}</span>`;
                    };
                    let deltaHtml = '<span class="text-gray-600">-</span>';
                    if (a && b) {
                        const imp = a.degAbs - b.degAbs;
                        const pct = a.degAbs > 0 ? Math.round((imp / a.degAbs) * 100) : 0;
                        const clr = imp >= 0 ? 'text-emerald-400' : 'text-rose-400';
                        deltaHtml = `<span class="${clr} font-bold">${imp >= 0 ? '-' : '+'}${Math.abs(imp)}° (${pct}%)</span>`;
                    }
                    const isApexRow = (apexPre && apexPre.level === l && apexPre.degAbs >= 5);
                    return `<tr class="border-b border-gray-800/80 ${isApexRow ? 'bg-cyan-950/35' : ''}">
                        <td class="py-1.5 px-2 font-bold ${isApexRow ? 'text-amber-300' : 'text-white'}">${l}${isApexRow ? ' ★' : ''}</td>
                        <td class="py-1.5 px-2">${fmtCell(a)}</td>
                        <td class="py-1.5 px-2">${fmtCell(b)}</td>
                        <td class="py-1.5 px-2">${deltaHtml}</td>
                    </tr>`;
                });

                const tblWrap = document.getElementById('sp-rot-table-wrap');
                if (!rows.length) {
                    tblWrap.innerHTML = `<div class="text-gray-500 italic py-2">${isEs ? 'Aún no hay vértebras medidas dentro de este rango.' : 'No vertebrae measured within this range yet.'}</div>`;
                } else {
                    tblWrap.innerHTML = `
                        <table class="w-full text-left border-collapse text-[11px]">
                            <thead>
                                <tr class="bg-gray-900 text-gray-400 uppercase text-[10px] border-b border-gray-700">
                                    <th class="py-1.5 px-2">${isEs ? 'Vértebra' : 'Level'}</th>
                                    <th class="py-1.5 px-2">Pre-Op (° • N-M)</th>
                                    <th class="py-1.5 px-2">Post-Op (° • N-M)</th>
                                    <th class="py-1.5 px-2">${isEs ? 'Desrotación' : 'Derotation'}</th>
                                </tr>
                            </thead>
                            <tbody>${rows.join('')}</tbody>
                        </table>
                    `;
                }
            };

            document.getElementById('sp-rot-close').onclick = () => modal.remove();
            document.getElementById('sp-rot-mode-single').onclick = () => { viewMode = 'single'; renderModalContent(); };
            document.getElementById('sp-rot-mode-compare').onclick = () => {
                if (hasPre && hasPost) { viewMode = 'compare'; renderModalContent(); }
            };
            document.getElementById('sp-rot-m-from').onchange = function() {
                state.fromLevel = this.value;
                const sF = document.getElementById('rot-from-sel'); if (sF) sF.value = state.fromLevel;
                renderModalContent();
                updateLiveChartPanel();
            };
            document.getElementById('sp-rot-m-to').onchange = function() {
                state.toLevel = this.value;
                const sT = document.getElementById('rot-to-sel'); if (sT) sT.value = state.toLevel;
                renderModalContent();
                updateLiveChartPanel();
            };
            document.getElementById('sp-rot-m-col').onchange = function() {
                state.showSpineColumn = !!this.checked;
                renderModalContent();
                updateLiveChartPanel();
            };
            document.getElementById('sp-rot-m-only').onchange = function() {
                state.onlyMeasuredInChart = !!this.checked;
                renderModalContent();
                updateLiveChartPanel();
            };
            document.getElementById('sp-rot-m-anon').onchange = renderModalContent;

            document.getElementById('sp-rot-dl').onclick = () => {
                if (!latestCanvas) return;
                const anon = document.getElementById('sp-rot-m-anon').checked;
                const fname = `SpinePlan_AxialRotation_${anon ? 'Clean' : 'Case'}_${state.fromLevel}-${state.toLevel}.png`;
                latestCanvas.toBlob(async (blob) => {
                    if (!blob) return;
                    if (isMobile() && navigator.share) {
                        try {
                            const file = new File([blob], fname, { type: 'image/png' });
                            if (!navigator.canShare || navigator.canShare({ files: [file] })) {
                                await navigator.share({ title: fname, files: [file] });
                                document.getElementById('sp-rot-status').innerText = isEs ? '✅ Imagen HD compartida/guardada.' : '✅ HD image shared/saved.';
                                return;
                            }
                        } catch (e) {
                            if (e && e.name === 'AbortError') return;
                        }
                    }
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = fname;
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    setTimeout(() => URL.revokeObjectURL(url), 10000);
                    document.getElementById('sp-rot-status').innerText = isEs ? '✅ Imagen HD descargada.' : '✅ HD image downloaded.';
                }, 'image/png');
            };

            document.getElementById('sp-rot-print').onclick = () => {
                if (!latestCanvas) return;
                const imgData = latestCanvas.toDataURL('image/jpeg', 0.94);
                const tblHtml = document.getElementById('sp-rot-table-wrap').innerHTML;
                const w = window.open('', '_blank');
                if (!w) { alert(isEs ? 'Permite ventanas emergentes para imprimir.' : 'Allow pop-ups to print.'); return; }
                w.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>SpinePlan Axial Rotation</title>
                <style>
                    @page { size: letter portrait; margin: 10mm; }
                    * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                    body { font-family: 'Segoe UI', Arial, sans-serif; margin: 0; background: #fff; color: #0f172a; }
                    .no-print { text-align: center; padding: 10px; background: #0f172a; margin-bottom: 10px; }
                    .btn { background: #0284c7; color: #fff; border: none; padding: 8px 18px; border-radius: 6px; font-weight: bold; cursor: pointer; }
                    img { width: 100%; max-height: 70vh; object-fit: contain; border-radius: 8px; background: #020617; }
                    table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 11px; }
                    th, td { border: 1px solid #cbd5e1; padding: 5px 8px; text-align: left; }
                    th { background: #0f172a; color: #fff; }
                    @media print { .no-print { display: none !important; } }
                </style></head><body>
                <div class="no-print"><button class="btn" onclick="window.print()">🖨️ ${isEs ? 'Imprimir / Guardar PDF' : 'Print / Save PDF'}</button></div>
                <img src="${imgData}">
                <div style="margin-top:10px">${tblHtml}</div>
                </body></html>`);
                w.document.close();
            };

            renderModalContent();
        }

        // ====================================================================
        // 6. TARJETA LATERAL 7D (SINCRONIZADA EN AMBOS SENTIDOS CON EL PANEL FLOTANTE)
        // ====================================================================
        function refreshRotationCardUI() {
            const rots = getRotMeasurements();
            const measuredSet = new Set(rots.map(r => r.level));

            const lvlSel = document.getElementById('rot-lvl-sel');
            if (lvlSel) {
                Array.from(lvlSel.options).forEach(opt => {
                    const lv = opt.value;
                    opt.text = measuredSet.has(lv) ? `${lv} ✓` : lv;
                });
                lvlSel.value = state.selectedLevel;
            }

            const btnStart = document.getElementById('btn-rot-start');
            if (btnStart) {
                if (state.placing) {
                    btnStart.innerText = tr('rot_btn_cancel', '❌ Cancel');
                    btnStart.className = 'w-full border border-rose-500 bg-rose-700/80 hover:bg-rose-600 rounded px-2 py-2 text-xs text-white font-bold';
                } else {
                    btnStart.innerText = `${tr('rot_btn_start', '🌀 Measure')} (${state.selectedLevel})`;
                    btnStart.className = 'tool-btn w-full border border-cyan-500/80 bg-cyan-950/40 rounded px-2 py-2 text-xs text-cyan-200 hover:bg-cyan-800/60 font-bold';
                }
            }

            const sF = document.getElementById('rot-from-sel');
            const sT = document.getElementById('rot-to-sel');
            if (sF) sF.value = state.fromLevel;
            if (sT) sT.value = state.toLevel;

            const isEs = isEsLang();
            const listEl = document.getElementById('rot-measured-list');
            if (listEl) {
                if (!rots.length) {
                    listEl.innerHTML = `<div class="text-[10px] text-gray-500 italic">${esc(tr('rot_none', 'Mark both borders (any order), then the medial pedicle.'))}</div>`;
                } else {
                    listEl.innerHTML = rots.map(m => {
                        const calc = computeAxialRotation(m.points, m.originSide || 'auto', state.invertSign);
                        if (!calc) return '';
                        const pal = GRADE_COLORS[calc.gradeNum] || GRADE_COLORS[1];
                        const signTxt = calc.signedDeg > 0 ? `+${calc.signedDeg}°` : `${calc.signedDeg}°`;
                        const isSel = m.id === state.selectedId;
                        const flipTitle = isEs
                            ? 'Cambiar pared de origen (útil en Grado IV si el pedículo cruzó la línea media)'
                            : 'Flip origin wall (useful for Grade IV if pedicle crossed midline)';
                        return `
                            <div data-rot-row="${m.id}" class="flex items-center justify-between gap-1 px-2 py-1 rounded border ${isSel ? 'border-amber-400 bg-gray-800' : 'border-gray-800 bg-gray-900/70'} cursor-pointer">
                                <div class="flex items-center gap-1.5">
                                    <span class="font-bold text-white text-[11px] w-7">${m.level}</span>
                                    <span class="font-extrabold text-[11px]" style="color:${pal.text}">${signTxt}</span>
                                    <span class="text-[9.5px] px-1.5 py-0.2 rounded font-bold" style="background:${pal.bg};color:${pal.text}">G-${calc.gradeRoman}</span>
                                </div>
                                <div class="flex items-center gap-1">
                                    <button type="button" data-rot-flip="${m.id}" class="bg-gray-800 hover:bg-cyan-700 text-cyan-300 hover:text-white border border-gray-700 rounded px-1 py-0.2 text-[10px] font-bold" title="${esc(flipTitle)}">⇄</button>
                                    <button type="button" data-rot-del="${m.id}" class="text-gray-400 hover:text-rose-400 font-bold px-1 text-xs" title="Delete">&times;</button>
                                </div>
                            </div>
                        `;
                    }).join('');

                    listEl.querySelectorAll('[data-rot-row]').forEach(row => {
                        row.onclick = () => {
                            const id = Number(row.getAttribute('data-rot-row'));
                            const item = rots.find(x => x.id === id);
                            if (item) {
                                state.selectedId = item.id;
                                state.selectedLevel = item.level;
                                refreshRotationCardUI();
                                if (state.livePanelOpen) updateLiveChartPanel();
                                if (typeof draw === 'function') draw();
                            }
                        };
                    });

                    listEl.querySelectorAll('[data-rot-flip]').forEach(btn => {
                        btn.onclick = (e) => {
                            e.stopPropagation();
                            flipVertebraOriginById(Number(btn.getAttribute('data-rot-flip')));
                        };
                    });

                    listEl.querySelectorAll('[data-rot-del]').forEach(btn => {
                        btn.onclick = (e) => {
                            e.stopPropagation();
                            deleteVertebraById(Number(btn.getAttribute('data-rot-del')));
                        };
                    });
                }
            }
        }

        function startOrCancelRotationPlacement() {
            if (state.placing) {
                state.placing = false;
                state.tempPoints = [];
                state.hoverPt = null;
                if (typeof deactivateTool === 'function') deactivateTool();
                refreshRotationCardUI();
                if (state.livePanelOpen) updateLiveChartPanel();
                if (typeof draw === 'function') draw();
                return;
            }
            if (typeof bgImage === 'undefined' || !bgImage) {
                if (typeof updateStatus === 'function') {
                    updateStatus(isEsLang() ? '⚠️ Carga una radiografía AP primero.' : '⚠️ Load an AP X-Ray first.', true);
                }
                return;
            }

            state.placing = true;
            state.tempPoints = [];
            state.hoverPt = null;
            if (typeof activateTool === 'function') {
                activateTool('axial_rot', `Rot ${state.selectedLevel}`, state.selectedLevel);
            }

            // Cerrar menú lateral en móvil/tablet y mantener el panel flotante visible en pantalla
            closeMobileSidebarSafe();
            openOrToggleLiveChartPanel(true);

            refreshRotationCardUI();
            updateLiveChartPanel();

            if (typeof updateStatus === 'function') {
                updateStatus(isEsLang()
                    ? `🌀 ${state.selectedLevel} — Paso 1/3: Toca un BORDE LATERAL del cuerpo vertebral (el orden Izq/Der no importa).`
                    : `🌀 ${state.selectedLevel} — Step 1/3: Tap either LATERAL BORDER of the vertebral body (L/R order does not matter).`);
            }
        }

        function handleRotationClickPoint(logX, logY) {
            const now = Date.now();
            if (now - lastTapTs < 200) return;
            lastTapTs = now;

            state.tempPoints.push({ x: logX, y: logY });
            const n = state.tempPoints.length;

            if (n === 1) {
                if (typeof updateStatus === 'function') {
                    updateStatus(isEsLang()
                        ? `🌀 ${state.selectedLevel} — Paso 2/3: Toca el BORDE LATERAL OPUESTO de ${state.selectedLevel}.`
                        : `🌀 ${state.selectedLevel} — Step 2/3: Tap the OPPOSITE LATERAL BORDER of ${state.selectedLevel}.`);
                }
                if (state.livePanelOpen) updateLiveChartPanel();
                if (typeof draw === 'function') draw();
            } else if (n === 2) {
                if (typeof updateStatus === 'function') {
                    updateStatus(isEsLang()
                        ? `🌀 ${state.selectedLevel} — Paso 3/3: Toca el CENTRO DEL PEDÍCULO visible (el que se desplaza hacia el centro).`
                        : `🌀 ${state.selectedLevel} — Step 3/3: Tap the CENTER OF THE VISIBLE PEDICLE (the one shifting toward the center).`);
                }
                if (state.livePanelOpen) updateLiveChartPanel();
                if (typeof draw === 'function') draw();
            } else if (n === 3) {
                const pts = state.tempPoints.map(p => ({ x: p.x, y: p.y }));
                const calc = computeAxialRotation(pts, 'auto', state.invertSign);
                if (!calc) {
                    state.tempPoints = [];
                    return;
                }

                measurements = measurements.filter(m => !(m.type === 'axial_rot' && m.level === state.selectedLevel));

                const sc = (typeof baseScale !== 'undefined' && typeof zoomScale !== 'undefined') ? (baseScale * zoomScale) : 1;
                const outSide = (calc.originSide === 'left') ? -1 : 1;
                const newItem = {
                    id: Date.now() + Math.floor(Math.random() * 1000),
                    type: 'axial_rot',
                    level: state.selectedLevel,
                    originSide: 'auto',
                    points: pts,
                    textPos: {
                        x: calc.pOrigin.x + outSide * (outSide < 0 ? 128 / sc : 16 / sc),
                        y: calc.pOrigin.y
                    }
                };
                measurements.push(newItem);
                if (typeof stageData !== 'undefined' && stageData[currentStage]) stageData[currentStage].measurements = measurements;

                state.selectedId = newItem.id;
                state.placing = false;
                state.tempPoints = [];
                state.hoverPt = null;
                if (typeof deactivateTool === 'function') deactivateTool();

                const rots = getRotMeasurements();
                if (rots.length === 1) {
                    state.fromLevel = newItem.level;
                    state.toLevel = newItem.level;
                } else if (rots.length > 1) {
                    const idxNew = ALL_LEVELS.indexOf(newItem.level);
                    const idxFrom = ALL_LEVELS.indexOf(state.fromLevel);
                    const idxTo = ALL_LEVELS.indexOf(state.toLevel);
                    if (idxNew < idxFrom) state.fromLevel = newItem.level;
                    if (idxNew > idxTo) state.toLevel = newItem.level;
                }

                // Asegurar panel flotante abierto (muestra la gráfica de inmediato en celular, tablet y PC)
                if (!state.livePanelOpen) {
                    openOrToggleLiveChartPanel(true);
                } else {
                    updateLiveChartPanel();
                }

                refreshRotationCardUI();
                if (typeof draw === 'function') draw();

                const sTxt = calc.signedDeg > 0 ? `+${calc.signedDeg}°` : `${calc.signedDeg}°`;
                if (typeof updateStatus === 'function') {
                    updateStatus(isEsLang()
                        ? `✅ ${newItem.level}: ${sTxt} (G-${calc.gradeRoman}). Cambia de vértebra con ▲/▼ o la lista en el recuadro flotante y toca Medir.`
                        : `✅ ${newItem.level}: ${sTxt} (G-${calc.gradeRoman}). Pick the next vertebra with ▲/▼ or dropdown in the floating panel and tap Measure.`);
                }
            }
        }

        function injectRotationCard() {
            const old = document.getElementById('sp-rot-card');
            if (old) old.remove();
            const rsHeader = document.querySelector('[data-i18n="mod_7"]');
            if (!rsHeader || !rsHeader.parentElement || !rsHeader.parentElement.parentNode) return;

            const lvlOpts = ALL_LEVELS.map(l => `<option value="${l}">${l}</option>`).join('');

            const card = document.createElement('div');
            card.id = 'sp-rot-card';
            card.className = 'border border-cyan-700/80 rounded-lg overflow-hidden';
            card.innerHTML = `
                <div class="bg-cyan-900/35 px-3 py-2 text-sm font-semibold text-cyan-300" data-i18n="mod_7d_rot">7D. Axial Rotation (Nash-Moe / Raimondi)</div>
                <div class="p-3 bg-gray-900/50 space-y-2">
                    <span class="text-[10px] text-gray-400 uppercase tracking-wider block" data-i18n="rot_sub">Any Edge Order (L↔R) + Most Medial Pedicle</span>

                    <div class="flex items-center justify-between gap-1.5 bg-gray-950/80 border border-gray-800 rounded-lg px-2 py-1.5">
                        <span class="text-[11px] text-gray-300 font-semibold" data-i18n="rot_lvl_pick">Vertebra to measure:</span>
                        <div class="flex items-center gap-1">
                            <button type="button" id="rot-lvl-prev" class="bg-gray-800 hover:bg-gray-700 text-cyan-200 border border-gray-700 rounded px-1.5 py-1 text-[10px] font-bold leading-none">▲</button>
                            <select id="rot-lvl-sel" class="bg-gray-900 border border-cyan-600/70 rounded px-2 py-1 text-xs text-cyan-200 font-extrabold outline-none">${lvlOpts}</select>
                            <button type="button" id="rot-lvl-next" class="bg-gray-800 hover:bg-gray-700 text-cyan-200 border border-gray-700 rounded px-1.5 py-1 text-[10px] font-bold leading-none">▼</button>
                        </div>
                    </div>

                    <button type="button" id="btn-rot-start" class="tool-btn w-full border border-cyan-500/80 bg-cyan-950/40 rounded px-2 py-2 text-xs text-cyan-200 hover:bg-cyan-800/60 font-bold" data-i18n="rot_btn_start">🌀 Measure Vertebra (3 Clicks)</button>

                    <button type="button" id="btn-rot-chart" class="w-full border border-sky-500 bg-sky-600/25 hover:bg-sky-600 text-sky-200 hover:text-white rounded px-2 py-2 text-xs font-bold transition-colors shadow-lg" data-i18n="rot_btn_chart">📊 Spine & Rotation Panel (On Screen)</button>

                    <button type="button" id="btn-rot-export" class="w-full border border-emerald-600/70 bg-emerald-950/40 hover:bg-emerald-700 text-emerald-200 hover:text-white rounded px-2 py-1.5 text-[11px] font-bold transition-colors" data-i18n="rot_btn_export">📸 Export / Print AP Comparison</button>

                    <div class="bg-gray-950/80 border border-gray-800 rounded-lg p-2 space-y-1.5">
                        <div class="flex items-center justify-between gap-1">
                            <span class="text-[10px] text-gray-400 font-bold uppercase" data-i18n="rot_lim_lbl">Chart Limits:</span>
                            <div class="flex items-center gap-1">
                                <select id="rot-from-sel" class="bg-gray-900 border border-gray-700 rounded px-1.5 py-0.5 text-[10.5px] text-white font-bold">${lvlOpts}</select>
                                <span class="text-gray-500 text-[10px]">→</span>
                                <select id="rot-to-sel" class="bg-gray-900 border border-gray-700 rounded px-1.5 py-0.5 text-[10.5px] text-white font-bold">${lvlOpts}</select>
                            </div>
                        </div>

                        <div class="flex items-center justify-between gap-2 text-[10px] text-gray-300 pt-0.5">
                            <label class="flex items-center gap-1 cursor-pointer select-none">
                                <input type="checkbox" id="rot-chk-guides" checked class="accent-cyan-500 w-3.5 h-3.5">
                                <span data-i18n="rot_guides">Nash-Moe guides</span>
                            </label>
                            <label class="flex items-center gap-1 cursor-pointer select-none">
                                <input type="checkbox" id="rot-chk-labels" checked class="accent-cyan-500 w-3.5 h-3.5">
                                <span data-i18n="rot_labels">Labels</span>
                            </label>
                        </div>

                        <div class="flex items-center justify-between gap-1.5 pt-0.5">
                            <button type="button" id="rot-btn-invert" data-i18n="rot_invert" class="flex-1 bg-gray-800 hover:bg-gray-700 text-cyan-300 border border-gray-700 rounded px-2 py-1 text-[10px] font-bold">⇄ Flip Global L/R</button>
                            <button type="button" id="rot-btn-clear" data-i18n="rot_clear" class="bg-red-900/60 hover:bg-red-700 text-red-200 border border-red-800 rounded px-2 py-1 text-[10px] font-bold">Clear All</button>
                        </div>
                    </div>

                    <div id="rot-measured-list" class="space-y-1 max-h-40 overflow-y-auto pr-0.5"></div>
                </div>
            `;

            rsHeader.parentElement.parentNode.insertBefore(card, rsHeader.parentElement);

            document.getElementById('rot-lvl-prev').onclick = () => stepSelectedLevel(-1);
            document.getElementById('rot-lvl-next').onclick = () => stepSelectedLevel(1);
            document.getElementById('rot-lvl-sel').onchange = function() { setSelectedLevel(this.value); };
            document.getElementById('btn-rot-start').onclick = startOrCancelRotationPlacement;
            document.getElementById('btn-rot-chart').onclick = () => openOrToggleLiveChartPanel(false);
            document.getElementById('btn-rot-export').onclick = openAxialRotationModal;
            document.getElementById('rot-from-sel').onchange = function() { state.fromLevel = this.value; updateLiveChartPanel(); };
            document.getElementById('rot-to-sel').onchange = function() { state.toLevel = this.value; updateLiveChartPanel(); };
            document.getElementById('rot-chk-guides').onchange = function() {
                state.showGuides = !!this.checked;
                if (typeof draw === 'function') draw();
            };
            document.getElementById('rot-chk-labels').onchange = function() {
                state.showLabels = !!this.checked;
                if (typeof draw === 'function') draw();
            };
            document.getElementById('rot-btn-invert').onclick = () => {
                state.invertSign = !state.invertSign;
                refreshRotationCardUI();
                if (typeof draw === 'function') draw();
                updateLiveChartPanel();
            };
            document.getElementById('rot-btn-clear').onclick = () => {
                measurements = measurements.filter(m => m.type !== 'axial_rot');
                if (typeof stageData !== 'undefined' && stageData[currentStage]) stageData[currentStage].measurements = measurements;
                state.selectedId = null;
                refreshRotationCardUI();
                if (typeof draw === 'function') draw();
                updateLiveChartPanel();
            };

            refreshRotationCardUI();
        }

        // ====================================================================
        // 7. ENGANCHES CON DRAW, EXPORT, HIT-TEST Y EVENTOS MOUSE / TÁCTIL
        // ====================================================================
        if (typeof draw === 'function') {
            const prevDraw = draw;
            draw = function() {
                prevDraw.apply(this, arguments);
                if (typeof bgImage !== 'undefined' && bgImage) {
                    const sc = baseScale * zoomScale;
                    ctx.save(); ctx.translate(panX, panY); ctx.scale(sc, sc);
                    drawAllAxialRotations(ctx, measurements, sc);
                    ctx.restore();
                }
                refreshRotationCardUI();
                if (state.livePanelOpen) updateLiveChartPanel();
            };
        }

        if (typeof renderStageOnContext === 'function') {
            const prevRender = renderStageOnContext;
            renderStageOnContext = function(cCtx, sData, panXVal, panYVal, sc) {
                const res = prevRender.apply(this, arguments);
                if (sData && sData.bgImage && sData.measurements) {
                    cCtx.save(); cCtx.translate(panXVal, panYVal); cCtx.scale(sc, sc);
                    drawAllAxialRotations(cCtx, sData.measurements, sc);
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
                const rots = getRotMeasurements();
                for (let i = rots.length - 1; i >= 0; i--) {
                    const m = rots[i];
                    if (state.showLabels && m.textPos) {
                        if (x >= m.textPos.x - 6 / sc && x <= m.textPos.x + 135 / sc && y >= m.textPos.y - 12 / sc && y <= m.textPos.y + 12 / sc) {
                            state.selectedId = m.id;
                            state.selectedLevel = m.level;
                            return { type: 'text', item: m };
                        }
                    }
                    for (let j = 0; j < m.points.length; j++) {
                        if (Math.hypot(x - m.points[j].x, y - m.points[j].y) < r) {
                            state.selectedId = m.id;
                            state.selectedLevel = m.level;
                            return { type: 'point', item: m, index: j };
                        }
                    }
                }
                return prevHit.apply(this, arguments);
            };
        }

        if (typeof canvas !== 'undefined' && canvas) {
            let rotClickStart = null;

            canvas.addEventListener('mousedown', function(e) {
                if (e.button !== 0 || !bgImage) return;
                if (state.placing && activeTool === 'axial_rot') {
                    const pos = getLogicalPos(e);
                    rotClickStart = { x: e.clientX, y: e.clientY, logX: pos.x, logY: pos.y };
                }
            }, true);

            canvas.addEventListener('mousemove', function(e) {
                if (!bgImage || !state.placing || activeTool !== 'axial_rot') return;
                state.hoverPt = getLogicalPos(e);
                draw();
            }, true);

            canvas.addEventListener('mouseup', function(e) {
                if (!rotClickStart) return;
                const start = rotClickStart;
                rotClickStart = null;
                if (state.placing && activeTool === 'axial_rot' && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 12) {
                    handleRotationClickPoint(start.logX, start.logY);
                }
            }, true);

            canvas.addEventListener('touchstart', function(e) {
                if (!bgImage || e.touches.length !== 1) return;
                if (state.placing && activeTool === 'axial_rot') {
                    const t0 = e.touches[0];
                    const pos = getLogicalPos(t0);
                    rotClickStart = { x: t0.clientX, y: t0.clientY, logX: pos.x, logY: pos.y };
                }
            }, { passive: true });

            canvas.addEventListener('touchend', function(e) {
                if (!rotClickStart) return;
                const start = rotClickStart;
                rotClickStart = null;
                const t0 = (e.changedTouches && e.changedTouches[0]) ? e.changedTouches[0] : null;
                if (t0 && state.placing && activeTool === 'axial_rot' && Math.hypot(t0.clientX - start.x, t0.clientY - start.y) < 16) {
                    handleRotationClickPoint(start.logX, start.logY);
                }
            }, { passive: true });
        }

        if (typeof deactivateTool === 'function') {
            const prevDeact = deactivateTool;
            deactivateTool = function() {
                state.placing = false;
                state.tempPoints = [];
                state.hoverPt = null;
                const r = prevDeact.apply(this, arguments);
                refreshRotationCardUI();
                if (state.livePanelOpen) updateLiveChartPanel();
                return r;
            };
        }

        if (typeof switchStage === 'function') {
            const prevSwitch = switchStage;
            switchStage = function() {
                state.placing = false;
                state.tempPoints = [];
                state.selectedId = null;
                const r = prevSwitch.apply(this, arguments);
                refreshRotationCardUI();
                if (state.livePanelOpen) updateLiveChartPanel();
                return r;
            };
        }

        if (typeof setLanguage === 'function') {
            const prevLang = setLanguage;
            setLanguage = function(lang) {
                const r = prevLang.apply(this, arguments);
                refreshRotationCardUI();
                if (state.livePanelOpen) updateLiveChartPanel();
                return r;
            };
        }

        injectRotationCard();
        if (typeof setLanguage === 'function' && typeof currentLang === 'string') {
            setLanguage(currentLang);
        }
    } catch (err) {
        console.warn('Módulo rotacion_axial V4:', err);
    }
})();
