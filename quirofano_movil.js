// ============================================================================
// MÓDULO INDEPENDIENTE V2 (quirofano_movil.js): FLUJO MÓVIL Y BÓVEDA PRO
// (Sin candado de bloqueo para no duplicar tu bloqueo nativo)
// - #7: Auto-minimizado inteligente en Comparar móvil (colapsa Ficha Técnica,
//       Perfil Teórico y Rotación Axial en pantallas pequeñas con expansión en 1 toque)
// - #10: Respaldo Masivo de la Bóveda (Exportar / Importar todos los casos
//        guardados + perfil y logo del cirujano en un único archivo .spvault.json)
// ============================================================================

(function() {
    try {
        const I18N_QM = {
            es: {
                vaultBtn: '💾 Respaldo Masivo de Bóveda (Exportar / Importar)',
                vaultMiniBtn: '💾 Respaldo Masivo',
                vaultTitle: '💾 Respaldo Masivo de la Bóveda',
                vaultSub: 'Transfiere todos tus casos guardados y tu perfil entre PC, tablet y celular',
                vaultScan: 'Analizando memoria local...',
                vaultSummary: 'Contenido detectado en este dispositivo:',
                vaultStudies: 'casos / registros en memoria',
                vaultProfile: 'Perfil y logo del cirujano',
                vaultYes: 'Incluidos',
                vaultNo: 'Sin configurar',
                vaultIncDraft: 'Incluir también el borrador automático reciente',
                vaultExpBtn: '⬇️ Exportar Toda la Bóveda (.spvault.json)',
                vaultImpTitle: 'Restaurar / Importar Bóveda desde Archivo',
                vaultModeMerge: 'Fusionar (conserva tus casos actuales y añade los del respaldo)',
                vaultModeReplace: 'Reemplazar (borra la bóveda actual y deja solo el respaldo)',
                vaultImpBtn: '📂 Seleccionar Archivo de Respaldo (.spvault.json)',
                vaultExpOk: '✅ Respaldo masivo exportado correctamente.',
                vaultExpEmpty: '⚠️ No se encontraron estudios guardados en este dispositivo.',
                vaultImpBad: '⚠️ El archivo seleccionado no es un respaldo válido de SpinePlan Pro.',
                vaultImpOk: '✅ Bóveda restaurada correctamente',
                vaultReloadBtn: '🔄 Recargar ahora para ver todos los casos',
                cmpAutoMinToast: '📱 Paneles minimizados para despejar las radiografías (toca un título para expandir).'
            },
            en: {
                vaultBtn: '💾 Full Vault Backup & Restore (Export / Import)',
                vaultMiniBtn: '💾 Full Backup',
                vaultTitle: '💾 Full Study Vault Backup & Restore',
                vaultSub: 'Move all saved cases and surgeon profile between PC, tablet, and phone',
                vaultScan: 'Scanning local storage...',
                vaultSummary: 'Detected data on this device:',
                vaultStudies: 'stored cases / records',
                vaultProfile: 'Surgeon profile & clinic logo',
                vaultYes: 'Included',
                vaultNo: 'Not set',
                vaultIncDraft: 'Also include latest auto-saved draft',
                vaultExpBtn: '⬇️ Export Entire Vault (.spvault.json)',
                vaultImpTitle: 'Restore / Import Vault from Backup File',
                vaultModeMerge: 'Merge (keeps current cases and adds backup cases)',
                vaultModeReplace: 'Replace all (clears current vault and restores backup only)',
                vaultImpBtn: '📂 Select Backup File (.spvault.json)',
                vaultExpOk: '✅ Full vault backup exported successfully.',
                vaultExpEmpty: '⚠️ No saved studies were found on this device.',
                vaultImpBad: '⚠️ Selected file is not a valid SpinePlan Pro vault backup.',
                vaultImpOk: '✅ Vault restored successfully',
                vaultReloadBtn: '🔄 Reload now to refresh study list',
                cmpAutoMinToast: '📱 Panels auto-minimized for clear mobile viewing (tap any header to expand).'
            }
        };

        const KNOWN_DB_CANDIDATES = [
            'SpinePlanDB', 'SpinePlanMobileDB', 'SpinePlanStudiesDB', 'SpinePlanVaultDB',
            'SpinePlanStorage', 'spineplan_db', 'spineplan_studies', 'SpinePlanLocalDB',
            'SpinePlanAutosaveDB'
        ];

        const AUTOSAVE_DB_NAME = 'SpinePlanAutosaveDB';

        const state = {
            compareObserverStarted: false,
            lastCompareAutoMinTs: 0
        };

        function getLang() {
            try {
                if (typeof currentLang === 'string') return currentLang.toLowerCase().startsWith('es') ? 'es' : 'en';
                if (window.__spLang === 'es' || window.__spLang === 'en') return window.__spLang;
            } catch (e) {}
            return 'en';
        }

        function L() { return I18N_QM[getLang()]; }

        function esc(s) {
            return String(s || '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;');
        }

        function isMobileDevice() {
            return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
                   (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        }

        function isSmallViewport() {
            return window.innerWidth <= 820;
        }

        function showToast(msg) {
            let el = document.getElementById('sp-qm-toast');
            if (!el) {
                el = document.createElement('div');
                el.id = 'sp-qm-toast';
                el.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:2147483646;background:rgba(15,23,42,0.95);color:#f8fafc;border:1px solid #38bdf8;border-radius:999px;padding:7px 14px;font-size:11.5px;font-weight:700;box-shadow:0 8px 24px rgba(0,0,0,0.55);pointer-events:none;max-width:92vw;text-align:center;transition:opacity 0.25s;';
                document.body.appendChild(el);
            }
            el.textContent = msg;
            el.style.opacity = '1';
            clearTimeout(el._t);
            el._t = setTimeout(() => { el.style.opacity = '0'; }, 2800);
        }

        // ====================================================================
        // MEJORA #7: AUTO-MINIMIZADO EN COMPARAR MÓVIL (FICHA TÉCNICA / PERFIL TEÓRICO)
        // ====================================================================
        function isCompareViewCurrentlyActive() {
            if (typeof compareMode !== 'undefined' && compareMode) return true;
            if (typeof isCompareMode !== 'undefined' && isCompareMode) return true;

            const compareIds = ['compare-container', 'compare-view', 'compare-modal', 'comparison-view', 'dual-canvas-container'];
            for (const id of compareIds) {
                const el = document.getElementById(id);
                if (el && !el.classList.contains('hidden')) {
                    const r = el.getBoundingClientRect();
                    if (r.width > 120 && r.height > 120) return true;
                }
            }

            const cmpBtn = Array.from(document.querySelectorAll('header button')).find(b => {
                const txt = (b.textContent || '').toLowerCase();
                return txt.includes('comparar') || txt.includes('compare');
            });
            if (cmpBtn && /(bg-emerald-600|bg-sky-600|bg-blue-600|bg-indigo-600|active|ring-2)/.test(cmpBtn.className || '')) {
                return true;
            }
            return false;
        }

        function collapseFloatingCardCleanly(cardEl) {
            if (!cardEl || cardEl.dataset.spAutoMinDone === '1') return false;
            const rect = cardEl.getBoundingClientRect();
            if (rect.width < 110 || rect.height < 75) return false;

            // 1. Si la tarjeta ya tiene un botón nativo de minimizar (−, _, chevron), úsalo una vez
            const nativeMinBtn = Array.from(cardEl.querySelectorAll('button')).find(b => {
                const txt = (b.textContent || '').trim();
                const meta = `${b.id || ''} ${b.title || ''} ${b.getAttribute('aria-label') || ''} ${b.getAttribute('onclick') || ''}`.toLowerCase();
                if (/close|cerrar|×|&times;/.test(meta) || txt === '×' || txt === 'X') return false;
                return txt === '−' || txt === '-' || txt === '_' || txt === '▾' || txt === '▲' || txt === '▼' || /minim|collaps|toggle/.test(meta);
            });

            if (nativeMinBtn) {
                cardEl.dataset.spAutoMinDone = '1';
                nativeMinBtn.click();
                return true;
            }

            // 2. Si no tiene botón nativo, inyectar un colapsador limpio en su primera fila/título
            const children = Array.from(cardEl.children).filter(c => c.tagName !== 'SCRIPT' && c.tagName !== 'STYLE');
            if (children.length < 2) return false;

            const headerRow = children[0];
            const bodyNodes = children.slice(1);

            let toggleBtn = headerRow.querySelector('.sp-qm-min-btn');
            if (!toggleBtn) {
                toggleBtn = document.createElement('button');
                toggleBtn.type = 'button';
                toggleBtn.className = 'sp-qm-min-btn';
                toggleBtn.style.cssText = 'margin-left:auto;background:rgba(30,41,59,0.9);color:#38bdf8;border:1px solid rgba(56,189,248,0.55);border-radius:6px;padding:1px 7px;font-size:11px;font-weight:800;cursor:pointer;line-height:1.3;flex-shrink:0;';
                headerRow.style.display = headerRow.style.display || 'flex';
                headerRow.style.alignItems = 'center';
                headerRow.style.justifyContent = 'space-between';
                headerRow.style.gap = '6px';
                headerRow.style.cursor = 'pointer';
                headerRow.appendChild(toggleBtn);

                const setCollapsed = (col) => {
                    cardEl.dataset.spCollapsed = col ? '1' : '0';
                    bodyNodes.forEach(n => { n.style.display = col ? 'none' : ''; });
                    toggleBtn.textContent = col ? '▾' : '▴';
                    toggleBtn.title = col ? 'Expand' : 'Minimize';
                };

                toggleBtn.onclick = (e) => {
                    e.preventDefault(); e.stopPropagation();
                    setCollapsed(cardEl.dataset.spCollapsed !== '1');
                };
                headerRow.addEventListener('click', (e) => {
                    if (e.target.closest('button') && !e.target.classList.contains('sp-qm-min-btn')) return;
                    setCollapsed(cardEl.dataset.spCollapsed !== '1');
                });

                setCollapsed(true);
            } else {
                cardEl.dataset.spCollapsed = '1';
                bodyNodes.forEach(n => { n.style.display = 'none'; });
                toggleBtn.textContent = '▾';
            }

            cardEl.dataset.spAutoMinDone = '1';
            return true;
        }

        function autoMinimizeMobileCompareCards(forceRun) {
            if (!isSmallViewport()) return;
            if (!forceRun && !isCompareViewCurrentlyActive()) {
                document.querySelectorAll('[data-sp-auto-min-done="1"]').forEach(el => {
                    delete el.dataset.spAutoMinDone;
                });
                return;
            }

            const now = Date.now();
            if (now - state.lastCompareAutoMinTs < 250) return;

            const keywords = /ficha\s*t[eé]cnica|technical\s*(sheet|summary|data)|perfil\s*(sagital\s*)?te[oó]rico|theoretical\s*(sagittal\s*)?profile|roussouly|abelin|resumen\s*cl[ií]nico|clinical\s*summary|par[aá]metros\s*espinop/i;
            const candidates = new Set();

            const knownCardIds = [
                'results-box', 'results-panel', 'summary-box', 'summary-panel',
                'theoretical-box', 'theory-box', 'theory-panel', 'roussouly-box',
                'ficha-tecnica', 'perfil-teorico', 'compare-summary', 'compare-table-box',
                'sp-rot-live-panel'
            ];
            knownCardIds.forEach(id => {
                const el = document.getElementById(id);
                if (el && !el.classList.contains('hidden')) candidates.add(el);
            });

            const allDivs = document.querySelectorAll('#canvas-container > div, #compare-container div, #compare-view div, main div');
            allDivs.forEach(el => {
                if (!el || el.classList.contains('hidden')) return;
                if (el.id === 'sp-qm-toast' || el.id === 'sp-autosave-banner') return;
                const st = window.getComputedStyle(el);
                if (st.display === 'none' || st.visibility === 'hidden') return;
                if (st.position !== 'absolute' && st.position !== 'fixed') return;

                const firstTxt = (el.firstElementChild ? el.firstElementChild.textContent : el.textContent || '').slice(0, 140);
                if (keywords.test(firstTxt)) {
                    candidates.add(el);
                }
            });

            let minimizedCount = 0;
            candidates.forEach(card => {
                if (card.id === 'sp-rot-live-panel') {
                    const body = document.getElementById('sp-rot-live-body');
                    const btn = document.getElementById('sp-rot-live-min');
                    if (body && !body.classList.contains('hidden') && btn && card.dataset.spAutoMinDone !== '1') {
                        card.dataset.spAutoMinDone = '1';
                        btn.click();
                        minimizedCount++;
                    }
                    return;
                }
                if (collapseFloatingCardCleanly(card)) minimizedCount++;
            });

            if (minimizedCount > 0) {
                state.lastCompareAutoMinTs = now;
                showToast(L().cmpAutoMinToast);
            }
        }

        function initCompareAutoMinHooks() {
            if (state.compareObserverStarted) return;
            state.compareObserverStarted = true;

            ['toggleCompareMode', 'toggleCompare', 'enterCompareMode', 'openCompareMode'].forEach(fnName => {
                if (typeof window[fnName] === 'function' && !window[fnName].__spQmHooked) {
                    const orig = window[fnName];
                    const wrap = function() {
                        const r = orig.apply(this, arguments);
                        setTimeout(() => autoMinimizeMobileCompareCards(false), 180);
                        setTimeout(() => autoMinimizeMobileCompareCards(false), 550);
                        return r;
                    };
                    wrap.__spQmHooked = true;
                    window[fnName] = wrap;
                }
            });

            document.addEventListener('click', (e) => {
                const btn = e.target && e.target.closest ? e.target.closest('button') : null;
                if (!btn) return;
                const txt = `${btn.id || ''} ${btn.textContent || ''} ${btn.getAttribute('onclick') || ''}`.toLowerCase();
                if (txt.includes('comparar') || txt.includes('compare')) {
                    setTimeout(() => autoMinimizeMobileCompareCards(true), 220);
                    setTimeout(() => autoMinimizeMobileCompareCards(false), 650);
                }
            }, true);
        }

        // ====================================================================
        // MEJORA #10: RESPALDO MASIVO DE LA BÓVEDA (EXPORTAR / IMPORTAR TODO)
        // ====================================================================
        function openExistingDB(name) {
            return new Promise((resolve) => {
                let opened = false;
                try {
                    const req = indexedDB.open(name);
                    req.onupgradeneeded = (e) => {
                        if (e.oldVersion === 0) {
                            try { e.target.transaction.abort(); } catch (err) {}
                        }
                    };
                    req.onsuccess = () => {
                        opened = true;
                        const db = req.result;
                        if (db.objectStoreNames.length === 0) {
                            db.close();
                            resolve(null);
                        } else {
                            resolve(db);
                        }
                    };
                    req.onerror = () => resolve(null);
                    req.onblocked = () => { if (!opened) resolve(null); };
                } catch (e) {
                    resolve(null);
                }
            });
        }

        async function discoverAllDatabaseNames() {
            const names = new Set();
            try {
                if (indexedDB && typeof indexedDB.databases === 'function') {
                    const list = await indexedDB.databases();
                    (list || []).forEach(info => { if (info && info.name) names.add(info.name); });
                }
            } catch (e) {}

            KNOWN_DB_CANDIDATES.forEach(n => names.add(n));
            return Array.from(names);
        }

        function blobToBase64(blob) {
            return new Promise((resolve, reject) => {
                const fr = new FileReader();
                fr.onload = () => resolve(fr.result);
                fr.onerror = () => reject(fr.error);
                fr.readAsDataURL(blob);
            });
        }

        function base64ToBlob(dataUrl, fallbackType) {
            const parts = String(dataUrl || '').split(',');
            if (parts.length < 2) return new Blob([], { type: fallbackType || 'application/octet-stream' });
            const mimeMatch = parts[0].match(/:(.*?);/);
            const mime = mimeMatch ? mimeMatch[1] : (fallbackType || 'application/octet-stream');
            const bin = atob(parts[1]);
            const arr = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
            return new Blob([arr], { type: mime });
        }

        async function serializeValueSafe(val) {
            if (val === null || val === undefined || typeof val !== 'object') return val;
            if (typeof Blob !== 'undefined' && val instanceof Blob) {
                const dataUrl = await blobToBase64(val);
                return { __spType: 'Blob', mime: val.type || 'application/octet-stream', dataUrl };
            }
            if (val instanceof Date) {
                return { __spType: 'Date', iso: val.toISOString() };
            }
            if (Array.isArray(val)) {
                const out = [];
                for (let i = 0; i < val.length; i++) out.push(await serializeValueSafe(val[i]));
                return out;
            }
            const out = {};
            const keys = Object.keys(val);
            for (let i = 0; i < keys.length; i++) {
                const k = keys[i];
                if (typeof val[k] === 'function') continue;
                out[k] = await serializeValueSafe(val[k]);
            }
            return out;
        }

        function deserializeValueSafe(val) {
            if (val === null || val === undefined || typeof val !== 'object') return val;
            if (val.__spType === 'Blob' && val.dataUrl) {
                return base64ToBlob(val.dataUrl, val.mime);
            }
            if (val.__spType === 'Date' && val.iso) {
                return new Date(val.iso);
            }
            if (Array.isArray(val)) {
                return val.map(deserializeValueSafe);
            }
            const out = {};
            Object.keys(val).forEach(k => { out[k] = deserializeValueSafe(val[k]); });
            return out;
        }

        async function readStoreRecords(db, storeName) {
            return new Promise((resolve) => {
                try {
                    const tx = db.transaction(storeName, 'readonly');
                    const store = tx.objectStore(storeName);
                    const meta = {
                        name: storeName,
                        keyPath: store.keyPath,
                        autoIncrement: !!store.autoIncrement,
                        records: []
                    };
                    const req = store.openCursor();
                    req.onsuccess = (e) => {
                        const cur = e.target.result;
                        if (cur) {
                            meta.records.push({ key: cur.key, value: cur.value });
                            cur.continue();
                        } else {
                            resolve(meta);
                        }
                    };
                    req.onerror = () => resolve(meta);
                } catch (e) {
                    resolve({ name: storeName, keyPath: null, autoIncrement: false, records: [] });
                }
            });
        }

        function isVaultLocalStorageKey(k) {
            if (!k) return false;
            const low = k.toLowerCase();
            if (/token|auth|session|pass|login/.test(low)) return false;
            return low.startsWith('sp_') || low.includes('spineplan') || low.includes('study') || low.includes('estudio') || low.includes('vault') || low.includes('patient');
        }

        async function collectVaultSnapshot(includeAutosaveDraft) {
            const dbNames = await discoverAllDatabaseNames();
            const databases = [];
            let totalRecords = 0;

            for (const dbName of dbNames) {
                if (!includeAutosaveDraft && dbName === AUTOSAVE_DB_NAME) continue;
                const db = await openExistingDB(dbName);
                if (!db) continue;

                const dbDump = {
                    name: db.name,
                    version: db.version,
                    stores: []
                };

                const storeNames = Array.from(db.objectStoreNames);
                for (const sName of storeNames) {
                    const rawStore = await readStoreRecords(db, sName);
                    const serRecords = [];
                    for (const rec of rawStore.records) {
                        serRecords.push({
                            key: rec.key,
                            value: await serializeValueSafe(rec.value)
                        });
                    }
                    totalRecords += serRecords.length;
                    dbDump.stores.push({
                        name: rawStore.name,
                        keyPath: rawStore.keyPath,
                        autoIncrement: rawStore.autoIncrement,
                        records: serRecords
                    });
                }
                db.close();
                if (dbDump.stores.length > 0) databases.push(dbDump);
            }

            const lsDump = {};
            let lsStudiesCount = 0;
            try {
                for (let i = 0; i < localStorage.length; i++) {
                    const k = localStorage.key(i);
                    if (isVaultLocalStorageKey(k)) {
                        const v = localStorage.getItem(k);
                        lsDump[k] = v;
                        if (k !== 'sp_surgeon' && k !== 'sp_clinic' && k !== 'sp_clinic_logo') {
                            try {
                                const parsed = JSON.parse(v);
                                if (Array.isArray(parsed)) lsStudiesCount += parsed.length;
                                else if (parsed && typeof parsed === 'object') lsStudiesCount += 1;
                            } catch (e) {}
                        }
                    }
                }
            } catch (e) {}

            const hasProfile = !!(localStorage.getItem('sp_surgeon') || localStorage.getItem('sp_clinic') || localStorage.getItem('sp_clinic_logo'));

            return {
                format: 'SpinePlanVaultBackup',
                schemaVersion: 1,
                exportedAt: new Date().toISOString(),
                totalRecords: totalRecords + lsStudiesCount,
                hasProfile,
                databases,
                localStorage: lsDump
            };
        }

        function openOrUpgradeForRestore(dbDump) {
            return new Promise((resolve, reject) => {
                const probe = indexedDB.open(dbDump.name);
                probe.onupgradeneeded = (e) => {
                    const db = e.target.result;
                    (dbDump.stores || []).forEach(st => {
                        if (!db.objectStoreNames.contains(st.name)) {
                            const opts = {};
                            if (st.keyPath !== null && st.keyPath !== undefined) opts.keyPath = st.keyPath;
                            if (st.autoIncrement) opts.autoIncrement = true;
                            db.createObjectStore(st.name, opts);
                        }
                    });
                };
                probe.onsuccess = () => {
                    const db = probe.result;
                    const missing = (dbDump.stores || []).filter(st => !db.objectStoreNames.contains(st.name));
                    if (!missing.length) {
                        resolve(db);
                        return;
                    }
                    const nextVer = db.version + 1;
                    db.close();
                    const up = indexedDB.open(dbDump.name, nextVer);
                    up.onupgradeneeded = (e) => {
                        const udb = e.target.result;
                        missing.forEach(st => {
                            if (!udb.objectStoreNames.contains(st.name)) {
                                const opts = {};
                                if (st.keyPath !== null && st.keyPath !== undefined) opts.keyPath = st.keyPath;
                                if (st.autoIncrement) opts.autoIncrement = true;
                                udb.createObjectStore(st.name, opts);
                            }
                        });
                    };
                    up.onsuccess = () => resolve(up.result);
                    up.onerror = () => reject(up.error);
                };
                probe.onerror = () => reject(probe.error);
            });
        }

        async function restoreVaultFromBackup(backupObj, replaceMode) {
            if (!backupObj || backupObj.format !== 'SpinePlanVaultBackup') {
                throw new Error('INVALID_FORMAT');
            }

            let restoredRecords = 0;
            let restoredStores = 0;

            for (const dbDump of (backupObj.databases || [])) {
                if (!dbDump || !dbDump.name || !Array.isArray(dbDump.stores) || !dbDump.stores.length) continue;
                const db = await openOrUpgradeForRestore(dbDump);
                for (const stDump of dbDump.stores) {
                    if (!db.objectStoreNames.contains(stDump.name)) continue;
                    await new Promise((resolve) => {
                        try {
                            const tx = db.transaction(stDump.name, 'readwrite');
                            const store = tx.objectStore(stDump.name);
                            if (replaceMode) {
                                try { store.clear(); } catch (e) {}
                            }
                            (stDump.records || []).forEach(rec => {
                                const val = deserializeValueSafe(rec.value);
                                try {
                                    if (store.keyPath !== null && store.keyPath !== undefined) {
                                        store.put(val);
                                    } else {
                                        store.put(val, rec.key);
                                    }
                                    restoredRecords++;
                                } catch (e) {
                                    try { store.put(val); restoredRecords++; } catch (e2) {}
                                }
                            });
                            tx.oncomplete = () => { restoredStores++; resolve(true); };
                            tx.onerror = () => resolve(false);
                        } catch (e) {
                            resolve(false);
                        }
                    });
                }
                db.close();
            }

            if (backupObj.localStorage && typeof backupObj.localStorage === 'object') {
                Object.keys(backupObj.localStorage).forEach(k => {
                    if (!isVaultLocalStorageKey(k)) return;
                    const incoming = backupObj.localStorage[k];
                    if (incoming === undefined || incoming === null) return;

                    if (!replaceMode && k !== 'sp_surgeon' && k !== 'sp_clinic' && k !== 'sp_clinic_logo') {
                        try {
                            const curArr = JSON.parse(localStorage.getItem(k) || 'null');
                            const newArr = JSON.parse(incoming);
                            if (Array.isArray(curArr) && Array.isArray(newArr)) {
                                const map = new Map();
                                curArr.forEach((it, idx) => map.set(it && it.id !== undefined ? String(it.id) : `cur_${idx}`, it));
                                newArr.forEach((it, idx) => {
                                    map.set(it && it.id !== undefined ? String(it.id) : `new_${idx}`, it);
                                    restoredRecords++;
                                });
                                localStorage.setItem(k, JSON.stringify(Array.from(map.values())));
                                return;
                            }
                        } catch (e) {}
                    }
                    try { localStorage.setItem(k, incoming); } catch (e) {}
                });
            }

            return { restoredRecords, restoredStores };
        }

        function openVaultBackupModal() {
            const old = document.getElementById('sp-vault-modal');
            if (old) old.remove();

            const tx = L();
            const modal = document.createElement('div');
            modal.id = 'sp-vault-modal';
            modal.style.zIndex = '2147483645';
            modal.className = 'fixed inset-0 bg-black/85 flex items-center justify-center p-3 sm:p-4 backdrop-blur-sm';
            modal.innerHTML = `
                <div class="bg-gray-900 border-2 border-indigo-500 rounded-xl max-w-md w-full max-h-[92vh] overflow-y-auto p-4 space-y-3.5 text-xs text-gray-200 shadow-2xl" onclick="event.stopPropagation()">
                    <div class="flex justify-between items-center border-b border-gray-800 pb-2.5">
                        <div>
                            <h3 class="text-indigo-300 font-bold text-sm">${esc(tx.vaultTitle)}</h3>
                            <p class="text-[10px] text-gray-400">${esc(tx.vaultSub)}</p>
                        </div>
                        <button type="button" id="sp-vm-close" class="text-gray-400 hover:text-white bg-gray-800 rounded px-2.5 py-1 font-bold">&times;</button>
                    </div>

                    <div class="bg-gray-950/90 border border-gray-800 rounded-lg p-3 space-y-2">
                        <div class="text-[10px] font-bold uppercase text-sky-400">${esc(tx.vaultSummary)}</div>
                        <div id="sp-vm-stats" class="text-[11px] text-gray-300">${esc(tx.vaultScan)}</div>
                        <label class="flex items-center gap-2 text-[10.5px] text-gray-300 cursor-pointer select-none pt-1">
                            <input type="checkbox" id="sp-vm-draft" class="accent-indigo-500 w-3.5 h-3.5">
                            <span>${esc(tx.vaultIncDraft)}</span>
                        </label>
                        <button type="button" id="sp-vm-export" class="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-2.5 px-3 rounded-lg text-xs shadow transition-colors">${esc(tx.vaultExpBtn)}</button>
                    </div>

                    <div class="bg-gray-950/90 border border-gray-800 rounded-lg p-3 space-y-2">
                        <div class="text-[10px] font-bold uppercase text-emerald-400">${esc(tx.vaultImpTitle)}</div>
                        <label class="flex items-start gap-2 text-[10.5px] text-gray-200 cursor-pointer">
                            <input type="radio" name="sp-vm-mode" value="merge" checked class="mt-0.5 accent-emerald-500">
                            <span>${esc(tx.vaultModeMerge)}</span>
                        </label>
                        <label class="flex items-start gap-2 text-[10.5px] text-amber-200 cursor-pointer">
                            <input type="radio" name="sp-vm-mode" value="replace" class="mt-0.5 accent-amber-500">
                            <span>${esc(tx.vaultModeReplace)}</span>
                        </label>
                        <input type="file" id="sp-vm-file" accept=".json,.spvault.json,application/json" class="hidden">
                        <button type="button" id="sp-vm-import" class="w-full bg-emerald-700 hover:bg-emerald-600 text-white font-bold py-2.5 px-3 rounded-lg text-xs shadow transition-colors">${esc(tx.vaultImpBtn)}</button>
                    </div>

                    <div id="sp-vm-status" class="text-[11px] text-emerald-300 min-h-[16px]"></div>
                    <button type="button" id="sp-vm-reload" class="hidden w-full bg-sky-600 hover:bg-sky-500 text-white font-bold py-2 px-3 rounded-lg text-xs">${esc(tx.vaultReloadBtn)}</button>
                </div>
            `;

            modal.addEventListener('click', () => modal.remove());
            document.body.appendChild(modal);

            document.getElementById('sp-vm-close').onclick = () => modal.remove();
            document.getElementById('sp-vm-reload').onclick = () => window.location.reload();

            const refreshStats = async () => {
                const incDraft = document.getElementById('sp-vm-draft').checked;
                const snap = await collectVaultSnapshot(incDraft);
                const approxMb = (JSON.stringify(snap).length / (1024 * 1024)).toFixed(2);
                const stEl = document.getElementById('sp-vm-stats');
                if (stEl) {
                    stEl.innerHTML = `
                        <div class="flex justify-between"><span>📦 ${esc(tx.vaultStudies)}:</span><strong class="text-white">${snap.totalRecords}</strong></div>
                        <div class="flex justify-between"><span>🩺 ${esc(tx.vaultProfile)}:</span><strong class="${snap.hasProfile ? 'text-emerald-400' : 'text-gray-500'}">${esc(snap.hasProfile ? tx.vaultYes : tx.vaultNo)}</strong></div>
                        <div class="flex justify-between"><span>⚖️ ~MB:</span><strong class="text-sky-300">${approxMb} MB</strong></div>
                    `;
                }
                return snap;
            };

            let cachedSnap = null;
            refreshStats().then(s => { cachedSnap = s; });

            document.getElementById('sp-vm-draft').onchange = async () => {
                cachedSnap = await refreshStats();
            };

            document.getElementById('sp-vm-export').onclick = async () => {
                const statusEl = document.getElementById('sp-vm-status');
                const incDraft = document.getElementById('sp-vm-draft').checked;
                const snap = cachedSnap || await collectVaultSnapshot(incDraft);
                if (snap.totalRecords === 0 && !snap.hasProfile) {
                    statusEl.className = 'text-[11px] text-amber-300';
                    statusEl.textContent = tx.vaultExpEmpty;
                    return;
                }
                const jsonStr = JSON.stringify(snap);
                const filename = `SpinePlan_Vault_${new Date().toISOString().slice(0, 10)}.spvault.json`;
                const blob = new Blob([jsonStr], { type: 'application/json' });

                if (isMobileDevice() && navigator.share) {
                    try {
                        const file = new File([blob], filename, { type: 'application/json' });
                        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
                            await navigator.share({ title: filename, files: [file] });
                            statusEl.className = 'text-[11px] text-emerald-300';
                            statusEl.textContent = tx.vaultExpOk;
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
                setTimeout(() => URL.revokeObjectURL(url), 12000);

                statusEl.className = 'text-[11px] text-emerald-300';
                statusEl.textContent = tx.vaultExpOk;
            };

            document.getElementById('sp-vm-import').onclick = () => {
                document.getElementById('sp-vm-file').click();
            };

            document.getElementById('sp-vm-file').onchange = async (e) => {
                const file = e.target.files && e.target.files[0];
                e.target.value = '';
                if (!file) return;

                const statusEl = document.getElementById('sp-vm-status');
                const replaceMode = (modal.querySelector('input[name="sp-vm-mode"]:checked')?.value === 'replace');

                try {
                    const txt = await file.text();
                    const parsed = JSON.parse(txt);
                    const res = await restoreVaultFromBackup(parsed, replaceMode);
                    statusEl.className = 'text-[11px] text-emerald-300 font-bold';
                    statusEl.textContent = `${tx.vaultImpOk} (${res.restoredRecords} ${tx.vaultStudies}).`;
                    document.getElementById('sp-vm-reload').classList.remove('hidden');
                    cachedSnap = await refreshStats();
                } catch (err) {
                    statusEl.className = 'text-[11px] text-rose-400 font-bold';
                    statusEl.textContent = tx.vaultImpBad;
                }
            };
        }

        window.openVaultBackupModal = openVaultBackupModal;

        // ====================================================================
        // INYECCIÓN LIMPIA SOLO EN SAVE MODAL Y BÓVEDA MÓVIL (NO TOCA BARRA SUPERIOR)
        // ====================================================================
        function injectControls() {
            const tx = L();

            // Limpieza defensiva por si quedó el botón de candado de una carga previa
            const oldLockBtn = document.getElementById('btn-top-or-lock');
            if (oldLockBtn) oldLockBtn.remove();
            const oldLockPill = document.getElementById('sp-or-lock-pill');
            if (oldLockPill) oldLockPill.remove();

            // 1. Botón Respaldo Masivo dentro de #save-modal
            const saveModal = document.getElementById('save-modal');
            if (saveModal) {
                const container = saveModal.querySelector('.space-y-3') || saveModal.firstElementChild;
                if (container) {
                    let vBtn = document.getElementById('sp-qm-vault-btn');
                    if (!vBtn) {
                        vBtn = document.createElement('button');
                        vBtn.id = 'sp-qm-vault-btn';
                        vBtn.type = 'button';
                        vBtn.className = 'w-full mt-2 bg-indigo-700/90 hover:bg-indigo-600 text-white font-bold py-2.5 px-3 rounded-lg text-xs transition-colors border border-indigo-400/60 flex items-center justify-center gap-1.5';
                        vBtn.onclick = (e) => {
                            e.preventDefault(); e.stopPropagation();
                            if (typeof closeSaveModal === 'function') closeSaveModal();
                            openVaultBackupModal();
                        };
                        container.appendChild(vBtn);
                    }
                    vBtn.innerText = tx.vaultBtn;
                }
            }

            // 2. Botón compacto Respaldo Masivo dentro del modal de "Estudios en Memoria" si está abierto
            const vaultModals = Array.from(document.querySelectorAll('div[class*="fixed"]')).filter(el => {
                if (!el || el.classList.contains('hidden') || el.id === 'sp-vault-modal' || el.id === 'save-modal') return false;
                const txt = (el.textContent || '').slice(0, 220).toLowerCase();
                return /estudios\s+en\s+memoria|memoria\s+del\s+celular|saved\s+studies|local\s+studies|b[oó]veda/.test(txt);
            });
            vaultModals.forEach(vm => {
                let mini = vm.querySelector('#sp-qm-vault-mini');
                if (!mini) {
                    const hdr = vm.querySelector('h3, h2');
                    if (hdr && hdr.parentNode) {
                        mini = document.createElement('button');
                        mini.id = 'sp-qm-vault-mini';
                        mini.type = 'button';
                        mini.style.cssText = 'margin-left:8px;background:#4338ca;color:#fff;border:1px solid #818cf8;border-radius:6px;padding:3px 8px;font-size:10.5px;font-weight:700;cursor:pointer;';
                        mini.onclick = (e) => { e.preventDefault(); e.stopPropagation(); openVaultBackupModal(); };
                        hdr.parentNode.appendChild(mini);
                    }
                }
                if (mini) mini.textContent = tx.vaultMiniBtn;
            });
        }

        if (typeof setLanguage === 'function') {
            const prevLang = setLanguage;
            setLanguage = function(lang) {
                const r = prevLang.apply(this, arguments);
                injectControls();
                return r;
            };
        }

        document.addEventListener('sp-lang-sync', injectControls);
        document.addEventListener('click', () => setTimeout(injectControls, 160));
        window.addEventListener('load', () => {
            injectControls();
            initCompareAutoMinHooks();
            setTimeout(injectControls, 600);
            setTimeout(injectControls, 1500);
        });

        injectControls();
        initCompareAutoMinHooks();
    } catch (err) {
        console.warn('Módulo quirofano_movil V2:', err);
    }
})();
