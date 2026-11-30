// ============================================================================
// MÓDULO INDEPENDIENTE V5 (casa_comercial.js): REQUISICIÓN QUIRÚRGICA BILINGÜE (📦)
// Enganche directo a window.setLanguage() + lectura real del idioma en el DOM
// ============================================================================

(function() {
    try {
        const I18N = {
            es: {
                headerTitle: 'Pedido de Material Quirúrgico a Casa Comercial',
                exportBtn: '📦 Pedido a Casa Comercial (Materiales / Set)',
                modalTitle: 'Pedido Quirúrgico a Casa Comercial',
                modalSub: 'Requisición técnica de implantes, cajas e instrumental',
                presetsTitle: 'Selección Rápida por Procedimiento',
                clearChecks: 'Limpiar casillas',
                dataTitle: 'Datos de la Cirugía y Distribuidor',
                lblVendor: 'Casa Comercial / Distribuidor',
                phVendor: 'Ej. Medtronic / DePuy / Distribuidor local',
                lblHospital: 'Clínica / Hospital y Fecha Probable',
                phHospital: 'Ej. Clínica / Hospital • Fecha',
                lblSurgeon: 'Cirujano Solicitante',
                phSurgeon: 'Dr. Nombre y Apellido',
                lblPatient: 'Paciente (Nombre / Iniciales / Edad)',
                phPatient: 'Iniciales o Nombre del Paciente',
                lblProcedure: 'Procedimiento Planificado',
                phProcedure: 'Ej. Artrodesis Posterior T4-L4 + Osteotomías de Ponte',
                lblLevels: 'Niveles a Instrumentar',
                phLevels: 'Ej. T4 a L4 / L4-S1',
                lblQty: 'Cant. Estimada de Tornillos / Cajas',
                phQty: 'Ej. 16 tornillos (4.5-6.5mm), 2 barras',
                lblNotes: '6. Especificaciones Adicionales / Medidas Especiales',
                phNotes: 'Ej. Incluir set de repuesto con tornillos de rescate, doblador in situ, cajas ALIF 12° y 15°...',
                statusReady: 'Listo para generar orden técnica.',
                btnWhatsapp: '📋 Copiar para WhatsApp',
                btnPdf: '🖨️ Generar Orden PDF',
                presetApplied: (name) => `✅ Perfil "${name}" aplicado.`,
                copiedOk: '✅ Lista copiada. Ya puedes pegarla directo en WhatsApp.',
                copyFail: '⚠️ No se pudo copiar automáticamente. Usa "Generar Orden PDF".',
                popupBlocked: 'Tu navegador bloqueó la ventana del PDF. Usa "Copiar para WhatsApp" o permite ventanas emergentes.',
                detectHeader: '🔍 Detectado automáticamente en tu planificación actual:',
                detectOst: (list) => `Osteotomías trazadas en placa: ${list}`,
                detectInst: (rods, screws) => `Instrumentación trazada en placa: ${rods} barra(s), ${screws} tornillo(s) marcados.`,
                detectQty: (screws, rods) => `${screws} tornillos transpediculares trazados, ${rods} barra(s)`,
                years: 'años',
                waHeader: '*ORDEN DE MATERIAL QUIRÚRGICO — SPINEPLAN PRO*',
                waDate: 'Fecha:',
                waVendor: '*Casa Comercial:*',
                waHospital: '*Centro / Fecha Qx:*',
                waSurgeon: '*Cirujano:*',
                waPatient: '*Paciente:*',
                waProc: '*Procedimiento:*',
                waLevels: '*Niveles:*',
                waQty: '*Cantidad / Medidas:*',
                waEmpty: '(Sin ítems seleccionados en el listado)',
                waNotes: '*Observaciones Adicionales:*',
                pdfTitle: 'Orden Quirúrgica - Casa Comercial | SpinePlan Pro',
                pdfSub: 'Solicitud de Material Quirúrgico e Instrumental (Casa Comercial)',
                pdfPrintBtn: '🖨️ Imprimir / Guardar Orden como PDF',
                pdfDate: 'Fecha de emisión:',
                pdfTo: 'Dirigido a:',
                pdfSurgeon: 'Cirujano Solicitante',
                pdfCenter: 'Centro / Fecha Qx',
                pdfPatient: 'Paciente (Ref.)',
                pdfLevels: 'Niveles',
                pdfProc: 'Procedimiento',
                pdfQty: 'Cantidades / Medidas',
                pdfEmpty: 'No se seleccionaron ítems específicos del catálogo.',
                pdfNotesTitle: 'Especificaciones y Observaciones Adicionales',
                pdfSigSurgeonFallback: 'Cirujano de Columna',
                pdfSigSurgeonSub: 'Firma y Sello Médico',
                pdfSigVendor: 'Confirmación de Casa Comercial',
                pdfSigVendorSub: 'Representante / Disponibilidad de Set',
                pdfFoot: 'Documento técnico de solicitud de material e instrumental quirúrgico generado mediante SpinePlan Pro. Las cantidades y diámetros definitivos se confirman intraoperatoriamente según el criterio exclusivo del cirujano tratante. Se recomienda disponibilidad completa de medidas contiguas y set de rescate en quirófano.',
                dateLocale: 'es-ES',
                presets: {
                    deformidad: { label: 'Deformidad / Artrodesis Posterior', procName: 'Artrodesis Vertebral Posterior / Corrección de Deformidad' },
                    degenerativo: { label: 'Degenerativo Lumbar (TLIF / PLIF)', procName: 'Descompresión y Artrodesis Lumbar Posterior (TLIF / PLIF)' },
                    alif: { label: 'Abordaje Anterior (ALIF)', procName: 'Artrodesis Lumbar Intersomática Anterior (ALIF)' },
                    acdf: { label: 'Cervical Anterior (ACDF)', procName: 'Discectomía y Artrodesis Cervical Anterior (ACDF)' },
                    trauma: { label: 'Trauma / Fractura Espinal', procName: 'Estabilización y Fijación Espinal Postraumática' }
                },
                catalog: {
                    screws: {
                        title: '1. Sistema de Tornillos Transpediculares y Fijación',
                        items: {
                            scr_poly: 'Tornillos Poliaxiales',
                            scr_mono: 'Tornillos Monoaxiales',
                            scr_uni: 'Tornillos Uniplanares',
                            scr_ext: 'Tornillos de Tulipa Extendida (Reducción)',
                            scr_fen: 'Tornillos Fenestrados / Cementables (+ Kit Cemento)',
                            scr_mis: 'Sistema Percutáneo / Mínimamente Invasivo (MIS)',
                            scr_iliac: 'Tornillos Ilíacos / S2AI (Fijación Sacropélvica)',
                            scr_hooks: 'Ganchos Pediculares / Laminares / Transversos'
                        }
                    },
                    rods: {
                        title: '2. Barras y Conectores',
                        items: {
                            rod_ti: 'Barras de Titanio (Ti)',
                            rod_cocr: 'Barras de Cromo-Cobalto (CoCr)',
                            rod_45: 'Diámetro 4.5 mm / 4.75 mm',
                            rod_55: 'Diámetro 5.5 mm',
                            rod_60: 'Diámetro 6.0 mm',
                            acc_cross: 'Conectores Transversos (Cross-links)',
                            acc_domino: 'Dominós / Conectores Axiales / Barras Satélites'
                        }
                    },
                    osteotomy: {
                        title: '3. Instrumental de Columna y Osteotomías (Schwab 1–6)',
                        items: {
                            ost_fullset: 'Caja de Columna Completa (Reducción y Desrotación)',
                            ost_box: 'Caja de Osteotomías (Osteótomos, Kerrison, Gubias, Curetas)',
                            ost_drill: 'Motor / Drill de Alta Velocidad (Fresas Corte y Diamante)',
                            ost_scalpel: 'BoneScalpel (Bisturí Ultrasónico)',
                            ost_g1: 'Preparación Osteotomía Schwab Grado 1 (SPO)',
                            ost_g2: 'Preparación Osteotomía Schwab Grado 2 (Ponte)',
                            ost_g3: 'Preparación Osteotomía Schwab Grado 3 (PSO)',
                            ost_g4: 'Preparación Osteotomía Schwab Grado 4 (PSO Extendida)',
                            ost_g56: 'Preparación Osteotomía Schwab Grado 5 / 6 (VCR)'
                        }
                    },
                    interbody: {
                        title: '4. Intersomáticos, Placas y Biológicos',
                        items: {
                            cage_tlif: 'Caja Intersomática TLIF (Recta / Banana)',
                            cage_plif: 'Caja Intersomática PLIF',
                            cage_alif: 'Caja Intersomática ALIF (Stand-Alone / Hiperlordótica)',
                            cage_xlif: 'Caja Lateral XLIF / OLIF',
                            cage_acdf: 'Caja Cervical ACDF',
                            cage_peek: 'Material PEEK',
                            cage_ti3d: 'Material Titanio Poroso 3D',
                            cage_antplate: 'Placa Anterior Lumbar / Tornillos Integrados',
                            cage_cervplate: 'Placa Cervical Anterior + Tornillos',
                            bio_graft: 'Sustituto Óseo / Matriz Ósea Desmineralizada (DBM)',
                            bio_mill: 'Molino de Hueso / Colector de Injerto Autólogo'
                        }
                    },
                    equipment: {
                        title: '5. Equipos y Apoyo de Quirófano',
                        items: {
                            eq_ionm: 'Neuromonitoreo Intraoperatorio (IONM)',
                            eq_carm: 'Arco en C / Fluoroscopia',
                            eq_jackson: 'Mesa Radiolúcida Tipo Jackson',
                            eq_wilson: 'Marco de Wilson / Soporte Toracolumbar',
                            eq_retractor: 'Separador Tubular / Retractor Anterior o Cervical',
                            eq_cellsaver: 'Recuperador Celular (Cell Saver)',
                            eq_halo: 'Tracción Craneal / Pinzas de Mayfield o Gardner-Wells'
                        }
                    }
                }
            },
            en: {
                headerTitle: 'Surgical Implant & Vendor Requisition Order',
                exportBtn: '📦 Vendor / Surgical Supply Order (Set)',
                modalTitle: 'Surgical Supply & Vendor Requisition',
                modalSub: 'Technical requisition for implants, trays, and instrumentation',
                presetsTitle: 'Quick Procedure Presets',
                clearChecks: 'Clear selection',
                dataTitle: 'Surgery & Vendor Information',
                lblVendor: 'Vendor / Medical Distributor',
                phVendor: 'e.g., Medtronic / DePuy / Local distributor',
                lblHospital: 'Hospital / Facility & Target Date',
                phHospital: 'e.g., Medical Center • Date',
                lblSurgeon: 'Attending Surgeon',
                phSurgeon: 'Dr. Full Name',
                lblPatient: 'Patient (Name / Initials / Age)',
                phPatient: 'Patient Initials or Reference',
                lblProcedure: 'Planned Procedure',
                phProcedure: 'e.g., Posterior Fusion T4-L4 + Ponte Osteotomies',
                lblLevels: 'Instrumented Levels',
                phLevels: 'e.g., T4 to L4 / L4-S1',
                lblQty: 'Estimated Screws / Cages Quantity',
                phQty: 'e.g., 16 screws (4.5-6.5mm), 2 rods',
                lblNotes: '6. Additional Specifications / Special Sizes',
                phNotes: 'e.g., Include backup salvage screw set, in-situ benders, 12° and 15° ALIF cages...',
                statusReady: 'Ready to generate technical order.',
                btnWhatsapp: '📋 Copy for WhatsApp',
                btnPdf: '🖨️ Generate PDF Order',
                presetApplied: (name) => `✅ Preset "${name}" applied.`,
                copiedOk: '✅ List copied. Ready to paste into WhatsApp.',
                copyFail: '⚠️ Could not copy automatically. Use "Generate PDF Order".',
                popupBlocked: 'Your browser blocked the PDF window. Use "Copy for WhatsApp" or allow pop-ups.',
                detectHeader: '🔍 Auto-detected from your current plan:',
                detectOst: (list) => `Plotted osteotomies: ${list}`,
                detectInst: (rods, screws) => `Plotted instrumentation: ${rods} rod(s), ${screws} screw(s).`,
                detectQty: (screws, rods) => `${screws} plotted pedicle screws, ${rods} rod(s)`,
                years: 'y/o',
                waHeader: '*SURGICAL SUPPLY ORDER — SPINEPLAN PRO*',
                waDate: 'Date:',
                waVendor: '*Vendor:*',
                waHospital: '*Facility / Surgery Date:*',
                waSurgeon: '*Surgeon:*',
                waPatient: '*Patient:*',
                waProc: '*Procedure:*',
                waLevels: '*Levels:*',
                waQty: '*Quantities / Sizes:*',
                waEmpty: '(No catalog items selected)',
                waNotes: '*Additional Specifications:*',
                pdfTitle: 'Surgical Vendor Order | SpinePlan Pro',
                pdfSub: 'Surgical Implants & Instrumentation Requisition Order',
                pdfPrintBtn: '🖨️ Print / Save Order as PDF',
                pdfDate: 'Issue Date:',
                pdfTo: 'Attention:',
                pdfSurgeon: 'Attending Surgeon',
                pdfCenter: 'Facility / Target Date',
                pdfPatient: 'Patient (Ref.)',
                pdfLevels: 'Levels',
                pdfProc: 'Procedure',
                pdfQty: 'Quantities / Sizes',
                pdfEmpty: 'No specific catalog items were selected.',
                pdfNotesTitle: 'Additional Specifications & Notes',
                pdfSigSurgeonFallback: 'Spine Surgeon',
                pdfSigSurgeonSub: 'Surgeon Signature & License',
                pdfSigVendor: 'Vendor Confirmation',
                pdfSigVendorSub: 'Representative / Set Availability',
                pdfFoot: 'Technical surgical supply requisition generated with SpinePlan Pro. Final implant counts and diameters are confirmed intraoperatively at the sole discretion of the attending surgeon. Full availability of adjacent sizes and salvage sets in the OR is recommended.',
                dateLocale: 'en-US',
                presets: {
                    deformidad: { label: 'Deformity / Posterior Fusion', procName: 'Posterior Spinal Fusion / Deformity Correction' },
                    degenerativo: { label: 'Degenerative Lumbar (TLIF / PLIF)', procName: 'Lumbar Decompression & Posterior Interbody Fusion (TLIF / PLIF)' },
                    alif: { label: 'Anterior Approach (ALIF)', procName: 'Anterior Lumbar Interbody Fusion (ALIF)' },
                    acdf: { label: 'Anterior Cervical (ACDF)', procName: 'Anterior Cervical Discectomy and Fusion (ACDF)' },
                    trauma: { label: 'Spine Trauma / Fracture', procName: 'Post-Traumatic Spinal Stabilization & Fixation' }
                },
                catalog: {
                    screws: {
                        title: '1. Pedicle Screw & Fixation System',
                        items: {
                            scr_poly: 'Polyaxial Screws',
                            scr_mono: 'Monoaxial Screws',
                            scr_uni: 'Uniplanar Screws',
                            scr_ext: 'Extended-Tab Reduction Screws',
                            scr_fen: 'Fenestrated / Cement-Augmented Screws (+ Cement Kit)',
                            scr_mis: 'Percutaneous / Minimally Invasive System (MIS)',
                            scr_iliac: 'Iliac / S2AI Screws (Spinopelvic Fixation)',
                            scr_hooks: 'Pedicle / Laminar / Transverse Process Hooks'
                        }
                    },
                    rods: {
                        title: '2. Rods & Connectors',
                        items: {
                            rod_ti: 'Titanium (Ti) Rods',
                            rod_cocr: 'Cobalt-Chromium (CoCr) Rods',
                            rod_45: '4.5 mm / 4.75 mm Diameter',
                            rod_55: '5.5 mm Diameter',
                            rod_60: '6.0 mm Diameter',
                            acc_cross: 'Transverse Connectors (Cross-links)',
                            acc_domino: 'Dominos / Axial Connectors / Satellite Rods'
                        }
                    },
                    osteotomy: {
                        title: '3. Spine Instrumentation & Osteotomies (Schwab 1–6)',
                        items: {
                            ost_fullset: 'Full Spine Instrumentation Tray (Reduction & Derotation)',
                            ost_box: 'Osteotomy Tray (Osteotomes, Kerrison, Rongeurs, Curettes)',
                            ost_drill: 'High-Speed Burr / Drill (Cutting & Diamond Burrs)',
                            ost_scalpel: 'BoneScalpel (Ultrasonic Bone Cutter)',
                            ost_g1: 'Schwab Grade 1 Osteotomy Prep (SPO)',
                            ost_g2: 'Schwab Grade 2 Osteotomy Prep (Ponte)',
                            ost_g3: 'Schwab Grade 3 Osteotomy Prep (PSO)',
                            ost_g4: 'Schwab Grade 4 Osteotomy Prep (Extended PSO)',
                            ost_g56: 'Schwab Grade 5 / 6 Osteotomy Prep (VCR)'
                        }
                    },
                    interbody: {
                        title: '4. Interbody Cages, Plates & Biologics',
                        items: {
                            cage_tlif: 'TLIF Interbody Cage (Straight / Banana)',
                            cage_plif: 'PLIF Interbody Cage',
                            cage_alif: 'ALIF Interbody Cage (Stand-Alone / Hyperlordotic)',
                            cage_xlif: 'Lateral Cage (XLIF / OLIF)',
                            cage_acdf: 'Cervical ACDF Cage',
                            cage_peek: 'PEEK Material',
                            cage_ti3d: '3D-Printed Porous Titanium Material',
                            cage_antplate: 'Anterior Lumbar Plate / Integrated Screws',
                            cage_cervplate: 'Anterior Cervical Plate + Screws',
                            bio_graft: 'Bone Graft Substitute / Demineralized Bone Matrix (DBM)',
                            bio_mill: 'Bone Mill / Autograft Collector'
                        }
                    },
                    equipment: {
                        title: '5. Operating Room Equipment & Support',
                        items: {
                            eq_ionm: 'Intraoperative Neuromonitoring (IONM)',
                            eq_carm: 'C-Arm / Fluoroscopy',
                            eq_jackson: 'Radiolucent Jackson Table',
                            eq_wilson: 'Wilson Frame / Thoracolumbar Support',
                            eq_retractor: 'Tubular / Anterior or Cervical Retractor System',
                            eq_cellsaver: 'Cell Saver (Autologous Blood Recovery)',
                            eq_halo: 'Cranial Traction / Mayfield or Gardner-Wells Tongs'
                        }
                    }
                }
            }
        };

        const PRESET_CHECKS = {
            deformidad: ['scr_poly', 'scr_uni', 'scr_ext', 'rod_cocr', 'rod_55', 'acc_cross', 'ost_fullset', 'ost_box', 'ost_drill', 'ost_scalpel', 'bio_graft', 'eq_ionm', 'eq_carm', 'eq_jackson', 'eq_cellsaver'],
            degenerativo: ['scr_poly', 'rod_ti', 'rod_55', 'ost_fullset', 'ost_drill', 'cage_tlif', 'cage_ti3d', 'bio_graft', 'eq_carm', 'eq_wilson'],
            alif: ['cage_alif', 'cage_ti3d', 'cage_antplate', 'bio_graft', 'eq_carm', 'eq_jackson', 'eq_retractor'],
            acdf: ['cage_acdf', 'cage_peek', 'cage_cervplate', 'ost_drill', 'bio_graft', 'eq_carm', 'eq_retractor'],
            trauma: ['scr_poly', 'scr_mono', 'scr_ext', 'rod_ti', 'rod_55', 'ost_fullset', 'eq_carm', 'eq_jackson']
        };

        const CAT_ORDER = ['screws', 'rods', 'osteotomy', 'interbody', 'equipment'];
        const ITEM_ORDER = {
            screws: ['scr_poly', 'scr_mono', 'scr_uni', 'scr_ext', 'scr_fen', 'scr_mis', 'scr_iliac', 'scr_hooks'],
            rods: ['rod_ti', 'rod_cocr', 'rod_45', 'rod_55', 'rod_60', 'acc_cross', 'acc_domino'],
            osteotomy: ['ost_fullset', 'ost_box', 'ost_drill', 'ost_scalpel', 'ost_g1', 'ost_g2', 'ost_g3', 'ost_g4', 'ost_g56'],
            interbody: ['cage_tlif', 'cage_plif', 'cage_alif', 'cage_xlif', 'cage_acdf', 'cage_peek', 'cage_ti3d', 'cage_antplate', 'cage_cervplate', 'bio_graft', 'bio_mill'],
            equipment: ['eq_ionm', 'eq_carm', 'eq_jackson', 'eq_wilson', 'eq_retractor', 'eq_cellsaver', 'eq_halo']
        };

        let activePresetKey = null;

        function hookSetLanguage() {
            try {
                if (typeof window.setLanguage === 'function' && !window.setLanguage.__spHooked) {
                    const orig = window.setLanguage;
                    const wrapped = function(lang) {
                        const res = orig.apply(this, arguments);
                        const norm = String(lang || '').toLowerCase().trim().startsWith('en') ? 'en' : 'es';
                        window.__spActiveLang = norm;
                        window.__spLastLangHookTs = Date.now();
                        document.dispatchEvent(new CustomEvent('spineplan-lang-changed', { detail: { lang: norm } }));
                        return res;
                    };
                    wrapped.__spHooked = true;
                    window.setLanguage = wrapped;
                }
            } catch (e) {}
        }

        function detectDomLanguage() {
            try {
                const selects = Array.from(document.querySelectorAll('select'));
                for (let i = 0; i < selects.length; i++) {
                    const opts = Array.from(selects[i].options || []).map(o => (o.value || '').toLowerCase().trim());
                    const hasEs = opts.some(v => v === 'es' || v.startsWith('es-') || v === 'esp');
                    const hasEn = opts.some(v => v === 'en' || v.startsWith('en-') || v === 'eng');
                    if (hasEs && hasEn) {
                        const val = (selects[i].value || '').toLowerCase().trim();
                        if (val.startsWith('en')) return 'en';
                        if (val.startsWith('es')) return 'es';
                    }
                }

                const buttons = Array.from(document.querySelectorAll('button'));
                for (let i = 0; i < buttons.length; i++) {
                    const id = buttons[i].id || '';
                    if (id.startsWith('sp-') || id.startsWith('cc-') || id.startsWith('btn-top-') || id.startsWith('legal-')) continue;
                    const txt = (buttons[i].textContent || '').toLowerCase().trim();
                    if (!txt) continue;
                    if (txt.includes('compare') || txt.includes('surgical report') || txt.includes('download editable') || txt.includes('open saved')) return 'en';
                    if (txt.includes('comparar') || txt.includes('reporte quirúrgico') || txt.includes('descargar estudio editable') || txt.includes('abrir estudio guardado')) return 'es';
                }

                const passInput = document.querySelector('input[type="password"]');
                if (passInput && passInput.placeholder) {
                    const ph = passInput.placeholder.toLowerCase();
                    if (ph.includes('password')) return 'en';
                    if (ph.includes('contraseña')) return 'es';
                }
            } catch (e) {}
            return null;
        }

        function getLangKey() {
            hookSetLanguage();
            if (window.__spActiveLang && (Date.now() - (window.__spLastLangHookTs || 0) < 2000)) {
                return window.__spActiveLang;
            }
            const domLang = detectDomLanguage();
            if (domLang) {
                window.__spActiveLang = domLang;
                return domLang;
            }
            if (window.__spActiveLang) return window.__spActiveLang;
            try {
                const vars = [
                    typeof currentLang !== 'undefined' ? currentLang : null,
                    typeof currentLanguage !== 'undefined' ? currentLanguage : null,
                    typeof appLang !== 'undefined' ? appLang : null,
                    typeof selectedLang !== 'undefined' ? selectedLang : null
                ];
                for (let i = 0; i < vars.length; i++) {
                    if (typeof vars[i] === 'string') {
                        const v = vars[i].toLowerCase().trim();
                        if (v.startsWith('en')) return 'en';
                        if (v.startsWith('es')) return 'es';
                    }
                }
            } catch (e) {}
            return 'en';
        }

        function t() {
            return I18N[getLangKey()];
        }

        function escapeHtml(str) {
            return String(str || '')
                .replace(/&/g, '&')
                .replace(/</g, '<')
                .replace(/>/g, '>')
                .replace(/"/g, '"')
                .replace(/'/g, ''');
        }

        function detectPlanSummary() {
            const L = t();
            const isEn = getLangKey() === 'en';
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
                const nameEl = document.getElementById('patient-name') || document.getElementById('patientName') || document.getElementById('pt-name');
                const idEl = document.getElementById('patient-id') || document.getElementById('patientId') || document.getElementById('pt-id');
                const ageEl = document.getElementById('patient-age') || document.getElementById('patientAge') || document.getElementById('pt-age');
                const docEl = document.getElementById('surgeon-name') || document.getElementById('doctor-name') || document.getElementById('pdf-surgeon');

                if (nameEl && nameEl.value) summary.patientName = nameEl.value.trim();
                if (idEl && idEl.value) summary.patientId = idEl.value.trim();
                if (ageEl && ageEl.value) summary.patientAge = ageEl.value.trim();
                if (docEl && docEl.value) summary.surgeonName = docEl.value.trim();

                if (typeof patientInfo !== 'undefined' && patientInfo) {
                    if (!summary.patientName && patientInfo.name) summary.patientName = patientInfo.name;
                    if (!summary.patientId && patientInfo.id) summary.patientId = patientInfo.id;
                    if (!summary.patientAge && patientInfo.age) summary.patientAge = patientInfo.age;
                }

                let ostList = [];
                if (typeof stages !== 'undefined' && typeof currentStage !== 'undefined' && stages[currentStage]) {
                    const st = stages[currentStage];
                    if (Array.isArray(st.osteotomies)) ostList = st.osteotomies;
                    if (Array.isArray(st.rods)) {
                        summary.rodCount = st.rods.length;
                        st.rods.forEach(function(r) {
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
                    rods.forEach(function(r) {
                        if (Array.isArray(r.screws)) summary.screwCount += r.screws.length;
                        else if (Array.isArray(r.points)) summary.screwCount += r.points.length;
                    });
                }

                ostList.forEach(function(o, idx) {
                    const deg = o.angle || o.degrees || o.correctionAngle || '';
                    const grade = o.grade || o.schwabGrade || '';
                    const ostWord = isEn ? 'Osteotomy' : 'Osteotomía';
                    const grdWord = isEn ? 'Schwab Grade ' : 'Schwab Grado ';
                    const desc = ostWord + ' #' + (idx + 1) + (grade ? ' (' + grdWord + grade + ')' : '') + (deg ? ' ~' + Math.round(Math.abs(deg)) + '°' : '');
                    summary.osteotomies.push({ desc: desc, grade: String(grade || '') });
                });

                if (summary.osteotomies.length > 0) {
                    summary.detectedNotes.push(L.detectOst(summary.osteotomies.map(function(o) { return o.desc; }).join(', ')));
                }
                if (summary.rodCount > 0 || summary.screwCount > 0) {
                    summary.detectedNotes.push(L.detectInst(summary.rodCount, summary.screwCount));
                }
            } catch (e) {}

            return summary;
        }

        function getVal(id) {
            const el = document.getElementById(id);
            return el && el.value ? el.value.trim() : '';
        }

        function snapshotFormState() {
            const modal = document.getElementById('sp-commercial-modal');
            if (!modal) return null;
            const checkedIds = [];
            modal.querySelectorAll('input[type="checkbox"]').forEach(function(c) {
                if (c.checked) checkedIds.push(c.id);
            });
            return {
                vendor: getVal('cc-vendor'),
                hospital: getVal('cc-hospital'),
                surgeon: getVal('cc-surgeon'),
                patient: getVal('cc-patient'),
                procedure: getVal('cc-procedure'),
                levels: getVal('cc-levels'),
                qty: getVal('cc-qty'),
                notes: getVal('cc-notes'),
                checkedIds: checkedIds
            };
        }

        function restoreFormState(snap, langKey) {
            if (!snap) return;
            let procVal = snap.procedure;
            if (activePresetKey) {
                const esDefault = I18N.es.presets[activePresetKey].procName;
                const enDefault = I18N.en.presets[activePresetKey].procName;
                if (procVal === esDefault || procVal === enDefault) {
                    procVal = I18N[langKey].presets[activePresetKey].procName;
                }
            }
            const map = {
                'cc-vendor': snap.vendor,
                'cc-hospital': snap.hospital,
                'cc-surgeon': snap.surgeon,
                'cc-patient': snap.patient,
                'cc-procedure': procVal,
                'cc-levels': snap.levels,
                'cc-qty': snap.qty,
                'cc-notes': snap.notes
            };
            Object.keys(map).forEach(function(id) {
                const el = document.getElementById(id);
                if (el && map[id]) el.value = map[id];
            });
            snap.checkedIds.forEach(function(cid) {
                const c = document.getElementById(cid);
                if (c) c.checked = true;
            });
        }

        function buildCommercialModal(forceRebuild) {
            const existing = document.getElementById('sp-commercial-modal');
            const langKey = getLangKey();
            if (existing && !forceRebuild && existing.dataset.lang === langKey) return;

            const wasOpen = existing && !existing.classList.contains('hidden');
            const snap = existing ? snapshotFormState() : null;
            if (existing) existing.remove();

            const L = I18N[langKey];
            const modal = document.createElement('div');
            modal.id = 'sp-commercial-modal';
            modal.dataset.lang = langKey;
            modal.style.zIndex = '2147483645';
            modal.className = (wasOpen ? '' : 'hidden ') + 'fixed inset-0 bg-black/85 flex items-center justify-center p-2.5 sm:p-4 backdrop-blur-sm';

            const presetButtonsHtml = Object.keys(PRESET_CHECKS).map(function(k) {
                const active = activePresetKey === k;
                const cls = active
                    ? 'bg-sky-700 text-white border border-sky-400 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors text-left'
                    : 'bg-gray-800 hover:bg-sky-700 text-gray-200 hover:text-white border border-gray-700 hover:border-sky-400 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors text-left';
                return '<button type="button" data-cc-preset="' + k + '" class="' + cls + '">⚡ ' + escapeHtml(L.presets[k].label) + '</button>';
            }).join('');

            const catalogHtml = CAT_ORDER.map(function(catId) {
                const catData = L.catalog[catId];
                const itemsHtml = ITEM_ORDER[catId].map(function(itemId) {
                    const label = catData.items[itemId];
                    return '<label class="flex items-start space-x-2 bg-gray-900/70 border border-gray-800 hover:border-sky-500/50 rounded px-2 py-1.5 cursor-pointer select-none">' +
                        '<input type="checkbox" id="cc_chk_' + itemId + '" data-cc-cat="' + catId + '" class="mt-0.5 w-3.5 h-3.5 accent-emerald-500 rounded shrink-0">' +
                        '<span class="text-[11px] text-gray-200 leading-snug">' + escapeHtml(label) + '</span>' +
                        '</label>';
                }).join('');

                return '<div class="bg-gray-800/60 border border-gray-700/80 rounded-lg p-3 space-y-2">' +
                    '<div class="text-xs font-bold text-sky-400">' + escapeHtml(catData.title) + '</div>' +
                    '<div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">' + itemsHtml + '</div>' +
                    '</div>';
            }).join('');

            modal.innerHTML =
                '<div class="bg-gray-900 border-2 border-amber-500/80 rounded-xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden text-xs text-gray-200" onclick="event.stopPropagation()">' +
                    '<div class="flex justify-between items-center bg-gray-950 px-4 py-3 border-b border-gray-800 shrink-0">' +
                        '<div class="flex items-center space-x-2">' +
                            '<span class="text-base">📦</span>' +
                            '<div>' +
                                '<h3 class="text-amber-400 font-bold text-sm leading-tight">' + escapeHtml(L.modalTitle) + '</h3>' +
                                '<p class="text-[10px] text-gray-400">' + escapeHtml(L.modalSub) + '</p>' +
                            '</div>' +
                        '</div>' +
                        '<button type="button" id="cc-btn-close-x" class="text-gray-400 hover:text-white bg-gray-800 hover:bg-gray-700 rounded px-2.5 py-1 text-xs font-bold">×</button>' +
                    '</div>' +
                    '<div id="cc-modal-scroll" class="p-3.5 sm:p-4 overflow-y-auto space-y-3.5 flex-1">' +
                        '<div id="cc-auto-detect-banner" class="hidden bg-emerald-950/50 border border-emerald-500/50 rounded-lg p-2.5 text-[11px] text-emerald-200 space-y-1"></div>' +
                        '<div class="space-y-1.5">' +
                            '<div class="flex justify-between items-center">' +
                                '<span class="text-[10px] font-extrabold uppercase tracking-wider text-amber-400">' + escapeHtml(L.presetsTitle) + '</span>' +
                                '<button type="button" id="cc-btn-clear-checks" class="text-[10px] text-gray-400 hover:text-white underline">' + escapeHtml(L.clearChecks) + '</button>' +
                            '</div>' +
                            '<div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">' + presetButtonsHtml + '</div>' +
                        '</div>' +
                        '<div class="bg-gray-800/60 border border-gray-700/80 rounded-lg p-3 space-y-2.5">' +
                            '<div class="text-xs font-bold text-amber-400">' + escapeHtml(L.dataTitle) + '</div>' +
                            '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">' +
                                '<div><label class="block text-[10px] text-gray-400 mb-0.5">' + escapeHtml(L.lblVendor) + '</label><input type="text" id="cc-vendor" placeholder="' + escapeHtml(L.phVendor) + '" class="w-full bg-gray-950 border border-gray-700 rounded px-2.5 py-1.5 text-xs text-white outline-none"></div>' +
                                '<div><label class="block text-[10px] text-gray-400 mb-0.5">' + escapeHtml(L.lblHospital) + '</label><input type="text" id="cc-hospital" placeholder="' + escapeHtml(L.phHospital) + '" class="w-full bg-gray-950 border border-gray-700 rounded px-2.5 py-1.5 text-xs text-white outline-none"></div>' +
                                '<div><label class="block text-[10px] text-gray-400 mb-0.5">' + escapeHtml(L.lblSurgeon) + '</label><input type="text" id="cc-surgeon" placeholder="' + escapeHtml(L.phSurgeon) + '" class="w-full bg-gray-950 border border-gray-700 rounded px-2.5 py-1.5 text-xs text-white outline-none"></div>' +
                                '<div><label class="block text-[10px] text-gray-400 mb-0.5">' + escapeHtml(L.lblPatient) + '</label><input type="text" id="cc-patient" placeholder="' + escapeHtml(L.phPatient) + '" class="w-full bg-gray-950 border border-gray-700 rounded px-2.5 py-1.5 text-xs text-white outline-none"></div>' +
                                '<div class="sm:col-span-2"><label class="block text-[10px] text-gray-400 mb-0.5">' + escapeHtml(L.lblProcedure) + '</label><input type="text" id="cc-procedure" placeholder="' + escapeHtml(L.phProcedure) + '" class="w-full bg-gray-950 border border-gray-700 rounded px-2.5 py-1.5 text-xs text-white outline-none"></div>' +
                                '<div><label class="block text-[10px] text-gray-400 mb-0.5">' + escapeHtml(L.lblLevels) + '</label><input type="text" id="cc-levels" placeholder="' + escapeHtml(L.phLevels) + '" class="w-full bg-gray-950 border border-gray-700 rounded px-2.5 py-1.5 text-xs text-white outline-none"></div>' +
                                '<div><label class="block text-[10px] text-gray-400 mb-0.5">' + escapeHtml(L.lblQty) + '</label><input type="text" id="cc-qty" placeholder="' + escapeHtml(L.phQty) + '" class="w-full bg-gray-950 border border-gray-700 rounded px-2.5 py-1.5 text-xs text-white outline-none"></div>' +
                            '</div>' +
                        '</div>' +
                        catalogHtml +
                        '<div class="bg-gray-800/60 border border-gray-700/80 rounded-lg p-3 space-y-1.5">' +
                            '<label class="block text-xs font-bold text-amber-400">' + escapeHtml(L.lblNotes) + '</label>' +
                            '<textarea id="cc-notes" rows="3" placeholder="' + escapeHtml(L.phNotes) + '" class="w-full bg-gray-950 border border-gray-700 rounded p-2 text-xs text-white outline-none resize-y"></textarea>' +
                        '</div>' +
                    '</div>' +
                    '<div class="bg-gray-950 px-4 py-3 border-t border-gray-800 flex flex-col sm:flex-row justify-between items-center gap-2 shrink-0">' +
                        '<span id="cc-status-msg" class="text-[10px] text-gray-400">' + escapeHtml(L.statusReady) + '</span>' +
                        '<div class="flex flex-wrap justify-end gap-2 w-full sm:w-auto">' +
                            '<button type="button" id="cc-btn-whatsapp" class="flex-1 sm:flex-none bg-emerald-700 hover:bg-emerald-600 text-white font-bold px-3.5 py-2 rounded-lg text-xs transition-colors">' + escapeHtml(L.btnWhatsapp) + '</button>' +
                            '<button type="button" id="cc-btn-pdf" class="flex-1 sm:flex-none bg-amber-500 hover:bg-amber-400 text-gray-950 font-extrabold px-4 py-2 rounded-lg text-xs transition-colors">' + escapeHtml(L.btnPdf) + '</button>' +
                        '</div>' +
                    '</div>' +
                '</div>';

            modal.addEventListener('click', function() { modal.classList.add('hidden'); });
            document.body.appendChild(modal);

            document.getElementById('cc-btn-close-x').onclick = function() { modal.classList.add('hidden'); };
            document.getElementById('cc-btn-clear-checks').onclick = function() {
                activePresetKey = null;
                modal.querySelectorAll('input[type="checkbox"]').forEach(function(c) { c.checked = false; });
            };

            modal.querySelectorAll('[data-cc-preset]').forEach(function(btn) {
                btn.onclick = function() { applyPreset(btn.getAttribute('data-cc-preset')); };
            });

            document.getElementById('cc-btn-whatsapp').onclick = copyOrderForWhatsApp;
            document.getElementById('cc-btn-pdf').onclick = generateCommercialPdfOrder;

            restoreFormState(snap, langKey);
        }

        function setStatus(msg) {
            const el = document.getElementById('cc-status-msg');
            if (el) el.innerText = msg;
        }

        function applyPreset(presetKey) {
            const L = t();
            const checks = PRESET_CHECKS[presetKey];
            const presetMeta = L.presets[presetKey];
            const modal = document.getElementById('sp-commercial-modal');
            if (!checks || !presetMeta || !modal) return;

            activePresetKey = presetKey;
            modal.querySelectorAll('input[type="checkbox"]').forEach(function(c) { c.checked = false; });
            checks.forEach(function(id) {
                const chk = document.getElementById('cc_chk_' + id);
                if (chk) chk.checked = true;
            });

            const procInput = document.getElementById('cc-procedure');
            if (procInput) procInput.value = presetMeta.procName;

            modal.querySelectorAll('[data-cc-preset]').forEach(function(b) {
                const active = b.getAttribute('data-cc-preset') === presetKey;
                b.className = active
                    ? 'bg-sky-700 text-white border border-sky-400 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors text-left'
                    : 'bg-gray-800 hover:bg-sky-700 text-gray-200 hover:text-white border border-gray-700 hover:border-sky-400 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors text-left';
            });

            setStatus(L.presetApplied(presetMeta.label));
        }

        function collectOrderData() {
            const L = t();
            const selectedByCat = {};
            CAT_ORDER.forEach(function(catId) {
                const catData = L.catalog[catId];
                const checked = [];
                ITEM_ORDER[catId].forEach(function(itemId) {
                    const chk = document.getElementById('cc_chk_' + itemId);
                    if (chk && chk.checked) checked.push(catData.items[itemId]);
                });
                if (checked.length > 0) selectedByCat[catData.title] = checked;
            });

            return {
                dateStr: new Date().toLocaleDateString(L.dateLocale, { day: '2-digit', month: 'short', year: 'numeric' }),
                vendor: getVal('cc-vendor'),
                hospital: getVal('cc-hospital'),
                surgeon: getVal('cc-surgeon'),
                patient: getVal('cc-patient'),
                procedure: getVal('cc-procedure'),
                levels: getVal('cc-levels'),
                qty: getVal('cc-qty'),
                notes: getVal('cc-notes'),
                selectedByCat: selectedByCat
            };
        }

        function fallbackCopyText(text) {
            const L = t();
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
                setStatus(L.copiedOk);
            } catch (e) {
                setStatus(L.copyFail);
            }
        }

        function copyOrderForWhatsApp() {
            const L = t();
            const d = collectOrderData();
            const lines = [];
            lines.push(L.waHeader);
            lines.push(L.waDate + ' ' + d.dateStr);
            if (d.vendor) lines.push(L.waVendor + ' ' + d.vendor);
            if (d.hospital) lines.push(L.waHospital + ' ' + d.hospital);
            if (d.surgeon) lines.push(L.waSurgeon + ' ' + d.surgeon);
            if (d.patient) lines.push(L.waPatient + ' ' + d.patient);
            if (d.procedure) lines.push(L.waProc + ' ' + d.procedure);
            if (d.levels) lines.push(L.waLevels + ' ' + d.levels);
            if (d.qty) lines.push(L.waQty + ' ' + d.qty);
            lines.push('');

            const catKeys = Object.keys(d.selectedByCat);
            if (catKeys.length === 0) {
                lines.push(L.waEmpty);
            } else {
                catKeys.forEach(function(catTitle) {
                    lines.push('*' + catTitle + '*');
                    d.selectedByCat[catTitle].forEach(function(item) { lines.push('• ' + item); });
                    lines.push('');
                });
            }

            if (d.notes) {
                lines.push(L.waNotes);
                lines.push(d.notes);
            }

            const text = lines.join('\n').trim();
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(text).then(function() { setStatus(L.copiedOk); }).catch(function() { fallbackCopyText(text); });
            } else {
                fallbackCopyText(text);
            }
        }

        function generateCommercialPdfOrder() {
            const L = t();
            const langKey = getLangKey();
            const d = collectOrderData();
            const catKeys = Object.keys(d.selectedByCat);

            const categoriesHtml = catKeys.length === 0
                ? '<p style="color:#64748b; font-size:12px;">' + escapeHtml(L.pdfEmpty) + '</p>'
                : catKeys.map(function(catTitle) {
                    const listItems = d.selectedByCat[catTitle].map(function(it) {
                        return '<li><span class="chk-box">☑</span> ' + escapeHtml(it) + '</li>';
                    }).join('');
                    return '<div class="sec-box sp-keep-together"><div class="sec-title">' + escapeHtml(catTitle) + '</div><ul class="item-list">' + listItems + '</ul></div>';
                }).join('');

            const vendorRow = d.vendor ? '<div><strong>' + escapeHtml(L.pdfTo) + '</strong> ' + escapeHtml(d.vendor) + '</div>' : '';
            const qtyRow = d.qty ? '<tr><td class="meta-label">' + escapeHtml(L.pdfQty) + '</td><td colspan="3">' + escapeHtml(d.qty) + '</td></tr>' : '';
            const notesBlock = d.notes ? '<div class="notes-box"><div class="sec-title">' + escapeHtml(L.pdfNotesTitle) + '</div><div>' + escapeHtml(d.notes) + '</div></div>' : '';

            const html = '<!DOCTYPE html><html lang="' + langKey + '"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">' +
                '<title>' + escapeHtml(L.pdfTitle) + '</title>' +
                '<style>' +
                '*{box-sizing:border-box}body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;color:#0f172a;background:#fff;margin:0;padding:18px;line-height:1.4}' +
                '.page-wrap{max-width:800px;margin:0 auto}' +
                '.header-bar{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2.5px solid #0284c7;padding-bottom:10px;margin-bottom:14px;gap:12px}' +
                '.brand-title{font-size:20px;font-weight:800;color:#0284c7;margin:0}' +
                '.brand-sub{font-size:11px;font-weight:700;color:#334155;text-transform:uppercase;letter-spacing:.4px;margin-top:2px}' +
                '.doc-meta{text-align:right;font-size:11px;color:#475569}' +
                '.meta-table{width:100%;border-collapse:collapse;margin-bottom:14px;font-size:11.5px}' +
                '.meta-table td{border:1px solid #cbd5e1;padding:6px 8px;vertical-align:top}' +
                '.meta-label{font-weight:700;color:#334155;background:#f1f5f9;width:22%}' +
                '.sec-box{border:1px solid #cbd5e1;border-radius:6px;padding:9px 12px;margin-bottom:10px;break-inside:avoid;page-break-inside:avoid}' +
                '.sec-title{font-size:12px;font-weight:800;color:#0369a1;text-transform:uppercase;border-bottom:1px solid #e2e8f0;padding-bottom:4px;margin-bottom:6px}' +
                '.item-list{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 14px;font-size:11.5px}' +
                '.item-list li{display:flex;align-items:flex-start;gap:5px}' +
                '.chk-box{color:#059669;font-weight:700}' +
                '.notes-box{border:1px solid #cbd5e1;border-radius:6px;padding:9px 12px;margin-top:10px;font-size:11.5px;white-space:pre-wrap;word-wrap:break-word}' +
                '.sig-row{display:flex;justify-content:space-between;gap:24px;margin-top:28px;break-inside:avoid;page-break-inside:avoid}' +
                '.sig-col{flex:1;border-top:1px solid #475569;padding-top:6px;text-align:center;font-size:11px;color:#334155}' +
                '.legal-foot{margin-top:16px;padding-top:8px;border-top:1px solid #e2e8f0;font-size:9px;color:#64748b;text-align:justify}' +
                '.print-top-btn{display:block;margin:0 auto 14px auto;background:#059669;color:#fff;border:none;border-radius:6px;padding:9px 18px;font-size:12px;font-weight:700;cursor:pointer}' +
                '@media(max-width:600px){.item-list{grid-template-columns:1fr}.header-bar{flex-direction:column}.doc-meta{text-align:left}}' +
                '@media print{body{padding:0}.print-top-btn{display:none!important}}' +
                '</style></head><body><div class="page-wrap">' +
                '<button class="print-top-btn" onclick="window.print()">' + escapeHtml(L.pdfPrintBtn) + '</button>' +
                '<div class="header-bar"><div><h1 class="brand-title">SpinePlan Pro</h1><div class="brand-sub">' + escapeHtml(L.pdfSub) + '</div></div>' +
                '<div class="doc-meta"><div><strong>' + escapeHtml(L.pdfDate) + '</strong> ' + escapeHtml(d.dateStr) + '</div>' + vendorRow + '</div></div>' +
                '<table class="meta-table">' +
                '<tr><td class="meta-label">' + escapeHtml(L.pdfSurgeon) + '</td><td>' + escapeHtml(d.surgeon || '—') + '</td><td class="meta-label">' + escapeHtml(L.pdfCenter) + '</td><td>' + escapeHtml(d.hospital || '—') + '</td></tr>' +
                '<tr><td class="meta-label">' + escapeHtml(L.pdfPatient) + '</td><td>' + escapeHtml(d.patient || '—') + '</td><td class="meta-label">' + escapeHtml(L.pdfLevels) + '</td><td>' + escapeHtml(d.levels || '—') + '</td></tr>' +
                '<tr><td class="meta-label">' + escapeHtml(L.pdfProc) + '</td><td colspan="3">' + escapeHtml(d.procedure || '—') + '</td></tr>' +
                qtyRow +
                '</table>' +
                categoriesHtml +
                notesBlock +
                '<div class="sig-row"><div class="sig-col"><strong>' + escapeHtml(d.surgeon || L.pdfSigSurgeonFallback) + '</strong><br>' + escapeHtml(L.pdfSigSurgeonSub) + '</div>' +
                '<div class="sig-col"><strong>' + escapeHtml(L.pdfSigVendor) + '</strong><br>' + escapeHtml(L.pdfSigVendorSub) + '</div></div>' +
                '<div class="legal-foot">' + escapeHtml(L.pdfFoot) + '</div>' +
                '</div></body></html>';

            const win = window.open('', '_blank');
            if (!win) {
                alert(L.popupBlocked);
                return;
            }
            win.document.open();
            win.document.write(html);
            win.document.close();
        }

        window.openCommercialOrderModal = function() {
            try {
                buildCommercialModal(false);
                const L = t();
                const modal = document.getElementById('sp-commercial-modal');
                const summary = detectPlanSummary();

                const patInput = document.getElementById('cc-patient');
                if (patInput && !patInput.value && (summary.patientName || summary.patientAge)) {
                    patInput.value = [summary.patientName, summary.patientId ? 'ID: ' + summary.patientId : '', summary.patientAge ? summary.patientAge + ' ' + L.years : ''].filter(Boolean).join(' • ');
                }
                const docInput = document.getElementById('cc-surgeon');
                if (docInput && !docInput.value && summary.surgeonName) {
                    docInput.value = summary.surgeonName;
                }

                const banner = document.getElementById('cc-auto-detect-banner');
                if (summary.detectedNotes.length > 0 && banner) {
                    banner.classList.remove('hidden');
                    banner.innerHTML = '<div class="font-bold text-emerald-400">' + escapeHtml(L.detectHeader) + '</div>' +
                        summary.detectedNotes.map(function(n) { return '<div>• ' + escapeHtml(n) + '</div>'; }).join('');

                    if (summary.osteotomies.length > 0) {
                        ['ost_fullset', 'ost_box', 'ost_drill', 'ost_scalpel'].forEach(function(id) {
                            const c = document.getElementById('cc_chk_' + id);
                            if (c) c.checked = true;
                        });
                        summary.osteotomies.forEach(function(o) {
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
                            qtyInput.value = L.detectQty(summary.screwCount, summary.rodCount || 2);
                        }
                    }
                } else if (banner) {
                    banner.classList.add('hidden');
                }

                modal.classList.remove('hidden');
            } catch (e) {
                console.warn('Error opening Commercial Order modal:', e);
            }
        };

        function injectHeaderCommercialButton() {
            const header = document.querySelector('header');
            if (!header) return;

            let btn = document.getElementById('btn-top-commercial');
            if (!btn) {
                btn = document.createElement('button');
                btn.id = 'btn-top-commercial';
                btn.type = 'button';
                btn.innerHTML = '📦';
                btn.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;background:rgba(245,158,11,0.28);color:#fcd34d;border:1px solid rgba(245,158,11,0.8);padding:4px 8px;border-radius:6px;font-size:13px;font-weight:700;line-height:1;cursor:pointer';
                btn.addEventListener('click', function(e) {
                    e.preventDefault();
                    e.stopPropagation();
                    window.openCommercialOrderModal();
                });
            }

            btn.title = t().headerTitle;
            if (header.contains(btn)) return;

            const allHeaderBtns = Array.from(header.querySelectorAll('button'));
            const compareBtn = allHeaderBtns.find(function(b) {
                const txt = (b.innerText || '').toLowerCase();
                return txt.includes('comparar') || txt.includes('compare');
            });
            if (compareBtn && compareBtn.parentNode) {
                compareBtn.parentNode.insertBefore(btn, compareBtn.nextSibling);
                return;
            }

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

            const firstBtn = allHeaderBtns[0];
            if (firstBtn && firstBtn.parentNode) {
                firstBtn.parentNode.insertBefore(btn, firstBtn);
                return;
            }

            header.appendChild(btn);
        }

        function injectExportModalCommercialButton() {
            const existingBtn = document.getElementById('sp-export-commercial-btn');
            if (existingBtn) {
                existingBtn.innerText = t().exportBtn;
                return;
            }

            const btns = Array.from(document.querySelectorAll('button'));
            const pdfBtn = btns.find(function(b) {
                const txt = (b.innerText || '').toLowerCase();
                return txt.includes('reporte quirúrgico') || txt.includes('surgical report') || (txt.includes('pdf') && (txt.includes('report') || txt.includes('reporte') || txt.includes('informe')));
            });

            if (!pdfBtn || !pdfBtn.parentNode) return;

            const ccBtn = document.createElement('button');
            ccBtn.id = 'sp-export-commercial-btn';
            ccBtn.type = 'button';
            ccBtn.style.cssText = 'width:100%;margin-top:8px;background:#d97706;color:#ffffff;font-weight:700;padding:10px 12px;border-radius:8px;font-size:12px;border:1px solid #fbbf24;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;';
            ccBtn.innerText = t().exportBtn;
            ccBtn.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                window.openCommercialOrderModal();
            });

            pdfBtn.parentNode.insertBefore(ccBtn, pdfBtn.nextSibling);
        }

        function syncAllLabels() {
            hookSetLanguage();
            injectHeaderCommercialButton();
            injectExportModalCommercialButton();
            const existingModal = document.getElementById('sp-commercial-modal');
            if (existingModal && existingModal.dataset.lang !== getLangKey()) {
                buildCommercialModal(true);
            }
        }

        document.addEventListener('spineplan-lang-changed', syncAllLabels);
        document.addEventListener('click', function() { setTimeout(syncAllLabels, 150); });
        document.addEventListener('change', function() { setTimeout(syncAllLabels, 80); });

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', syncAllLabels);
        } else {
            syncAllLabels();
        }

        window.addEventListener('load', function() {
            syncAllLabels();
            setTimeout(syncAllLabels, 500);
            setTimeout(syncAllLabels, 1500);
        });
    } catch (err) {
        console.warn('Módulo casa_comercial V5:', err);
    }
})();
