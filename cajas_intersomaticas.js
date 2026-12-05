// ============================================================================
// MÓDULO INDEPENDIENTE V2 (cajas_intersomaticas.js): CAJAS INTERSOMÁTICAS PRO
// - Escala anatómica realista para placas de columna completa (y ajuste fino 0.5x–1.5x)
// - Abordajes: ALIF, TLIF / PLIF, XLIF / OLIF y ACDF (Vista Lateral y AP)
// - Materiales: Titanio Poroso 3D y PEEK con pines radiopacos de tantalio
// - Corrección angular segmentaria SUAVE y LOCAL (0%–100%): lordotiza solo el segmento
//   lumbar adyacente con atenuación progresiva, SIN corte brusco ni deformar el tórax
// ============================================================================

(function() {
    try {
        const APPROACH_PRESETS = {
            TLIF: {
                latLenMm: 24, apWidthMm: 20, heightMm: 9, angleDeg: 8,
                gainFactor: 0.60, region: 'lumbar',
                angles: [0, 4, 8, 12],
                defLevel: 'L4-L5'
            },
            ALIF: {
                latLenMm: 30, apWidthMm: 34, heightMm: 12, angleDeg: 15,
                gainFactor: 0.80, region: 'lumbar',
                angles: [8, 12, 15, 20],
                defLevel: 'L5-S1'
            },
            XLIF: {
                latLenMm: 20, apWidthMm: 42, heightMm: 10, angleDeg: 10,
                gainFactor: 0.70, region: 'lumbar',
                angles: [6, 10, 12, 15],
                defLevel: 'L3-L4'
            },
            ACDF: {
                latLenMm: 13, apWidthMm: 15, heightMm: 6, angleDeg: 7,
                gainFactor: 0.72, region: 'cervical',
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
            scaleMul: 1.0,          // Multiplicador visual fino (0.5x a 1.5x)
            dir: 1,                 // 1 = anterior derecha, -1 = anterior izquierda (en lateral)
            showLabels: true,
            simPct: 0,              // 0–100% simulación visual segmentaria suave
            placing: false,
            selectedId: null
        };

        let cageDragOffset = { dx: 0, dy: 0 };
        let lastPlaceTs = 0;

        if (typeof I18N !== 'undefined') {
            Object.assign(I18N.en, {
                mod_7c_cage: "7C. Interbody Cages (ALIF / TLIF / XLIF)",
                cage_sub: "Compact Anatomy & Smooth Segmental Lordosis",
                cage_btn_lat: "🧱 Place Cage (Lateral)",
                cage_btn_ap: "🧱 Place Cage (AP)",
                cage_btn_stop: "✅ Stop Placing",
                cage_mat_ti: "3D Titanium",
                cage_mat_peek: "PEEK (Markers)",
                cage_lvl_lbl: "Disc Level:",
                cage_ang_lbl: "Lordosis (°):",
                cage_h_lbl: "Height:",
                cage_w_lbl: "Depth / Width:",
                cage_scale_lbl: "Visual Size:",
                cage_rot_lbl: "Tilt / Rotation:",
                cage_lbl_chk: "Show labels",
                cage_proj_hdr: "Segmental Lordosis Simulation",
                cage_sim_lbl: "Local Lumbar Bend:",
                cage_sim_on: "✨ Sim: ON",
                cage_sim_off: "✨ Sim: OFF",
                cage_proj_note: "Smooth local lumbar correction (no harsh osteotomy cut)",
                cage_del_one: "🗑️ Delete",
                cage_del_all: "Clear All"
            });
            Object.assign(I18N.es, {
                mod_7c_cage: "7C. Cajas Intersomáticas (ALIF / TLIF / XLIF)",
                cage_sub: "Tamaño Compacto y Corrección Segmentaria Suave",
                cage_btn_lat: "🧱 Colocar Caja (Lateral)",
                cage_btn_ap: "🧱 Colocar Caja (AP)",
                cage_btn_stop: "✅ Terminar Colocación",
                cage_mat_ti: "Titanio 3D",
                cage_mat_peek: "PEEK (Pines Rx)",
                cage_lvl_lbl: "Nivel Discal:",
                cage_ang_lbl: "Lordosis (°):",
                cage_h_lbl: "Altura:",
                cage_w_lbl: "Profund. / Ancho:",
                cage_scale_lbl: "Tamaño visual:",
                cage_rot_lbl: "Inclinación:",
                cage_lbl_chk: "Mostrar etiquetas",
                cage_proj_hdr: "Simulación de Corrección Segmentaria",
                cage_sim_lbl: "Lordosis Lumbar Local:",
                cage_sim_on: "✨ Sim: SÍ",
                cage_sim_off: "✨ Sim: NO",
                cage_proj_note: "Corrección lumbar local suave (sin corte brusco de osteotomía)",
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

        function getCages(measList) {
            const list = measList || (typeof measurements !== 'undefined' ? measurements : []);
            return Array.isArray(list) ? list.filter(m => m && m.type === 'cage') : [];
        }

        function getSelectedCage() {
            const list = getCages();
            if (!list.length) return null;
            return list.find(c => c.id === state.selectedId) || null;
        }

        // Escala anatómica realista: calibrada en cm o proporcional a columna completa (~920 mm)
        function mmToPx(mm, stageCm, scaleMul, refHeightFallback) {
            const mul = (typeof scaleMul === 'number' && scaleMul > 0) ? scaleMul : 1.0;
            if (stageCm && stageCm > 0) {
                return ((mm / 10) / stageCm) * mul;
            }
            const imgH = (typeof bgImage !== 'undefined' && bgImage && bgImage.height) ? bgImage.height : (refHeightFallback || 1200);
            const pxPerMm = imgH / 920; // Proporción realista para espinografía / columna completa
            return mm * pxPerMm * mul;
        }

        // ====================================================================
        // 1. CINEMÁTICA SEGMENTARIA SUAVE (SOLO SEGMENTO LUMBAR, SIN CORTE BRUSCO)
        // ====================================================================
        function getSegmentalShiftAtY(y, imgH, latCages, excludeId) {
            if (!latCages || !latCages.length || !state.simPct) return 0;
            const alpha = state.simPct / 100;
            const decayPx = Math.max(40, (imgH || 1200) * 0.115); // Atenuación progresiva (~2.5 vértebras lumbares)
            let totalDx = 0;

            latCages.forEach(c => {
                if (excludeId && c.id === excludeId) return;
                if (y >= c.y) return;
                const preset = APPROACH_PRESETS[c.approach] || APPROACH_PRESETS.TLIF;
                const netDeg = (Number(c.angleDeg) || 0) * preset.gainFactor * alpha;
                if (netDeg <= 0.1) return;
                const netRad = (netDeg * Math.PI) / 180;
                const dir = c.dir || 1;
                const s = c.y - y;
                // Desplazamiento posterior suave que nace en el disco y se amortigua sobre la columna lumbar
                totalDx += -dir * Math.tan(netRad) * decayPx * (1 - Math.exp(-s / decayPx));
            });

            return totalDx;
        }

        function getCageVisualCenter(cage, allCages, imgH) {
            if (!state.simPct || cage.view === 'ap') return { x: cage.x, y: cage.y };
            const latCages = (allCages || getCages()).filter(c => c.view !== 'ap' && (Number(c.angleDeg) || 0) > 0);
            const dx = getSegmentalShiftAtY(cage.y, imgH, latCages, cage.id);
            return { x: cage.x + dx, y: cage.y };
        }

        // Interceptar drawImage solo en vista lateral cuando la simulación segmentaria está activa (> 0%)
        const prevCageDrawImage = CanvasRenderingContext2D.prototype.drawImage;
        CanvasRenderingContext2D.prototype.drawImage = function(img, x, y) {
            if (
                arguments.length === 3 && x === 0 && y === 0 &&
                typeof bgImage !== 'undefined' && img === bgImage &&
                typeof ctx !== 'undefined' && this === ctx &&
                state.simPct > 0 && !window.ostSimActive && !window.coronalCorrPct
            ) {
                const latCages = getCages(measurements).filter(c => c.view !== 'ap' && (Number(c.angleDeg) || 0) > 0);
                if (latCages.length > 0) {
                    const strips = 96;
                    const stripH = img.height / strips;
                    for (let i = 0; i < strips; i++) {
                        const sy = i * stripH;
                        const midY = sy + stripH / 2;
                        const dx = getSegmentalShiftAtY(midY, img.height, latCages, null);
                        prevCageDrawImage.call(this, img, 0, sy, img.width, stripH + 1.4, dx, sy, img.width, stripH + 1.4);
                    }
                    return;
                }
            }
            return prevCageDrawImage.apply(this, arguments);
        };

        // ====================================================================
        // 2. CÁLCULO BIOMECÁNICO SEGMENTARIO (NÚMEROS PRE → PROYECTADO)
        // ====================================================================
        function computeSegmentalProjection(measList) {
            const cages = getCages(measList);
            const factorSim = state.simPct > 0 ? (state.simPct / 100) : 1;
            let totalNominalLumbar = 0;
            let totalNetL1S1 = 0;
            let totalNetL4S1 = 0;
            let totalNominalCerv = 0;
            let totalNetCerv = 0;

            cages.forEach(c => {
                const preset = APPROACH_PRESETS[c.approach] || APPROACH_PRESETS.TLIF;
                const ang = Number(c.angleDeg) || 0;
                const net = ang * preset.gainFactor * factorSim;
                const lvl = String(c.level || '').toUpperCase();

                if (c.approach === 'ACDF' || lvl.startsWith('C')) {
                    totalNominalCerv += ang;
                    totalNetCerv += net;
                } else {
                    totalNominalLumbar += ang;
                    totalNetL1S1 += net;
                    if (lvl === 'L4-L5' || lvl === 'L5-S1') {
                        totalNetL4S1 += net;
                    }
                }
            });

            const res = (typeof window.currentResults === 'object' && window.currentResults) ? window.currentResults : {};
            const baseL4S1 = typeof res['L4-S1'] === 'number' ? res['L4-S1'] : null;
            const baseL1S1 = typeof res['L1-S1'] === 'number' ? res['L1-S1'] : null;
            const basePI   = typeof res['PI'] === 'number' ? res['PI'] : null;
            const baseC2C7 = typeof res['C2-C7'] === 'number' ? res['C2-C7'] : null;

            return {
                count: cages.length,
                totalNominalLumbar: Math.round(totalNominalLumbar),
                totalNetL1S1: Math.round(totalNetL1S1 * 10) / 10,
                totalNetL4S1: Math.round(totalNetL4S1 * 10) / 10,
                totalNominalCerv: Math.round(totalNominalCerv),
                totalNetCerv: Math.round(totalNetCerv * 10) / 10,
                projL4S1: baseL4S1 !== null ? Math.round(baseL4S1 + totalNetL4S1) : null,
                projL1S1: baseL1S1 !== null ? Math.round(baseL1S1 + totalNetL1S1) : null,
                baseL4S1: baseL4S1 !== null ? Math.round(baseL4S1) : null,
                baseL1S1: baseL1S1 !== null ? Math.round(baseL1S1) : null,
                basePI: basePI !== null ? Math.round(basePI) : null,
                baseC2C7: baseC2C7 !== null ? Math.round(baseC2C7) : null,
                projC2C7: baseC2C7 !== null ? Math.round(baseC2C7 + totalNetCerv) : null
            };
        }

        function updateProjectionUI() {
            const box = document.getElementById('cage-proj-body');
            if (!box) return;
            const p = computeSegmentalProjection();
            const isEs = isEsLang();

            if (p.count === 0) {
                box.innerHTML = `<div class="text-[10px] text-gray-500 italic">${isEs ? 'Coloca una caja en el disco y activa la simulación para ver la corrección lumbar local.' : 'Place a cage in a disc space and toggle simulation to preview local lumbar correction.'}</div>`;
                return;
            }

            const lines = [];
            if (p.totalNominalLumbar > 0 || p.totalNetL1S1 > 0) {
                lines.push(`<div class="flex justify-between"><span>${isEs ? 'Cuña nominal lumbar:' : 'Lumbar nominal wedge:'}</span><strong class="text-amber-300">+${p.totalNominalLumbar}°</strong></div>`);
                lines.push(`<div class="flex justify-between"><span>${isEs ? 'Corrección lumbar est.:' : 'Est. lumbar gain:'}</span><strong class="text-emerald-400">+${p.totalNetL1S1.toFixed(1)}°</strong></div>`);
                if (p.baseL4S1 !== null && p.totalNetL4S1 > 0) {
                    lines.push(`<div class="flex justify-between"><span>L4-S1:</span><strong class="text-sky-300">${p.baseL4S1}° → ~${p.projL4S1}°</strong></div>`);
                }
                if (p.baseL1S1 !== null) {
                    const piTag = p.basePI !== null ? ` (PI-LL: ${Math.round(p.basePI - p.projL1S1)}°)` : '';
                    lines.push(`<div class="flex justify-between"><span>L1-S1 (LL):</span><strong class="text-emerald-300">${p.baseL1S1}° → ~${p.projL1S1}°${piTag}</strong></div>`);
                } else {
                    lines.push(`<div class="text-[9.5px] text-sky-300/80 pt-0.5">${isEs ? '💡 Opcional: mide L1-S1 / L4-S1 para ver el antes → después exacto.' : '💡 Optional: measure L1-S1 / L4-S1 to see exact before → after angles.'}</div>`);
                }
            }
            if (p.totalNominalCerv > 0 || p.totalNetCerv > 0) {
                lines.push(`<div class="flex justify-between"><span>${isEs ? 'Corrección cervical est.:' : 'Est. cervical gain:'}</span><strong class="text-cyan-300">+${p.totalNetCerv.toFixed(1)}°</strong></div>`);
                if (p.baseC2C7 !== null) {
                    lines.push(`<div class="flex justify-between"><span>C2-C7:</span><strong class="text-cyan-200">${p.baseC2C7}° → ~${p.projC2C7}°</strong></div>`);
                }
            }

            box.innerHTML = lines.join('');
        }

        // ====================================================================
        // 3. RENDERIZADO REALISTA Y COMPACTO DE CAJA INTERSOMÁTICA (LATERAL Y AP)
        // ====================================================================
        function getCageHandleWorld(cage, stageCm, sc, allCages, imgH) {
            const vis = getCageVisualCenter(cage, allCages, imgH);
            const wPx = mmToPx(cage.depthMm || 26, stageCm, cage.scaleMul || 1.0, imgH);
            const dir = cage.view === 'lateral' ? (cage.dir || 1) : 1;
            const rad = ((cage.rotDeg || 0) * Math.PI) / 180;
            const dist = (wPx / 2) + (13 / sc);
            return {
                x: vis.x + Math.cos(rad) * dist * dir,
                y: vis.y + Math.sin(rad) * dist * dir
            };
        }

        function drawInterbodyCage(targetCtx, cage, stageCm, sc, isSelected, isLiveCanvas, allCages, imgH) {
            const isLat = cage.view !== 'ap';
            const isTi = cage.material !== 'peek';
            const dir = isLat ? (cage.dir || 1) : 1;
            const vis = getCageVisualCenter(cage, allCages, imgH);

            const wPx = Math.max(8 / sc, mmToPx(cage.depthMm || 26, stageCm, cage.scaleMul || 1.0, imgH));
            const hPx = Math.max(4 / sc, mmToPx(cage.heightMm || 10, stageCm, cage.scaleMul || 1.0, imgH));
            const halfW = wPx / 2;
            const angDeg = Math.max(0, Math.min(25, Number(cage.angleDeg) || 0));
            const angRad = (angDeg * Math.PI) / 180;

            // Cuña trapezoidal lordótica real según ángulo
            const deltaH = isLat ? Math.min(hPx * 0.48, Math.tan(angRad / 2) * wPx) : 0;
            const hAnt = (hPx / 2) + deltaH;
            const hPost = Math.max(hPx * 0.22, (hPx / 2) - deltaH);

            const xAnt = halfW * dir;
            const xPost = -halfW * dir;
            const rotRad = ((cage.rotDeg || 0) * Math.PI) / 180;

            targetCtx.save();
            targetCtx.translate(vis.x, vis.y);
            targetCtx.rotate(rotRad);

            if (isLiveCanvas && isSelected) {
                targetCtx.save();
                targetCtx.shadowColor = '#facc15';
                targetCtx.shadowBlur = 8 / sc;
                targetCtx.strokeStyle = 'rgba(250, 204, 21, 0.78)';
                targetCtx.lineWidth = 1.3 / sc;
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

                    // Ventana central de injerto
                    drawTrapezoidPath(wPx * 0.22, hPx * 0.24);
                    targetCtx.fillStyle = 'rgba(15, 23, 42, 0.55)';
                    targetCtx.fill();
                    targetCtx.strokeStyle = 'rgba(226, 232, 240, 0.65)';
                    targetCtx.lineWidth = Math.max(0.55 / sc, hPx * 0.05);
                    targetCtx.stroke();

                    // Trama porosa interna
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

                    // Dientes anti-migración sutiles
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

                    // Tornillos integrados stand-alone en ALIF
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
                    // PEEK Radiolúcido + 3 pines marcadores radiopacos de tantalio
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

                // Indicador visual sutil del ángulo segmentario ganado cuando Simulación está activa
                if (state.simPct > 0 && angDeg > 0) {
                    const preset = APPROACH_PRESETS[cage.approach] || APPROACH_PRESETS.TLIF;
                    const netDeg = Math.round(angDeg * preset.gainFactor * (state.simPct / 100) * 10) / 10;
                    const arcR = Math.max(wPx * 0.58, 12 / sc);
                    const halfArc = ((netDeg * Math.PI) / 180) * 0.7;
                    targetCtx.save();
                    targetCtx.strokeStyle = '#34d399';
                    targetCtx.lineWidth = 1.25 / sc;
                    targetCtx.beginPath();
                    if (dir > 0) {
                        targetCtx.arc(xPost, 0, arcR, -halfArc, halfArc);
                    } else {
                        targetCtx.arc(xPost, 0, arcR, Math.PI - halfArc, Math.PI + halfArc);
                    }
                    targetCtx.stroke();
                    targetCtx.restore();
                }
            } else {
                // ---- VISTA AP (CORONAL) ----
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

            // Tirador de rotación solo en lienzo vivo si está seleccionada
            if (isLiveCanvas && isSelected) {
                const hPos = getCageHandleWorld(cage, stageCm, sc, allCages, imgH);
                targetCtx.save();
                targetCtx.beginPath();
                targetCtx.moveTo(vis.x, vis.y);
                targetCtx.lineTo(hPos.x, hPos.y);
                targetCtx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
                targetCtx.lineWidth = 1.1 / sc;
                targetCtx.setLineDash([2.5 / sc, 2 / sc]);
                targetCtx.stroke();
                targetCtx.setLineDash([]);

                targetCtx.beginPath();
                targetCtx.arc(hPos.x, hPos.y, 3.8 / sc, 0, 2 * Math.PI);
                targetCtx.fillStyle = '#facc15';
                targetCtx.fill();
                targetCtx.lineWidth = 1.1 / sc;
                targetCtx.strokeStyle = '#0f172a';
                targetCtx.stroke();
                targetCtx.restore();
            }

            // Etiqueta compacta junto a la caja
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
                targetCtx.fillText(lbl, vis.x + offX, vis.y);
                targetCtx.restore();
            }
        }

        function drawAllCages(targetCtx, measList, stageCm, sc, imgH) {
            const cages = getCages(measList);
            if (!cages.length) return;
            const isLiveCanvas = (typeof ctx !== 'undefined' && targetCtx === ctx);
            cages.forEach(c => {
                drawInterbodyCage(targetCtx, c, stageCm, sc, c.id === state.selectedId, isLiveCanvas, cages, imgH);
            });
        }

        // ====================================================================
        // 4. SINCRONIZACIÓN UI Y PANEL 7C
        // ====================================================================
        function applyPropToSelected(prop, val) {
            const sel = getSelectedCage();
            if (!sel) return;
            sel[prop] = val;
            if (typeof draw === 'function') draw();
            updateProjectionUI();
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

        function refreshCageUI() {
            document.querySelectorAll('[data-cage-app]').forEach(btn => {
                const active = btn.getAttribute('data-cage-app') === state.approach;
                btn.className = active
                    ? 'flex-1 py-1 rounded text-[10px] font-bold bg-amber-600 text-white border border-amber-400'
                    : 'flex-1 py-1 rounded text-[10px] font-semibold bg-gray-800 text-gray-300 border border-gray-700 hover:bg-gray-700';
            });

            const mTi = document.getElementById('cage-mat-ti');
            const mPk = document.getElementById('cage-mat-peek');
            if (mTi && mPk) {
                const isTi = state.material === 'titanium';
                mTi.className = isTi
                    ? 'flex-1 py-1 rounded text-[10px] font-bold bg-sky-700 text-white border border-sky-400'
                    : 'flex-1 py-1 rounded text-[10px] font-semibold bg-gray-800 text-gray-300 border border-gray-700';
                mPk.className = !isTi
                    ? 'flex-1 py-1 rounded text-[10px] font-bold bg-amber-700 text-white border border-amber-400'
                    : 'flex-1 py-1 rounded text-[10px] font-semibold bg-gray-800 text-gray-300 border border-gray-700';
            }

            const bLat = document.getElementById('btn-cage-lat');
            const bAp  = document.getElementById('btn-cage-ap');
            if (bLat) bLat.innerText = (state.placing && state.view === 'lateral') ? tr('cage_btn_stop', '✅ Stop') : tr('cage_btn_lat', '🧱 Lateral');
            if (bAp)  bAp.innerText  = (state.placing && state.view === 'ap')      ? tr('cage_btn_stop', '✅ Stop') : tr('cage_btn_ap', '🧱 AP');

            const angWrap = document.getElementById('cage-angle-pills');
            if (angWrap) {
                const p = APPROACH_PRESETS[state.approach] || APPROACH_PRESETS.ALIF;
                angWrap.innerHTML = p.angles.map(a => {
                    const act = Number(state.angleDeg) === a;
                    const cls = act
                        ? 'flex-1 py-1 rounded text-[10px] font-bold bg-emerald-600 text-white border border-emerald-400'
                        : 'flex-1 py-1 rounded text-[10px] font-semibold bg-gray-800 text-gray-300 border border-gray-700 hover:bg-gray-700';
                    return `<button type="button" data-cage-ang="${a}" class="${cls}">${a}°</button>`;
                }).join('');
                angWrap.querySelectorAll('[data-cage-ang]').forEach(b => {
                    b.onclick = () => {
                        state.angleDeg = Number(b.getAttribute('data-cage-ang'));
                        applyPropToSelected('angleDeg', state.angleDeg);
                        refreshCageUI();
                    };
                });
            }

            const lvlSel = document.getElementById('cage-level-sel');
            if (lvlSel) lvlSel.value = state.level;

            const hSl = document.getElementById('cage-h-slider');
            const hVal = document.getElementById('cage-h-val');
            if (hSl && hVal) { hSl.value = state.heightMm; hVal.innerText = `${state.heightMm} mm`; }

            const wSl = document.getElementById('cage-w-slider');
            const wVal = document.getElementById('cage-w-val');
            if (wSl && wVal) { wSl.value = state.depthMm; wVal.innerText = `${state.depthMm} mm`; }

            const sSl = document.getElementById('cage-scale-slider');
            const sVal = document.getElementById('cage-scale-val');
            if (sSl && sVal) { sSl.value = Math.round(state.scaleMul * 100); sVal.innerText = `${state.scaleMul.toFixed(2)}×`; }

            const rSl = document.getElementById('cage-rot-slider');
            const rVal = document.getElementById('cage-rot-val');
            if (rSl && rVal) { rSl.value = Math.round(state.rotDeg); rVal.innerText = `${Math.round(state.rotDeg)}°`; }

            const simSl = document.getElementById('cage-sim-slider');
            const simVal = document.getElementById('cage-sim-val');
            const simBtn = document.getElementById('cage-sim-toggle');
            if (simSl && simVal) { simSl.value = state.simPct; simVal.innerText = `${state.simPct}%`; }
            if (simBtn) {
                const isOn = state.simPct > 0;
                simBtn.innerText = isOn ? tr('cage_sim_on', '✨ Sim: ON') : tr('cage_sim_off', '✨ Sim: OFF');
                simBtn.className = isOn
                    ? 'px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-600 text-white border border-emerald-400'
                    : 'px-2 py-0.5 rounded text-[10px] font-bold bg-gray-800 text-gray-300 border border-gray-600 hover:bg-emerald-800';
            }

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
            refreshCageUI();
            if (typeof updateStatus === 'function') {
                updateStatus(isEsLang()
                    ? `🧱 Toca el espacio discal para colocar la caja ${state.approach} (${viewMode === 'ap' ? 'AP' : 'Lateral'}). Luego usa "✨ Sim" para ver la corrección lumbar.`
                    : `🧱 Tap the disc space to place the ${state.approach} cage (${viewMode === 'ap' ? 'AP' : 'Lateral'}). Then toggle "✨ Sim" to preview local lumbar correction.`);
            }
        }

        function placeCageAt(logX, logY) {
            const now = Date.now();
            if (now - lastPlaceTs < 250) return;
            lastPlaceTs = now;

            const defaultDir = (typeof gazeDirection !== 'undefined' && gazeDirection) ? gazeDirection : 1;
            const newCage = {
                id: Date.now() + Math.floor(Math.random() * 1000),
                type: 'cage',
                approach: state.approach,
                view: state.view,
                material: state.material,
                level: state.level,
                x: logX,
                y: logY,
                heightMm: state.heightMm,
                depthMm: state.depthMm,
                angleDeg: state.angleDeg,
                rotDeg: state.rotDeg,
                scaleMul: state.scaleMul,
                dir: defaultDir
            };

            measurements.push(newCage);
            state.selectedId = newCage.id;
            state.placing = false;
            if (typeof deactivateTool === 'function') deactivateTool();
            refreshCageUI();
            if (typeof draw === 'function') draw();
            if (typeof updateStatus === 'function') {
                updateStatus(isEsLang()
                    ? `✅ Caja ${newCage.approach} (${newCage.level}, ${newCage.angleDeg}°) colocada. Pulsa "✨ Sim: NO → SÍ" o mueve el deslizador lumbar para simular la corrección.`
                    : `✅ ${newCage.approach} cage (${newCage.level}, ${newCage.angleDeg}°) placed. Tap "✨ Sim" or drag the lumbar slider to preview correction.`);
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
                    <span class="text-[10px] text-gray-400 uppercase tracking-wider block" data-i18n="cage_sub">Compact Anatomy & Smooth Segmental Lordosis</span>

                    <div class="flex gap-1">${appBtns}</div>

                    <div class="grid grid-cols-2 gap-1.5">
                        <button type="button" id="btn-cage-lat" class="tool-btn border border-amber-500/70 bg-amber-950/40 rounded px-2 py-1.5 text-[11px] text-amber-200 hover:bg-amber-700/60 font-bold" data-i18n="cage_btn_lat">🧱 Place Cage (Lateral)</button>
                        <button type="button" id="btn-cage-ap" class="tool-btn border border-orange-500/70 bg-orange-950/40 rounded px-2 py-1.5 text-[11px] text-orange-200 hover:bg-orange-700/60 font-bold" data-i18n="cage_btn_ap">🧱 Place Cage (AP)</button>
                    </div>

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
                        <div class="flex items-center justify-between gap-1">
                            <span class="text-[10px] font-bold text-emerald-300 uppercase tracking-wide" data-i18n="cage_proj_hdr">Segmental Lordosis Simulation</span>
                            <button type="button" id="cage-sim-toggle">✨ Sim: OFF</button>
                        </div>

                        <div class="space-y-1">
                            <div class="flex justify-between text-[10px]">
                                <span class="text-gray-300" data-i18n="cage_sim_lbl">Local Lumbar Bend:</span>
                                <span id="cage-sim-val" class="font-bold text-emerald-300">0%</span>
                            </div>
                            <input type="range" id="cage-sim-slider" min="0" max="100" step="5" value="0" class="w-full accent-emerald-400 cursor-pointer">
                        </div>

                        <div id="cage-proj-body" class="text-[11px] text-gray-200 space-y-0.5 border-t border-emerald-800/60 pt-1.5"></div>
                        <div class="text-[9.5px] text-gray-400" data-i18n="cage_proj_note">Smooth local lumbar correction (no harsh osteotomy cut)</div>
                    </div>
                </div>
            `;

            rsHeader.parentElement.parentNode.insertBefore(card, rsHeader.parentElement);

            card.querySelectorAll('[data-cage-app]').forEach(btn => {
                btn.onclick = () => selectApproachPreset(btn.getAttribute('data-cage-app'), true);
            });
            document.getElementById('btn-cage-lat').onclick = () => startOrStopCagePlacement('lateral');
            document.getElementById('btn-cage-ap').onclick  = () => startOrStopCagePlacement('ap');

            document.getElementById('cage-mat-ti').onclick = () => {
                state.material = 'titanium';
                applyPropToSelected('material', 'titanium');
                refreshCageUI();
            };
            document.getElementById('cage-mat-peek').onclick = () => {
                state.material = 'peek';
                applyPropToSelected('material', 'peek');
                refreshCageUI();
            };
            document.getElementById('cage-flip-dir').onclick = () => {
                const sel = getSelectedCage();
                if (sel) {
                    sel.dir = (sel.dir === -1) ? 1 : -1;
                    state.dir = sel.dir;
                    if (typeof draw === 'function') draw();
                } else {
                    state.dir = (state.dir === -1) ? 1 : -1;
                }
            };

            document.getElementById('cage-level-sel').onchange = function() {
                state.level = this.value;
                applyPropToSelected('level', state.level);
            };
            document.getElementById('cage-h-slider').addEventListener('input', function() {
                state.heightMm = Number(this.value) || 10;
                document.getElementById('cage-h-val').innerText = `${state.heightMm} mm`;
                applyPropToSelected('heightMm', state.heightMm);
            });
            document.getElementById('cage-w-slider').addEventListener('input', function() {
                state.depthMm = Number(this.value) || 26;
                document.getElementById('cage-w-val').innerText = `${state.depthMm} mm`;
                applyPropToSelected('depthMm', state.depthMm);
            });
            document.getElementById('cage-scale-slider').addEventListener('input', function() {
                state.scaleMul = (Number(this.value) || 100) / 100;
                document.getElementById('cage-scale-val').innerText = `${state.scaleMul.toFixed(2)}×`;
                const sel = getSelectedCage();
                if (sel) {
                    sel.scaleMul = state.scaleMul;
                    if (typeof draw === 'function') draw();
                } else {
                    // Si no hay seleccionada, aplicar a todas las cajas existentes
                    getCages().forEach(c => { c.scaleMul = state.scaleMul; });
                    if (typeof draw === 'function') draw();
                }
            });
            document.getElementById('cage-rot-slider').addEventListener('input', function() {
                state.rotDeg = Number(this.value) || 0;
                document.getElementById('cage-rot-val').innerText = `${state.rotDeg}°`;
                applyPropToSelected('rotDeg', state.rotDeg);
            });
            document.getElementById('cage-show-lbl').addEventListener('change', function() {
                state.showLabels = !!this.checked;
                if (typeof draw === 'function') draw();
            });

            document.getElementById('cage-sim-toggle').onclick = () => {
                state.simPct = state.simPct > 0 ? 0 : 100;
                refreshCageUI();
                if (typeof draw === 'function') draw();
            };
            document.getElementById('cage-sim-slider').addEventListener('input', function() {
                state.simPct = Number(this.value) || 0;
                refreshCageUI();
                if (typeof draw === 'function') draw();
            });

            document.getElementById('cage-del-one').onclick = () => {
                const sel = getSelectedCage();
                if (!sel) return;
                measurements = measurements.filter(m => m.id !== sel.id);
                if (typeof stageData !== 'undefined' && stageData[currentStage]) stageData[currentStage].measurements = measurements;
                const rem = getCages();
                state.selectedId = rem.length ? rem[rem.length - 1].id : null;
                if (!rem.length) state.simPct = 0;
                refreshCageUI();
                if (typeof draw === 'function') draw();
            };
            document.getElementById('cage-del-all').onclick = () => {
                measurements = measurements.filter(m => m.type !== 'cage');
                if (typeof stageData !== 'undefined' && stageData[currentStage]) stageData[currentStage].measurements = measurements;
                state.selectedId = null;
                state.simPct = 0;
                refreshCageUI();
                if (typeof draw === 'function') draw();
            };

            refreshCageUI();
        }

        // ====================================================================
        // 5. ENGANCHES CON RENDER, HIT-TEST Y ARRASTRE (MOUSE Y TÁCTIL)
        // ====================================================================
        if (typeof draw === 'function') {
            const prevDraw = draw;
            draw = function() {
                prevDraw.apply(this, arguments);
                if (typeof bgImage !== 'undefined' && bgImage) {
                    const sc = baseScale * zoomScale;
                    ctx.save(); ctx.translate(panX, panY); ctx.scale(sc, sc);
                    drawAllCages(ctx, measurements, window.cmPerPx, sc, bgImage.height);
                    ctx.restore();
                    updateProjectionUI();
                }
            };
        }

        if (typeof renderStageOnContext === 'function') {
            const prevRender = renderStageOnContext;
            renderStageOnContext = function(cCtx, sData, panXVal, panYVal, sc) {
                const res = prevRender.apply(this, arguments);
                if (sData && sData.bgImage && sData.measurements) {
                    cCtx.save(); cCtx.translate(panXVal, panYVal); cCtx.scale(sc, sc);
                    drawAllCages(cCtx, sData.measurements, sData.cmPerPx, sc, sData.bgImage.height);
                    cCtx.restore();
                }
                return res;
            };
        }

        if (typeof checkHit === 'function') {
            const prevHit = checkHit;
            checkHit = function(x, y) {
                const sc = baseScale * zoomScale;
                const cages = getCages();
                const imgH = (typeof bgImage !== 'undefined' && bgImage) ? bgImage.height : 1200;
                for (let i = cages.length - 1; i >= 0; i--) {
                    const c = cages[i];
                    const vis = getCageVisualCenter(c, cages, imgH);
                    if (c.id === state.selectedId) {
                        const h = getCageHandleWorld(c, window.cmPerPx, sc, cages, imgH);
                        if (Math.hypot(x - h.x, y - h.y) < 16 / sc) {
                            return { type: 'cageRot', item: c };
                        }
                    }
                    const wPx = mmToPx(c.depthMm || 26, window.cmPerPx, c.scaleMul || 1.0, imgH);
                    const hPx = mmToPx(c.heightMm || 10, window.cmPerPx, c.scaleMul || 1.0, imgH);
                    const rot = -((c.rotDeg || 0) * Math.PI) / 180;
                    const lx = (x - vis.x) * Math.cos(rot) - (y - vis.y) * Math.sin(rot);
                    const ly = (x - vis.x) * Math.sin(rot) + (y - vis.y) * Math.cos(rot);
                    const pad = 10 / sc;
                    if (Math.abs(lx) <= (wPx / 2 + pad) && Math.abs(ly) <= (hPx / 2 + pad)) {
                        cageDragOffset = { dx: c.x - x, dy: c.y - y };
                        loadStateFromCage(c);
                        return { type: 'cageMove', item: c };
                    }
                }
                return prevHit.apply(this, arguments);
            };
        }

        function updateCageDrag(pos) {
            if (!dragObj || !dragObj.item) return false;
            if (dragObj.type === 'cageMove') {
                dragObj.item.x = pos.x + cageDragOffset.dx;
                dragObj.item.y = pos.y + cageDragOffset.dy;
                draw();
                return true;
            }
            if (dragObj.type === 'cageRot') {
                const c = dragObj.item;
                const imgH = (typeof bgImage !== 'undefined' && bgImage) ? bgImage.height : 1200;
                const vis = getCageVisualCenter(c, getCages(), imgH);
                const dir = c.view === 'lateral' ? (c.dir || 1) : 1;
                let dx = (pos.x - vis.x) * dir;
                let dy = (pos.y - vis.y) * dir;
                let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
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
                if (state.placing && activeTool === 'cage') {
                    const pos = getLogicalPos(e);
                    cageClickStart = { x: e.clientX, y: e.clientY, logX: pos.x, logY: pos.y };
                }
            }, true);

            canvas.addEventListener('mouseup', function(e) {
                if (!cageClickStart) return;
                const start = cageClickStart;
                cageClickStart = null;
                if (state.placing && activeTool === 'cage' && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 12) {
                    placeCageAt(start.logX, start.logY);
                }
            }, true);

            canvas.addEventListener('touchstart', function(e) {
                if (!bgImage || e.touches.length !== 1) return;
                if (state.placing && activeTool === 'cage') {
                    const t0 = e.touches[0];
                    const pos = getLogicalPos(t0);
                    cageClickStart = { x: t0.clientX, y: t0.clientY, logX: pos.x, logY: pos.y };
                }
            }, { passive: true });

            canvas.addEventListener('touchend', function(e) {
                if (!cageClickStart) return;
                const start = cageClickStart;
                cageClickStart = null;
                const t0 = (e.changedTouches && e.changedTouches[0]) ? e.changedTouches[0] : null;
                if (t0 && state.placing && activeTool === 'cage' && Math.hypot(t0.clientX - start.x, t0.clientY - start.y) < 14) {
                    placeCageAt(start.logX, start.logY);
                }
            }, { passive: true });

            canvas.addEventListener('mousemove', function(e) {
                if (!bgImage || !dragObj || e.buttons !== 1) return;
                if (dragObj.type === 'cageMove' || dragObj.type === 'cageRot') {
                    updateCageDrag(getLogicalPos(e));
                }
            }, true);

            canvas.addEventListener('touchmove', function(e) {
                if (!bgImage || !dragObj || e.touches.length !== 1) return;
                if (dragObj.type === 'cageMove' || dragObj.type === 'cageRot') {
                    updateCageDrag(getLogicalPos(e.touches[0]));
                }
            }, { passive: true });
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
        console.warn('Módulo cajas_intersomaticas V2:', err);
    }
})();
