// ============================================================================
// ACTUALIZACIÓN 4 V12 (reporte_pdf-v12.js): REPORTE QUIRÚRGICO PDF PRO
// - Separación estricta BASE (Pre-Op) vs LOGRADO (Post-Op medido / Simulado)
// - Semáforo clínico (#2) + Logo y Perfil del Cirujano (#8)
// - Perfil Sagital Teórico (Roussouly) y GAP Score automático (#9)
// - Plantillas rápidas de Plan Quirúrgico (#3) + Conteo exacto de ASC-R (1x / 2x)
// - V8–V11: Cajas (7C), S2AI/Ilíaco y Prótesis ADR (7D), Rotación Axial (8), Coronal /
//   AVT, Long. T1-T12 / T1-L5, Cefálicas / Bending (9), Cervical Avanzado (T1S, C2-C7,
//   Mismatch T1S-CL, C0-C2) y Placa Cervical Anterior ACDF (6)
// ============================================================================

(function() {
    window._spPatientCache = { name: '', id: '', age: '' };

    if (typeof I18N !== 'undefined') {
        Object.assign(I18N.en, {
            pdf_btn_hdr: "📄 Surgical Report (PDF)",
            pdf_modal_title: "📄 Generate Surgical Planning Report (PDF)",
            pdf_pat_sec: "Patient Data (Synced with 👤):",
            pdf_doc_lbl: "Surgeon Name & Specialty:",
            pdf_cli_lbl: "Medical Center / Institution:",
            pdf_logo_lbl: "Surgeon / Clinic Logo (Saved automatically):",
            pdf_logo_btn: "🖼️ Upload Logo",
            pdf_logo_rm: "Remove",
            pdf_not_lbl: "Surgical Plan & Clinical Notes (ARS / Chart):",
            pdf_tpl_lbl: "Quick Clinical Templates:",
            pdf_gen_btn: "🖨️ Generate Printable / Save as PDF Report"
        });
        Object.assign(I18N.es, {
            pdf_btn_hdr: "📄 Reporte Quirúrgico (PDF)",
            pdf_modal_title: "📄 Generar Reporte de Planificación Quirúrgica (PDF)",
            pdf_pat_sec: "Datos del Paciente (Sincronizados con 👤):",
            pdf_doc_lbl: "Nombre del Cirujano / Especialidad:",
            pdf_cli_lbl: "Centro Médico / Institución:",
            pdf_logo_lbl: "Logo del Cirujano / Clínica (Se guarda automático):",
            pdf_logo_btn: "🖼️ Subir Logo",
            pdf_logo_rm: "Quitar",
            pdf_not_lbl: "Plan Quirúrgico y Notas Clínicas (Historia / ARS):",
            pdf_tpl_lbl: "Plantillas Rápidas de Plan Quirúrgico:",
            pdf_gen_btn: "🖨️ Generar Vista de Impresión / Guardar PDF"
        });
    }

    const PLAN_TEMPLATES = [
        {
            id: 'deformidad',
            lblEs: 'Deformidad / EIA',
            lblEn: 'Deformity / AIS',
            es: 'Plan quirúrgico: Artrodesis vertebral posterior instrumentada con tornillos transpediculares y barras moldeadas según perfil sagital teórico (restauración de lordosis lumbar, balance T4-L1 y alineación coronal). Osteotomías de liberación posterior según rigidez de la curva bajo neuromonitoreo intraoperatorio (IONM).',
            en: 'Surgical plan: Posterior instrumented spinal fusion with pedicle screws and contoured rods targeting the theoretical sagittal profile (lumbar lordosis restoration, T4-L1 alignment, and coronal correction). Posterior release osteotomies as needed under intraoperative neuromonitoring (IONM).'
        },
        {
            id: 'vbt',
            lblEs: 'ASC-R (Corrección Anterior)',
            lblEn: 'ASC-R (Anterior Release)',
            es: 'Plan quirúrgico: Corrección anterior de escoliosis con liberación (ASC-R / Anterior Scoliosis Correction with Release) mediante abordaje anterior en la convexidad de la curva. Liberación discal selectiva, colocación de tornillos bicorticales con grapas corticales (montaje simple/doble cuerda) y tensionado progresivo para corrección tridimensional preservando movilidad segmentaria.',
            en: 'Surgical plan: Anterior Scoliosis Correction with Release (ASC-R) via anterior approach on the curve convexity. Selective disc release, bicortical vertebral body screws with cortical staples (single/dual cord construct), and progressive tensioning for three-dimensional correction while preserving motion.'
        },
        {
            id: 'degenerativo',
            lblEs: 'Degenerativo Lumbar',
            lblEn: 'Degenerative Lumbar',
            es: 'Plan quirúrgico: Descompresión neural segmentaria, artrodesis intersomática (TLIF / ALIF / XLIF) con cajas lordóticas para restauración de altura discal y lordosis L4-S1, complementada con fijación posterior con tornillos transpediculares y barras.',
            en: 'Surgical plan: Segmental neural decompression and interbody fusion (TLIF / ALIF / XLIF) with lordotic cages to restore disc height and L4-S1 lordosis, supplemented with posterior pedicle screw and rod fixation.'
        },
        {
            id: 'sagital',
            lblEs: 'Desbalance Sagital',
            lblEn: 'Sagittal Imbalance',
            es: 'Plan quirúrgico: Reconstrucción y realineación espinopélvica para corrección de desbalance sagital positivo severo (mismatch PI-LL y T4-L1). Osteotomía correctiva (Schwab) + fijación espinopélvica estable según perfil teórico de Roussouly y optimización del GAP Score.',
            en: 'Surgical plan: Spinopelvic realignment and reconstruction for severe positive sagittal imbalance (PI-LL and T4-L1 mismatch). Corrective Schwab osteotomy with stable spinopelvic fixation guided by theoretical Roussouly profile and GAP Score optimization.'
        },
        {
            id: 'trauma',
            lblEs: 'Trauma / Fractura',
            lblEn: 'Trauma / Fracture',
            es: 'Plan quirúrgico: Reducción indirecta y estabilización espinal posterior con tornillos transpediculares (incluyendo fijación segmentaria/intermedia según estabilidad) para restauración de altura vertebral, corrección de cifosis postraumática y protección neurológica.',
            en: 'Surgical plan: Indirect reduction and posterior spinal stabilization with pedicle screws (including intermediate/segmental fixation as indicated) to restore vertebral height, correct post-traumatic kyphosis, and protect neural elements.'
        },
        {
            id: 'cervical',
            lblEs: 'Cervical (ACDF)',
            lblEn: 'Cervical (ACDF)',
            es: 'Plan quirúrgico: Discectomía cervical anterior y descompresión medular/radicular (ACDF) con colocación de caja intersomática lordótica y placa cervical anterior bloqueada para restauración de lordosis cervical (C2-C7) y estabilidad segmentaria.',
            en: 'Surgical plan: Anterior cervical discectomy and neural decompression (ACDF) with lordotic interbody cage and locked anterior cervical plate to restore cervical lordosis (C2-C7) and segmental stability.'
        }
    ];

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    // 1. LOCALIZAR EL MODAL DEL PACIENTE Y EXTRAER SUS CASILLAS CON PRECISIÓN
    function getPatientModalElement() {
        if (typeof openPatientModal === 'function') {
            const fnStr = openPatientModal.toString();
            const match = fnStr.match(/getElementById\(['"]([^'"]+)['"]\)/);
            if (match && match[1]) {
                const el = document.getElementById(match[1]);
                if (el) return el;
            }
        }
        return document.getElementById('patient-modal') ||
               document.getElementById('pat-modal') ||
               document.getElementById('modal-patient') ||
               null;
    }

    function getPatientInputsList() {
        const excludedIds = new Set([
            'imageLoader', 'sw-angle-input', 'sw-angle-slider',
            'sl-rx-bright', 'sl-rx-contrast', 'imp-cor-slider',
            'imp-slen-slider', 'imp-show-labels',
            'pdf-pat-name', 'pdf-pat-id', 'pdf-pat-age',
            'pdf-surgeon-name', 'pdf-clinic-name', 'pdf-logo-input'
        ]);

        const patModal = getPatientModalElement();
        if (patModal) {
            const modalInputs = Array.from(patModal.querySelectorAll('input, select, textarea')).filter(el =>
                !excludedIds.has(el.id) && el.type !== 'file' && el.type !== 'range' && el.type !== 'checkbox' && el.type !== 'button' && el.type !== 'submit'
            );
            if (modalInputs.length > 0) return modalInputs;
        }

        return Array.from(document.querySelectorAll('input')).filter(el =>
            !excludedIds.has(el.id) &&
            !el.id.startsWith('pdf-') &&
            !el.id.startsWith('sw-') &&
            !el.id.startsWith('sl-') &&
            !el.id.startsWith('imp-') &&
            !el.id.startsWith('cage-') &&
            !el.id.startsWith('rot-') &&
            !el.id.startsWith('cc-') &&
            !el.id.startsWith('sp-') &&
            el.type !== 'file' && el.type !== 'range' && el.type !== 'checkbox' && el.type !== 'hidden'
        );
    }

    function scanAndClassifyPatientInputs() {
        let name = '', id = '', age = '';

        const globalCandidates = [
            window.patientData,
            window.patientInfo,
            window.patient,
            (typeof stageData !== 'undefined' && stageData[currentStage]?.patient)
        ];
        for (const obj of globalCandidates) {
            if (obj && typeof obj === 'object') {
                if (!name) name = (obj.name || obj.nombre || obj.patientName || '').toString().trim();
                if (!id)   id   = (obj.id || obj.cedula || obj.dni || obj.hc || obj.patientId || '').toString().trim();
                if (!age)  age  = (obj.age || obj.edad || obj.patientAge || '').toString().trim();
            }
        }

        const inputs = getPatientInputsList();
        const unassignedValues = [];

        inputs.forEach(inp => {
            const val = (inp.value || '').trim();
            if (!val) return;

            const labelText = inp.labels && inp.labels[0] ? inp.labels[0].innerText : '';
            const prevText  = inp.previousElementSibling ? inp.previousElementSibling.innerText : '';
            const parentText = inp.parentElement ? inp.parentElement.innerText : '';
            const meta = `${inp.id || ''} ${inp.name || ''} ${inp.placeholder || ''} ${labelText} ${prevText} ${parentText}`.toLowerCase();

            if (!age && (/age|edad|año|yr|nacim/i.test(meta) || (inp.type === 'number' && Number(val) > 0 && Number(val) < 120))) {
                age = val;
            } else if (!id && (/cedul|cédul|dni|hc|hist|doc|exped|ident|ssn|rut|\bid\b|pat-id|patient-id/i.test(meta))) {
                id = val;
            } else if (!name && (/name|nombre|pacient|patient|apell/i.test(meta))) {
                name = val;
            } else {
                unassignedValues.push(val);
            }
        });

        unassignedValues.forEach(v => {
            const cleanNum = v.replace(/\D/g, '');
            if (!age && /^\d{1,3}(\s*(años|ans|yrs|y))?$/i.test(v) && Number(cleanNum) > 0 && Number(cleanNum) < 120) {
                age = v;
            } else if (!id && cleanNum.length >= 4) {
                id = v;
            } else if (!name && /[a-zA-ZáéíóúÁÉÍÓÚñÑ]{2,}/.test(v)) {
                name = v;
            } else if (!name) {
                name = v;
            } else if (!id) {
                id = v;
            } else if (!age) {
                age = v;
            }
        });

        const tryTextEl = (ids) => {
            for (const i of ids) {
                const el = document.getElementById(i);
                if (el && el.tagName !== 'INPUT') {
                    const tVal = (el.innerText || el.textContent || '').trim();
                    if (tVal && tVal !== '-' && tVal !== 'N/A' && tVal.toLowerCase() !== 'none') return tVal;
                }
            }
            return '';
        };
        if (!name) name = tryTextEl(['display-name', 'pat-display-name', 'patient-name-display', 'header-patient-name']);
        if (!id)   id   = tryTextEl(['display-id', 'pat-display-id', 'patient-id-display', 'header-patient-id']);
        if (!age)  age  = tryTextEl(['display-age', 'pat-display-age', 'patient-age-display', 'header-patient-age']);

        if (name) window._spPatientCache.name = name;
        if (id)   window._spPatientCache.id   = id;
        if (age)  window._spPatientCache.age  = age;

        return {
            name: name || window._spPatientCache.name || '',
            id:   id   || window._spPatientCache.id   || '',
            age:  age  || window._spPatientCache.age  || ''
        };
    }

    document.addEventListener('input', function(e) {
        if (e.target && e.target.tagName === 'INPUT' && !e.target.id.startsWith('pdf-') && !e.target.id.startsWith('cc-') && !e.target.id.startsWith('sp-')) {
            scanAndClassifyPatientInputs();
        }
    }, true);

    document.addEventListener('click', function(e) {
        if (e.target && (e.target.tagName === 'BUTTON' || e.target.closest('button'))) {
            scanAndClassifyPatientInputs();
        }
    }, true);

    // 2. SEMÁFORO CLÍNICO (#2) + ROUSSOULY Y GAP SCORE (#9)
    function parseNumeric(v) {
        if (v === undefined || v === null || v === '') return NaN;
        if (typeof v === 'number') return v;
        const m = String(v).replace(',', '.').match(/-?\d+(\.\d+)?/);
        return m ? parseFloat(m[0]) : NaN;
    }

    function evalClinicalBadge(param, rawVal, piVal) {
        const num = parseNumeric(rawVal);
        if (isNaN(num)) return null;

        let level = null;
        const hasPi = !isNaN(parseNumeric(piVal));
        const pi = parseNumeric(piVal);

        if (param === 'L1-S1' && hasPi) {
            const diff = Math.abs(num - (pi * 0.6 + 30));
            level = diff <= 5 ? 'ok' : (diff <= 10 ? 'warn' : 'bad');
        } else if (param === 'L4-S1') {
            level = (num >= 35 && num <= 40) ? 'ok' : ((num >= 30 && num <= 45) ? 'warn' : 'bad');
        } else if ((param === 'L1-PA' || param === 'T4-PA') && hasPi) {
            const diff = Math.abs(num - (pi * 0.5 - 19));
            level = diff <= 3 ? 'ok' : (diff <= 6 ? 'warn' : 'bad');
        } else if (param === 'MISMATCH') {
            const a = Math.abs(num);
            level = a <= 3 ? 'ok' : (a <= 6 ? 'warn' : 'bad');
        } else if (param === 'C2 Tilt') {
            level = (num >= -3 && num <= 1) ? 'ok' : ((num >= -6 && num <= 4) ? 'warn' : 'bad');
        } else if (param === 'GT' && hasPi) {
            const diff = Math.abs(num - (pi * 0.48 - 15));
            level = diff <= 4 ? 'ok' : (diff <= 8 ? 'warn' : 'bad');
        } else if (param === 'SVA') {
            level = (num >= -5 && num <= 4) ? 'ok' : (((num > 4 && num <= 8) || (num < -5 && num >= -8)) ? 'warn' : 'bad');
        }

        if (!level) return null;
        const palette = {
            ok:   { bg: '#dcfce7', color: '#166534', dot: '#16a34a' },
            warn: { bg: '#fef3c7', color: '#92400e', dot: '#d97706' },
            bad:  { bg: '#fee2e2', color: '#991b1b', dot: '#dc2626' }
        };
        return palette[level];
    }

    function formatCellWithTrafficLight(text, param, rawVal, piVal, bold) {
        const inner = bold ? `<strong>${text}</strong>` : text;
        if (!text || text === '-') return inner;
        const badge = evalClinicalBadge(param, rawVal, piVal);
        if (!badge) return inner;
        return `<span class="sp-pill" style="background:${badge.bg};color:${badge.color};"><span class="sp-dot" style="background:${badge.dot};"></span>${inner}</span>`;
    }

    function computeRoussoulyAndGap(resObj, ageStr, isEs) {
        if (!resObj) return { roussouly: null, gap: null, missing: [] };
        const pi = parseNumeric(resObj['PI']);
        const ss = parseNumeric(resObj['SS']);
        const ll = parseNumeric(resObj['L1-S1']);
        const l4s1 = parseNumeric(resObj['L4-S1']);
        const gt = parseNumeric(resObj['GT']);

        let roussouly = null;
        if (!isNaN(pi)) {
            if (pi < 45) {
                roussouly = (!isNaN(ss) && ss >= 35)
                    ? (isEs ? 'Tipo 3 (Antevertido / PI bajo)' : 'Type 3 (Anteverted / Low PI)')
                    : (isEs ? 'Tipo 1 o Tipo 2 (PI bajo < 45°)' : 'Type 1 or Type 2 (Low PI < 45°)');
            } else if (pi <= 60) {
                roussouly = isEs ? 'Tipo 3 (PI intermedio 45°–60°)' : 'Type 3 (Intermediate PI 45°–60°)';
            } else {
                roussouly = isEs ? 'Tipo 4 (PI alto > 60°)' : 'Type 4 (High PI > 60°)';
            }
        }

        const missing = [];
        if (isNaN(pi)) missing.push('PI');
        if (isNaN(ss)) missing.push('SS');
        if (isNaN(ll)) missing.push('L1-S1');
        if (isNaN(l4s1)) missing.push('L4-S1');
        if (isNaN(gt)) missing.push('GT');

        if (missing.length > 0) {
            return { roussouly, gap: null, missing };
        }

        const rpv = ss - (pi * 0.59 + 9);
        const rpvPts = rpv < -15 ? 3 : (rpv < -7 ? 2 : (rpv <= 5 ? 0 : 1));

        const rll = ll - (pi * 0.62 + 29);
        const rllPts = rll < -25 ? 3 : (rll < -14 ? 2 : (rll <= 11 ? 0 : 3));

        const ldi = ll !== 0 ? (l4s1 / ll) * 100 : 0;
        const ldiPts = ldi < 40 ? 2 : (ldi < 50 ? 1 : (ldi <= 80 ? 0 : 3));

        const rsa = gt - (pi * 0.48 - 15);
        const rsaPts = rsa > 18 ? 3 : (rsa > 10 ? 1 : (rsa >= -7 ? 0 : 1));

        const ageNum = parseInt(String(ageStr || '').replace(/\D/g, ''), 10);
        const agePts = (!isNaN(ageNum) && ageNum >= 60) ? 1 : 0;

        const score = rpvPts + rllPts + ldiPts + rsaPts + agePts;
        let label, bg, color;
        if (score <= 2) {
            label = isEs ? 'Proporcionado (Riesgo bajo)' : 'Proportioned (Low risk)';
            bg = '#dcfce7'; color = '#166534';
        } else if (score <= 6) {
            label = isEs ? 'Mod. Desproporcionado (Riesgo mod.)' : 'Mod. Disproportioned (Mod. risk)';
            bg = '#fef3c7'; color = '#92400e';
        } else {
            label = isEs ? 'Sev. Desproporcionado (Riesgo alto)' : 'Sev. Disproportioned (High risk)';
            bg = '#fee2e2'; color = '#991b1b';
        }

        return { roussouly, gap: { score, label, bg, color }, missing: [] };
    }

    // 3. RESUMEN EXACTO DE INSTRUMENTACIÓN (TORNILLOS, ASC-R, CAJAS Y PLACA ACDF)
    function summarizeInstrumentation(measList, isEs) {
        const list = Array.isArray(measList) ? measList : [];
        const allRods = list.filter(m => m && m.type === 'rod' && m.points && m.points.length >= 2);
        const cages = list.filter(m => m && m.type === 'cage');
        const plates = list.filter(m => m && m.type === 'cerv_plate');
        const pelvic = list.filter(m => m && m.type === 'pelvic_screw' && m.pHead && m.pTip);
        const adrs = list.filter(m => m && m.type === 'adr_disc');

        if (!allRods.length && !cages.length && !plates.length && !pelvic.length && !adrs.length) {
            return isEs ? 'Sin instrumentación, cajas ni prótesis trazadas' : 'No instrumentation, cages, or prostheses traced';
        }

        const postRods = allRods.filter(r => r.subType !== 'vbt_ap' && r.subType !== 'vbt_lat');
        const vbtRods  = allRods.filter(r => r.subType === 'vbt_ap' || r.subType === 'vbt_lat');
        const parts = [];

        if (postRods.length > 0) {
            const postScrews = postRods.reduce((acc, r) => acc + r.points.length, 0);
            parts.push(
                `${postRods.length} ${isEs ? 'barra(s)' : 'rod(s)'} | ${postScrews} ${isEs ? 'tornillos transpediculares' : 'pedicle screws'}`
            );
        }

        if (vbtRods.length > 0) {
            let vbtLevels = 0;
            let vbtScrews = 0;
            let hasDual = false;
            vbtRods.forEach(r => {
                vbtLevels += r.points.length;
                for (let i = 0; i < r.points.length; i++) {
                    const p = (r.screwProps && r.screwProps[i]) ? r.screwProps[i] : null;
                    const cnt = (p && (p.count === 1 || p.count === 2)) ? p.count : (r.vbtDefaultCount || 2);
                    if (cnt === 2) hasDual = true;
                    vbtScrews += cnt;
                }
            });
            const cordTag = hasDual
                ? (isEs ? 'Doble Cuerda' : 'Dual-Cord')
                : (isEs ? 'Cuerda Simple' : 'Single-Cord');
            parts.push(
                `${isEs ? 'ASC-R Anterior' : 'Anterior ASC-R'} (${cordTag}): ${vbtLevels} ${isEs ? 'niveles' : 'levels'} | ${vbtScrews} ${isEs ? 'tornillos bicorticales' : 'bicortical screws'}`
            );
        }

        if (cages.length > 0) {
            const cageListTxt = cages.map(c => {
                const mat = c.material === 'peek' ? 'PEEK' : 'Ti-3D';
                return `${c.approach || 'Cage'} ${c.level || ''} (${c.heightMm || 10}mm • ${c.angleDeg || 0}° ${mat})`.trim();
            }).join(', ');
            parts.push(`${isEs ? 'Cajas Intersomáticas' : 'Interbody Cages'} (${cages.length}): ${cageListTxt}`);
        }

        if (plates.length > 0) {
            const plateListTxt = plates.map(p => {
                const lvls = Number(p.levels) || 2;
                const screws = (lvls + 1) * 2;
                const sLen = Number(p.screwLenMm) || 14;
                const mat = p.colorKey === 'blue' ? (isEs ? 'Ti-Azul' : 'Blue-Ti') : 'Ti';
                return isEs
                    ? `${lvls} niv. (${screws} torn. • ${sLen}mm ${mat})`
                    : `${lvls} lvl (${screws} scr. • ${sLen}mm ${mat})`;
            }).join(', ');
            parts.push(`${isEs ? 'Placa ACDF' : 'ACDF Plate'} (${plates.length}): ${plateListTxt}`);
        }

        if (pelvic.length > 0) {
            const pelvTxt = pelvic.map(s => {
                const lenPx = Math.hypot(s.pTip.x - s.pHead.x, s.pTip.y - s.pHead.y);
                const lenStr = (window.cmPerPx && window.cmPerPx > 0) ? `${Math.round(lenPx * window.cmPerPx * 10)}mm` : `${Math.round(lenPx)}px`;
                const tag = s.subType === 'iliac' ? (isEs ? 'Ilíaco' : 'Iliac') : 'S2AI';
                const off = Number(s.offsetMm) > 0 ? ` +Off ${s.offsetMm}mm` : '';
                return `${tag}${s.side ? ' ' + s.side : ''} ${s.diamMm || 8.5}×${lenStr}${off}`;
            }).join(', ');
            parts.push(`${isEs ? 'Fijación Pélvica' : 'Pelvic Fixation'} (${pelvic.length}): ${pelvTxt}`);
        }

        if (adrs.length > 0) {
            const adrTxt = adrs.map(a => {
                const lTxt = (a.region === 'lumb' && a.lordosisDeg) ? ` • ${a.lordosisDeg}°` : '';
                return `ADR ${a.level || ''} (${a.heightMm || 10}mm${lTxt})`.trim();
            }).join(', ');
            parts.push(`${isEs ? 'Prótesis Disco Artificial' : 'Artificial Disc (ADR)'} (${adrs.length}): ${adrTxt}`);
        }

        if (window.coronalCorrPct > 0) {
            const corTag = vbtRods.length > 0
                ? (isEs ? `Tensión ASC-R / Reducción AP: ${window.coronalCorrPct}%` : `ASC-R Tension / AP Correction: ${window.coronalCorrPct}%`)
                : (isEs ? `Reducción AP: ${window.coronalCorrPct}%` : `AP Reduction: ${window.coronalCorrPct}%`);
            parts.push(corTag);
        }

        return parts.join(' • ');
    }

    // 4. RESUMEN DE ROTACIÓN AXIAL (2D • RAIMONDI / NASH-MOE) SI EXISTEN MEDICIONES
    function buildAxialRotationSummaryHtml(isEs) {
        if (typeof window.getAxialRotationSummary !== 'function') return '';
        const preMap = window.getAxialRotationSummary('pre') || {};
        const postMap = window.getAxialRotationSummary('post') || {};
        const preLvls = Object.keys(preMap);
        const postLvls = Object.keys(postMap);
        if (!preLvls.length && !postLvls.length) return '';

        const findApex = (mp) => {
            let best = null;
            Object.keys(mp).forEach(l => {
                if (mp[l] && (!best || mp[l].degAbs > best.degAbs)) best = { level: l, ...mp[l] };
            });
            return best;
        };

        const aPre = findApex(preMap);
        const aPost = findApex(postMap);
        const fmtSign = (n) => (n > 0 ? `+${n}°` : `${n}°`);

        const lines = [];
        if (aPre) {
            lines.push(`<strong>${isEs ? 'Ápice Pre-Op' : 'Pre-Op Apex'}:</strong> ${escapeHtml(aPre.level)} (${fmtSign(aPre.signedDeg)} • Nash-Moe ${escapeHtml(aPre.gradeRoman)}) [${preLvls.length} ${isEs ? 'niv.' : 'lvls'}]`);
        }
        if (aPost) {
            lines.push(`<strong>${isEs ? 'Ápice Post-Op' : 'Post-Op Apex'}:</strong> ${escapeHtml(aPost.level)} (${fmtSign(aPost.signedDeg)} • Nash-Moe ${escapeHtml(aPost.gradeRoman)}) [${postLvls.length} ${isEs ? 'niv.' : 'lvls'}]`);
        }
        if (aPre && postMap[aPre.level]) {
            const postAt = postMap[aPre.level];
            const imp = aPre.degAbs - postAt.degAbs;
            const pct = aPre.degAbs > 0 ? Math.round((imp / aPre.degAbs) * 100) : 0;
            lines.push(`<strong>${isEs ? 'Desrotación Apical' : 'Apical Derotation'}:</strong> ${escapeHtml(aPre.level)} ${aPre.degAbs}° → ${postAt.degAbs}° (${pct}%)`);
        }

        return `
            <div class="box-sec sp-keep-together">
                <div class="box-title">${isEs ? 'Rotación Axial Vertebral (2D • Raimondi / Nash-Moe)' : 'Vertebral Axial Rotation (2D • Raimondi / Nash-Moe)'}</div>
                <div>${lines.join(' &nbsp;|&nbsp; ')}</div>
            </div>
        `;
    }


    // 4B. RESUMEN DE BALANCE CORONAL (PLOMADA, AVT, LONG. T1-T12/T1-L5, HOMBROS, PELVIS) Y BENDING
    function buildCoronalProSummaryHtml(preMeas, postMeas, preCm, postCm, isEs) {
        if (typeof window.getCoronalProSummary !== 'function') return '';
        const preS  = window.getCoronalProSummary(preMeas, preCm) || {};
        const postS = window.getCoronalProSummary(postMeas, postCm) || {};
        const curS  = window.getCoronalProSummary() || {};

        const fmtPairObj = (aObj, bObj, showDeltaCm) => {
            if (aObj && bObj) {
                let dTxt = '';
                if (showDeltaCm && aObj.cm !== null && bObj.cm !== null) {
                    const diff = Math.round((bObj.cm - aObj.cm) * 10) / 10;
                    dTxt = ` (${diff >= 0 ? '+' : ''}${diff.toFixed(1)} cm)`;
                }
                return `${escapeHtml(aObj.text)} → <strong>${escapeHtml(bObj.text)}</strong>${escapeHtml(dTxt)}`;
            }
            if (bObj) return `<strong>${escapeHtml(bObj.text)}</strong>`;
            if (aObj) return escapeHtml(aObj.text);
            return null;
        };

        const balParts = [];
        const plumbTxt = fmtPairObj(preS.plumb, postS.plumb, false);
        if (plumbTxt) {
            const pLbl = (preS.plumb && preS.plumb.label) || (postS.plumb && postS.plumb.label) || 'C7-S1';
            balParts.push(`<strong>${escapeHtml(pLbl)}:</strong> ${plumbTxt}`);
        }
        const t1Txt = fmtPairObj(preS.t1Tilt, postS.t1Tilt, false);
        if (t1Txt) balParts.push(`<strong>T1 Tilt:</strong> ${t1Txt}`);
        const shTxt = fmtPairObj(preS.shoulder, postS.shoulder, false);
        if (shTxt) balParts.push(`<strong>${isEs ? 'Hombros (CA)' : 'Shoulders (CA)'}:</strong> ${shTxt}`);
        const femTxt = fmtPairObj(preS.femoral, postS.femoral, false);
        if (femTxt) balParts.push(`<strong>${isEs ? 'Cefálicas Femorales' : 'Femoral Heads'}:</strong> ${femTxt}`);
        const pelTxt = fmtPairObj(preS.pelvic, postS.pelvic, false);
        if (pelTxt && pelTxt !== femTxt) {
            balParts.push(`<strong>${isEs ? 'Oblicuidad Pélvica' : 'Pelvic Obliquity'}:</strong> ${pelTxt}`);
        }

        const avtLenParts = [];
        const avtTTxt = fmtPairObj(preS.avtT, postS.avtT, false);
        if (avtTTxt) avtLenParts.push(`<strong>AVT-T:</strong> ${avtTTxt}`);
        const avtLTxt = fmtPairObj(preS.avtL, postS.avtL, false);
        if (avtLTxt) avtLenParts.push(`<strong>AVT-L:</strong> ${avtLTxt}`);
        const t1t12Txt = fmtPairObj(preS.lenT1T12, postS.lenT1T12, true);
        if (t1t12Txt) avtLenParts.push(`<strong>${isEs ? 'Long. T1–T12' : 'T1–T12 Length'}:</strong> ${t1t12Txt}`);
        const t1l5Txt = fmtPairObj(preS.lenT1L5, postS.lenT1L5, true);
        if (t1l5Txt) avtLenParts.push(`<strong>${isEs ? 'Long. T1–L5' : 'T1–L5 Length'}:</strong> ${t1l5Txt}`);

        const bendParts = [];
        if (Array.isArray(curS.bendings)) {
            curS.bendings.forEach(b => {
                if (b && b.standing > 0 && b.bending >= 0 && b.flexPct !== null) {
                    bendParts.push(`<strong>${escapeHtml(isEs ? b.nameEs : b.nameEn)}:</strong> ${b.standing}° → ${b.bending}° (<strong>${b.flexPct}%</strong> ${escapeHtml(isEs ? b.catEs : b.catEn)})`);
                }
            });
        }

        if (!balParts.length && !avtLenParts.length && !bendParts.length) return '';

        let inner = '';
        if (balParts.length) inner += `<div>${balParts.join(' &nbsp;|&nbsp; ')}</div>`;
        if (avtLenParts.length) inner += `<div style="margin-top:${inner ? '4px' : '0'}">${avtLenParts.join(' &nbsp;|&nbsp; ')}</div>`;
        if (bendParts.length) inner += `<div style="margin-top:${inner ? '4px' : '0'}"><strong>${isEs ? 'Flexibilidad (Bending)' : 'Bending Flexibility'}:</strong> ${bendParts.join(' &nbsp;•&nbsp; ')}</div>`;

        return `
            <div class="box-sec sp-keep-together">
                <div class="box-title">${isEs ? 'Balance Coronal, AVT, Longitud Espinal y Bending (AP)' : 'Coronal Balance, AVT, Spinal Length & Bending (AP)'}</div>
                ${inner}
            </div>
        `;
    }


    // 4C. RESUMEN DE PERFIL SAGITAL CERVICAL AVANZADO (T1 SLOPE, C2-C7, MISMATCH T1S-CL, C0-C2)
    function extractStageCervicalMetrics(measList, resObj) {
        const list = Array.isArray(measList) ? measList : [];
        const res = (resObj && typeof resObj === 'object') ? resObj : {};

        const lastOf = (tp) => {
            const f = list.filter(m => m && m.type === tp && Array.isArray(m.points));
            return f.length ? f[f.length - 1] : null;
        };

        const calcHoriz = (pts) => {
            if (!pts || pts.length < 2) return null;
            const pL = pts[0].x <= pts[1].x ? pts[0] : pts[1];
            const pR = pts[0].x <= pts[1].x ? pts[1] : pts[0];
            if (Math.hypot(pR.x - pL.x, pR.y - pL.y) < 2) return null;
            return Math.round(Math.abs((Math.atan2(pR.y - pL.y, pR.x - pL.x) * 180) / Math.PI) * 10) / 10;
        };

        const calcCobb = (pts) => {
            if (!pts || pts.length < 4) return null;
            const a1 = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
            const a2 = Math.atan2(pts[3].y - pts[2].y, pts[3].x - pts[2].x);
            let deg = Math.abs(((a1 - a2) * 180) / Math.PI);
            while (deg > 180) deg -= 180;
            if (deg > 90) deg = 180 - deg;
            return Math.round(deg * 10) / 10;
        };

        const t1sM  = lastOf('cerv_t1s');
        const clM   = lastOf('cerv_cl');
        const c0c2M = lastOf('cerv_c0c2');

        let t1s = t1sM ? calcHoriz(t1sM.points) : parseNumeric(res['T1S'] !== undefined ? res['T1S'] : res['T1 Slope']);
        if (isNaN(t1s)) t1s = null;

        let cl = parseNumeric(res['C2-C7'] !== undefined ? res['C2-C7'] : (res['CL'] !== undefined ? res['CL'] : res['C2-C7 (CL)']));
        if (!isNaN(cl)) cl = Math.round(Math.abs(cl) * 10) / 10;
        else cl = clM ? calcCobb(clM.points) : null;

        const c0c2 = c0c2M ? calcCobb(c0c2M.points) : null;
        const mismatch = (t1s !== null && cl !== null) ? Math.round((t1s - cl) * 10) / 10 : null;
        const hasPlates = list.some(m => m && m.type === 'cerv_plate');

        return { t1s, cl, c0c2, mismatch, hasPlates };
    }

    function formatT1sClPill(val, isEs) {
        if (val === null || val === undefined || isNaN(val)) return '-';
        const a = Math.abs(val);
        let bg, color, dot, cat;
        if (a <= 15) {
            bg = '#dcfce7'; color = '#166534'; dot = '#16a34a';
            cat = isEs ? 'Armónico' : 'Matched';
        } else if (a <= 20) {
            bg = '#fef3c7'; color = '#92400e'; dot = '#d97706';
            cat = isEs ? 'Límite' : 'Borderline';
        } else {
            bg = '#fee2e2'; color = '#991b1b'; dot = '#dc2626';
            cat = isEs ? 'Desbalance' : 'Mismatch';
        }
        return `<span class="sp-pill" style="background:${bg};color:${color};"><span class="sp-dot" style="background:${dot};"></span><strong>${val.toFixed(1)}°</strong> (${escapeHtml(cat)})</span>`;
    }

    function buildCervicalProSummaryHtml(preMeas, postMeas, baseRes, postRes, isEs) {
        const preC  = extractStageCervicalMetrics(preMeas, baseRes);
        const postC = extractStageCervicalMetrics(postMeas, postRes);

        const hasPreAny  = (preC.t1s !== null || preC.c0c2 !== null || (preC.cl !== null && (preC.hasPlates || postC.hasPlates || postC.t1s !== null || postC.c0c2 !== null)));
        const hasPostAny = (postC.t1s !== null || postC.c0c2 !== null || (postC.cl !== null && (preC.hasPlates || postC.hasPlates || preC.t1s !== null || preC.c0c2 !== null)));
        const hasClOnly  = (preC.cl !== null || postC.cl !== null);

        if (!hasPreAny && !hasPostAny && !hasClOnly) return '';

        const fmtPairDeg = (a, b) => {
            if (a !== null && b !== null) return `${a.toFixed(1)}° → <strong>${b.toFixed(1)}°</strong>`;
            if (a !== null) return `${a.toFixed(1)}°`;
            if (b !== null) return `<strong>${b.toFixed(1)}°</strong>`;
            return null;
        };

        const parts = [];
        const t1sTxt = fmtPairDeg(preC.t1s, postC.t1s);
        if (t1sTxt) parts.push(`<strong>T1 Slope:</strong> ${t1sTxt}`);

        const clTxt = fmtPairDeg(preC.cl, postC.cl);
        if (clTxt) parts.push(`<strong>C2-C7 (CL):</strong> ${clTxt}`);

        if (preC.mismatch !== null && postC.mismatch !== null) {
            parts.push(`<strong>T1S − CL:</strong> ${formatT1sClPill(preC.mismatch, isEs)} → ${formatT1sClPill(postC.mismatch, isEs)}`);
        } else if (postC.mismatch !== null) {
            parts.push(`<strong>T1S − CL:</strong> ${formatT1sClPill(postC.mismatch, isEs)}`);
        } else if (preC.mismatch !== null) {
            parts.push(`<strong>T1S − CL:</strong> ${formatT1sClPill(preC.mismatch, isEs)}`);
        }

        const c0c2Txt = fmtPairDeg(preC.c0c2, postC.c0c2);
        if (c0c2Txt) parts.push(`<strong>C0-C2:</strong> ${c0c2Txt}`);

        if (!parts.length) return '';

        return `
            <div class="box-sec sp-keep-together">
                <div class="box-title">${isEs ? 'Perfil Sagital Cervical Avanzado (T1S • C2-C7 • C0-C2)' : 'Advanced Cervical Sagittal Profile (T1S • C2-C7 • C0-C2)'}</div>
                <div style="line-height:1.6">${parts.join(' &nbsp;|&nbsp; ')}</div>
            </div>
        `;
    }

    // 5. GESTIÓN DE LOGO PROPIO DEL CIRUJANO / CLÍNICA (#8)
    function refreshLogoPreview() {
        const prev = document.getElementById('pdf-logo-preview');
        const rmBtn = document.getElementById('pdf-logo-remove');
        const saved = localStorage.getItem('sp_clinic_logo') || '';
        if (prev) {
            if (saved) {
                prev.src = saved;
                prev.classList.remove('hidden');
            } else {
                prev.src = '';
                prev.classList.add('hidden');
            }
        }
        if (rmBtn) {
            rmBtn.classList.toggle('hidden', !saved);
        }
    }

    function handleLogoUpload(file) {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function(ev) {
            const img = new Image();
            img.onload = function() {
                const maxW = 320;
                const maxH = 110;
                let w = img.width;
                let h = img.height;
                const ratio = Math.min(maxW / w, maxH / h, 1);
                w = Math.max(1, Math.round(w * ratio));
                h = Math.max(1, Math.round(h * ratio));

                const c = document.createElement('canvas');
                c.width = w;
                c.height = h;
                const ctx = c.getContext('2d');
                ctx.drawImage(img, 0, 0, w, h);

                let dataUrl = c.toDataURL('image/png');
                if (dataUrl.length > 140000) {
                    dataUrl = c.toDataURL('image/jpeg', 0.85);
                }
                try {
                    localStorage.setItem('sp_clinic_logo', dataUrl);
                    refreshLogoPreview();
                } catch (e) {
                    alert(currentLang === 'es' ? 'Imagen demasiado grande para guardar en memoria local.' : 'Logo image is too large for local storage.');
                }
            };
            img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
    }

    function refreshTemplateButtons() {
        const isEs = (typeof currentLang === 'string' && currentLang === 'es');
        document.querySelectorAll('[data-pdf-tpl]').forEach(btn => {
            const tpl = PLAN_TEMPLATES.find(x => x.id === btn.getAttribute('data-pdf-tpl'));
            if (tpl) btn.innerText = '⚡ ' + (isEs ? tpl.lblEs : tpl.lblEn);
        });
    }

    // 6. AGREGAR BOTÓN 📄 EN LA BARRA SUPERIOR Y DENTRO DEL MODAL DE GUARDADO
    function injectPdfButtons() {
        const existingTopBtn = document.getElementById('btn-top-pdf');
        if (existingTopBtn) {
            existingTopBtn.title = currentLang === 'es' ? 'Reporte Quirúrgico en PDF' : 'Surgical PDF Report';
        } else {
            const btnSave = document.querySelector('button[onclick="openSaveModal()"]');
            if (btnSave) {
                const btnPdf = document.createElement('button');
                btnPdf.id = 'btn-top-pdf';
                btnPdf.innerHTML = '📄';
                btnPdf.title = currentLang === 'es' ? 'Reporte Quirúrgico en PDF' : 'Surgical PDF Report';
                btnPdf.className = "bg-emerald-600/30 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/60 px-2.5 py-1.5 rounded text-sm font-bold transition-colors flex items-center justify-center shadow-sm";
                btnPdf.onclick = openPdfReportModal;
                btnSave.parentNode.insertBefore(btnPdf, btnSave.nextSibling);
            }
        }

        const saveModal = document.getElementById('save-modal');
        if (saveModal && !document.getElementById('btn-modal-pdf-rep')) {
            const container = saveModal.querySelector('.space-y-3') || saveModal.firstElementChild;
            if (container) {
                const b = document.createElement('button');
                b.id = 'btn-modal-pdf-rep';
                b.className = "w-full bg-emerald-700 hover:bg-emerald-600 text-white font-bold py-2.5 px-4 rounded border border-emerald-400 transition-colors flex items-center justify-center space-x-2 text-xs shadow-lg mt-2";
                b.innerHTML = `<span data-i18n="pdf_btn_hdr">${t('pdf_btn_hdr')}</span>`;
                b.onclick = function() { closeSaveModal(); openPdfReportModal(); };
                container.appendChild(b);
            }
        }
        refreshTemplateButtons();
    }

    // 7. MODAL DE CONFIGURACIÓN DEL REPORTE CLÍNICO
    const mainContainer = document.getElementById('canvas-container') || document.body;
    const oldPdfModal = document.getElementById('pdf-report-modal');
    if (oldPdfModal) oldPdfModal.remove();

    const tplBtnsHtml = PLAN_TEMPLATES.map(tpl =>
        `<button type="button" data-pdf-tpl="${tpl.id}" class="bg-gray-800 hover:bg-emerald-700 text-gray-200 hover:text-white border border-gray-700 hover:border-emerald-400 rounded px-2 py-1 text-[10px] font-bold transition-colors">⚡ ${escapeHtml(tpl.lblEs)}</button>`
    ).join('');

    const pdfModal = document.createElement('div');
    pdfModal.id = 'pdf-report-modal';
    pdfModal.className = 'hidden fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4 backdrop-blur-sm';
    pdfModal.innerHTML = `
        <div class="bg-gray-900 border border-emerald-500 rounded-xl max-w-md w-full max-h-[90vh] overflow-y-auto p-5 shadow-2xl space-y-3 text-xs text-gray-200">
            <div class="flex justify-between items-center border-b border-gray-700 pb-2.5">
                <h3 class="text-emerald-400 font-bold text-sm" data-i18n="pdf_modal_title">📄 Generar Reporte de Planificación Quirúrgica (PDF)</h3>
                <button onclick="document.getElementById('pdf-report-modal').classList.add('hidden')" class="text-gray-400 hover:text-white bg-gray-800 px-2 py-0.5 rounded">&times;</button>
            </div>
            <div class="space-y-2.5">
                <div class="bg-gray-800/60 border border-gray-700 rounded-lg p-2.5">
                    <label class="block text-[10px] text-emerald-400 font-bold uppercase mb-1.5" data-i18n="pdf_pat_sec">Datos del Paciente (Sincronizados con 👤):</label>
                    <div class="grid grid-cols-12 gap-1.5">
                        <input type="text" id="pdf-pat-name" placeholder="Nombre del Paciente" class="col-span-6 bg-gray-900 border border-gray-600 rounded px-2 py-1 text-white focus:outline-none focus:border-emerald-500">
                        <input type="text" id="pdf-pat-id" placeholder="ID / Cédula" class="col-span-4 bg-gray-900 border border-gray-600 rounded px-2 py-1 text-white focus:outline-none focus:border-emerald-500">
                        <input type="text" id="pdf-pat-age" placeholder="Edad" class="col-span-2 bg-gray-900 border border-gray-600 rounded px-1.5 py-1 text-center text-white focus:outline-none focus:border-emerald-500">
                    </div>
                </div>
                <div>
                    <label class="block text-[11px] text-gray-400 font-bold mb-1" data-i18n="pdf_doc_lbl">Nombre del Cirujano / Especialidad:</label>
                    <input type="text" id="pdf-surgeon-name" placeholder="Dr. ... - Cirujano de Columna" class="w-full bg-gray-800 border border-gray-600 rounded px-2.5 py-1.5 text-white focus:outline-none focus:border-emerald-500">
                </div>
                <div>
                    <label class="block text-[11px] text-gray-400 font-bold mb-1" data-i18n="pdf_cli_lbl">Centro Médico / Institución:</label>
                    <input type="text" id="pdf-clinic-name" placeholder="Clínica / Hospital..." class="w-full bg-gray-800 border border-gray-600 rounded px-2.5 py-1.5 text-white focus:outline-none focus:border-emerald-500">
                </div>
                <div class="bg-gray-800/60 border border-gray-700 rounded-lg p-2.5 space-y-1.5">
                    <label class="block text-[10px] text-sky-400 font-bold uppercase" data-i18n="pdf_logo_lbl">Logo del Cirujano / Clínica (Se guarda automático):</label>
                    <div class="flex items-center gap-2">
                        <input type="file" id="pdf-logo-input" accept="image/*" class="hidden">
                        <button type="button" id="pdf-logo-trigger" class="bg-sky-700 hover:bg-sky-600 text-white font-bold px-2.5 py-1 rounded text-[11px]" data-i18n="pdf_logo_btn">🖼️ Subir Logo</button>
                        <button type="button" id="pdf-logo-remove" class="hidden bg-red-900/70 hover:bg-red-700 text-red-200 font-bold px-2 py-1 rounded text-[11px]" data-i18n="pdf_logo_rm">Quitar</button>
                        <img id="pdf-logo-preview" src="" alt="Logo" class="hidden h-8 max-w-[110px] object-contain bg-white rounded px-1 py-0.5 ml-auto">
                    </div>
                </div>
                <div class="space-y-1.5">
                    <label class="block text-[11px] text-gray-400 font-bold" data-i18n="pdf_not_lbl">Plan Quirúrgico y Notas Clínicas (Historia / ARS):</label>
                    <div class="space-y-1">
                        <span class="block text-[10px] text-emerald-400/90 font-semibold" data-i18n="pdf_tpl_lbl">Plantillas Rápidas de Plan Quirúrgico:</span>
                        <div class="flex flex-wrap gap-1">${tplBtnsHtml}</div>
                    </div>
                    <textarea id="pdf-surg-notes" rows="3" placeholder="Ej: Artrodesis vertebral posterior + Osteotomías correctivas tipo Schwab..." class="w-full bg-gray-800 border border-gray-600 rounded px-2.5 py-1.5 text-white focus:outline-none focus:border-emerald-500"></textarea>
                </div>
            </div>
            <button onclick="generatePrintableSurgicalPDF()" class="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2.5 px-4 rounded-lg shadow-lg transition-colors text-xs" data-i18n="pdf_gen_btn">🖨️ Generar Vista de Impresión / Guardar PDF</button>
        </div>
    `;
    mainContainer.appendChild(pdfModal);

    pdfModal.querySelectorAll('[data-pdf-tpl]').forEach(btn => {
        btn.onclick = function() {
            const tpl = PLAN_TEMPLATES.find(x => x.id === btn.getAttribute('data-pdf-tpl'));
            const ta = document.getElementById('pdf-surg-notes');
            if (tpl && ta) {
                const isEs = (typeof currentLang === 'string' && currentLang === 'es');
                ta.value = isEs ? tpl.es : tpl.en;
            }
        };
    });

    document.getElementById('pdf-logo-trigger').onclick = function() {
        document.getElementById('pdf-logo-input').click();
    };
    document.getElementById('pdf-logo-input').onchange = function(e) {
        if (e.target.files && e.target.files[0]) {
            handleLogoUpload(e.target.files[0]);
            e.target.value = '';
        }
    };
    document.getElementById('pdf-logo-remove').onclick = function() {
        localStorage.removeItem('sp_clinic_logo');
        refreshLogoPreview();
    };

    window.openPdfReportModal = function() {
        if (!bgImage && !stageData.pre.bgImage && !stageData.post.bgImage) {
            updateStatus(currentLang === 'es' ? "⚠️ Carga y mide una radiografía primero." : "⚠️ Load and measure an X-Ray first.", true);
            return;
        }
        const pInfo = scanAndClassifyPatientInputs();
        document.getElementById('pdf-pat-name').value = pInfo.name || '';
        document.getElementById('pdf-pat-id').value   = pInfo.id   || '';
        document.getElementById('pdf-pat-age').value  = pInfo.age  || '';

        document.getElementById('pdf-surgeon-name').value = localStorage.getItem('sp_surgeon') || '';
        document.getElementById('pdf-clinic-name').value  = localStorage.getItem('sp_clinic')  || '';
        refreshLogoPreview();
        refreshTemplateButtons();
        document.getElementById('pdf-report-modal').classList.remove('hidden');
    };

    // 8. CAPTURAR IMAGEN LIMPIA Y GENERAR REPORTE TAMAÑO CARTA
    function captureStageDataURL(stKey) {
        let sData = (stKey === currentStage)
            ? { bgImage, measurements, gazeDirection, cmPerPx: window.cmPerPx, ostSimActive: window.ostSimActive }
            : stageData[stKey];
        if (!sData || !sData.bgImage) return null;
        const off = document.createElement('canvas');
        off.width = sData.bgImage.naturalWidth || sData.bgImage.width;
        off.height = sData.bgImage.naturalHeight || sData.bgImage.height;
        const oCtx = off.getContext('2d');
        renderStageOnContext(oCtx, sData, 0, 0, 1);
        return off.toDataURL('image/jpeg', 0.92);
    }

    window.generatePrintableSurgicalPDF = function() {
        const fallbackInfo = scanAndClassifyPatientInputs();
        const patName = document.getElementById('pdf-pat-name').value.trim() || fallbackInfo.name || '-';
        const patId   = document.getElementById('pdf-pat-id').value.trim()   || fallbackInfo.id   || '-';
        const patAge  = document.getElementById('pdf-pat-age').value.trim()  || fallbackInfo.age  || '-';

        if (patName !== '-') window._spPatientCache.name = patName;
        if (patId !== '-')   window._spPatientCache.id   = patId;
        if (patAge !== '-')  window._spPatientCache.age  = patAge;

        const surgeon = document.getElementById('pdf-surgeon-name').value.trim();
        const clinic  = document.getElementById('pdf-clinic-name').value.trim();
        const notes   = document.getElementById('pdf-surg-notes').value.trim();
        const logoDataUrl = localStorage.getItem('sp_clinic_logo') || '';

        localStorage.setItem('sp_surgeon', surgeon);
        localStorage.setItem('sp_clinic', clinic);
        document.getElementById('pdf-report-modal').classList.add('hidden');

        const isEs = (currentLang === 'es');
        const dateStr = new Date().toLocaleDateString(isEs ? 'es-DO' : 'en-US', { year: 'numeric', month: 'short', day: 'numeric' });

        const hasPreImg  = (currentStage === 'pre'  && !!bgImage) || !!(stageData && stageData.pre  && stageData.pre.bgImage);
        const hasPostImg = (currentStage === 'post' && !!bgImage) || !!(stageData && stageData.post && stageData.post.bgImage);

        const preMeas = (currentStage === 'pre')
            ? (Array.isArray(measurements) ? measurements : [])
            : ((stageData && stageData.pre && Array.isArray(stageData.pre.measurements)) ? stageData.pre.measurements : []);
        const postMeas = (currentStage === 'post')
            ? (Array.isArray(measurements) ? measurements : [])
            : ((stageData && stageData.post && Array.isArray(stageData.post.measurements)) ? stageData.post.measurements : []);

        const isAnySimActive = !!((window.ostSimActive && window._preOstBaseResults) || (window.cageSimActive && window._preCageBaseResults));

        // BASE = únicamente mediciones Pre-Op
        let baseRes = {};
        if (hasPreImg) {
            if (currentStage === 'pre') {
                if (window.ostSimActive && window._preOstBaseResults) {
                    baseRes = window._preOstBaseResults;
                } else if (window.cageSimActive && window._preCageBaseResults) {
                    baseRes = window._preCageBaseResults;
                } else if (preMeas.length > 0 && window.currentResults && Object.keys(window.currentResults).length) {
                    baseRes = window.currentResults;
                } else if (preMeas.length > 0 && stageData && stageData.pre && stageData.pre.results) {
                    baseRes = stageData.pre.results;
                }
            } else if (stageData && stageData.pre && stageData.pre.results) {
                baseRes = stageData.pre.results;
            }
        }

        // LOGRADO = únicamente mediciones Post-Op (o Simulado si hay osteotomía/caja aplicada sobre Pre-Op)
        let postRes = {};
        let achievedHeader = isEs ? 'Logrado' : 'Achieved';
        if (hasPostImg) {
            if (currentStage === 'post') {
                if (postMeas.length > 0 && window.currentResults && Object.keys(window.currentResults).length) {
                    postRes = window.currentResults;
                } else if (postMeas.length > 0 && stageData && stageData.post && stageData.post.results) {
                    postRes = stageData.post.results;
                }
            } else if (postMeas.length > 0 && stageData && stageData.post && stageData.post.results) {
                postRes = stageData.post.results;
            }
        } else if (isAnySimActive) {
            postRes = window.currentResults || {};
            achievedHeader = isEs ? 'Simulado' : 'Simulated';
        }

        const pi = baseRes['PI'] !== undefined ? baseRes['PI'] : postRes['PI'];
        const idealPI = pi !== undefined ? `${fmtInt(pi)}°` : '-';
        const idealLL = pi !== undefined ? Math.round(pi * 0.6 + 30) + '°' : '-';
        const idealPA = pi !== undefined ? Math.round(pi * 0.5 - 19) + '°' : '-';
        const idealGT = pi !== undefined ? Math.round(pi * 0.48 - 15) + '°' : '-';

        const fv = (obj, k, u = '°') => (obj && obj[k] !== undefined) ? `${fmtInt(obj[k])}${u}` : '-';
        const fvPair = (obj, k1, k2, u = '°') => {
            if (!obj || (obj[k1] === undefined && obj[k2] === undefined)) return '-';
            return `${fv(obj, k1, u)} / ${fv(obj, k2, u)}`;
        };

        const baseMisNum = (baseRes['T4-PA'] !== undefined && baseRes['L1-PA'] !== undefined) ? (baseRes['T4-PA'] - baseRes['L1-PA']) : undefined;
        const postMisNum = (postRes['T4-PA'] !== undefined && postRes['L1-PA'] !== undefined) ? (postRes['T4-PA'] - postRes['L1-PA']) : undefined;
        const baseMismatch = baseMisNum !== undefined ? `${fmtInt(baseMisNum)}°` : '-';
        const postMismatch = postMisNum !== undefined ? `${fmtInt(postMisNum)}°` : '-';

        // Análisis Roussouly + GAP Score (#9)
        const baseProfile = computeRoussoulyAndGap(baseRes, patAge, isEs);
        const postProfile = Object.keys(postRes).length ? computeRoussoulyAndGap(postRes, patAge, isEs) : { roussouly: null, gap: null, missing: [] };
        const roussoulyText = baseProfile.roussouly || postProfile.roussouly || (isEs ? 'Medir PI para clasificar' : 'Measure PI to classify');

        let gapSummaryHtml = '';
        if (baseProfile.gap && postProfile.gap) {
            gapSummaryHtml =
                `<div><strong>GAP Base:</strong> <span class="sp-pill" style="background:${baseProfile.gap.bg};color:${baseProfile.gap.color};">${baseProfile.gap.score}/13 • ${escapeHtml(baseProfile.gap.label)}</span></div>` +
                `<div style="margin-top:3px"><strong>GAP ${escapeHtml(achievedHeader)}:</strong> <span class="sp-pill" style="background:${postProfile.gap.bg};color:${postProfile.gap.color};">${postProfile.gap.score}/13 • ${escapeHtml(postProfile.gap.label)}</span></div>`;
        } else if (postProfile.gap) {
            gapSummaryHtml = `<div><strong>GAP ${escapeHtml(achievedHeader)}:</strong> <span class="sp-pill" style="background:${postProfile.gap.bg};color:${postProfile.gap.color};">${postProfile.gap.score}/13 • ${escapeHtml(postProfile.gap.label)}</span></div>`;
        } else if (baseProfile.gap) {
            gapSummaryHtml = `<div><strong>GAP Base:</strong> <span class="sp-pill" style="background:${baseProfile.gap.bg};color:${baseProfile.gap.color};">${baseProfile.gap.score}/13 • ${escapeHtml(baseProfile.gap.label)}</span></div>`;
        } else {
            const miss = (baseProfile.missing.length ? baseProfile.missing : ['PI', 'SS', 'L1-S1', 'L4-S1', 'GT']).join(', ');
            gapSummaryHtml = `<div style="color:#64748b"><strong>GAP Score:</strong> ${isEs ? 'Falta medir' : 'Pending'} (${escapeHtml(miss)})</div>`;
        }

        const osts = preMeas.filter(m => m.type === 'osteotomy' && m.points && m.points.length === 3);
        const totalOstDeg = osts.reduce((acc, o) => acc + (typeof computeOsteotomyGeometry === 'function' ? Math.round(computeOsteotomyGeometry(o, true).deg) : 0), 0);
        const ostSummary = osts.length > 0
            ? `${osts.length} ${isEs ? 'corte(s)' : 'cut(s)'} (Σα = ${totalOstDeg}° | ${osts.map(o => `${o.title}: ${Math.round(computeOsteotomyGeometry(o, true).deg)}°`).join(', ')})`
            : (isEs ? 'Sin osteotomías registradas' : 'No osteotomies recorded');

        const hasPostConstruct = postMeas.some(m => (m.type === 'rod' && m.points && m.points.length >= 2) || m.type === 'cage' || m.type === 'cerv_plate' || m.type === 'pelvic_screw' || m.type === 'adr_disc');
        const rodSummary = summarizeInstrumentation(hasPostConstruct ? postMeas : preMeas, isEs);
        const rotSummaryHtml = buildAxialRotationSummaryHtml(isEs);
        const preCmPdf  = (currentStage === 'pre')  ? (window.cmPerPx || null) : ((stageData && stageData.pre  && stageData.pre.cmPerPx)  || null);
        const postCmPdf = (currentStage === 'post') ? (window.cmPerPx || null) : ((stageData && stageData.post && stageData.post.cmPerPx) || null);
        const corSummaryHtml = buildCoronalProSummaryHtml(preMeas, postMeas, preCmPdf, postCmPdf, isEs);
        const cervSummaryHtml = buildCervicalProSummaryHtml(preMeas, postMeas, baseRes, postRes, isEs);

        const imgPre = captureStageDataURL('pre');
        const imgPost = captureStageDataURL('post');
        const mainImg = (currentStage === 'post' && imgPost) ? imgPost : (imgPre || imgPost);

        let stageLabel = currentStage.toUpperCase();
        if (hasPreImg && hasPostImg) {
            stageLabel = 'PRE + POST';
        } else if (isAnySimActive && !hasPostImg) {
            stageLabel = isEs ? 'Simulación Activa' : 'Simulation Active';
        } else if (hasPreImg) {
            stageLabel = 'PRE-OP';
        } else if (hasPostImg) {
            stageLabel = 'POST-OP';
        }

        const win = window.open('', '_blank');
        if (!win) { alert('Please allow pop-ups to generate the PDF report.'); return; }

        win.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8">
        <title>SpinePlan_Report_${escapeHtml(patName.replace(/\s+/g, '_'))}</title>
        <style>
            @page { size: letter portrait; margin: 12mm 14mm; }
            * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 0; padding: 0 10px; font-size: 11px; }
            .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0f172a; padding: 0 10px 8px 10px; margin-bottom: 10px; gap: 12px; }
            .brand { font-size: 18px; font-weight: 800; color: #0284c7; letter-spacing: 0.5px; }
            .sub { font-size: 10px; color: #475569; font-weight: 600; text-transform: uppercase; }
            .doc-wrap { display: flex; align-items: center; gap: 10px; }
            .doc-logo { max-height: 44px; max-width: 110px; object-fit: contain; }
            .doc-info { text-align: right; }
            .pat-bar { display: grid; grid-template-columns: 1.6fr 1.2fr 0.8fr 1fr; background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 6px; padding: 6px 12px; margin-bottom: 10px; font-size: 11px; }
            .grid-main { display: grid; grid-template-columns: 52% 46%; gap: 2%; align-items: start; }
            .img-box { background: #020617; border-radius: 6px; padding: 6px; text-align: center; border: 1px solid #334155; }
            .img-box img { max-width: 100%; max-height: 430px; object-fit: contain; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 8px; font-size: 10.5px; }
            th { background: #0f172a; color: #fff; text-align: left; padding: 5px 5px; font-size: 9.5px; text-transform: uppercase; }
            td { padding: 4px 5px; border-bottom: 1px solid #e2e8f0; vertical-align: middle; }
            tr:nth-child(even) { background: #f8fafc; }
            .sp-pill { display: inline-flex; align-items: center; gap: 4px; padding: 1px 6px; border-radius: 999px; font-size: 10px; line-height: 1.35; white-space: nowrap; }
            .sp-dot { width: 6px; height: 6px; border-radius: 50%; display: inline-block; flex-shrink: 0; }
            .legend-row { display: flex; gap: 10px; font-size: 9px; color: #475569; margin: -4px 0 8px 2px; flex-wrap: wrap; }
            .box-sec { border: 1px solid #cbd5e1; border-radius: 6px; padding: 7px 9px; margin-bottom: 7px; background: #fff; break-inside: avoid; page-break-inside: avoid; }
            .box-title { font-weight: 700; font-size: 9.5px; text-transform: uppercase; color: #0284c7; margin-bottom: 4px; border-bottom: 1px solid #e2e8f0; padding-bottom: 2px; }
            .sig-row { margin-top: 22px; display: flex; justify-content: space-between; align-items: flex-end; padding: 12px 40px 0 15px; break-inside: avoid; page-break-inside: avoid; }
            .sig-line { width: 230px; border-top: 1.5px solid #0f172a; text-align: center; padding-top: 5px; font-weight: 700; }
            .no-print { text-align: center; padding: 10px; background: #0f172a; margin-bottom: 12px; border-radius: 6px; }
            .btn-p { background: #10b981; color: #fff; border: none; padding: 8px 18px; border-radius: 5px; font-weight: bold; cursor: pointer; font-size: 12px; }
            @media print { .no-print { display: none !important; } }
        </style></head><body>
            <div class="no-print">
                <button class="btn-p" onclick="window.print()">🖨️ ${isEs ? 'Imprimir / Guardar como PDF' : 'Print / Save as PDF'}</button>
            </div>
            <div class="header">
                <div>
                    <div class="brand">SpinePlan Pro</div>
                    <div class="sub">${isEs ? 'Reporte de Planificación Quirúrgica y Balance Espinopélvico' : 'Surgical Planning & Spinopelvic Alignment Report'}</div>
                </div>
                <div class="doc-wrap">
                    <div class="doc-info">
                        <div style="font-weight:700;font-size:12px">${escapeHtml(surgeon || (isEs ? 'Cirugía de Columna Vertebral' : 'Spine Surgery Department'))}</div>
                        <div style="color:#475569">${escapeHtml(clinic || '')}</div>
                        <div style="color:#64748b;font-size:10px">${escapeHtml(dateStr)}</div>
                    </div>
                    ${logoDataUrl ? `<img src="${logoDataUrl}" class="doc-logo" alt="Logo">` : ''}
                </div>
            </div>
            <div class="pat-bar">
                <div><strong>${isEs ? 'Paciente' : 'Patient'}:</strong> ${escapeHtml(patName)}</div>
                <div><strong>ID / HC:</strong> ${escapeHtml(patId)}</div>
                <div><strong>${isEs ? 'Edad' : 'Age'}:</strong> ${escapeHtml(patAge)}</div>
                <div><strong>${isEs ? 'Estado' : 'Stage'}:</strong> ${escapeHtml(stageLabel)}</div>
            </div>
            <div class="grid-main">
                <div class="img-box">
                    ${(imgPre && imgPost)
                        ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:4px"><img src="${imgPre}"><img src="${imgPost}"></div>`
                        : `<img src="${mainImg}">`}
                </div>
                <div>
                    <table>
                        <thead><tr><th>${isEs ? 'Parámetro' : 'Parameter'}</th><th>Base</th><th>Ideal</th><th>${escapeHtml(achievedHeader)}</th></tr></thead>
                        <tbody>
                            <tr><td><strong>PI</strong></td><td>${fv(baseRes,'PI')}</td><td>${idealPI}</td><td><strong>${fv(postRes,'PI')}</strong></td></tr>
                            <tr><td><strong>PT / SS</strong></td><td>${fvPair(baseRes,'PT','SS')}</td><td>-</td><td><strong>${fvPair(postRes,'PT','SS')}</strong></td></tr>
                            <tr><td><strong>L1-S1 (LL)</strong></td><td>${formatCellWithTrafficLight(fv(baseRes,'L1-S1'), 'L1-S1', baseRes['L1-S1'], pi, false)}</td><td>${idealLL}</td><td>${formatCellWithTrafficLight(fv(postRes,'L1-S1'), 'L1-S1', postRes['L1-S1'], pi, true)}</td></tr>
                            <tr><td><strong>L4-S1</strong></td><td>${formatCellWithTrafficLight(fv(baseRes,'L4-S1'), 'L4-S1', baseRes['L4-S1'], pi, false)}</td><td>35° - 40°</td><td>${formatCellWithTrafficLight(fv(postRes,'L4-S1'), 'L4-S1', postRes['L4-S1'], pi, true)}</td></tr>
                            <tr><td><strong>L1-PA</strong></td><td>${formatCellWithTrafficLight(fv(baseRes,'L1-PA'), 'L1-PA', baseRes['L1-PA'], pi, false)}</td><td>${idealPA}</td><td>${formatCellWithTrafficLight(fv(postRes,'L1-PA'), 'L1-PA', postRes['L1-PA'], pi, true)}</td></tr>
                            <tr><td><strong>T4-PA</strong></td><td>${formatCellWithTrafficLight(fv(baseRes,'T4-PA'), 'T4-PA', baseRes['T4-PA'], pi, false)}</td><td>${idealPA}</td><td>${formatCellWithTrafficLight(fv(postRes,'T4-PA'), 'T4-PA', postRes['T4-PA'], pi, true)}</td></tr>
                            <tr><td><strong>Mismatch (T4-L1)</strong></td><td>${formatCellWithTrafficLight(baseMismatch, 'MISMATCH', baseMisNum, pi, false)}</td><td>&lt; 3°</td><td>${formatCellWithTrafficLight(postMismatch, 'MISMATCH', postMisNum, pi, true)}</td></tr>
                            <tr><td><strong>C2 Tilt</strong></td><td>${formatCellWithTrafficLight(fv(baseRes,'C2 Tilt'), 'C2 Tilt', baseRes['C2 Tilt'], pi, false)}</td><td>1° / -3°</td><td>${formatCellWithTrafficLight(fv(postRes,'C2 Tilt'), 'C2 Tilt', postRes['C2 Tilt'], pi, true)}</td></tr>
                            <tr><td><strong>Global Tilt (GT)</strong></td><td>${formatCellWithTrafficLight(fv(baseRes,'GT'), 'GT', baseRes['GT'], pi, false)}</td><td>${idealGT}</td><td>${formatCellWithTrafficLight(fv(postRes,'GT'), 'GT', postRes['GT'], pi, true)}</td></tr>
                            <tr><td><strong>SVA / cSVA</strong></td><td>${formatCellWithTrafficLight(fvPair(baseRes,'SVA','cSVA',''), 'SVA', baseRes['SVA'], pi, false)}</td><td>&lt; 4 cm</td><td>${formatCellWithTrafficLight(fvPair(postRes,'SVA','cSVA',''), 'SVA', postRes['SVA'], pi, true)}</td></tr>
                        </tbody>
                    </table>
                    <div class="legend-row">
                        <span><span class="sp-dot" style="background:#16a34a"></span> ${isEs ? 'En objetivo' : 'On target'}</span>
                        <span><span class="sp-dot" style="background:#d97706"></span> ${isEs ? 'Límite' : 'Borderline'}</span>
                        <span><span class="sp-dot" style="background:#dc2626"></span> ${isEs ? 'Desbalance' : 'Out of target'}</span>
                    </div>
                    <div class="box-sec sp-keep-together">
                        <div class="box-title">${isEs ? 'Perfil Sagital Teórico (Roussouly) y GAP Score' : 'Theoretical Sagittal Profile (Roussouly) & GAP Score'}</div>
                        <div style="margin-bottom:4px"><strong>${isEs ? 'Roussouly Teórico' : 'Theoretical Roussouly'}:</strong> ${escapeHtml(roussoulyText)}</div>
                        ${gapSummaryHtml}
                    </div>
                    ${cervSummaryHtml}
                    ${corSummaryHtml}
                    ${rotSummaryHtml}
                    <div class="box-sec sp-keep-together">
                        <div class="box-title">${isEs ? 'Osteotomías Planeadas (Schwab, 2014)' : 'Planned Osteotomies (Schwab, 2014)'}</div>
                        <div>${escapeHtml(ostSummary)}</div>
                    </div>
                    <div class="box-sec sp-keep-together">
                        <div class="box-title">${isEs ? 'Instrumentación (Tornillos, Barras, ASC-R, Cajas y Placas)' : 'Construct (Screws, Rods, ASC-R, Cages & Plates)'}</div>
                        <div>${escapeHtml(rodSummary)}</div>
                    </div>
                    <div class="box-sec">
                        <div class="box-title">${isEs ? 'Plan Quirúrgico / Justificación Clínica (ARS)' : 'Surgical Plan & Clinical Notes'}</div>
                        <div style="min-height:42px;white-space:pre-wrap">${escapeHtml(notes || (isEs ? 'Paciente con desbalance espinopélvico / deformidad vertebral tributario de corrección e instrumentación quirúrgica.' : 'Surgical candidate for spinopelvic realignment and instrumentation.'))}</div>
                    </div>
                </div>
            </div>
            <div class="sig-row">
                <div style="color:#64748b;font-size:9.5px">Generated by <strong>SpinePlan Pro</strong> • Precision Spine Surgery Software</div>
                <div class="sig-line">${escapeHtml(surgeon || (isEs ? 'Firma y Sello del Cirujano' : 'Surgeon Signature & Stamp'))}</div>
            </div>
        </body></html>`);
        win.document.close();
    };

    const prevResetAll = resetAllStudy;
    resetAllStudy = function(s) {
        window._spPatientCache = { name: '', id: '', age: '' };
        prevResetAll(s);
    };

    const prevSetLang = setLanguage;
    setLanguage = function(lang) {
        prevSetLang(lang);
        injectPdfButtons();
    };

    injectPdfButtons();
})();
