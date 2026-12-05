// ============================================================================
// MÓDULO INDEPENDIENTE V1 (cajas_intersomaticas.js): CAJAS INTERSOMÁTICAS PRO
// - Abordajes: TLIF / PLIF, ALIF, XLIF / OLIF y ACDF (Lateral Sagital y AP)
// - Materiales realistas: Titanio Poroso 3D y PEEK con pines radiopacos de tantalio
// - Altura (mm), profundidad/ancho (mm), ángulo lordótico (0°–25°) y rotación libre
// - Proyección biomecánica segmentaria limpia (L4-S1, L1-S1, C2-C7) SIN cortar ni deformar la Rx
// ============================================================================

(function() {
    try {
        const APPROACH_PRESETS = {
            TLIF: {
                latLenMm: 26, apWidthMm: 22, heightMm: 10, angleDeg: 8,
                gainFactor: 0.60, region: 'lumbar',
                angles: [0, 4, 8, 12],
                defLevel: 'L4-L5'
            },
            ALIF: {
                latLenMm: 32, apWidthMm: 36, heightMm: 13, angleDeg: 15,
                gainFactor: 0.80, region: 'lumbar',
                angles: [8, 12, 15, 20],
                defLevel: 'L5-S1'
            },
            XLIF: {
                latLenMm: 22, apWidthMm: 46, heightMm: 11, angleDeg: 10,
                gainFactor: 0.70, region: 'lumbar',
                angles: [6, 10, 12, 15],
                defLevel: 'L3-L4'
            },
            ACDF: {
                latLenMm: 14, apWidthMm: 16, heightMm: 6, angleDeg: 7,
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
            heightMm: 13,
            depthMm: 32,
            angleDeg: 15,
            rotDeg: 0,
            dir: 1,                 // 1 = anterior derecha, -1 = anterior izquierda (en vista lateral)
            showLabels: true,
            placing: false,
            selectedId: null
        };

        let cageDragOffset = { dx: 0, dy: 0 };
        let lastPlaceTs = 0;

        if (typeof I18N !== 'undefined') {
            Object.assign(I18N.en, {
                mod_7c_cage: "7C. Interbody Cages (ALIF / TLIF / XLIF)",
                cage_sub: "Segmental Lordosis Without X-Ray Distortion",
                cage_btn_lat: "🧱 Place Cage (Lateral)",
                cage_btn_ap: "🧱 Place Cage (AP)",
                cage_btn_stop: "✅ Stop Placing",
                cage_mat_ti: "3D Titanium",
                cage_mat_peek: "PEEK (Markers)",
                cage_lvl_lbl: "Disc Level:",
                cage_ang_lbl: "Lordosis (°):",
                cage_h_lbl: "Height:",
                cage_w_lbl: "Depth / Width:",
                cage_rot_lbl: "Tilt / Rotation:",
                cage_lbl_chk: "Show cage labels",
                cage_proj_hdr: "Segmental Correction Projection",
                cage_proj_note: "Local segmental estimate (X-ray anatomy preserved)",
                cage_del_one: "🗑️ Delete",
                cage_del_all: "Clear All"
            });
            Object.assign(I18N.es, {
                mod_7c_cage: "7C. Cajas Intersomáticas (ALIF / TLIF / XLIF)",
                cage_sub: "Corrección Segmentaria sin Deformar la Placa",
                cage_btn_lat: "🧱 Colocar Caja (Lateral)",
                cage_btn_ap: "🧱 Colocar Caja (AP)",
                cage_btn_stop: "✅ Terminar Colocación",
                cage_mat_ti: "Titanio 3D",
                cage_mat_peek: "PEEK (Pines Rx)",
                cage_lvl_lbl: "Nivel Discal:",
                cage_ang_lbl: "Lordosis (°):",
                cage_h_lbl: "Altura:",
                cage_w_lbl: "Profund. / Ancho:",
                cage_rot_lbl: "Inclinación:",
                cage_lbl_chk: "Mostrar etiquetas",
                cage_proj_hdr: "Proyección de Corrección Segmentaria",
                cage_proj_note: "Estimación local por segmento (sin cortar la Rx)",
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

        function mmToPx(mm, stageCm, refHeightFallback) {
            if (stageCm && stageCm > 0) {
                return (mm / 10) / stageCm;
            }
            // Escala visual proporcional a la resolución de la placa si aún no está calibrada
            const imgH = (typeof bgImage !== 'undefined' && bgImage && bgImage.height) ? bgImage.height : (refHeightFallback || 1200);
            const pxPerMm = imgH / 460; // Aproximación realista para placa toracolumbar estándar
            return mm * pxPerMm;
        }

        // ====================================================================
        // 1. CÁLCULO BIOMECÁNICO SEGMENTARIO (SIN CORTAR NI DEFORMAR LA RX)
        // ====================================================================
        function computeSegmentalProjection(measList) {
            const cages = getCages(measList);
            let totalNominalLumbar = 0;
            let totalNetL1S1 = 0;
            let totalNetL4S1 = 0;
            let totalNominalCerv = 0;
            let totalNetCerv = 0;

            cages.forEach(c => {
                const preset = APPROACH_PRESETS[c.approach] || APPROACH_PRESETS.TLIF;
                const ang = Number(c.angleDeg) || 0;
                const net = ang * preset.gainFactor;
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
                box.innerHTML = `<div class="text-[10px] text-gray-500 italic">${isEs ? 'Coloca una o más cajas en el espacio discal para estimar la ganancia lordótica segmentaria.' : 'Place one or more cages in a disc space to estimate segmental lordosis gain.'}</div>`;
                return;
            }

            const lines = [];
            if (p.totalNominalLumbar > 0 || p.totalNetL1S1 > 0) {
                lines.push(`<div class="flex justify-between"><span>${isEs ? 'Cuña nominal lumbar:' : 'Lumbar nominal wedge:'}</span><strong class="text-amber-300">+${p.totalNominalLumbar}°</strong></div>`);
                lines.push(`<div class="flex justify-between"><span>${isEs ? 'Ganancia segmentaria est.:' : 'Est. segmental gain:'}</span><strong class="text-emerald-400">+${p.totalNetL1S1.toFixed(1)}°</strong></div>`);
                if (p.baseL4S1 !== null && p.totalNetL4S1 > 0) {
                    lines.push(`<div class="flex justify-between"><span>L4-S1:</span><strong class="text-sky-300">${p.baseL4S1}° → ~${p.projL4S1}°</strong></div>`);
                }
                if (p.baseL1S1 !== null) {
                    const piTag = p.basePI !== null ? ` (PI-LL: ${Math.round(p.basePI - p.projL1S1)}°)` : '';
                    lines.push(`<div class="flex justify-between"><span>L1-S1 (LL):</span><strong class="text-emerald-300">${p.baseL1S1}° → ~${p.projL1S1}°${piTag}</strong></div>`);
                }
            }
            if (p.totalNominalCerv > 0 || p.totalNetCerv > 0) {
                lines.push(`<div class="flex justify-between"><span>${isEs ? 'Ganancia cervical est.:' : 'Est. cervical gain:'}</span><strong class="text-cyan-300">+${p.totalNetCerv.toFixed(1)}°</strong></div>`);
                if (p.baseC2C7 !== null) {
                    lines.push(`<div class="flex justify-between"><span>C2-C7:</span><strong class="text-cyan-200">${p.baseC2C7}° → ~${p.projC2C7}°</strong></div>`);
                }
            }

            box.innerHTML = lines.join('');
        }

        // ====================================================================
        // 2. RENDERIZADO REALISTA DE CAJA INTERSOMÁTICA (LATERAL Y AP)
        // ====================================================================
        function getCageHandleWorld(cage, stageCm, sc) {
            const wPx = mmToPx(cage.depthMm || 28, stageCm);
            const dir = cage.view === 'lateral' ? (cage.dir || 1) : 1;
            const rad = ((cage.rotDeg || 0) * Math.PI) / 180;
            const dist = (wPx / 2) + (16 / sc);
            return {
                x: cage.x + Math.cos(rad) * dist * dir,
                y: cage.y + Math.sin(rad) * dist * dir
            };
        }

        function drawInterbodyCage(targetCtx, cage, stageCm, sc, isSelected, isLiveCanvas) {
            const isLat = cage.view !== 'ap';
            const isTi = cage.material !== 'peek';
            const dir = isLat ? (cage.dir || 1) : 1;

            const wPx = Math.max(10 / sc, mmToPx(cage.depthMm || 28, stageCm));
            const hPx = Math.max(5 / sc, mmToPx(cage.heightMm || 10, stageCm));
            const halfW = wPx / 2;
            const angDeg = Math.max(0, Math.min(25, Number(cage.angleDeg) || 0));
            const angRad = (angDeg * Math.PI) / 180;

            // En vista lateral, la altura anterior crece y la posterior decrece según el ángulo lordótico real
            const deltaH = isLat ? Math.min(hPx * 0.48, Math.tan(angRad / 2) * wPx) : 0;
            const hAnt = (hPx / 2) + deltaH;
            const hPost = Math.max(hPx * 0.22, (hPx / 2) - deltaH);

            const xAnt = halfW * dir;
            const xPost = -halfW * dir;
            const rotRad = ((cage.rotDeg || 0) * Math.PI) / 180;

            targetCtx.save();
            targetCtx.translate(cage.x, cage.y);
            targetCtx.rotate(rotRad);

            // Halo discreto si está seleccionada en modo edición
            if (isLiveCanvas && isSelected) {
                targetCtx.save();
                targetCtx.shadowColor = '#facc15';
                targetCtx.shadowBlur = 10 / sc;
                targetCtx.strokeStyle = 'rgba(250, 204, 21, 0.8)';
                targetCtx.lineWidth = 1.6 / sc;
                targetCtx.beginPath();
                targetCtx.rect(-halfW - 3 / sc, -Math.max(hAnt, hPost) - 3 / sc, wPx + 6 / sc, Math.max(hAnt, hPost) * 2 + 6 / sc);
                targetCtx.stroke();
                targetCtx.restore();
            }

            if (isLat) {
                // ---- VISTA LATERAL (CUÑA TRAPEZOIDAL LORDÓTICA) ----
                const drawTrapezoidPath = (insetX, insetY) => {
                    const xa = xAnt - dir * insetX;
                    const xp = xPost + dir * insetX;
                    const ha = Math.max(1 / sc, hAnt - insetY);
                    const hp = Math.max(1 / sc, hPost - insetY);
                    targetCtx.beginPath();
                    targetCtx.moveTo(xp, -hp);
                    targetCtx.lineTo(xa, -ha);
                    targetCtx.lineTo(xa, ha);
                    targetCtx.lineTo(xp, hp);
                    targetCtx.closePath();
                };

                if (isTi) {
                    // Titanio Poroso 3D
                    const grad = targetCtx.createLinearGradient(0, -hAnt, 0, hAnt);
                    grad.addColorStop(0.0, '#475569');
                    grad.addColorStop(0.25, '#cbd5e1');
                    grad.addColorStop(0.50, '#f8fafc');
                    grad.addColorStop(0.75, '#94a3b8');
                    grad.addColorStop(1.0, '#334155');

                    targetCtx.globalAlpha = 0.88;
                    drawTrapezoidPath(0, 0);
                    targetCtx.fillStyle = grad;
                    targetCtx.fill();
                    targetCtx.strokeStyle = '#0f172a';
                    targetCtx.lineWidth = Math.max(1 / sc, hPx * 0.08);
                    targetCtx.stroke();

                    // Ventana central de injerto óseo (estructura tipo truss / porosa)
                    drawTrapezoidPath(wPx * 0.22, hPx * 0.24);
                    targetCtx.fillStyle = 'rgba(15, 23, 42, 0.55)';
                    targetCtx.fill();
                    targetCtx.strokeStyle = 'rgba(226, 232, 240, 0.65)';
                    targetCtx.lineWidth = Math.max(0.7 / sc, hPx * 0.05);
                    targetCtx.stroke();

                    // Trama trabecular / porosa interna sutil
                    targetCtx.beginPath();
                    const xInA = xAnt - dir * (wPx * 0.24);
                    const xInP = xPost + dir * (wPx * 0.24);
                    targetCtx.moveTo(xInP, -(hPost * 0.45));
                    targetCtx.lineTo(xInA, hAnt * 0.45);
                    targetCtx.moveTo(xInP, hPost * 0.45);
                    targetCtx.lineTo(xInA, -(hAnt * 0.45));
                    targetCtx.strokeStyle = 'rgba(203, 213, 225, 0.45)';
                    targetCtx.lineWidth = Math.max(0.6 / sc, hPx * 0.045);
                    targetCtx.stroke();

                    // Dientes anti-migración (serrations) en caras superior e inferior
                    const teeth = Math.max(4, Math.min(8, Math.round(wPx / (4.5 / sc))));
                    targetCtx.strokeStyle = '#e2e8f0';
                    targetCtx.lineWidth = Math.max(0.75 / sc, hPx * 0.055);
                    for (let i = 1; i < teeth; i++) {
                        const t = i / teeth;
                        const tx = xPost + (xAnt - xPost) * t;
                        const ty = hPost + (hAnt - hPost) * t;
                        targetCtx.beginPath();
                        targetCtx.moveTo(tx, -ty);
                        targetCtx.lineTo(tx - dir * (1.2 / sc), -ty - (1.4 / sc));
                        targetCtx.moveTo(tx, ty);
                        targetCtx.lineTo(tx - dir * (1.2 / sc), ty + (1.4 / sc));
                        targetCtx.stroke();
                    }

                    // Si es ALIF, dibujar 2 pequeños tornillos integrados en cuña anterior (stand-alone sutil)
                    if (cage.approach === 'ALIF') {
                        targetCtx.beginPath();
                        targetCtx.moveTo(xAnt - dir * (wPx * 0.08), -hAnt * 0.42);
                        targetCtx.lineTo(xAnt - dir * (wPx * 0.34), -hAnt * 1.32);
                        targetCtx.moveTo(xAnt - dir * (wPx * 0.08), hAnt * 0.42);
                        targetCtx.lineTo(xAnt - dir * (wPx * 0.34), hAnt * 1.32);
                        targetCtx.strokeStyle = '#38bdf8';
                        targetCtx.lineWidth = Math.max(1.3 / sc, hPx * 0.11);
                        targetCtx.lineCap = 'round';
                        targetCtx.stroke();
                    }
                } else {
                    // PEEK Radiolúcido + 3 pines marcadores radiopacos de tantalio (como en Rx real)
                    targetCtx.globalAlpha = 0.92;
                    drawTrapezoidPath(0, 0);
                    targetCtx.fillStyle = 'rgba(217, 179, 112, 0.22)';
                    targetCtx.fill();
                    targetCtx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
                    targetCtx.lineWidth = Math.max(1.1 / sc, hPx * 0.08);
                    targetCtx.setLineDash([3 / sc, 2 / sc]);
                    targetCtx.stroke();
                    targetCtx.setLineDash([]);

                    // 3 pines radiopacos de tantalio (anterior vertical, central punto y posterior vertical)
                    targetCtx.strokeStyle = '#ffffff';
                    targetCtx.fillStyle = '#ffffff';
                    targetCtx.lineWidth = Math.max(1.5 / sc, hPx * 0.11);
                    targetCtx.lineCap = 'round';

                    // Pin anterior
                    const pAx = xAnt - dir * (wPx * 0.14);
                    targetCtx.beginPath();
                    targetCtx.moveTo(pAx, -hAnt * 0.58);
                    targetCtx.lineTo(pAx, hAnt * 0.58);
                    targetCtx.stroke();

                    // Pin posterior
                    const pPx = xPost + dir * (wPx * 0.14);
                    targetCtx.beginPath();
                    targetCtx.moveTo(pPx, -hPost * 0.58);
                    targetCtx.lineTo(pPx, hPost * 0.58);
                    targetCtx.stroke();

                    // Punto marcador central
                    targetCtx.beginPath();
                    targetCtx.arc(0, 0, Math.max(1.6 / sc, hPx * 0.11), 0, 2 * Math.PI);
                    targetCtx.fill();
                }
            } else {
                // ---- VISTA AP (CORONAL) ----
                const rCorn = Math.min(hPx * 0.35, wPx * 0.18);
                const drawRounded = (x, y, w, h, r) => {
                    targetCtx.beginPath();
                    if (targetCtx.roundRect) targetCtx.roundRect(x, y, w, h, r);
                    else targetCtx.rect(x, y, w, h);
                };

                // Si es TLIF en AP, darle una ligera inclinación/huella oblicua realista si el usuario no la rotó
                if (isTi) {
                    const grad = targetCtx.createLinearGradient(0, -hPx / 2, 0, hPx / 2);
                    grad.addColorStop(0.0, '#475569');
                    grad.addColorStop(0.3, '#cbd5e1');
                    grad.addColorStop(0.5, '#f8fafc');
                    grad.addColorStop(0.75, '#94a3b8');
                    grad.addColorStop(1.0, '#334155');

                    targetCtx.globalAlpha = 0.88;
                    drawRounded(-halfW, -hPx / 2, wPx, hPx, rCorn);
                    targetCtx.fillStyle = grad;
                    targetCtx.fill();
                    targetCtx.strokeStyle = '#0f172a';
                    targetCtx.lineWidth = Math.max(1 / sc, hPx * 0.08);
                    targetCtx.stroke();

                    // Dos ventanas de injerto en AP (típicas de XLIF/ALIF) o una en TLIF/ACDF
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
                    targetCtx.lineWidth = Math.max(1.1 / sc, hPx * 0.08);
                    targetCtx.setLineDash([3 / sc, 2 / sc]);
                    targetCtx.stroke();
                    targetCtx.setLineDash([]);

                    // Marcadores radiopacos en AP
                    targetCtx.strokeStyle = '#ffffff';
                    targetCtx.lineWidth = Math.max(1.5 / sc, hPx * 0.11);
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

            // Tirador de rotación solo en lienzo vivo y si está seleccionada (no sale en PDF)
            if (isLiveCanvas && isSelected) {
                const hPos = getCageHandleWorld(cage, stageCm, sc);
                targetCtx.save();
                targetCtx.beginPath();
                targetCtx.moveTo(cage.x, cage.y);
                targetCtx.lineTo(hPos.x, hPos.y);
                targetCtx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
                targetCtx.lineWidth = 1.2 / sc;
                targetCtx.setLineDash([3 / sc, 2 / sc]);
                targetCtx.stroke();
                targetCtx.setLineDash([]);

                targetCtx.beginPath();
                targetCtx.arc(hPos.x, hPos.y, 4.4 / sc, 0, 2 * Math.PI);
                targetCtx.fillStyle = '#facc15';
                targetCtx.fill();
                targetCtx.lineWidth = 1.2 / sc;
                targetCtx.strokeStyle = '#0f172a';
                targetCtx.stroke();
                targetCtx.restore();
            }

            // Etiqueta clínica discreta junto a la caja
            if (state.showLabels) {
                const matTag = isTi ? 'Ti' : 'PEEK';
                const lbl = `${cage.approach} ${cage.level || ''} (${cage.heightMm}mm • ${cage.angleDeg}° ${matTag})`.trim();
                targetCtx.save();
                targetCtx.font = `bold ${9.8 / sc}px sans-serif`;
                targetCtx.textAlign = dir > 0 ? 'left' : 'right';
                targetCtx.textBaseline = 'middle';
                targetCtx.shadowColor = 'rgba(0,0,0,0.95)';
                targetCtx.shadowBlur = 3 / sc;
                targetCtx.fillStyle = isTi ? '#bae6fd' : '#fde68a';
                const offX = (halfW + (10 / sc)) * dir;
                targetCtx.fillText(lbl, cage.x + offX, cage.y);
                targetCtx.restore();
            }
        }

        function drawAllCages(targetCtx, measList, stageCm, sc) {
            const cages = getCages(measList);
            if (!cages.length) return;
            const isLiveCanvas = (typeof ctx !== 'undefined' && targetCtx === ctx);
            cages.forEach(c => {
                drawInterbodyCage(targetCtx, c, stageCm, sc, c.id === state.selectedId, isLiveCanvas);
            });
        }

        // ====================================================================
        // 3. SINCRONIZACIÓN UI Y PANEL 7C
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
            state.depthMm = Number(cage.depthMm) || 28;
            state.angleDeg = Number(cage.angleDeg) || 8;
            state.rotDeg = Number(cage.rotDeg) || 0;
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

            // Botones rápidos de ángulos según el abordaje activo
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

            const rSl = document.getElementById('cage-rot-slider');
            const rVal = document.getElementById('cage-rot-val');
            if (rSl && rVal) { rSl.value = Math.round(state.rotDeg); rVal.innerText = `${Math.round(state.rotDeg)}°`; }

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
                    ? `🧱 Toca el espacio discal para colocar la caja ${state.approach} (${viewMode === 'ap' ? 'AP' : 'Lateral'}). Luego puedes moverla o girar su ángulo.`
                    : `🧱 Tap the disc space to place the ${state.approach} cage (${viewMode === 'ap' ? 'AP' : 'Lateral'}). Drag to reposition or tilt.`);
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
                    ? `✅ Caja ${newCage.approach} (${newCage.level}, ${newCage.angleDeg}°) colocada. Arrástrala para ajustar posición o gira el punto amarillo.`
                    : `✅ ${newCage.approach} cage (${newCage.level}, ${newCage.angleDeg}°) placed. Drag to move or rotate via yellow handle.`);
            }
        }

        function injectCageCard() {
            if (document.getElementById('sp-cage-card')) return;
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
                    <span class="text-[10px] text-gray-400 uppercase tracking-wider block" data-i18n="cage_sub">Segmental Lordosis Without X-Ray Distortion</span>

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
                            <div class="flex justify-between text-[10px]"><span class="text-gray-400" data-i18n="cage_h_lbl">Height:</span><span id="cage-h-val" class="font-bold text-amber-300">13 mm</span></div>
                            <input type="range" id="cage-h-slider" min="5" max="18" step="1" value="13" class="w-full accent-amber-400 cursor-pointer">
                        </div>

                        <div class="space-y-1">
                            <div class="flex justify-between text-[10px]"><span class="text-gray-400" data-i18n="cage_w_lbl">Depth / Width:</span><span id="cage-w-val" class="font-bold text-sky-300">32 mm</span></div>
                            <input type="range" id="cage-w-slider" min="12" max="54" step="1" value="32" class="w-full accent-sky-400 cursor-pointer">
                        </div>

                        <div class="space-y-1">
                            <div class="flex justify-between text-[10px]"><span class="text-gray-400" data-i18n="cage_rot_lbl">Tilt / Rotation:</span><span id="cage-rot-val" class="font-bold text-emerald-300">0°</span></div>
                            <input type="range" id="cage-rot-slider" min="-45" max="45" step="1" value="0" class="w-full accent-emerald-400 cursor-pointer">
                        </div>

                        <div class="flex items-center justify-between pt-0.5 gap-2">
                            <label class="flex items-center gap-1.5 text-[10px] text-gray-300 cursor-pointer select-none">
                                <input type="checkbox" id="cage-show-lbl" checked class="accent-amber-500 w-3.5 h-3.5">
                                <span data-i18n="cage_lbl_chk">Show cage labels</span>
                            </label>
                            <div class="flex gap-1">
                                <button type="button" id="cage-del-one" data-i18n="cage_del_one" class="bg-red-900/70 hover:bg-red-700 text-red-200 px-2 py-0.5 rounded text-[10px] font-bold">🗑️ Delete</button>
                                <button type="button" id="cage-del-all" data-i18n="cage_del_all" class="bg-gray-800 hover:bg-gray-700 text-gray-300 px-2 py-0.5 rounded text-[10px] font-semibold">Clear All</button>
                            </div>
                        </div>
                    </div>

                    <div class="bg-emerald-950/35 border border-emerald-700/60 rounded-lg p-2.5 space-y-1">
                        <div class="text-[10px] font-bold text-emerald-300 uppercase tracking-wide" data-i18n="cage_proj_hdr">Segmental Correction Projection</div>
                        <div id="cage-proj-body" class="text-[11px] text-gray-200 space-y-0.5"></div>
                        <div class="text-[9.5px] text-gray-400 pt-0.5" data-i18n="cage_proj_note">Local segmental estimate (X-ray anatomy preserved)</div>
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
                state.depthMm = Number(this.value) || 28;
                document.getElementById('cage-w-val').innerText = `${state.depthMm} mm`;
                applyPropToSelected('depthMm', state.depthMm);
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
            document.getElementById('cage-del-one').onclick = () => {
                const sel = getSelectedCage();
                if (!sel) return;
                measurements = measurements.filter(m => m.id !== sel.id);
                if (typeof stageData !== 'undefined' && stageData[currentStage]) stageData[currentStage].measurements = measurements;
                const rem = getCages();
                state.selectedId = rem.length ? rem[rem.length - 1].id : null;
                refreshCageUI();
                if (typeof draw === 'function') draw();
            };
            document.getElementById('cage-del-all').onclick = () => {
                measurements = measurements.filter(m => m.type !== 'cage');
                if (typeof stageData !== 'undefined' && stageData[currentStage]) stageData[currentStage].measurements = measurements;
                state.selectedId = null;
                refreshCageUI();
                if (typeof draw === 'function') draw();
            };

            refreshCageUI();
        }

        // ====================================================================
        // 4. ENGANCHES CON RENDER, HIT-TEST Y ARRASTRE (MOUSE Y TÁCTIL)
        // ====================================================================
        if (typeof draw === 'function') {
            const prevDraw = draw;
            draw = function() {
                prevDraw.apply(this, arguments);
                if (typeof bgImage !== 'undefined' && bgImage) {
                    const sc = baseScale * zoomScale;
                    ctx.save(); ctx.translate(panX, panY); ctx.scale(sc, sc);
                    drawAllCages(ctx, measurements, window.cmPerPx, sc);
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
                    drawAllCages(cCtx, sData.measurements, sData.cmPerPx, sc);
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
                // Revisar en orden inverso (última colocada primero)
                for (let i = cages.length - 1; i >= 0; i--) {
                    const c = cages[i];
                    // 1. Tirador de rotación si está seleccionada
                    if (c.id === state.selectedId) {
                        const h = getCageHandleWorld(c, window.cmPerPx, sc);
                        if (Math.hypot(x - h.x, y - h.y) < 16 / sc) {
                            return { type: 'cageRot', item: c };
                        }
                    }
                    // 2. Cuerpo de la caja para moverla
                    const wPx = mmToPx(c.depthMm || 28, window.cmPerPx);
                    const hPx = mmToPx(c.heightMm || 10, window.cmPerPx);
                    const rot = -((c.rotDeg || 0) * Math.PI) / 180;
                    const lx = (x - c.x) * Math.cos(rot) - (y - c.y) * Math.sin(rot);
                    const ly = (x - c.x) * Math.sin(rot) + (y - c.y) * Math.cos(rot);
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
                const dir = c.view === 'lateral' ? (c.dir || 1) : 1;
                let dx = (pos.x - c.x) * dir;
                let dy = (pos.y - c.y) * dir;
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
        console.warn('Módulo cajas_intersomaticas:', err);
    }
})();
