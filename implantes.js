// ============================================================================
// ACTUALIZACIÓN 3 V7 (implantes.js): TORNILLOS TRANSPEDICULARES + ASC-R
// - NUEVO V6: Movimiento táctil y mouse 100% fluido de TODOS los tornillos (incluyendo
//   ASC-R AP 1× y 2×, ASC-R Lateral, Sagitales y Coronales), incluso con tensión aplicada.
//   * Arrastra la cabeza/cuerpo de cualquier tornillo (o cualquiera de los 2 cabezales en 2×)
//     para moverlo libremente; arrastra la punta amarilla para cambiar longitud y ángulo.
// - NUEVO V6: Panel flotante EN VIVO sobre la radiografía (#implants-box mejorado)
//   con cierre automático del menú lateral en celular/tablet y controles rápidos ASC-R
//   (1×/2×, Cuerda Sí/Rx, ⇄ lado, Terminar montaje y Tensión 0–100%).
// - NUEVO V6: Clamping seguro de drawImage para Safari / iPadOS / tablets Android.
// ============================================================================

(function() {
    window.coronalCorrPct = 0;

    const SCREW_PALETTE = {
        titanium: { nameEs: 'Titanio',  nameEn: 'Titanium', swatch: '#cbd5e1', dark: '#334155', mid: '#94a3b8', light: '#f8fafc', thread: '#e2e8f0', tulip: '#cbd5e1' },
        blue:     { nameEs: 'Azul',     nameEn: 'Blue',     swatch: '#38bdf8', dark: '#0c4a6e', mid: '#0284c7', light: '#bae6fd', thread: '#7dd3fc', tulip: '#38bdf8' },
        gold:     { nameEs: 'Dorado',   nameEn: 'Gold',     swatch: '#facc15', dark: '#713f12', mid: '#ca8a04', light: '#fef08a', thread: '#fde047', tulip: '#eab308' },
        emerald:  { nameEs: 'Verde',    nameEn: 'Green',    swatch: '#34d399', dark: '#064e3b', mid: '#059669', light: '#a7f3d0', thread: '#6ee7b7', tulip: '#10b981' },
        purple:   { nameEs: 'Violeta',  nameEn: 'Violet',   swatch: '#c084fc', dark: '#4c1d95', mid: '#7c3aed', light: '#e9d5ff', thread: '#d8b4fe', tulip: '#a855f7' },
        crimson:  { nameEs: 'Rojo',     nameEn: 'Red',      swatch: '#fb7185', dark: '#881337', mid: '#e11d48', light: '#fecdd3', thread: '#fda4af', tulip: '#f43f5e' }
    };

    const screwStyleState = {
        colorKey: 'blue',
        diamMm: 5.5,
        scope: 'all',          // 'all' | 'selected'
        showLabels: true,
        vbtCount: 2,           // 1 = 1 tornillo por cuerpo, 2 = doble tornillo (Dual-Cord)
        showTetherCord: true,  // true = cuerda visible, false = radiolúcida (Rx real)
        panelCollapsed: false,
        selectedRodId: null,
        selectedIdx: -1
    };

    let impDragState = null;   // { type: 'rodPoint'|'screwTip'|'rodText', item, index, offX, offY }
    let impTapStart = null;
    let lastRodTapTs = 0;

    if (typeof I18N !== 'undefined') {
        Object.assign(I18N.en, {
            mod_7b_imp: "7B. Pedicle Screws, Rods & ASC-R",
            imp_sub: "Pedicle Screws, Sleek Rods & ASC-R (Anterior Release)",
            btn_rod_sag: "🔩 1. Sagittal Rod & Screws",
            btn_rod_cor: "🔩 2. Coronal Rods (AP - 2 Sides)",
            btn_rod_end: "✅ Finish Current Construct",
            btn_vbt_hdr: "ASC-R (Anterior Scoliosis Correction w/ Release)",
            btn_vbt_ap: "🧵 ASC-R AP (Body)",
            btn_vbt_lat: "🧵 ASC-R Lat (Heads)",
            vbt_lvl_lbl: "Per level:",
            vbt_cord_on: "Cord: ON",
            vbt_cord_off: "Cord: X-Ray",
            btn_rod_panel: "📐 3. Live Panel (Coronal / ASC-R)",
            imp_style_hdr: "Screw Customization",
            imp_scope_all: "All",
            imp_scope_one: "Selected",
            imp_color_lbl: "Color:",
            imp_diam_lbl: "Diameter (mm):",
            imp_slen_lbl: "Length:",
            imp_lbl_toggle: "Show sizes",
            imp_title: "Coronal / ASC-R Control & Tension (AP)",
            imp_len_lbl: "Rod / ASC-R Cord Length:",
            imp_bend_lbl: "AP Alignment:",
            imp_cor_sec: "Coronal Reduction / ASC-R Cord Tension",
            imp_cor_pct: "ASC-R Tension / Rod Translation:",
            imp_cobb_lbl: "Coronal Cobb (Pre → Post):",
            imp_gain_lbl: "Correction / Apical Derotation:",
            imp_bal_lbl: "Coronal Balance (C7-CSVL):"
        });
        Object.assign(I18N.es, {
            mod_7b_imp: "7B. Tornillos, Barras y ASC-R",
            imp_sub: "Tornillos Realistas, Barras y ASC-R (Corrección Anterior)",
            btn_rod_sag: "🔩 1. Barra y Tornillos Sagitales",
            btn_rod_cor: "🔩 2. Barras Coronales (AP - 2 Lados)",
            btn_rod_end: "✅ Terminar Montaje Actual",
            btn_vbt_hdr: "ASC-R (Corrección Anterior con Liberación)",
            btn_vbt_ap: "🧵 ASC-R AP (Cuerpo)",
            btn_vbt_lat: "🧵 ASC-R Lat (Cabezal)",
            vbt_lvl_lbl: "Por nivel:",
            vbt_cord_on: "Cuerda: Sí",
            vbt_cord_off: "Cuerda: Rx",
            btn_rod_panel: "📐 3. Panel en Vivo (Coronal / ASC-R)",
            imp_style_hdr: "Personalizar Tornillos",
            imp_scope_all: "Todos",
            imp_scope_one: "Individual",
            imp_color_lbl: "Color:",
            imp_diam_lbl: "Diámetro (mm):",
            imp_slen_lbl: "Longitud:",
            imp_lbl_toggle: "Mostrar medidas",
            imp_title: "Control Coronal y Tensión ASC-R (AP)",
            imp_len_lbl: "Longitud Barra / Cuerda:",
            imp_bend_lbl: "Alineación AP:",
            imp_cor_sec: "Reducción Coronal / Tensión de Cuerda ASC-R",
            imp_cor_pct: "Tensión Cuerda / Reducción a Barra:",
            imp_cobb_lbl: "Cobb Coronal (Base → Logrado):",
            imp_gain_lbl: "Corrección / Desrotación Apical:",
            imp_bal_lbl: "Balance Coronal (C7-CSVL):"
        });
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

    function isVbtAp(rod) { return !!(rod && rod.subType === 'vbt_ap'); }
    function isVbtLat(rod) { return !!(rod && rod.subType === 'vbt_lat'); }
    function isVbt(rod) { return isVbtAp(rod) || isVbtLat(rod); }
    function isCoronalDeformable(rod) { return !!(rod && (rod.subType === 'coronal' || rod.subType === 'vbt_ap')); }
    function hasScrewShaft(rod) { return !!(rod && (rod.subType === 'sagittal' || rod.subType === 'vbt_ap' || !rod.subType)); }

    function getPalette(key) {
        return SCREW_PALETTE[key] || SCREW_PALETTE.blue;
    }

    function getScrewProp(rod, idx) {
        if (!rod) {
            return {
                colorKey: screwStyleState.colorKey,
                diamMm: screwStyleState.diamMm,
                count: screwStyleState.vbtCount
            };
        }
        const p = (rod.screwProps && rod.screwProps[idx]) ? rod.screwProps[idx] : null;
        return {
            colorKey: (p && p.colorKey) ? p.colorKey : (rod.screwColorKey || screwStyleState.colorKey),
            diamMm: (p && p.diamMm) ? p.diamMm : (rod.screwDiamMm || screwStyleState.diamMm),
            count: (p && (p.count === 1 || p.count === 2)) ? p.count : (isVbt(rod) ? (rod.vbtDefaultCount || 2) : 1)
        };
    }

    function ensureScrewProps(rod) {
        if (!rod || !rod.points) return;
        if (!rod.screwColorKey) rod.screwColorKey = screwStyleState.colorKey;
        if (!rod.screwDiamMm) rod.screwDiamMm = screwStyleState.diamMm;
        if (isVbt(rod) && !rod.vbtDefaultCount) rod.vbtDefaultCount = screwStyleState.vbtCount;
        if (!Array.isArray(rod.screwProps)) rod.screwProps = [];
        for (let i = 0; i < rod.points.length; i++) {
            if (!rod.screwProps[i]) {
                rod.screwProps[i] = {
                    colorKey: rod.screwColorKey,
                    diamMm: rod.screwDiamMm,
                    count: isVbt(rod) ? (rod.vbtDefaultCount || 2) : 1
                };
            } else if (isVbt(rod) && rod.screwProps[i].count !== 1 && rod.screwProps[i].count !== 2) {
                rod.screwProps[i].count = rod.vbtDefaultCount || 2;
            }
        }
    }

    function countConstructScrews(rod) {
        if (!rod || !rod.points) return 0;
        if (!isVbt(rod)) return rod.points.length;
        ensureScrewProps(rod);
        let total = 0;
        for (let i = 0; i < rod.points.length; i++) {
            total += (getScrewProp(rod, i).count === 2 ? 2 : 1);
        }
        return total;
    }

    function getActiveRodAndIndex() {
        const rods = (typeof measurements !== 'undefined' && Array.isArray(measurements))
            ? measurements.filter(m => m.type === 'rod' && m.points && m.points.length > 0)
            : [];
        if (!rods.length) return { rods: [], rod: null, idx: -1 };
        let selRod = rods.find(r => r.id === screwStyleState.selectedRodId) || rods[rods.length - 1];
        let idx = (screwStyleState.selectedIdx >= 0 && screwStyleState.selectedIdx < selRod.points.length)
            ? screwStyleState.selectedIdx
            : selRod.points.length - 1;
        return { rods, rod: selRod, idx };
    }

    function applyScrewColor(colorKey) {
        if (!SCREW_PALETTE[colorKey]) return;
        screwStyleState.colorKey = colorKey;
        const { rods, rod, idx } = getActiveRodAndIndex();

        if (screwStyleState.scope === 'selected' && rod && idx >= 0) {
            ensureScrewProps(rod);
            rod.screwProps[idx].colorKey = colorKey;
        } else {
            rods.forEach(r => {
                ensureScrewProps(r);
                r.screwColorKey = colorKey;
                for (let i = 0; i < r.points.length; i++) {
                    r.screwProps[i].colorKey = colorKey;
                }
            });
        }
        refreshStyleControlsUI();
        if (typeof draw === 'function') draw();
    }

    function applyScrewDiameter(diamMm) {
        screwStyleState.diamMm = diamMm;
        const { rods, rod, idx } = getActiveRodAndIndex();

        if (screwStyleState.scope === 'selected' && rod && idx >= 0) {
            ensureScrewProps(rod);
            rod.screwProps[idx].diamMm = diamMm;
        } else {
            rods.forEach(r => {
                ensureScrewProps(r);
                r.screwDiamMm = diamMm;
                for (let i = 0; i < r.points.length; i++) {
                    r.screwProps[i].diamMm = diamMm;
                }
            });
        }
        refreshStyleControlsUI();
        if (typeof draw === 'function') draw();
    }

    function applyVbtLevelCount(countVal) {
        screwStyleState.vbtCount = (countVal === 1) ? 1 : 2;
        const { rod, idx } = getActiveRodAndIndex();
        if (activeTool !== 'rod' && rod && isVbt(rod) && idx >= 0) {
            ensureScrewProps(rod);
            if (screwStyleState.scope === 'selected') {
                rod.screwProps[idx].count = screwStyleState.vbtCount;
            } else {
                rod.vbtDefaultCount = screwStyleState.vbtCount;
                for (let i = 0; i < rod.points.length; i++) {
                    rod.screwProps[i].count = screwStyleState.vbtCount;
                }
            }
            if (typeof draw === 'function') draw();
        }
        refreshStyleControlsUI();
    }

    function flipActiveVbtDirection() {
        const { rods, rod } = getActiveRodAndIndex();
        const targets = (screwStyleState.scope === 'selected' && rod && isVbtAp(rod))
            ? [rod]
            : rods.filter(isVbtAp);
        if (!targets.length) return;

        targets.forEach(r => {
            r.vbtDir = (r.vbtDir === -1) ? 1 : -1;
            if (Array.isArray(r.screwVecs)) {
                r.screwVecs.forEach(v => {
                    if (v) v.dx = -v.dx;
                });
            }
        });
        if (typeof draw === 'function') draw();
    }

    function applyScrewLengthMm(targetMm) {
        const { rods, rod, idx } = getActiveRodAndIndex();
        const cmVal = window.cmPerPx;
        const targetPx = cmVal ? ((targetMm / 10) / cmVal) : (targetMm * 1.15);

        const resizeOne = (r, i) => {
            if (!hasScrewShaft(r)) return;
            ensureScrewVectors(r, gazeDirection, cmVal);
            const v = r.screwVecs[i];
            if (!v) return;
            const curLen = Math.hypot(v.dx, v.dy) || 1;
            const ux = v.dx / curLen, uy = v.dy / curLen;
            r.screwVecs[i] = { dx: ux * targetPx, dy: uy * targetPx };
        };

        if (screwStyleState.scope === 'selected' && rod && idx >= 0) {
            resizeOne(rod, idx);
        } else {
            rods.forEach(r => {
                if (hasScrewShaft(r)) {
                    for (let i = 0; i < r.points.length; i++) resizeOne(r, i);
                }
            });
        }
        const lbl = document.getElementById('imp-slen-val');
        if (lbl) lbl.innerText = cmVal ? `${Math.round(targetMm)} mm` : `${Math.round(targetPx)} px`;
        if (typeof draw === 'function') draw();
    }

    function refreshStyleControlsUI() {
        const sAll = document.getElementById('imp-scope-all');
        const sOne = document.getElementById('imp-scope-one');
        if (sAll && sOne) {
            const isAll = screwStyleState.scope === 'all';
            sAll.className = isAll
                ? 'px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-600 text-white'
                : 'px-2 py-0.5 rounded text-[10px] font-semibold bg-gray-800 text-gray-400 hover:text-white';
            sOne.className = !isAll
                ? 'px-2 py-0.5 rounded text-[10px] font-bold bg-amber-600 text-white'
                : 'px-2 py-0.5 rounded text-[10px] font-semibold bg-gray-800 text-gray-400 hover:text-white';
        }

        // Sincronizar botones 1×/2× y Cuerda tanto en el panel 7B como en el panel flotante (#implants-box)
        [['imp-vbt-1x', 'imp-vbt-2x'], ['imp-fl-vbt-1x', 'imp-fl-vbt-2x']].forEach(([id1, id2]) => {
            const c1 = document.getElementById(id1);
            const c2 = document.getElementById(id2);
            if (c1 && c2) {
                const is1 = screwStyleState.vbtCount === 1;
                c1.className = is1
                    ? 'px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-600 text-white border border-cyan-400'
                    : 'px-2 py-0.5 rounded text-[10px] font-semibold bg-gray-800 text-gray-300 border border-gray-700 hover:bg-gray-700';
                c2.className = !is1
                    ? 'px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-600 text-white border border-cyan-400'
                    : 'px-2 py-0.5 rounded text-[10px] font-semibold bg-gray-800 text-gray-300 border border-gray-700 hover:bg-gray-700';
            }
        });

        ['imp-vbt-cord', 'imp-fl-vbt-cord'].forEach(cid => {
            const cordBtn = document.getElementById(cid);
            if (cordBtn) {
                const on = screwStyleState.showTetherCord;
                cordBtn.innerText = on ? t('vbt_cord_on') : t('vbt_cord_off');
                cordBtn.className = on
                    ? 'px-2 py-0.5 rounded text-[10px] font-bold bg-teal-700/90 text-teal-100 border border-teal-400'
                    : 'px-2 py-0.5 rounded text-[10px] font-semibold bg-gray-800 text-gray-400 border border-gray-700';
            }
        });

        // Botón "Terminar Montaje" visible en el panel flotante mientras se está trazando un VBT o barra
        const flFin = document.getElementById('imp-fl-finish');
        if (flFin) {
            const isPlacing = (activeTool === 'rod' && currentMeasurement && currentMeasurement.type === 'rod');
            flFin.classList.toggle('hidden', !isPlacing);
            flFin.innerText = t('btn_rod_end');
        }

        document.querySelectorAll('[data-screw-color]').forEach(btn => {
            const active = btn.getAttribute('data-screw-color') === screwStyleState.colorKey;
            btn.style.boxShadow = active ? '0 0 0 2px #ffffff, 0 0 0 4px #6366f1' : 'none';
            btn.style.transform = active ? 'scale(1.12)' : 'scale(1)';
        });

        document.querySelectorAll('[data-screw-diam]').forEach(btn => {
            const active = Number(btn.getAttribute('data-screw-diam')) === Number(screwStyleState.diamMm);
            btn.className = active
                ? 'flex-1 py-1 rounded text-[10px] font-bold bg-sky-600 text-white border border-sky-400'
                : 'flex-1 py-1 rounded text-[10px] font-semibold bg-gray-800 text-gray-300 border border-gray-700 hover:bg-gray-700';
        });

        const { rod, idx } = getActiveRodAndIndex();
        const sl = document.getElementById('imp-slen-slider');
        const lbl = document.getElementById('imp-slen-val');
        if (sl && lbl && rod && hasScrewShaft(rod) && idx >= 0 && rod.screwVecs && rod.screwVecs[idx]) {
            const v = rod.screwVecs[idx];
            const lenPx = Math.hypot(v.dx, v.dy);
            if (window.cmPerPx) {
                const mm = Math.max(20, Math.min(70, Math.round(lenPx * window.cmPerPx * 10)));
                sl.value = mm;
                lbl.innerText = `${mm} mm`;
            } else {
                const approxMm = Math.max(20, Math.min(70, Math.round(lenPx / 1.15)));
                sl.value = approxMm;
                lbl.innerText = `${Math.round(lenPx)} px`;
            }
        }
    }

    // Inyectar tarjeta 7B en el panel lateral
    const rsHeader = document.querySelector('[data-i18n="mod_7"]');
    if (rsHeader && rsHeader.parentElement) {
        const swatchesHtml = Object.keys(SCREW_PALETTE).map(k => {
            const p = SCREW_PALETTE[k];
            return `<button type="button" data-screw-color="${k}" title="${p.nameEs} / ${p.nameEn}" style="background:${p.swatch};width:20px;height:20px;border-radius:9999px;border:1px solid rgba(255,255,255,0.45);transition:transform 0.15s;cursor:pointer;"></button>`;
        }).join('');

        const diamBtnsHtml = [4.5, 5.5, 6.5, 7.5].map(d =>
            `<button type="button" data-screw-diam="${d}" class="flex-1 py-1 rounded text-[10px] font-semibold bg-gray-800 text-gray-300 border border-gray-700">${d}</button>`
        ).join('');

        const impCard = document.createElement('div');
        impCard.className = "border border-indigo-700 rounded-lg overflow-hidden";
        impCard.innerHTML = `
            <div class="bg-indigo-900/40 px-3 py-2 text-sm font-semibold text-indigo-300" data-i18n="mod_7b_imp">7B. Pedicle Screws, Rods & ASC-R</div>
            <div class="p-3 bg-gray-900/50 space-y-2">
                <span class="text-[10px] text-gray-400 uppercase tracking-wider block" data-i18n="imp_sub">Pedicle Screws, Sleek Rods & ASC-R (Anterior Release)</span>
                <button id="btn-rod-sag" onclick="startOrFinishRod('sagittal')" class="tool-btn w-full border border-indigo-600/60 bg-indigo-950/30 rounded px-2 py-2 text-xs text-indigo-300 hover:bg-indigo-900/50 font-bold flex justify-center items-center" data-i18n="btn_rod_sag">🔩 1. Sagittal Rod & Screws</button>
                <button id="btn-rod-cor" onclick="startOrFinishRod('coronal')" class="tool-btn w-full border border-purple-600/60 bg-purple-950/30 rounded px-2 py-2 text-xs text-purple-300 hover:bg-purple-900/50 font-bold flex justify-center items-center" data-i18n="btn_rod_cor">🔩 2. Coronal Rods (AP - 2 Sides)</button>

                <div class="bg-cyan-950/35 border border-cyan-700/60 rounded-lg p-2 space-y-1.5">
                    <span class="text-[10px] font-bold text-cyan-300 uppercase tracking-wide block" data-i18n="btn_vbt_hdr">ASC-R (Anterior Scoliosis Correction w/ Release)</span>
                    <div class="grid grid-cols-2 gap-1.5">
                        <button id="btn-vbt-ap" onclick="startOrFinishRod('vbt_ap')" class="tool-btn border border-cyan-500/70 bg-cyan-900/40 rounded px-1.5 py-1.5 text-[11px] text-cyan-200 hover:bg-cyan-700/60 font-bold flex justify-center items-center" data-i18n="btn_vbt_ap">🧵 ASC-R AP (Body)</button>
                        <button id="btn-vbt-lat" onclick="startOrFinishRod('vbt_lat')" class="tool-btn border border-teal-500/70 bg-teal-900/40 rounded px-1.5 py-1.5 text-[11px] text-teal-200 hover:bg-teal-700/60 font-bold flex justify-center items-center" data-i18n="btn_vbt_lat">🧵 ASC-R Lat (Heads)</button>
                    </div>
                    <div class="flex items-center justify-between gap-1 pt-0.5">
                        <div class="flex items-center gap-1">
                            <span class="text-[10px] text-gray-400" data-i18n="vbt_lvl_lbl">Per level:</span>
                            <button type="button" id="imp-vbt-1x" title="1 screw in vertebral body">1×</button>
                            <button type="button" id="imp-vbt-2x" title="2 parallel screws (Dual-Cord)">2×</button>
                        </div>
                        <div class="flex items-center gap-1">
                            <button type="button" id="imp-vbt-cord">Cord: ON</button>
                            <button type="button" id="imp-vbt-flip" title="Flip ASC-R screw side / Voltear lado" class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-gray-800 hover:bg-gray-700 text-cyan-300 border border-gray-700">⇄</button>
                        </div>
                    </div>
                </div>

                <button onclick="showRodPanel()" class="w-full border border-purple-500 bg-purple-600/20 rounded px-2 py-2 text-xs font-bold text-purple-300 hover:bg-purple-600 hover:text-white transition-colors flex justify-center items-center shadow-lg" data-i18n="btn_rod_panel">📐 3. Live Panel (Coronal / ASC-R)</button>

                <div class="bg-gray-950/80 border border-gray-800 rounded-lg p-2.5 space-y-2 mt-1">
                    <div class="flex justify-between items-center gap-1">
                        <span class="text-[10px] font-bold text-sky-400 uppercase tracking-wide" data-i18n="imp_style_hdr">Screw Customization</span>
                        <div class="flex items-center gap-1">
                            <button type="button" id="imp-scope-all" data-i18n="imp_scope_all" class="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-600 text-white">All</button>
                            <button type="button" id="imp-scope-one" data-i18n="imp_scope_one" class="px-2 py-0.5 rounded text-[10px] font-semibold bg-gray-800 text-gray-400">Selected</button>
                        </div>
                    </div>

                    <div class="flex items-center justify-between gap-2">
                        <span class="text-[10px] text-gray-400" data-i18n="imp_color_lbl">Color:</span>
                        <div class="flex items-center gap-2">${swatchesHtml}</div>
                    </div>

                    <div class="space-y-1">
                        <span class="text-[10px] text-gray-400 block" data-i18n="imp_diam_lbl">Diameter (mm):</span>
                        <div class="flex gap-1">${diamBtnsHtml}</div>
                    </div>

                    <div class="space-y-1">
                        <div class="flex justify-between text-[10px]">
                            <span class="text-gray-400" data-i18n="imp_slen_lbl">Length:</span>
                            <span id="imp-slen-val" class="font-bold text-amber-300">45 mm</span>
                        </div>
                        <input type="range" id="imp-slen-slider" min="20" max="70" value="45" class="w-full accent-amber-400 cursor-pointer">
                    </div>

                    <label class="flex items-center justify-between text-[10px] text-gray-300 pt-0.5 cursor-pointer select-none">
                        <span data-i18n="imp_lbl_toggle">Show sizes</span>
                        <input type="checkbox" id="imp-show-labels" checked class="accent-sky-500 w-3.5 h-3.5">
                    </label>
                </div>
            </div>
        `;
        rsHeader.parentElement.parentNode.insertBefore(impCard, rsHeader.parentElement);

        document.getElementById('imp-scope-all').onclick = () => { screwStyleState.scope = 'all'; refreshStyleControlsUI(); };
        document.getElementById('imp-scope-one').onclick = () => { screwStyleState.scope = 'selected'; refreshStyleControlsUI(); };
        document.getElementById('imp-vbt-1x').onclick = () => applyVbtLevelCount(1);
        document.getElementById('imp-vbt-2x').onclick = () => applyVbtLevelCount(2);
        document.getElementById('imp-vbt-cord').onclick = () => {
            screwStyleState.showTetherCord = !screwStyleState.showTetherCord;
            refreshStyleControlsUI();
            if (typeof draw === 'function') draw();
        };
        document.getElementById('imp-vbt-flip').onclick = flipActiveVbtDirection;

        impCard.querySelectorAll('[data-screw-color]').forEach(btn => {
            btn.onclick = () => applyScrewColor(btn.getAttribute('data-screw-color'));
        });
        impCard.querySelectorAll('[data-screw-diam]').forEach(btn => {
            btn.onclick = () => applyScrewDiameter(Number(btn.getAttribute('data-screw-diam')));
        });
        document.getElementById('imp-slen-slider').addEventListener('input', function() {
            applyScrewLengthMm(Number(this.value) || 45);
        });
        document.getElementById('imp-show-labels').addEventListener('change', function() {
            screwStyleState.showLabels = !!this.checked;
            if (typeof draw === 'function') draw();
        });
        refreshStyleControlsUI();
    }

    // Panel flotante en pantalla (#implants-box) con controles rápidos VBT + Coronal
    const mainContainer = document.getElementById('canvas-container');
    if (mainContainer) {
        const rodModal = document.createElement('div');
        rodModal.id = "implants-box";
        rodModal.className = "hidden absolute top-14 right-2 sm:right-4 bg-gray-900/95 border border-purple-500 rounded-xl shadow-2xl z-40 backdrop-blur-md select-none overflow-hidden";
        rodModal.style.width = window.innerWidth < 640 ? '275px' : '320px';
        rodModal.style.maxWidth = '92vw';
        rodModal.innerHTML = `
            <div id="rod-modal-hdr" class="flex justify-between items-center bg-gray-950 px-3 py-2 border-b border-gray-800 cursor-move">
                <h3 class="text-purple-300 font-bold text-xs pointer-events-none" data-i18n="imp_title">Coronal / ASC-R Control & Tension (AP)</h3>
                <div class="flex items-center gap-1">
                    <button type="button" id="rod-modal-min" class="text-gray-300 hover:text-white bg-gray-800 rounded px-1.5 py-0.5 text-xs font-bold leading-none">−</button>
                    <button type="button" onclick="document.getElementById('implants-box').classList.add('hidden')" class="text-gray-300 hover:text-white bg-gray-800 rounded px-1.5 py-0.5 text-xs font-bold leading-none">&times;</button>
                </div>
            </div>
            <div id="rod-modal-body" class="p-3 text-xs text-gray-300 space-y-2.5 cursor-default max-h-[72vh] overflow-y-auto">
                <button type="button" id="imp-fl-finish" class="hidden w-full bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold py-1.5 px-3 rounded-lg text-xs border border-emerald-400 shadow">✅ Terminar Montaje Actual</button>

                <!-- Controles rápidos VBT sobre la placa (sin abrir el menú izquierdo) -->
                <div class="bg-cyan-950/40 border border-cyan-700/60 rounded-lg p-2 space-y-1.5">
                    <div class="flex items-center justify-between gap-1">
                        <div class="flex items-center gap-1">
                            <span class="text-[10px] text-cyan-300 font-bold">ASC-R:</span>
                            <button type="button" id="imp-fl-vbt-1x">1×</button>
                            <button type="button" id="imp-fl-vbt-2x">2×</button>
                        </div>
                        <div class="flex items-center gap-1">
                            <button type="button" id="imp-fl-vbt-cord">Cord: ON</button>
                            <button type="button" id="imp-fl-vbt-flip" title="Voltear lado / Flip side" class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-gray-800 hover:bg-gray-700 text-cyan-300 border border-gray-700">⇄</button>
                        </div>
                    </div>
                    <div class="text-[9.5px] text-cyan-200/80">💡 Arrastra cualquier cabeza para mover el tornillo; punta amarilla = largo.</div>
                </div>

                <div class="bg-gray-800/70 border border-purple-700/60 rounded-lg p-2.5 space-y-2">
                    <span class="text-[10px] text-purple-300 font-bold uppercase tracking-wider block" data-i18n="imp_cor_sec">Coronal Reduction / ASC-R Cord Tension</span>
                    <div>
                        <div class="flex justify-between mb-1"><span class="text-[11px] text-gray-300" data-i18n="imp_cor_pct">ASC-R Tension / Rod Translation:</span><span id="imp-cor-val" class="font-bold text-purple-300">0%</span></div>
                        <input type="range" id="imp-cor-slider" min="0" max="100" value="0" class="w-full accent-purple-500 cursor-pointer">
                    </div>
                    <div class="space-y-1 pt-1.5 border-t border-gray-700 text-[11px]">
                        <div class="flex justify-between items-center"><span class="text-gray-400" data-i18n="imp_cobb_lbl">Coronal Cobb (Pre → Post):</span><span id="imp-cobb-val" class="font-bold text-emerald-400">-</span></div>
                        <div class="flex justify-between items-center"><span class="text-gray-400" data-i18n="imp_gain_lbl">Correction / Apical Derotation:</span><span id="imp-gain-val" class="font-bold text-sky-400">-</span></div>
                        <div class="flex justify-between items-center"><span class="text-gray-400" data-i18n="imp_bal_lbl">Coronal Balance (C7-CSVL):</span><span id="imp-bal-val" class="font-bold text-amber-300">-</span></div>
                    </div>
                </div>

                <div class="bg-gray-800/70 border border-gray-700 rounded-lg p-2 space-y-1">
                    <div class="flex justify-between items-center">
                        <span class="text-[10px] text-purple-300 font-bold uppercase">AP / ASC-R Construct</span>
                        <button type="button" onclick="clearAllRods()" class="text-[10px] bg-red-700/80 hover:bg-red-600 text-white px-2 py-0.5 rounded font-bold">🗑️ Clear All</button>
                    </div>
                    <div class="flex justify-between text-[10.5px]"><span class="text-gray-400" data-i18n="imp_len_lbl">Rod / ASC-R Cord Length:</span><span id="imp-len-val" class="font-bold text-white">-</span></div>
                    <div class="flex justify-between text-[10.5px]"><span class="text-gray-400" data-i18n="imp_bend_lbl">AP Alignment:</span><span id="imp-bend-val" class="font-bold text-purple-300">-</span></div>
                </div>
            </div>
        `;
        mainContainer.appendChild(rodModal);

        // Arrastre táctil y mouse propio solo desde cabecera + aislamiento de eventos
        ['mousedown', 'touchstart', 'pointerdown', 'wheel'].forEach(evt => {
            rodModal.addEventListener(evt, e => e.stopPropagation(), { passive: evt === 'wheel' || evt === 'touchstart' });
        });

        const hdr = document.getElementById('rod-modal-hdr');
        let dragBox = null;
        const startBoxDrag = (cx, cy) => {
            const r = rodModal.getBoundingClientRect();
            const pr = (rodModal.offsetParent || document.body).getBoundingClientRect();
            rodModal.style.right = 'auto';
            rodModal.style.left = `${r.left - pr.left}px`;
            rodModal.style.top = `${r.top - pr.top}px`;
            dragBox = { sx: cx, sy: cy, ox: r.left - pr.left, oy: r.top - pr.top };
        };
        const moveBoxDrag = (cx, cy) => {
            if (!dragBox) return;
            const pw = rodModal.offsetParent ? rodModal.offsetParent.clientWidth : window.innerWidth;
            const ph = rodModal.offsetParent ? rodModal.offsetParent.clientHeight : window.innerHeight;
            rodModal.style.left = `${Math.max(4, Math.min(pw - rodModal.offsetWidth - 4, dragBox.ox + (cx - dragBox.sx)))}px`;
            rodModal.style.top = `${Math.max(4, Math.min(ph - 42, dragBox.oy + (cy - dragBox.sy)))}px`;
        };
        const endBoxDrag = () => { dragBox = null; };

        hdr.addEventListener('mousedown', e => { if (e.target.tagName !== 'BUTTON') startBoxDrag(e.clientX, e.clientY); });
        window.addEventListener('mousemove', e => { if (dragBox) moveBoxDrag(e.clientX, e.clientY); });
        window.addEventListener('mouseup', endBoxDrag);

        hdr.addEventListener('touchstart', e => { if (e.target.tagName !== 'BUTTON' && e.touches.length === 1) startBoxDrag(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
        window.addEventListener('touchmove', e => { if (dragBox && e.touches.length === 1) moveBoxDrag(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
        window.addEventListener('touchend', endBoxDrag);

        document.getElementById('rod-modal-min').onclick = () => {
            screwStyleState.panelCollapsed = !screwStyleState.panelCollapsed;
            document.getElementById('rod-modal-body').classList.toggle('hidden', screwStyleState.panelCollapsed);
            document.getElementById('rod-modal-min').innerText = screwStyleState.panelCollapsed ? '+' : '−';
        };

        document.getElementById('imp-fl-finish').onclick = () => {
            if (activeTool === 'rod' && currentMeasurement && currentMeasurement.type === 'rod' && currentMeasurement.points.length >= 2) {
                finishCurrentRodConstruct();
            }
        };
        document.getElementById('imp-fl-vbt-1x').onclick = () => applyVbtLevelCount(1);
        document.getElementById('imp-fl-vbt-2x').onclick = () => applyVbtLevelCount(2);
        document.getElementById('imp-fl-vbt-cord').onclick = () => {
            screwStyleState.showTetherCord = !screwStyleState.showTetherCord;
            refreshStyleControlsUI();
            if (typeof draw === 'function') draw();
        };
        document.getElementById('imp-fl-vbt-flip').onclick = flipActiveVbtDirection;

        const corSl = document.getElementById('imp-cor-slider');
        corSl.addEventListener('input', function() {
            window.coronalCorrPct = Number(this.value) || 0;
            document.getElementById('imp-cor-val').innerText = `${window.coronalCorrPct}%`;
            draw();
        });
        refreshStyleControlsUI();
    }

    // 1. GESTIÓN DE VECTORES DE TORNILLOS (SAGITALES Y VBT AP HORIZONTALES)
    function getOsteotomyRotAtBasePoint(basePt, measList) {
        if (!window.ostSimActive || typeof computeOsteotomyGeometry !== 'function') return 0;
        let osts = (measList || measurements).filter(m => m.type === 'osteotomy' && m.points && m.points.length === 3);
        let totalRot = 0;
        osts.forEach(o => {
            let g = computeOsteotomyGeometry(o, true);
            if (g && ((basePt.x - g.p1.x) * g.nx + (basePt.y - g.p1.y) * g.ny) > 0) {
                totalRot += g.rotAngle;
            }
        });
        return totalRot;
    }

    function getLocalTangentAngle(pts, idx) {
        if (!pts || pts.length < 2) return Math.PI / 2;
        const pPrev = pts[Math.max(0, idx - 1)];
        const pNext = pts[Math.min(pts.length - 1, idx + 1)];
        let dx = pNext.x - pPrev.x;
        let dy = pNext.y - pPrev.y;
        if (dy < 0) { dx = -dx; dy = -dy; }
        return Math.atan2(dy, dx);
    }

    function getVbtCoronalDeltaRot(rod, idx) {
        if (!isVbtAp(rod) || !window.coronalCorrPct || !rod._corBasePoints || rod._corBasePoints.length !== rod.points.length) {
            return 0;
        }
        const aBase = getLocalTangentAngle(rod._corBasePoints, idx);
        const aCur = getLocalTangentAngle(rod.points, idx);
        let diff = aCur - aBase;
        while (diff > Math.PI) diff -= 2 * Math.PI;
        while (diff < -Math.PI) diff += 2 * Math.PI;
        return diff;
    }

    function ensureScrewVectors(rod, stageGaze, stageCm) {
        if (!rod || !hasScrewShaft(rod) || !rod.points) return;
        ensureScrewProps(rod);
        if (!rod.screwVecs) rod.screwVecs = [];

        if (isVbtAp(rod)) {
            if (rod.vbtDir !== 1 && rod.vbtDir !== -1) {
                const imgMidX = (typeof bgImage !== 'undefined' && bgImage && bgImage.width) ? (bgImage.width / 2) : 400;
                rod.vbtDir = (rod.points[0] && rod.points[0].x > imgMidX) ? -1 : 1;
            }
            let defLenPx = stageCm ? (3.5 / stageCm) : 56;
            for (let i = 0; i < rod.points.length; i++) {
                if (!rod.screwVecs[i]) {
                    let tanAng = getLocalTangentAngle(rod.points, i);
                    let nx = -Math.sin(tanAng);
                    let ny = Math.cos(tanAng);
                    if (nx * rod.vbtDir < 0) { nx = -nx; ny = -ny; }
                    if (Math.abs(nx) < 0.3) { nx = rod.vbtDir; ny = 0; }
                    let mag = Math.hypot(nx, ny) || 1;
                    rod.screwVecs[i] = { dx: (nx / mag) * defLenPx, dy: (ny / mag) * defLenPx };
                }
            }
            return;
        }

        if (rod._lastGaze !== undefined && rod._lastGaze !== stageGaze) {
            rod.screwVecs.forEach(v => { if (v) v.dx = -v.dx; });
        }
        rod._lastGaze = stageGaze;

        let defLenPx = stageCm ? (4.5 / stageCm) : 52;
        for (let i = 0; i < rod.points.length; i++) {
            if (!rod.screwVecs[i]) {
                let next = rod.points[Math.min(rod.points.length - 1, i + 1)];
                let prev = rod.points[Math.max(0, i - 1)];
                let ty = next.y - prev.y, tx = next.x - prev.x;
                let sx = stageGaze, sy = -(tx * stageGaze) / (Math.abs(ty) > 5 ? ty : 25);
                let mag = Math.hypot(sx, sy) || 1;
                sx /= mag; sy /= mag;
                rod.screwVecs[i] = { dx: sx * defLenPx, dy: sy * defLenPx };
            }
        }
    }

    function getScrewTipWorld(rod, idx, measList, stageGaze, stageCm) {
        ensureScrewVectors(rod, stageGaze, stageCm);
        let pt = rod.points[idx];
        let rot = 0;
        if (isVbtAp(rod)) {
            rot = getVbtCoronalDeltaRot(rod, idx);
        } else {
            let basePt = (rod._basePoints && rod._basePoints[idx]) ? rod._basePoints[idx] : pt;
            rot = getOsteotomyRotAtBasePoint(basePt, measList);
        }
        let v = rod.screwVecs[idx] || { dx: (isVbtAp(rod) ? (rod.vbtDir || 1) : stageGaze) * 50, dy: 0 };
        let c = Math.cos(rot), s = Math.sin(rot);
        let rx = v.dx * c - v.dy * s;
        let ry = v.dx * s + v.dy * c;
        return { x: pt.x + rx, y: pt.y + ry, rot, lenPx: Math.hypot(v.dx, v.dy) };
    }

    // 2. MATEMÁTICA DE SPLINE Y REDUCCIÓN CORONAL (AP RODS + VBT AP TENSION)
    function getSpline(pts) {
        if (!pts || pts.length < 2) return pts || [];
        if (pts.length === 2) return [pts[0], pts[1]];
        let out = [];
        for (let i = 0; i < pts.length - 1; i++) {
            let p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
            for (let s = 0; s < 14; s++) {
                let t = s / 14, t2 = t * t, t3 = t2 * t;
                out.push({
                    x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
                    y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3)
                });
            }
        }
        out.push(pts[pts.length - 1]);
        return out;
    }

    function getCoronalShiftAtY(y, measList) {
        let corRods = (measList || measurements).filter(m => m.type === 'rod' && isCoronalDeformable(m) && m.points && m.points.length >= 2);
        if (!corRods.length || !window.coronalCorrPct) return 0;
        let alpha = window.coronalCorrPct / 100;
        let shifts = [];
        corRods.forEach(r => {
            let basePts = (r._corBasePoints && r._corBasePoints.length === r.points.length) ? r._corBasePoints : r.points;
            let sorted = basePts.slice().sort((a, b) => a.y - b.y);
            let top = sorted[0], bot = sorted[sorted.length - 1];
            if (y < top.y - 40 || y > bot.y + 40) return;
            let dy = (bot.y - top.y) || 1;
            let t = Math.max(0, Math.min(1, (y - top.y) / dy));
            let targetX = top.x + (bot.x - top.x) * t;
            let curX = targetX;
            for (let i = 0; i < sorted.length - 1; i++) {
                if (y >= sorted[i].y && y <= sorted[i + 1].y) {
                    let segT = (y - sorted[i].y) / ((sorted[i + 1].y - sorted[i].y) || 1);
                    curX = sorted[i].x + (sorted[i + 1].x - sorted[i].x) * segT;
                    break;
                }
            }
            shifts.push((targetX - curX) * alpha);
        });
        if (!shifts.length) return 0;
        return shifts.reduce((a, b) => a + b, 0) / shifts.length;
    }

    function applyCoronalKinematics(measList) {
        if (!measList) return;
        let alpha = (window.coronalCorrPct || 0) / 100;
        let corRods = measList.filter(m => m.type === 'rod' && isCoronalDeformable(m) && m.points && m.points.length >= 2);

        // Si el usuario está arrastrando un tornillo desde index.html (o nuestro drag directo) con alpha = 0, sincronizar base
        let activeDragItem = (impDragState && impDragState.item) || (typeof dragObj !== 'undefined' && dragObj && dragObj.item) || null;
        if (activeDragItem && activeDragItem.type === 'rod' && alpha === 0) {
            activeDragItem._corBasePoints = activeDragItem.points.map(p => ({ x: p.x, y: p.y }));
            activeDragItem._basePoints = activeDragItem.points.map(p => ({ x: p.x, y: p.y }));
        }

        corRods.forEach(r => {
            if (!r._corBasePoints || r._corBasePoints.length !== r.points.length) {
                r._corBasePoints = r.points.map(p => ({ x: p.x, y: p.y }));
            }
            if (alpha === 0) {
                // Cuando alpha = 0, mantener las posiciones editadas por el usuario (sin reemplazar referencias)
                if (r._wasCorDeformed) {
                    for (let i = 0; i < r.points.length; i++) {
                        r.points[i].x = r._corBasePoints[i].x;
                        r.points[i].y = r._corBasePoints[i].y;
                    }
                    r._wasCorDeformed = false;
                } else {
                    r._corBasePoints = r.points.map(p => ({ x: p.x, y: p.y }));
                }
                return;
            }
            r._wasCorDeformed = true;
            let sorted = r._corBasePoints.slice().sort((a, b) => a.y - b.y);
            let top = sorted[0], bot = sorted[sorted.length - 1], dy = (bot.y - top.y) || 1;
            for (let i = 0; i < r._corBasePoints.length; i++) {
                const bp = r._corBasePoints[i];
                let t = Math.max(0, Math.min(1, (bp.y - top.y) / dy));
                let straightX = top.x + (bot.x - top.x) * t;
                r.points[i].x = bp.x + (straightX - bp.x) * alpha;
                r.points[i].y = bp.y;
            }
        });

        measList.forEach(m => {
            if (m.type === 'cobb_coronal' && m.points && m.points.length === 4 && corRods.length > 0) {
                if (!m._corBasePoints || alpha === 0) {
                    if (alpha === 0 && m._corBasePoints) m.points = m._corBasePoints.map(p => ({ x: p.x, y: p.y }));
                    m._corBasePoints = m.points.map(p => ({ x: p.x, y: p.y }));
                    return;
                }
                let bp = m._corBasePoints;
                [[0, 1], [2, 3]].forEach(pair => {
                    let pA = bp[pair[0]], pB = bp[pair[1]];
                    let midY = (pA.y + pB.y) / 2;
                    let shiftX = getCoronalShiftAtY(midY, measList);
                    let midX = (pA.x + pB.x) / 2 + shiftX;
                    let ang = Math.atan2(pB.y - pA.y, pB.x - pA.x);
                    let newAng = ang * (1 - alpha * 0.85);
                    let halfL = Math.hypot(pB.x - pA.x, pB.y - pA.y) / 2;
                    m.points[pair[0]] = { x: midX - Math.cos(newAng) * halfL, y: midY - Math.sin(newAng) * halfL };
                    m.points[pair[1]] = { x: midX + Math.cos(newAng) * halfL, y: midY + Math.sin(newAng) * halfL };
                });
            }
        });
    }

    const prevDrawImage = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function(img, x, y) {
        if ((arguments.length === 3 || arguments.length === 5) && x === 0 && y === 0 && img === bgImage && this === ctx && window.coronalCorrPct > 0) {
            let corRods = measurements.filter(m => m.type === 'rod' && isCoronalDeformable(m) && m.points && m.points.length >= 2);
            if (corRods.length > 0) {
                const iw = img.naturalWidth || img.width;
                const ih = img.naturalHeight || img.height;
                const dstW = (arguments.length === 5 && arguments[3] > 0) ? arguments[3] : (img.width || iw);
                const dstH = (arguments.length === 5 && arguments[4] > 0) ? arguments[4] : (img.height || ih);
                if (iw > 10 && ih > 10) {
                    const scaleY = dstH / ih;
                    let strips = 70, stripH = dstH / strips;
                    for (let i = 0; i < strips; i++) {
                        let sy = i * stripH, midY = sy + stripH / 2;
                        let dx = getCoronalShiftAtY(midY, measurements);
                        let srcY = Math.max(0, Math.min(ih - 1, sy / scaleY));
                        let srcH = Math.max(1, Math.min(ih - srcY, (stripH + 1.2) / scaleY));
                        prevDrawImage.call(this, img, 0, srcY, iw, srcH, dx, srcY * scaleY, dstW, srcH * scaleY);
                    }
                    return;
                }
            }
        }
        return prevDrawImage.apply(this, arguments);
    };

    function computeRodStats(rod, cmVal) {
        if (!rod || !rod.points || rod.points.length < 2) return null;
        let sp = getSpline(rod.points.slice().sort((a, b) => b.y - a.y));
        let lenPx = 0;
        for (let i = 1; i < sp.length; i++) lenPx += Math.hypot(sp[i].x - sp[i - 1].x, sp[i].y - sp[i - 1].y);
        let n = sp.length - 1;
        let a1 = Math.atan2(sp[1].y - sp[0].y, sp[1].x - sp[0].x), a2 = Math.atan2(sp[n].y - sp[n - 1].y, sp[n].x - sp[n - 1].x);
        let bend = Math.abs((a2 - a1) * 180 / Math.PI);
        if (bend > 180) bend = 360 - bend;
        return { len: cmVal ? lenPx * cmVal : lenPx, unit: cmVal ? 'cm' : 'px', bend: Math.round(bend) };
    }

    // 3. RENDERIZADO DE TORNILLOS REALISTAS (POSTERIOR Y VBT VERTEBRAL BODY)
    function computeScrewWidthPx(lenPx, diamMm, stageCm, sc) {
        let w;
        if (stageCm && stageCm > 0) {
            w = (diamMm / 10) / stageCm;
            w = Math.max(3.4 / sc, Math.min(lenPx * 0.34, w));
        } else {
            w = Math.max(4.6 / sc, Math.min(lenPx * 0.23, lenPx * 0.135 * (diamMm / 5.5)));
        }
        return w;
    }

    function getVbtDualAnchors(pt, tip, prop, stageCm, sc) {
        const dx = tip.x - pt.x;
        const dy = tip.y - pt.y;
        const len = Math.hypot(dx, dy) || 1;
        const diamMm = Number(prop.diamMm) || 5.5;
        const shaftW = computeScrewWidthPx(len, diamMm, stageCm, sc);
        if (prop.count !== 2) return { p1: pt, tip1: tip, p2: null, tip2: null, shaftW, len };

        const ux = dx / len, uy = dy / len;
        let px = -uy, py = ux;
        if (py < 0) { px = -px; py = -py; }
        const offset = Math.max(shaftW * 0.92, 4.2 / sc);
        return {
            p1: { x: pt.x - px * offset, y: pt.y - py * offset },
            tip1: { x: tip.x - px * offset, y: tip.y - py * offset },
            p2: { x: pt.x + px * offset, y: pt.y + py * offset },
            tip2: { x: tip.x + px * offset, y: tip.y + py * offset },
            shaftW, len
        };
    }

    function drawSingleScrewBody(targetCtx, pt, tip, sc, stageCm, prop, isVbtStaple, isSelectedHighlight) {
        const dx = tip.x - pt.x;
        const dy = tip.y - pt.y;
        const len = Math.hypot(dx, dy);
        if (len < 4) return null;

        const ang = Math.atan2(dy, dx);
        const pal = getPalette(prop.colorKey);
        const diamMm = Number(prop.diamMm) || 5.5;

        const shaftW = computeScrewWidthPx(len, diamMm, stageCm, sc);
        const halfW = shaftW / 2;
        const coreHalfW = halfW * 0.68;

        const tulipBack = Math.min(len * 0.22, shaftW * 1.38);
        const tulipFront = Math.min(len * 0.10, shaftW * 0.52);
        const tulipHalfH = halfW * 1.65;
        const neckEnd = tulipFront + Math.min(len * 0.08, shaftW * 0.52);
        const tipStart = Math.max(neckEnd + shaftW * 0.6, len - Math.min(len * 0.16, shaftW * 1.4));

        targetCtx.save();
        targetCtx.translate(pt.x, pt.y);
        targetCtx.rotate(ang);
        targetCtx.globalAlpha = 0.94;

        if (isSelectedHighlight) {
            targetCtx.save();
            targetCtx.shadowColor = '#facc15';
            targetCtx.shadowBlur = 10 / sc;
            targetCtx.strokeStyle = 'rgba(250,204,21,0.55)';
            targetCtx.lineWidth = 1.6 / sc;
            targetCtx.beginPath();
            if (targetCtx.roundRect) {
                targetCtx.roundRect(-tulipBack - 2/sc, -tulipHalfH - 2/sc, len + tulipBack + 4/sc, tulipHalfH * 2 + 4/sc, 4/sc);
            } else {
                targetCtx.rect(-tulipBack, -tulipHalfH, len + tulipBack, tulipHalfH * 2);
            }
            targetCtx.stroke();
            targetCtx.restore();
        }

        const shaftGrad = targetCtx.createLinearGradient(0, -halfW, 0, halfW);
        shaftGrad.addColorStop(0.0, pal.dark);
        shaftGrad.addColorStop(0.28, pal.mid);
        shaftGrad.addColorStop(0.50, pal.light);
        shaftGrad.addColorStop(0.75, pal.mid);
        shaftGrad.addColorStop(1.0, pal.dark);

        targetCtx.beginPath();
        targetCtx.moveTo(tulipFront, -coreHalfW * 0.85);
        targetCtx.lineTo(neckEnd, -coreHalfW);
        targetCtx.lineTo(tipStart, -coreHalfW * 0.92);
        targetCtx.lineTo(len, 0);
        targetCtx.lineTo(tipStart, coreHalfW * 0.92);
        targetCtx.lineTo(neckEnd, coreHalfW);
        targetCtx.lineTo(tulipFront, coreHalfW * 0.85);
        targetCtx.closePath();
        targetCtx.fillStyle = shaftGrad;
        targetCtx.fill();
        targetCtx.strokeStyle = pal.dark;
        targetCtx.lineWidth = Math.max(0.7 / sc, shaftW * 0.09);
        targetCtx.stroke();

        const threadSpan = tipStart - neckEnd;
        const pitch = Math.max(shaftW * 0.44, 2.2 / sc);
        const count = Math.max(3, Math.floor(threadSpan / pitch));
        const actualPitch = threadSpan / count;

        for (let i = 0; i < count; i++) {
            const x0 = neckEnd + i * actualPitch;
            const xMid = x0 + actualPitch * 0.48;
            const x1 = x0 + actualPitch * 0.96;
            const taper = (i >= count - 2) ? (1 - (i - (count - 3)) * 0.14) : 1;
            const crestY = halfW * 1.10 * taper;

            targetCtx.beginPath();
            targetCtx.moveTo(x0, -coreHalfW * 0.92);
            targetCtx.lineTo(xMid, -crestY);
            targetCtx.lineTo(x1, -coreHalfW * 0.92);
            targetCtx.closePath();
            targetCtx.fillStyle = pal.light;
            targetCtx.fill();
            targetCtx.strokeStyle = pal.dark;
            targetCtx.lineWidth = Math.max(0.55 / sc, shaftW * 0.06);
            targetCtx.stroke();

            const shift = actualPitch * 0.25;
            targetCtx.beginPath();
            targetCtx.moveTo(x0 + shift * 0.4, coreHalfW * 0.92);
            targetCtx.lineTo(Math.min(tipStart, xMid + shift), crestY);
            targetCtx.lineTo(Math.min(tipStart, x1 + shift * 0.5), coreHalfW * 0.92);
            targetCtx.closePath();
            targetCtx.fillStyle = pal.mid;
            targetCtx.fill();
            targetCtx.strokeStyle = pal.dark;
            targetCtx.lineWidth = Math.max(0.55 / sc, shaftW * 0.06);
            targetCtx.stroke();

            targetCtx.beginPath();
            targetCtx.moveTo(xMid, -crestY * 0.92);
            targetCtx.lineTo(Math.min(tipStart, xMid + shift), crestY * 0.92);
            targetCtx.strokeStyle = 'rgba(255,255,255,0.42)';
            targetCtx.lineWidth = Math.max(0.6 / sc, shaftW * 0.08);
            targetCtx.stroke();
        }

        targetCtx.beginPath();
        targetCtx.moveTo(tipStart, -coreHalfW * 0.35);
        targetCtx.lineTo(len - shaftW * 0.12, 0);
        targetCtx.strokeStyle = 'rgba(255,255,255,0.75)';
        targetCtx.lineWidth = Math.max(0.7 / sc, shaftW * 0.11);
        targetCtx.stroke();

        if (isVbtStaple) {
            const stX = tulipFront * 0.85;
            const stH = tulipHalfH * 1.25;
            const prongL = Math.min(len * 0.16, shaftW * 1.15);
            targetCtx.beginPath();
            targetCtx.moveTo(stX + prongL, -stH);
            targetCtx.lineTo(stX, -stH);
            targetCtx.lineTo(stX, stH);
            targetCtx.lineTo(stX + prongL, stH);
            targetCtx.strokeStyle = '#e2e8f0';
            targetCtx.lineWidth = Math.max(1.3 / sc, shaftW * 0.22);
            targetCtx.lineCap = 'round';
            targetCtx.lineJoin = 'round';
            targetCtx.stroke();
        }

        const tulipGrad = targetCtx.createLinearGradient(0, -tulipHalfH, 0, tulipHalfH);
        tulipGrad.addColorStop(0.0, pal.dark);
        tulipGrad.addColorStop(0.25, pal.tulip);
        tulipGrad.addColorStop(0.50, pal.light);
        tulipGrad.addColorStop(0.78, pal.mid);
        tulipGrad.addColorStop(1.0, pal.dark);

        const rCorner = Math.min(tulipHalfH * 0.42, tulipBack * 0.32);
        targetCtx.beginPath();
        targetCtx.moveTo(-tulipBack + rCorner, -tulipHalfH);
        targetCtx.lineTo(tulipFront, -tulipHalfH * 0.86);
        targetCtx.lineTo(tulipFront, tulipHalfH * 0.86);
        targetCtx.lineTo(-tulipBack + rCorner, tulipHalfH);
        targetCtx.quadraticCurveTo(-tulipBack, tulipHalfH, -tulipBack, tulipHalfH - rCorner);
        targetCtx.lineTo(-tulipBack, -tulipHalfH + rCorner);
        targetCtx.quadraticCurveTo(-tulipBack, -tulipHalfH, -tulipBack + rCorner, -tulipHalfH);
        targetCtx.closePath();
        targetCtx.fillStyle = tulipGrad;
        targetCtx.fill();
        targetCtx.strokeStyle = '#0f172a';
        targetCtx.lineWidth = Math.max(0.9 / sc, shaftW * 0.11);
        targetCtx.stroke();

        targetCtx.beginPath();
        targetCtx.moveTo(-tulipBack * 0.52, -tulipHalfH * 0.82);
        targetCtx.lineTo(-tulipBack * 0.52, tulipHalfH * 0.82);
        targetCtx.strokeStyle = 'rgba(15,23,42,0.55)';
        targetCtx.lineWidth = Math.max(0.75 / sc, shaftW * 0.09);
        targetCtx.stroke();

        targetCtx.beginPath();
        targetCtx.arc(0, 0, halfW * 0.60, 0, 2 * Math.PI);
        targetCtx.fillStyle = 'rgba(15,23,42,0.55)';
        targetCtx.fill();

        targetCtx.restore();
        return { shaftW, len, ang, pal };
    }

    function drawRealisticSagittalScrew(targetCtx, pt, tip, sc, stageCm, prop, isSelected, isLiveCanvas) {
        const isSelHi = (isLiveCanvas && isSelected && screwStyleState.scope === 'selected');
        const info = drawSingleScrewBody(targetCtx, pt, tip, sc, stageCm, prop, false, isSelHi);
        if (!info) return;

        if (isLiveCanvas) {
            targetCtx.save();
            targetCtx.beginPath();
            targetCtx.arc(tip.x, tip.y, (isTouchLike() ? 4.8 : 3.8) / sc, 0, 2 * Math.PI);
            targetCtx.fillStyle = 'rgba(250, 204, 21, 0.90)';
            targetCtx.fill();
            targetCtx.lineWidth = 1.1 / sc;
            targetCtx.strokeStyle = '#0f172a';
            targetCtx.stroke();
            targetCtx.restore();
        }

        if (screwStyleState.showLabels) {
            const diamMm = Number(prop.diamMm) || 5.5;
            const screwVal = stageCm
                ? `${diamMm}×${Math.round(info.len * stageCm * 10)}mm`
                : `Ø${diamMm} • ${Math.round(info.len)}px`;
            const dirX = tip.x >= pt.x ? 1 : -1;
            targetCtx.save();
            targetCtx.font = `bold ${10 / sc}px sans-serif`;
            targetCtx.textAlign = dirX > 0 ? 'left' : 'right';
            targetCtx.textBaseline = 'middle';
            targetCtx.shadowColor = 'rgba(0,0,0,0.95)';
            targetCtx.shadowBlur = 3 / sc;
            targetCtx.fillStyle = info.pal.light;
            targetCtx.fillText(screwVal, tip.x + dirX * (7 / sc), tip.y);
            targetCtx.restore();
        }
    }

    function drawRealisticVbtApLevel(targetCtx, pt, tip, sc, stageCm, prop, isSelected, isLiveCanvas) {
        const anchors = getVbtDualAnchors(pt, tip, prop, stageCm, sc);
        if (anchors.len < 4) return { p1: pt, p2: null };

        const diamMm = Number(prop.diamMm) || 5.5;
        const isSelHi = (isLiveCanvas && isSelected && screwStyleState.scope === 'selected');
        const pal = getPalette(prop.colorKey);
        const count = (prop.count === 2) ? 2 : 1;

        if (count === 1) {
            drawSingleScrewBody(targetCtx, pt, tip, sc, stageCm, prop, true, isSelHi);
        } else {
            drawSingleScrewBody(targetCtx, anchors.p1, anchors.tip1, sc, stageCm, prop, true, isSelHi);
            drawSingleScrewBody(targetCtx, anchors.p2, anchors.tip2, sc, stageCm, prop, true, isSelHi);
        }

        if (isLiveCanvas) {
            // Punto cian discreto en el cabezal para indicar que se puede agarrar y mover toda la unidad
            targetCtx.save();
            targetCtx.beginPath();
            targetCtx.arc(pt.x, pt.y, (isTouchLike() ? 3.8 : 2.9) / sc, 0, 2 * Math.PI);
            targetCtx.fillStyle = 'rgba(56, 189, 248, 0.92)';
            targetCtx.fill();
            targetCtx.lineWidth = 1.0 / sc;
            targetCtx.strokeStyle = '#0f172a';
            targetCtx.stroke();

            // Tirador amarillo en la punta para largo y ángulo
            targetCtx.beginPath();
            targetCtx.arc(tip.x, tip.y, (isTouchLike() ? 4.8 : 3.8) / sc, 0, 2 * Math.PI);
            targetCtx.fillStyle = 'rgba(250, 204, 21, 0.92)';
            targetCtx.fill();
            targetCtx.lineWidth = 1.1 / sc;
            targetCtx.strokeStyle = '#0f172a';
            targetCtx.stroke();
            targetCtx.restore();
        }

        if (screwStyleState.showLabels) {
            const prefix = count === 2 ? '2× ' : '1× ';
            const screwVal = stageCm
                ? `${prefix}${diamMm}×${Math.round(anchors.len * stageCm * 10)}mm`
                : `${prefix}Ø${diamMm}`;
            const dirX = tip.x >= pt.x ? 1 : -1;
            targetCtx.save();
            targetCtx.font = `bold ${9.8 / sc}px sans-serif`;
            targetCtx.textAlign = dirX > 0 ? 'left' : 'right';
            targetCtx.textBaseline = 'middle';
            targetCtx.shadowColor = 'rgba(0,0,0,0.95)';
            targetCtx.shadowBlur = 3 / sc;
            targetCtx.fillStyle = pal.light;
            targetCtx.fillText(screwVal, tip.x + dirX * (7 / sc), tip.y);
            targetCtx.restore();
        }

        return { p1: anchors.p1, p2: anchors.p2 };
    }

    function drawRealisticCoronalScrewHead(targetCtx, pt, sc, prop, isAlphaActive, isSelected, isLiveCanvas) {
        const pal = getPalette(prop.colorKey);
        const diamScale = (Number(prop.diamMm) || 5.5) / 5.5;
        const rOut = (6.4 * Math.sqrt(diamScale)) / sc;
        const rIn = rOut * 0.44;

        targetCtx.save();
        if (isLiveCanvas && isSelected && screwStyleState.scope === 'selected') {
            targetCtx.shadowColor = '#facc15';
            targetCtx.shadowBlur = 9 / sc;
        }

        const grad = targetCtx.createRadialGradient(pt.x - rOut * 0.3, pt.y - rOut * 0.3, rOut * 0.1, pt.x, pt.y, rOut);
        grad.addColorStop(0, pal.light);
        grad.addColorStop(0.55, pal.tulip);
        grad.addColorStop(1, pal.dark);

        targetCtx.beginPath();
        targetCtx.arc(pt.x, pt.y, rOut, 0, 2 * Math.PI);
        targetCtx.fillStyle = grad;
        targetCtx.fill();
        targetCtx.lineWidth = 1.5 / sc;
        targetCtx.strokeStyle = isAlphaActive ? '#34d399' : '#0f172a';
        targetCtx.stroke();

        targetCtx.beginPath();
        targetCtx.arc(pt.x, pt.y, rIn, 0, 2 * Math.PI);
        targetCtx.fillStyle = '#0f172a';
        targetCtx.fill();
        targetCtx.lineWidth = 0.9 / sc;
        targetCtx.strokeStyle = pal.light;
        targetCtx.stroke();
        targetCtx.restore();
    }

    function drawSleekMetallicRod(targetCtx, pts, isCor, sc, isLiveCanvas) {
        if (!pts || pts.length < 2) return;
        const sp = getSpline(pts);

        const baseW = isLiveCanvas ? (2.5 / sc) : (2.6 / sc);
        const coreW = isLiveCanvas ? (1.6 / sc) : (1.7 / sc);
        const specW = isLiveCanvas ? (0.65 / sc) : (0.7 / sc);

        targetCtx.save();
        targetCtx.lineCap = 'round';
        targetCtx.lineJoin = 'round';

        targetCtx.beginPath();
        targetCtx.moveTo(sp[0].x, sp[0].y);
        for (let i = 1; i < sp.length; i++) targetCtx.lineTo(sp[i].x, sp[i].y);
        targetCtx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
        targetCtx.lineWidth = baseW + (1.1 / sc);
        targetCtx.stroke();

        targetCtx.strokeStyle = isCor ? '#c084fc' : '#cbd5e1';
        targetCtx.lineWidth = coreW;
        targetCtx.stroke();

        targetCtx.strokeStyle = '#ffffff';
        targetCtx.lineWidth = specW;
        targetCtx.stroke();

        targetCtx.restore();
    }

    function drawTetherCord(targetCtx, pts, sc, isSecondary, isTensioned) {
        if (!pts || pts.length < 2 || !screwStyleState.showTetherCord) return;
        const sp = getSpline(pts);

        targetCtx.save();
        targetCtx.lineCap = 'round';
        targetCtx.lineJoin = 'round';

        targetCtx.beginPath();
        targetCtx.moveTo(sp[0].x, sp[0].y);
        for (let i = 1; i < sp.length; i++) targetCtx.lineTo(sp[i].x, sp[i].y);
        targetCtx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
        targetCtx.lineWidth = 3.2 / sc;
        targetCtx.setLineDash([5 / sc, 3.5 / sc]);
        targetCtx.stroke();

        targetCtx.strokeStyle = isTensioned
            ? (isSecondary ? 'rgba(110, 231, 183, 0.90)' : 'rgba(52, 211, 153, 0.95)')
            : (isSecondary ? 'rgba(165, 243, 252, 0.85)' : 'rgba(241, 245, 249, 0.92)');
        targetCtx.lineWidth = 1.85 / sc;
        targetCtx.setLineDash([5 / sc, 3.5 / sc]);
        targetCtx.stroke();

        targetCtx.restore();
    }

    // 4. DIBUJAR TODOS LOS MONTAJES
    function drawAllRods(targetCtx, measList, stageGaze, stageCm, sc) {
        if (!measList) return;
        const isLiveCanvas = (typeof ctx !== 'undefined' && targetCtx === ctx);
        let corRods = measList.filter(m => m.type === 'rod' && m.subType === 'coronal' && m.points && m.points.length >= 2);
        let alpha = (window.coronalCorrPct || 0) / 100;

        measList.filter(m => m.type === 'rod' && m.points && m.points.length > 0).forEach(rod => {
            targetCtx.save();
            ensureScrewProps(rod);
            let pts = rod.points.slice();
            if (!rod.closed && rod.tempPoint) pts.push(rod.tempPoint);

            if (isVbtAp(rod)) {
                ensureScrewVectors(rod, stageGaze, stageCm);
                const cord1Pts = [];
                const cord2Pts = [];

                rod.points.forEach((pt, idx) => {
                    const tip = getScrewTipWorld(rod, idx, measList, stageGaze, stageCm);
                    const prop = getScrewProp(rod, idx);
                    const isSel = (rod.id === screwStyleState.selectedRodId && idx === screwStyleState.selectedIdx);
                    const anchors = drawRealisticVbtApLevel(targetCtx, pt, tip, sc, stageCm, prop, isSel, isLiveCanvas);
                    if (anchors.p1) cord1Pts.push(anchors.p1);
                    if (anchors.p2) cord2Pts.push(anchors.p2);
                });

                if (!rod.closed && rod.tempPoint) cord1Pts.push(rod.tempPoint);

                drawTetherCord(targetCtx, cord1Pts, sc, false, alpha > 0);
                if (cord2Pts.length >= 2) drawTetherCord(targetCtx, cord2Pts, sc, true, alpha > 0);

                if (pts.length >= 2 && rod.textPos) {
                    const st = computeRodStats(rod, stageCm);
                    const totScrews = countConstructScrews(rod);
                    const isEs = (typeof currentLang === 'string' && currentLang === 'es');
                    if (st) {
                        const fSize = rod.fontSize || 13;
                        targetCtx.font = `bold ${fSize / sc}px sans-serif`;
                        targetCtx.textAlign = 'left';
                        targetCtx.textBaseline = 'top';
                        targetCtx.fillStyle = alpha > 0 ? '#34d399' : '#67e8f9';
                        targetCtx.shadowColor = 'rgba(0,0,0,0.9)';
                        targetCtx.shadowBlur = 4 / sc;
                        const dispTitle = String(rod.title || 'ASC-R AP').replace(/^VBT\b/i, 'ASC-R');
                        targetCtx.fillText(`🧵 ${dispTitle} (${totScrews} ${isEs ? 'torn.' : 'scr.'} | ${fmtInt(st.len)}${st.unit})`, rod.textPos.x, rod.textPos.y);
                        targetCtx.shadowBlur = 0;
                    }
                }
                targetCtx.restore();
                return;
            }

            if (isVbtLat(rod)) {
                const cord1Pts = [];
                const cord2Pts = [];

                rod.points.forEach((pt, idx) => {
                    const prop = getScrewProp(rod, idx);
                    const diamScale = (Number(prop.diamMm) || 5.5) / 5.5;
                    const rOut = (6.4 * Math.sqrt(diamScale)) / sc;

                    if (prop.count === 2) {
                        const tanAng = getLocalTangentAngle(rod.points, idx);
                        let nx = -Math.sin(tanAng), ny = Math.cos(tanAng);
                        if (nx < 0) { nx = -nx; ny = -ny; }
                        if (Math.abs(nx) < 0.25) { nx = 1; ny = 0; }
                        const mag = Math.hypot(nx, ny) || 1;
                        const sep = rOut * 1.28;
                        cord1Pts.push({ x: pt.x + (nx / mag) * sep, y: pt.y + (ny / mag) * sep });
                        cord2Pts.push({ x: pt.x - (nx / mag) * sep, y: pt.y - (ny / mag) * sep });
                    } else {
                        cord1Pts.push(pt);
                    }
                });

                if (!rod.closed && rod.tempPoint) cord1Pts.push(rod.tempPoint);

                drawTetherCord(targetCtx, cord1Pts, sc, false, false);
                if (cord2Pts.length >= 2) drawTetherCord(targetCtx, cord2Pts, sc, true, false);

                let idxC1 = 0, idxC2 = 0;
                rod.points.forEach((pt, idx) => {
                    const prop = getScrewProp(rod, idx);
                    const isSel = (rod.id === screwStyleState.selectedRodId && idx === screwStyleState.selectedIdx);
                    if (prop.count === 2) {
                        drawRealisticCoronalScrewHead(targetCtx, cord1Pts[idxC1++], sc, prop, false, isSel, isLiveCanvas);
                        drawRealisticCoronalScrewHead(targetCtx, cord2Pts[idxC2++], sc, prop, false, isSel, isLiveCanvas);
                    } else {
                        drawRealisticCoronalScrewHead(targetCtx, cord1Pts[idxC1++], sc, prop, false, isSel, isLiveCanvas);
                    }
                });

                if (pts.length >= 2 && rod.textPos) {
                    const totScrews = countConstructScrews(rod);
                    const isEs = (typeof currentLang === 'string' && currentLang === 'es');
                    const fSize = rod.fontSize || 13;
                    targetCtx.font = `bold ${fSize / sc}px sans-serif`;
                    targetCtx.textAlign = 'left';
                    targetCtx.textBaseline = 'top';
                    targetCtx.fillStyle = '#5eead4';
                    targetCtx.shadowColor = 'rgba(0,0,0,0.9)';
                    targetCtx.shadowBlur = 4 / sc;
                    const dispTitle = String(rod.title || 'ASC-R Lat').replace(/^VBT\b/i, 'ASC-R');
                    targetCtx.fillText(`🧵 ${dispTitle} (${totScrews} ${isEs ? 'torn.' : 'scr.'})`, rod.textPos.x, rod.textPos.y);
                    targetCtx.shadowBlur = 0;
                }
                targetCtx.restore();
                return;
            }

            let isCor = (rod.subType === 'coronal');

            if (!isCor) {
                ensureScrewVectors(rod, stageGaze, stageCm);
                rod.points.forEach((pt, idx) => {
                    let tip = getScrewTipWorld(rod, idx, measList, stageGaze, stageCm);
                    let prop = getScrewProp(rod, idx);
                    let isSel = (rod.id === screwStyleState.selectedRodId && idx === screwStyleState.selectedIdx);
                    drawRealisticSagittalScrew(targetCtx, pt, tip, sc, stageCm, prop, isSel, isLiveCanvas);
                });
            }

            drawSleekMetallicRod(targetCtx, pts, isCor, sc, isLiveCanvas);

            rod.points.forEach((pt, idx) => {
                let prop = getScrewProp(rod, idx);
                let isSel = (rod.id === screwStyleState.selectedRodId && idx === screwStyleState.selectedIdx);
                if (isCor) {
                    drawRealisticCoronalScrewHead(targetCtx, pt, sc, prop, alpha > 0, isSel, isLiveCanvas);
                } else {
                    const pal = getPalette(prop.colorKey);
                    targetCtx.beginPath();
                    targetCtx.arc(pt.x, pt.y, 1.9 / sc, 0, 2 * Math.PI);
                    targetCtx.fillStyle = pal.light;
                    targetCtx.fill();
                    targetCtx.lineWidth = 0.7 / sc;
                    targetCtx.strokeStyle = '#0f172a';
                    targetCtx.stroke();
                }
            });

            if (pts.length >= 2 && rod.textPos) {
                let st = computeRodStats(rod, stageCm);
                if (st) {
                    let fSize = rod.fontSize || 13;
                    targetCtx.font = `bold ${fSize / sc}px sans-serif`;
                    targetCtx.textAlign = 'left';
                    targetCtx.textBaseline = 'top';
                    targetCtx.fillStyle = isCor ? '#e879f9' : '#e2e8f0';
                    targetCtx.shadowColor = 'rgba(0,0,0,0.9)';
                    targetCtx.shadowBlur = 4 / sc;
                    targetCtx.fillText(`🔩 ${rod.title} (${fmtInt(st.len)}${st.unit} | ${st.bend}°)`, rod.textPos.x, rod.textPos.y);
                    targetCtx.shadowBlur = 0;
                }
            }
            targetCtx.restore();
        });

        if (corRods.length >= 2) {
            let r1 = corRods[0].points.slice().sort((a, b) => a.y - b.y);
            let r2 = corRods[1].points.slice().sort((a, b) => a.y - b.y);
            targetCtx.save();
            targetCtx.strokeStyle = 'rgba(203, 213, 225, 0.55)';
            targetCtx.lineWidth = 1.6 / sc;
            targetCtx.setLineDash([4 / sc, 4 / sc]);
            [0, Math.floor(r1.length / 2), r1.length - 1].forEach(idx => {
                let pA = r1[Math.min(idx, r1.length - 1)];
                let pB = r2[Math.min(idx, r2.length - 1)];
                if (pA && pB) {
                    targetCtx.beginPath(); targetCtx.moveTo(pA.x, pA.y); targetCtx.lineTo(pB.x, pB.y); targetCtx.stroke();
                }
            });
            targetCtx.restore();
        }
    }

    function finishCurrentRodConstruct() {
        let finishedMode = currentMeasurement.subType;
        currentMeasurement.closed = true;
        delete currentMeasurement.tempPoint;
        currentMeasurement._basePoints = currentMeasurement.points.map(p => ({ x: p.x, y: p.y }));
        currentMeasurement._corBasePoints = currentMeasurement.points.map(p => ({ x: p.x, y: p.y }));
        if (hasScrewShaft(currentMeasurement)) {
            ensureScrewVectors(currentMeasurement, gazeDirection, window.cmPerPx);
        }
        screwStyleState.selectedRodId = currentMeasurement.id;
        screwStyleState.selectedIdx = currentMeasurement.points.length - 1;
        deactivateTool();
        updateRodBtns(null);
        refreshStyleControlsUI();
        draw();

        if (finishedMode === 'coronal' || finishedMode === 'vbt_ap') {
            showRodPanel();
            if (finishedMode === 'vbt_ap') {
                updateStatus(currentLang === 'es'
                    ? "✅ ASC-R AP listo. Arrastra la cabeza de cualquier tornillo para moverlo, la punta amarilla para el largo, o tensa la cuerda en el panel."
                    : "✅ ASC-R AP complete. Drag any screw head to reposition, yellow tip for length, or tension the cord in the panel.");
            }
        } else if (finishedMode === 'vbt_lat') {
            showRodPanel();
            updateStatus(currentLang === 'es'
                ? "✅ ASC-R Lateral listo. Arrastra cualquier cabezal para moverlo o cambia 1× / 2× en el panel."
                : "✅ ASC-R Lateral complete. Drag any screw head to move it or toggle 1× / 2× in the panel.");
        } else {
            updateStatus(currentLang === 'es'
                ? "✅ Tornillos y barra listos. Arrastra el pedículo para mover o la punta amarilla para ajustar largo."
                : "✅ Screws & rod complete. Drag pedicle head to move or yellow tip to adjust length.");
        }
    }

    window.startOrFinishRod = function(planeMode) {
        if (activeTool === 'rod' && currentMeasurement && currentMeasurement.type === 'rod') {
            if (currentMeasurement.points.length >= 2) {
                finishCurrentRodConstruct();
                return;
            }
        }
        const titles = {
            sagittal: 'Sag Rod',
            coronal: 'AP Rod',
            vbt_ap: 'ASC-R AP',
            vbt_lat: 'ASC-R Lat'
        };
        activateTool('rod', titles[planeMode] || 'Sag Rod', planeMode);
        updateRodBtns(planeMode);
        closeMobileSidebarSafe();

        // En VBT mostrar de una vez el panel flotante en pantalla (compacto) para alternar 1×/2× y terminar sin reabrir menú
        if (planeMode === 'vbt_ap' || planeMode === 'vbt_lat') {
            showRodPanel();
        }
        refreshStyleControlsUI();

        if (planeMode === 'vbt_ap') {
            updateStatus(currentLang === 'es'
                ? "🧵 ASC-R AP: Toca la pared convexa de cada cuerpo vertebral (cambia 1× / 2× en el panel). Doble clic o pulsa 'Terminar' para cerrar."
                : "🧵 ASC-R AP: Tap the convex wall of each vertebral body (switch 1× / 2× in the panel). Double-tap or press Finish.");
        } else if (planeMode === 'vbt_lat') {
            updateStatus(currentLang === 'es'
                ? "🧵 ASC-R Lateral: Toca cada cuerpo vertebral para colocar 1× o 2× cabezales. Doble clic o pulsa 'Terminar' para cerrar."
                : "🧵 ASC-R Lateral: Tap each vertebral body for 1× or 2× heads. Double-tap or press Finish.");
        } else if (planeMode === 'coronal') {
            updateStatus(currentLang === 'es'
                ? "🔩 AP: Toca cada pedículo de un lado. Doble clic en el último para cerrar."
                : "🔩 AP: Tap pedicles on one side. Double-tap last screw to finish.");
        } else {
            updateStatus(currentLang === 'es'
                ? "🔩 Sagital: Toca cada pedículo. Doble clic en el último para cerrar y luego ajusta longitud y color."
                : "🔩 Sagittal: Tap each pedicle. Double-tap last screw to finish, then adjust length and color.");
        }
    };

    function updateRodBtns(mode) {
        const bS = document.getElementById('btn-rod-sag');
        const bC = document.getElementById('btn-rod-cor');
        const bVA = document.getElementById('btn-vbt-ap');
        const bVL = document.getElementById('btn-vbt-lat');
        if (bS) bS.innerHTML = mode === 'sagittal' ? t('btn_rod_end') : t('btn_rod_sag');
        if (bC) bC.innerHTML = mode === 'coronal' ? t('btn_rod_end') : t('btn_rod_cor');
        if (bVA) bVA.innerHTML = mode === 'vbt_ap' ? t('btn_rod_end') : t('btn_vbt_ap');
        if (bVL) bVL.innerHTML = mode === 'vbt_lat' ? t('btn_rod_end') : t('btn_vbt_lat');
    }

    window.clearAllRods = function() {
        window.coronalCorrPct = 0;
        const sl = document.getElementById('imp-cor-slider'); if (sl) sl.value = 0;
        document.getElementById('imp-cor-val').innerText = '0%';
        applyCoronalKinematics(measurements);
        measurements = measurements.filter(m => m.type !== 'rod');
        stageData[currentStage].measurements = measurements;
        screwStyleState.selectedRodId = null;
        screwStyleState.selectedIdx = -1;
        populateRodPanel(); draw();
    };

    window.populateRodPanel = function() {
        let corRods = measurements.filter(m => m.type === 'rod' && isCoronalDeformable(m) && m.points && m.points.length >= 2);
        document.getElementById('imp-len-val').innerText = corRods.length
            ? corRods.map(r => { let s = computeRodStats(r, window.cmPerPx); return `${String(r.title || '').replace(/^VBT\b/i, 'ASC-R')}: ${fmtInt(s.len)}${s.unit}`; }).join(' | ')
            : '-';
        document.getElementById('imp-bend-val').innerText = corRods.length
            ? corRods.map(r => `${String(r.title || '').replace(/^VBT\b/i, 'ASC-R')}: ${computeRodStats(r, window.cmPerPx).bend}°`).join(' | ')
            : '-';

        let cobbMeas = measurements.find(m => m.type === 'cobb_coronal' && m.points && m.points.length === 4);
        if (cobbMeas) {
            let bp = cobbMeas._corBasePoints || cobbMeas.points;
            let ba1 = Math.atan2(bp[1].y - bp[0].y, bp[1].x - bp[0].x), ba2 = Math.atan2(bp[3].y - bp[2].y, bp[3].x - bp[2].x);
            let baseCobb = Math.abs((ba1 - ba2) * 180 / Math.PI); if (baseCobb > 90) baseCobb = 180 - baseCobb;

            let cp = cobbMeas.points;
            let ca1 = Math.atan2(cp[1].y - cp[0].y, cp[1].x - cp[0].x), ca2 = Math.atan2(cp[3].y - cp[2].y, cp[3].x - cp[2].x);
            let curCobb = Math.abs((ca1 - ca2) * 180 / Math.PI); if (curCobb > 90) curCobb = 180 - curCobb;

            let corrPct = baseCobb > 0.5 ? Math.round(((baseCobb - curCobb) / baseCobb) * 100) : 0;
            let derotDeg = Math.round((baseCobb * 0.35) * (window.coronalCorrPct / 100));

            document.getElementById('imp-cobb-val').innerText = `${fmtInt(baseCobb)}° → ${fmtInt(curCobb)}°`;
            document.getElementById('imp-gain-val').innerText = `${corrPct}% | Derot: ~${derotDeg}°`;
        } else {
            document.getElementById('imp-cobb-val').innerText = currentLang === 'es' ? 'Medir Cobb Coronal' : 'Measure Coronal Cobb';
            document.getElementById('imp-gain-val').innerText = '-';
        }

        let c7x = window.currentResults['BaoC7_X'], s1x = window.currentResults['BaoS1_X'];
        if (c7x !== undefined && s1x !== undefined) {
            let shift = Math.abs(c7x - s1x) * (window.cmPerPx || 1);
            let unit = window.cmPerPx ? 'cm' : 'px';
            document.getElementById('imp-bal-val').innerText = `${fmtInt(shift)} ${unit}`;
        } else {
            document.getElementById('imp-bal-val').innerText = '-';
        }
    };

    window.showRodPanel = function() {
        closeMobileSidebarSafe();
        populateRodPanel();
        screwStyleState.panelCollapsed = false;
        const body = document.getElementById('rod-modal-body');
        if (body) body.classList.remove('hidden');
        const minBtn = document.getElementById('rod-modal-min');
        if (minBtn) minBtn.innerText = '−';
        document.getElementById('implants-box').classList.remove('hidden');
        refreshStyleControlsUI();
    };

    const prevDraw = draw;
    draw = function() {
        if (bgImage) applyCoronalKinematics(measurements);
        prevDraw();
        if (bgImage) {
            let sc = baseScale * zoomScale;
            ctx.save(); ctx.translate(panX, panY); ctx.scale(sc, sc);
            drawAllRods(ctx, measurements, gazeDirection, window.cmPerPx, sc);
            ctx.restore();
            if (!document.getElementById('implants-box').classList.contains('hidden')) populateRodPanel();
        }
    };

    const prevRenderStage = renderStageOnContext;
    renderStageOnContext = function(cCtx, sData, panXVal, panYVal, sc) {
        let res = prevRenderStage(cCtx, sData, panXVal, panYVal, sc);
        if (sData && sData.bgImage && sData.measurements) {
            cCtx.save(); cCtx.translate(panXVal, panYVal); cCtx.scale(sc, sc);
            drawAllRods(cCtx, sData.measurements, sData.gazeDirection || 1, sData.cmPerPx, sc);
            cCtx.restore();
        }
        return res;
    };

    // 5. HIT-TEST PRECISO Y GENEROSO EN TABLET/CELULAR PARA MOVER CABEZAS Y ESTIRAR PUNTAS
    function distPointToSegment(px, py, ax, ay, bx, by) {
        const dx = bx - ax, dy = by - ay;
        const l2 = dx * dx + dy * dy;
        if (l2 < 1e-6) return Math.hypot(px - ax, py - ay);
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
        return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
    }

    function hitTestRods(x, y, touchBoost) {
        const sc = baseScale * zoomScale;
        const rTip = (touchBoost ? 22 : 14) / sc;
        const rHead = (touchBoost ? 26 : 16) / sc;
        const rShaft = (touchBoost ? 16 : 10) / sc;
        const rods = measurements.filter(m => m.type === 'rod' && m.points && m.points.length > 0);

        for (let rIdx = rods.length - 1; rIdx >= 0; rIdx--) {
            const rod = rods[rIdx];
            ensureScrewProps(rod);

            // 1. Etiqueta resumen de barra/VBT
            if (rod.textPos && x >= rod.textPos.x - 10 / sc && x <= rod.textPos.x + 175 / sc && y >= rod.textPos.y - 10 / sc && y <= rod.textPos.y + 34 / sc) {
                return { type: 'rodText', item: rod, index: -1, offX: rod.textPos.x - x, offY: rod.textPos.y - y };
            }

            // 2. Primero verificar CABEZAS / TULIPAS (en 2× VBT revisa AMBOS cabezales p1 y p2 + centro pt)
            for (let i = 0; i < rod.points.length; i++) {
                const pt = rod.points[i];
                const prop = getScrewProp(rod, i);

                if (Math.hypot(x - pt.x, y - pt.y) < rHead) {
                    return { type: 'rodPoint', item: rod, index: i, offX: pt.x - x, offY: pt.y - y };
                }

                if (isVbtAp(rod) && prop.count === 2) {
                    const tip = getScrewTipWorld(rod, i, measurements, gazeDirection, window.cmPerPx);
                    const anc = getVbtDualAnchors(pt, tip, prop, window.cmPerPx, sc);
                    if ((anc.p1 && Math.hypot(x - anc.p1.x, y - anc.p1.y) < rHead) ||
                        (anc.p2 && Math.hypot(x - anc.p2.x, y - anc.p2.y) < rHead)) {
                        return { type: 'rodPoint', item: rod, index: i, offX: pt.x - x, offY: pt.y - y };
                    }
                }

                if (isVbtLat(rod) && prop.count === 2) {
                    const tanAng = getLocalTangentAngle(rod.points, i);
                    let nx = -Math.sin(tanAng), ny = Math.cos(tanAng);
                    if (nx < 0) { nx = -nx; ny = -ny; }
                    if (Math.abs(nx) < 0.25) { nx = 1; ny = 0; }
                    const mag = Math.hypot(nx, ny) || 1;
                    const sep = (8.5 / sc);
                    const pA = { x: pt.x + (nx / mag) * sep, y: pt.y + (ny / mag) * sep };
                    const pB = { x: pt.x - (nx / mag) * sep, y: pt.y - (ny / mag) * sep };
                    if (Math.hypot(x - pA.x, y - pA.y) < rHead || Math.hypot(x - pB.x, y - pB.y) < rHead) {
                        return { type: 'rodPoint', item: rod, index: i, offX: pt.x - x, offY: pt.y - y };
                    }
                }
            }

            // 3. Punta amarilla (screwTip) para ajustar largo y angulación
            if (hasScrewShaft(rod)) {
                for (let i = 0; i < rod.points.length; i++) {
                    const tip = getScrewTipWorld(rod, i, measurements, gazeDirection, window.cmPerPx);
                    if (Math.hypot(x - tip.x, y - tip.y) < rTip) {
                        return { type: 'screwTip', item: rod, index: i, offX: 0, offY: 0 };
                    }
                }
            }

            // 4. Cuerpo/vástago del tornillo (si tocas en medio del tornillo VBT o sagital, lo mueves completo!)
            if (hasScrewShaft(rod)) {
                for (let i = 0; i < rod.points.length; i++) {
                    const pt = rod.points[i];
                    const tip = getScrewTipWorld(rod, i, measurements, gazeDirection, window.cmPerPx);
                    const midEnd = { x: pt.x + (tip.x - pt.x) * 0.72, y: pt.y + (tip.y - pt.y) * 0.72 };
                    if (distPointToSegment(x, y, pt.x, pt.y, midEnd.x, midEnd.y) < rShaft) {
                        return { type: 'rodPoint', item: rod, index: i, offX: pt.x - x, offY: pt.y - y };
                    }
                }
            }
        }
        return null;
    }

    function selectScrew(rod, idx) {
        if (!rod || idx < 0) return;
        screwStyleState.selectedRodId = rod.id;
        screwStyleState.selectedIdx = idx;
        const prop = getScrewProp(rod, idx);
        screwStyleState.colorKey = prop.colorKey;
        screwStyleState.diamMm = prop.diamMm;
        if (isVbt(rod)) screwStyleState.vbtCount = prop.count;
        refreshStyleControlsUI();
    }

    const prevCheckHit = checkHit;
    checkHit = function(x, y) {
        const hit = hitTestRods(x, y, isTouchLike());
        if (hit) {
            if (hit.index >= 0) selectScrew(hit.item, hit.index);
            if (hit.type === 'rodText') return { type: 'text', item: hit.item };
            if (hit.type === 'screwTip') return { type: 'screwTip', item: hit.item, index: hit.index };
            return { type: 'point', item: hit.item, index: hit.index };
        }
        return prevCheckHit(x, y);
    };

    // Mover un punto/tornillo incluso si la tensión coronal/VBT está > 0%
    function applyImpDrag(pos) {
        if (!impDragState || !impDragState.item) return false;
        const rod = impDragState.item;
        const idx = impDragState.index;

        if (impDragState.type === 'rodText') {
            rod.textPos = { x: pos.x + impDragState.offX, y: pos.y + impDragState.offY };
            draw();
            return true;
        }

        if (impDragState.type === 'screwTip') {
            let pt = rod.points[idx];
            let rot = 0;
            if (isVbtAp(rod)) {
                rot = getVbtCoronalDeltaRot(rod, idx);
            } else {
                let basePt = (rod._basePoints && rod._basePoints[idx]) ? rod._basePoints[idx] : pt;
                rot = getOsteotomyRotAtBasePoint(basePt, measurements);
            }
            let vx = pos.x - pt.x, vy = pos.y - pt.y;
            let c = Math.cos(-rot), s = Math.sin(-rot);
            ensureScrewVectors(rod, gazeDirection, window.cmPerPx);
            rod.screwVecs[idx] = { dx: vx * c - vy * s, dy: vx * s + vy * c };
            selectScrew(rod, idx);
            draw();
            return true;
        }

        if (impDragState.type === 'rodPoint') {
            const newX = pos.x + impDragState.offX;
            const newY = pos.y + impDragState.offY;
            const alpha = (window.coronalCorrPct || 0) / 100;

            if (isCoronalDeformable(rod) && alpha > 0 && rod._corBasePoints && rod._corBasePoints[idx]) {
                // Invertir desplazamiento coronal para que el tornillo se mueva exactamente a donde arrastra el dedo
                const sorted = rod._corBasePoints.slice().sort((a, b) => a.y - b.y);
                const top = sorted[0], bot = sorted[sorted.length - 1], dy = (bot.y - top.y) || 1;
                const t = Math.max(0, Math.min(1, (newY - top.y) / dy));
                const straightX = top.x + (bot.x - top.x) * t;
                const baseX = (alpha < 0.96) ? ((newX - straightX * alpha) / (1 - alpha)) : newX;
                rod._corBasePoints[idx] = { x: baseX, y: newY };
                rod.points[idx].x = newX;
                rod.points[idx].y = newY;
            } else {
                rod.points[idx].x = newX;
                rod.points[idx].y = newY;
                if (rod._corBasePoints && rod._corBasePoints[idx]) {
                    rod._corBasePoints[idx] = { x: newX, y: newY };
                }
            }
            if (rod._basePoints && rod._basePoints[idx]) {
                rod._basePoints[idx] = { x: rod.points[idx].x, y: rod.points[idx].y };
            }
            selectScrew(rod, idx);
            draw();
            return true;
        }
        return false;
    }

    function placeRodOrVbtPoint(logX, logY) {
        const now = Date.now();
        if (now - lastRodTapTs < 200) return;
        lastRodTapTs = now;

        let mode = activeSubType || 'sagittal';
        if (!currentMeasurement || currentMeasurement.type !== 'rod') {
            if (mode === 'sagittal') {
                measurements = measurements.filter(m => !(m.type === 'rod' && (m.subType === 'sagittal' || !m.subType)));
            }
            let sameCnt = measurements.filter(m => m.type === 'rod' && m.subType === mode).length + 1;
            let titleMap = {
                sagittal: 'Sag Rod',
                coronal: `AP Rod #${sameCnt}`,
                vbt_ap: sameCnt > 1 ? `ASC-R AP #${sameCnt}` : 'ASC-R AP',
                vbt_lat: sameCnt > 1 ? `ASC-R Lat #${sameCnt}` : 'ASC-R Lat'
            };
            const imgMidX = (bgImage && bgImage.width) ? (bgImage.width / 2) : 400;
            const initVbtDir = (logX > imgMidX) ? -1 : 1;

            currentMeasurement = {
                id: Date.now(),
                type: 'rod',
                subType: mode,
                title: titleMap[mode] || 'Sag Rod',
                color: mode === 'coronal' ? '#c084fc' : (mode.startsWith('vbt') ? '#22d3ee' : '#cbd5e1'),
                screwColorKey: screwStyleState.colorKey,
                screwDiamMm: screwStyleState.diamMm,
                vbtDefaultCount: screwStyleState.vbtCount,
                vbtDir: initVbtDir,
                screwProps: [{
                    colorKey: screwStyleState.colorKey,
                    diamMm: screwStyleState.diamMm,
                    count: mode.startsWith('vbt') ? screwStyleState.vbtCount : 1
                }],
                fontSize: 13,
                points: [{ x: logX, y: logY }],
                screwVecs: [],
                closed: false,
                textPos: { x: logX + 22, y: logY - 20 }
            };
            measurements.push(currentMeasurement);
            if (hasScrewShaft(currentMeasurement)) {
                ensureScrewVectors(currentMeasurement, gazeDirection, window.cmPerPx);
            }
            screwStyleState.selectedRodId = currentMeasurement.id;
            screwStyleState.selectedIdx = 0;
        } else {
            let last = currentMeasurement.points[currentMeasurement.points.length - 1];
            const closeDist = (isTouchLike() ? 24 : 18) / (baseScale * zoomScale);
            if (currentMeasurement.points.length >= 2 && Math.hypot(logX - last.x, logY - last.y) < closeDist) {
                finishCurrentRodConstruct();
                return;
            } else {
                currentMeasurement.points.push({ x: logX, y: logY });
                ensureScrewProps(currentMeasurement);
                currentMeasurement.screwProps[currentMeasurement.points.length - 1] = {
                    colorKey: screwStyleState.colorKey,
                    diamMm: screwStyleState.diamMm,
                    count: isVbt(currentMeasurement) ? screwStyleState.vbtCount : 1
                };
                currentMeasurement._basePoints = currentMeasurement.points.map(p => ({ x: p.x, y: p.y }));
                currentMeasurement._corBasePoints = currentMeasurement.points.map(p => ({ x: p.x, y: p.y }));
                if (hasScrewShaft(currentMeasurement)) {
                    ensureScrewVectors(currentMeasurement, gazeDirection, window.cmPerPx);
                }
                screwStyleState.selectedRodId = currentMeasurement.id;
                screwStyleState.selectedIdx = currentMeasurement.points.length - 1;
            }
        }
        refreshStyleControlsUI();
        draw();
    }

    // 6. EVENTOS DE MOUSE Y TÁCTILES (CAPTURE + NON-PASSIVE PARA ARRASTRE PRECISO EN TABLET)
    canvas.addEventListener('mousedown', function(e) {
        if (e.button !== 0 || !bgImage) return;
        const pos = getLogicalPos(e);
        if (activeTool === 'rod') {
            impTapStart = { x: e.clientX, y: e.clientY, logX: pos.x, logY: pos.y };
            return;
        }
        if (!activeTool) {
            const hit = hitTestRods(pos.x, pos.y, false);
            if (hit) {
                impDragState = hit;
                if (hit.index >= 0) selectScrew(hit.item, hit.index);
                e.stopImmediatePropagation();
                e.preventDefault();
            }
        }
    }, true);

    canvas.addEventListener('mousemove', function(e) {
        if (!bgImage) return;
        if (impDragState && e.buttons === 1) {
            e.stopImmediatePropagation();
            e.preventDefault();
            applyImpDrag(getLogicalPos(e));
            return;
        }
        if (activeTool === 'rod' && currentMeasurement && currentMeasurement.type === 'rod') {
            currentMeasurement.tempPoint = getLogicalPos(e);
            draw();
        }
    }, true);

    window.addEventListener('mouseup', function(e) {
        if (impDragState) {
            impDragState = null;
            return;
        }
        if (!impTapStart) return;
        const start = impTapStart;
        impTapStart = null;
        if (activeTool === 'rod' && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 12) {
            placeRodOrVbtPoint(start.logX, start.logY);
        }
    }, true);

    canvas.addEventListener('touchstart', function(e) {
        if (!bgImage || e.touches.length !== 1) { impDragState = null; return; }
        const t0 = e.touches[0];
        const pos = getLogicalPos(t0);
        if (activeTool === 'rod') {
            impTapStart = { x: t0.clientX, y: t0.clientY, logX: pos.x, logY: pos.y };
            return;
        }
        if (!activeTool) {
            const hit = hitTestRods(pos.x, pos.y, true);
            if (hit) {
                impDragState = hit;
                if (hit.index >= 0) selectScrew(hit.item, hit.index);
                e.stopImmediatePropagation();
                e.preventDefault();
            }
        }
    }, { capture: true, passive: false });

    canvas.addEventListener('touchmove', function(e) {
        if (!bgImage || !impDragState || e.touches.length !== 1) return;
        e.stopImmediatePropagation();
        e.preventDefault();
        applyImpDrag(getLogicalPos(e.touches[0]));
    }, { capture: true, passive: false });

    window.addEventListener('touchend', function(e) {
        if (impDragState) {
            impDragState = null;
            return;
        }
        if (!impTapStart) return;
        const start = impTapStart;
        impTapStart = null;
        const t0 = (e.changedTouches && e.changedTouches[0]) ? e.changedTouches[0] : null;
        if (t0 && activeTool === 'rod' && Math.hypot(t0.clientX - start.x, t0.clientY - start.y) < 16) {
            placeRodOrVbtPoint(start.logX, start.logY);
        }
    }, true);

    const prevDeact = deactivateTool;
    deactivateTool = function() {
        prevDeact();
        updateRodBtns(null);
        refreshStyleControlsUI();
    };
    if (typeof setLanguage === 'function') {
        const prevSetLangImp = setLanguage;
        setLanguage = function(lang) {
            const r = prevSetLangImp.apply(this, arguments);
            refreshStyleControlsUI();
            return r;
        };
    }
    setLanguage(currentLang);
})();
