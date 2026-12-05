// ============================================================================
// MÓDULO INDEPENDIENTE V2 (autosave_pro.js): AUTO-GUARDADO SILENCIOSO CORREGIDO
// - Corrige defectos de paneo / zoom / escala al restaurar en PC, tablet y celular
// - Inicializa correctamente canvas, baseScale, panX, panY y oculta overlays vacíos
// - Limpia estados transitorios (simulaciones/trazos) y guarda solo cuando hay cambios
// ============================================================================

(function() {
    try {
        const DB_NAME = 'SpinePlanAutosaveDB';
        const STORE = 'draft';
        const DRAFT_KEY = 'latest_session';
        const MAX_AGE_MS = 72 * 60 * 60 * 1000; // 72 horas

        const imgDataCache = new WeakMap();
        let saveTimer = null;
        let isRestoring = false;
        let lastSavedSig = '';

        function getLang() {
            try {
                if (typeof currentLang === 'string') return currentLang.toLowerCase().startsWith('es') ? 'es' : 'en';
                if (window.__spLang === 'es' || window.__spLang === 'en') return window.__spLang;
            } catch (e) {}
            return 'en';
        }

        function openDB() {
            return new Promise((resolve, reject) => {
                const req = indexedDB.open(DB_NAME, 1);
                req.onupgradeneeded = (e) => {
                    const db = e.target.result;
                    if (!db.objectStoreNames.contains(STORE)) {
                        db.createObjectStore(STORE, { keyPath: 'id' });
                    }
                };
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => reject(req.error);
            });
        }

        async function putDraft(record) {
            const db = await openDB();
            return new Promise((resolve, reject) => {
                const tx = db.transaction(STORE, 'readwrite');
                tx.objectStore(STORE).put(record);
                tx.oncomplete = () => resolve(true);
                tx.onerror = () => reject(tx.error);
            });
        }

        async function getDraft() {
            const db = await openDB();
            return new Promise((resolve, reject) => {
                const tx = db.transaction(STORE, 'readonly');
                const req = tx.objectStore(STORE).get(DRAFT_KEY);
                req.onsuccess = () => resolve(req.result || null);
                req.onerror = () => reject(req.error);
            });
        }

        async function clearDraft() {
            lastSavedSig = '';
            try {
                const db = await openDB();
                return new Promise((resolve) => {
                    const tx = db.transaction(STORE, 'readwrite');
                    tx.objectStore(STORE).delete(DRAFT_KEY);
                    tx.oncomplete = () => resolve(true);
                    tx.onerror = () => resolve(false);
                });
            } catch (e) {
                return false;
            }
        }

        function encodeImageToDataUrl(img) {
            if (!img) return null;
            if (imgDataCache.has(img)) return imgDataCache.get(img);
            try {
                if (typeof img.src === 'string' && img.src.startsWith('data:image/')) {
                    imgDataCache.set(img, img.src);
                    return img.src;
                }
                const c = document.createElement('canvas');
                c.width = img.naturalWidth || img.width;
                c.height = img.naturalHeight || img.height;
                if (!c.width || !c.height) return null;
                c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
                const dataUrl = c.toDataURL('image/jpeg', 0.90);
                imgDataCache.set(img, dataUrl);
                return dataUrl;
            } catch (e) {
                return null;
            }
        }

        function cloneSafe(obj, fallback) {
            try {
                return JSON.parse(JSON.stringify(obj));
            } catch (e) {
                return fallback;
            }
        }

        // Limpia propiedades transitorias de simulación o trazado a medio hacer
        function sanitizeMeasurements(list) {
            if (!Array.isArray(list)) return [];
            const clean = [];
            list.forEach(m => {
                if (!m || typeof m !== 'object') return;
                const copy = cloneSafe(m, null);
                if (!copy) return;
                // Si existían puntos base guardados por simulación activa, restaurar los base
                if (Array.isArray(copy._cageBasePoints)) {
                    copy.points = copy._cageBasePoints;
                    delete copy._cageBasePoints;
                }
                if (copy._cageBaseTextPos) {
                    copy.textPos = copy._cageBaseTextPos;
                    delete copy._cageBaseTextPos;
                }
                if (Array.isArray(copy._cageBaseScrewVecs)) {
                    copy.screwVecs = copy._cageBaseScrewVecs;
                    delete copy._cageBaseScrewVecs;
                }
                if (Array.isArray(copy._corBasePoints)) {
                    copy.points = copy._corBasePoints;
                    delete copy._corBasePoints;
                }
                delete copy.tempPoint;
                clean.push(copy);
            });
            return clean;
        }

        function captureStagePayload(stKey) {
            const cur = (typeof currentStage !== 'undefined') ? currentStage : 'pre';
            const st = (typeof stageData !== 'undefined' && stageData) ? stageData : { pre: {}, post: {} };
            const src = (stKey === cur)
                ? {
                    bgImage: (typeof bgImage !== 'undefined') ? bgImage : null,
                    measurements: (typeof measurements !== 'undefined') ? measurements : [],
                    results: window.currentResults || {},
                    gazeDirection: (typeof gazeDirection !== 'undefined') ? gazeDirection : 1,
                    cmPerPx: window.cmPerPx || null
                }
                : (st[stKey] || {});

            if (!src.bgImage) return null;
            const imgUrl = encodeImageToDataUrl(src.bgImage);
            if (!imgUrl) return null;

            return {
                imgDataUrl: imgUrl,
                imgW: src.bgImage.naturalWidth || src.bgImage.width || 0,
                imgH: src.bgImage.naturalHeight || src.bgImage.height || 0,
                measurements: sanitizeMeasurements(src.measurements || []),
                results: cloneSafe(src.results || {}, {}),
                gazeDirection: src.gazeDirection || 1,
                cmPerPx: src.cmPerPx || null,
                ostSimActive: false
            };
        }

        function computeStateSignature() {
            try {
                const cur = (typeof currentStage !== 'undefined') ? currentStage : 'pre';
                const preHas = (cur === 'pre' && typeof bgImage !== 'undefined' && !!bgImage) || !!(typeof stageData !== 'undefined' && stageData && stageData.pre && stageData.pre.bgImage);
                const postHas = (cur === 'post' && typeof bgImage !== 'undefined' && !!bgImage) || !!(typeof stageData !== 'undefined' && stageData && stageData.post && stageData.post.bgImage);
                if (!preHas && !postHas) return '';
                const curMeas = (typeof measurements !== 'undefined' && Array.isArray(measurements)) ? measurements : [];
                const preM = cur === 'pre' ? curMeas : ((typeof stageData !== 'undefined' && stageData && stageData.pre && stageData.pre.measurements) || []);
                const postM = cur === 'post' ? curMeas : ((typeof stageData !== 'undefined' && stageData && stageData.post && stageData.post.measurements) || []);
                const pat = window._spPatientCache || {};
                return JSON.stringify({
                    cur, preHas, postHas,
                    preLen: preM.length,
                    postLen: postM.length,
                    prePts: preM.map(m => [m.id, m.type, m.x, m.y, m.angleDeg, m.points ? m.points.length : 0, m.points && m.points[0] ? Math.round(m.points[0].x) : 0]),
                    postPts: postM.map(m => [m.id, m.type, m.x, m.y, m.angleDeg, m.points ? m.points.length : 0, m.points && m.points[0] ? Math.round(m.points[0].x) : 0]),
                    pat
                });
            } catch (e) {
                return String(Date.now());
            }
        }

        async function saveCurrentDraftNow(force) {
            if (isRestoring) return;
            try {
                const sig = computeStateSignature();
                if (!sig) return;
                if (!force && sig === lastSavedSig) return;

                const prePayload = captureStagePayload('pre');
                const postPayload = captureStagePayload('post');
                if (!prePayload && !postPayload) return;

                const patCache = window._spPatientCache || {};
                const curSt = (typeof currentStage !== 'undefined') ? currentStage : 'pre';
                const record = {
                    id: DRAFT_KEY,
                    ts: Date.now(),
                    stage: (curSt === 'post') ? 'post' : 'pre',
                    patient: cloneSafe(patCache, { name: '', id: '', age: '' }),
                    pre: prePayload,
                    post: postPayload
                };
                await putDraft(record);
                lastSavedSig = sig;
            } catch (e) {
                console.warn('Autosave skipped:', e);
            }
        }

        function scheduleAutosave(delayMs) {
            if (isRestoring) return;
            if (saveTimer) clearTimeout(saveTimer);
            saveTimer = setTimeout(() => saveCurrentDraftNow(false), delayMs || 2200);
        }

        function loadImageAsync(dataUrl) {
            return new Promise((resolve) => {
                if (!dataUrl) { resolve(null); return; }
                const img = new Image();
                img.onload = () => {
                    if (typeof img.decode === 'function') {
                        img.decode().then(() => resolve(img)).catch(() => resolve(img));
                    } else {
                        resolve(img);
                    }
                };
                img.onerror = () => resolve(null);
                img.src = dataUrl;
            });
        }

        // Inicialización exacta del lienzo y la cámara (PC, tablet y celular)
        function resetInteractiveCameraAndCanvas(activeImg) {
            if (!activeImg) return;

            // 1. Limpiar cualquier estado de herramienta / arrastre / comparación
            try { if (typeof deactivateTool === 'function') deactivateTool(); } catch (e) {}
            try { if (typeof activeTool !== 'undefined') activeTool = null; } catch (e) {}
            try { if (typeof currentMeasurement !== 'undefined') currentMeasurement = null; } catch (e) {}
            try { if (typeof dragObj !== 'undefined') dragObj = null; } catch (e) {}
            try { if (typeof clickIntent !== 'undefined') clickIntent = null; } catch (e) {}
            try { if (typeof isPanning !== 'undefined') isPanning = false; } catch (e) {}
            try { if (typeof isDragging !== 'undefined') isDragging = false; } catch (e) {}
            try { if (typeof compareMode !== 'undefined') compareMode = false; } catch (e) {}
            try { if (typeof isCompareMode !== 'undefined') isCompareMode = false; } catch (e) {}
            try {
                window.ostSimActive = false;
                window.coronalCorrPct = 0;
                window.cageSimActive = false;
            } catch (e) {}

            // 2. Ocultar cualquier overlay de pantalla vacía que pueda interceptar clics/toques
            const container = document.getElementById('canvas-container') || (typeof canvas !== 'undefined' && canvas ? canvas.parentElement : null);
            const knownEmptyIds = [
                'empty-state', 'upload-prompt', 'canvas-placeholder', 'drop-zone',
                'welcome-overlay', 'no-image-msg', 'upload-overlay', 'initial-prompt'
            ];
            knownEmptyIds.forEach(id => {
                const el = document.getElementById(id);
                if (el) el.classList.add('hidden');
            });
            if (container) {
                Array.from(container.children).forEach(ch => {
                    if (!ch || ch.tagName === 'CANVAS' || ch.tagName === 'INPUT') return;
                    const idCls = `${ch.id || ''} ${ch.className || ''}`.toLowerCase();
                    if (/empty|placeholder|upload-prompt|drop-zone|no-image/.test(idCls)) {
                        ch.classList.add('hidden');
                    }
                });
            }

            // 3. Asegurar dimensiones exactas del canvas y touch-action limpio
            if (typeof canvas !== 'undefined' && canvas) {
                canvas.classList.remove('hidden');
                canvas.style.pointerEvents = 'auto';
                canvas.style.touchAction = 'none';

                if (container) {
                    const rect = container.getBoundingClientRect();
                    const cw = Math.round(rect.width || container.clientWidth || window.innerWidth);
                    const ch = Math.round(rect.height || container.clientHeight || (window.innerHeight - 60));
                    if (cw > 40 && ch > 40) {
                        canvas.width = cw;
                        canvas.height = ch;
                    }
                }
            }

            // 4. Llamar primero a la función nativa de ajuste/redimensión si existe
            if (typeof resizeCanvas === 'function') {
                try { resizeCanvas(); } catch (e) {}
            }
            if (typeof resetView === 'function') {
                try { resetView(); } catch (e) {}
            } else if (typeof fitImageToCanvas === 'function') {
                try { fitImageToCanvas(); } catch (e) {}
            } else if (typeof fitToScreen === 'function') {
                try { fitToScreen(); } catch (e) {}
            } else if (typeof resetZoom === 'function') {
                try { resetZoom(); } catch (e) {}
            }

            // 5. Garantizar baseScale, zoomScale, panX y panY válidos y centrados
            const imgW = activeImg.naturalWidth || activeImg.width || 0;
            const imgH = activeImg.naturalHeight || activeImg.height || 0;
            if (typeof canvas !== 'undefined' && canvas && imgW > 0 && imgH > 0 && canvas.width > 0 && canvas.height > 0) {
                const exactFit = Math.min(canvas.width / imgW, canvas.height / imgH) * 0.96;
                const curBase = (typeof baseScale !== 'undefined') ? Number(baseScale) : NaN;
                const badBase = !isFinite(curBase) || curBase <= 0 || Math.abs(curBase - exactFit) / exactFit > 0.35;

                if (badBase) {
                    try { if (typeof baseScale !== 'undefined') baseScale = exactFit; } catch (e) {}
                    try { if (typeof zoomScale !== 'undefined') zoomScale = 1; } catch (e) {}
                    try { if (typeof panX !== 'undefined') panX = (canvas.width - imgW * exactFit) / 2; } catch (e) {}
                    try { if (typeof panY !== 'undefined') panY = (canvas.height - imgH * exactFit) / 2; } catch (e) {}
                } else {
                    const z = (typeof zoomScale !== 'undefined' && isFinite(zoomScale) && zoomScale > 0) ? zoomScale : 1;
                    const px = (typeof panX !== 'undefined') ? Number(panX) : NaN;
                    const py = (typeof panY !== 'undefined') ? Number(panY) : NaN;
                    if (!isFinite(px) || !isFinite(py)) {
                        try { if (typeof zoomScale !== 'undefined') zoomScale = 1; } catch (e) {}
                        try { if (typeof panX !== 'undefined') panX = (canvas.width - imgW * curBase) / 2; } catch (e) {}
                        try { if (typeof panY !== 'undefined') panY = (canvas.height - imgH * curBase) / 2; } catch (e) {}
                    } else if (z !== 1) {
                        try { if (typeof zoomScale !== 'undefined') zoomScale = 1; } catch (e) {}
                        try { if (typeof panX !== 'undefined') panX = (canvas.width - imgW * curBase) / 2; } catch (e) {}
                        try { if (typeof panY !== 'undefined') panY = (canvas.height - imgH * curBase) / 2; } catch (e) {}
                    }
                }
            }
        }

        function hydratePatientFields(pat) {
            if (!pat || typeof pat !== 'object') return;
            window._spPatientCache = {
                name: pat.name || '',
                id: pat.id || '',
                age: pat.age || ''
            };
            const trySet = (ids, val) => {
                if (!val) return;
                ids.forEach(id => {
                    const el = document.getElementById(id);
                    if (el && el.tagName === 'INPUT' && !el.value) el.value = val;
                });
            };
            trySet(['pat-name', 'patient-name', 'input-patient-name'], pat.name);
            trySet(['pat-id', 'patient-id', 'input-patient-id'], pat.id);
            trySet(['pat-age', 'patient-age', 'input-patient-age'], pat.age);
        }

        async function restoreDraftRecord(draft) {
            if (!draft) return;
            isRestoring = true;
            try {
                const [preImg, postImg] = await Promise.all([
                    draft.pre ? loadImageAsync(draft.pre.imgDataUrl) : Promise.resolve(null),
                    draft.post ? loadImageAsync(draft.post.imgDataUrl) : Promise.resolve(null)
                ]);

                if (!preImg && !postImg) {
                    isRestoring = false;
                    return;
                }

                const preObj = (preImg && draft.pre) ? {
                    bgImage: preImg,
                    measurements: sanitizeMeasurements(draft.pre.measurements || []),
                    results: cloneSafe(draft.pre.results || {}, {}),
                    gazeDirection: draft.pre.gazeDirection || 1,
                    cmPerPx: draft.pre.cmPerPx || null,
                    ostSimActive: false
                } : null;

                const postObj = (postImg && draft.post) ? {
                    bgImage: postImg,
                    measurements: sanitizeMeasurements(draft.post.measurements || []),
                    results: cloneSafe(draft.post.results || {}, {}),
                    gazeDirection: draft.post.gazeDirection || 1,
                    cmPerPx: draft.post.cmPerPx || null,
                    ostSimActive: false
                } : null;

                if (typeof stageData !== 'undefined' && stageData) {
                    if (preObj) stageData.pre = { ...(stageData.pre || {}), ...preObj };
                    if (postObj) stageData.post = { ...(stageData.post || {}), ...postObj };
                }

                hydratePatientFields(draft.patient);

                const targetStage = (draft.stage === 'post' && postObj) ? 'post' : (preObj ? 'pre' : 'post');
                const initStage = (typeof currentStage !== 'undefined') ? currentStage : 'pre';

                // 1. Cargar primero en los globales el stage que actualmente figura como currentStage
                // para evitar que switchStage() sobrescriba stageData[currentStage] con null
                const curStageObj = (initStage === 'post') ? postObj : preObj;
                if (curStageObj) {
                    bgImage = curStageObj.bgImage;
                    measurements = curStageObj.measurements;
                    gazeDirection = curStageObj.gazeDirection;
                    window.cmPerPx = curStageObj.cmPerPx;
                    window.currentResults = curStageObj.results;
                }

                // 2. Cambiar limpiamente al stage objetivo si es distinto
                if (typeof switchStage === 'function' && targetStage !== initStage) {
                    try { switchStage(targetStage); } catch (e) {}
                } else {
                    const activeObj = (targetStage === 'post') ? postObj : preObj;
                    if (activeObj) {
                        currentStage = targetStage;
                        bgImage = activeObj.bgImage;
                        measurements = activeObj.measurements;
                        gazeDirection = activeObj.gazeDirection;
                        window.cmPerPx = activeObj.cmPerPx;
                        window.currentResults = activeObj.results;
                    }
                    // Refrescar el estado visual de los botones Pre / Post si existe switchStage
                    if (typeof switchStage === 'function') {
                        const otherStage = targetStage === 'pre' ? 'post' : 'pre';
                        // Solo actualizar UI sin borrar datos si el otro stage ya está guardado en stageData
                        try {
                            if (typeof updateStageUI === 'function') updateStageUI();
                        } catch (e) {}
                    }
                }

                // 3. Re-asegurar que stageData conserve intactas ambas fases
                if (typeof stageData !== 'undefined' && stageData) {
                    if (preObj) stageData.pre = { ...(stageData.pre || {}), ...preObj };
                    if (postObj) stageData.post = { ...(stageData.post || {}), ...postObj };
                }

                const finalActiveObj = (targetStage === 'post') ? postObj : preObj;

                // 4. Ajustar cámara, escala, centro y overlays + redibujar tras completar layout del DOM
                if (finalActiveObj && finalActiveObj.bgImage) {
                    resetInteractiveCameraAndCanvas(finalActiveObj.bgImage);
                    if (typeof draw === 'function') draw();

                    requestAnimationFrame(() => {
                        resetInteractiveCameraAndCanvas(finalActiveObj.bgImage);
                        if (typeof draw === 'function') draw();
                        setTimeout(() => {
                            if (typeof draw === 'function') draw();
                        }, 120);
                    });
                }

                lastSavedSig = computeStateSignature();

                const msg = getLang() === 'es'
                    ? '✅ Estudio anterior recuperado correctamente.'
                    : '✅ Previous session restored cleanly.';
                if (typeof updateStatus === 'function') updateStatus(msg);
            } catch (e) {
                console.warn('Error restoring draft V2:', e);
            } finally {
                setTimeout(() => { isRestoring = false; }, 350);
            }
        }

        function isLoginOverlayBlocking() {
            const passInp = document.querySelector('input[type="password"]');
            if (!passInp) return false;
            const r = passInp.getBoundingClientRect();
            return r.width > 0 && r.height > 0;
        }

        function showRecoveryBanner(draft) {
            if (document.getElementById('sp-autosave-banner')) return;
            if (typeof bgImage !== 'undefined' && bgImage) return;

            const isEs = getLang() === 'es';
            const timeStr = new Date(draft.ts).toLocaleString(isEs ? 'es-ES' : 'en-US', { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' });
            const patTag = (draft.patient && draft.patient.name) ? ` • ${draft.patient.name}` : '';
            const stagesTag = (draft.pre && draft.post) ? 'Pre + Post' : (draft.post ? 'Post-Op' : 'Pre-Op');

            const bar = document.createElement('div');
            bar.id = 'sp-autosave-banner';
            bar.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483640;max-width:94vw;width:440px;background:rgba(15,23,42,0.96);border:1.5px solid #38bdf8;border-radius:12px;padding:10px 12px;box-shadow:0 12px 32px rgba(0,0,0,0.65);color:#e2e8f0;font-size:12px;display:flex;flex-direction:column;gap:8px;backdrop-filter:blur(8px);';
            bar.innerHTML = `
                <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
                    <div>
                        <div style="font-weight:700;color:#38bdf8;">🛡️ ${isEs ? 'Borrador automático disponible' : 'Auto-saved draft available'}</div>
                        <div style="font-size:10.5px;color:#94a3b8;margin-top:2px;">${stagesTag}${patTag} (${timeStr})</div>
                    </div>
                    <button type="button" id="sp-as-x" style="background:#1e293b;color:#94a3b8;border:none;border-radius:6px;padding:2px 7px;font-weight:700;cursor:pointer;">&times;</button>
                </div>
                <div style="display:flex;gap:8px;">
                    <button type="button" id="sp-as-restore" style="flex:1;background:#0284c7;color:#fff;border:none;border-radius:8px;padding:7px 10px;font-weight:700;font-size:11.5px;cursor:pointer;">↩️ ${isEs ? 'Recuperar sesión' : 'Restore session'}</button>
                    <button type="button" id="sp-as-discard" style="background:#334155;color:#cbd5e1;border:none;border-radius:8px;padding:7px 10px;font-weight:600;font-size:11.5px;cursor:pointer;">${isEs ? 'Descartar' : 'Discard'}</button>
                </div>
            `;
            document.body.appendChild(bar);

            document.getElementById('sp-as-x').onclick = () => bar.remove();
            document.getElementById('sp-as-discard').onclick = async () => {
                bar.remove();
                await clearDraft();
            };
            document.getElementById('sp-as-restore').onclick = async () => {
                bar.remove();
                await restoreDraftRecord(draft);
            };
        }

        async function checkAndOfferRecovery() {
            if (isLoginOverlayBlocking()) {
                setTimeout(checkAndOfferRecovery, 1200);
                return;
            }
            if (typeof bgImage !== 'undefined' && bgImage) return;
            try {
                const draft = await getDraft();
                if (!draft || !draft.ts) return;
                if (Date.now() - draft.ts > MAX_AGE_MS) {
                    await clearDraft();
                    return;
                }
                if (draft.pre || draft.post) {
                    showRecoveryBanner(draft);
                }
            } catch (e) {}
        }

        // Guardado inteligente: solo escribe en IndexedDB si realmente hubo cambios
        document.addEventListener('mouseup', () => scheduleAutosave(2400), true);
        document.addEventListener('touchend', () => scheduleAutosave(2400), { passive: true });
        document.addEventListener('change', () => scheduleAutosave(1500), true);

        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') {
                saveCurrentDraftNow(false);
            }
        });
        window.addEventListener('pagehide', () => saveCurrentDraftNow(false));

        if (typeof resetAllStudy === 'function') {
            const origReset = resetAllStudy;
            resetAllStudy = function() {
                clearDraft();
                const b = document.getElementById('sp-autosave-banner');
                if (b) b.remove();
                return origReset.apply(this, arguments);
            };
        }

        window.addEventListener('load', () => {
            setTimeout(checkAndOfferRecovery, 900);
        });
    } catch (err) {
        console.warn('Módulo autosave_pro V2:', err);
    }
})();
