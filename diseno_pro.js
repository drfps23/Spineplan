// ============================================================================
// MÓDULO INDEPENDIENTE V6 (diseno_pro.js): INTERFAZ UNIFICADA, COORDINADOR 7D (S2AI/ADR) Y MÓVIL/TABLET FIX
// - FIX MÓVIL/TABLET: Blinda el botón/label verde de subir foto (#imageLoader)
//   y TODOS los botones/iconos de la barra superior con flex-shrink: 0 para que
//   nunca se aplasten en celulares ni tablets
// - FIX SCROLL BARRA LATERAL (iOS/Android): Coloca la barra de filtro
//   (Todo | Sagital | Coronal AP | Cervical) fija bajo "Sistema Listo" para que
//   ningún módulo se asome detrás al hacer scroll
// - FIX FLECHAS DE ACORDEÓN: Usa CSS ::after inmune a traducciones (setLanguage)
// - Coordinador de paneles flotantes + auto-ajuste al rotar celular/tablet
// - Indicador de calibración (📏 Sin calibrar / Calibrado) + normalizador ASC-R
// ============================================================================

(function() {
    try {
        const I18N_UI = {
            es: {
                all: 'Todo',
                sag: 'Sagital',
                cor: 'Coronal AP',
                cerv: 'Cervical',
                expandAll: 'Expandir todo',
                collapseAll: 'Colapsar todo',
                calOk: '📏 Calibrado',
                calNo: '📏 Sin calibrar',
                calOkTip: 'Radiografía calibrada en cm/mm — Toca para recalibrar',
                calNoTip: 'Sin calibrar (medidas en px) — Toca para calibrar'
            },
            en: {
                all: 'All',
                sag: 'Sagittal',
                cor: 'Coronal AP',
                cerv: 'Cervical',
                expandAll: 'Expand all',
                collapseAll: 'Collapse all',
                calOk: '📏 Calibrated',
                calNo: '📏 Uncalibrated',
                calOkTip: 'X-Ray calibrated in cm/mm — Tap to recalibrate',
                calNoTip: 'Uncalibrated (px units) — Tap to calibrate'
            }
        };

        const state = {
            filter: 'all',          // 'all' | 'sag' | 'cor' | 'cerv'
            allExpanded: false,
            coordBusy: false
        };

        function getLang() {
            try {
                if (typeof currentLang === 'string') return currentLang.toLowerCase().startsWith('es') ? 'es' : 'en';
                if (window.__spLang === 'es' || window.__spLang === 'en') return window.__spLang;
            } catch (e) {}
            return 'en';
        }

        function L() { return I18N_UI[getLang()]; }

        // ====================================================================
        // 1. HOJA DE ESTILOS UNIFICADA + BLINDAJE RESPONSIVE BARRA SUPERIOR
        // ====================================================================
        function injectUnifiedThemeCSS() {
            const old = document.getElementById('sp-pro-theme-css');
            if (old) old.remove();
            const style = document.createElement('style');
            style.id = 'sp-pro-theme-css';
            style.textContent = `
                /* Blindaje total de la barra superior en celulares y tablets:
                   ningún botón, select ni <label> de subir imagen puede aplastarse */
                header button,
                header label,
                header select,
                header a,
                .sp-icon-strip-scroll > * {
                    flex-shrink: 0 !important;
                    white-space: nowrap !important;
                }
                .sp-icon-strip-scroll {
                    -webkit-overflow-scrolling: touch;
                    scrollbar-width: none;
                }
                .sp-icon-strip-scroll::-webkit-scrollbar {
                    display: none;
                }
                header label.sp-upload-fix,
                header button.sp-upload-fix {
                    display: inline-flex !important;
                    align-items: center !important;
                    justify-content: center !important;
                    flex-shrink: 0 !important;
                    min-width: 36px !important;
                    min-height: 32px !important;
                    padding: 5px 9px !important;
                    overflow: visible !important;
                    box-sizing: border-box !important;
                }
                header label.sp-upload-fix svg,
                header button.sp-upload-fix svg {
                    flex-shrink: 0 !important;
                }

                /* Scrollbars delgados y discretos en toda la app */
                aside::-webkit-scrollbar,
                #sidebar::-webkit-scrollbar,
                [class*="overflow-y-auto"]::-webkit-scrollbar {
                    width: 5px;
                    height: 5px;
                }
                aside::-webkit-scrollbar-track,
                #sidebar::-webkit-scrollbar-track,
                [class*="overflow-y-auto"]::-webkit-scrollbar-track {
                    background: rgba(2, 6, 23, 0.35);
                }
                aside::-webkit-scrollbar-thumb,
                #sidebar::-webkit-scrollbar-thumb,
                [class*="overflow-y-auto"]::-webkit-scrollbar-thumb {
                    background: rgba(100, 116, 139, 0.55);
                    border-radius: 999px;
                }
                aside::-webkit-scrollbar-thumb:hover,
                #sidebar::-webkit-scrollbar-thumb:hover,
                [class*="overflow-y-auto"]::-webkit-scrollbar-thumb:hover {
                    background: rgba(56, 189, 248, 0.75);
                }

                /* Sliders uniformes y cómodos para dedo/mouse */
                input[type="range"] {
                    height: 5px;
                    border-radius: 999px;
                    cursor: pointer;
                }
                @media (pointer: coarse) {
                    input[type="range"] {
                        height: 8px;
                    }
                }

                /* Tarjetas del menú lateral tipo acordeón con flecha CSS ::after inmune a traducciones */
                .sp-acc-card {
                    transition: border-color 0.18s ease, box-shadow 0.18s ease;
                    border-radius: 10px !important;
                }
                .sp-acc-card[data-sp-open="1"] {
                    box-shadow: 0 4px 14px rgba(2, 6, 23, 0.45);
                }
                .sp-acc-hdr {
                    display: flex !important;
                    align-items: center !important;
                    justify-content: space-between !important;
                    gap: 8px;
                    cursor: pointer;
                    user-select: none;
                    -webkit-user-select: none;
                    transition: filter 0.15s ease;
                }
                .sp-acc-hdr:hover {
                    filter: brightness(1.12);
                }
                .sp-acc-hdr::after {
                    content: '▾';
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    width: 20px;
                    height: 20px;
                    border-radius: 6px;
                    background: rgba(15, 23, 42, 0.62);
                    color: rgba(226, 232, 240, 0.92);
                    font-size: 13px;
                    font-weight: 800;
                    flex-shrink: 0;
                    transition: transform 0.18s ease;
                }
                .sp-acc-card[data-sp-open="0"] > .sp-acc-hdr::after {
                    transform: rotate(-90deg);
                }

                /* Barra de filtro de proyección fija (sin que se asomen tarjetas arriba) */
                #sp-proj-filter-bar {
                    z-index: 20;
                    background: #0b1220;
                    border-bottom: 1px solid rgba(51, 65, 85, 0.9);
                    padding: 8px 10px;
                    flex-shrink: 0;
                }
                #sp-proj-filter-bar.sp-pf-sticky-fallback {
                    position: sticky;
                    top: 0;
                    border: 1px solid rgba(51, 65, 85, 0.9);
                    border-radius: 10px;
                    margin-bottom: 8px;
                    box-shadow: 0 -18px 0 0 #0b1220, 0 6px 16px rgba(0, 0, 0, 0.45);
                }
                .sp-pf-btn {
                    flex: 1;
                    padding: 5px 4px;
                    border-radius: 7px;
                    font-size: 10px;
                    font-weight: 700;
                    border: 1px solid rgba(51, 65, 85, 0.85);
                    background: rgba(15, 23, 42, 0.9);
                    color: #94a3b8;
                    cursor: pointer;
                    transition: all 0.15s ease;
                    white-space: nowrap;
                }
                .sp-pf-btn:hover {
                    color: #f8fafc;
                    border-color: rgba(56, 189, 248, 0.6);
                }
                .sp-pf-btn.sp-pf-active {
                    background: linear-gradient(135deg, #0284c7, #0369a1);
                    color: #ffffff;
                    border-color: #38bdf8;
                    box-shadow: 0 2px 8px rgba(2, 132, 199, 0.35);
                }

                /* Paneles flotantes con aspecto uniforme */
                #sp-cage-float-panel,
                #implants-box,
                #sp-rot-live-panel,
                #sp-cor-float-panel,
                #sp-cerv-float-panel,
                #sp-adv-imp-panel {
                    box-shadow: 0 14px 36px rgba(0, 0, 0, 0.65) !important;
                }

                /* Insignia de calibración en la barra superior */
                #sp-cal-badge {
                    display: inline-flex;
                    align-items: center;
                    gap: 4px;
                    flex-shrink: 0;
                    padding: 4px 8px;
                    border-radius: 999px;
                    font-size: 10.5px;
                    font-weight: 800;
                    line-height: 1.1;
                    cursor: pointer;
                    white-space: nowrap;
                    transition: all 0.18s ease;
                }
            `;
            document.head.appendChild(style);
        }

        // Blindaje JS directo sobre el botón/label de carga de radiografía (#imageLoader)
        // y todos los hijos de la barra de iconos en header (cubre iOS Safari, Android y tablets)
        function fixHeaderIconsLayout() {
            const header = document.querySelector('header');
            if (!header) return;

            const loader = document.getElementById('imageLoader');
            const uploadTargets = new Set();

            if (loader) {
                const parentLbl = loader.closest('label, button');
                if (parentLbl && header.contains(parentLbl)) uploadTargets.add(parentLbl);
                const forLbl = header.querySelector('label[for="imageLoader"]');
                if (forLbl) uploadTargets.add(forLbl);
            }
            header.querySelectorAll('label').forEach(lbl => {
                if (lbl.querySelector('input[type="file"]') || lbl.getAttribute('for') === 'imageLoader') {
                    uploadTargets.add(lbl);
                }
            });
            header.querySelectorAll('button').forEach(b => {
                const oc = (b.getAttribute('onclick') || '').toLowerCase();
                if (oc.includes('imageloader') || oc.includes('upload')) uploadTargets.add(b);
            });

            uploadTargets.forEach(el => {
                el.classList.add('sp-upload-fix');
                el.style.flexShrink = '0';
                el.style.minWidth = '36px';
                el.style.minHeight = '32px';
                el.style.whiteSpace = 'nowrap';
            });

            const toolbar = findHeaderToolbarRow(header);
            if (toolbar) {
                Array.from(toolbar.children).forEach(child => {
                    if (child && child.style) {
                        child.style.flexShrink = '0';
                        if (child.tagName === 'LABEL' || child.tagName === 'BUTTON') {
                            child.style.whiteSpace = 'nowrap';
                        }
                    }
                });
            }
        }

        // ====================================================================
        // 2. MENÚ LATERAL EN ACORDEONES + FILTRO POR PROYECCIÓN
        // ====================================================================
        function getSidebarCardsContainer() {
            const mod7 = document.querySelector('[data-i18n="mod_7"]');
            if (mod7 && mod7.parentElement && mod7.parentElement.parentNode) {
                return mod7.parentElement.parentNode;
            }
            const knownIds = ['sp-cage-card', 'sp-rot-card', 'sp-cor-card'];
            for (const id of knownIds) {
                const el = document.getElementById(id);
                if (el && el.parentNode) return el.parentNode;
            }
            return null;
        }

        function classifyCardProjections(card) {
            const id = (card.id || '').toLowerCase();
            const hdrEl = card.firstElementChild;
            const hdrI18n = hdrEl ? (hdrEl.getAttribute('data-i18n') || '').toLowerCase() : '';
            const hdrTxt = (hdrEl ? hdrEl.textContent : '').toLowerCase();
            const fullTxt = (card.textContent || '').toLowerCase();

            // Tarjetas transversales siempre visibles
            if (/calibr|escala|scale|visor|brillo|bright|contrast|zoom|imagen|image|patient|pacient|b[aá]sic|basic|regla|ruler|mapeo|mapping|mod_1\b/.test(hdrI18n + ' ' + hdrTxt)) {
                return ['all', 'sag', 'cor', 'cerv'];
            }
            if (id === 'sp-rot-card' || id === 'sp-cor-card' || /rotaci[oó]n|axial|nash|raimondi|bending|balance\s*coronal|plano\s*coronal|hombro|oblicuidad|c7-s1|t7-s1|\bbao\b/.test(hdrTxt)) {
                return ['all', 'cor'];
            }
            if (id === 'sp-cage-card' || id === 'sp-adv-imp-card' || /intersom|cage|alif|tlif|xlif|s2ai|il[ií]aco|\badr\b/.test(hdrTxt)) {
                return ['all', 'sag', 'cor', 'cerv'];
            }
            if (/asc-r|ascr|vbt|tether|tornillo|screw|barra|rod/.test(hdrTxt)) {
                return ['all', 'sag', 'cor'];
            }
            if (/osteotom|schwab|espondilolist|spondylolist|meyerding/.test(hdrTxt)) {
                return ['all', 'sag'];
            }
            if (id === 'sp-cerv-card' || (/cervic|c2|csva|c0-c2|t1 slope|acdf/.test(hdrTxt) && !/lumbar|l1-s1|p[eé]lvic|pelvic/.test(hdrTxt))) {
                return ['all', 'cerv'];
            }
            if (/coronal|escoliosis|scoliosis|cobb\s*cor|csvl/.test(hdrTxt) && !/sagital|sagittal/.test(hdrTxt)) {
                return ['all', 'cor'];
            }
            if (/sagital|sagittal|espinop|spinopel|roussouly|abelin|genevois|\beia\b|\bgap\b|global\s*tilt|lordos|cifos|kyph|sva|p[eé]lvic|pelvic|mod_7\b|mod_8\b/.test(hdrI18n + ' ' + hdrTxt)) {
                return ['all', 'sag'];
            }

            const tags = ['all'];
            if (/sagital|sagittal|l1-s1|l4-s1|t4-pa|l1-pa|sva|\bpi\b|\bpt\b|\bss\b|osteotom|roussouly|abelin|genevois|\bgap\b|espondilolist/.test(fullTxt)) tags.push('sag');
            if (/coronal|csvl|asc-r|ascr|vbt|cobb|nash|axial|bending|t1\s*tilt|clavic|oblicuidad|c7-s1|t7-s1|\bbao\b|ap\b/.test(fullTxt)) tags.push('cor');
            if (/cervic|c2-c7|c2\s*tilt|csva|acdf/.test(fullTxt)) tags.push('cerv');
            if (tags.length === 1) return ['all', 'sag', 'cor', 'cerv'];
            return tags;
        }

        function isModuleCardElement(el) {
            if (!el || el.tagName !== 'DIV' || el.id === 'sp-proj-filter-bar') return false;
            const kids = Array.from(el.children).filter(c => c.tagName !== 'SCRIPT' && c.tagName !== 'STYLE');
            if (kids.length < 2) return false;
            const cls = (el.className || '').toLowerCase();
            return cls.includes('border') && (cls.includes('rounded') || cls.includes('overflow-hidden'));
        }

        function setCardOpenState(card, open) {
            const kids = Array.from(card.children).filter(c => c.tagName !== 'SCRIPT' && c.tagName !== 'STYLE');
            if (kids.length < 2) return;
            const bodyNodes = kids.slice(1);
            card.dataset.spOpen = open ? '1' : '0';
            bodyNodes.forEach(n => {
                n.style.display = open ? '' : 'none';
            });
        }

        function getAllAccordionCards(container) {
            if (!container) return [];
            return Array.from(container.children).filter(isModuleCardElement);
        }

        function applyProjectionFilter(filterKey) {
            state.filter = filterKey || 'all';
            const container = getSidebarCardsContainer();
            if (!container) return;

            const cards = getAllAccordionCards(container);
            cards.forEach(card => {
                if (card.dataset.spMergedHidden === '1') {
                    card.style.display = 'none';
                    return;
                }
                const tags = (card.dataset.spProjTags || 'all,sag,cor,cerv').split(',');
                const visible = (state.filter === 'all') || tags.includes(state.filter);
                card.style.display = visible ? '' : 'none';
            });

            const visibleCards = cards.filter(c => c.style.display !== 'none');
            const anyOpen = visibleCards.some(c => c.dataset.spOpen === '1');
            if (!anyOpen && visibleCards.length > 0) {
                setCardOpenState(visibleCards[0], true);
            }

            const bar = document.getElementById('sp-proj-filter-bar');
            if (bar) {
                bar.querySelectorAll('[data-sp-pf]').forEach(btn => {
                    btn.classList.toggle('sp-pf-active', btn.getAttribute('data-sp-pf') === state.filter);
                });
            }
        }

        function mountFilterBarCleanly(container, bar) {
            // Si el contenedor de tarjetas es el área con scroll dentro de un <aside> flex-col,
            // colocar #sp-proj-filter-bar justo ARRIBA del área con scroll (debajo de "Sistema Listo")
            // para evitar que en iPhone/Safari se asomen tarjetas por encima del filtro al hacer scroll.
            try {
                const cSt = window.getComputedStyle(container);
                const parent = container.parentNode;
                const pSt = parent ? window.getComputedStyle(parent) : null;
                const containerScrolls = /(auto|scroll)/.test(cSt.overflowY || '');
                const parentIsFlexCol = !!(pSt && pSt.display.includes('flex') && pSt.flexDirection === 'column');

                if (containerScrolls && parent && parentIsFlexCol) {
                    bar.classList.remove('sp-pf-sticky-fallback');
                    if (bar.parentNode !== parent || bar.nextElementSibling !== container) {
                        parent.insertBefore(bar, container);
                    }
                    return;
                }
            } catch (e) {}

            // Fallback: sticky con máscara sólida superior
            bar.classList.add('sp-pf-sticky-fallback');
            if (bar.parentNode !== container) {
                container.insertBefore(bar, container.firstElementChild);
            }
        }

        function setHeaderNumberPrefix(hdrEl, prefixStr) {
            if (!hdrEl) return;
            const walker = document.createTreeWalker(hdrEl, NodeFilter.SHOW_TEXT, null);
            let node;
            while ((node = walker.nextNode())) {
                if (node.nodeValue && node.nodeValue.trim().length > 0) {
                    const clean = node.nodeValue.replace(/^\s*\d+[A-Za-z]?\.\s*/, '');
                    const nextVal = prefixStr + clean;
                    if (node.nodeValue !== nextVal) {
                        node.nodeValue = nextVal;
                    }
                    return;
                }
            }
        }

        function renumberSidebarModules() {
            const container = getSidebarCardsContainer();
            if (!container) return;
            const cards = getAllAccordionCards(container);
            let seqNum = 0;

            cards.forEach(card => {
                if (card.dataset.spMergedHidden === '1') return;
                const hdr = card.firstElementChild;
                if (!hdr) return;

                const hdrI18n = (hdr.getAttribute('data-i18n') || '').toLowerCase();
                const cleanTxt = (hdr.textContent || '').replace(/^\s*\d+[A-Za-z]?\.\s*/, '').trim().toLowerCase();

                // Mantener 7B (Tornillos/ASC-R), 7C (Cajas) y 7D (S2AI/Ilíaco/ADR) como sub-bloques de 7. Osteotomías
                const is7B = (hdrI18n === 'mod_7b_imp') || (/tornillo|screw|barra|rod|asc-r/.test(cleanTxt) && !/placa\s*acdf|cervic|s2ai|il[ií]ac/.test(cleanTxt));
                const is7C = (card.id === 'sp-cage-card' || hdrI18n === 'mod_7c_cage' || /cajas?\s*intersom|interbody\s*cages?/.test(cleanTxt));
                const is7D = (card.id === 'sp-adv-imp-card' || hdrI18n === 'mod_7d_adv' || /s2ai|fijaci[oó]n\s*p[eé]lvica|pelvic\s*fixation|pr[oó]tesis\s*adr/.test(cleanTxt));

                if (is7B && seqNum >= 7) {
                    setHeaderNumberPrefix(hdr, `${seqNum}B. `);
                    return;
                }
                if (is7C && seqNum >= 7) {
                    setHeaderNumberPrefix(hdr, `${seqNum}C. `);
                    return;
                }
                if (is7D && seqNum >= 7) {
                    setHeaderNumberPrefix(hdr, `${seqNum}D. `);
                    return;
                }

                seqNum += 1;
                setHeaderNumberPrefix(hdr, `${seqNum}. `);
            });
        }

        function ensureSidebarFilterAndAccordions() {
            const container = getSidebarCardsContainer();
            if (!container) return;

            let bar = document.getElementById('sp-proj-filter-bar');
            if (!bar) {
                bar = document.createElement('div');
                bar.id = 'sp-proj-filter-bar';
                bar.innerHTML = `
                    <div style="display:flex;gap:4px;align-items:center;">
                        <button type="button" data-sp-pf="all" class="sp-pf-btn sp-pf-active"></button>
                        <button type="button" data-sp-pf="sag" class="sp-pf-btn"></button>
                        <button type="button" data-sp-pf="cor" class="sp-pf-btn"></button>
                        <button type="button" data-sp-pf="cerv" class="sp-pf-btn"></button>
                        <button type="button" id="sp-acc-toggle-all" style="flex:0 0 auto;padding:5px 7px;border-radius:7px;font-size:11px;font-weight:800;border:1px solid rgba(71,85,105,0.85);background:rgba(30,41,59,0.9);color:#cbd5e1;cursor:pointer;line-height:1;" title="Expand / Collapse All">⊞</button>
                    </div>
                `;

                bar.querySelectorAll('[data-sp-pf]').forEach(btn => {
                    btn.onclick = () => applyProjectionFilter(btn.getAttribute('data-sp-pf'));
                });
                bar.querySelector('#sp-acc-toggle-all').onclick = () => {
                    const cards = getAllAccordionCards(container).filter(c => c.style.display !== 'none');
                    state.allExpanded = !state.allExpanded;
                    cards.forEach((c, idx) => setCardOpenState(c, state.allExpanded ? true : (idx === 0)));
                    refreshFilterBarLabels();
                };
            }

            mountFilterBarCleanly(container, bar);
            refreshFilterBarLabels();

            const cards = getAllAccordionCards(container);
            const firstRun = !container.dataset.spAccBooted;

            cards.forEach((card, idx) => {
                card.dataset.spProjTags = classifyCardProjections(card).join(',');
                if (card.dataset.spAccInit === '1') return;

                const kids = Array.from(card.children).filter(c => c.tagName !== 'SCRIPT' && c.tagName !== 'STYLE');
                if (kids.length < 2) return;
                const hdr = kids[0];

                card.classList.add('sp-acc-card');
                hdr.classList.add('sp-acc-hdr');

                // Eliminar cualquier span viejo de V1–V3 (ahora usamos ::after en CSS inmune a setLanguage)
                const oldChev = hdr.querySelector('.sp-acc-chev');
                if (oldChev) oldChev.remove();

                hdr.addEventListener('click', (e) => {
                    if (e.target.closest('button, input, select, a')) return;
                    const currentlyOpen = (card.dataset.spOpen === '1');
                    if (currentlyOpen) {
                        setCardOpenState(card, false);
                    } else {
                        if (!state.allExpanded) {
                            getAllAccordionCards(container).forEach(other => {
                                if (other !== card && other.dataset.spOpen === '1') {
                                    setCardOpenState(other, false);
                                }
                            });
                        }
                        setCardOpenState(card, true);
                    }
                });

                setCardOpenState(card, firstRun ? (idx < 2) : false);
                card.dataset.spAccInit = '1';
            });

            if (firstRun) {
                container.dataset.spAccBooted = '1';
            }

            renumberSidebarModules();
            applyProjectionFilter(state.filter);
        }

        function refreshFilterBarLabels() {
            const tx = L();
            const bar = document.getElementById('sp-proj-filter-bar');
            if (!bar) return;
            const map = { all: tx.all, sag: tx.sag, cor: tx.cor, cerv: tx.cerv };
            bar.querySelectorAll('[data-sp-pf]').forEach(btn => {
                const k = btn.getAttribute('data-sp-pf');
                if (map[k]) btn.textContent = map[k];
            });
            const tBtn = document.getElementById('sp-acc-toggle-all');
            if (tBtn) {
                tBtn.textContent = state.allExpanded ? '⊟' : '⊞';
                tBtn.title = state.allExpanded ? tx.collapseAll : tx.expandAll;
            }
        }

        // ====================================================================
        // 3. COORDINADOR DE PANELES FLOTANTES + AUTO-CLAMP AL ROTAR TABLET/MÓVIL
        // ====================================================================
        const FLOATING_PANELS = [
            { id: 'sp-cage-float-panel', bodyId: 'sp-cage-fl-body', minBtnId: 'sp-cage-fl-min' },
            { id: 'implants-box',        bodyId: 'rod-modal-body',  minBtnId: 'rod-modal-min' },
            { id: 'sp-rot-live-panel',   bodyId: 'sp-rot-live-body', minBtnId: 'sp-rot-live-min' },
            { id: 'sp-cor-float-panel',  bodyId: 'sp-cor-fl-body',   minBtnId: 'sp-cor-fl-min' },
            { id: 'sp-cerv-float-panel', bodyId: 'sp-cerv-fl-body',  minBtnId: 'sp-cerv-fl-min' },
            { id: 'sp-adv-imp-panel',    bodyId: 'sp-adv-fl-body',   minBtnId: 'sp-adv-fl-min' }
        ];

        function isPanelExpanded(spec) {
            const p = document.getElementById(spec.id);
            const b = document.getElementById(spec.bodyId);
            if (!p || p.classList.contains('hidden')) return false;
            if (!b) return true;
            return !b.classList.contains('hidden') && window.getComputedStyle(b).display !== 'none';
        }

        function collapseOtherPanels(activePanelId) {
            if (state.coordBusy) return;
            state.coordBusy = true;
            try {
                FLOATING_PANELS.forEach(spec => {
                    if (spec.id === activePanelId) return;
                    if (!isPanelExpanded(spec)) return;
                    const minBtn = document.getElementById(spec.minBtnId);
                    if (minBtn) minBtn.click();
                    else {
                        const b = document.getElementById(spec.bodyId);
                        if (b) b.classList.add('hidden');
                    }
                });
            } finally {
                setTimeout(() => { state.coordBusy = false; }, 120);
            }
        }

        function clampFloatingPanelsToViewport() {
            const allIds = [...FLOATING_PANELS.map(s => s.id), 'sp-ref-panel', 'sp-dicom-wl-panel'];
            allIds.forEach(id => {
                const p = document.getElementById(id);
                if (!p || p.classList.contains('hidden')) return;
                if (!p.style.left || p.style.left === 'auto') return;
                const pw = p.offsetParent ? p.offsetParent.clientWidth : window.innerWidth;
                const ph = p.offsetParent ? p.offsetParent.clientHeight : window.innerHeight;
                const curL = parseFloat(p.style.left) || 8;
                const curT = parseFloat(p.style.top) || 48;
                const maxL = Math.max(4, pw - p.offsetWidth - 4);
                const maxT = Math.max(4, ph - 48);
                p.style.left = `${Math.max(4, Math.min(maxL, curL))}px`;
                p.style.top = `${Math.max(4, Math.min(maxT, curT))}px`;
            });
        }

        function initFloatingPanelCoordinator() {
            const container = document.getElementById('canvas-container') || document.body;
            if (!container || container.dataset.spCoordInit === '1') return;
            container.dataset.spCoordInit = '1';

            const prevOpenMap = new Map();
            const syncSnapshot = () => {
                FLOATING_PANELS.forEach(spec => prevOpenMap.set(spec.id, isPanelExpanded(spec)));
            };
            syncSnapshot();

            const obs = new MutationObserver(() => {
                if (state.coordBusy) return;
                for (const spec of FLOATING_PANELS) {
                    const nowOpen = isPanelExpanded(spec);
                    const wasOpen = !!prevOpenMap.get(spec.id);
                    if (nowOpen && !wasOpen) {
                        collapseOtherPanels(spec.id);
                        break;
                    }
                }
                syncSnapshot();
            });

            obs.observe(container, {
                subtree: true,
                childList: true,
                attributes: true,
                attributeFilter: ['class', 'style']
            });

            window.addEventListener('resize', clampFloatingPanelsToViewport);
            window.addEventListener('orientationchange', () => setTimeout(clampFloatingPanelsToViewport, 200));
        }

        // ====================================================================
        // 4. INDICADOR DE CALIBRACIÓN EN BARRA SUPERIOR (📏 Sin calibrar / Calibrado)
        // ====================================================================
        function findCalibrationButtonInSidebar() {
            const btns = Array.from(document.querySelectorAll('button'));
            return btns.find(b => {
                if (b.id === 'sp-cal-badge') return false;
                const oc = (b.getAttribute('onclick') || '').toLowerCase();
                const i18n = (b.getAttribute('data-i18n') || '').toLowerCase();
                const txt = (b.textContent || '').toLowerCase();
                return /calibrat|calibrar|calibration/.test(oc + ' ' + i18n) ||
                       (/calibr/.test(txt) && !/sin calibrar|uncalibrated/.test(txt));
            }) || null;
        }

        function findHeaderToolbarRow(header) {
            const strip = header.querySelector('.sp-icon-strip-scroll');
            if (strip) return strip;
            const anchor = document.getElementById('btn-top-commercial') ||
                           document.getElementById('btn-top-pdf') ||
                           document.getElementById('btn-top-legal');
            if (anchor && header.contains(anchor)) return anchor.parentNode;
            return null;
        }

        function updateCalibrationBadge() {
            const header = document.querySelector('header');
            if (!header) return;
            const toolbar = findHeaderToolbarRow(header);
            if (!toolbar) return;

            let badge = document.getElementById('sp-cal-badge');
            if (!badge) {
                badge = document.createElement('button');
                badge.id = 'sp-cal-badge';
                badge.type = 'button';
                badge.onclick = (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const calBtn = findCalibrationButtonInSidebar();
                    if (calBtn) calBtn.click();
                    else if (typeof activateTool === 'function') activateTool('calibration', 'Calibration');
                };
                toolbar.insertBefore(badge, toolbar.firstElementChild);
            }

            const tx = L();
            const hasImg = (typeof bgImage !== 'undefined' && !!bgImage);
            const isCal = !!(window.cmPerPx && Number(window.cmPerPx) > 0);

            if (!hasImg) {
                badge.style.display = 'none';
                return;
            }
            badge.style.display = 'inline-flex';

            if (isCal) {
                badge.textContent = tx.calOk;
                badge.title = tx.calOkTip;
                badge.style.background = 'rgba(16, 185, 129, 0.22)';
                badge.style.color = '#6ee7b7';
                badge.style.border = '1px solid rgba(52, 211, 153, 0.65)';
            } else {
                badge.textContent = tx.calNo;
                badge.title = tx.calNoTip;
                badge.style.background = 'rgba(245, 158, 11, 0.20)';
                badge.style.color = '#fcd34d';
                badge.style.border = '1px solid rgba(251, 191, 36, 0.65)';
            }
        }

        // ====================================================================
        // 5. NORMALIZADOR AUTOMÁTICO VBT -> ASC-R PARA CASA COMERCIAL
        // ====================================================================
        function replaceVbtWithAscr(str) {
            if (!str || typeof str !== 'string') return str;
            if (!/(?:vbt|tethering)/i.test(str)) return str;
            return str
                .replace(/Tethering\s+Anterior\s*\(\s*VBT\s*\/\s*AVBT\s*\)/gi, 'ASC-R (Corrección Anterior)')
                .replace(/Anterior\s+Tethering\s*\(\s*VBT\s*\/\s*AVBT\s*\)/gi, 'ASC-R (Anterior Release)')
                .replace(/\(\s*VBT\s*\/\s*AVBT\s*\)/gi, '(ASC-R)')
                .replace(/VBT\s*\/\s*AVBT/gi, 'ASC-R')
                .replace(/Tethering\s+Anterior/gi, 'ASC-R (Corrección Anterior)')
                .replace(/Anterior\s+Tethering/gi, 'ASC-R (Anterior Release)')
                .replace(/\bAVBT\b/g, 'ASC-R')
                .replace(/\bVBT\b/g, 'ASC-R');
        }

        function sanitizeCommercialModalDom(root) {
            if (!root) return;
            try {
                const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
                let node;
                while ((node = walker.nextNode())) {
                    if (node.nodeValue && /(?:vbt|tethering)/i.test(node.nodeValue)) {
                        const updated = replaceVbtWithAscr(node.nodeValue);
                        if (updated !== node.nodeValue) node.nodeValue = updated;
                    }
                }
                root.querySelectorAll('input, textarea').forEach(el => {
                    if (el.placeholder && /(?:vbt|tethering)/i.test(el.placeholder)) {
                        el.placeholder = replaceVbtWithAscr(el.placeholder);
                    }
                    if (el.value && /(?:vbt|tethering)/i.test(el.value)) {
                        el.value = replaceVbtWithAscr(el.value);
                    }
                });
            } catch (e) {}
        }

        function initCommercialAscrNormalizer() {
            if (window.__spAscrCommercialPatched) return;
            window.__spAscrCommercialPatched = true;

            const runOnCommercialModals = () => {
                const byId = document.getElementById('sp-commercial-modal');
                if (byId) sanitizeCommercialModalDom(byId);
                document.querySelectorAll('div[class*="fixed"]').forEach(el => {
                    if (!el || el.classList.contains('hidden')) return;
                    const txt = (el.textContent || '').slice(0, 180);
                    if (/Casa\s+Comercial|Pedido\s+Quir[uú]rgico|Implant\s+Order|Requisition/i.test(txt)) {
                        sanitizeCommercialModalDom(el);
                    }
                });
            };

            const obs = new MutationObserver(() => runOnCommercialModals());
            obs.observe(document.body, { childList: true, subtree: true });

            document.addEventListener('click', (e) => {
                if (e.target && e.target.closest && e.target.closest('#sp-commercial-modal, [id*="commercial"]')) {
                    setTimeout(runOnCommercialModals, 30);
                    setTimeout(runOnCommercialModals, 140);
                }
            }, true);

            if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                const origWriteText = navigator.clipboard.writeText.bind(navigator.clipboard);
                navigator.clipboard.writeText = function(text) {
                    return origWriteText(replaceVbtWithAscr(text));
                };
            }

            const origWinOpen = window.open;
            if (typeof origWinOpen === 'function') {
                window.open = function() {
                    const w = origWinOpen.apply(this, arguments);
                    try {
                        if (w && w.document && typeof w.document.write === 'function') {
                            const origDocWrite = w.document.write.bind(w.document);
                            w.document.write = function(html) {
                                if (typeof html === 'string' && /(?:vbt|tethering)/i.test(html)) {
                                    return origDocWrite(replaceVbtWithAscr(html));
                                }
                                return origDocWrite(html);
                            };
                        }
                    } catch (e) {}
                    return w;
                };
            }

            runOnCommercialModals();
        }

        if (typeof draw === 'function') {
            const prevDraw = draw;
            draw = function() {
                const r = prevDraw.apply(this, arguments);
                updateCalibrationBadge();
                return r;
            };
        }

        if (typeof setLanguage === 'function') {
            const prevSetLang = setLanguage;
            setLanguage = function(lang) {
                const r = prevSetLang.apply(this, arguments);
                renumberSidebarModules();
                refreshFilterBarLabels();
                updateCalibrationBadge();
                fixHeaderIconsLayout();
                return r;
            };
        }

        function bootstrapDesign() {
            injectUnifiedThemeCSS();
            ensureSidebarFilterAndAccordions();
            initFloatingPanelCoordinator();
            updateCalibrationBadge();
            fixHeaderIconsLayout();
            initCommercialAscrNormalizer();
        }

        document.addEventListener('sp-lang-sync', () => {
            renumberSidebarModules();
            refreshFilterBarLabels();
            updateCalibrationBadge();
            fixHeaderIconsLayout();
            initCommercialAscrNormalizer();
        });

        window.addEventListener('load', () => {
            bootstrapDesign();
            setTimeout(bootstrapDesign, 450);
            setTimeout(bootstrapDesign, 1200);
        });

        bootstrapDesign();
        setInterval(() => {
            renumberSidebarModules();
            updateCalibrationBadge();
            fixHeaderIconsLayout();
        }, 2500);
    } catch (err) {
        console.warn('Módulo diseno_pro V6:', err);
    }
})();
