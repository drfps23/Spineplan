// ============================================================================
// MÓDULO COMPACTO V8 (casa_comercial.js): PEDIDO CASA COMERCIAL (📦) ES / EN
// - Ubicación limpia junto a Informes/Exportar (nunca toca la fila del logo)
// - NUEVO V8: Logo propio del cirujano/clínica en la Orden PDF (#8)
// - NUEVO V8: Perfil rápido e ítems dedicados para VBT / Tethering Anterior (AVBT)
// - NUEVO V8: Auto-detección de tornillos trazados (incluyendo VBT 1x / 2x)
// ============================================================================
(function() {
    try {
        const PRESETS = {
            deformidad: [
                'Deformidad / Artrodesis Posterior',
                'Deformity / Posterior Fusion',
                'Artrodesis Vertebral Posterior / Corrección de Deformidad',
                'Posterior Spinal Fusion / Deformity Correction',
                ['scr_poly','scr_uni','scr_ext','rod_cocr','rod_55','acc_cross','ost_fullset','ost_box','ost_drill','ost_scalpel','bio_graft','eq_ionm','eq_carm','eq_jackson','eq_cellsaver']
            ],
            vbt: [
                'Tethering Anterior (VBT / AVBT)',
                'Anterior Tethering (VBT / AVBT)',
                'Anclaje Anterior de Cuerpos Vertebrales (VBT / AVBT - Simple o Doble Cuerda)',
                'Anterior Vertebral Body Tethering (AVBT - Single / Dual Cord)',
                ['scr_vbt','rod_tether','ost_vbt_set','eq_vats','eq_ionm','eq_carm','eq_retractor']
            ],
            degenerativo: [
                'Degenerativo Lumbar (TLIF / PLIF)',
                'Degenerative Lumbar (TLIF / PLIF)',
                'Descompresión y Artrodesis Lumbar Posterior (TLIF / PLIF)',
                'Lumbar Decompression & Posterior Fusion (TLIF / PLIF)',
                ['scr_poly','rod_ti','rod_55','ost_fullset','ost_drill','cage_tlif','cage_ti3d','bio_graft','eq_carm','eq_wilson']
            ],
            alif: [
                'Abordaje Anterior (ALIF)',
                'Anterior Approach (ALIF)',
                'Artrodesis Lumbar Intersomática Anterior (ALIF)',
                'Anterior Lumbar Interbody Fusion (ALIF)',
                ['cage_alif','cage_ti3d','cage_antplate','bio_graft','eq_carm','eq_jackson','eq_retractor']
            ],
            acdf: [
                'Cervical Anterior (ACDF)',
                'Anterior Cervical (ACDF)',
                'Discectomía y Artrodesis Cervical Anterior (ACDF)',
                'Anterior Cervical Discectomy & Fusion (ACDF)',
                ['cage_acdf','cage_peek','cage_cervplate','ost_drill','bio_graft','eq_carm','eq_retractor']
            ],
            trauma: [
                'Trauma / Fractura Espinal',
                'Spine Trauma / Fracture',
                'Estabilización y Fijación Espinal Postraumática',
                'Post-Traumatic Spinal Stabilization & Fixation',
                ['scr_poly','scr_mono','scr_ext','rod_ti','rod_55','ost_fullset','eq_carm','eq_jackson']
            ]
        };

        const CAT = [
            ['1. Tornillos Transpediculares, VBT y Fijación', '1. Pedicle Screws, VBT & Fixation System', [
                ['scr_poly', 'Tornillos Poliaxiales', 'Polyaxial Screws'],
                ['scr_mono', 'Tornillos Monoaxiales', 'Monoaxial Screws'],
                ['scr_uni', 'Tornillos Uniplanares', 'Uniplanar Screws'],
                ['scr_ext', 'Tornillos de Tulipa Extendida (Reducción)', 'Extended-Tab Reduction Screws'],
                ['scr_vbt', 'Tornillos Bicorticales de Cuerpo Vertebral + Grapas (VBT)', 'Vertebral Body Bicortical Screws + Staples (VBT)'],
                ['scr_fen', 'Tornillos Fenestrados / Cementables (+ Cemento)', 'Fenestrated / Cement-Augmented Screws (+ Cement)'],
                ['scr_mis', 'Sistema Percutáneo / MIS', 'Percutaneous / MIS System'],
                ['scr_iliac', 'Tornillos Ilíacos / S2AI', 'Iliac / S2AI Screws'],
                ['scr_hooks', 'Ganchos Pediculares / Laminares / Transversos', 'Pedicle / Laminar / Transverse Hooks']
            ]],
            ['2. Barras, Cuerdas (VBT) y Conectores', '2. Rods, Tether Cords (VBT) & Connectors', [
                ['rod_ti', 'Barras de Titanio (Ti)', 'Titanium (Ti) Rods'],
                ['rod_cocr', 'Barras de Cromo-Cobalto (CoCr)', 'Cobalt-Chromium (CoCr) Rods'],
                ['rod_tether', 'Cuerda de Polietileno (Tether PET — Simple / Doble)', 'Polyethylene Tether Cord (PET — Single / Dual)'],
                ['rod_45', 'Diámetro 4.5 / 4.75 mm', '4.5 / 4.75 mm Diameter'],
                ['rod_55', 'Diámetro 5.5 mm', '5.5 mm Diameter'],
                ['rod_60', 'Diámetro 6.0 mm', '6.0 mm Diameter'],
                ['acc_cross', 'Conectores Transversos (Cross-links)', 'Transverse Connectors (Cross-links)'],
                ['acc_domino', 'Dominós / Conectores / Barras Satélites', 'Dominos / Axial Connectors / Satellite Rods']
            ]],
            ['3. Instrumental, VBT y Osteotomías (Schwab 1–6)', '3. Instrumentation, VBT & Osteotomies (Schwab 1–6)', [
                ['ost_fullset', 'Caja de Columna Completa (Reducción y Desrotación)', 'Full Spine Tray (Reduction & Derotation)'],
                ['ost_vbt_set', 'Set VBT: Tensor Dinamométrico, Cortador de Cuerda y Guías', 'VBT Set: Tensioner, Cord Cutter & Anterior Guides'],
                ['ost_box', 'Caja de Osteotomías (Osteótomos, Kerrison, Gubias)', 'Osteotomy Tray (Osteotomes, Kerrison, Rongeurs)'],
                ['ost_drill', 'Motor / Drill de Alta Velocidad (Corte y Diamante)', 'High-Speed Drill (Cutting & Diamond Burrs)'],
                ['ost_scalpel', 'BoneScalpel (Bisturí Ultrasónico)', 'BoneScalpel (Ultrasonic Bone Cutter)'],
                ['ost_g1', 'Osteotomía Schwab Grado 1 (SPO)', 'Schwab Grade 1 Osteotomy (SPO)'],
                ['ost_g2', 'Osteotomía Schwab Grado 2 (Ponte)', 'Schwab Grade 2 Osteotomy (Ponte)'],
                ['ost_g3', 'Osteotomía Schwab Grado 3 (PSO)', 'Schwab Grade 3 Osteotomy (PSO)'],
                ['ost_g4', 'Osteotomía Schwab Grado 4 (PSO Extendida)', 'Schwab Grade 4 Osteotomy (Extended PSO)'],
                ['ost_g56', 'Osteotomía Schwab Grado 5 / 6 (VCR)', 'Schwab Grade 5 / 6 Osteotomy (VCR)']
            ]],
            ['4. Intersomáticos, Placas y Biológicos', '4. Interbody Cages, Plates & Biologics', [
                ['cage_tlif', 'Caja TLIF (Recta / Banana)', 'TLIF Cage (Straight / Banana)'],
                ['cage_plif', 'Caja PLIF', 'PLIF Cage'],
                ['cage_alif', 'Caja ALIF (Stand-Alone / Hiperlordótica)', 'ALIF Cage (Stand-Alone / Hyperlordotic)'],
                ['cage_xlif', 'Caja Lateral XLIF / OLIF', 'Lateral Cage (XLIF / OLIF)'],
                ['cage_acdf', 'Caja Cervical ACDF', 'Cervical ACDF Cage'],
                ['cage_peek', 'Material PEEK', 'PEEK Material'],
                ['cage_ti3d', 'Material Titanio Poroso 3D', '3D Porous Titanium Material'],
                ['cage_antplate', 'Placa Anterior Lumbar / Tornillos Integrados', 'Anterior Lumbar Plate / Integrated Screws'],
                ['cage_cervplate', 'Placa Cervical Anterior + Tornillos', 'Anterior Cervical Plate + Screws'],
                ['bio_graft', 'Sustituto Óseo / DBM', 'Bone Graft Substitute / DBM'],
                ['bio_mill', 'Molino de Hueso / Injerto Autólogo', 'Bone Mill / Autograft Collector']
            ]],
            ['5. Equipos de Quirófano', '5. Operating Room Equipment', [
                ['eq_ionm', 'Neuromonitoreo Intraoperatorio (IONM)', 'Intraoperative Neuromonitoring (IONM)'],
                ['eq_carm', 'Arco en C / Fluoroscopia', 'C-Arm / Fluoroscopy'],
                ['eq_vats', 'Toracoscopio (VATS) + Intubación Selectiva (VBT)', 'Thoracoscope (VATS) + Single-Lung Ventilation (VBT)'],
                ['eq_jackson', 'Mesa Radiolúcida Tipo Jackson', 'Radiolucent Jackson Table'],
                ['eq_wilson', 'Marco de Wilson', 'Wilson Frame'],
                ['eq_retractor', 'Separador Tubular / Retractor Anterior o Cervical', 'Tubular / Anterior or Cervical Retractor'],
                ['eq_cellsaver', 'Recuperador Celular (Cell Saver)', 'Cell Saver'],
                ['eq_halo', 'Tracción Craneal / Mayfield / Gardner-Wells', 'Cranial Traction / Mayfield / Gardner-Wells']
            ]]
        ];

        const UI = {
            es: {
                btnTitle: 'Pedido Quirúrgico a Casa Comercial',
                expBtn: '📦 Pedido a Casa Comercial (Materiales / Set)',
                title: 'Pedido Quirúrgico a Casa Comercial',
                sub: 'Requisición técnica de implantes, cajas e instrumental',
                presets: 'Selección Rápida por Procedimiento',
                clear: 'Limpiar casillas',
                data: 'Datos de la Cirugía y Distribuidor',
                f: ['Casa Comercial / Distribuidor', 'Clínica / Hospital y Fecha', 'Cirujano Solicitante', 'Paciente (Ref. / Edad)', 'Procedimiento Planificado', 'Niveles a Instrumentar', 'Cant. Estimada Tornillos / Cajas', '6. Especificaciones Adicionales'],
                ph: ['Ej. Medtronic / DePuy / ZimVie / Distribuidor', 'Ej. Clínica • Fecha Qx', 'Dr. Nombre y Apellido', 'Iniciales / Edad', 'Ej. Artrodesis Posterior T4-L4 / VBT T10-L3', 'Ej. T4-L4 / T10-L3', 'Ej. 11 tornillos VBT (6 niveles), doble cuerda', 'Set de rescate, doblador in situ, ángulos...'],
                ready: 'Listo para generar orden.',
                wa: '📋 Copiar para WhatsApp',
                pdf: '🖨️ Generar Orden PDF',
                copied: '✅ Copiado. Pega directo en WhatsApp.',
                fail: '⚠️ Usa "Generar Orden PDF".',
                blocked: 'Permite ventanas emergentes o usa "Copiar para WhatsApp".',
                waHead: '*ORDEN DE MATERIAL QUIRÚRGICO — SPINEPLAN PRO*',
                waLbl: ['Fecha:', '*Casa Comercial:*', '*Centro / Fecha:*', '*Cirujano:*', '*Paciente:*', '*Procedimiento:*', '*Niveles:*', '*Cantidades:*', '*Observaciones:*'],
                pdfSub: 'Solicitud de Material Quirúrgico e Instrumental (Casa Comercial)',
                pdfBtn: '🖨️ Imprimir / Guardar PDF',
                pdfLbl: ['Fecha:', 'Dirigido a:', 'Cirujano', 'Centro / Fecha', 'Paciente', 'Niveles', 'Procedimiento', 'Cantidades', 'Observaciones Adicionales', 'Firma y Sello Médico', 'Confirmación Casa Comercial'],
                foot: 'Documento técnico generado con SpinePlan Pro. Cantidades y diámetros definitivos sujetos a confirmación intraoperatoria del cirujano tratante.',
                loc: 'es-ES'
            },
            en: {
                btnTitle: 'Surgical Vendor Requisition Order',
                expBtn: '📦 Vendor / Surgical Supply Order (Set)',
                title: 'Surgical Supply & Vendor Order',
                sub: 'Technical requisition for implants, trays, and instrumentation',
                presets: 'Quick Procedure Presets',
                clear: 'Clear selection',
                data: 'Surgery & Vendor Information',
                f: ['Vendor / Distributor', 'Hospital / Facility & Date', 'Attending Surgeon', 'Patient (Ref. / Age)', 'Planned Procedure', 'Instrumented Levels', 'Est. Screws / Cages Qty', '6. Additional Specifications'],
                ph: ['e.g., Medtronic / DePuy / ZimVie / Vendor', 'e.g., Hospital • Surgery Date', 'Dr. Full Name', 'Initials / Age', 'e.g., Posterior Fusion T4-L4 / VBT T10-L3', 'e.g., T4-L4 / T10-L3', 'e.g., 11 VBT screws (6 levels), dual cord', 'Salvage set, in-situ benders, cage angles...'],
                ready: 'Ready to generate order.',
                wa: '📋 Copy for WhatsApp',
                pdf: '🖨️ Generate PDF Order',
                copied: '✅ Copied. Paste directly into WhatsApp.',
                fail: '⚠️ Use "Generate PDF Order".',
                blocked: 'Allow pop-ups or use "Copy for WhatsApp".',
                waHead: '*SURGICAL SUPPLY ORDER — SPINEPLAN PRO*',
                waLbl: ['Date:', '*Vendor:*', '*Facility / Date:*', '*Surgeon:*', '*Patient:*', '*Procedure:*', '*Levels:*', '*Quantities:*', '*Notes:*'],
                pdfSub: 'Surgical Implants & Instrumentation Requisition Order',
                pdfBtn: '🖨️ Print / Save PDF',
                pdfLbl: ['Date:', 'Attention:', 'Surgeon', 'Facility / Date', 'Patient', 'Levels', 'Procedure', 'Quantities', 'Additional Notes', 'Surgeon Signature', 'Vendor Confirmation'],
                foot: 'Technical supply requisition generated with SpinePlan Pro. Final implant sizes and counts are confirmed intraoperatively by the attending surgeon.',
                loc: 'en-US'
            }
        };

        let activePreset = null;

        function hookLang() {
            try {
                if (typeof window.setLanguage === 'function' && !window.setLanguage.__spV8) {
                    const orig = window.setLanguage;
                    const wrap = function(lang) {
                        const r = orig.apply(this, arguments);
                        window.__spLang = String(lang || '').toLowerCase().indexOf('es') === 0 ? 'es' : 'en';
                        document.dispatchEvent(new CustomEvent('sp-lang-sync'));
                        return r;
                    };
                    wrap.__spV8 = true;
                    window.setLanguage = wrap;
                }
            } catch (e) {}
        }

        function getLang() {
            hookLang();
            if (window.__spLang === 'es' || window.__spLang === 'en') return window.__spLang;
            try {
                const sels = document.querySelectorAll('select');
                for (let i = 0; i < sels.length; i++) {
                    const vals = Array.from(sels[i].options || []).map(function(o) { return (o.value || '').toLowerCase(); });
                    if (vals.indexOf('es') !== -1 && vals.indexOf('en') !== -1) {
                        return (sels[i].value || '').toLowerCase().indexOf('es') === 0 ? 'es' : 'en';
                    }
                }
                const headerTxt = (document.querySelector('header') ? document.querySelector('header').innerText : '').toLowerCase();
                if (headerTxt.indexOf('comparar') !== -1) return 'es';
                if (headerTxt.indexOf('compare') !== -1) return 'en';
                if (typeof currentLang === 'string') return currentLang.toLowerCase().indexOf('es') === 0 ? 'es' : 'en';
            } catch (e) {}
            return 'en';
        }

        function esc(s) {
            return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
        }

        function val(id) {
            const el = document.getElementById(id);
            return el && el.value ? el.value.trim() : '';
        }

        // Auto-detectar perfil guardado + tornillos/VBT trazados en pantalla
        function detectCurrentConstructSummary(isEn) {
            const info = {
                surgeon: localStorage.getItem('sp_surgeon') || '',
                hospital: localStorage.getItem('sp_clinic') || '',
                patient: '',
                qtyText: '',
                hasVbt: false
            };

            try {
                const c = window._spPatientCache || {};
                const patName = c.name || (document.getElementById('pdf-pat-name') ? document.getElementById('pdf-pat-name').value.trim() : '');
                const patAge  = c.age  || (document.getElementById('pdf-pat-age') ? document.getElementById('pdf-pat-age').value.trim() : '');
                if (patName || patAge) {
                    info.patient = [patName, patAge].filter(Boolean).join(' • ');
                }

                const curMeas = (typeof measurements !== 'undefined' && Array.isArray(measurements)) ? measurements : [];
                const rods = curMeas.filter(function(m) { return m.type === 'rod' && m.points && m.points.length >= 2; });
                if (rods.length > 0) {
                    const postRods = rods.filter(function(r) { return r.subType !== 'vbt_ap' && r.subType !== 'vbt_lat'; });
                    const vbtRods  = rods.filter(function(r) { return r.subType === 'vbt_ap' || r.subType === 'vbt_lat'; });
                    const parts = [];

                    if (postRods.length > 0) {
                        const sc = postRods.reduce(function(a, r) { return a + r.points.length; }, 0);
                        parts.push(isEn ? (sc + ' pedicle screws, ' + postRods.length + ' rod(s)') : (sc + ' tornillos transpediculares, ' + postRods.length + ' barra(s)'));
                    }
                    if (vbtRods.length > 0) {
                        info.hasVbt = true;
                        let lvls = 0, vsc = 0, dual = false;
                        vbtRods.forEach(function(r) {
                            lvls += r.points.length;
                            for (let i = 0; i < r.points.length; i++) {
                                const p = (r.screwProps && r.screwProps[i]) ? r.screwProps[i] : null;
                                const cnt = (p && (p.count === 1 || p.count === 2)) ? p.count : (r.vbtDefaultCount || 2);
                                if (cnt === 2) dual = true;
                                vsc += cnt;
                            }
                        });
                        parts.push(isEn
                            ? (vsc + ' VBT bicortical screws (' + lvls + ' levels, ' + (dual ? 'dual cord' : 'single cord') + ')')
                            : (vsc + ' tornillos bicorticales VBT (' + lvls + ' niveles, ' + (dual ? 'doble cuerda' : 'cuerda simple') + ')'));
                    }
                    info.qtyText = parts.join(' + ');
                }
            } catch (e) {}

            return info;
        }

        function buildModal(force) {
            const lang = getLang();
            const isEn = lang === 'en';
            const L = UI[lang];
            const old = document.getElementById('sp-commercial-modal');
            if (old && !force && old.dataset.lang === lang) return;

            let snap = null;
            let wasOpen = false;
            if (old) {
                wasOpen = !old.classList.contains('hidden');
                snap = {
                    v: ['cc-vendor','cc-hospital','cc-surgeon','cc-patient','cc-procedure','cc-levels','cc-qty','cc-notes'].map(val),
                    c: Array.from(old.querySelectorAll('input[type="checkbox"]:checked')).map(function(x) { return x.id; })
                };
                old.remove();
            }

            const pBtns = Object.keys(PRESETS).map(function(k) {
                const p = PRESETS[k];
                const act = activePreset === k;
                return '<button type="button" data-p="' + k + '" class="' + (act ? 'bg-sky-700 text-white border-sky-400' : 'bg-gray-800 text-gray-200 border-gray-700 hover:bg-sky-700') + ' border rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-left">⚡ ' + esc(isEn ? p[1] : p[0]) + '</button>';
            }).join('');

            const catHtml = CAT.map(function(c) {
                const items = c[2].map(function(it) {
                    return '<label class="flex items-start space-x-2 bg-gray-900/70 border border-gray-800 rounded px-2 py-1.5 cursor-pointer"><input type="checkbox" id="cc_' + it[0] + '" class="mt-0.5 w-3.5 h-3.5 accent-emerald-500 shrink-0"><span class="text-[11px] text-gray-200">' + esc(isEn ? it[2] : it[1]) + '</span></label>';
                }).join('');
                return '<div class="bg-gray-800/60 border border-gray-700 rounded-lg p-3 space-y-2"><div class="text-xs font-bold text-sky-400">' + esc(isEn ? c[1] : c[0]) + '</div><div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">' + items + '</div></div>';
            }).join('');

            const ids = ['cc-vendor','cc-hospital','cc-surgeon','cc-patient','cc-procedure','cc-levels','cc-qty'];
            const fieldsHtml = ids.map(function(id, i) {
                const span = id === 'cc-procedure' ? 'sm:col-span-2' : '';
                return '<div class="' + span + '"><label class="block text-[10px] text-gray-400 mb-0.5">' + esc(L.f[i]) + '</label><input type="text" id="' + id + '" placeholder="' + esc(L.ph[i]) + '" class="w-full bg-gray-950 border border-gray-700 rounded px-2.5 py-1.5 text-xs text-white outline-none"></div>';
            }).join('');

            const modal = document.createElement('div');
            modal.id = 'sp-commercial-modal';
            modal.dataset.lang = lang;
            modal.style.zIndex = '2147483645';
            modal.className = (wasOpen ? '' : 'hidden ') + 'fixed inset-0 bg-black/85 flex items-center justify-center p-2.5 sm:p-4 backdrop-blur-sm';
            modal.innerHTML =
                '<div class="bg-gray-900 border-2 border-amber-500/80 rounded-xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden text-xs text-gray-200" onclick="event.stopPropagation()">' +
                '<div class="flex justify-between items-center bg-gray-950 px-4 py-3 border-b border-gray-800 shrink-0"><div class="flex items-center space-x-2"><span class="text-base">📦</span><div><h3 class="text-amber-400 font-bold text-sm">' + esc(L.title) + '</h3><p class="text-[10px] text-gray-400">' + esc(L.sub) + '</p></div></div><button type="button" id="cc-x" class="text-gray-300 bg-gray-800 rounded px-2.5 py-1 font-bold">&times;</button></div>' +
                '<div class="p-3.5 overflow-y-auto space-y-3 flex-1">' +
                '<div class="space-y-1.5"><div class="flex justify-between items-center"><span class="text-[10px] font-bold uppercase text-amber-400">' + esc(L.presets) + '</span><button type="button" id="cc-clr" class="text-[10px] text-gray-400 underline">' + esc(L.clear) + '</button></div><div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">' + pBtns + '</div></div>' +
                '<div class="bg-gray-800/60 border border-gray-700 rounded-lg p-3 space-y-2"><div class="text-xs font-bold text-amber-400">' + esc(L.data) + '</div><div class="grid grid-cols-1 sm:grid-cols-2 gap-2">' + fieldsHtml + '</div></div>' +
                catHtml +
                '<div class="bg-gray-800/60 border border-gray-700 rounded-lg p-3 space-y-1.5"><label class="block text-xs font-bold text-amber-400">' + esc(L.f[7]) + '</label><textarea id="cc-notes" rows="3" placeholder="' + esc(L.ph[7]) + '" class="w-full bg-gray-950 border border-gray-700 rounded p-2 text-xs text-white outline-none"></textarea></div>' +
                '</div>' +
                '<div class="bg-gray-950 px-4 py-3 border-t border-gray-800 flex flex-col sm:flex-row justify-between items-center gap-2 shrink-0"><span id="cc-st" class="text-[10px] text-gray-400">' + esc(L.ready) + '</span><div class="flex gap-2 w-full sm:w-auto"><button type="button" id="cc-wa" class="flex-1 sm:flex-none bg-emerald-700 text-white font-bold px-3.5 py-2 rounded-lg text-xs">' + esc(L.wa) + '</button><button type="button" id="cc-pdf" class="flex-1 sm:flex-none bg-amber-500 text-gray-950 font-extrabold px-4 py-2 rounded-lg text-xs">' + esc(L.pdf) + '</button></div></div>' +
                '</div>';

            modal.addEventListener('click', function() { modal.classList.add('hidden'); });
            document.body.appendChild(modal);

            document.getElementById('cc-x').onclick = function() { modal.classList.add('hidden'); };
            document.getElementById('cc-clr').onclick = function() {
                activePreset = null;
                modal.querySelectorAll('input[type="checkbox"]').forEach(function(c) { c.checked = false; });
            };
            modal.querySelectorAll('[data-p]').forEach(function(b) {
                b.onclick = function() {
                    const k = b.getAttribute('data-p');
                    const p = PRESETS[k];
                    activePreset = k;
                    modal.querySelectorAll('input[type="checkbox"]').forEach(function(c) { c.checked = false; });
                    p[4].forEach(function(id) { const el = document.getElementById('cc_' + id); if (el) el.checked = true; });
                    const pr = document.getElementById('cc-procedure');
                    if (pr) pr.value = getLang() === 'en' ? p[3] : p[2];
                    buildModal(true);
                };
            });
            document.getElementById('cc-wa').onclick = copyWA;
            document.getElementById('cc-pdf').onclick = genPDF;

            if (snap) {
                ['cc-vendor','cc-hospital','cc-surgeon','cc-patient','cc-procedure','cc-levels','cc-qty','cc-notes'].forEach(function(id, i) {
                    const el = document.getElementById(id);
                    if (el && snap.v[i]) el.value = snap.v[i];
                });
                snap.c.forEach(function(cid) { const el = document.getElementById(cid); if (el) el.checked = true; });
            }
        }

        function getOrder() {
            const lang = getLang();
            const isEn = lang === 'en';
            const sections = [];
            CAT.forEach(function(c) {
                const picked = [];
                c[2].forEach(function(it) {
                    const el = document.getElementById('cc_' + it[0]);
                    if (el && el.checked) picked.push(isEn ? it[2] : it[1]);
                });
                if (picked.length) sections.push({ title: isEn ? c[1] : c[0], items: picked });
            });
            return {
                lang: lang,
                L: UI[lang],
                date: new Date().toLocaleDateString(UI[lang].loc, { day: '2-digit', month: 'short', year: 'numeric' }),
                vendor: val('cc-vendor'), hospital: val('cc-hospital'), surgeon: val('cc-surgeon'),
                patient: val('cc-patient'), proc: val('cc-procedure'), levels: val('cc-levels'),
                qty: val('cc-qty'), notes: val('cc-notes'), sections: sections
            };
        }

        function setSt(m) { const el = document.getElementById('cc-st'); if (el) el.innerText = m; }

        function copyWA() {
            const d = getOrder();
            const w = d.L.waLbl;
            const out = [d.L.waHead, w[0] + ' ' + d.date];
            if (d.vendor) out.push(w[1] + ' ' + d.vendor);
            if (d.hospital) out.push(w[2] + ' ' + d.hospital);
            if (d.surgeon) out.push(w[3] + ' ' + d.surgeon);
            if (d.patient) out.push(w[4] + ' ' + d.patient);
            if (d.proc) out.push(w[5] + ' ' + d.proc);
            if (d.levels) out.push(w[6] + ' ' + d.levels);
            if (d.qty) out.push(w[7] + ' ' + d.qty);
            out.push('');
            d.sections.forEach(function(s) {
                out.push('*' + s.title + '*');
                s.items.forEach(function(it) { out.push('• ' + it); });
                out.push('');
            });
            if (d.notes) { out.push(w[8]); out.push(d.notes); }
            const txt = out.join('\n').trim();
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(txt).then(function() { setSt(d.L.copied); }).catch(function() { setSt(d.L.fail); });
            } else {
                const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select();
                try { document.execCommand('copy'); setSt(d.L.copied); } catch (e) { setSt(d.L.fail); }
                ta.remove();
            }
        }

        function genPDF() {
            const d = getOrder();
            const lb = d.L.pdfLbl;
            const logoDataUrl = localStorage.getItem('sp_clinic_logo') || '';

            const secs = d.sections.map(function(s) {
                return '<div style="border:1px solid #cbd5e1;border-radius:6px;padding:9px 12px;margin-bottom:10px;break-inside:avoid;page-break-inside:avoid"><div style="font-size:12px;font-weight:800;color:#0369a1;border-bottom:1px solid #e2e8f0;padding-bottom:4px;margin-bottom:6px">' + esc(s.title) + '</div><ul style="list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 12px;font-size:11.5px">' + s.items.map(function(it) { return '<li>☑ ' + esc(it) + '</li>'; }).join('') + '</ul></div>';
            }).join('');

            const logoTag = logoDataUrl
                ? '<img src="' + logoDataUrl + '" alt="Logo" style="max-height:44px;max-width:115px;object-fit:contain;margin-left:10px">'
                : '';

            const html = '<!DOCTYPE html><html lang="' + d.lang + '"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SpinePlan Pro</title><style>*{box-sizing:border-box;-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}body{font-family:Arial,sans-serif;color:#0f172a;margin:0;padding:16px}table{width:100%;border-collapse:collapse;margin-bottom:12px;font-size:11.5px}td{border:1px solid #cbd5e1;padding:6px 8px}.lb{font-weight:700;background:#f1f5f9;width:22%}@media(max-width:600px){ul{grid-template-columns:1fr!important}}@media print{button{display:none!important}}</style></head><body><div style="max-width:800px;margin:0 auto">' +
                '<button onclick="window.print()" style="display:block;margin:0 auto 12px;background:#059669;color:#fff;border:none;border-radius:6px;padding:9px 16px;font-weight:700;cursor:pointer">' + esc(d.L.pdfBtn) + '</button>' +
                '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #0284c7;padding-bottom:8px;margin-bottom:12px;gap:10px"><div><h2 style="margin:0;color:#0284c7">SpinePlan Pro</h2><div style="font-size:11px;font-weight:700;color:#334155">' + esc(d.L.pdfSub) + '</div></div><div style="display:flex;align-items:center"><div style="text-align:right;font-size:11px"><div><strong>' + esc(lb[0]) + '</strong> ' + esc(d.date) + '</div>' + (d.vendor ? '<div><strong>' + esc(lb[1]) + '</strong> ' + esc(d.vendor) + '</div>' : '') + '</div>' + logoTag + '</div></div>' +
                '<table><tr><td class="lb">' + esc(lb[2]) + '</td><td>' + esc(d.surgeon || '—') + '</td><td class="lb">' + esc(lb[3]) + '</td><td>' + esc(d.hospital || '—') + '</td></tr><tr><td class="lb">' + esc(lb[4]) + '</td><td>' + esc(d.patient || '—') + '</td><td class="lb">' + esc(lb[5]) + '</td><td>' + esc(d.levels || '—') + '</td></tr><tr><td class="lb">' + esc(lb[6]) + '</td><td colspan="3">' + esc(d.proc || '—') + '</td></tr>' + (d.qty ? '<tr><td class="lb">' + esc(lb[7]) + '</td><td colspan="3">' + esc(d.qty) + '</td></tr>' : '') + '</table>' +
                secs +
                (d.notes ? '<div style="border:1px solid #cbd5e1;border-radius:6px;padding:9px 12px;font-size:11.5px;white-space:pre-wrap"><strong>' + esc(lb[8]) + '</strong><br>' + esc(d.notes) + '</div>' : '') +
                '<div style="display:flex;gap:24px;margin-top:26px;font-size:11px;text-align:center;break-inside:avoid;page-break-inside:avoid"><div style="flex:1;border-top:1px solid #475569;padding-top:6px"><strong>' + esc(d.surgeon || 'SpinePlan Pro') + '</strong><br>' + esc(lb[9]) + '</div><div style="flex:1;border-top:1px solid #475569;padding-top:6px"><strong>' + esc(d.vendor || '—') + '</strong><br>' + esc(lb[10]) + '</div></div>' +
                '<div style="margin-top:14px;font-size:9px;color:#64748b;border-top:1px solid #e2e8f0;padding-top:6px">' + esc(d.L.foot) + '</div></div></body></html>';
            const w = window.open('', '_blank');
            if (!w) { alert(d.L.blocked); return; }
            w.document.open(); w.document.write(html); w.document.close();
        }

        window.openCommercialOrderModal = function() {
            buildModal(false);
            const isEn = getLang() === 'en';
            const detected = detectCurrentConstructSummary(isEn);

            const docEl = document.getElementById('cc-surgeon');
            if (docEl && !docEl.value && detected.surgeon) docEl.value = detected.surgeon;
            const hospEl = document.getElementById('cc-hospital');
            if (hospEl && !hospEl.value && detected.hospital) hospEl.value = detected.hospital;
            const patEl = document.getElementById('cc-patient');
            if (patEl && !patEl.value && detected.patient) patEl.value = detected.patient;
            const qtyEl = document.getElementById('cc-qty');
            if (qtyEl && !qtyEl.value && detected.qtyText) qtyEl.value = detected.qtyText;

            const m = document.getElementById('sp-commercial-modal');
            if (m) m.classList.remove('hidden');
        };

        // Ubicar estrictamente la fila de iconos (NUNCA la fila del logo/menú ≡)
        function findToolbarRow(header) {
            const strip = header.querySelector('.sp-icon-strip-scroll');
            if (strip) return strip;

            const legal = document.getElementById('btn-top-legal');
            if (legal && header.contains(legal)) {
                let p = legal.parentNode;
                while (p && p.parentNode && p.parentNode !== header) p = p.parentNode;
                return p || legal.parentNode;
            }

            const compareBtn = Array.from(header.querySelectorAll('button')).find(function(b) {
                const txt = (b.textContent || '').toLowerCase();
                return txt.indexOf('compare') !== -1 || txt.indexOf('comparar') !== -1;
            });
            if (compareBtn) {
                let p = compareBtn.parentNode;
                while (p && p.parentNode && p.parentNode !== header) p = p.parentNode;
                return p || compareBtn.parentNode;
            }
            return null;
        }

        function findReportButton(toolbar) {
            const btns = Array.from(toolbar.querySelectorAll('button')).filter(function(b) {
                return b.id !== 'btn-top-commercial' && b.id !== 'btn-top-legal' && b.id !== 'btn-top-help';
            });

            let target = btns.find(function(b) {
                const meta = [b.id, b.title, b.getAttribute('onclick'), b.getAttribute('aria-label'), b.textContent].join(' ').toLowerCase();
                return meta.indexOf('report') !== -1 || meta.indexOf('informe') !== -1 || meta.indexOf('pdf') !== -1;
            });
            if (target) return target;

            target = btns.find(function(b) {
                const meta = [b.id, b.title, b.getAttribute('onclick'), b.getAttribute('aria-label'), b.textContent].join(' ').toLowerCase();
                return meta.indexOf('export') !== -1 || meta.indexOf('guardar') !== -1 || meta.indexOf('save') !== -1;
            });
            if (target) return target;

            target = btns.find(function(b) {
                const txt = (b.textContent || '').toLowerCase();
                if (txt.indexOf('pre-op') !== -1 || txt.indexOf('post-op') !== -1) return false;
                const cls = (b.className || '').toLowerCase();
                return cls.indexOf('emerald') !== -1 || cls.indexOf('green') !== -1;
            });
            if (target) return target;

            return btns.length ? btns[btns.length - 1] : null;
        }

        function injectButtons() {
            hookLang();
            const L = UI[getLang()];
            const header = document.querySelector('header');
            if (header) {
                const toolbar = findToolbarRow(header);
                if (toolbar) {
                    let btn = document.getElementById('btn-top-commercial');
                    if (!btn) {
                        btn = document.createElement('button');
                        btn.id = 'btn-top-commercial';
                        btn.type = 'button';
                        btn.innerHTML = '📦';
                        btn.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;background:rgba(245,158,11,0.28);color:#fcd34d;border:1px solid rgba(245,158,11,0.75);padding:5px 10px;border-radius:6px;font-size:13px;font-weight:700;line-height:1;cursor:pointer';
                        btn.onclick = function(e) { e.preventDefault(); e.stopPropagation(); window.openCommercialOrderModal(); };
                    }
                    btn.title = L.btnTitle;

                    const reportBtn = findReportButton(toolbar);
                    if (reportBtn && reportBtn.parentNode) {
                        if (btn.parentNode !== reportBtn.parentNode || btn.previousElementSibling !== reportBtn) {
                            reportBtn.parentNode.insertBefore(btn, reportBtn.nextSibling);
                        }
                    } else if (btn.parentNode !== toolbar) {
                        toolbar.appendChild(btn);
                    }
                }
            }

            const existingExp = document.getElementById('sp-export-commercial-btn');
            if (existingExp) {
                existingExp.innerText = L.expBtn;
            } else {
                const pdfBtn = Array.from(document.querySelectorAll('button')).find(function(b) {
                    const s = (b.innerText || '').toLowerCase();
                    return s.indexOf('reporte quirúrgico') !== -1 || s.indexOf('surgical report') !== -1;
                });
                if (pdfBtn && pdfBtn.parentNode) {
                    const c = document.createElement('button');
                    c.id = 'sp-export-commercial-btn';
                    c.type = 'button';
                    c.style.cssText = 'width:100%;margin-top:8px;background:#d97706;color:#fff;font-weight:700;padding:10px 12px;border-radius:8px;font-size:12px;border:1px solid #fbbf24;cursor:pointer';
                    c.innerText = L.expBtn;
                    c.onclick = function(e) { e.preventDefault(); e.stopPropagation(); window.openCommercialOrderModal(); };
                    pdfBtn.parentNode.insertBefore(c, pdfBtn.nextSibling);
                }
            }

            const modal = document.getElementById('sp-commercial-modal');
            if (modal && modal.dataset.lang !== getLang()) buildModal(true);
        }

        document.addEventListener('sp-lang-sync', injectButtons);
        document.addEventListener('click', function() { setTimeout(injectButtons, 150); });
        document.addEventListener('change', function() { setTimeout(injectButtons, 80); });
        window.addEventListener('load', function() { injectButtons(); setTimeout(injectButtons, 500); setTimeout(injectButtons, 1500); });
        injectButtons();
    } catch (err) {
        console.error('casa_comercial V8:', err);
    }
})();
