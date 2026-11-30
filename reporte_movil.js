// ============================================================================
// MÓDULO INDEPENDIENTE V2 (reporte_movil.js): VISOR MÓVIL SIN CORTES + PAGINACIÓN PDF
// 100% aislado: No modifica reporte_pdf.js.
// - En móvil: quita botón duplicado, evita recorte de tabla (LOGRADO) y retorna a la placa
// - En PC y móvil: asegura saltos de página limpios para descripciones quirúrgicas largas
// ============================================================================

(function() {
    try {
        function isMobileDevice() {
            return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
                   (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        }

        const PRINT_PAGINATION_CSS = `
            @media print {
                html, body {
                    height: auto !important;
                    min-height: auto !important;
                    max-height: none !important;
                    overflow: visible !important;
                    background: #ffffff !important;
                }
                .sp-auto-height-flow {
                    height: auto !important;
                    min-height: auto !important;
                    max-height: none !important;
                    overflow: visible !important;
                }
                .sp-hide-dup-btn, .no-print {
                    display: none !important;
                }
                thead {
                    display: table-header-group !important;
                }
                tr, img, .sp-keep-together {
                    break-inside: avoid !important;
                    page-break-inside: avoid !important;
                }
                p, pre, textarea, .sp-flow-text {
                    break-inside: auto !important;
                    page-break-inside: auto !important;
                    overflow-wrap: break-word !important;
                    word-wrap: break-word !important;
                }
            }
        `;

        const MOBILE_SCREEN_CSS = `
            @media screen {
                html, body {
                    margin: 0 !important;
                    padding: 0 !important;
                    width: 100% !important;
                    max-width: 100% !important;
                    overflow-x: hidden !important;
                    box-sizing: border-box !important;
                    background: #ffffff !important;
                }
                *, *::before, *::after {
                    box-sizing: border-box !important;
                }
                .sp-hide-dup-btn {
                    display: none !important;
                }
                .sp-auto-height-flow {
                    width: 100% !important;
                    max-width: 100% !important;
                    height: auto !important;
                    min-height: auto !important;
                    max-height: none !important;
                    margin: 0 !important;
                    box-shadow: none !important;
                    border-radius: 0 !important;
                    overflow: visible !important;
                }
                .sp-flow-text {
                    overflow-wrap: break-word !important;
                    word-wrap: break-word !important;
                    max-width: 100% !important;
                }
            }

            @media screen and (max-width: 680px) {
                body {
                    padding: 10px !important;
                }
                .sp-mobile-stack-grid {
                    display: flex !important;
                    flex-direction: column !important;
                    gap: 12px !important;
                    width: 100% !important;
                }
                .sp-mobile-rx-col,
                .sp-mobile-tbl-col {
                    width: 100% !important;
                    max-width: 100% !important;
                    min-width: 0 !important;
                    flex: none !important;
                }
                .sp-mobile-rx-col img {
                    width: auto !important;
                    max-width: 100% !important;
                    max-height: 46vh !important;
                    margin: 0 auto !important;
                    display: block !important;
                    object-fit: contain !important;
                }
                .sp-mobile-tbl-col table,
                table {
                    width: 100% !important;
                    max-width: 100% !important;
                    table-layout: auto !important;
                    font-size: 11px !important;
                    border-collapse: collapse !important;
                }
                th, td {
                    padding: 5px 4px !important;
                    word-break: break-word !important;
                    white-space: normal !important;
                }
            }
        `;

        function tagDocumentBlocks(doc) {
            if (!doc || !doc.body) return;

            // 1. Marcar contenedores principales para altura flexible (multi-hoja sin recortes)
            Array.from(doc.body.children).forEach(el => {
                if (el.tagName === 'DIV' || el.tagName === 'SECTION' || el.tagName === 'MAIN') {
                    el.classList.add('sp-auto-height-flow');
                }
            });

            // 2. Ocultar botón repetido "Imprimir / Guardar como PDF" dentro de la hoja (solo móvil)
            if (isMobileDevice()) {
                const buttons = Array.from(doc.querySelectorAll('button'));
                buttons.forEach(btn => {
                    const txt = (btn.innerText || '').toLowerCase();
                    const onclick = (btn.getAttribute('onclick') || '').toLowerCase();
                    if (txt.includes('imprimir') || txt.includes('print') || txt.includes('guardar como pdf') || onclick.includes('print')) {
                        btn.classList.add('sp-hide-dup-btn');
                        const parent = btn.parentElement;
                        if (parent && parent !== doc.body) {
                            const visibleSiblings = Array.from(parent.children).filter(c => c !== btn && !c.classList.contains('sp-hide-dup-btn'));
                            if (visibleSiblings.length === 0) {
                                parent.classList.add('sp-hide-dup-btn');
                            }
                        }
                    }
                });
            }

            // 3. Detectar bloque de 2 columnas (Radiografía + Tabla) para apilar en móvil vertical
            const tables = Array.from(doc.querySelectorAll('table'));
            const imgs = Array.from(doc.querySelectorAll('img')).filter(img => {
                const w = img.naturalWidth || img.width || 0;
                const h = img.naturalHeight || img.height || 0;
                // Evitar logos pequeños de encabezado
                return !(w > 0 && w < 90 && h > 0 && h < 90);
            });

            if (tables.length > 0 && imgs.length > 0) {
                const mainTable = tables[0];
                const mainImg = imgs[0];

                let ancestor = mainTable.parentElement;
                while (ancestor && ancestor !== doc.body) {
                    if (ancestor.contains(mainImg)) {
                        const cs = doc.defaultView ? doc.defaultView.getComputedStyle(ancestor) : null;
                        if (cs && (cs.display === 'flex' || cs.display === 'grid')) {
                            ancestor.classList.add('sp-mobile-stack-grid');
                            Array.from(ancestor.children).forEach(col => {
                                if (col.contains(mainImg)) col.classList.add('sp-mobile-rx-col');
                                if (col.contains(mainTable)) col.classList.add('sp-mobile-tbl-col');
                            });
                            break;
                        }
                    }
                    ancestor = ancestor.parentElement;
                }
            }

            // 4. Proteger tarjetas cortas y firma contra cortes, pero permitir fluir textos largos
            const blocks = Array.from(doc.querySelectorAll('div, section'));
            blocks.forEach(b => {
                const txt = (b.innerText || '').trim();
                const lower = txt.toLowerCase();
                if (b.children.length <= 4 && txt.length > 0 && txt.length < 320) {
                    if (lower.includes('osteotom') || lower.includes('instrumentaci') || lower.includes('firma') || lower.includes('signature')) {
                        b.classList.add('sp-keep-together');
                    }
                }
                if (txt.length >= 320 || lower.includes('descripci') || lower.includes('plan quir') || lower.includes('justificaci') || lower.includes('observaci')) {
                    b.classList.add('sp-flow-text');
                }
            });
        }

        function injectReportStyles(doc, includeMobileScreen) {
            if (!doc || !doc.head) return;

            if (includeMobileScreen && !doc.querySelector('meta[name="viewport"]')) {
                const meta = doc.createElement('meta');
                meta.name = 'viewport';
                meta.content = 'width=device-width, initial-scale=1.0';
                doc.head.appendChild(meta);
            }

            if (!doc.getElementById('sp-report-v2-styles')) {
                const style = doc.createElement('style');
                style.id = 'sp-report-v2-styles';
                style.textContent = (includeMobileScreen ? MOBILE_SCREEN_CSS : '') + PRINT_PAGINATION_CSS;
                doc.head.appendChild(style);
            }

            tagDocumentBlocks(doc);
        }

        const origWindowOpen = window.open.bind(window);

        // ====================================================================
        // MODO COMPUTADORA: Mantiene ventana nativa intacta + paginación limpia
        // ====================================================================
        if (!isMobileDevice()) {
            window.open = function(url, target, features) {
                const win = origWindowOpen(url, target, features);
                const isBlankReport = !url || url === '' || url === 'about:blank';
                if (win && isBlankReport) {
                    const applyPcFix = () => {
                        try {
                            injectReportStyles(win.document, false);
                        } catch (e) {}
                    };
                    try {
                        const origClose = win.document.close.bind(win.document);
                        win.document.close = function() {
                            const res = origClose.apply(this, arguments);
                            applyPcFix();
                            return res;
                        };
                    } catch (e) {}
                    setTimeout(applyPcFix, 300);
                }
                return win;
            };
            return;
        }

        // ====================================================================
        // MODO CELULAR: Visor superpuesto con retorno + tabla sin recortes
        // ====================================================================
        window.open = function(url, target, features) {
            const isBlankReport = !url || url === '' || url === 'about:blank';
            if (!isBlankReport) {
                return origWindowOpen(url, target, features);
            }

            const oldOverlay = document.getElementById('sp-mobile-pdf-overlay');
            if (oldOverlay) oldOverlay.remove();

            const overlay = document.createElement('div');
            overlay.id = 'sp-mobile-pdf-overlay';
            overlay.style.cssText = [
                'position: fixed',
                'inset: 0',
                'z-index: 2147483647',
                'background: #0f172a',
                'display: flex',
                'flex-direction: column',
                'width: 100%',
                'height: 100%'
            ].join(';');

            const topBar = document.createElement('div');
            topBar.style.cssText = [
                'display: flex',
                'align-items: center',
                'justify-content: space-between',
                'gap: 8px',
                'padding: 10px 12px',
                'background: #020617',
                'border-bottom: 1px solid #334155',
                'flex-shrink: 0'
            ].join(';');

            const backBtn = document.createElement('button');
            backBtn.type = 'button';
            backBtn.innerText = '⬅️ Volver a la Radiografía';
            backBtn.style.cssText = [
                'background: #0284c7',
                'color: #ffffff',
                'border: none',
                'border-radius: 8px',
                'padding: 8px 12px',
                'font-size: 12px',
                'font-weight: 700',
                'cursor: pointer'
            ].join(';');

            const printBtn = document.createElement('button');
            printBtn.type = 'button';
            printBtn.innerText = '🖨️ Imprimir / PDF';
            printBtn.style.cssText = [
                'background: #059669',
                'color: #ffffff',
                'border: none',
                'border-radius: 8px',
                'padding: 8px 12px',
                'font-size: 12px',
                'font-weight: 700',
                'cursor: pointer'
            ].join(';');

            topBar.appendChild(backBtn);
            topBar.appendChild(printBtn);

            const iframe = document.createElement('iframe');
            iframe.style.cssText = [
                'flex: 1',
                'width: 100%',
                'height: 100%',
                'border: none',
                'background: #ffffff'
            ].join(';');

            overlay.appendChild(topBar);
            overlay.appendChild(iframe);
            document.body.appendChild(overlay);

            function closeOverlay() {
                if (overlay && overlay.parentNode) {
                    overlay.remove();
                }
            }

            backBtn.addEventListener('click', closeOverlay);
            printBtn.addEventListener('click', function() {
                try {
                    iframe.contentWindow.focus();
                    iframe.contentWindow.print();
                } catch (e) {
                    console.warn('Error al imprimir informe:', e);
                }
            });

            const iframeWin = iframe.contentWindow;

            function applyMobileFix() {
                try {
                    injectReportStyles(iframeWin.document, true);
                } catch (e) {}
            }

            // Envolver document.close del iframe para aplicar el ajuste en cuanto termine de escribirse el reporte
            try {
                const origClose = iframeWin.document.close.bind(iframeWin.document);
                iframeWin.document.close = function() {
                    const res = origClose.apply(this, arguments);
                    applyMobileFix();
                    setTimeout(applyMobileFix, 150);
                    return res;
                };
            } catch (e) {}

            setTimeout(applyMobileFix, 250);
            setTimeout(applyMobileFix, 700);

            return new Proxy(iframeWin, {
                get(targetWin, prop) {
                    if (prop === 'close') return closeOverlay;
                    if (prop === 'print') {
                        return function() {
                            try {
                                targetWin.focus();
                                targetWin.print();
                            } catch (e) {}
                        };
                    }
                    const value = targetWin[prop];
                    return typeof value === 'function' ? value.bind(targetWin) : value;
                },
                set(targetWin, prop, value) {
                    targetWin[prop] = value;
                    return true;
                }
            });
        };
    } catch (err) {
        console.warn('Módulo reporte móvil V2:', err);
    }
})();
