// ============================================================================
// MÓDULO INDEPENDIENTE (reporte_movil.js): VISOR DE INFORME PDF CON RETORNO EN CELULAR
// 100% aislado: No altera PC ni reporte_pdf.js. Agrega botón "Volver a la Radiografía"
// ============================================================================

(function() {
    try {
        function isMobileDevice() {
            return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
                   (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        }

        if (!isMobileDevice()) return; // En PC no interviene en absoluto

        const origWindowOpen = window.open.bind(window);

        window.open = function(url, target, features) {
            const isBlankReport = !url || url === '' || url === 'about:blank';
            if (!isBlankReport) {
                return origWindowOpen(url, target, features);
            }

            // Eliminar cualquier visor previo si existiera
            const oldOverlay = document.getElementById('sp-mobile-pdf-overlay');
            if (oldOverlay) oldOverlay.remove();

            // Crear contenedor a pantalla completa sobre la radiografía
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

            // Barra superior fija con botones de Retorno e Impresión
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

            // Iframe interno donde se dibuja el informe sin perder la placa de fondo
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

            // Proxy para que reporte_pdf.js funcione igual (document.write, print, close)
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
        console.warn('Módulo reporte móvil:', err);
    }
})();
