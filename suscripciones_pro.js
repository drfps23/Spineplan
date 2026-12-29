// ============================================================================
// MÓDULO INDEPENDIENTE V1 (suscripciones_pro.js):
// SUSCRIPCIONES PAYPAL + TARJETAS + 3 DÍAS GRATIS + 2 DÍAS DE PRÓRROGA + PANEL ADMIN
// - 100% independiente: NO modifica draw(), checkHit() ni drawImage()
// - Inicio de sesión con Google (OAuth 2.0 / Google Identity Services)
// - Precios automáticos por país/zona (LATAM: $14.99/mes | Internacional: $24.99/mes)
//   con descuentos en 3 meses, 6 meses y 1 año + 3 días gratis al vincular tarjeta/PayPal
// - Prórroga de 2 días (48 horas) sin bloqueo con aviso visible cuando vence o falla un cobro
// - Panel de Administrador integrado (🛡️ Admin) para ver Activos, Prueba, Prórroga/Pend.,
//   Cancelados, Cortesía, Historial de Pagos, otorgar cortesía, extender días y sincronizar PayPal
// ============================================================================

(function() {
    try {
        // ====================================================================
        // CONFIGURACIÓN (PEGAR AQUÍ TUS DATOS AL ACTIVAR EN PRODUCCIÓN)
        // ====================================================================
        const SUB_CONFIG = {
            // 1. URL de tu Web App de Google Apps Script (termina en /exec)
            APPS_SCRIPT_URL: '',

            // 2. Client ID de Google OAuth (Google Cloud Console)
            GOOGLE_CLIENT_ID: '',

            // 3. Client ID de PayPal (Live o Sandbox)
            PAYPAL_CLIENT_ID: '',

            // 4. IDs de planes generados automáticamente por crearPlanesEnPayPal() en Apps Script
            PLAN_IDS: {
                LATAM_1M:  '',
                LATAM_3M:  '',
                LATAM_6M:  '',
                LATAM_12M: '',
                INTL_1M:   '',
                INTL_3M:   '',
                INTL_6M:   '',
                INTL_12M:  ''
            },

            // Bloqueo automático: solo se activa cuando APPS_SCRIPT_URL y GOOGLE_CLIENT_ID están configurados
            ENFORCE_GATE: true,

            // Tolerancia offline temporal (horas) para no interrumpir en quirófano si cae el Wi-Fi
            OFFLINE_CACHE_HOURS: 24
        };

        const SESSION_KEY = 'sp_sub_session_v1';
        const GEO_KEY = 'sp_sub_geo_v1';

        const LATAM_COUNTRIES = new Set([
            'VE','DO','CO','MX','PE','AR','EC','CL','PA','CR','GT','HN',
            'SV','NI','BO','PY','UY','CU','HT','PR','BR','JM','TT','BZ','GY','SR'
        ]);

        const PLANS_UI = {
            LATAM: [
                { cycle: '1M',  code: 'LATAM_1M',  price: 14.99, perMo: 14.99, savePct: 0,  badgeEs: '',            badgeEn: '',            lblEs: '1 Mes',   lblEn: '1 Month',  subEs: 'Facturación mensual',     subEn: 'Billed monthly' },
                { cycle: '3M',  code: 'LATAM_3M',  price: 39.99, perMo: 13.33, savePct: 11, badgeEs: '−11%',        badgeEn: '−11%',        lblEs: '3 Meses', lblEn: '3 Months', subEs: 'Equivale a $13.33 / mes', subEn: '$13.33 / mo equivalent' },
                { cycle: '6M',  code: 'LATAM_6M',  price: 74.99, perMo: 12.50, savePct: 17, badgeEs: 'Más popular', badgeEn: 'Most popular',lblEs: '6 Meses', lblEn: '6 Months', subEs: 'Equivale a $12.50 / mes', subEn: '$12.50 / mo equivalent' },
                { cycle: '12M', code: 'LATAM_12M', price: 139.99,perMo: 11.67, savePct: 22, badgeEs: 'Mejor ahorro',badgeEn: 'Best value',  lblEs: '1 Año',   lblEn: '1 Year',   subEs: 'Equivale a $11.67 / mes', subEn: '$11.67 / mo equivalent' }
            ],
            INTL: [
                { cycle: '1M',  code: 'INTL_1M',   price: 24.99, perMo: 24.99, savePct: 0,  badgeEs: '',            badgeEn: '',            lblEs: '1 Mes',   lblEn: '1 Month',  subEs: 'Facturación mensual',     subEn: 'Billed monthly' },
                { cycle: '3M',  code: 'INTL_3M',   price: 67.99, perMo: 22.66, savePct: 9,  badgeEs: '−9%',         badgeEn: '−9%',         lblEs: '3 Meses', lblEn: '3 Months', subEs: 'Equivale a $22.66 / mes', subEn: '$22.66 / mo equivalent' },
                { cycle: '6M',  code: 'INTL_6M',   price: 124.99,perMo: 20.83, savePct: 17, badgeEs: 'Más popular', badgeEn: 'Most popular',lblEs: '6 Meses', lblEn: '6 Months', subEs: 'Equivale a $20.83 / mes', subEn: '$20.83 / mo equivalent' },
                { cycle: '12M', code: 'INTL_12M',  price: 229.99,perMo: 19.17, savePct: 23, badgeEs: 'Mejor ahorro',badgeEn: 'Best value',  lblEs: '1 Año',   lblEn: '1 Year',   subEs: 'Equivale a $19.17 / mes', subEn: '$19.17 / mo equivalent' }
            ]
        };

        const I18N_SUB = {
            es: {
                btnAccount: '👤 Plan',
                btnAdmin: '🛡️ Admin',
                loginTitle: 'Acceso a SpinePlan Pro',
                loginSub: 'Inicia sesión con tu cuenta de Google para activar tus 3 días gratis o sincronizar tu suscripción.',
                trialPill: '✨ 3 DÍAS GRATIS al vincular tu tarjeta o PayPal',
                trialNote: 'Sin cobro hoy ($0.00). Al finalizar el 3.er día el cobro es automático según tu plan elegido. Cancela cuando quieras desde PayPal.',
                zoneLatam: '🌎 Tarifa Regional LATAM (RD / VE / Latinoamérica)',
                zoneIntl: '🌐 Tarifa Internacional (EE.UU. / Europa / Global)',
                payWith: 'Pagar con PayPal o Tarjeta de Débito / Crédito:',
                btnVerifyNow: '🔄 Ya pagué • Verificar estado',
                btnLogout: 'Cerrar sesión',
                graceMsg: '⚠️ Tu suscripción está pendiente de renovación. Tienes {h}h de prórroga antes de restringir el acceso.',
                graceBtn: 'Actualizar pago',
                expiredTitle: 'Tu suscripción y prórroga han finalizado',
                expiredSub: 'Elige tu plan para reactivar el acceso completo inmediato con tarjeta o PayPal.',
                setupPending: '⚙️ Sistema de suscripciones instalado (falta pegar APPS_SCRIPT_URL y GOOGLE_CLIENT_ID en suscripciones_pro.js).',
                adminTitle: '🛡️ Panel de Administración — SpinePlan Pro',
                adminSub: 'Control en vivo de suscripciones, pagos de PayPal, prórrogas y accesos de cortesía',
                tabSubs: '👥 Suscripciones',
                tabPays: '💳 Pagos',
                addCortTitle: 'Otorgar acceso de cortesía (pre-autorizar correo):',
                addCortEmailPh: 'correo.medico@gmail.com',
                addCortNotePh: 'Nota (Ej. Jefe de servicio / Colega)',
                addCortBtn: '🎁 Dar Cortesía',
                searchPh: 'Buscar por correo, nombre o país...',
                filterAll: 'Todos',
                filterActive: 'Activos',
                filterTrial: 'Prueba 3d',
                filterGrace: 'Prórroga / Pend.',
                filterCancel: 'Cancelados',
                filterCort: 'Cortesía',
                syncing: '⏳ Sincronizando con servidor...',
                activatedOk: '✅ ¡Suscripción activada! Bienvenido a SpinePlan Pro.'
            },
            en: {
                btnAccount: '👤 Plan',
                btnAdmin: '🛡️ Admin',
                loginTitle: 'Sign in to SpinePlan Pro',
                loginSub: 'Sign in with Google to activate your 3-day free trial or sync your active subscription.',
                trialPill: '✨ 3 DAYS FREE when linking your Card or PayPal',
                trialNote: '$0.00 charged today. Auto-renews on day 4 according to your selected plan. Cancel anytime from PayPal.',
                zoneLatam: '🌎 LATAM Regional Pricing (DR / VE / Latin America)',
                zoneIntl: '🌐 International Pricing (US / Europe / Global)',
                payWith: 'Checkout with PayPal or Debit / Credit Card:',
                btnVerifyNow: '🔄 I already paid • Refresh status',
                btnLogout: 'Sign out',
                graceMsg: '⚠️ Subscription renewal pending. You have {h}h of grace period remaining before access is restricted.',
                graceBtn: 'Update payment',
                expiredTitle: 'Your subscription & grace period ended',
                expiredSub: 'Select a plan below to restore immediate full access via Card or PayPal.',
                setupPending: '⚙️ Subscription module installed (add APPS_SCRIPT_URL and GOOGLE_CLIENT_ID in suscripciones_pro.js).',
                adminTitle: '🛡️ Admin Dashboard — SpinePlan Pro',
                adminSub: 'Live control of subscriptions, PayPal payments, grace periods & complimentary access',
                tabSubs: '👥 Subscriptions',
                tabPays: '💳 Payments',
                addCortTitle: 'Grant complimentary access (pre-authorize email):',
                addCortEmailPh: 'surgeon@gmail.com',
                addCortNotePh: 'Note (e.g., Department Chair / Colleague)',
                addCortBtn: '🎁 Grant Complimentary',
                searchPh: 'Search by email, name, or country...',
                filterAll: 'All',
                filterActive: 'Active',
                filterTrial: '3d Trial',
                filterGrace: 'Grace / Pend.',
                filterCancel: 'Cancelled',
                filterCort: 'Complimentary',
                syncing: '⏳ Syncing with server...',
                activatedOk: '✅ Subscription active! Welcome to SpinePlan Pro.'
            }
        };

        const state = {
            idToken: null,
            user: null,             // { email, name }
            isAdmin: false,
            subscription: null,
            access: 'unknown',      // 'full' | 'grace' | 'new' | 'expired' | 'unconfigured'
            effectiveStatus: 'NEW',
            graceHoursLeft: 0,
            daysLeft: 0,
            country: '',
            zone: 'INTL',
            selectedCycle: '6M',
            serverPlanMap: {},
            paypalSdkLoaded: false,
            gisLoaded: false,
            adminData: null,
            adminTab: 'subs',       // 'subs' | 'pays'
            adminFilter: 'all',
            adminSearch: ''
        };

        function getLang() {
            try {
                if (typeof currentLang === 'string') return currentLang.toLowerCase().startsWith('es') ? 'es' : 'en';
                if (window.__spLang === 'es' || window.__spLang === 'en') return window.__spLang;
            } catch (e) {}
            return 'es';
        }

        function L() { return I18N_SUB[getLang()]; }

        function esc(s) {
            return String(s ?? '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;');
        }

        function isConfigured() {
            return Boolean(SUB_CONFIG.APPS_SCRIPT_URL && SUB_CONFIG.GOOGLE_CLIENT_ID);
        }

        // ====================================================================
        // 1. DETECCIÓN DE PAÍS Y ZONA TARIFARIA (LATAM vs INTERNACIONAL)
        // ====================================================================
        function inferZoneFromTimezone() {
            try {
                const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
                if (/Caracas|Santo_Domingo|Bogota|Mexico|Lima|Buenos_Aires|Guayaquil|Santiago|Panama|Costa_Rica|Guatemala|Tegucigalpa|El_Salvador|Managua|La_Paz|Asuncion|Montevideo|Havana|Port-au-Prince|Puerto_Rico|Sao_Paulo/i.test(tz)) {
                    const cc = /Caracas/i.test(tz) ? 'VE' : (/Santo_Domingo/i.test(tz) ? 'DO' : 'LA');
                    return { country: cc, zone: 'LATAM' };
                }
            } catch (e) {}
            return { country: 'US', zone: 'INTL' };
        }

        async function detectCountryAndZone() {
            try {
                const cached = JSON.parse(localStorage.getItem(GEO_KEY) || 'null');
                if (cached && cached.country && (Date.now() - cached.ts) < 24 * 3600 * 1000) {
                    state.country = cached.country;
                    state.zone = LATAM_COUNTRIES.has(cached.country) ? 'LATAM' : 'INTL';
                    return;
                }
            } catch (e) {}

            const fetchWithTimeout = (url, ms) => {
                const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
                const tid = ctrl ? setTimeout(() => ctrl.abort(), ms) : null;
                return fetch(url, ctrl ? { signal: ctrl.signal } : {})
                    .then(r => r.ok ? r.json() : null)
                    .catch(() => null)
                    .finally(() => { if (tid) clearTimeout(tid); });
            };

            let cc = '';
            const r1 = await fetchWithTimeout('https://api.country.is/', 2800);
            if (r1 && r1.country) cc = String(r1.country).toUpperCase().slice(0, 2);
            if (!cc) {
                const r2 = await fetchWithTimeout('https://ipapi.co/json/', 2800);
                if (r2 && r2.country_code) cc = String(r2.country_code).toUpperCase().slice(0, 2);
            }

            if (cc) {
                state.country = cc;
                state.zone = LATAM_COUNTRIES.has(cc) ? 'LATAM' : 'INTL';
                try { localStorage.setItem(GEO_KEY, JSON.stringify({ country: cc, ts: Date.now() })); } catch (e) {}
            } else {
                const fb = inferZoneFromTimezone();
                state.country = fb.country;
                state.zone = fb.zone;
            }
        }

        // ====================================================================
        // 2. COMUNICACIÓN CON BACKEND APPS SCRIPT (SIMPLE POST SIN PREFLIGHT CORS)
        // ====================================================================
        async function callBackend(payload) {
            if (!SUB_CONFIG.APPS_SCRIPT_URL) throw new Error('BACKEND_NOT_CONFIGURED');
            const resp = await fetch(SUB_CONFIG.APPS_SCRIPT_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify(payload)
            });
            const data = await resp.json();
            if (!data || data.ok === false) {
                throw new Error((data && data.error) || 'SERVER_ERROR');
            }
            return data;
        }

        function saveSessionCache() {
            try {
                localStorage.setItem(SESSION_KEY, JSON.stringify({
                    idToken: state.idToken,
                    user: state.user,
                    isAdmin: state.isAdmin,
                    subscription: state.subscription,
                    access: state.access,
                    effectiveStatus: state.effectiveStatus,
                    graceHoursLeft: state.graceHoursLeft,
                    daysLeft: state.daysLeft,
                    zone: state.zone,
                    checkedAt: Date.now()
                }));
            } catch (e) {}
        }

        function loadSessionCache() {
            try {
                const raw = localStorage.getItem(SESSION_KEY);
                return raw ? JSON.parse(raw) : null;
            } catch (e) { return null; }
        }

        function clearSessionCache() {
            try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
        }

        function applyServerResponse(res) {
            if (res.user) state.user = res.user;
            state.isAdmin = !!res.isAdmin;
            state.subscription = res.subscription || null;
            state.access = res.access || 'new';
            state.effectiveStatus = res.effectiveStatus || 'NEW';
            state.graceHoursLeft = Number(res.graceHoursLeft) || 0;
            state.daysLeft = Number(res.daysLeft) || 0;
            if (res.planMap && typeof res.planMap === 'object') {
                state.serverPlanMap = res.planMap;
            }
            if (state.subscription && (state.subscription.zone === 'LATAM' || state.subscription.zone === 'INTL')) {
                state.zone = state.subscription.zone;
            }
            saveSessionCache();
            refreshHeaderButtons();
            refreshGraceBanner();
            syncGateOverlayVisibility();
        }

        // ====================================================================
        // 3. CARGA DINÁMICA DE GOOGLE IDENTITY SERVICES Y PAYPAL SDK
        // ====================================================================
        function loadExternalScript(src, id) {
            return new Promise((resolve, reject) => {
                if (id && document.getElementById(id)) { resolve(); return; }
                const s = document.createElement('script');
                if (id) s.id = id;
                s.src = src;
                s.async = true;
                s.onload = () => resolve();
                s.onerror = () => reject(new Error('SCRIPT_LOAD_ERROR: ' + src));
                document.head.appendChild(s);
            });
        }

        async function ensureGoogleSignInReady(containerId) {
            if (!SUB_CONFIG.GOOGLE_CLIENT_ID) return;
            await loadExternalScript('https://accounts.google.com/gsi/client', 'sp-gis-sdk');
            state.gisLoaded = true;
            if (!window.google || !window.google.accounts || !window.google.accounts.id) return;

            window.google.accounts.id.initialize({
                client_id: SUB_CONFIG.GOOGLE_CLIENT_ID,
                callback: async (resp) => {
                    if (!resp || !resp.credential) return;
                    state.idToken = resp.credential;
                    setPaywallStatus(L().syncing, false);
                    try {
                        const data = await callBackend({
                            action: 'check_status',
                            idToken: state.idToken,
                            country: state.country
                        });
                        applyServerResponse(data);
                        if (state.access === 'full' || state.access === 'grace') {
                            closePaywallModal();
                        } else {
                            renderPaywallBody();
                        }
                    } catch (err) {
                        setPaywallStatus('⚠️ ' + err.message, true);
                    }
                }
            });

            const target = document.getElementById(containerId);
            if (target) {
                target.innerHTML = '';
                window.google.accounts.id.renderButton(target, {
                    theme: 'filled_blue',
                    size: 'large',
                    width: 280,
                    shape: 'pill',
                    text: 'signin_with'
                });
            }
        }

        function getPlanIdForCode(planCode) {
            return (SUB_CONFIG.PLAN_IDS && SUB_CONFIG.PLAN_IDS[planCode]) ||
                   (state.serverPlanMap && state.serverPlanMap[planCode]) || '';
        }

        async function renderPayPalButtonsForSelectedPlan() {
            const box = document.getElementById('sp-sub-pp-buttons');
            if (!box) return;

            const plans = PLANS_UI[state.zone] || PLANS_UI.INTL;
            const chosen = plans.find(p => p.cycle === state.selectedCycle) || plans[2];
            const ppPlanId = getPlanIdForCode(chosen.code);

            if (!SUB_CONFIG.PAYPAL_CLIENT_ID || !ppPlanId) {
                box.innerHTML = `<div class="text-[11px] text-amber-300 bg-amber-950/50 border border-amber-600/50 rounded-lg p-2.5 text-center">⚙️ Falta configurar PAYPAL_CLIENT_ID o Plan ID (${esc(chosen.code)}) en suscripciones_pro.js / Apps Script.</div>`;
                return;
            }

            box.innerHTML = `<div class="text-[11px] text-sky-300 text-center py-3">⏳ Cargando PayPal y Tarjetas...</div>`;
            try {
                const sdkUrl = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(SUB_CONFIG.PAYPAL_CLIENT_ID)}&vault=true&intent=subscription&components=buttons&enable-funding=card`;
                await loadExternalScript(sdkUrl, 'sp-paypal-sdk');
                state.paypalSdkLoaded = true;
                if (!window.paypal || typeof window.paypal.Buttons !== 'function') {
                    throw new Error('PAYPAL_SDK_UNAVAILABLE');
                }
                box.innerHTML = '';
                window.paypal.Buttons({
                    style: {
                        shape: 'pill',
                        color: 'gold',
                        layout: 'vertical',
                        label: 'subscribe'
                    },
                    createSubscription: function(data, actions) {
                        return actions.subscription.create({
                            plan_id: ppPlanId,
                            custom_id: state.user ? state.user.email : ''
                        });
                    },
                    onApprove: async function(data) {
                        setPaywallStatus(L().syncing, false);
                        try {
                            const res = await callBackend({
                                action: 'confirm_subscription',
                                idToken: state.idToken,
                                subscriptionId: data.subscriptionID,
                                planCode: chosen.code,
                                cycle: chosen.cycle,
                                country: state.country
                            });
                            applyServerResponse(res);
                            if (typeof updateStatus === 'function') updateStatus(L().activatedOk);
                            closePaywallModal();
                        } catch (err) {
                            setPaywallStatus('⚠️ Error confirmando suscripción: ' + err.message, true);
                        }
                    },
                    onError: function(err) {
                        setPaywallStatus('⚠️ Error en PayPal: ' + (err && err.message ? err.message : 'Intenta de nuevo'), true);
                    }
                }).render('#sp-sub-pp-buttons');
            } catch (err) {
                box.innerHTML = `<div class="text-[11px] text-rose-300 text-center py-2">⚠️ No se pudo cargar el módulo de pago (${esc(err.message)}).</div>`;
            }
        }

        // ====================================================================
        // 4. BANNER DE PRÓRROGA DE 2 DÍAS (NO BLOQUEA EL TRABAJO)
        // ====================================================================
        function refreshGraceBanner() {
            let bar = document.getElementById('sp-sub-grace-banner');
            if (state.access !== 'grace') {
                if (bar) bar.classList.add('hidden');
                return;
            }
            if (!bar) {
                bar = document.createElement('div');
                bar.id = 'sp-sub-grace-banner';
                bar.style.cssText = 'position:fixed;top:52px;left:50%;transform:translateX(-50%);z-index:9020;background:rgba(120,53,15,0.96);border:1px solid #f59e0b;color:#fef3c7;padding:7px 14px;border-radius:999px;font-size:11.5px;font-weight:700;display:flex;align-items:center;gap:10px;box-shadow:0 8px 24px rgba(0,0,0,0.55);max-width:94vw;backdrop-filter:blur(8px);';
                document.body.appendChild(bar);
            }
            const tx = L();
            const msg = tx.graceMsg.replace('{h}', String(state.graceHoursLeft || 48));
            bar.classList.remove('hidden');
            bar.innerHTML = `
                <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(msg)}</span>
                <button type="button" id="sp-sub-grace-act" style="flex-shrink:0;background:#f59e0b;color:#0f172a;border:none;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:800;cursor:pointer;">${esc(tx.graceBtn)}</button>
            `;
            document.getElementById('sp-sub-grace-act').onclick = () => openPaywallModal(false);
        }

        // ====================================================================
        // 5. MODAL DE ACCESO, PLANES (1M / 3M / 6M / 1A) Y CHECKOUT PAYPAL/TARJETA
        // ====================================================================
        function setPaywallStatus(msg, isErr) {
            const el = document.getElementById('sp-sub-pw-status');
            if (!el) return;
            el.textContent = msg || '';
            el.className = isErr
                ? 'text-[11px] font-bold text-rose-300 text-center empty:hidden'
                : 'text-[11px] font-bold text-emerald-300 text-center empty:hidden';
        }

        function closePaywallModal() {
            const m = document.getElementById('sp-sub-paywall-modal');
            if (m) m.classList.add('hidden');
        }

        function syncGateOverlayVisibility() {
            if (!isConfigured() || !SUB_CONFIG.ENFORCE_GATE) return;
            if (state.access === 'full' || state.access === 'grace') {
                closePaywallModal();
            } else {
                openPaywallModal(true);
            }
        }

        function renderPaywallBody() {
            const body = document.getElementById('sp-sub-pw-body');
            if (!body) return;
            const tx = L();
            const isEs = getLang() === 'es';

            if (!isConfigured()) {
                body.innerHTML = `
                    <div class="bg-amber-950/50 border border-amber-500/70 rounded-xl p-4 text-center space-y-2">
                        <div class="text-amber-300 font-bold text-sm">${esc(tx.setupPending)}</div>
                        <p class="text-[11px] text-gray-300">Mientras completas el despliegue de Google Apps Script y PayPal, SpinePlan Pro sigue funcionando sin bloqueo.</p>
                    </div>
                `;
                return;
            }

            // Paso 1: Si aún no inicia sesión con Google
            if (!state.user || !state.idToken) {
                body.innerHTML = `
                    <div class="text-center space-y-3 py-2">
                        <div class="inline-block bg-emerald-950/70 border border-emerald-500/70 text-emerald-300 font-extrabold px-3 py-1 rounded-full text-[11px]">${esc(tx.trialPill)}</div>
                        <h4 class="text-white font-extrabold text-base">${esc(tx.loginTitle)}</h4>
                        <p class="text-xs text-gray-300 max-w-md mx-auto">${esc(tx.loginSub)}</p>
                        <div id="sp-sub-gis-slot" class="flex justify-center py-2"></div>
                        <p class="text-[10.5px] text-gray-400 max-w-md mx-auto">${esc(tx.trialNote)}</p>
                    </div>
                `;
                ensureGoogleSignInReady('sp-sub-gis-slot');
                return;
            }

            // Paso 2: Usuario logueado -> mostrar estado actual + 4 cuotas de su zona + PayPal/Tarjeta
            const plans = PLANS_UI[state.zone] || PLANS_UI.INTL;
            const zoneLabel = state.zone === 'LATAM' ? tx.zoneLatam : tx.zoneIntl;
            const sub = state.subscription || {};
            const st = state.effectiveStatus || 'NEW';

            const statusBadgeMap = {
                ADMIN:    { bg: 'bg-indigo-700', txt: 'ADMIN' },
                CORTESIA: { bg: 'bg-teal-700',   txt: isEs ? 'CORTESÍA' : 'COMPLIMENTARY' },
                ACTIVE:   { bg: 'bg-emerald-700',txt: isEs ? `ACTIVO (${state.daysLeft}d)` : `ACTIVE (${state.daysLeft}d)` },
                TRIAL:    { bg: 'bg-sky-700',    txt: isEs ? `PRUEBA 3 DÍAS (${state.daysLeft}d)` : `3-DAY TRIAL (${state.daysLeft}d)` },
                GRACE:    { bg: 'bg-amber-600',  txt: isEs ? `PRÓRROGA (${state.graceHoursLeft}h)` : `GRACE (${state.graceHoursLeft}h)` },
                EXPIRED:  { bg: 'bg-rose-700',   txt: isEs ? 'VENCIDO' : 'EXPIRED' },
                CANCELLED:{ bg: 'bg-rose-800',   txt: isEs ? 'CANCELADO' : 'CANCELLED' },
                NEW:      { bg: 'bg-gray-700',   txt: isEs ? 'SIN PLAN' : 'NO PLAN' }
            };
            const sb = statusBadgeMap[st] || statusBadgeMap.NEW;

            const cardsHtml = plans.map(p => {
                const act = p.cycle === state.selectedCycle;
                const badge = isEs ? p.badgeEs : p.badgeEn;
                return `
                    <button type="button" data-sub-cycle="${p.cycle}" class="relative text-left rounded-xl p-3 border-2 transition-all ${act ? 'bg-sky-950/60 border-sky-400 shadow-lg scale-[1.01]' : 'bg-gray-950/80 border-gray-800 hover:border-gray-600'}">
                        ${badge ? `<span class="absolute -top-2.5 right-2 text-[9.5px] font-extrabold px-2 py-0.5 rounded-full ${p.cycle === '12M' ? 'bg-amber-500 text-gray-950' : 'bg-emerald-500 text-gray-950'}">${esc(badge)}</span>` : ''}
                        <div class="text-xs font-extrabold text-white">${esc(isEs ? p.lblEs : p.lblEn)}</div>
                        <div class="mt-1 flex items-baseline gap-1">
                            <span class="text-lg font-black text-sky-300">$${p.price.toFixed(2)}</span>
                            <span class="text-[10px] text-gray-400">USD</span>
                        </div>
                        <div class="text-[10px] text-gray-400 mt-0.5">${esc(isEs ? p.subEs : p.subEn)}</div>
                        <div class="text-[9.5px] text-emerald-400 font-bold mt-1.5">✨ ${isEs ? '3 días gratis ($0 hoy)' : '3 days free ($0 today)'}</div>
                    </button>
                `;
            }).join('');

            const isBlocked = (state.access !== 'full' && state.access !== 'grace');

            body.innerHTML = `
                <div class="space-y-3">
                    <!-- Barra del usuario logueado -->
                    <div class="bg-gray-950/90 border border-gray-800 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                        <div class="min-w-0">
                            <div class="text-xs font-bold text-white truncate">${esc(state.user.name)} <span class="text-gray-400 font-normal">(${esc(state.user.email)})</span></div>
                            <div class="text-[10px] text-sky-300">${esc(zoneLabel)}${state.country ? ' • ' + esc(state.country) : ''}</div>
                        </div>
                        <div class="flex items-center gap-2 shrink-0">
                            <span class="text-[10px] font-extrabold text-white px-2 py-0.5 rounded-full ${sb.bg}">${esc(sb.txt)}</span>
                            <button type="button" id="sp-sub-logout-btn" class="text-[10.5px] text-gray-400 hover:text-rose-300 font-bold underline">${esc(tx.btnLogout)}</button>
                        </div>
                    </div>

                    ${state.access === 'expired' ? `
                        <div class="bg-rose-950/50 border border-rose-500/70 rounded-xl p-2.5 text-center">
                            <div class="text-xs font-extrabold text-rose-200">${esc(tx.expiredTitle)}</div>
                            <div class="text-[10.5px] text-rose-200/80">${esc(tx.expiredSub)}</div>
                        </div>
                    ` : ''}

                    ${state.access === 'full' && !isBlocked ? `
                        <div class="bg-emerald-950/40 border border-emerald-600/60 rounded-xl p-3 text-xs text-emerald-200 flex flex-wrap justify-between items-center gap-2">
                            <div>
                                <div class="font-extrabold">✅ ${isEs ? 'Tu acceso a SpinePlan Pro está activo' : 'Your SpinePlan Pro access is active'}</div>
                                <div class="text-[10.5px] text-emerald-300/80">${sub.validUntil ? ((isEs ? 'Próxima renovación / vigencia: ' : 'Valid until: ') + esc(String(sub.validUntil).slice(0, 10))) : (isEs ? 'Acceso ilimitado' : 'Unlimited access')}</div>
                            </div>
                            <button type="button" id="sp-sub-sync-me" class="bg-gray-800 hover:bg-gray-700 text-sky-300 border border-gray-700 rounded-lg px-2.5 py-1 text-[10.5px] font-bold">🔄 ${isEs ? 'Actualizar estado' : 'Refresh'}</button>
                        </div>
                    ` : `
                        <!-- Selector de 4 cuotas -->
                        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">${cardsHtml}</div>

                        <!-- Checkout PayPal + Tarjetas -->
                        <div class="bg-gray-950/90 border border-gray-800 rounded-xl p-3 space-y-2">
                            <div class="text-[11px] font-bold text-gray-200 text-center">${esc(tx.payWith)}</div>
                            <div id="sp-sub-pp-buttons" class="max-w-sm mx-auto"></div>
                            <p class="text-[10px] text-gray-400 text-center leading-snug">${esc(tx.trialNote)}</p>
                            <div class="flex justify-center pt-1">
                                <button type="button" id="sp-sub-sync-me" class="text-[11px] text-sky-300 hover:text-sky-200 font-bold underline">${esc(tx.btnVerifyNow)}</button>
                            </div>
                        </div>
                    `}
                </div>
            `;

            document.getElementById('sp-sub-logout-btn').onclick = () => {
                state.idToken = null;
                state.user = null;
                state.isAdmin = false;
                state.subscription = null;
                state.access = 'new';
                state.effectiveStatus = 'NEW';
                clearSessionCache();
                refreshHeaderButtons();
                refreshGraceBanner();
                renderPaywallBody();
            };

            const syncBtn = document.getElementById('sp-sub-sync-me');
            if (syncBtn) {
                syncBtn.onclick = async () => {
                    setPaywallStatus(tx.syncing, false);
                    try {
                        const r = await callBackend({ action: 'sync_my_subscription', idToken: state.idToken });
                        applyServerResponse(r);
                        setPaywallStatus('', false);
                        renderPaywallBody();
                    } catch (err) {
                        setPaywallStatus('⚠️ ' + err.message, true);
                    }
                };
            }

            body.querySelectorAll('[data-sub-cycle]').forEach(btn => {
                btn.onclick = () => {
                    state.selectedCycle = btn.getAttribute('data-sub-cycle');
                    renderPaywallBody();
                };
            });

            if (state.access !== 'full') {
                renderPayPalButtonsForSelectedPlan();
            }
        }

        function openPaywallModal(mandatoryLock) {
            let modal = document.getElementById('sp-sub-paywall-modal');
            if (!modal) {
                modal = document.createElement('div');
                modal.id = 'sp-sub-paywall-modal';
                modal.style.zIndex = '2147483646';
                modal.className = 'fixed inset-0 bg-black/92 flex items-center justify-center p-2 sm:p-4 backdrop-blur-md';
                modal.innerHTML = `
                    <div class="bg-gray-900 border-2 border-sky-500/80 rounded-2xl max-w-2xl w-full max-h-[94vh] flex flex-col overflow-hidden shadow-2xl text-xs text-gray-200" onclick="event.stopPropagation()">
                        <div class="bg-gray-950 px-4 py-3 border-b border-gray-800 flex items-center justify-between gap-2 shrink-0">
                            <div>
                                <div class="text-sky-400 font-black text-base tracking-wide">SpinePlan Pro</div>
                                <div class="text-[10px] text-gray-400 uppercase font-semibold">Precision Spine Surgical Planning</div>
                            </div>
                            <button type="button" id="sp-sub-pw-close" class="text-gray-300 hover:text-white bg-gray-800 rounded-lg px-2.5 py-1 font-bold">&times;</button>
                        </div>
                        <div id="sp-sub-pw-body" class="p-4 overflow-y-auto space-y-3 flex-1"></div>
                        <div id="sp-sub-pw-status" class="px-4 pb-3 empty:hidden"></div>
                    </div>
                `;
                document.body.appendChild(modal);
                document.getElementById('sp-sub-pw-close').onclick = () => {
                    if (state.access === 'full' || state.access === 'grace' || !isConfigured() || !SUB_CONFIG.ENFORCE_GATE) {
                        modal.classList.add('hidden');
                    }
                };
            }

            const closeBtn = document.getElementById('sp-sub-pw-close');
            const canClose = !mandatoryLock || state.access === 'full' || state.access === 'grace' || !isConfigured() || !SUB_CONFIG.ENFORCE_GATE;
            if (closeBtn) closeBtn.classList.toggle('hidden', !canClose);

            modal.classList.remove('hidden');
            setPaywallStatus('', false);
            renderPaywallBody();
        }

        // ====================================================================
        // 6. PANEL DE ADMINISTRADOR (SUSCRIPCIONES, PAGOS, CORTESÍA, SYNC)
        // ====================================================================
        function openAdminModal() {
            if (!state.isAdmin || !state.idToken) return;
            const old = document.getElementById('sp-sub-admin-modal');
            if (old) old.remove();

            const tx = L();
            const modal = document.createElement('div');
            modal.id = 'sp-sub-admin-modal';
            modal.style.zIndex = '2147483647';
            modal.className = 'fixed inset-0 bg-black/92 flex items-center justify-center p-2 sm:p-4 backdrop-blur-sm';
            modal.innerHTML = `
                <div class="bg-gray-900 border-2 border-amber-500/80 rounded-2xl max-w-6xl w-full max-h-[94vh] flex flex-col overflow-hidden shadow-2xl text-xs text-gray-200" onclick="event.stopPropagation()">
                    <div class="bg-gray-950 px-4 py-3 border-b border-gray-800 flex items-center justify-between gap-2 shrink-0">
                        <div>
                            <h3 class="text-amber-300 font-extrabold text-sm">${esc(tx.adminTitle)}</h3>
                            <p class="text-[10px] text-gray-400">${esc(tx.adminSub)}</p>
                        </div>
                        <div class="flex items-center gap-2">
                            <button type="button" id="sp-adm-refresh" class="bg-gray-800 hover:bg-gray-700 text-sky-300 border border-gray-700 rounded-lg px-2.5 py-1 text-[11px] font-bold">🔄</button>
                            <button type="button" id="sp-adm-close" class="text-gray-300 hover:text-white bg-gray-800 rounded-lg px-2.5 py-1 font-bold">&times;</button>
                        </div>
                    </div>

                    <div id="sp-adm-kpis" class="bg-gray-950/70 px-4 py-2.5 border-b border-gray-800 grid grid-cols-3 sm:grid-cols-6 gap-2 shrink-0"></div>

                    <div class="bg-gray-950/50 px-4 py-2 border-b border-gray-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
                        <div class="flex gap-2">
                            <button type="button" id="sp-adm-tab-subs" class="px-3 py-1 rounded-lg font-extrabold border">${esc(tx.tabSubs)}</button>
                            <button type="button" id="sp-adm-tab-pays" class="px-3 py-1 rounded-lg font-extrabold border">${esc(tx.tabPays)}</button>
                        </div>
                        <div id="sp-adm-msg" class="text-[11px] text-emerald-300 font-bold"></div>
                    </div>

                    <div id="sp-adm-body" class="p-4 overflow-y-auto space-y-3 flex-1">
                        <div class="text-center text-sky-300 py-8 font-bold">${esc(tx.syncing)}</div>
                    </div>
                </div>
            `;

            modal.addEventListener('click', () => modal.remove());
            document.body.appendChild(modal);
            document.getElementById('sp-adm-close').onclick = () => modal.remove();

            const loadAdminData = async () => {
                const msg = document.getElementById('sp-adm-msg');
                if (msg) msg.textContent = tx.syncing;
                try {
                    const data = await callBackend({ action: 'admin_dashboard', idToken: state.idToken });
                    state.adminData = data;
                    if (msg) msg.textContent = '';
                    renderAdminContent();
                } catch (err) {
                    if (msg) msg.textContent = '⚠️ ' + err.message;
                }
            };

            const runAdminOp = async (payload, okMsg) => {
                const msg = document.getElementById('sp-adm-msg');
                if (msg) msg.textContent = tx.syncing;
                try {
                    const data = await callBackend({ action: 'admin_action', idToken: state.idToken, ...payload });
                    state.adminData = data;
                    if (msg) msg.textContent = okMsg || '✅ OK';
                    renderAdminContent();
                } catch (err) {
                    if (msg) msg.textContent = '⚠️ ' + err.message;
                }
            };

            const renderAdminContent = () => {
                const d = state.adminData;
                if (!d) return;
                const k = d.kpis || {};
                const kpiEl = document.getElementById('sp-adm-kpis');
                if (kpiEl) {
                    const card = (lbl, val, clr) => `<div class="bg-gray-900 border border-gray-800 rounded-lg px-2.5 py-1.5"><div class="text-[9.5px] text-gray-400 uppercase font-bold">${esc(lbl)}</div><div class="text-sm font-black ${clr}">${esc(val)}</div></div>`;
                    kpiEl.innerHTML =
                        card('Activos', k.active || 0, 'text-emerald-400') +
                        card('Prueba 3d', k.trial || 0, 'text-sky-400') +
                        card('Prórroga / Pend.', k.graceOrPending || 0, 'text-amber-400') +
                        card('Cancel. / Venc.', k.cancelledOrExpired || 0, 'text-rose-400') +
                        card('Cortesía', k.cortesia || 0, 'text-teal-300') +
                        card('Mes / Total USD', `$${(k.monthRevenue || 0).toFixed(2)} / $${(k.totalRevenue || 0).toFixed(0)}`, 'text-amber-300');
                }

                const isSubs = state.adminTab === 'subs';
                document.getElementById('sp-adm-tab-subs').className = isSubs
                    ? 'px-3 py-1 rounded-lg font-extrabold border bg-sky-700 text-white border-sky-400'
                    : 'px-3 py-1 rounded-lg font-bold border bg-gray-800 text-gray-300 border-gray-700';
                document.getElementById('sp-adm-tab-pays').className = !isSubs
                    ? 'px-3 py-1 rounded-lg font-extrabold border bg-emerald-700 text-white border-emerald-400'
                    : 'px-3 py-1 rounded-lg font-bold border bg-gray-800 text-gray-300 border-gray-700';

                const body = document.getElementById('sp-adm-body');
                if (!body) return;

                if (!isSubs) {
                    const pays = d.payments || [];
                    if (!pays.length) {
                        body.innerHTML = `<div class="text-center text-gray-400 italic py-8">Sin pagos registrados aún.</div>`;
                        return;
                    }
                    const rows = pays.map(p => `
                        <tr class="hover:bg-gray-800/60 border-b border-gray-800">
                            <td class="py-1.5 px-2 whitespace-nowrap text-gray-400">${esc(String(p.dateIso || '').slice(0, 16).replace('T', ' '))}</td>
                            <td class="py-1.5 px-2 font-bold text-white">${esc(p.email)}</td>
                            <td class="py-1.5 px-2">${esc(p.planCode || p.zone)}</td>
                            <td class="py-1.5 px-2 font-extrabold text-emerald-400">$${Number(p.amount || 0).toFixed(2)} ${esc(p.currency)}</td>
                            <td class="py-1.5 px-2"><span class="px-1.5 py-0.5 rounded text-[9.5px] font-bold ${p.status === 'COMPLETED' ? 'bg-emerald-900 text-emerald-200' : 'bg-rose-900 text-rose-200'}">${esc(p.status)}</span></td>
                            <td class="py-1.5 px-2 text-[10px] text-gray-400 font-mono">${esc(p.txId)}</td>
                        </tr>
                    `).join('');
                    body.innerHTML = `
                        <div class="bg-gray-950 border border-gray-800 rounded-xl overflow-x-auto">
                            <table class="w-full text-left border-collapse text-[11px]">
                                <thead><tr class="bg-gray-900 text-gray-400 text-[10px] uppercase border-b border-gray-700">
                                    <th class="py-2 px-2">Fecha</th><th class="py-2 px-2">Usuario</th><th class="py-2 px-2">Plan</th>
                                    <th class="py-2 px-2">Monto</th><th class="py-2 px-2">Estado</th><th class="py-2 px-2">PayPal Tx ID</th>
                                </tr></thead>
                                <tbody>${rows}</tbody>
                            </table>
                        </div>
                    `;
                    return;
                }

                // Pestaña Suscripciones
                const subs = (d.subscriptions || []).filter(s => {
                    const q = state.adminSearch.trim().toLowerCase();
                    if (q && !(s.email.includes(q) || (s.name || '').toLowerCase().includes(q) || (s.country || '').toLowerCase().includes(q))) return false;
                    const es = s.effectiveStatus;
                    if (state.adminFilter === 'active') return es === 'ACTIVE';
                    if (state.adminFilter === 'trial') return es === 'TRIAL';
                    if (state.adminFilter === 'grace') return es === 'GRACE' || es === 'PENDING' || es === 'PAST_DUE';
                    if (state.adminFilter === 'cancel') return es === 'CANCELLED' || es === 'EXPIRED' || es === 'SUSPENDED';
                    if (state.adminFilter === 'cort') return es === 'CORTESIA' || es === 'ADMIN';
                    return true;
                });

                const filterPills = [
                    ['all', tx.filterAll], ['active', tx.filterActive], ['trial', tx.filterTrial],
                    ['grace', tx.filterGrace], ['cancel', tx.filterCancel], ['cort', tx.filterCort]
                ].map(([fk, fl]) =>
                    `<button type="button" data-adm-flt="${fk}" class="px-2.5 py-1 rounded-full text-[10.5px] font-bold border ${state.adminFilter === fk ? 'bg-sky-600 text-white border-sky-400' : 'bg-gray-900 text-gray-300 border-gray-700'}">${esc(fl)}</button>`
                ).join('');

                const pillColor = (es) => {
                    if (es === 'ACTIVE') return 'bg-emerald-900 text-emerald-200';
                    if (es === 'TRIAL') return 'bg-sky-900 text-sky-200';
                    if (es === 'GRACE' || es === 'PENDING' || es === 'PAST_DUE') return 'bg-amber-900 text-amber-200';
                    if (es === 'CORTESIA' || es === 'ADMIN') return 'bg-teal-900 text-teal-200';
                    return 'bg-rose-900 text-rose-200';
                };

                const rowsHtml = subs.map(s => `
                    <tr class="hover:bg-gray-800/50 border-b border-gray-800/80">
                        <td class="py-1.5 px-2">
                            <div class="font-bold text-white">${esc(s.email)}</div>
                            <div class="text-[10px] text-gray-400">${esc(s.name)}${s.notes ? ' • ' + esc(s.notes) : ''}</div>
                        </td>
                        <td class="py-1.5 px-2 whitespace-nowrap">${esc(s.country || '-')} <span class="text-[9.5px] text-sky-300 font-bold">${esc(s.zone)}</span></td>
                        <td class="py-1.5 px-2 whitespace-nowrap font-semibold">${esc(s.planCode || '-')}</td>
                        <td class="py-1.5 px-2 whitespace-nowrap"><span class="px-2 py-0.5 rounded-full text-[9.5px] font-extrabold ${pillColor(s.effectiveStatus)}">${esc(s.effectiveStatus)}</span></td>
                        <td class="py-1.5 px-2 whitespace-nowrap text-gray-300">${esc(s.validUntil ? String(s.validUntil).slice(0, 10) : '—')}</td>
                        <td class="py-1.5 px-2 whitespace-nowrap">
                            <div class="flex items-center gap-1">
                                <button type="button" data-adm-op="set_cortesia" data-adm-em="${esc(s.email)}" class="bg-teal-800/85 hover:bg-teal-600 text-teal-100 rounded px-1.5 py-0.5 text-[9.5px] font-bold" title="Dar cortesía ilimitada">🎁</button>
                                <button type="button" data-adm-op="extend_days" data-adm-days="30" data-adm-em="${esc(s.email)}" class="bg-sky-800/85 hover:bg-sky-600 text-sky-100 rounded px-1.5 py-0.5 text-[9.5px] font-bold" title="Extender 30 días">+30d</button>
                                ${s.paypalSubId ? `<button type="button" data-adm-op="sync_paypal" data-adm-em="${esc(s.email)}" class="bg-indigo-800/85 hover:bg-indigo-600 text-indigo-100 rounded px-1.5 py-0.5 text-[9.5px] font-bold" title="Sincronizar con PayPal">🔄</button>` : ''}
                                <button type="button" data-adm-op="revoke" data-adm-em="${esc(s.email)}" class="bg-rose-900/80 hover:bg-rose-700 text-rose-100 rounded px-1.5 py-0.5 text-[9.5px] font-bold" title="Revocar acceso">🚫</button>
                            </div>
                        </td>
                    </tr>
                `).join('');

                body.innerHTML = `
                    <!-- Alta rápida de cortesía -->
                    <div class="bg-gray-950 border border-teal-700/60 rounded-xl p-2.5 flex flex-wrap items-center gap-2">
                        <span class="text-[10.5px] font-bold text-teal-300">${esc(tx.addCortTitle)}</span>
                        <input type="email" id="sp-adm-cort-em" placeholder="${esc(tx.addCortEmailPh)}" class="bg-gray-900 border border-gray-700 rounded-lg px-2.5 py-1 text-xs text-white flex-1 min-w-[180px] outline-none focus:border-teal-400">
                        <input type="text" id="sp-adm-cort-note" placeholder="${esc(tx.addCortNotePh)}" class="bg-gray-900 border border-gray-700 rounded-lg px-2.5 py-1 text-xs text-white flex-1 min-w-[150px] outline-none focus:border-teal-400">
                        <button type="button" id="sp-adm-cort-go" class="bg-teal-600 hover:bg-teal-500 text-white font-extrabold px-3 py-1 rounded-lg text-[11px]">${esc(tx.addCortBtn)}</button>
                    </div>

                    <!-- Filtros + buscador -->
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="flex flex-wrap gap-1.5">${filterPills}</div>
                        <input type="text" id="sp-adm-search" value="${esc(state.adminSearch)}" placeholder="${esc(tx.searchPh)}" class="bg-gray-950 border border-gray-700 rounded-lg px-2.5 py-1 text-xs text-white w-full sm:w-64 outline-none focus:border-sky-400">
                    </div>

                    <!-- Tabla -->
                    <div class="bg-gray-950 border border-gray-800 rounded-xl overflow-x-auto">
                        <table class="w-full text-left border-collapse text-[11px]">
                            <thead><tr class="bg-gray-900 text-gray-400 text-[10px] uppercase border-b border-gray-700">
                                <th class="py-2 px-2">Usuario</th><th class="py-2 px-2">País / Zona</th><th class="py-2 px-2">Plan</th>
                                <th class="py-2 px-2">Estado</th><th class="py-2 px-2">Vigencia</th><th class="py-2 px-2">Acciones</th>
                            </tr></thead>
                            <tbody>${rowsHtml || '<tr><td colspan="6" class="py-6 text-center text-gray-500 italic">Sin registros en este filtro.</td></tr>'}</tbody>
                        </table>
                    </div>
                `;

                document.getElementById('sp-adm-cort-go').onclick = () => {
                    const em = (document.getElementById('sp-adm-cort-em').value || '').trim();
                    const nt = (document.getElementById('sp-adm-cort-note').value || '').trim();
                    if (!em || !em.includes('@')) return;
                    runAdminOp({ op: 'add_cortesia_email', targetEmail: em, notes: nt, days: 0 }, `🎁 Cortesía activada: ${em}`);
                };

                const sInp = document.getElementById('sp-adm-search');
                if (sInp) {
                    sInp.addEventListener('input', function() {
                        state.adminSearch = this.value;
                        renderAdminContent();
                    });
                }

                body.querySelectorAll('[data-adm-flt]').forEach(b => {
                    b.onclick = () => { state.adminFilter = b.getAttribute('data-adm-flt'); renderAdminContent(); };
                });

                body.querySelectorAll('[data-adm-op]').forEach(b => {
                    b.onclick = () => {
                        const op = b.getAttribute('data-adm-op');
                        const em = b.getAttribute('data-adm-em');
                        const days = Number(b.getAttribute('data-adm-days') || 0);
                        if (op === 'revoke' && !confirm(`¿Revocar acceso a ${em}?`)) return;
                        runAdminOp({ op, targetEmail: em, days }, `✅ ${op}: ${em}`);
                    };
                });
            };

            document.getElementById('sp-adm-refresh').onclick = loadAdminData;
            document.getElementById('sp-adm-tab-subs').onclick = () => { state.adminTab = 'subs'; renderAdminContent(); };
            document.getElementById('sp-adm-tab-pays').onclick = () => { state.adminTab = 'pays'; renderAdminContent(); };

            loadAdminData();
        }

        // ====================================================================
        // 7. BOTONES EN BARRA SUPERIOR (BLINDADOS CON flex-shrink: 0)
        // ====================================================================
        function findHeaderToolbarRow(header) {
            const strip = header.querySelector('.sp-icon-strip-scroll');
            if (strip) return strip;
            const anchor = document.getElementById('btn-top-research') ||
                           document.getElementById('btn-top-pdf') ||
                           document.getElementById('btn-top-commercial');
            if (anchor && header.contains(anchor)) return anchor.parentNode;
            return null;
        }

        function refreshHeaderButtons() {
            const header = document.querySelector('header');
            if (!header) return;
            const toolbar = findHeaderToolbarRow(header);
            if (!toolbar) return;
            const tx = L();

            let accBtn = document.getElementById('btn-top-sub-account');
            if (!accBtn) {
                accBtn = document.createElement('button');
                accBtn.id = 'btn-top-sub-account';
                accBtn.type = 'button';
                accBtn.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;gap:4px;flex-shrink:0;background:rgba(30,41,59,0.9);color:#e2e8f0;border:1px solid rgba(148,163,184,0.55);padding:5px 8px;border-radius:6px;font-size:11px;font-weight:800;line-height:1;cursor:pointer;white-space:nowrap;';
                accBtn.onclick = (e) => {
                    e.preventDefault(); e.stopPropagation();
                    openPaywallModal(false);
                };
                toolbar.appendChild(accBtn);
            }

            if (state.effectiveStatus === 'ACTIVE') { accBtn.textContent = '⭐ PRO'; accBtn.style.borderColor = '#34d399'; accBtn.style.color = '#6ee7b7'; }
            else if (state.effectiveStatus === 'TRIAL') { accBtn.textContent = `✨ ${state.daysLeft}d`; accBtn.style.borderColor = '#38bdf8'; accBtn.style.color = '#7dd3fc'; }
            else if (state.effectiveStatus === 'GRACE') { accBtn.textContent = `⚠️ ${state.graceHoursLeft}h`; accBtn.style.borderColor = '#f59e0b'; accBtn.style.color = '#fcd34d'; }
            else if (state.effectiveStatus === 'CORTESIA' || state.effectiveStatus === 'ADMIN') { accBtn.textContent = '👑 PRO'; accBtn.style.borderColor = '#2dd4bf'; accBtn.style.color = '#5eead4'; }
            else { accBtn.textContent = tx.btnAccount; }

            let admBtn = document.getElementById('btn-top-sub-admin');
            if (state.isAdmin) {
                if (!admBtn) {
                    admBtn = document.createElement('button');
                    admBtn.id = 'btn-top-sub-admin';
                    admBtn.type = 'button';
                    admBtn.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;gap:3px;flex-shrink:0;background:rgba(180,83,9,0.35);color:#fde68a;border:1px solid rgba(251,191,36,0.75);padding:5px 8px;border-radius:6px;font-size:11px;font-weight:800;line-height:1;cursor:pointer;white-space:nowrap;';
                    admBtn.onclick = (e) => {
                        e.preventDefault(); e.stopPropagation();
                        openAdminModal();
                    };
                    toolbar.appendChild(admBtn);
                }
                admBtn.textContent = tx.btnAdmin;
                admBtn.classList.remove('hidden');
            } else if (admBtn) {
                admBtn.classList.add('hidden');
            }
        }

        // ====================================================================
        // 8. ARRANQUE SEGURO (CON TOLERANCIA OFFLINE TEMPORAL EN QUIRÓFANO)
        // ====================================================================
        async function bootstrapSubscriptions() {
            refreshHeaderButtons();
            await detectCountryAndZone();

            if (!isConfigured()) {
                state.access = 'unconfigured';
                refreshHeaderButtons();
                return;
            }

            const cached = loadSessionCache();
            if (cached && cached.idToken) {
                state.idToken = cached.idToken;
                state.user = cached.user || null;
                state.isAdmin = !!cached.isAdmin;
                state.subscription = cached.subscription || null;
                state.zone = cached.zone || state.zone;

                // Verificar en vivo contra el backend
                try {
                    const res = await callBackend({
                        action: 'check_status',
                        idToken: state.idToken,
                        country: state.country
                    });
                    applyServerResponse(res);
                    return;
                } catch (err) {
                    // Si el token expiró (401/TOKEN_INVALID), pedir re-login limpio
                    if (/TOKEN_/i.test(String(err.message || ''))) {
                        state.idToken = null;
                        state.access = 'new';
                        clearSessionCache();
                        syncGateOverlayVisibility();
                        return;
                    }
                    // Si solo falló el Wi-Fi y la caché válida es reciente (<24h), permitir trabajar offline
                    const cacheAgeHrs = (Date.now() - (cached.checkedAt || 0)) / 3600000;
                    if ((cached.access === 'full' || cached.access === 'grace') && cacheAgeHrs <= SUB_CONFIG.OFFLINE_CACHE_HOURS) {
                        state.access = cached.access;
                        state.effectiveStatus = cached.effectiveStatus;
                        state.graceHoursLeft = cached.graceHoursLeft || 0;
                        state.daysLeft = cached.daysLeft || 0;
                        refreshHeaderButtons();
                        refreshGraceBanner();
                        return;
                    }
                }
            }

            // Primera visita o sin sesión válida
            state.access = 'new';
            refreshHeaderButtons();
            syncGateOverlayVisibility();
        }

        window.openSpinePlanSubscriptionModal = () => openPaywallModal(false);
        window.openSpinePlanAdminModal = openAdminModal;

        if (typeof setLanguage === 'function') {
            const prevLang = setLanguage;
            setLanguage = function(lang) {
                const r = prevLang.apply(this, arguments);
                refreshHeaderButtons();
                refreshGraceBanner();
                return r;
            };
        }

        document.addEventListener('sp-lang-sync', () => {
            refreshHeaderButtons();
            refreshGraceBanner();
        });

        window.addEventListener('load', () => {
            bootstrapSubscriptions();
            setTimeout(refreshHeaderButtons, 600);
            setTimeout(refreshHeaderButtons, 1500);
        });
        refreshHeaderButtons();
    } catch (err) {
        console.warn('Módulo suscripciones_pro V1:', err);
    }
})();
