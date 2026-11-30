// ============================================================================
// MÓDULO INDEPENDIENTE V2 (barra_movil.js): SOLO FILA DE ICONOS DESLIZABLE EN MÓVIL
// - No toca nada fuera del <header>
// - No fuerza display sobre cajas ocultas (jamás destapa cuadros en el lienzo)
// - Mantiene el logo/título de SpinePlan fijo arriba y desliza solo los iconos
// ============================================================================

(function() {
    try {
        const STYLE_ID = 'sp-mobile-header-icons-v2';

        function injectCSS() {
            if (document.getElementById(STYLE_ID)) return;
            const style = document.createElement('style');
            style.id = STYLE_ID;
            style.textContent = `
                @media (max-width: 900px) {
                    header.sp-header-mobile-clean {
                        flex-direction: column !important;
                        align-items: stretch !important;
                        height: auto !important;
                        gap: 6px !important;
                        padding-top: 6px !important;
                        padding-bottom: 6px !important;
                    }

                    .sp-icon-strip-scroll:not(.hidden) {
                        display: flex;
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
                        width: 100% !important;
                        max-width: 100% !important;
                        padding: 2px 4px !important;
                        box-sizing: border-box !important;
                    }

                    .sp-icon-strip-scroll::-webkit-scrollbar {
                        display: none !important;
                        height: 0 !important;
                    }

                    .sp-icon-strip-scroll > *:not(.hidden) {
                        flex-shrink: 0 !important;
                        white-space: nowrap !important;
                    }

                    .sp-icon-strip-scroll button,
                    .sp-icon-strip-scroll select {
                        flex-shrink: 0 !important;
                        width: auto !important;
                        min-width: auto !important;
                    }
                }
            `;
            document.head.appendChild(style);
        }

        function isVisibleElement(el) {
            if (!el || el.nodeType !== 1) return false;
            if (el.classList.contains('hidden')) return false;
            const cs = window.getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden') return false;
            if (cs.position === 'fixed' || cs.position === 'absolute') return false;
            return true;
        }

        function isBrandBlock(el) {
            if (!el) return false;
            if (el.querySelector('img, h1')) return true;
            const txt = (el.innerText || '').toLowerCase();
            return txt.includes('spineplan') && el.querySelectorAll('button').length <= 1;
        }

        function setupHeaderIconStrip() {
            const header = document.querySelector('header');
            if (!header) return;

            const children = Array.from(header.children).filter(isVisibleElement);
            let foundIconStrip = false;

            children.forEach(child => {
                // Dejar intacto el bloque del logo y nombre SpinePlan
                if (isBrandBlock(child)) return;

                // Ignorar cualquier caja con campos de texto visibles
                const hasVisibleTextInput = Array.from(
                    child.querySelectorAll('input[type="text"], input[type="password"], textarea')
                ).some(isVisibleElement);
                if (hasVisibleTextInput) return;

                const visibleControls = Array.from(child.querySelectorAll('button, select')).filter(isVisibleElement);
                if (visibleControls.length >= 3) {
                    child.classList.add('sp-icon-strip-scroll');
                    Array.from(child.children).forEach(sub => {
                        if (isVisibleElement(sub) && sub.tagName === 'DIV') {
                            sub.style.flexShrink = '0';
                            sub.style.flexWrap = 'nowrap';
                        }
                    });
                    foundIconStrip = true;
                }
            });

            if (foundIconStrip) {
                header.classList.add('sp-header-mobile-clean');
            }
        }

        function init() {
            injectCSS();
            setupHeaderIconStrip();
        }

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', init);
        } else {
            init();
        }

        window.addEventListener('load', function() {
            init();
            setTimeout(setupHeaderIconStrip, 500);
        });
    } catch (err) {
        console.warn('barra_movil V2:', err);
    }
})();
