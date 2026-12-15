// ============================================================================
// MÓDULO INDEPENDIENTE V1 (investigacion_pro.js):
// 1) EXPORTACIÓN MASIVA DE TODA LA BÓVEDA A EXCEL / SPSS (Una fila por caso)
//    - Recorre IndexedDB + localStorage (solo lectura, 100% local en navegador)
//    - Opción de incluir también el caso abierto actualmente en pantalla
//    - Anonimización automática activada por defecto (Caso_001, Caso_002...)
//    - Exporta Pre-Op, Post-Op, Deltas, Roussouly, GAP Score, Osteotomías,
//      Tornillos, ASC-R, Cajas Intersomáticas, Placa ACDF, Cobb Coronal y Rotación Axial
//    - Descarga directa en .CSV (SPSS / R / Excel) y .XLS (Excel con formato)
// 2) PLANTILLAS DE CAPTURA HD PARA CONGRESOS Y REDES (16:9 · 9:16 · 4:5 · 1:1)
//    - Genera imágenes listas para ponencias científicas (1920×1080) o educación
//      médica en Instagram/TikTok (1080×1920, 1080×1350, 1080×1080)
//    - Modo Vista Actual o Comparativa Pre-Op vs Post-Op + Anonimización + Barra de datos
// ============================================================================

(function() {
    try {
        const KNOWN_DB_CANDIDATES = [
            'SpinePlanDB', 'SpinePlanMobileDB', 'SpinePlanStudiesDB', 'SpinePlanVaultDB',
            'SpinePlanStorage', 'spineplan_db', 'spineplan_studies', 'SpinePlanLocalDB'
        ];

        const I18N_INV = {
            es: {
                btnTop: '📊 Series / HD',
                btnTopTip: 'Exportar serie masiva a Excel/SPSS y Capturas HD (16:9 / 9:16 / 4:5)',
                btnSaveModal: '📊 Serie Excel/SPSS y Capturas HD (16:9 • 9:16)',
                modalTitle: '📊 Investigación (Excel / SPSS) y Capturas HD',
                modalSub: 'Exportación masiva anonimizada de toda la bóveda + plantillas para congresos y redes',
                tabExcel: '📗 Serie Excel / SPSS',
                tabMedia: '🎬 Capturas HD (16:9 • 9:16 • 4:5)',
                scanBtn: '🔄 Actualizar bóveda',
                incCurLbl: 'Incluir caso abierto en pantalla',
                anonSeriesLbl: 'Anonimizar pacientes (Caso_001...)',
                sepLbl: 'Separador CSV:',
                btnCsv: '⬇️ Descargar CSV (SPSS / R)',
                btnXls: '📗 Descargar Excel (.xls)',
                noCases: 'No se detectaron casos guardados en la bóveda ni un estudio medido en pantalla.',
                casesFound: 'caso(s) listos para exportar',
                // Capturas HD
                fmtLbl: 'Formato:',
                modeSingle: 'Vista Actual',
                modeCompare: 'Pre-Op vs Post-Op',
                anonCapLbl: 'Anonimizar (sin nombre)',
                metricsBarLbl: 'Mostrar barra de ángulos clave',
                surgeonSigLbl: 'Firma del cirujano',
                titlePh: 'Título opcional (Ej. Escoliosis Idiopática • Corrección Sagital)',
                btnDlPng: '📸 Guardar / Compartir Imagen HD (.png)',
                noImgYet: 'Carga primero una radiografía en el visor para generar la captura HD.',
                dlOk: '✅ Archivo generado correctamente.'
            },
            en: {
                btnTop: '📊 Series / HD',
                btnTopTip: 'Bulk Excel/SPSS vault export & HD templates (16:9 / 9:16 / 4:5)',
                btnSaveModal: '📊 Bulk Excel/SPSS & HD Captures (16:9 • 9:16)',
                modalTitle: '📊 Research (Excel / SPSS) & HD Captures',
                modalSub: 'Anonymized bulk export of all vault studies + presentation & social templates',
                tabExcel: '📗 Bulk Excel / SPSS',
                tabMedia: '🎬 HD Captures (16:9 • 9:16 • 4:5)',
                scanBtn: '🔄 Rescan vault',
                incCurLbl: 'Include current active study',
                anonSeriesLbl: 'Anonymize patients (Case_001...)',
                sepLbl: 'CSV delimiter:',
                btnCsv: '⬇️ Download CSV (SPSS / R)',
                btnXls: '📗 Download Excel (.xls)',
                noCases: 'No saved studies were found in local vault or on screen.',
                casesFound: 'case(s) ready to export',
                fmtLbl: 'Aspect Ratio:',
                modeSingle: 'Current View',
                modeCompare: 'Pre-Op vs Post-Op',
                anonCapLbl: 'Anonymize (hide name)',
                metricsBarLbl: 'Show key angles bar',
                surgeonSigLbl: 'Surgeon signature',
                titlePh: 'Optional slide title (e.g., Adolescent Idiopathic Scoliosis)',
                btnDlPng: '📸 Save / Share HD Image (.png)',
                noImgYet: 'Load an X-Ray in the viewer first to build the HD capture.',
                dlOk: '✅ File generated successfully.'
            }
        };

        const FORMAT_SPECS = {
            '16:9': { w: 1920, h: 1080, labelEs: '16:9 Ponencia', labelEn: '16:9 Slide' },
            '9:16': { w: 1080, h: 1920, labelEs: '9:16 Reels/TikTok', labelEn: '9:16 Vertical' },
            '4:5':  { w: 1080, h: 1350, labelEs: '4:5 Post IG', labelEn: '4:5 IG Post' },
            '1:1':  { w: 1080, h: 1080, labelEs: '1:1 Cuadrado', labelEn: '1:1 Square' }
        };

        const state = {
            activeTab: 'excel',   // 'excel' | 'media'
            includeCurrent: true,
            anonymizeSeries: true,
            csvSep: ',',          // ',' | ';'
            capFormat: '16:9',
            capMode: 'auto',      // 'single' | 'compare'
            capAnon: true,
            capMetrics: true,
            capSurgeon: true,
            capTitle: '',
            cachedRows: []
        };

        function getLang() {
            try {
                if (typeof currentLang === 'string') return currentLang.toLowerCase().startsWith('es') ? 'es' : 'en';
                if (window.__spLang === 'es' || window.__spLang === 'en') return window.__spLang;
            } catch (e) {}
            return 'en';
        }

        function L() { return I18N_INV[getLang()]; }

        function esc(s) {
            return String(s ?? '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;');
        }

        function isMobile() {
            return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
                   (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        }

        function parseNum(v) {
            if (v === undefined || v === null || v === '') return null;
            if (typeof v === 'number') return isFinite(v) ? v : null;
            const m = String(v).replace(',', '.').match(/-?\d+(\.\d+)?/);
            return m ? parseFloat(m[0]) : null;
        }

        function round1(v) {
            return (v === null || v === undefined || !isFinite(v)) ? '' : Math.round(v * 10) / 10;
        }

        // ====================================================================
        // 1. MOTOR DE EXTRACCIÓN CLÍNICA DE CUALQUIER CASO GUARDADO EN BÓVEDA
        // ====================================================================
        function computeRoussoulyAndGapSimple(res, ageVal) {
            if (!res) return { roussouly: '', gap: '' };
            const pi = parseNum(res['PI']);
            const ss = parseNum(res['SS']);
            const ll = parseNum(res['L1-S1']);
            const l4s1 = parseNum(res['L4-S1']);
            const gt = parseNum(res['GT']);

            let roussouly = '';
            if (pi !== null) {
                if (pi < 45) roussouly = (ss !== null && ss >= 35) ? 'Tipo_3_Antevertido' : 'Tipo_1_o_2';
                else if (pi <= 60) roussouly = 'Tipo_3';
                else roussouly = 'Tipo_4';
            }

            let gap = '';
            if (pi !== null && ss !== null && ll !== null && l4s1 !== null && gt !== null) {
                const rpv = ss - (pi * 0.59 + 9);
                const rpvPts = rpv < -15 ? 3 : (rpv < -7 ? 2 : (rpv <= 5 ? 0 : 1));
                const rll = ll - (pi * 0.62 + 29);
                const rllPts = rll < -25 ? 3 : (rll < -14 ? 2 : (rll <= 11 ? 0 : 3));
                const ldi = ll !== 0 ? (l4s1 / ll) * 100 : 0;
                const ldiPts = ldi < 40 ? 2 : (ldi < 50 ? 1 : (ldi <= 80 ? 0 : 3));
                const rsa = gt - (pi * 0.48 - 15);
                const rsaPts = rsa > 18 ? 3 : (rsa > 10 ? 1 : (rsa >= -7 ? 0 : 1));
                const ageN = parseInt(String(ageVal || '').replace(/\D/g, ''), 10);
                const agePts = (isFinite(ageN) && ageN >= 60) ? 1 : 0;
                gap = rpvPts + rllPts + ldiPts + rsaPts + agePts;
            }
            return { roussouly, gap };
        }

        function computeCobb4(pts) {
            if (!Array.isArray(pts) || pts.length < 4) return null;
            const a1 = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
            const a2 = Math.atan2(pts[3].y - pts[2].y, pts[3].x - pts[2].x);
            let deg = Math.abs(((a1 - a2) * 180) / Math.PI);
            while (deg > 180) deg -= 180;
            if (deg > 90) deg = 180 - deg;
            return Math.round(deg * 10) / 10;
        }

        function computeAxialFromItem(m) {
            if (!m || !Array.isArray(m.points) || m.points.length < 3) return null;
            const pL = m.points[0].x <= m.points[1].x ? m.points[0] : m.points[1];
            const pR = m.points[0].x <= m.points[1].x ? m.points[1] : m.points[0];
            const pP = m.points[2];
            const W = Math.hypot(pR.x - pL.x, pR.y - pL.y);
            if (W < 2) return null;
            const d = (pP.x - pL.x) * ((pR.x - pL.x) / W) + (pP.y - pL.y) * ((pR.y - pL.y) / W);
            const rL = Math.max(0.02, Math.min(0.98, d / W));
            const orig = (m.originSide === 'left' || m.originSide === 'right') ? m.originSide : (rL <= 0.5 ? 'left' : 'right');
            const rEff = orig === 'left' ? rL : (1 - rL);
            const degAbs = Math.round(Math.min(55, Math.max(0, (Math.asin(Math.min(0.96, Math.max(0, rEff - 0.17) / 0.61)) * 180) / Math.PI)));
            let g = '0';
            if (rEff > 0.54) g = 'IV';
            else if (rEff > 0.44) g = 'III';
            else if (rEff > 0.30) g = 'II';
            else if (rEff > 0.205) g = 'I';
            return { level: m.level || '', degAbs, grade: g };
        }

        function extractStageMetrics(stageObj, ageVal) {
            const res = (stageObj && typeof stageObj.results === 'object' && stageObj.results) ? stageObj.results : {};
            const meas = (stageObj && Array.isArray(stageObj.measurements)) ? stageObj.measurements : [];
            const cmPerPx = (stageObj && stageObj.cmPerPx > 0) ? stageObj.cmPerPx : null;

            const pi = parseNum(res['PI']);
            const pt = parseNum(res['PT']);
            const ss = parseNum(res['SS']);
            const ll = parseNum(res['L1-S1']);
            const l4s1 = parseNum(res['L4-S1']);
            const l1pa = parseNum(res['L1-PA']);
            const t4pa = parseNum(res['T4-PA']);
            const mis = (t4pa !== null && l1pa !== null) ? round1(t4pa - l1pa) : '';
            const c2t = parseNum(res['C2 Tilt']);
            const gt = parseNum(res['GT']);
            const sva = parseNum(res['SVA']);
            const csva = parseNum(res['cSVA']);
            let c2c7 = parseNum(res['C2-C7']);

            // Buscar métricas extra en measurements
            let cobbCor = null;
            let apexRot = null;
            let t1Slope = null;
            let c0c2 = null;
            let plumbCm = null;
            let ostCount = 0;
            let ostDegTotal = 0;
            let postScrews = 0;
            let ascrLevels = 0;
            let ascrScrews = 0;
            const cagesDesc = [];
            let acdfPlateLvls = 0;

            meas.forEach(m => {
                if (!m) return;
                if ((m.type === 'cobb_coronal' || m.type === 'cor_cobb_ap') && Array.isArray(m.points) && m.points.length === 4) {
                    const d = computeCobb4(m.points);
                    if (d !== null && (cobbCor === null || d > cobbCor)) cobbCor = d;
                }
                if (m.type === 'axial_rot') {
                    const r = computeAxialFromItem(m);
                    if (r && (!apexRot || r.degAbs > apexRot.degAbs)) apexRot = r;
                }
                if (m.type === 'cerv_t1s' && Array.isArray(m.points) && m.points.length === 2) {
                    const dx = Math.abs(m.points[1].x - m.points[0].x), dy = Math.abs(m.points[1].y - m.points[0].y);
                    if (Math.hypot(dx, dy) > 2) t1Slope = round1((Math.atan2(dy, dx) * 180) / Math.PI);
                }
                if (m.type === 'cerv_cl' && c2c7 === null && Array.isArray(m.points) && m.points.length === 4) {
                    c2c7 = computeCobb4(m.points);
                }
                if (m.type === 'cerv_c0c2' && Array.isArray(m.points) && m.points.length === 4) {
                    c0c2 = computeCobb4(m.points);
                }
                if (m.type === 'cor_plumb' && Array.isArray(m.points) && m.points.length >= 2) {
                    const dx = Math.abs(m.points[0].x - m.points[1].x);
                    plumbCm = cmPerPx ? round1(dx * cmPerPx) : Math.round(dx);
                }
                if (m.type === 'osteotomy' && Array.isArray(m.points) && m.points.length === 3) {
                    ostCount++;
                    if (typeof m.angle === 'number') ostDegTotal += Math.round(m.angle);
                }
                if (m.type === 'rod' && Array.isArray(m.points) && m.points.length >= 2) {
                    if (m.subType === 'vbt_ap' || m.subType === 'vbt_lat') {
                        ascrLevels += m.points.length;
                        for (let i = 0; i < m.points.length; i++) {
                            const p = (m.screwProps && m.screwProps[i]) ? m.screwProps[i] : null;
                            ascrScrews += (p && (p.count === 1 || p.count === 2)) ? p.count : (m.vbtDefaultCount || 2);
                        }
                    } else {
                        postScrews += m.points.length;
                    }
                }
                if (m.type === 'cage') {
                    cagesDesc.push(`${m.approach || 'Cage'}_${m.level || ''}_${m.angleDeg || 0}deg`);
                }
                if (m.type === 'cerv_plate') {
                    acdfPlateLvls += (Number(m.levels) || 1);
                }
            });

            const { roussouly, gap } = computeRoussoulyAndGapSimple(res, ageVal);

            return {
                pi: round1(pi), pt: round1(pt), ss: round1(ss),
                ll: round1(ll), l4s1: round1(l4s1), l1pa: round1(l1pa), t4pa: round1(t4pa),
                mis, c2t: round1(c2t), gt: round1(gt), sva: round1(sva), csva: round1(csva),
                c2c7: round1(c2c7), t1Slope: t1Slope ?? '', c0c2: c0c2 ?? '',
                roussouly, gap,
                cobbCor: cobbCor ?? '', plumbCm: plumbCm ?? '',
                rotLvl: apexRot ? apexRot.level : '',
                rotDeg: apexRot ? apexRot.degAbs : '',
                rotNM:  apexRot ? apexRot.grade : '',
                ostCount, ostDegTotal, postScrews, ascrLevels, ascrScrews,
                cagesCount: cagesDesc.length,
                cagesDetail: cagesDesc.join('; '),
                acdfPlateLvls,
                hasAnyData: (meas.length > 0 || Object.keys(res).length > 0)
            };
        }

        function normalizeVaultRecordToCase(rawRec) {
            if (!rawRec || typeof rawRec !== 'object') return null;

            // Desenvolver posibles wrappers ({ data: {...} }, { study: {...} }, { payload: {...} })
            let obj = rawRec;
            if (obj.data && typeof obj.data === 'object' && (obj.data.pre || obj.data.post || obj.data.stageData || obj.data.measurements)) {
                obj = { ...obj, ...obj.data };
            } else if (obj.study && typeof obj.study === 'object') {
                obj = { ...obj, ...obj.study };
            }

            const pat = obj.patient || obj.patientData || obj.patientInfo || {};
            const patName = (pat.name || pat.nombre || obj.patientName || obj.name || '').toString().trim();
            const patId   = (pat.id || pat.cedula || pat.hc || obj.patientId || '').toString().trim();
            const patAge  = (pat.age || pat.edad || obj.patientAge || obj.age || '').toString().trim();

            const tsVal = obj.updatedAt || obj.savedAt || obj.ts || obj.timestamp || obj.date || '';
            let dateIso = '';
            if (tsVal) {
                const d = new Date(tsVal);
                if (!isNaN(d.getTime())) dateIso = d.toISOString().slice(0, 10);
                else if (typeof tsVal === 'string') dateIso = tsVal.slice(0, 10);
            }

            let preObj = null, postObj = null;
            if (obj.stageData && typeof obj.stageData === 'object') {
                preObj = obj.stageData.pre || null;
                postObj = obj.stageData.post || null;
            } else if (obj.pre || obj.post) {
                preObj = obj.pre || null;
                postObj = obj.post || null;
            } else if (Array.isArray(obj.measurements) || (obj.results && typeof obj.results === 'object')) {
                preObj = { measurements: obj.measurements || [], results: obj.results || {}, cmPerPx: obj.cmPerPx || null };
            }

            if (!preObj && !postObj) return null;

            const preM  = extractStageMetrics(preObj, patAge);
            const postM = extractStageMetrics(postObj, patAge);
            if (!preM.hasAnyData && !postM.hasAnyData) return null;

            const diff = (a, b) => (a !== '' && b !== '' && isFinite(a) && isFinite(b)) ? round1(Number(b) - Number(a)) : '';

            return {
                _uid: String(obj.id || obj.key || `${patName}_${dateIso}_${preM.pi}_${preM.ll}`),
                patName, patId, patAge, dateIso,
                pre: preM,
                post: postM,
                deltaLL: diff(preM.ll, postM.ll),
                deltaL4S1: diff(preM.l4s1, postM.l4s1),
                deltaT4PA: diff(preM.t4pa, postM.t4pa),
                deltaSVA: diff(preM.sva, postM.sva),
                deltaCobb: diff(preM.cobbCor, postM.cobbCor)
            };
        }

        function openExistingDBReadOnly(name) {
            return new Promise((resolve) => {
                let done = false;
                try {
                    const req = indexedDB.open(name);
                    req.onupgradeneeded = (e) => {
                        if (e.oldVersion === 0) { try { e.target.transaction.abort(); } catch (err) {} }
                    };
                    req.onsuccess = () => {
                        done = true;
                        const db = req.result;
                        if (!db.objectStoreNames.length) { db.close(); resolve(null); }
                        else resolve(db);
                    };
                    req.onerror = () => resolve(null);
                    req.onblocked = () => { if (!done) resolve(null); };
                } catch (e) { resolve(null); }
            });
        }

        async function scanAllVaultCases(includeCurrentActive) {
            const found = [];
            const seenUids = new Set();

            const pushIfValid = (raw) => {
                const c = normalizeVaultRecordToCase(raw);
                if (!c) return;
                if (seenUids.has(c._uid)) return;
                seenUids.add(c._uid);
                found.push(c);
            };

            // 1. Caso activo actual en pantalla (opcional)
            if (includeCurrentActive) {
                const curSt = (typeof currentStage === 'string') ? currentStage : 'pre';
                const preS = (curSt === 'pre')
                    ? { measurements: (typeof measurements !== 'undefined' ? measurements : []), results: window.currentResults || {}, cmPerPx: window.cmPerPx || null }
                    : ((typeof stageData !== 'undefined' && stageData && stageData.pre) || null);
                const postS = (curSt === 'post')
                    ? { measurements: (typeof measurements !== 'undefined' ? measurements : []), results: window.currentResults || {}, cmPerPx: window.cmPerPx || null }
                    : ((typeof stageData !== 'undefined' && stageData && stageData.post) || null);
                const patC = window._spPatientCache || {};
                pushIfValid({
                    id: '__CURRENT_ACTIVE__',
                    patient: patC,
                    date: new Date().toISOString().slice(0, 10),
                    pre: preS,
                    post: postS
                });
            }

            // 2. IndexedDB (excluyendo autosave para no duplicar el borrador temporal)
            const dbNames = new Set(KNOWN_DB_CANDIDATES);
            try {
                if (indexedDB && typeof indexedDB.databases === 'function') {
                    const list = await indexedDB.databases();
                    (list || []).forEach(info => {
                        if (info && info.name && info.name !== 'SpinePlanAutosaveDB') dbNames.add(info.name);
                    });
                }
            } catch (e) {}

            for (const name of dbNames) {
                if (name === 'SpinePlanAutosaveDB') continue;
                const db = await openExistingDBReadOnly(name);
                if (!db) continue;
                for (const stName of Array.from(db.objectStoreNames)) {
                    await new Promise((resolve) => {
                        try {
                            const tx = db.transaction(stName, 'readonly');
                            const req = tx.objectStore(stName).openCursor();
                            req.onsuccess = (e) => {
                                const cur = e.target.result;
                                if (cur) {
                                    pushIfValid(cur.value);
                                    cur.continue();
                                } else resolve();
                            };
                            req.onerror = () => resolve();
                        } catch (e) { resolve(); }
                    });
                }
                db.close();
            }

            // 3. localStorage (si existiera alguna lista JSON de estudios guardados ahí)
            try {
                for (let i = 0; i < localStorage.length; i++) {
                    const k = localStorage.key(i);
                    if (!k || k === 'sp_surgeon' || k === 'sp_clinic' || k === 'sp_clinic_logo' || k === 'sp_cor_bending_v1') continue;
                    const low = k.toLowerCase();
                    if (/study|estudio|vault|spineplan|cases/.test(low)) {
                        try {
                            const parsed = JSON.parse(localStorage.getItem(k) || 'null');
                            if (Array.isArray(parsed)) parsed.forEach(pushIfValid);
                            else if (parsed && typeof parsed === 'object') pushIfValid(parsed);
                        } catch (e) {}
                    }
                }
            } catch (e) {}

            return found;
        }

        const EXPORT_COLUMNS = [
            { k: 'Caso_ID',            get: (c, i, anon) => anon ? `Caso_${String(i + 1).padStart(3, '0')}` : (c.patName || `Caso_${String(i + 1).padStart(3, '0')}`) },
            { k: 'ID_HC',              get: (c, i, anon) => anon ? '' : (c.patId || '') },
            { k: 'Edad',               get: (c) => c.patAge || '' },
            { k: 'Fecha',              get: (c) => c.dateIso || '' },
            { k: 'Pre_PI',             get: (c) => c.pre.pi },
            { k: 'Pre_PT',             get: (c) => c.pre.pt },
            { k: 'Pre_SS',             get: (c) => c.pre.ss },
            { k: 'Pre_L1_S1',          get: (c) => c.pre.ll },
            { k: 'Pre_L4_S1',          get: (c) => c.pre.l4s1 },
            { k: 'Pre_L1_PA',          get: (c) => c.pre.l1pa },
            { k: 'Pre_T4_PA',          get: (c) => c.pre.t4pa },
            { k: 'Pre_Mismatch_T4_L1', get: (c) => c.pre.mis },
            { k: 'Pre_C2_Tilt',        get: (c) => c.pre.c2t },
            { k: 'Pre_GT',             get: (c) => c.pre.gt },
            { k: 'Pre_SVA',            get: (c) => c.pre.sva },
            { k: 'Pre_cSVA',           get: (c) => c.pre.csva },
            { k: 'Pre_C2_C7',          get: (c) => c.pre.c2c7 },
            { k: 'Pre_T1_Slope',       get: (c) => c.pre.t1Slope },
            { k: 'Pre_C0_C2',          get: (c) => c.pre.c0c2 },
            { k: 'Pre_Roussouly',      get: (c) => c.pre.roussouly },
            { k: 'Pre_GAP',            get: (c) => c.pre.gap },
            { k: 'Pre_Cobb_Coronal',   get: (c) => c.pre.cobbCor },
            { k: 'Pre_Plomada_Cor',    get: (c) => c.pre.plumbCm },
            { k: 'Pre_Rot_Apice_Niv',  get: (c) => c.pre.rotLvl },
            { k: 'Pre_Rot_Apice_Deg',  get: (c) => c.pre.rotDeg },
            { k: 'Pre_Rot_NashMoe',    get: (c) => c.pre.rotNM },
            { k: 'Post_PI',            get: (c) => c.post.pi },
            { k: 'Post_PT',            get: (c) => c.post.pt },
            { k: 'Post_SS',            get: (c) => c.post.ss },
            { k: 'Post_L1_S1',         get: (c) => c.post.ll },
            { k: 'Post_L4_S1',         get: (c) => c.post.l4s1 },
            { k: 'Post_L1_PA',         get: (c) => c.post.l1pa },
            { k: 'Post_T4_PA',         get: (c) => c.post.t4pa },
            { k: 'Post_Mismatch_T4_L1',get: (c) => c.post.mis },
            { k: 'Post_GT',            get: (c) => c.post.gt },
            { k: 'Post_SVA',           get: (c) => c.post.sva },
            { k: 'Post_GAP',           get: (c) => c.post.gap },
            { k: 'Post_Cobb_Coronal',  get: (c) => c.post.cobbCor },
            { k: 'Post_Rot_Apice_Niv', get: (c) => c.post.rotLvl },
            { k: 'Post_Rot_Apice_Deg', get: (c) => c.post.rotDeg },
            { k: 'Delta_L1_S1',        get: (c) => c.deltaLL },
            { k: 'Delta_L4_S1',        get: (c) => c.deltaL4S1 },
            { k: 'Delta_T4_PA',        get: (c) => c.deltaT4PA },
            { k: 'Delta_SVA',          get: (c) => c.deltaSVA },
            { k: 'Delta_Cobb_Coronal', get: (c) => c.deltaCobb },
            { k: 'Osteotomias_N',      get: (c) => c.pre.ostCount || c.post.ostCount || 0 },
            { k: 'Osteotomias_Deg',    get: (c) => c.pre.ostDegTotal || c.post.ostDegTotal || 0 },
            { k: 'Tornillos_Post',     get: (c) => c.post.postScrews || c.pre.postScrews || 0 },
            { k: 'ASCR_Niveles',       get: (c) => c.post.ascrLevels || c.pre.ascrLevels || 0 },
            { k: 'ASCR_Tornillos',     get: (c) => c.post.ascrScrews || c.pre.ascrScrews || 0 },
            { k: 'Cajas_N',            get: (c) => c.post.cagesCount || c.pre.cagesCount || 0 },
            { k: 'Cajas_Detalle',      get: (c) => c.post.cagesDetail || c.pre.cagesDetail || '' },
            { k: 'Placa_ACDF_Niv',     get: (c) => c.post.acdfPlateLvls || c.pre.acdfPlateLvls || 0 }
        ];

        function triggerBlobDownload(blob, filename) {
            if (isMobile() && navigator.share) {
                try {
                    const file = new File([blob], filename, { type: blob.type });
                    if (!navigator.canShare || navigator.canShare({ files: [file] })) {
                        navigator.share({ title: filename, files: [file] }).catch(() => {});
                        return;
                    }
                } catch (e) {}
            }
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 10000);
        }

        function exportSeriesAsCSV(cases, anon, sep) {
            const q = (v) => {
                const s = String(v ?? '');
                if (s.includes(sep) || s.includes('"') || s.includes('\n')) return `"${s.replace(/"/g, '""')}"`;
                return s;
            };
            const header = EXPORT_COLUMNS.map(col => q(col.k)).join(sep);
            const lines = cases.map((c, idx) => EXPORT_COLUMNS.map(col => q(col.get(c, idx, anon))).join(sep));
            const csv = '\uFEFF' + [header, ...lines].join('\r\n');
            const fname = `SpinePlan_Serie_SPSS_${new Date().toISOString().slice(0, 10)}.csv`;
            triggerBlobDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), fname);
        }

        function exportSeriesAsXLS(cases, anon) {
            const ths = EXPORT_COLUMNS.map(col => `<th style="background:#0f172a;color:#ffffff;font-weight:bold;border:1px solid #cbd5e1;padding:4px 6px;">${esc(col.k)}</th>`).join('');
            const trs = cases.map((c, idx) => {
                const tds = EXPORT_COLUMNS.map(col => `<td style="border:1px solid #cbd5e1;padding:4px 6px;">${esc(col.get(c, idx, anon))}</td>`).join('');
                return `<tr>${tds}</tr>`;
            }).join('');
            const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body><table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></body></html>`;
            const fname = `SpinePlan_Serie_Excel_${new Date().toISOString().slice(0, 10)}.xls`;
            triggerBlobDownload(new Blob(['\uFEFF', html], { type: 'application/vnd.ms-excel;charset=utf-8' }), fname);
        }

        // ====================================================================
        // 2. MOTOR DE CAPTURAS HD POR FORMATO (16:9 · 9:16 · 4:5 · 1:1)
        // ====================================================================
        function renderStageCleanOffscreen(stageKey) {
            const cur = (typeof currentStage === 'string') ? currentStage : 'pre';
            const st = (typeof stageData !== 'undefined' && stageData) ? stageData : { pre: {}, post: {} };
            const sData = (stageKey === cur)
                ? { bgImage, measurements, gazeDirection, cmPerPx: window.cmPerPx, ostSimActive: window.ostSimActive }
                : st[stageKey];
            if (!sData || !sData.bgImage) return null;
            const c = document.createElement('canvas');
            c.width = sData.bgImage.naturalWidth || sData.bgImage.width;
            c.height = sData.bgImage.naturalHeight || sData.bgImage.height;
            const oCtx = c.getContext('2d');
            if (typeof renderStageOnContext === 'function') renderStageOnContext(oCtx, sData, 0, 0, 1);
            else oCtx.drawImage(sData.bgImage, 0, 0);
            return c;
        }

        function buildFormattedCaptureCanvas() {
            const spec = FORMAT_SPECS[state.capFormat] || FORMAT_SPECS['16:9'];
            const W = spec.w, H = spec.h;
            const isVertical = H > W;
            const isEs = getLang() === 'es';

            const preC = renderStageCleanOffscreen('pre');
            const postC = renderStageCleanOffscreen('post');
            if (!preC && !postC) return null;

            const curKey = (typeof currentStage === 'string') ? currentStage : 'pre';
            const wantDual = (state.capMode === 'compare' && preC && postC);

            const out = document.createElement('canvas');
            out.width = W;
            out.height = H;
            const g = out.getContext('2d');

            // Fondo clínico oscuro elegante con degradado sutil
            const bgGrad = g.createLinearGradient(0, 0, 0, H);
            bgGrad.addColorStop(0, '#040814');
            bgGrad.addColorStop(1, '#0b1222');
            g.fillStyle = bgGrad;
            g.fillRect(0, 0, W, H);

            const pad = Math.round(Math.min(W, H) * 0.036);
            const hdrH = Math.round(H * (isVertical ? 0.068 : 0.088));
            const footH = Math.round(H * (state.capMetrics ? (isVertical ? 0.095 : 0.105) : 0.055));

            // Cabecera
            g.fillStyle = 'rgba(15, 23, 42, 0.90)';
            g.fillRect(0, 0, W, hdrH);
            g.fillStyle = '#0ea5e9';
            g.fillRect(0, hdrH - 3, W, 3);

            const titleSz = Math.round(hdrH * 0.34);
            const subSz = Math.round(hdrH * 0.22);
            const patC = window._spPatientCache || {};
            const customTitle = (state.capTitle || '').trim();
            const mainTitle = customTitle || (wantDual
                ? (isEs ? 'Comparativa Quirúrgica • Pre-Op vs Post-Op' : 'Surgical Comparison • Pre-Op vs Post-Op')
                : (isEs ? 'Planificación Quirúrgica de Columna' : 'Spine Surgical Planning'));

            g.font = `800 ${titleSz}px "Segoe UI", Arial, sans-serif`;
            g.fillStyle = '#f8fafc';
            g.textAlign = 'left';
            g.textBaseline = 'middle';
            g.fillText(mainTitle, pad, hdrH * 0.38, W - pad * 2 - 220);

            const patLine = state.capAnon
                ? (isEs ? 'Caso Clínico Anonimizado' : 'Anonymized Clinical Case')
                : ([patC.name, patC.age ? `${patC.age}` : ''].filter(Boolean).join(' • ') || (isEs ? 'Caso Clínico' : 'Clinical Case'));

            g.font = `600 ${subSz}px "Segoe UI", Arial, sans-serif`;
            g.fillStyle = '#94a3b8';
            g.fillText(patLine, pad, hdrH * 0.74, W - pad * 2 - 220);

            // Sello discreto de marca a la derecha
            g.textAlign = 'right';
            g.font = `800 ${Math.round(hdrH * 0.28)}px "Segoe UI", Arial, sans-serif`;
            g.fillStyle = '#38bdf8';
            g.fillText('SpinePlan Pro', W - pad, hdrH * 0.44);
            if (state.capSurgeon) {
                const doc = (localStorage.getItem('sp_surgeon') || '').trim();
                if (doc) {
                    g.font = `600 ${Math.round(hdrH * 0.19)}px "Segoe UI", Arial, sans-serif`;
                    g.fillStyle = '#cbd5e1';
                    g.fillText(doc, W - pad, hdrH * 0.74, W * 0.38);
                }
            }

            // Área de imagen(es)
            const bodyY = hdrH + pad;
            const bodyH = H - hdrH - footH - pad * 2;
            const bodyW = W - pad * 2;

            const drawFramedXray = (srcCanvas, bx, by, bw, bh, badgeTxt, badgeClr) => {
                g.save();
                g.fillStyle = '#000000';
                g.beginPath();
                if (g.roundRect) g.roundRect(bx, by, bw, bh, 14);
                else g.rect(bx, by, bw, bh);
                g.fill();
                g.strokeStyle = 'rgba(51, 65, 85, 0.9)';
                g.lineWidth = 2;
                g.stroke();

                const innerPad = 10;
                const r = Math.min((bw - innerPad * 2) / srcCanvas.width, (bh - innerPad * 2) / srcCanvas.height);
                const dw = Math.round(srcCanvas.width * r);
                const dh = Math.round(srcCanvas.height * r);
                const dx = bx + Math.round((bw - dw) / 2);
                const dy = by + Math.round((bh - dh) / 2);
                g.drawImage(srcCanvas, dx, dy, dw, dh);

                if (badgeTxt) {
                    const bSz = Math.max(16, Math.round(Math.min(W, H) * 0.019));
                    const bW = Math.round(bSz * 6.5);
                    const bH = Math.round(bSz * 1.9);
                    g.fillStyle = 'rgba(2, 6, 23, 0.86)';
                    g.beginPath();
                    if (g.roundRect) g.roundRect(bx + 16, by + 16, bW, bH, 8);
                    else g.rect(bx + 16, by + 16, bW, bH);
                    g.fill();
                    g.strokeStyle = badgeClr;
                    g.lineWidth = 2;
                    g.stroke();
                    g.font = `800 ${bSz}px "Segoe UI", Arial, sans-serif`;
                    g.fillStyle = badgeClr;
                    g.textAlign = 'center';
                    g.textBaseline = 'middle';
                    g.fillText(badgeTxt, bx + 16 + bW / 2, by + 16 + bH / 2);
                }
                g.restore();
            };

            if (wantDual) {
                const gap = Math.round(pad * 0.65);
                if (state.capFormat === '9:16') {
                    // En 9:16 vertical, apilar Pre arriba y Post abajo o lado a lado según relación de aspecto
                    const halfW = Math.floor((bodyW - gap) / 2);
                    drawFramedXray(preC, pad, bodyY, halfW, bodyH, 'PRE-OP', '#10b981');
                    drawFramedXray(postC, pad + halfW + gap, bodyY, bodyW - halfW - gap, bodyH, 'POST-OP', '#38bdf8');
                } else {
                    const halfW = Math.floor((bodyW - gap) / 2);
                    drawFramedXray(preC, pad, bodyY, halfW, bodyH, 'PRE-OP', '#10b981');
                    drawFramedXray(postC, pad + halfW + gap, bodyY, bodyW - halfW - gap, bodyH, 'POST-OP', '#38bdf8');
                }
            } else {
                const singleKey = (curKey === 'post' && postC) ? 'post' : (preC ? 'pre' : 'post');
                const src = singleKey === 'post' ? postC : preC;
                drawFramedXray(src, pad, bodyY, bodyW, bodyH, singleKey === 'post' ? 'POST-OP' : 'PRE-OP', singleKey === 'post' ? '#38bdf8' : '#10b981');
            }

            // Franja inferior de métricas clave
            const footY = H - footH;
            g.fillStyle = 'rgba(15, 23, 42, 0.94)';
            g.fillRect(0, footY, W, footH);
            g.fillStyle = '#1e293b';
            g.fillRect(0, footY, W, 2);

            if (state.capMetrics) {
                const res = window.currentResults || {};
                const pills = [];
                if (res['PI'] !== undefined) pills.push(`PI ${Math.round(res['PI'])}°`);
                if (res['L1-S1'] !== undefined) pills.push(`LL ${Math.round(res['L1-S1'])}°`);
                if (res['L4-S1'] !== undefined) pills.push(`L4-S1 ${Math.round(res['L4-S1'])}°`);
                if (res['T4-PA'] !== undefined && res['L1-PA'] !== undefined) {
                    pills.push(`T4-L1 ${Math.round(res['T4-PA'] - res['L1-PA'])}°`);
                }
                if (res['GT'] !== undefined) pills.push(`GT ${Math.round(res['GT'])}°`);
                if (res['SVA'] !== undefined) pills.push(`SVA ${res['SVA']}`);
                if (res['C2-C7'] !== undefined) pills.push(`C2-C7 ${Math.round(res['C2-C7'])}°`);

                const txt = pills.length ? pills.join('   •   ') : (isEs ? 'Planificación Radiográfica • SpinePlan Pro' : 'Radiographic Planning • SpinePlan Pro');
                const mSz = Math.max(16, Math.round(footH * (isVertical ? 0.19 : 0.24)));
                g.font = `800 ${mSz}px "Segoe UI", Arial, sans-serif`;
                g.fillStyle = '#7dd3fc';
                g.textAlign = 'center';
                g.textBaseline = 'middle';
                g.fillText(txt, W / 2, footY + footH * 0.42, W - pad * 2);
            }

            g.font = `600 ${Math.max(12, Math.round(footH * 0.16))}px "Segoe UI", Arial, sans-serif`;
            g.fillStyle = '#64748b';
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.fillText(`SpinePlan Pro • ${state.capFormat} HD`, W / 2, footY + footH * (state.capMetrics ? 0.78 : 0.50));

            return out;
        }

        // ====================================================================
        // 3. MODAL UNIFICADO (PESTAÑA EXCEL/SPSS + PESTAÑA CAPTURAS HD)
        // ====================================================================
        function openResearchAndMediaModal(initialTab) {
            const old = document.getElementById('sp-inv-modal');
            if (old) old.remove();

            if (initialTab) state.activeTab = initialTab;
            const tx = L();
            const isEs = getLang() === 'es';
            const hasPre = !!renderStageCleanOffscreen('pre');
            const hasPost = !!renderStageCleanOffscreen('post');
            if (state.capMode === 'auto') state.capMode = (hasPre && hasPost) ? 'compare' : 'single';

            const fmtBtns = Object.keys(FORMAT_SPECS).map(k => {
                const sp = FORMAT_SPECS[k];
                return `<button type="button" data-inv-fmt="${k}" class="px-2.5 py-1 rounded text-[11px] font-bold border">${esc(isEs ? sp.labelEs : sp.labelEn)}</button>`;
            }).join('');

            const modal = document.createElement('div');
            modal.id = 'sp-inv-modal';
            modal.style.zIndex = '2147483645';
            modal.className = 'fixed inset-0 bg-black/90 flex items-center justify-center p-2 sm:p-4 backdrop-blur-sm';
            modal.innerHTML = `
                <div class="bg-gray-900 border-2 border-sky-500/80 rounded-xl max-w-4xl w-full max-h-[94vh] flex flex-col text-xs text-gray-200 shadow-2xl overflow-hidden" onclick="event.stopPropagation()">
                    <div class="bg-gray-950 px-4 py-3 border-b border-gray-800 flex items-center justify-between gap-2 shrink-0">
                        <div>
                            <h3 class="text-sky-300 font-bold text-sm">${esc(tx.modalTitle)}</h3>
                            <p class="text-[10px] text-gray-400">${esc(tx.modalSub)}</p>
                        </div>
                        <button type="button" id="sp-inv-close" class="text-gray-300 hover:text-white bg-gray-800 rounded px-2.5 py-1 font-bold">&times;</button>
                    </div>

                    <!-- Pestañas -->
                    <div class="bg-gray-950/80 px-4 py-2 border-b border-gray-800 flex gap-2 shrink-0">
                        <button type="button" id="sp-inv-tab-excel" class="px-3 py-1.5 rounded-lg text-xs font-extrabold border">${esc(tx.tabExcel)}</button>
                        <button type="button" id="sp-inv-tab-media" class="px-3 py-1.5 rounded-lg text-xs font-extrabold border">${esc(tx.tabMedia)}</button>
                    </div>

                    <!-- Contenido Pestaña 1: Excel / SPSS Masivo -->
                    <div id="sp-inv-pane-excel" class="p-4 overflow-y-auto space-y-3 flex-1">
                        <div class="bg-gray-950/90 border border-gray-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
                            <div class="flex flex-wrap items-center gap-3">
                                <label class="flex items-center gap-1.5 text-[11px] text-gray-200 cursor-pointer select-none">
                                    <input type="checkbox" id="sp-inv-inc-cur" ${state.includeCurrent ? 'checked' : ''} class="accent-sky-500 w-3.5 h-3.5">
                                    <span>${esc(tx.incCurLbl)}</span>
                                </label>
                                <label class="flex items-center gap-1.5 text-[11px] text-emerald-300 cursor-pointer select-none">
                                    <input type="checkbox" id="sp-inv-anon-s" ${state.anonymizeSeries ? 'checked' : ''} class="accent-emerald-500 w-3.5 h-3.5">
                                    <span>${esc(tx.anonSeriesLbl)}</span>
                                </label>
                                <div class="flex items-center gap-1 text-[11px] text-gray-300">
                                    <span>${esc(tx.sepLbl)}</span>
                                    <select id="sp-inv-sep" class="bg-gray-900 border border-gray-700 rounded px-1.5 py-0.5 text-[11px] text-white font-bold">
                                        <option value="," ${state.csvSep === ',' ? 'selected' : ''}>Coma (,)</option>
                                        <option value=";" ${state.csvSep === ';' ? 'selected' : ''}>Punto y coma (;)</option>
                                    </select>
                                </div>
                            </div>
                            <button type="button" id="sp-inv-rescan" class="bg-gray-800 hover:bg-gray-700 text-sky-300 border border-gray-700 rounded-lg px-2.5 py-1 text-[11px] font-bold">${esc(tx.scanBtn)}</button>
                        </div>

                        <div id="sp-inv-series-count" class="text-[11px] font-bold text-emerald-400"></div>

                        <div id="sp-inv-table-wrap" class="bg-gray-950 border border-gray-800 rounded-xl overflow-x-auto max-h-[44vh]"></div>

                        <div class="flex flex-wrap justify-end gap-2 pt-1">
                            <button type="button" id="sp-inv-dl-csv" class="bg-sky-700 hover:bg-sky-600 text-white font-bold py-2 px-4 rounded-lg text-xs shadow">${esc(tx.btnCsv)}</button>
                            <button type="button" id="sp-inv-dl-xls" class="bg-emerald-700 hover:bg-emerald-600 text-white font-bold py-2 px-4 rounded-lg text-xs shadow">${esc(tx.btnXls)}</button>
                        </div>
                    </div>

                    <!-- Contenido Pestaña 2: Capturas HD (16:9 / 9:16 / 4:5 / 1:1) -->
                    <div id="sp-inv-pane-media" class="hidden p-4 overflow-y-auto space-y-3 flex-1">
                        <div class="bg-gray-950/90 border border-gray-800 rounded-xl p-3 space-y-2.5">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                                <div class="flex items-center gap-1.5 flex-wrap">
                                    <span class="text-[10.5px] font-bold text-gray-400 uppercase mr-1">${esc(tx.fmtLbl)}</span>
                                    ${fmtBtns}
                                </div>
                                <div class="flex items-center gap-1">
                                    <button type="button" id="sp-cap-single" class="px-2.5 py-1 rounded text-[10.5px] font-bold border">${esc(tx.modeSingle)}</button>
                                    <button type="button" id="sp-cap-compare" ${!(hasPre && hasPost) ? 'disabled' : ''} class="px-2.5 py-1 rounded text-[10.5px] font-bold border ${!(hasPre && hasPost) ? 'opacity-40 cursor-not-allowed' : ''}">${esc(tx.modeCompare)}</button>
                                </div>
                            </div>
                            <input type="text" id="sp-cap-title-inp" value="${esc(state.capTitle)}" placeholder="${esc(tx.titlePh)}" class="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-sky-500">
                            <div class="flex flex-wrap items-center gap-4 text-[11px]">
                                <label class="flex items-center gap-1.5 text-emerald-300 cursor-pointer select-none">
                                    <input type="checkbox" id="sp-cap-anon" ${state.capAnon ? 'checked' : ''} class="accent-emerald-500 w-3.5 h-3.5">
                                    <span>${esc(tx.anonCapLbl)}</span>
                                </label>
                                <label class="flex items-center gap-1.5 text-sky-300 cursor-pointer select-none">
                                    <input type="checkbox" id="sp-cap-metrics" ${state.capMetrics ? 'checked' : ''} class="accent-sky-500 w-3.5 h-3.5">
                                    <span>${esc(tx.metricsBarLbl)}</span>
                                </label>
                                <label class="flex items-center gap-1.5 text-gray-300 cursor-pointer select-none">
                                    <input type="checkbox" id="sp-cap-doc" ${state.capSurgeon ? 'checked' : ''} class="accent-indigo-500 w-3.5 h-3.5">
                                    <span>${esc(tx.surgeonSigLbl)}</span>
                                </label>
                            </div>
                        </div>

                        <div id="sp-cap-preview-box" class="bg-black border border-gray-800 rounded-xl p-2 flex justify-center items-center min-h-[240px]">
                            <img id="sp-cap-preview-img" src="" alt="HD Preview" class="max-w-full max-h-[48vh] object-contain rounded">
                            <div id="sp-cap-empty" class="hidden text-gray-400 text-xs p-6 text-center">${esc(tx.noImgYet)}</div>
                        </div>

                        <div class="flex items-center justify-between gap-2">
                            <div id="sp-cap-status" class="text-[11px] text-emerald-300"></div>
                            <button type="button" id="sp-cap-dl" class="bg-sky-600 hover:bg-sky-500 text-white font-extrabold py-2 px-4 rounded-lg text-xs shadow">${esc(tx.btnDlPng)}</button>
                        </div>
                    </div>
                </div>
            `;

            modal.addEventListener('click', () => modal.remove());
            document.body.appendChild(modal);
            document.getElementById('sp-inv-close').onclick = () => modal.remove();

            let latestCapCanvas = null;

            const renderTabs = () => {
                const isEx = state.activeTab === 'excel';
                document.getElementById('sp-inv-pane-excel').classList.toggle('hidden', !isEx);
                document.getElementById('sp-inv-pane-media').classList.toggle('hidden', isEx);
                document.getElementById('sp-inv-tab-excel').className = isEx
                    ? 'px-3 py-1.5 rounded-lg text-xs font-extrabold border bg-emerald-700 text-white border-emerald-400'
                    : 'px-3 py-1.5 rounded-lg text-xs font-bold border bg-gray-800 text-gray-300 border-gray-700 hover:bg-gray-700';
                document.getElementById('sp-inv-tab-media').className = !isEx
                    ? 'px-3 py-1.5 rounded-lg text-xs font-extrabold border bg-sky-700 text-white border-sky-400'
                    : 'px-3 py-1.5 rounded-lg text-xs font-bold border bg-gray-800 text-gray-300 border-gray-700 hover:bg-gray-700';
                if (!isEx) renderCapturePreview();
            };

            const renderSeriesTable = async () => {
                const countEl = document.getElementById('sp-inv-series-count');
                const wrapEl = document.getElementById('sp-inv-table-wrap');
                const cases = await scanAllVaultCases(state.includeCurrent);
                state.cachedRows = cases;

                if (!cases.length) {
                    countEl.textContent = '';
                    wrapEl.innerHTML = `<div class="p-4 text-gray-400 italic text-center">${esc(tx.noCases)}</div>`;
                    return;
                }

                countEl.textContent = `✅ ${cases.length} ${tx.casesFound}`;
                const previewCols = EXPORT_COLUMNS.slice(0, 14);
                const ths = previewCols.map(c => `<th class="py-1.5 px-2 bg-gray-900 text-gray-300 text-[10px] font-bold border-b border-gray-700 whitespace-nowrap">${esc(c.k)}</th>`).join('');
                const trs = cases.map((c, idx) => {
                    const tds = previewCols.map(col => `<td class="py-1.5 px-2 border-b border-gray-800/80 whitespace-nowrap">${esc(col.get(c, idx, state.anonymizeSeries))}</td>`).join('');
                    return `<tr class="hover:bg-gray-900/60">${tds}</tr>`;
                }).join('');
                wrapEl.innerHTML = `<table class="w-full text-left border-collapse text-[10.5px]"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`;
            };

            const renderCapturePreview = () => {
                modal.querySelectorAll('[data-inv-fmt]').forEach(btn => {
                    const act = btn.getAttribute('data-inv-fmt') === state.capFormat;
                    btn.className = act
                        ? 'px-2.5 py-1 rounded text-[11px] font-extrabold border bg-sky-600 text-white border-sky-400'
                        : 'px-2.5 py-1 rounded text-[11px] font-bold border bg-gray-800 text-gray-300 border-gray-700 hover:bg-gray-700';
                });
                const bS = document.getElementById('sp-cap-single');
                const bC = document.getElementById('sp-cap-compare');
                bS.className = state.capMode === 'single'
                    ? 'px-2.5 py-1 rounded text-[10.5px] font-extrabold border bg-sky-600 text-white border-sky-400'
                    : 'px-2.5 py-1 rounded text-[10.5px] font-bold border bg-gray-800 text-gray-300 border-gray-700';
                bC.className = state.capMode === 'compare'
                    ? 'px-2.5 py-1 rounded text-[10.5px] font-extrabold border bg-sky-600 text-white border-sky-400'
                    : 'px-2.5 py-1 rounded text-[10.5px] font-bold border bg-gray-800 text-gray-300 border-gray-700 ' + (bC.disabled ? 'opacity-40 cursor-not-allowed' : '');

                latestCapCanvas = buildFormattedCaptureCanvas();
                const imgEl = document.getElementById('sp-cap-preview-img');
                const empEl = document.getElementById('sp-cap-empty');
                if (!latestCapCanvas) {
                    imgEl.classList.add('hidden');
                    empEl.classList.remove('hidden');
                } else {
                    empEl.classList.add('hidden');
                    imgEl.classList.remove('hidden');
                    imgEl.src = latestCapCanvas.toDataURL('image/jpeg', 0.86);
                }
            };

            document.getElementById('sp-inv-tab-excel').onclick = () => { state.activeTab = 'excel'; renderTabs(); };
            document.getElementById('sp-inv-tab-media').onclick = () => { state.activeTab = 'media'; renderTabs(); };

            document.getElementById('sp-inv-inc-cur').onchange = function() { state.includeCurrent = !!this.checked; renderSeriesTable(); };
            document.getElementById('sp-inv-anon-s').onchange  = function() { state.anonymizeSeries = !!this.checked; renderSeriesTable(); };
            document.getElementById('sp-inv-sep').onchange     = function() { state.csvSep = this.value; };
            document.getElementById('sp-inv-rescan').onclick   = renderSeriesTable;

            document.getElementById('sp-inv-dl-csv').onclick = () => {
                if (!state.cachedRows.length) return;
                exportSeriesAsCSV(state.cachedRows, state.anonymizeSeries, state.csvSep);
            };
            document.getElementById('sp-inv-dl-xls').onclick = () => {
                if (!state.cachedRows.length) return;
                exportSeriesAsXLS(state.cachedRows, state.anonymizeSeries);
            };

            modal.querySelectorAll('[data-inv-fmt]').forEach(btn => {
                btn.onclick = () => { state.capFormat = btn.getAttribute('data-inv-fmt'); renderCapturePreview(); };
            });
            document.getElementById('sp-cap-single').onclick  = () => { state.capMode = 'single'; renderCapturePreview(); };
            document.getElementById('sp-cap-compare').onclick = () => { if (hasPre && hasPost) { state.capMode = 'compare'; renderCapturePreview(); } };
            document.getElementById('sp-cap-title-inp').addEventListener('input', function() { state.capTitle = this.value; renderCapturePreview(); });
            document.getElementById('sp-cap-anon').onchange    = function() { state.capAnon = !!this.checked; renderCapturePreview(); };
            document.getElementById('sp-cap-metrics').onchange = function() { state.capMetrics = !!this.checked; renderCapturePreview(); };
            document.getElementById('sp-cap-doc').onchange     = function() { state.capSurgeon = !!this.checked; renderCapturePreview(); };

            document.getElementById('sp-cap-dl').onclick = () => {
                if (!latestCapCanvas) return;
                const fmtTag = state.capFormat.replace(':', 'x');
                const fname = `SpinePlan_HD_${fmtTag}_${state.capAnon ? 'Clean' : 'Case'}.png`;
                latestCapCanvas.toBlob((blob) => {
                    if (!blob) return;
                    triggerBlobDownload(blob, fname);
                    document.getElementById('sp-cap-status').textContent = tx.dlOk;
                }, 'image/png');
            };

            renderTabs();
            renderSeriesTable();
        }

        window.openResearchAndMediaModal = openResearchAndMediaModal;

        // ====================================================================
        // 4. INYECCIÓN LIMPIA EN BARRA SUPERIOR Y #save-modal
        // ====================================================================
        function findHeaderToolbarRow(header) {
            const strip = header.querySelector('.sp-icon-strip-scroll');
            if (strip) return strip;
            const anchor = document.getElementById('btn-top-commercial') ||
                           document.getElementById('btn-top-pdf') ||
                           document.getElementById('btn-top-legal');
            if (anchor && header.contains(anchor)) return anchor.parentNode;
            return null;
        }

        function injectButtons() {
            const tx = L();
            const header = document.querySelector('header');
            if (header) {
                const toolbar = findHeaderToolbarRow(header);
                if (toolbar) {
                    let btn = document.getElementById('btn-top-research');
                    if (!btn) {
                        btn = document.createElement('button');
                        btn.id = 'btn-top-research';
                        btn.type = 'button';
                        btn.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;gap:3px;flex-shrink:0;background:rgba(14,116,144,0.30);color:#7dd3fc;border:1px solid rgba(56,189,248,0.68);padding:5px 8px;border-radius:6px;font-size:11.5px;font-weight:800;line-height:1;cursor:pointer;white-space:nowrap;';
                        btn.onclick = (e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            openResearchAndMediaModal();
                        };
                        const pdfBtn = document.getElementById('btn-top-pdf');
                        if (pdfBtn && pdfBtn.parentNode === toolbar) toolbar.insertBefore(btn, pdfBtn.nextSibling);
                        else toolbar.appendChild(btn);
                    }
                    btn.textContent = tx.btnTop;
                    btn.title = tx.btnTopTip;
                }
            }

            const saveModal = document.getElementById('save-modal');
            if (saveModal) {
                const container = saveModal.querySelector('.space-y-3') || saveModal.firstElementChild;
                if (container) {
                    let mBtn = document.getElementById('sp-inv-save-btn');
                    if (!mBtn) {
                        mBtn = document.createElement('button');
                        mBtn.id = 'sp-inv-save-btn';
                        mBtn.type = 'button';
                        mBtn.className = 'w-full mt-2 bg-sky-700/90 hover:bg-sky-600 text-white font-bold py-2.5 px-3 rounded-lg text-xs transition-colors border border-sky-400/60 flex items-center justify-center gap-1.5';
                        mBtn.onclick = (e) => {
                            e.preventDefault(); e.stopPropagation();
                            if (typeof closeSaveModal === 'function') closeSaveModal();
                            openResearchAndMediaModal();
                        };
                        container.appendChild(mBtn);
                    }
                    mBtn.innerText = tx.btnSaveModal;
                }
            }
        }

        if (typeof setLanguage === 'function') {
            const prevLang = setLanguage;
            setLanguage = function(lang) {
                const r = prevLang.apply(this, arguments);
                injectButtons();
                return r;
            };
        }

        document.addEventListener('sp-lang-sync', injectButtons);
        window.addEventListener('load', () => {
            injectButtons();
            setTimeout(injectButtons, 500);
            setTimeout(injectButtons, 1400);
        });
        injectButtons();
    } catch (err) {
        console.warn('Módulo investigacion_pro V1:', err);
    }
})();
