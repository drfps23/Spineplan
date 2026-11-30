// ============================================================================
// MÓDULO INDEPENDIENTE (casa_comercial.js): REQUISICIÓN QUIRÚRGICA A CASA COMERCIAL (📦)
// 100% aislado: No modifica ningún archivo existente.
// Genera Orden de Material en PDF (compatible con reporte_movil.js) + Texto para WhatsApp
// ============================================================================

(function() {
    try {
        const PRESETS = {
            deformidad: {
                label: "Deformidad / Artrodesis Posterior",
                procName: "Artrodesis Vertebral Posterior / Corrección de Deformidad",
                checks: [
                    "scr_poly", "scr_uni", "scr_ext", "rod_cocr", "rod_55", "acc_cross",
                    "ost_fullset", "ost_box", "ost_drill", "ost_scalpel", "bio_graft",
                    "eq_ionm", "eq_carm", "eq_jackson", "eq_cellsaver"
                ]
            },
            degenerativo: {
                label: "Degenerativo Lumbar (TLIF / PLIF)",
                procName: "Descompresión y Artrodesis Lumbar Posterior (TLIF / PLIF)",
                checks: [
                    "scr_poly", "rod_ti", "rod_55", "ost_fullset", "ost_drill",
                    "cage_tlif", "cage_ti3d", "bio_graft", "eq_carm", "eq_wilson"
                ]
            },
            alif: {
                label: "Abordaje Anterior (ALIF)",
                procName: "Artrodesis Lumbar Intersomática Anterior (ALIF)",
                checks: [
                    "cage_alif", "cage_ti3d", "cage_antplate", "bio_graft",
                    "eq_carm", "eq_jackson", "eq_retractor"
                ]
            },
            acdf: {
                label: "Cervical Anterior (ACDF)",
                procName: "Discectomía y Artrodesis Cervical Anterior (ACDF)",
                checks: [
                    "cage_acdf", "cage_peek", "cage_cervplate", "ost_drill",
                    "bio_graft", "eq_carm", "eq_retractor"
                ]
            },
            trauma: {
                label: "Trauma / Fractura Espinal",
                procName: "Estabilización y Fijación Espinal Postraumática",
                checks: [
                    "scr_poly", "scr_mono", "scr_ext", "rod_ti", "rod_55",
                    "ost_fullset", "eq_carm", "eq_jackson"
                ]
            }
        };

        const CATALOG = [
            {
                id: "screws",
                title: "1. Sistema de Tornillos Transpediculares y Fijación",
                items: [
                    { id: "scr_poly", label: "Tornillos Poliaxiales" },
                    { id: "scr_mono", label: "Tornillos Monoaxiales" },
                    { id: "scr_uni", label: "Tornillos Uniplanares" },
                    { id: "scr_ext", label: "Tornillos de Tulipa Extendida (Reducción)" },
                    { id: "scr_fen", label: "Tornillos Fenestrados / Cementables (+ Kit Cemento)" },
                    { id: "scr_mis", label: "Sistema Percutáneo / Mínimamente Invasivo (MIS)" },
                    { id: "scr_iliac", label: "Tornillos Ilíacos / S2AI (Fijación Sacropélvica)" },
                    { id: "scr_hooks", label: "Ganchos Pediculares / Laminares / Transversos" }
                ]
            },
            {
                id: "rods",
                title: "2. Barras y Conectores",
                items: [
                    { id: "rod_ti", label: "Barras de Titanio (Ti)" },
                    { id: "rod_cocr", label: "Barras de Cromo-Cobalto (CoCr)" },
                    { id: "rod_45", label: "Diámetro 4.5 mm / 4.75 mm" },
                    { id: "rod_55", label: "Diámetro 5.5 mm" },
                    { id: "rod_60", label: "Diámetro 6.0 mm" },
                    { id: "acc_cross", label: "Conectores Transversos (Cross-links)" },
                    { id: "acc_domino", label: "Dominós / Conectores Axiales / Barras Satélites" }
                ]
            },
            {
                id: "osteotomy",
                title: "3. Instrumental de Columna y Osteotomías (Schwab 1–6)",
                items: [
                    { id: "ost_fullset", label: "Caja de Columna Completa (Reducción y Desrotación)" },
                    { id: "ost_box", label: "Caja de Osteotomías (Osteótomos, Kerrison, Gubias, Curetas)" },
                    { id: "ost_drill", label: "Motor / Drill de Alta Velocidad (Fresas Corte y Diamante)" },
                    { id: "ost_scalpel", label: "BoneScalpel (Bisturí Ultrasónico)" },
                    { id: "ost_g1", label: "Preparación Osteotomía Schwab Grado 1 (SPO)" },
                    { id: "ost_g2", label: "Preparación Osteotomía Schwab Grado 2 (Ponte)" },
                    { id: "ost_g3", label: "Preparación Osteotomía Schwab Grado 3 (PSO)" },
                    { id: "ost_g4", label: "Preparación Osteotomía Schwab Grado 4 (PSO Extendida)" },
                    { id: "ost_g56", label: "Preparación Osteotomía Schwab Grado 5 / 6 (VCR)" }
                ]
            },
            {
                id: "interbody",
                title: "4. Intersomáticos, Placas y Biológicos",
                items: [
                    { id: "cage_tlif", label: "Caja Intersomática TLIF (Recta / Banana)" },
                    { id: "cage_plif", label: "Caja Intersomática PLIF" },
                    { id: "cage_alif", label: "Caja Intersomática ALIF (Stand-Alone / Hiperlordótica)" },
                    { id: "cage_xlif", label: "Caja Lateral XLIF / OLIF" },
                    { id: "cage_acdf", label: "Caja Cervical ACDF" },
                    { id: "cage_peek", label: "Material PEEK" },
                    { id: "cage_ti3d", label: "Material Titanio Poroso 3D" },
                    { id: "cage_antplate", label: "Placa Anterior Lumbar / Tornillos Integrados" },
                    { id: "cage_cervplate", label: "Placa Cervical Anterior + Tornillos" },
                    { id: "bio_graft", label: "Sustituto Óseo / Matriz Ósea Desmineralizada (DBM)" },
                    { id: "bio_mill", label: "Molino de Hueso / Colector de Injerto Autólogo" }
                ]
            },
            {
                id: "equipment",
                title: "5. Equipos y Apoyo de Quirófano",
                items: [
                    { id: "eq_ionm", label: "Neuromonitoreo Intraoperatorio (IONM)" },
                    { id: "eq_carm", label: "Arco en C / Fluoroscopia" },
                    { id: "eq_jackson", label: "Mesa Radiolúcida Tipo Jackson" },
                    { id: "eq_wilson", label: "Marco de Wilson / Soporte Toracolumbar" },
                    { id: "eq_retractor", label: "Separador Tubular / Retractor Anterior o Cervical" },
                    { id: "eq_cellsaver", label: "Recuperador Celular (Cell Saver)" },
                    { id: "eq_halo", label: "Tracción Craneal / Pinzas de Mayfield o Gardner-Wells" }
                ]
            }
        ];

        function escapeHtml(str) {
            return String(str || '')
                .replace(/&/g, '&')
                .replace(/</g, '<')
                .replace(/>/g, '>')
                .replace(/"/g, '"')
                .replace(/'/g, ''');
        }

        // Lectura segura del estado actual de SpinePlan (sin fallar si no hay nada medido)
        function detectPlanSummary() {
            const summary = {
                patientName: '',
                patientId: '',
                patientAge: '',
                surgeonName: '',
                osteotomies: [],
                screwCount: 0,
                rodCount: 0,
                detectedNotes: []
            };

            try {
                // Intentar leer inputs de paciente si existen en el DOM
                const nameEl = document.getElementById('patient-name') || document.getElementById('patientName') || document.getElementById('pt-name');
                const idEl = document.getElementById('patient-id') || document.getElementById('patientId') || document.getElementById('pt-id');
                const ageEl = document.getElementById('patient-age') || document.getElementById('patientAge') || document.getElementById('pt-age');
                const docEl = document.getElementById('surgeon-name') || document.getElementById('doctor-name') || document.getElementById('pdf-surgeon');

                if (nameEl && nameEl.value) summary.patientName = nameEl.value.trim();
                if (idEl && idEl.value) summary.patientId = idEl.value.trim();
                if (ageEl && ageEl.value) summary.patientAge = ageEl.value.trim();
                if (docEl && docEl.value) summary.surgeonName = docEl.value.trim();

                // Leer de objetos globales si el núcleo los expone
                if (typeof patientInfo !== 'undefined' && patientInfo) {
                    if (!summary.patientName && patientInfo.name) summary.patientName = patientInfo.name;
                    if (!summary.patientId && patientInfo.id) summary.patientId = patientInfo.id;
                    if (!summary.patientAge && patientInfo.age) summary.patientAge = patientInfo.age;
                }

                // Detectar osteotomías trazadas
                let ostList = [];
                if (typeof stages !== 'undefined' && typeof currentStage !== 'undefined' && stages[currentStage]) {
                    const st = stages[currentStage];
                    if (Array.isArray(st.osteotomies)) ostList = st.osteotomies;
                    if (Array.isArray(st.rods)) {
                        summary.rodCount = st.rods.length;
                        st.rods.forEach(r => {
                            if (Array.isArray(r.screws)) summary.screwCount += r.screws.length;
                            else if (Array.isArray(r.points)) summary.screwCount += r.points.length;
                        });
                    }
                }
                if (ostList.length === 0 && typeof osteotomies !== 'undefined' && Array.isArray(osteotomies)) {
                    ostList = osteotomies;
                }
                if (summary.rodCount === 0 && typeof rods !== 'undefined' && Array.isArray(rods)) {
                    summary.rodCount = rods.length;
                    rods.forEach(r => {
                        if (Array.isArray(r.screws)) summary.screwCount += r.screws.length;
                        else if (Array.isArray(r.points)) summary.screwCount += r.points.length;
                    });
                }

                ostList.forEach((o, idx) => {
                    const deg = o.angle || o.degrees || o.correctionAngle || '';
                    const grade = o.grade || o.schwabGrade || '';
                    const desc = `Osteotomía #${idx + 1}${grade ? ' (Schwab Grado ' + grade + ')' : ''}${deg ? ' ~' + Math.round(Math.abs(deg)) + '°' : ''}`;
                    summary.osteotomies.push({ desc, grade: String(grade || '') });
                });

                if (summary.osteotomies.length > 0) {
                    summary.detectedNotes.push(`Osteotomías trazadas en placa: ${summary.osteotomies.map(o => o.desc).join(', ')}`);
                }
                if (summary.rodCount > 0 || summary.screwCount > 0) {
                    summary.detectedNotes.push(`Instrumentación trazada en placa: ${summary.rodCount} barra(s), ${summary.screwCount} tornillo(s) marcados.`);
                }
            } catch (e) {
                console.warn('Lectura opcional de estado:', e);
            }

            return summary;
        }

        function createCommercialModal() {
            if (document.getElementById('sp-commercial-modal')) return;

            const modal = document.createElement('div');
            modal.id = 'sp-commercial-modal';
            modal.style.zIndex = '2147483645';
            modal.className = 'hidden fixed inset-0 bg-black/85 flex items-center justify-center p-2.5 sm:p-4 backdrop-blur-sm';

            const presetButtonsHtml = Object.keys(PRESETS).map(k => `
                <button type="button" data-cc-preset="${k}" class="bg-gray-800 hover:bg-sky-700 text-gray-200 hover:text-white border border-gray-700 hover:border-sky-400 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors text-left">
                    ⚡ ${PRESETS[k].label}
                </button>
            `).join('');

            const catalogHtml = CATALOG.map(cat => `
                <div class="bg-gray-800/60 border border-gray-700/80 rounded-lg p-3 space-y-2">
                    <div class="text-xs font-bold text-sky-400">${cat.title}</div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        ${cat.items.map(item => `
                            <label class="flex items-start space-x-2 bg-gray-900/70 border border-gray-800 hover:border-sky-500/50 rounded px-2 py-1.5 cursor-pointer select-none">
                                <input type="checkbox" id="cc_chk_${item.id}" data-cc-cat="${cat.id}" data-cc-label="${escapeHtml(item.label)}" class="mt-0.5 w-3.5 h-3.5 accent-emerald-500 rounded shrink-0">
                                <span class="text-[11px] text-gray-200 leading-snug">${item.label}</span>
                            </label>
                        `).join('')}
                    </div>
                </div>
            `).join('');

            modal.innerHTML = `
                <div class="bg-gray-900 border-2 border-amber-500/80 rounded-xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden text-xs text-gray-200" onclick="event.stopPropagation()">
                    <div class="flex justify-between items-center bg-gray-950 px-4 py-3 border-b border-gray-800 shrink-0">
                        <div class="flex items-center space-x-2">
                            <span class="text-base">📦</span>
                            <div>
                                <h3 class="text-amber-400 font-bold text-sm leading-tight">Pedido Quirúrgico a Casa Comercial</h3>
                                <p class="text-[10px] text-gray-400">Requisición técnica de implantes, cajas e instrumental</p>
                            </div>
                        </div>
                        <button type="button" id="cc-btn-close-x" class="text-gray-400 hover:text-white bg-gray-800 hover:bg-gray-700 rounded px-2.5 py-1 text-xs font-bold">×</button>
                    </div>

                    <div id="cc-modal-scroll" class="p-3.5 sm:p-4 overflow-y-auto space-y-3.5 flex-1">
                        <!-- Banner de detección automática -->
                        <div id="cc-auto-detect-banner" class="hidden bg-emerald-950/50 border border-emerald-500/50 rounded-lg p-2.5 text-[11px] text-emerald-200 space-y-1"></div>

                        <!-- Perfiles rápidos -->
                        <div class="space-y-1.5">
                            <div class="flex justify-between items-center">
                                <span class="text-[10px] font-extrabold uppercase tracking-wider text-amber-400">Selección Rápida por Procedimiento</span>
                                <button type="button" id="cc-btn-clear-checks" class="text-[10px] text-gray-400 hover:text-white underline">Limpiar casillas</button>
                            </div>
                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                ${presetButtonsHtml}
                            </div>
                        </div>

                        <!-- Datos Generales del Pedido -->
                        <div class="bg-gray-800/60 border border-gray-700/80 rounded-lg p-3 space-y-2.5">
                            <div class="text-xs font-bold text-amber-400">Datos de la Cirugía y Distribuidor</div>
                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <div>
                                    <label class="block text-[10px] text-gray-400 mb-0.5">Casa Comercial / Distribuidor</label>
                                    <input type="text" id="cc-vendor" placeholder="Ej. Medtronic / DePuy / Distribuidor local" class="w-full bg-gray-950 border border-gray-700 rounded px-2.5 py-1.5 text-xs text-white focus:border-amber-400 outline-none">
                                </div>
                                <div>
                                    <label class="block text-[10px] text-gray-400 mb-0.5">Clínica / Hospital y Fecha Probable</label>
                                    <input type="text" id="cc-hospital" placeholder="Ej. Clínica Unión Médica • 15/12/2026" class="w-full bg-gray-950 border border-gray-700 rounded px-2.5 py-1.5 text-xs text-white focus:border-amber-400 outline-none">
                                </div>
                                <div>
                                    <label class="block text-[10px] text-gray-400 mb-0.5">Cirujano Solicitante</label>
                                    <input type="text" id="cc-surgeon" placeholder="Dr. Nombre y Apellido" class="w-full bg-gray-950 border border-gray-700 rounded px-2.5 py-1.5 text-xs text-white focus:border-amber-400 outline-none">
                                </div>
                                <div>
                                    <label class="block text-[10px] text-gray-400 mb-0.5">Paciente (Nombre / Iniciales / Edad)</label>
                                    <input type="text" id="cc-patient" placeholder="Iniciales o Nombre del Paciente" class="w-full bg-gray-950 border border-gray-700 rounded px-2.5 py-1.5 text-xs text-white focus:border-amber-400 outline-none">
                                </div>
                                <div class="sm:col-span-2">
                                    <label class="block text-[10px] text-gray-400 mb-0.5">Procedimiento Planificado</label>
                                    <input type="text" id="cc-procedure" placeholder="Ej. Artrodesis Posterior T4-L4 + Osteotomías de Ponte" class="w-full bg-gray-950 border border-gray-700 rounded px-2.5 py-1.5 text-xs text-white focus:border-amber-400 outline-none">
                                </div>
                                <div>
                                    <label class="block text-[10px] text-gray-400 mb-0.5">Niveles a Instrumentar</label>
                                    <input type="text" id="cc-levels" placeholder="Ej. T4 a L4 / L4-S1" class="w-full bg-gray-950 border border-gray-700 rounded px-2.5 py-1.5 text-xs text-white focus:border-amber-400 outline-none">
                                </div>
                                <div>
                                    <label class="block text-[10px] text-gray-400 mb-0.5">Cant. Estimada de Tornillos / Cajas</label>
                                    <input type="text" id="cc-qty" placeholder="Ej. 16 tornillos (4.5-6.5mm x 35-50mm), 2 barras" class="w-full bg-gray-950 border border-gray-700 rounded px-2.5 py-1.5 text-xs text-white focus:border-amber-400 outline-none">
                                </div>
                            </div>
                        </div>

                        <!-- Catálogo Quirúrgico -->
                        ${catalogHtml}

                        <!-- Observaciones adicionales -->
                        <div class="bg-gray-800/60 border border-gray-700/80 rounded-lg p-3 space-y-1.5">
                            <label class="block text-xs font-bold text-amber-400">6. Especificaciones Adicionales / Medidas Especiales</label>
                            <textarea id="cc-notes" rows="3" placeholder="Ej. Incluir set de repuesto con tornillos de rescate de mayor diámetro, doblador francés e in situ, cajas ALIF con ángulos de 12° y 15°..." class="w-full bg-gray-950 border border-gray-700 rounded p-2 text-xs text-white focus:border-amber-400 outline-none resize-y"></textarea>
                        </div>
                    </div>

                    <div class="bg-gray-950 px-4 py-3 border-t border-gray-800 flex flex-col sm:flex-row justify-between items-center gap-2 shrink-0">
                        <span id="cc-status-msg" class="text-[10px] text-gray-400">Listo para generar orden técnica.</span>
                        <div class="flex flex-wrap justify-end gap-2 w-full sm:w-auto">
                            <button type="button" id="cc-btn-whatsapp" class="flex-1 sm:flex-none bg-emerald-700 hover:bg-emerald-600 text-white font-bold px-3.5 py-2 rounded-lg text-xs transition-colors">
                                📋 Copiar para WhatsApp
                            </button>
                            <button type="button" id="cc-btn-pdf" class="flex-1 sm:flex-none bg-amber-500 hover:bg-amber-400 text-gray-950 font-extrabold px-4 py-2 rounded-lg text-xs transition-colors">
                                🖨️ Generar Orden PDF
                            </button>
                        </div>
                    </div>
                </div>
            `;

            modal.addEventListener('click', () => modal.classList.add('hidden'));
            document.body.appendChild(modal);

            document.getElementById('cc-btn-close-x').onclick = () => modal.classList.add('hidden');
            document.getElementById('cc-btn-clear-checks').onclick = () => {
                modal.querySelectorAll('input[type="checkbox"]').forEach(c => { c.checked = false; });
            };

            modal.querySelectorAll('[data-cc-preset]').forEach(btn => {
                btn.onclick = () => applyPreset(btn.getAttribute('data-cc-preset'));
            });

            document.getElementById('cc-btn-whatsapp').onclick = copyOrderForWhatsApp;
            document.getElementById('cc-btn-pdf').onclick = generateCommercialPdfOrder;
        }

        function applyPreset(presetKey) {
            const p = PRESETS[presetKey];
            const modal = document.getElementById('sp-commercial-modal');
            if (!p || !modal) return;

            modal.querySelectorAll('input[type="checkbox"]').forEach(c => { c.checked = false; });
            p.checks.forEach(id => {
                const chk = document.getElementById('cc_chk_' + id);
                if (chk) chk.checked = true;
            });

            const procInput = document.getElementById('cc-procedure');
            if (procInput) procInput.value = p.procName;

            // Resaltar botón activo
            modal.querySelectorAll('[data-cc-preset]').forEach(b => {
                const active = b.getAttribute('data-cc-preset') === presetKey;
                b.className = active
                    ? 'bg-sky-700 text-white border border-sky-400 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors text-left'
                    : 'bg-gray-800 hover:bg-sky-700 text-gray-200 hover:text-white border border-gray-700 hover:border-sky-400 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors text-left';
            });

            setStatus(`✅ Perfil "${p.label}" aplicado. Puedes marcar o desmarcar cualquier ítem.`);
        }

        function setStatus(msg) {
            const el = document.getElementById('cc-status-msg');
            if (el) el.innerText = msg;
        }

        function collectOrderData() {
            const modal = document.getElementById('sp-commercial-modal');
            const selectedByCat = {};

            CATALOG.forEach(cat => {
                const checked = [];
                cat.items.forEach(item => {
                    const chk = document.getElementById('cc_chk_' + item.id);
                    if (chk && chk.checked) checked.push(item.label);
                });
                if (checked.length > 0) {
                    selectedByCat[cat.title] = checked;
                }
            });

            return {
                dateStr: new Date().toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' }),
                vendor: (document.getElementById('cc-vendor')?.value || '').trim(),
                hospital: (document.getElementById('cc-hospital')?.value || '').trim(),
                surgeon: (document.getElementById('cc-surgeon')?.value || '').trim(),
                patient: (document.getElementById('cc-patient')?.value || '').trim(),
                procedure: (document.getElementById('cc-procedure')?.value || '').trim(),
                levels: (document.getElementById('cc-levels')?.value || '').trim(),
                qty: (document.getElementById('cc-qty')?.value || '').trim(),
                notes: (document.getElementById('cc-notes')?.value || '').trim(),
                selectedByCat
            };
        }

        function copyOrderForWhatsApp() {
            const d = collectOrderData();
            const lines = [];
            lines.push(`*ORDEN DE MATERIAL QUIRÚRGICO — SPINEPLAN PRO*`);
            lines.push(`Fecha: ${d.dateStr}`);
            if (d.vendor) lines.push(`*Casa Comercial:* ${d.vendor}`);
            if (d.hospital) lines.push(`*Centro / Fecha Qx:* ${d.hospital}`);
            if (d.surgeon) lines.push(`*Cirujano:* ${d.surgeon}`);
            if (d.patient) lines.push(`*Paciente:* ${d.patient}`);
            if (d.procedure) lines.push(`*Procedimiento:* ${d.procedure}`);
            if (d.levels) lines.push(`*Niveles:* ${d.levels}`);
            if (d.qty) lines.push(`*Cantidad / Medidas:* ${d.qty}`);
            lines.push('');

            const catKeys = Object.keys(d.selectedByCat);
            if (catKeys.length === 0) {
                lines.push('(Sin ítems seleccionados en el listado)');
            } else {
                catKeys.forEach(catTitle => {
                    lines.push(`*${catTitle}*`);
                    d.selectedByCat[catTitle].forEach(item => {
                        lines.push(`• ${item}`);
                    });
                    lines.push('');
                });
            }

            if (d.notes) {
                lines.push(`*Observaciones Adicionales:*`);
                lines.push(d.notes);
            }

            const text = lines.join('\n').trim();

            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(text).then(() => {
                    setStatus('✅ Lista copiada. Ya puedes pegarla directo en WhatsApp.');
                }).catch(() => fallbackCopyText(text));
            } else {
                fallbackCopyText(text);
            }
        }

        function fallbackCopyText(text) {
            try {
                const ta = document.createElement('textarea');
                ta.value = text;
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.focus();
                ta.select();
                document.execCommand('copy');
                ta.remove();
                setStatus('✅ Lista copiada. Ya puedes pegarla directo en WhatsApp.');
            } catch (e) {
                setStatus('⚠️ No se pudo copiar automáticamente. Usa "Generar Orden PDF".');
            }
        }

        function generateCommercialPdfOrder() {
            const d = collectOrderData();
            const catKeys = Object.keys(d.selectedByCat);

            const categoriesHtml = catKeys.length === 0
                ? `<p style="color:#64748b; font-size:12px;">No se seleccionaron ítems específicos del catálogo.</p>`
                : catKeys.map(catTitle => `
                    <div class="sec-box sp-keep-together">
                        <div class="sec-title">${escapeHtml(catTitle)}</div>
                        <ul class="item-list">
                            ${d.selectedByCat[catTitle].map(it => `<li><span class="chk-box">☑</span> ${escapeHtml(it)}</li>`).join('')}
                        </ul>
                    </div>
                `).join('');

            const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Orden Quirúrgica - Casa Comercial | SpinePlan Pro</title>
<style>
    * { box-sizing: border-box; }
    body {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
        color: #0f172a;
        background: #ffffff;
        margin: 0;
        padding: 18px;
        line-height: 1.4;
    }
    .page-wrap {
        max-width: 800px;
        margin: 0 auto;
    }
    .header-bar {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        border-bottom: 2.5px solid #0284c7;
        padding-bottom: 10px;
        margin-bottom: 14px;
        gap: 12px;
    }
    .brand-title {
        font-size: 20px;
        font-weight: 800;
        color: #0284c7;
        margin: 0;
    }
    .brand-sub {
        font-size: 11px;
        font-weight: 700;
        color: #334155;
        text-transform: uppercase;
        letter-spacing: 0.4px;
        margin-top: 2px;
    }
    .doc-meta {
        text-align: right;
        font-size: 11px;
        color: #475569;
    }
    .meta-table {
        width: 100%;
        border-collapse: collapse;
        margin-bottom: 14px;
        font-size: 11.5px;
    }
    .meta-table td {
        border: 1px solid #cbd5e1;
        padding: 6px 8px;
        vertical-align: top;
    }
    .meta-label {
        font-weight: 700;
        color: #334155;
        background: #f1f5f9;
        width: 22%;
    }
    .sec-box {
        border: 1px solid #cbd5e1;
        border-radius: 6px;
        padding: 9px 12px;
        margin-bottom: 10px;
        break-inside: avoid;
        page-break-inside: avoid;
    }
    .sec-title {
        font-size: 12px;
        font-weight: 800;
        color: #0369a1;
        text-transform: uppercase;
        border-bottom: 1px solid #e2e8f0;
        padding-bottom: 4px;
        margin-bottom: 6px;
    }
    .item-list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 4px 14px;
        font-size: 11.5px;
    }
    .item-list li {
        display: flex;
        align-items: flex-start;
        gap: 5px;
    }
    .chk-box {
        color: #059669;
        font-weight: 700;
    }
    .notes-box {
        border: 1px solid #cbd5e1;
        border-radius: 6px;
        padding: 9px 12px;
        margin-top: 10px;
        font-size: 11.5px;
        white-space: pre-wrap;
        word-wrap: break-word;
    }
    .sig-row {
        display: flex;
        justify-content: space-between;
        gap: 24px;
        margin-top: 28px;
        break-inside: avoid;
        page-break-inside: avoid;
    }
    .sig-col {
        flex: 1;
        border-top: 1px solid #475569;
        padding-top: 6px;
        text-align: center;
        font-size: 11px;
        color: #334155;
    }
    .legal-foot {
        margin-top: 16px;
        padding-top: 8px;
        border-top: 1px solid #e2e8f0;
        font-size: 9px;
        color: #64748b;
        text-align: justify;
    }
    .print-top-btn {
        display: block;
        margin: 0 auto 14px auto;
        background: #059669;
        color: #ffffff;
        border: none;
        border-radius: 6px;
        padding: 9px 18px;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
    }
    @media (max-width: 600px) {
        .item-list { grid-template-columns: 1fr; }
        .header-bar { flex-direction: column; }
        .doc-meta { text-align: left; }
    }
    @media print {
        body { padding: 0; }
        .print-top-btn { display: none !important; }
    }
</style>
</head>
<body>
<div class="page-wrap">
    <button class="print-top-btn" onclick="window.print()">🖨️ Imprimir / Guardar Orden como PDF</button>

    <div class="header-bar">
        <div>
            <h1 class="brand-title">SpinePlan Pro</h1>
            <div class="brand-sub">Solicitud de Material Quirúrgico e Instrumental (Casa Comercial)</div>
        </div>
        <div class="doc-meta">
            <div><strong>Fecha de emisión:</strong> ${escapeHtml(d.dateStr)}</div>
            ${d.vendor ? `<div><strong>Dirigido a:</strong> ${escapeHtml(d.vendor)}</div>` : ''}
        </div>
    </div>

    <table class="meta-table">
        <tr>
            <td class="meta-label">Cirujano Solicitante</td>
            <td>${escapeHtml(d.surgeon || '—')}</td>
            <td class="meta-label">Centro / Fecha Qx</td>
            <td>${escapeHtml(d.hospital || '—')}</td>
        </tr>
        <tr>
            <td class="meta-label">Paciente (Ref.)</td>
            <td>${escapeHtml(d.patient || '—')}</td>
            <td class="meta-label">Niveles</td>
            <td>${escapeHtml(d.levels || '—')}</td>
        </tr>
        <tr>
            <td class="meta-label">Procedimiento</td>
            <td colspan="3">${escapeHtml(d.procedure || '—')}</td>
        </tr>
        ${d.qty ? `
        <tr>
            <td class="meta-label">Cantidades / Medidas</td>
            <td colspan="3">${escapeHtml(d.qty)}</td>
        </tr>` : ''}
    </table>

    ${categoriesHtml}

    ${d.notes ? `
    <div class="notes-box">
        <div class="sec-title">Especificaciones y Observaciones Adicionales</div>
        <div>${escapeHtml(d.notes)}</div>
    </div>` : ''}

    <div class="sig-row">
        <div class="sig-col">
            <strong>${escapeHtml(d.surgeon || 'Cirujano de Columna')}</strong><br>
            Firma y Sello Médico
        </div>
        <div class="sig-col">
            <strong>Confirmación de Casa Comercial</strong><br>
            Representante / Disponibilidad de Set
        </div>
    </div>

    <div class="legal-foot">
        Documento técnico de solicitud de material e instrumental quirúrgico generado mediante SpinePlan Pro. Las cantidades y diámetros definitivos se confirman intraoperatoriamente según el criterio exclusivo del cirujano tratante. Se recomienda disponibilidad completa de medidas contiguas y set de rescate en quirófano.
    </div>
</div>
</body>
</html>`;

            const win = window.open('', '_blank');
            if (!win) {
                alert('Tu navegador bloqueó la ventana del PDF. Permite ventanas emergentes o usa "Copiar para WhatsApp".');
                return;
            }
            win.document.open();
            win.document.write(html);
            win.document.close();
        }

        window.openCommercialOrderModal = function() {
            try {
                createCommercialModal();
                const modal = document.getElementById('sp-commercial-modal');
                const summary = detectPlanSummary();

                // Precargar paciente/cirujano solo si los campos están vacíos
                const patInput = document.getElementById('cc-patient');
                if (patInput && !patInput.value && (summary.patientName || summary.patientAge)) {
                    patInput.value = [summary.patientName, summary.patientId ? `ID: ${summary.patientId}` : '', summary.patientAge ? `${summary.patientAge} años` : ''].filter(Boolean).join(' • ');
                }
                const docInput = document.getElementById('cc-surgeon');
                if (docInput && !docInput.value && summary.surgeonName) {
                    docInput.value = summary.surgeonName;
                }

                // Auto-marcar sugerencias si se trazaron osteotomías o tornillos en la placa
                const banner = document.getElementById('cc-auto-detect-banner');
                if (summary.detectedNotes.length > 0 && banner) {
                    banner.classList.remove('hidden');
                    banner.innerHTML = `
                        <div class="font-bold text-emerald-400">🔍 Detectado automáticamente en tu planificación actual:</div>
                        ${summary.detectedNotes.map(n => `<div>• ${escapeHtml(n)}</div>`).join('')}
                    `;

                    if (summary.osteotomies.length > 0) {
                        ['ost_fullset', 'ost_box', 'ost_drill', 'ost_scalpel'].forEach(id => {
                            const c = document.getElementById('cc_chk_' + id);
                            if (c) c.checked = true;
                        });
                        summary.osteotomies.forEach(o => {
                            if (o.grade === '1') { const c = document.getElementById('cc_chk_ost_g1'); if (c) c.checked = true; }
                            if (o.grade === '2') { const c = document.getElementById('cc_chk_ost_g2'); if (c) c.checked = true; }
                            if (o.grade === '3') { const c = document.getElementById('cc_chk_ost_g3'); if (c) c.checked = true; }
                            if (o.grade === '4') { const c = document.getElementById('cc_chk_ost_g4'); if (c) c.checked = true; }
                            if (o.grade === '5' || o.grade === '6') { const c = document.getElementById('cc_chk_ost_g56'); if (c) c.checked = true; }
                        });
                    }

                    if (summary.screwCount > 0) {
                        const qtyInput = document.getElementById('cc-qty');
                        if (qtyInput && !qtyInput.value) {
                            qtyInput.value = `${summary.screwCount} tornillos transpediculares trazados, ${summary.rodCount || 2} barra(s)`;
                        }
                    }
                } else if (banner) {
                    banner.classList.add('hidden');
                }

                modal.classList.remove('hidden');
            } catch (e) {
                console.warn('Error abriendo Pedido a Casa Comercial:', e);
            }
        };

       // 1. INYECTAR BOTÓN 📦 EN EL HEADER (CON RESPALDO INFALIBLE EN PC Y MÓVIL)
        function injectHeaderCommercialButton() {
            const header = document.querySelector('header');
            if (!header) return;

            let btn = document.getElementById('btn-top-commercial');
            if (!btn) {
                btn = document.createElement('button');
                btn.id = 'btn-top-commercial';
                btn.type = 'button';
                btn.innerHTML = '📦';
                btn.title = 'Pedido de Material Quirúrgico a Casa Comercial';
                btn.className = 'bg-amber-500/25 hover:bg-amber-500 text-amber-300 hover:text-gray-950 border border-amber-500/60 px-2 py-1 rounded-md text-xs font-bold transition-colors flex items-center justify-center shadow-sm select-none shrink-0';
                btn.style.flexShrink = '0';
                btn.addEventListener('click', function(e) {
                    e.preventDefault();
                    e.stopPropagation();
                    window.openCommercialOrderModal();
                });
            }

            // Si ya está montado dentro del header, no moverlo
            if (header.contains(btn)) return;

            const legalBtn = document.getElementById('btn-top-legal');
            const helpBtn = document.getElementById('btn-top-help');
            const anchorBtn = legalBtn || helpBtn;

            if (anchorBtn && anchorBtn.parentNode) {
                anchorBtn.parentNode.insertBefore(btn, anchorBtn);
                return;
            }

            const scrollStrip = header.querySelector('.sp-icon-strip-scroll');
            if (scrollStrip) {
                scrollStrip.insertBefore(btn, scrollStrip.firstChild);
                return;
            }

            const langSel = header.querySelector('select');
            if (langSel && langSel.parentNode) {
                langSel.parentNode.insertBefore(btn, langSel);
                return;
            }

            const anyHeaderBtn = header.querySelector('button');
            if (anyHeaderBtn && anyHeaderBtn.parentNode) {
                anyHeaderBtn.parentNode.insertBefore(btn, anyHeaderBtn);
                return;
            }

            header.appendChild(btn);
        }

        // 2. INYECTAR BOTÓN EN EL MODAL "GUARDAR Y EXPORTAR" (DEBAJO DE REPORTE QUIRÚRGICO PDF)
        function injectExportModalCommercialButton() {
            if (document.getElementById('sp-export-commercial-btn')) return;

            const btns = Array.from(document.querySelectorAll('button'));
            const pdfBtn = btns.find(b => {
                const txt = (b.innerText || '').toLowerCase();
                return txt.includes('reporte quirúrgico') || txt.includes('surgical report');
            });

            if (!pdfBtn || !pdfBtn.parentNode) return;

            const ccBtn = document.createElement('button');
            ccBtn.id = 'sp-export-commercial-btn';
            ccBtn.type = 'button';
            ccBtn.className = 'w-full mt-2 bg-amber-600/90 hover:bg-amber-500 text-white font-bold py-2.5 px-3 rounded-lg text-xs transition-colors border border-amber-400/50 flex items-center justify-center gap-1.5';
            ccBtn.innerText = '📦 Pedido a Casa Comercial (Materiales / Set)';
            ccBtn.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                window.openCommercialOrderModal();
            });

            pdfBtn.parentNode.insertBefore(ccBtn, pdfBtn.nextSibling);
        }

        function init() {
            injectHeaderCommercialButton();
            injectExportModalCommercialButton();
        }

        document.addEventListener('click', function() {
            setTimeout(init, 150);
        });

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', init);
        } else {
            init();
        }

        window.addEventListener('load', function() {
            init();
            setTimeout(init, 400);
            setTimeout(init, 1200);
            setTimeout(init, 2500);
        });
    } catch (err) {
        console.warn('Módulo casa_comercial:', err);
    }
})();
