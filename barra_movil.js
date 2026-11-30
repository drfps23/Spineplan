// ============================================================================
// MÓDULO INDEPENDIENTE (barra_movil.js): BARRAS DE ICONOS DESLIZABLES EN CELULAR
// 100% aislado: En PC no altera nada. En móvil convierte las barras en carrusel táctil
// ============================================================================

(function() {
    try {
        const STYLE_ID = 'sp-mobile-scroll-bar-styles';

        function injectMobileScrollCSS() {
            if (document.getElementById(STYLE_ID)) return;

            const style = document.createElement('style');
            style.id = STYLE_ID;
            style.textContent = `
                @media (max-width: 900px) {
                    .sp-mobile-scroll-bar {
                        display: flex !important;
                        flex-direction: row !important;
                        flex-wrap: nowrap !important;
                        align-items: center !important;
                        justify-content: flex-start !important;
                        overflow-x: auto !important;
                        overflow-y: hidden !important;
                        -webkit-overflow-scrolling: touch !important;
                        touch-action: pan-x !important;
                        scrollbar-width: none !important;
                        -ms-overflow-style: none !important;
                        gap: 6px !important;
                        max-width: 100vw !important;
                        box-sizing: border-box !important;
                        scroll-behavior: smooth;
                    }

                    .sp-mobile-scroll-bar::-webkit-scrollbar {
                        display: none !important;
                        width: 0 !important;
                        height: 0 !important;
                    }

                    .sp-mobile-scroll-bar > * {
                        flex-shrink: 0 !important;
                        white-space: nowrap !important;
                    }

                    .sp-mobile-scroll-bar-floating {
                        max-width: calc(100vw - 16px) !important;
                        padding-left: 8px !important;
                        padding-right: 12px !important;
                    }

                    .sp-mobile-inner-nowrap {
                        display: flex !important;
                        flex-direction: row !important;
                        flex-wrap: nowrap !important;
                        align-items: center !important;
                        flex-shrink: 0 !important;
                        gap: 6px !important;
                    }

                    .sp-mobile-inner-nowrap > * {
                        flex-shrink: 0 !important;
                        white-space: nowrap !important;
                    }
                }
            `;
            document.head.appendChild(style);
        }

        function isExcludedElement(el) {
            if (!el || el.nodeType !== 1) return true;
            if (el.closest('aside, form, [id*="modal"], [id*="overlay"], [id*="sheet"], [id*="dialog"]')) {
                return true;
            }
            if (el.querySelector('input[type="password"]')) {
                return true;
            }
            const cs = window.getComputedStyle(el);
            const rect = el.getBoundingClientRect();
            // Evitar tocar fondos oscuros o contenedores que cubren gran parte de la pantalla
            if (cs.position === 'fixed' && rect.height > window.innerHeight * 0.35) {
                return true;
            }
            return false;
        }

        function enhanceMobileToolbars() {
            // 1. Procesar el <header> principal
            const headers = document.querySelectorAll('header');
            headers.forEach(header => {
                if (isExcludedElement(header)) return;
                const cs = window.getComputedStyle(header);
                const directChildDivs = Array.from(header.children).filter(c => c.tagName === 'DIV');
                const directButtons = Array.from(header.children).filter(c => c.tagName === 'BUTTON' || c.tagName === 'SELECT');

                if (cs.flexDirection === 'column' && directChildDivs.length >= 2) {
                    // Header de varias filas: hacer cada fila con botones deslizable
                    directChildDivs.forEach(row => {
                        const controls = row.querySelectorAll('button, select');
                        if (controls.length >= 2) {
                            row.classList.add('sp-mobile-scroll-bar');
                            Array.from(row.children).forEach(sub => {
                                if (sub.tagName === 'DIV' && sub.querySelectorAll('button, select').length >= 2) {
                                    sub.classList.add('sp-mobile-inner-nowrap');
                                }
                            });
                        }
                    });
                } else {
                    // Header en una sola fila (o con wrap): hacer todo el header deslizable
                    if (directButtons.length >= 2 || header.querySelectorAll('button, select').length >= 3) {
                        header.classList.add('sp-mobile-scroll-bar');
                        directChildDivs.forEach(group => {
                            if (group.querySelectorAll('button, select').length >= 2) {
                                group.classList.add('sp-mobile-inner-nowrap');
                                Array.from(group.children).forEach(nested => {
                                    if (nested.tagName === 'DIV' && nested.querySelectorAll('button, select').length >= 2) {
                                        nested.classList.add('sp-mobile-inner-nowrap');
                                    }
                                });
                            }
                        });
                    }
                }
            });

            // 2. Procesar barras de iconos secundarias o flotantes (ej. barra superior/inferior de visor_ui.js)
            const candidates = document.querySelectorAll('div, nav, footer');
            candidates.forEach(el => {
                if (isExcludedElement(el)) return;
                if (el.closest('header')) return;
                if (el.classList.contains('sp-mobile-scroll-bar')) return;

                const directControls = Array.from(el.children).filter(c =>
                    c.tagName === 'BUTTON' || c.tagName === 'SELECT' || c.tagName === 'LABEL'
                );

                // Solo aplicar a barras horizontales reales con al menos 4 botones directos
                if (directControls.length >= 4) {
                    const cs = window.getComputedStyle(el);
                    if (cs.display === 'grid') return;
                    const rect = el.getBoundingClientRect();
                    if (rect.height > 150) return;

                    el.classList.add('sp-mobile-scroll-bar');
                    if (cs.position === 'fixed' || cs.position === 'absolute') {
                        el.classList.add('sp-mobile-scroll-bar-floating');
                    }
                }
            });
        }

        function initMobileBars() {
            injectMobileScrollCSS();
            enhanceMobileToolbars();
        }

        if (document.readyState === 'loading') {
            window.addEventListener('DOMContentLoaded', initMobileBars);
        } else {
            initMobileBars();
        }

        window.addEventListener('load', function() {
            initMobileBars();
            // Re-verificar tras inyección tardía de botones (ej. ⚖️ y ❓)
            setTimeout(enhanceMobileToolbars, 400);
            setTimeout(enhanceMobileToolbars, 1200);
        });

        window.addEventListener('resize', function() {
            setTimeout(enhanceMobileToolbars, 150);
        });
    } catch (err) {
        console.warn('Módulo barra móvil:', err);
    }
})();
