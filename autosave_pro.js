// ============================================================================
// MÓDULO INDEPENDIENTE (autosave_pro.js): AUTO-GUARDADO SILENCIOSO (MEJORA #1)
// - Protege radiografías y mediciones contra recargas accidentales en iPhone/Safari y PC
// - Guarda automáticamente en IndexedDB local (sin saturar localStorage)
// - Ofrece banner discreto para recuperar el borrador al volver a abrir la app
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

        function captureStagePayload(stKey) {
            const cur = (typeof currentStage !== 'undefined') ? currentStage : 'pre';
            const st = (typeof stageData !== 'undefined' && stageData) ? stageData : { pre: {}, post: {} };
            const src = (stKey === cur)
                ? {
                    bgImage: (typeof bgImage !== 'undefined') ? bgImage : null,
                    measurements: (typeof measurements !== 'undefined') ? measurements : [],
                    results: window.currentResults || {},
                    gazeDirection: (typeof gazeDirection !== 'undefined') ? gazeDirection : 1,
                    cmPerPx: window.cmPerPx || null,
                    ostSimActive: !!window.ostSimActive
                }
                : (st[stKey] || {});

            if (!src.bgImage) return null;
            const imgUrl = encodeImageToDataUrl(src.bgImage);
            if (!imgUrl) return null;

            return {
                imgDataUrl: imgUrl,
                measurements: cloneSafe(src.measurements || [], []),
                results: cloneSafe(src.results || {}, {}),
                gazeDirection: src.gazeDirection || 1,
                cmPerPx: src.cmPerPx || null,
                ostSimActive: !!src.ostSimActive
            };
        }

        async function saveCurrentDraftNow() {
            if (isRestoring) return;
            try {
                const prePayload = captureStagePayload('pre');
                const postPayload = captureStagePayload('post');
                if (!prePayload && !postPayload) return;

                const patCache = window._spPatientCache || {};
                const record = {
                    id: DRAFT_KEY,
                    ts: Date.now(),
                    stage: (typeof currentStage !== 'undefined') ? currentStage : 'pre',
                    patient: cloneSafe(patCache, { name: '', id: '', age: '' }),
                    pre: prePayload,
                    post: postPayload
                };
                await putDraft(record);
            } catch (e) {
                console.warn('Autosave skipped:', e);
            }
        }

        function scheduleAutosave(delayMs) {
            if (isRestoring) return;
            if (saveTimer) clearTimeout(saveTimer);
            saveTimer = setTimeout(saveCurrentDraftNow, delayMs || 2500);
        }

        function loadImageAsync(dataUrl) {
            return new Promise((resolve) => {
                if (!dataUrl) { resolve(null); return; }
                const img = new Image();
                img.onload = () => resolve(img);
                img.onerror = () => resolve(null);
                img.src = dataUrl;
            });
        }

        async function restoreDraftRecord(draft) {
            if (!draft) return;
            isRestoring = true;
            try {
                const [preImg, postImg] = await Promise.all([
                    draft.pre ? loadImageAsync(draft.pre.imgDataUrl) : Promise.resolve(null),
                    draft.post ? loadImageAsync(draft.post.imgDataUrl) : Promise.resolve(null)
                ]);

                if (typeof stageData !== 'undefined' && stageData) {
                    if (preImg && draft.pre) {
                        stageData.pre = {
                            ...(stageData.pre || {}),
                            bgImage: preImg,
                            measurements: cloneSafe(draft.pre.measurements || [], []),
                            results: cloneSafe(draft.pre.results || {}, {}),
                            gazeDirection: draft.pre.gazeDirection || 1,
                            cmPerPx: draft.pre.cmPerPx || null,
                            ostSimActive: false
                        };
                    }
                    if (postImg && draft.post) {
                        stageData.post = {
                            ...(stageData.post || {}),
                            bgImage: postImg,
                            measurements: cloneSafe(draft.post.measurements || [], []),
                            results: cloneSafe(draft.post.results || {}, {}),
                            gazeDirection: draft.post.gazeDirection || 1,
                            cmPerPx: draft.post.cmPerPx || null,
                            ostSimActive: false
                        };
                    }
                }

                if (draft.patient) {
                    window._spPatientCache = cloneSafe(draft.patient, { name: '', id: '', age: '' });
                }

                const targetStage = (draft.stage === 'post' && postImg) ? 'post' : (preImg ? 'pre' : 'post');
                const activeData = (typeof stageData !== 'undefined' && stageData) ? stageData[targetStage] : null;

                if (typeof switchStage === 'function') {
                    // Cargar la fase activa con la lógica nativa si existe
                    currentStage = targetStage;
                    if (activeData && activeData.bgImage) {
                        bgImage = activeData.bgImage;
                        measurements = activeData.measurements || [];
                        gazeDirection = activeData.gazeDirection || 1;
                        window.cmPerPx = activeData.cmPerPx || null;
                        window.currentResults = activeData.results || {};
                    }
                    try { switchStage(targetStage); } catch (e) {}
                } else if (activeData && activeData.bgImage) {
                    currentStage = targetStage;
                    bgImage = activeData.bgImage;
                    measurements = activeData.measurements || [];
                    gazeDirection = activeData.gazeDirection || 1;
                    window.cmPerPx = activeData.cmPerPx || null;
                    window.currentResults = activeData.results || {};
                }

                if (typeof fitImageToCanvas === 'function') {
                    try { fitImageToCanvas(); } catch (e) {}
                }
                if (typeof draw === 'function') draw();

                const msg = getLang() === 'es'
                    ? '✅ Borrador recuperado automáticamente.'
                    : '✅ Unsaved session draft restored.';
                if (typeof updateStatus === 'function') updateStatus(msg);
            } catch (e) {
                console.warn('Error restoring draft:', e);
            } finally {
                isRestoring = false;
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
            // Si ya cargó una placa manualmente, no molestar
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

        // Eventos silenciosos de guardado (al soltar trazo, cambiar archivo o salir a otra app)
        document.addEventListener('mouseup', () => scheduleAutosave(2500), true);
        document.addEventListener('touchend', () => scheduleAutosave(2500), { passive: true });
        document.addEventListener('change', () => scheduleAutosave(1500), true);

        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') {
                saveCurrentDraftNow();
            }
        });
        window.addEventListener('pagehide', saveCurrentDraftNow);

        // Si el usuario limpia intencionalmente el estudio, limpiar también el borrador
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
        console.warn('Módulo autosave_pro:', err);
    }
})();
