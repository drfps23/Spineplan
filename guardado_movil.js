// ============================================================================
// MÓDULO INDEPENDIENTE V3 (guardado_movil.js): GUARDADO MÓVIL BILINGÜE (ES / EN)
// Enganche directo a window.setLanguage() + lectura real del idioma en el DOM
// ============================================================================

(function() {
    try {
        const DB_NAME = 'SpinePlanMobileVaultDB';
        const STORE_NAME = 'studies';
        const blobRegistry = new Map();
        let pendingVaultFile = null;

        const TEXTS = {
            es: {
                vaultBtn: (n) => `📱 Estudios en Memoria del Celular (${n})`,
                vaultBtnInit: '📱 Estudios en Memoria del Celular',
                shareTitle: 'Estudio Editable SpinePlan Pro',
                sheetTitle: '📱 Guardar Estudio en Celular',
                savedOk: (name, kb) => `✅ <strong>Guardado en el celular:</strong> El estudio <span class="text-white font-semibold">${name}</span> (${kb} KB) ya quedó respaldado en la bóveda local de tu teléfono para reabrirlo cuando quieras.`,
                sheetDesc: 'Si además deseas guardar el archivo físico en <strong>Archivos (iPhone)</strong>, <strong>Descargas</strong> o <strong>Google Drive</strong>, elige una opción:',
                btnShare: '📤 Guardar en Archivos / Drive / Compartir',
                btnDl: '⬇️ Descargar Archivo (.spine) al Teléfono',
                btnDone: 'Listo (Solo mantener en Bóveda Local)',
                vaultTitle: '📱 Estudios Guardados en el Dispositivo',
                vaultEmpty: 'Todavía no hay estudios guardados en la memoria local de este dispositivo.<br><br>Toca <strong>💾 Descargar Estudio Editable (.spine)</strong> en tu celular para guardarlo aquí automáticamente.',
                btnOpen: '📂 Abrir',
                btnFile: '📤 Archivo',
                btnDel: '🗑️ Borrar',
                vaultFoot: '100% local en tu dispositivo (privado)',
                btnClose: 'Cerrar',
                loaderMissing: 'No se encontró el cargador de estudios en esta pantalla. Abre primero el menú Guardar y Exportar.'
            },
            en: {
                vaultBtn: (n) => `📱 Studies in Device Memory (${n})`,
                vaultBtnInit: '📱 Studies in Device Memory',
                shareTitle: 'SpinePlan Pro Editable Study',
                sheetTitle: '📱 Save Study on Mobile',
                savedOk: (name, kb) => `✅ <strong>Saved on device:</strong> Study <span class="text-white font-semibold">${name}</span> (${kb} KB) is now stored in your phone's local vault so you can reopen it anytime.`,
                sheetDesc: 'If you also want to save the physical file to <strong>Files (iPhone)</strong>, <strong>Downloads</strong>, or <strong>Google Drive</strong>, choose an option:',
                btnShare: '📤 Save to Files / Drive / Share',
                btnDl: '⬇️ Download File (.spine) to Device',
                btnDone: 'Done (Keep in Local Vault Only)',
                vaultTitle: '📱 Studies Saved on This Device',
                vaultEmpty: 'No studies saved in this device\'s local memory yet.<br><br>Tap <strong>💾 Download Editable Study (.spine)</strong> on your phone to store it here automatically.',
                btnOpen: '📂 Open',
                btnFile: '📤 File',
                btnDel: '🗑️ Delete',
                vaultFoot: '100% local on your device (private)',
                btnClose: 'Close',
                loaderMissing: 'Study loader not found on this screen. Please open the Save and Export menu first.'
            }
        };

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
            return TEXTS[getLangKey()];
        }

        function isMobileDevice() {
            return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
                   (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        }

        function openVaultDB() {
            return new Promise((resolve, reject) => {
                const req = indexedDB.open(DB_NAME, 1);
                req.onupgradeneeded = function(e) {
                    const db = e.target.result;
                    if (!db.objectStoreNames.contains(STORE_NAME)) {
                        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
                    }
                };
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => reject(req.error);
            });
        }

        async function saveToMobileVault(filename, textContent) {
            const db = await openVaultDB();
            return new Promise((resolve, reject) => {
                const tx = db.transaction(STORE_NAME, 'readwrite');
                const store = tx.objectStore(STORE_NAME);
                const cleanName = filename || `SpinePlan_${new Date().toISOString().slice(0, 10)}.spine`;
                const record = {
                    id: 'sp_' + Date.now(),
                    name: cleanName,
                    date: new Date().toLocaleString(),
                    sizeKB: Math.max(1, Math.round(textContent.length / 1024)),
                    content: textContent
                };
                store.put(record);
                tx.oncomplete = () => resolve(record);
                tx.onerror = () => reject(tx.error);
            });
        }

        async function listMobileVault() {
            const db = await openVaultDB();
            return new Promise((resolve, reject) => {
                const tx = db.transaction(STORE_NAME, 'readonly');
                const req = tx.objectStore(STORE_NAME).getAll();
                req.onsuccess = () => {
                    const items = (req.result || []).sort((a, b) => (b.id > a.id ? 1 : -1));
                    resolve(items);
                };
                req.onerror = () => reject(req.error);
            });
        }

        async function deleteFromMobileVault(id) {
            const db = await openVaultDB();
            return new Promise((resolve, reject) => {
                const tx = db.transaction(STORE_NAME, 'readwrite');
                tx.objectStore(STORE_NAME).delete(id);
                tx.oncomplete = () => resolve(true);
                tx.onerror = () => reject(tx.error);
            });
        }

        const origCreateObjectURL = URL.createObjectURL.bind(URL);
        const origRevokeObjectURL = URL.revokeObjectURL.bind(URL);

        URL.createObjectURL = function(obj) {
            const url = origCreateObjectURL(obj);
            if (obj instanceof Blob) blobRegistry.set(url, obj);
            return url;
        };

        URL.revokeObjectURL = function(url) {
            if (blobRegistry.has(url)) {
                setTimeout(() => {
                    blobRegistry.delete(url);
                    try { origRevokeObjectURL(url); } catch (e) {}
                }, 60000);
                return;
            }
            return origRevokeObjectURL(url);
        };

        async function extractTextFromAnchor(anchor) {
            const href = anchor.getAttribute('href') || anchor.href || '';
            if (blobRegistry.has(href)) return await blobRegistry.get(href).text();
            if (href.startsWith('blob:') || href.startsWith('data:')) {
                const res = await fetch(href);
                return await res.text();
            }
            return null;
        }

        const origAnchorClick = HTMLAnchorElement.prototype.click;
        let bypassAnchorHook = false;

        HTMLAnchorElement.prototype.click = function() {
            if (bypassAnchorHook) return origAnchorClick.apply(this, arguments);

            const dlName = (this.getAttribute('download') || this.download || '').trim();
            const isSpineFile = dlName.toLowerCase().endsWith('.spine') || dlName.toLowerCase().includes('.spine.');

            if (isSpineFile && isMobileDevice()) {
                const anchorEl = this;
                const finalName = dlName || `SpinePlan_Study_${Date.now()}.spine`;

                extractTextFromAnchor(anchorEl).then(async (textContent) => {
                    if (!textContent) {
                        triggerDirectDownload(anchorEl);
                        return;
                    }
                    let savedRecord = null;
                    try {
                        savedRecord = await saveToMobileVault(finalName, textContent);
                        updateVaultBadgeCount();
                    } catch (err) {
                        console.warn('Vault save error:', err);
                    }
                    showMobileSaveSheet(finalName, textContent, savedRecord);
                }).catch(() => triggerDirectDownload(anchorEl));
                return;
            }

            return origAnchorClick.apply(this, arguments);
        };

        function triggerDirectDownload(anchorOrBlob, filename) {
            try {
                let a;
                let createdUrl = null;
                if (anchorOrBlob instanceof HTMLAnchorElement) {
                    a = anchorOrBlob;
                } else {
                    createdUrl = origCreateObjectURL(anchorOrBlob);
                    a = document.createElement('a');
                    a.href = createdUrl;
                    a.download = filename || 'SpinePlan_Study.spine';
                }
                const wasInDom = document.body.contains(a);
                if (!wasInDom) {
                    a.style.display = 'none';
                    document.body.appendChild(a);
                }
                bypassAnchorHook = true;
                origAnchorClick.call(a);
                bypassAnchorHook = false;
                if (!wasInDom) setTimeout(() => a.remove(), 2000);
                if (createdUrl) setTimeout(() => origRevokeObjectURL(createdUrl), 60000);
            } catch (e) {
                bypassAnchorHook = false;
            }
        }

        async function shareOrSaveFileNative(filename, textContent) {
            const safeName = filename.toLowerCase().endsWith('.spine') ? filename : (filename + '.spine');
            const blob = new Blob([textContent], { type: 'application/json' });

            if (navigator.share) {
                const spineFile = new File([textContent], safeName, { type: 'application/octet-stream' });
                if (!navigator.canShare || navigator.canShare({ files: [spineFile] })) {
                    try {
                        await navigator.share({ title: t().shareTitle, files: [spineFile] });
                        return true;
                    } catch (err) {
                        if (err && err.name === 'AbortError') return false;
                    }
                }
                const jsonFile = new File([textContent], safeName + '.json', { type: 'application/json' });
                if (!navigator.canShare || navigator.canShare({ files: [jsonFile] })) {
                    try {
                        await navigator.share({ title: t().shareTitle, files: [jsonFile] });
                        return true;
                    } catch (err) {
                        if (err && err.name === 'AbortError') return false;
                    }
                }
            }

            triggerDirectDownload(blob, safeName);
            return true;
        }

        function tagProjectInputs() {
            const inputs = document.querySelectorAll('input[type="file"]');
            inputs.forEach(inp => {
                const acc = (inp.getAttribute('accept') || '').toLowerCase();
                const idCls = ((inp.id || '') + ' ' + (inp.className || '') + ' ' + (inp.getAttribute('onchange') || '')).toLowerCase();
                const isImageOnly = acc.includes('image') && !acc.includes('spine') && !acc.includes('json');

                if (!isImageOnly && (acc.includes('spine') || acc.includes('json') || idCls.includes('project') || idCls.includes('spine') || idCls.includes('study') || idCls.includes('load'))) {
                    inp.dataset.spineProjectInput = 'true';
                    if (isMobileDevice() && acc.includes('spine')) inp.removeAttribute('accept');
                }
            });
        }

        const origInputClick = HTMLInputElement.prototype.click;
        HTMLInputElement.prototype.click = function() {
            if (this.type === 'file') {
                if (pendingVaultFile) {
                    const fileToInject = pendingVaultFile;
                    pendingVaultFile = null;
                    try {
                        const dt = new DataTransfer();
                        dt.items.add(fileToInject);
                        this.files = dt.files;
                        this.dispatchEvent(new Event('change', { bubbles: true }));
                        return;
                    } catch (e) {}
                }
                const acc = (this.getAttribute('accept') || '').toLowerCase();
                if (isMobileDevice() && acc.includes('spine')) {
                    this.dataset.spineProjectInput = 'true';
                    this.removeAttribute('accept');
                }
            }
            return origInputClick.apply(this, arguments);
        };

        function findModalButtonByText(keywords) {
            const btns = Array.from(document.querySelectorAll('button'));
            return btns.find(b => {
                if (b.id && b.id.startsWith('sp-mobile-')) return false;
                const txt = (b.innerText || '').toLowerCase();
                return keywords.some(k => txt.includes(k)) && (txt.includes('abrir') || txt.includes('open') || txt.includes('load') || txt.includes('import'));
            });
        }

        function loadRecordIntoSpinePlan(record) {
            try {
                tagProjectInputs();
                const file = new File([record.content], record.name, { type: 'application/json' });

                const existingInput = document.querySelector('input[type="file"][data-spine-project-input="true"]');
                if (existingInput) {
                    const dt = new DataTransfer();
                    dt.items.add(file);
                    existingInput.files = dt.files;
                    existingInput.dispatchEvent(new Event('change', { bubbles: true }));
                    closeAllMobileVaultModals();
                    return true;
                }

                const openBtn = findModalButtonByText(['abrir estudio guardado', 'open saved', 'load study', '.spine']);
                if (openBtn) {
                    pendingVaultFile = file;
                    openBtn.click();
                    setTimeout(() => { pendingVaultFile = null; }, 1500);
                    closeAllMobileVaultModals();
                    return true;
                }

                alert(t().loaderMissing);
                return false;
            } catch (err) {
                return false;
            }
        }

        function closeAllMobileVaultModals() {
            const m1 = document.getElementById('sp-mobile-save-sheet');
            const m2 = document.getElementById('sp-mobile-vault-modal');
            if (m1) m1.remove();
            if (m2) m2.remove();
        }

        function showMobileSaveSheet(filename, textContent, savedRecord) {
            closeAllMobileVaultModals();
            const L = t();
            const sizeKB = savedRecord ? savedRecord.sizeKB : Math.max(1, Math.round(textContent.length / 1024));

            const overlay = document.createElement('div');
            overlay.id = 'sp-mobile-save-sheet';
            overlay.style.zIndex = '2147483646';
            overlay.className = 'fixed inset-0 bg-black/85 flex items-center justify-center p-4 backdrop-blur-sm';
            overlay.innerHTML = `
                <div class="bg-gray-900 border border-purple-500 rounded-xl max-w-sm w-full p-4 space-y-3 text-xs text-gray-200 shadow-2xl" onclick="event.stopPropagation()">
                    <div class="flex justify-between items-center border-b border-gray-800 pb-2">
                        <span class="text-purple-400 font-bold text-sm">${L.sheetTitle}</span>
                        <button type="button" id="sp-mobile-sheet-x" class="text-gray-400 hover:text-white bg-gray-800 rounded px-2 py-0.5 font-bold">×</button>
                    </div>
                    <div class="bg-emerald-950/50 border border-emerald-500/50 rounded-lg p-2.5 text-[11px] text-emerald-200">${L.savedOk(filename, sizeKB)}</div>
                    <p class="text-[11px] text-gray-400 leading-snug">${L.sheetDesc}</p>
                    <div class="space-y-2 pt-1">
                        <button type="button" id="sp-mobile-btn-share" class="w-full bg-purple-600 hover:bg-purple-500 text-white font-bold py-2.5 px-3 rounded-lg text-xs transition-colors">${L.btnShare}</button>
                        <button type="button" id="sp-mobile-btn-dl" class="w-full bg-sky-600 hover:bg-sky-500 text-white font-bold py-2.5 px-3 rounded-lg text-xs transition-colors">${L.btnDl}</button>
                        <button type="button" id="sp-mobile-btn-done" class="w-full bg-gray-800 hover:bg-gray-700 text-gray-200 font-semibold py-2 px-3 rounded-lg text-xs transition-colors">${L.btnDone}</button>
                    </div>
                </div>
            `;

            overlay.addEventListener('click', () => overlay.remove());
            document.body.appendChild(overlay);

            document.getElementById('sp-mobile-sheet-x').onclick = () => overlay.remove();
            document.getElementById('sp-mobile-btn-done').onclick = () => overlay.remove();
            document.getElementById('sp-mobile-btn-share').onclick = async () => await shareOrSaveFileNative(filename, textContent);
            document.getElementById('sp-mobile-btn-dl').onclick = () => {
                const blob = new Blob([textContent], { type: 'application/octet-stream' });
                triggerDirectDownload(blob, filename);
            };
        }

        async function openMobileVaultModal() {
            closeAllMobileVaultModals();
            const L = t();
            let items = [];
            try { items = await listMobileVault(); } catch (e) {}

            const overlay = document.createElement('div');
            overlay.id = 'sp-mobile-vault-modal';
            overlay.style.zIndex = '2147483646';
            overlay.className = 'fixed inset-0 bg-black/85 flex items-center justify-center p-4 backdrop-blur-sm';

            const listHtml = items.length === 0
                ? `<div class="bg-gray-800/60 border border-gray-700 rounded-lg p-4 text-center text-gray-400 text-[11px]">${L.vaultEmpty}</div>`
                : items.map(item => `
                    <div class="bg-gray-800/80 border border-gray-700 rounded-lg p-2.5 flex flex-col gap-2">
                        <div class="flex justify-between items-start gap-2">
                            <div class="min-w-0">
                                <div class="font-bold text-white text-xs truncate">🦴 ${item.name}</div>
                                <div class="text-[10px] text-gray-400">${item.date} • ${item.sizeKB} KB</div>
                            </div>
                        </div>
                        <div class="grid grid-cols-3 gap-1.5">
                            <button type="button" data-vault-open="${item.id}" class="bg-sky-600 hover:bg-sky-500 text-white font-bold py-1.5 px-2 rounded text-[11px]">${L.btnOpen}</button>
                            <button type="button" data-vault-share="${item.id}" class="bg-purple-600 hover:bg-purple-500 text-white font-bold py-1.5 px-2 rounded text-[11px]">${L.btnFile}</button>
                            <button type="button" data-vault-del="${item.id}" class="bg-red-900/70 hover:bg-red-700 text-red-200 font-bold py-1.5 px-2 rounded text-[11px]">${L.btnDel}</button>
                        </div>
                    </div>
                `).join('');

            overlay.innerHTML = `
                <div class="bg-gray-900 border border-sky-500 rounded-xl max-w-md w-full max-h-[85vh] flex flex-col text-xs text-gray-200 shadow-2xl overflow-hidden" onclick="event.stopPropagation()">
                    <div class="flex justify-between items-center bg-gray-950 px-4 py-3 border-b border-gray-800">
                        <span class="text-sky-400 font-bold text-sm">${L.vaultTitle}</span>
                        <button type="button" id="sp-vault-close-x" class="text-gray-400 hover:text-white bg-gray-800 rounded px-2.5 py-1 font-bold">×</button>
                    </div>
                    <div class="p-3.5 overflow-y-auto space-y-2.5 flex-1">${listHtml}</div>
                    <div class="bg-gray-950 px-4 py-2.5 border-t border-gray-800 flex justify-between items-center">
                        <span class="text-[10px] text-gray-400">${L.vaultFoot}</span>
                        <button type="button" id="sp-vault-close-btn" class="bg-gray-800 hover:bg-gray-700 text-white font-bold px-3.5 py-1.5 rounded text-xs">${L.btnClose}</button>
                    </div>
                </div>
            `;

            overlay.addEventListener('click', () => overlay.remove());
            document.body.appendChild(overlay);

            document.getElementById('sp-vault-close-x').onclick = () => overlay.remove();
            document.getElementById('sp-vault-close-btn').onclick = () => overlay.remove();

            overlay.querySelectorAll('[data-vault-open]').forEach(btn => {
                btn.onclick = () => {
                    const rec = items.find(i => i.id === btn.getAttribute('data-vault-open'));
                    if (rec) loadRecordIntoSpinePlan(rec);
                };
            });
            overlay.querySelectorAll('[data-vault-share]').forEach(btn => {
                btn.onclick = async () => {
                    const rec = items.find(i => i.id === btn.getAttribute('data-vault-share'));
                    if (rec) await shareOrSaveFileNative(rec.name, rec.content);
                };
            });
            overlay.querySelectorAll('[data-vault-del]').forEach(btn => {
                btn.onclick = async () => {
                    const id = btn.getAttribute('data-vault-del');
                    await deleteFromMobileVault(id);
                    updateVaultBadgeCount();
                    openMobileVaultModal();
                };
            });
        }

        async function updateVaultBadgeCount() {
            const btn = document.getElementById('sp-mobile-vault-trigger');
            if (!btn) return;
            try {
                const items = await listMobileVault();
                btn.innerText = t().vaultBtn(items.length);
            } catch (e) {
                btn.innerText = t().vaultBtnInit;
            }
        }

        function injectMobileVaultButtonInExportModal() {
            hookSetLanguage();
            tagProjectInputs();
            if (document.getElementById('sp-mobile-vault-trigger')) {
                updateVaultBadgeCount();
                return;
            }

            const openBtn = findModalButtonByText(['abrir estudio guardado', 'open saved', 'load study', '.spine']);
            if (!openBtn || !openBtn.parentNode) return;

            const vaultBtn = document.createElement('button');
            vaultBtn.id = 'sp-mobile-vault-trigger';
            vaultBtn.type = 'button';
            vaultBtn.className = 'w-full mt-2 bg-indigo-600/90 hover:bg-indigo-500 text-white font-bold py-2.5 px-3 rounded-lg text-xs transition-colors border border-indigo-400/50 flex items-center justify-center gap-1.5';
            vaultBtn.innerText = t().vaultBtnInit;
            vaultBtn.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                openMobileVaultModal();
            });

            openBtn.parentNode.insertBefore(vaultBtn, openBtn.nextSibling);
            updateVaultBadgeCount();
        }

        document.addEventListener('spineplan-lang-changed', updateVaultBadgeCount);
        document.addEventListener('click', () => setTimeout(injectMobileVaultButtonInExportModal, 120));
        document.addEventListener('change', () => setTimeout(updateVaultBadgeCount, 80));

        window.addEventListener('load', () => {
            hookSetLanguage();
            tagProjectInputs();
            injectMobileVaultButtonInExportModal();
        });
        hookSetLanguage();
    } catch (err) {
        console.warn('Módulo guardado móvil V3:', err);
    }
})();
