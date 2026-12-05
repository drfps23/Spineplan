// ============================================================================
// MÓDULO INDEPENDIENTE (utilidades_pro.js): UTILIDADES PRO (MEJORAS #4, #5 y #8)
// - #4: Modo Anonimizado + Captura Limpia HD para Congresos y Redes Sociales
// - #5: Exportación de Mediciones a Excel / CSV + Copiar fila para SPSS
// - #8: Sincronización automática del Perfil del Cirujano con Casa Comercial
// 100% aislado: No altera index.html ni añade iconos a la barra superior.
// ============================================================================

(function() {
    try {
        const I18N_UP = {
            es: {
                btnExcel: '📊 Exportar Mediciones a Excel (.csv)',
                btnSnap: '📸 Captura Limpia / Anonimizada (Redes / Congresos)',
                excelTitle: '📊 Exportar Mediciones (Excel / SPSS)',
                excelSub: 'Tabla estructurada Pre-Op, Ideal y Post-Op lista para análisis',
                excelAnon: 'Anonimizar datos del paciente (ocultar nombre e ID)',
                excelDl: '⬇️ Descargar Excel (.csv)',
                excelCopy: '📋 Copiar fila (pegar en Excel)',
                excelCopied: '✅ Fila copiada. Pégala directo en tu hoja de Excel.',
                excelDownloaded: '✅ Archivo CSV descargado.',
                excelEmpty: '⚠️ Carga y mide al menos una radiografía primero.',
                snapTitle: '📸 Captura Limpia para Congresos y Redes',
                snapSub: 'Sin paneles flotantes y con protección de privacidad del paciente',
                snapModeLbl: 'Vista a exportar:',
                snapPre: 'Solo Pre-Op',
                snapPost: 'Solo Post-Op',
                snapBoth: 'Comparativa Pre + Post',
                snapAnon: 'Anonimizar paciente (sin nombre, ID ni clínica)',
                snapTable: 'Incluir barra resumen de ángulos medidos',
                snapBrand: 'Incluir firma discreta (SpinePlan Pro / Cirujano)',
                snapSave: '⬇️ Guardar / Compartir Imagen HD (.png)',
                snapSaved: '✅ Imagen HD generada.',
                snapNoImg: '⚠️ Carga una radiografía para generar la captura.',
                close: 'Cerrar',
                preLbl: 'PRE-QUIRÚRGICO',
                postLbl: 'POST-QUIRÚRGICO'
            },
            en: {
                btnExcel: '📊 Export Measurements to Excel (.csv)',
                btnSnap: '📸 Clean / Anonymized Snapshot (Talks / Social)',
                excelTitle: '📊 Export Measurements (Excel / SPSS)',
                excelSub: 'Structured Pre-Op, Ideal & Post-Op table ready for research',
                excelAnon: 'Anonymize patient data (hide name & ID)',
                excelDl: '⬇️ Download Excel (.csv)',
                excelCopy: '📋 Copy row (paste into Excel)',
                excelCopied: '✅ Row copied. Paste directly into your spreadsheet.',
                excelDownloaded: '✅ CSV file downloaded.',
                excelEmpty: '⚠️ Load and measure at least one X-Ray first.',
                snapTitle: '📸 Clean Snapshot for Talks & Social Media',
                snapSub: 'No floating UI panels, built-in patient privacy protection',
                snapModeLbl: 'Export layout:',
                snapPre: 'Pre-Op Only',
                snapPost: 'Post-Op Only',
                snapBoth: 'Side-by-Side Pre + Post',
                snapAnon: 'Anonymize patient (no name, ID, or clinic)',
                snapTable: 'Include compact measured angles summary bar',
                snapBrand: 'Include subtle watermark (SpinePlan Pro / Surgeon)',
                snapSave: '⬇️ Save / Share HD Image (.png)',
                snapSaved: '✅ HD image generated.',
                snapNoImg: '⚠️ Load an X-Ray to generate a clean snapshot.',
                close: 'Close',
                preLbl: 'PRE-OP',
                postLbl: 'POST-OP'
            }
        };

        function getLang() {
            try {
                if (typeof currentLang === 'string') return currentLang.toLowerCase().startsWith('es') ? 'es' : 'en';
                if (window.__spLang === 'es' || window.__spLang === 'en') return window.__spLang;
            } catch (e) {}
            return 'en';
        }

        function L() { return I18N_UP[getLang()]; }

        function isMobile() {
            return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
                   (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        }

        function esc(s) {
            return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        }

        function parseNum(v) {
            if (v === undefined || v === null || v === '') return NaN;
            if (typeof v === 'number') return v;
            const m = String(v).replace(',', '.').match(/-?\d+(\.\d+)?/);
            return m ? parseFloat(m[0]) : NaN;
        }

        function fmtVal(v) {
            if (v === undefined || v === null || v === '') return '';
            if (typeof fmtInt === 'function' && typeof v === 'number') return String(fmtInt(v));
            return String(v);
        }

        function readStagesSnapshot() {
            const cur = (typeof currentStage !== 'undefined') ? currentStage : 'pre';
            const st = (typeof stageData !== 'undefined' && stageData) ? stageData : { pre: {}, post: {} };
            const curMeas = (typeof measurements !== 'undefined' && Array.isArray(measurements)) ? measurements : [];

            const hasPreImg = (cur === 'pre' && typeof bgImage !== 'undefined' && !!bgImage) || !!(st.pre && st.pre.bgImage);
            const hasPostImg = (cur === 'post' && typeof bgImage !== 'undefined' && !!bgImage) || !!(st.post && st.post.bgImage);

            const preMeas = (cur === 'pre') ? curMeas : (Array.isArray(st.pre?.measurements) ? st.pre.measurements : []);
            const postMeas = (cur === 'post') ? curMeas : (Array.isArray(st.post?.measurements) ? st.post.measurements : []);

            let baseRes = {};
            if (hasPreImg) {
                if (cur === 'pre') {
                    if (window.ostSimActive && window._preOstBaseResults) baseRes = window._preOstBaseResults;
                    else if (preMeas.length > 0 && window.currentResults && Object.keys(window.currentResults).length) baseRes = window.currentResults;
                    else if (preMeas.length > 0 && st.pre && st.pre.results) baseRes = st.pre.results;
                } else if (st.pre && st.pre.results) {
                    baseRes = st.pre.results;
                }
            }

            let postRes = {};
            if (hasPostImg) {
                if (cur === 'post') {
                    if (postMeas.length > 0 && window.currentResults && Object.keys(window.currentResults).length) postRes = window.currentResults;
                    else if (postMeas.length > 0 && st.post && st.post.results) postRes = st.post.results;
                } else if (postMeas.length > 0 && st.post && st.post.results) {
                    postRes = st.post.results;
                }
            }

            const cache = window._spPatientCache || {};
            const patName = cache.name || document.getElementById('pdf-pat-name')?.value?.trim() || '';
            const patId   = cache.id   || document.getElementById('pdf-pat-id')?.value?.trim() || '';
            const patAge  = cache.age  || document.getElementById('pdf-pat-age')?.value?.trim() || '';

            return { cur, hasPreImg, hasPostImg, preMeas, postMeas, baseRes, postRes, patName, patId, patAge };
        }

        function getRoussoulyLabel(piVal, ssVal) {
            const pi = parseNum(piVal);
            const ss = parseNum(ssVal);
            if (isNaN(pi)) return '';
            if (pi < 45) return (!isNaN(ss) && ss >= 35) ? 'Type 3 (Anteverted)' : 'Type 1 / 2';
            if (pi <= 60) return 'Type 3';
            return 'Type 4';
        }

        // ====================================================================
        // MEJORA #5: EXPORTACIÓN A EXCEL (.CSV) Y COPIADO PARA EXCEL / SPSS
        // ====================================================================
        function buildDatasetRow(anonymize) {
            const s = readStagesSnapshot();
            const b = s.baseRes || {};
            const p = s.postRes || {};
            const pi = b['PI'] !== undefined ? b['PI'] : p['PI'];
            const piNum = parseNum(pi);

            const idealLL = !isNaN(piNum) ? Math.round(piNum * 0.6 + 30) : '';
            const idealPA = !isNaN(piNum) ? Math.round(piNum * 0.5 - 19) : '';
            const idealGT = !isNaN(piNum) ? Math.round(piNum * 0.48 - 15) : '';

            const bMis = (b['T4-PA'] !== undefined && b['L1-PA'] !== undefined) ? fmtVal(b['T4-PA'] - b['L1-PA']) : '';
            const pMis = (p['T4-PA'] !== undefined && p['L1-PA'] !== undefined) ? fmtVal(p['T4-PA'] - p['L1-PA']) : '';

            const osts = s.preMeas.filter(m => m.type === 'osteotomy' && m.points && m.points.length === 3);
            const ostStr = osts.length
                ? osts.map(o => `${o.title}:${typeof computeOsteotomyGeometry === 'function' ? Math.round(computeOsteotomyGeometry(o, true).deg) : ''}deg`).join(' | ')
                : '';

            const rods = (s.postMeas.filter(m => m.type === 'rod').length ? s.postMeas : s.preMeas).filter(m => m.type === 'rod' && m.points && m.points.length >= 2);
            const screws = rods.reduce((acc, r) => acc + r.points.length, 0);
            const rodStr = rods.length ? `${rods.length} rod(s) / ${screws} screws` : '';

            const headers = [
                'Date', 'Patient', 'ID_HC', 'Age', 'Roussouly_Theoretical',
                'PI_Base', 'PT_Base', 'SS_Base', 'LL_L1S1_Base', 'L4S1_Base', 'L1PA_Base', 'T4PA_Base', 'Mismatch_T4L1_Base', 'C2Tilt_Base', 'GT_Base', 'SVA_Base', 'cSVA_Base',
                'PI_Ideal', 'LL_Ideal', 'L1PA_T4PA_Ideal', 'GT_Ideal',
                'PI_Post', 'PT_Post', 'SS_Post', 'LL_L1S1_Post', 'L4S1_Post', 'L1PA_Post', 'T4PA_Post', 'Mismatch_T4L1_Post', 'C2Tilt_Post', 'GT_Post', 'SVA_Post', 'cSVA_Post',
                'Osteotomies', 'Instrumentation'
            ];

            const values = [
                new Date().toISOString().slice(0, 10),
                anonymize ? 'ANON' : (s.patName || ''),
                anonymize ? 'ANON' : (s.patId || ''),
                s.patAge || '',
                getRoussoulyLabel(pi, b['SS'] !== undefined ? b['SS'] : p['SS']),
                fmtVal(b['PI']), fmtVal(b['PT']), fmtVal(b['SS']), fmtVal(b['L1-S1']), fmtVal(b['L4-S1']), fmtVal(b['L1-PA']), fmtVal(b['T4-PA']), bMis, fmtVal(b['C2 Tilt']), fmtVal(b['GT']), fmtVal(b['SVA']), fmtVal(b['cSVA']),
                !isNaN(piNum) ? fmtVal(piNum) : '', idealLL, idealPA, idealGT,
                fmtVal(p['PI']), fmtVal(p['PT']), fmtVal(p['SS']), fmtVal(p['L1-S1']), fmtVal(p['L4-S1']), fmtVal(p['L1-PA']), fmtVal(p['T4-PA']), pMis, fmtVal(p['C2 Tilt']), fmtVal(p['GT']), fmtVal(p['SVA']), fmtVal(p['cSVA']),
                ostStr, rodStr
            ];

            return { headers, values, snap: s };
        }

        function csvEscape(v) {
            const s = String(v === undefined || v === null ? '' : v);
            return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        }

        function openExcelExportModal() {
            const s = readStagesSnapshot();
            if (!s.hasPreImg && !s.hasPostImg) {
                if (typeof updateStatus === 'function') updateStatus(L().excelEmpty, true);
                else alert(L().excelEmpty);
                return;
            }

            const old = document.getElementById('sp-excel-modal');
            if (old) old.remove();

            const tx = L();
            const modal = document.createElement('div');
            modal.id = 'sp-excel-modal';
            modal.style.zIndex = '2147483645';
            modal.className = 'fixed inset-0 bg-black/85 flex items-center justify-center p-4 backdrop-blur-sm';
            modal.innerHTML = `
                <div class="bg-gray-900 border border-emerald-500 rounded-xl max-w-md w-full p-4 space-y-3 text-xs text-gray-200 shadow-2xl" onclick="event.stopPropagation()">
                    <div class="flex justify-between items-center border-b border-gray-800 pb-2">
                        <div>
                            <h3 class="text-emerald-400 font-bold text-sm">${esc(tx.excelTitle)}</h3>
                            <p class="text-[10px] text-gray-400">${esc(tx.excelSub)}</p>
                        </div>
                        <button type="button" id="sp-ex-close" class="text-gray-400 hover:text-white bg-gray-800 rounded px-2 py-0.5 font-bold">&times;</button>
                    </div>
                    <label class="flex items-center gap-2 bg-gray-800/70 border border-gray-700 rounded-lg p-2.5 cursor-pointer select-none">
                        <input type="checkbox" id="sp-ex-anon" class="accent-emerald-500 w-3.5 h-3.5">
                        <span class="text-[11px] text-gray-200">${esc(tx.excelAnon)}</span>
                    </label>
                    <div id="sp-ex-preview" class="bg-gray-950 border border-gray-800 rounded-lg p-2.5 text-[10px] text-gray-300 font-mono overflow-x-auto max-h-32"></div>
                    <div id="sp-ex-status" class="text-[10px] text-emerald-300 min-h-[14px]"></div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button type="button" id="sp-ex-copy" class="bg-sky-700 hover:bg-sky-600 text-white font-bold py-2 px-3 rounded-lg text-xs">${esc(tx.excelCopy)}</button>
                        <button type="button" id="sp-ex-dl" class="bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2 px-3 rounded-lg text-xs">${esc(tx.excelDl)}</button>
                    </div>
                </div>
            `;

            modal.addEventListener('click', () => modal.remove());
            document.body.appendChild(modal);

            const renderPreview = () => {
                const anon = document.getElementById('sp-ex-anon').checked;
                const { headers, values } = buildDatasetRow(anon);
                const filled = headers.map((h, i) => values[i] !== '' ? `${h}: ${values[i]}` : null).filter(Boolean);
                document.getElementById('sp-ex-preview').innerText = filled.length ? filled.join('  |  ') : '-';
            };
            renderPreview();

            document.getElementById('sp-ex-anon').onchange = renderPreview;
            document.getElementById('sp-ex-close').onclick = () => modal.remove();

            document.getElementById('sp-ex-copy').onclick = () => {
                const anon = document.getElementById('sp-ex-anon').checked;
                const { headers, values } = buildDatasetRow(anon);
                const tsv = headers.join('\t') + '\n' + values.join('\t');
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(tsv).then(() => {
                        document.getElementById('sp-ex-status').innerText = tx.excelCopied;
                    }).catch(() => fallbackCopy(tsv, tx.excelCopied));
                } else {
                    fallbackCopy(tsv, tx.excelCopied);
                }
            };

            document.getElementById('sp-ex-dl').onclick = async () => {
                const anon = document.getElementById('sp-ex-anon').checked;
                const { headers, values, snap } = buildDatasetRow(anon);
                const csv = '\uFEFF' + headers.map(csvEscape).join(',') + '\n' + values.map(csvEscape).join(',') + '\n';
                const safePat = anon ? 'ANON' : (snap.patName || 'Case').replace(/[^a-zA-Z0-9_-]/g, '_');
                const filename = `SpinePlan_${safePat}_${new Date().toISOString().slice(0, 10)}.csv`;

                const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                if (isMobile() && navigator.share) {
                    try {
                        const file = new File([csv], filename, { type: 'text/csv' });
                        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
                            await navigator.share({ title: filename, files: [file] });
                            document.getElementById('sp-ex-status').innerText = tx.excelDownloaded;
                            return;
                        }
                    } catch (e) {
                        if (e && e.name === 'AbortError') return;
                    }
                }
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = filename;
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(() => URL.revokeObjectURL(url), 10000);
                document.getElementById('sp-ex-status').innerText = tx.excelDownloaded;
            };
        }

        function fallbackCopy(txt, okMsg) {
            const ta = document.createElement('textarea');
            ta.value = txt;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.focus(); ta.select();
            try {
                document.execCommand('copy');
                const st = document.getElementById('sp-ex-status');
                if (st) st.innerText = okMsg;
            } catch (e) {}
            ta.remove();
        }

        // ====================================================================
        // MEJORA #4: MODO ANONIMIZADO + CAPTURA LIMPIA HD (CONGRESOS / REDES)
        // ====================================================================
        function renderStageOffscreen(stKey) {
            const cur = (typeof currentStage !== 'undefined') ? currentStage : 'pre';
            const st = (typeof stageData !== 'undefined' && stageData) ? stageData : { pre: {}, post: {} };
            const sData = (stKey === cur)
                ? { bgImage, measurements, gazeDirection, cmPerPx: window.cmPerPx, ostSimActive: window.ostSimActive }
                : st[stKey];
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

        function buildCleanSnapshotCanvas(opts) {
            const tx = L();
            const s = readStagesSnapshot();
            const preCan = (opts.mode === 'pre' || opts.mode === 'both') ? renderStageOffscreen('pre') : null;
            const postCan = (opts.mode === 'post' || opts.mode === 'both') ? renderStageOffscreen('post') : null;

            const panels = [];
            if (preCan) panels.push({ canvas: preCan, label: tx.preLbl, accent: '#10b981' });
            if (postCan) panels.push({ canvas: postCan, label: tx.postLbl, accent: '#38bdf8' });
            if (!panels.length) return null;

            const targetH = 1280;
            const pad = 28;
            const gap = 22;
            const topHdrH = opts.anon ? 52 : 76;
            const footerH = opts.showTable ? 116 : (opts.showBrand ? 44 : 18);

            const scaledPanels = panels.map(p => {
                const ratio = targetH / p.canvas.height;
                const w = Math.max(320, Math.round(p.canvas.width * ratio));
                return { ...p, drawW: w, drawH: targetH };
            });

            const totalImgW = scaledPanels.reduce((a, p) => a + p.drawW, 0) + gap * (scaledPanels.length - 1);
            const outW = Math.max(960, totalImgW + pad * 2);
            const outH = topHdrH + targetH + footerH + pad;

            const out = document.createElement('canvas');
            out.width = outW;
            out.height = outH;
            const g = out.getContext('2d');

            // Fondo oscuro profesional para presentaciones científicas
            g.fillStyle = '#020617';
            g.fillRect(0, 0, outW, outH);

            // Encabezado superior (anonimizado o con referencia si el usuario lo desmarca)
            const surgeon = localStorage.getItem('sp_surgeon') || '';
            const clinic = localStorage.getItem('sp_clinic') || '';
            g.fillStyle = '#0f172a';
            g.fillRect(0, 0, outW, topHdrH);
            g.fillStyle = '#1e293b';
            g.fillRect(0, topHdrH - 2, outW, 2);

            g.font = 'bold 22px "Segoe UI", Arial, sans-serif';
            g.fillStyle = '#38bdf8';
            g.textAlign = 'left';
            g.textBaseline = 'middle';
            g.fillText('SpinePlan Pro', pad, opts.anon ? topHdrH / 2 : 26);

            if (!opts.anon) {
                const patLine = [s.patName, s.patAge ? `${s.patAge}` : '', clinic].filter(Boolean).join('  •  ');
                g.font = '600 16px "Segoe UI", Arial, sans-serif';
                g.fillStyle = '#cbd5e1';
                g.fillText(patLine || '-', pad, 54);
            } else {
                g.font = '600 14px "Segoe UI", Arial, sans-serif';
                g.fillStyle = '#94a3b8';
                g.textAlign = 'right';
                g.fillText(getLang() === 'es' ? 'Caso Clínico Anonimizado' : 'Anonymized Clinical Case', outW - pad, topHdrH / 2);
                g.textAlign = 'left';
            }

            // Dibujar radiografías centradas con etiquetas PRE / POST limpias
            let curX = Math.round((outW - totalImgW) / 2);
            const imgY = topHdrH + 14;
            scaledPanels.forEach(p => {
                g.fillStyle = '#000000';
                g.fillRect(curX, imgY, p.drawW, p.drawH);
                g.drawImage(p.canvas, curX, imgY, p.drawW, p.drawH);

                // Borde fino del marco
                g.strokeStyle = '#334155';
                g.lineWidth = 2;
                g.strokeRect(curX, imgY, p.drawW, p.drawH);

                // Etiqueta discreta PRE / POST arriba a la izquierda
                g.fillStyle = 'rgba(2, 6, 23, 0.82)';
                g.fillRect(curX + 12, imgY + 12, 185, 32);
                g.strokeStyle = p.accent;
                g.lineWidth = 1.5;
                g.strokeRect(curX + 12, imgY + 12, 185, 32);
                g.font = 'bold 14px "Segoe UI", Arial, sans-serif';
                g.fillStyle = p.accent;
                g.textAlign = 'center';
                g.textBaseline = 'middle';
                g.fillText(p.label, curX + 12 + 92, imgY + 28);

                curX += p.drawW + gap;
            });

            // Barra inferior de resumen clínico de parámetros
            const barY = imgY + targetH + 14;
            if (opts.showTable) {
                g.fillStyle = '#0f172a';
                g.fillRect(pad, barY, outW - pad * 2, 74);
                g.strokeStyle = '#1e293b';
                g.lineWidth = 1.5;
                g.strokeRect(pad, barY, outW - pad * 2, 74);

                const keys = [
                    ['PI', '°'], ['PT', '°'], ['SS', '°'], ['L1-S1', '°'], ['L4-S1', '°'],
                    ['L1-PA', '°'], ['T4-PA', '°'], ['C2 Tilt', '°'], ['GT', '°'], ['SVA', '']
                ];
                const formatLine = (obj) => {
                    const parts = [];
                    keys.forEach(([k, u]) => {
                        if (obj && obj[k] !== undefined) parts.push(`${k}: ${fmtVal(obj[k])}${u}`);
                    });
                    if (obj && obj['T4-PA'] !== undefined && obj['L1-PA'] !== undefined) {
                        parts.push(`T4-L1: ${fmtVal(obj['T4-PA'] - obj['L1-PA'])}°`);
                    }
                    return parts.join('   •   ');
                };

                const preLine = formatLine(s.baseRes);
                const postLine = formatLine(s.postRes);
                g.textAlign = 'left';
                g.textBaseline = 'middle';
                g.font = 'bold 15px "Segoe UI", Arial, sans-serif';

                if (preLine && postLine && opts.mode === 'both') {
                    g.fillStyle = '#34d399';
                    g.fillText(`PRE:   ${preLine}`, pad + 16, barY + 24);
                    g.fillStyle = '#38bdf8';
                    g.fillText(`POST:  ${postLine}`, pad + 16, barY + 52);
                } else {
                    const activeLine = (opts.mode === 'post' && postLine) ? `POST:  ${postLine}` : (preLine ? `PRE:   ${preLine}` : (postLine ? `POST:  ${postLine}` : '-'));
                    g.fillStyle = '#e2e8f0';
                    g.fillText(activeLine, pad + 16, barY + 37);
                }
            }

            if (opts.showBrand) {
                const footY = outH - 18;
                g.font = '600 13px "Segoe UI", Arial, sans-serif';
                g.fillStyle = '#64748b';
                g.textAlign = 'right';
                g.textBaseline = 'middle';
                const wm = (!opts.anon && surgeon) ? `${surgeon}  •  SpinePlan Pro` : 'SpinePlan Pro • Precision Spine Planning';
                g.fillText(wm, outW - pad, footY);
            }

            return out;
        }

        function openCleanSnapshotModal() {
            const s = readStagesSnapshot();
            if (!s.hasPreImg && !s.hasPostImg) {
                if (typeof updateStatus === 'function') updateStatus(L().snapNoImg, true);
                else alert(L().snapNoImg);
                return;
            }

            const old = document.getElementById('sp-snap-modal');
            if (old) old.remove();

            const tx = L();
            const defaultMode = (s.hasPreImg && s.hasPostImg) ? 'both' : (s.hasPostImg ? 'post' : 'pre');
            const modal = document.createElement('div');
            modal.id = 'sp-snap-modal';
            modal.style.zIndex = '2147483645';
            modal.className = 'fixed inset-0 bg-black/85 flex items-center justify-center p-3 sm:p-4 backdrop-blur-sm';
            modal.innerHTML = `
                <div class="bg-gray-900 border border-sky-500 rounded-xl max-w-lg w-full max-h-[92vh] flex flex-col text-xs text-gray-200 shadow-2xl overflow-hidden" onclick="event.stopPropagation()">
                    <div class="flex justify-between items-center bg-gray-950 px-4 py-3 border-b border-gray-800">
                        <div>
                            <h3 class="text-sky-400 font-bold text-sm">${esc(tx.snapTitle)}</h3>
                            <p class="text-[10px] text-gray-400">${esc(tx.snapSub)}</p>
                        </div>
                        <button type="button" id="sp-sn-close" class="text-gray-400 hover:text-white bg-gray-800 rounded px-2.5 py-1 font-bold">&times;</button>
                    </div>
                    <div class="p-3.5 overflow-y-auto space-y-3 flex-1">
                        <div class="space-y-1">
                            <span class="text-[10px] font-bold uppercase text-gray-400">${esc(tx.snapModeLbl)}</span>
                            <div class="grid grid-cols-3 gap-1.5">
                                <button type="button" data-sn-mode="pre" ${!s.hasPreImg ? 'disabled' : ''} class="py-1.5 px-2 rounded text-[11px] font-bold border ${!s.hasPreImg ? 'opacity-40 cursor-not-allowed' : ''}">${esc(tx.snapPre)}</button>
                                <button type="button" data-sn-mode="post" ${!s.hasPostImg ? 'disabled' : ''} class="py-1.5 px-2 rounded text-[11px] font-bold border ${!s.hasPostImg ? 'opacity-40 cursor-not-allowed' : ''}">${esc(tx.snapPost)}</button>
                                <button type="button" data-sn-mode="both" ${!(s.hasPreImg && s.hasPostImg) ? 'disabled' : ''} class="py-1.5 px-2 rounded text-[11px] font-bold border ${!(s.hasPreImg && s.hasPostImg) ? 'opacity-40 cursor-not-allowed' : ''}">${esc(tx.snapBoth)}</button>
                            </div>
                        </div>
                        <div class="space-y-1.5 bg-gray-800/60 border border-gray-700 rounded-lg p-2.5">
                            <label class="flex items-center gap-2 cursor-pointer select-none"><input type="checkbox" id="sp-sn-anon" checked class="accent-emerald-500 w-3.5 h-3.5"><span>${esc(tx.snapAnon)}</span></label>
                            <label class="flex items-center gap-2 cursor-pointer select-none"><input type="checkbox" id="sp-sn-table" checked class="accent-sky-500 w-3.5 h-3.5"><span>${esc(tx.snapTable)}</span></label>
                            <label class="flex items-center gap-2 cursor-pointer select-none"><input type="checkbox" id="sp-sn-brand" checked class="accent-sky-500 w-3.5 h-3.5"><span>${esc(tx.snapBrand)}</span></label>
                        </div>
                        <div class="bg-black border border-gray-800 rounded-lg p-2 flex items-center justify-center min-h-[180px]">
                            <img id="sp-sn-preview" src="" alt="Preview" class="max-h-[38vh] max-w-full object-contain rounded">
                        </div>
                        <div id="sp-sn-status" class="text-[10px] text-emerald-300 min-h-[14px]"></div>
                    </div>
                    <div class="bg-gray-950 px-4 py-3 border-t border-gray-800 flex justify-end gap-2">
                        <button type="button" id="sp-sn-save" class="w-full bg-sky-600 hover:bg-sky-500 text-white font-bold py-2.5 px-4 rounded-lg text-xs">${esc(tx.snapSave)}</button>
                    </div>
                </div>
            `;

            modal.addEventListener('click', () => modal.remove());
            document.body.appendChild(modal);

            let curMode = defaultMode;
            let lastCanvas = null;

            const refreshSnap = () => {
                modal.querySelectorAll('[data-sn-mode]').forEach(b => {
                    const active = b.getAttribute('data-sn-mode') === curMode;
                    b.className = active
                        ? 'py-1.5 px-2 rounded text-[11px] font-bold border bg-sky-600 text-white border-sky-400'
                        : 'py-1.5 px-2 rounded text-[11px] font-semibold border bg-gray-800 text-gray-300 border-gray-700 ' + (b.disabled ? 'opacity-40 cursor-not-allowed' : 'hover:bg-gray-700');
                });
                lastCanvas = buildCleanSnapshotCanvas({
                    mode: curMode,
                    anon: document.getElementById('sp-sn-anon').checked,
                    showTable: document.getElementById('sp-sn-table').checked,
                    showBrand: document.getElementById('sp-sn-brand').checked
                });
                if (lastCanvas) {
                    document.getElementById('sp-sn-preview').src = lastCanvas.toDataURL('image/jpeg', 0.88);
                }
            };

            modal.querySelectorAll('[data-sn-mode]').forEach(b => {
                b.onclick = () => { if (!b.disabled) { curMode = b.getAttribute('data-sn-mode'); refreshSnap(); } };
            });
            ['sp-sn-anon', 'sp-sn-table', 'sp-sn-brand'].forEach(id => {
                document.getElementById(id).onchange = refreshSnap;
            });
            document.getElementById('sp-sn-close').onclick = () => modal.remove();

            document.getElementById('sp-sn-save').onclick = () => {
                if (!lastCanvas) return;
                const anon = document.getElementById('sp-sn-anon').checked;
                const filename = `SpinePlan_${anon ? 'Clean' : 'Case'}_${curMode.toUpperCase()}_${new Date().toISOString().slice(0, 10)}.png`;
                lastCanvas.toBlob(async (blob) => {
                    if (!blob) return;
                    if (isMobile() && navigator.share) {
                        try {
                            const file = new File([blob], filename, { type: 'image/png' });
                            if (!navigator.canShare || navigator.canShare({ files: [file] })) {
                                await navigator.share({ title: filename, files: [file] });
                                document.getElementById('sp-sn-status').innerText = tx.snapSaved;
                                return;
                            }
                        } catch (e) {
                            if (e && e.name === 'AbortError') return;
                        }
                    }
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = filename;
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    setTimeout(() => URL.revokeObjectURL(url), 10000);
                    document.getElementById('sp-sn-status').innerText = tx.snapSaved;
                }, 'image/png');
            };

            refreshSnap();
        }

        // ====================================================================
        // MEJORA #8: SINCRONIZACIÓN DE PERFIL CON CASA COMERCIAL + INYECCIÓN EN SAVE MODAL
        // ====================================================================
        function syncCommercialProfile() {
            const modal = document.getElementById('sp-commercial-modal');
            if (!modal || modal.classList.contains('hidden')) return;
            const savedSurgeon = localStorage.getItem('sp_surgeon') || '';
            const savedClinic = localStorage.getItem('sp_clinic') || '';
            const docEl = document.getElementById('cc-surgeon');
            const hospEl = document.getElementById('cc-hospital');
            if (docEl && !docEl.value && savedSurgeon) docEl.value = savedSurgeon;
            if (hospEl && !hospEl.value && savedClinic) hospEl.value = savedClinic;
        }

        function injectSaveModalUtilities() {
            const tx = L();
            const saveModal = document.getElementById('save-modal');
            if (!saveModal) return;
            const container = saveModal.querySelector('.space-y-3') || saveModal.firstElementChild;
            if (!container) return;

            let btnSnap = document.getElementById('sp-util-snap-btn');
            if (!btnSnap) {
                btnSnap = document.createElement('button');
                btnSnap.id = 'sp-util-snap-btn';
                btnSnap.type = 'button';
                btnSnap.className = 'w-full mt-2 bg-sky-700/90 hover:bg-sky-600 text-white font-bold py-2.5 px-3 rounded-lg text-xs transition-colors border border-sky-400/50 flex items-center justify-center gap-1.5';
                btnSnap.onclick = function(e) {
                    e.preventDefault(); e.stopPropagation();
                    if (typeof closeSaveModal === 'function') closeSaveModal();
                    openCleanSnapshotModal();
                };
                container.appendChild(btnSnap);
            }
            btnSnap.innerText = tx.btnSnap;

            let btnExcel = document.getElementById('sp-util-excel-btn');
            if (!btnExcel) {
                btnExcel = document.createElement('button');
                btnExcel.id = 'sp-util-excel-btn';
                btnExcel.type = 'button';
                btnExcel.className = 'w-full mt-2 bg-teal-700/90 hover:bg-teal-600 text-white font-bold py-2.5 px-3 rounded-lg text-xs transition-colors border border-teal-400/50 flex items-center justify-center gap-1.5';
                btnExcel.onclick = function(e) {
                    e.preventDefault(); e.stopPropagation();
                    if (typeof closeSaveModal === 'function') closeSaveModal();
                    openExcelExportModal();
                };
                container.appendChild(btnExcel);
            }
            btnExcel.innerText = tx.btnExcel;
        }

        document.addEventListener('click', () => {
            setTimeout(() => {
                injectSaveModalUtilities();
                syncCommercialProfile();
            }, 140);
        });
        document.addEventListener('change', () => setTimeout(injectSaveModalUtilities, 80));
        document.addEventListener('sp-lang-sync', injectSaveModalUtilities);
        document.addEventListener('spineplan-lang-changed', injectSaveModalUtilities);
        window.addEventListener('load', () => {
            injectSaveModalUtilities();
            setTimeout(injectSaveModalUtilities, 600);
        });
        injectSaveModalUtilities();
    } catch (err) {
        console.warn('Módulo utilidades_pro:', err);
    }
})();
