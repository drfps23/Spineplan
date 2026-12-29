// ============================================================================
// SPINEPLAN PRO — BACKEND DE SUSCRIPCIONES, PAYPAL Y PANEL ADMIN (Code.gs)
// Google Apps Script + Google Sheets + PayPal Subscriptions API (Tarjetas + PayPal)
// ============================================================================
// CONFIGURACIÓN EN: Apps Script -> Configuración del proyecto -> Propiedades de secuencia de comandos
//   GOOGLE_CLIENT_ID      = tu Client ID de Google OAuth (el mismo del frontend)
//   ADMIN_EMAILS          = dr.fps23@gmail.com   (puedes agregar más separados por coma)
//   ADMIN_SECRET          = clave_admin_larga_y_unica
//   WEBHOOK_SECRET        = clave_webhook_diferente_a_admin
//   PAYPAL_ENV            = live                 (o 'sandbox' para pruebas)
//   PAYPAL_CLIENT_ID      = tu Client ID de PayPal
//   PAYPAL_CLIENT_SECRET  = tu Secret de PayPal
//   SPREADSHEET_ID        = (opcional si el script ya está vinculado a tu Google Sheet)
// ============================================================================

const SHEET_SUBS = 'Suscripciones';
const SHEET_PAYS = 'Pagos';
const SHEET_LOGS = 'Logs_Webhook';

const GRACE_HOURS = 48; // 2 días de prórroga sin bloqueo total

const LATAM_COUNTRIES = {
  VE:1, DO:1, CO:1, MX:1, PE:1, AR:1, EC:1, CL:1, PA:1, CR:1, GT:1, HN:1,
  SV:1, NI:1, BO:1, PY:1, UY:1, CU:1, HT:1, PR:1, BR:1, JM:1, TT:1, BZ:1, GY:1, SR:1
};

const PRICING_CATALOG = {
  LATAM: {
    '1M':  { months: 1,  price: '14.99', label: '1 Mes (LATAM)' },
    '3M':  { months: 3,  price: '39.99', label: '3 Meses (LATAM)' },
    '6M':  { months: 6,  price: '74.99', label: '6 Meses (LATAM)' },
    '12M': { months: 12, price: '139.99', label: '1 Año (LATAM)' }
  },
  INTL: {
    '1M':  { months: 1,  price: '24.99', label: '1 Month (INTL)' },
    '3M':  { months: 3,  price: '67.99', label: '3 Months (INTL)' },
    '6M':  { months: 6,  price: '124.99', label: '6 Months (INTL)' },
    '12M': { months: 12, price: '229.99', label: '1 Year (INTL)' }
  }
};

// ============================================================================
// 1. UTILIDADES DE PROPIEDADES Y HOJAS DE CÁLCULO
// ============================================================================
function getProp(key, fallback) {
  const v = PropertiesService.getScriptProperties().getProperty(key);
  return (v !== null && v !== undefined && String(v).trim() !== '') ? String(v).trim() : (fallback || '');
}

function getSpreadsheet() {
  const id = getProp('SPREADSHEET_ID', '');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}

function setupHojasSpinePlan() {
  const ss = getSpreadsheet();

  let shSubs = ss.getSheetByName(SHEET_SUBS);
  if (!shSubs) {
    shSubs = ss.insertSheet(SHEET_SUBS);
    shSubs.appendRow([
      'Email', 'Nombre', 'Pais', 'Zona', 'Plan_Codigo', 'Ciclo',
      'Estado', 'Inicio', 'Vence_Hasta', 'Prorroga_Hasta',
      'PayPal_Sub_ID', 'Ultimo_Pago', 'Ultimo_Acceso', 'Notas'
    ]);
    shSubs.getRange(1, 1, 1, 14).setFontWeight('bold').setBackground('#0f172a').setFontColor('#ffffff');
    shSubs.setFrozenRows(1);
  }

  let shPays = ss.getSheetByName(SHEET_PAYS);
  if (!shPays) {
    shPays = ss.insertSheet(SHEET_PAYS);
    shPays.appendRow([
      'Fecha_ISO', 'Email', 'Zona', 'Plan_Codigo', 'Monto_USD',
      'Moneda', 'PayPal_Tx_ID', 'PayPal_Sub_ID', 'Evento', 'Estado'
    ]);
    shPays.getRange(1, 1, 1, 10).setFontWeight('bold').setBackground('#064e3b').setFontColor('#ffffff');
    shPays.setFrozenRows(1);
  }

  let shLogs = ss.getSheetByName(SHEET_LOGS);
  if (!shLogs) {
    shLogs = ss.insertSheet(SHEET_LOGS);
    shLogs.appendRow(['Fecha_ISO', 'Evento', 'PayPal_Sub_ID', 'Email', 'Estado_Resultante', 'Resumen']);
    shLogs.getRange(1, 1, 1, 6).setFontWeight('bold').setBackground('#1e293b').setFontColor('#ffffff');
    shLogs.setFrozenRows(1);
  }

  return { shSubs, shPays, shLogs };
}

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function normalizeEmail(e) {
  return String(e || '').trim().toLowerCase();
}

function isAdminEmail(email) {
  const em = normalizeEmail(email);
  if (!em) return false;
  const list = getProp('ADMIN_EMAILS', 'dr.fps23@gmail.com')
    .split(',')
    .map(normalizeEmail)
    .filter(Boolean);
  return list.indexOf(em) !== -1;
}

function resolveZoneFromCountry(countryCode) {
  const cc = String(countryCode || '').trim().toUpperCase();
  return LATAM_COUNTRIES[cc] ? 'LATAM' : 'INTL';
}

function addHoursIso(baseDate, hours) {
  const d = (baseDate instanceof Date) ? new Date(baseDate.getTime()) : new Date(baseDate || Date.now());
  d.setTime(d.getTime() + hours * 3600 * 1000);
  return d.toISOString();
}

function addDaysIso(baseDate, days) {
  return addHoursIso(baseDate, days * 24);
}

function parseIsoSafe(val) {
  if (!val) return null;
  if (val instanceof Date) return isNaN(val.getTime()) ? null : val;
  const d = new Date(String(val));
  return isNaN(d.getTime()) ? null : d;
}

// ============================================================================
// 2. VERIFICACIÓN SEGURA DE GOOGLE ID TOKEN Y API DE PAYPAL
// ============================================================================
function verifyGoogleIdToken(idToken) {
  if (!idToken || typeof idToken !== 'string') {
    throw new Error('TOKEN_MISSING');
  }
  const resp = UrlFetchApp.fetch(
    'https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken),
    { muteHttpExceptions: true }
  );
  if (resp.getResponseCode() !== 200) {
    throw new Error('TOKEN_INVALID');
  }
  const info = JSON.parse(resp.getContentText() || '{}');
  const expectedAud = getProp('GOOGLE_CLIENT_ID', '');
  if (expectedAud && info.aud !== expectedAud) {
    throw new Error('TOKEN_AUD_MISMATCH');
  }
  if (!info.email || (info.email_verified !== 'true' && info.email_verified !== true)) {
    throw new Error('EMAIL_UNVERIFIED');
  }
  return {
    email: normalizeEmail(info.email),
    name: String(info.name || info.given_name || info.email.split('@')[0]).trim()
  };
}

function getPayPalBaseUrl() {
  const env = getProp('PAYPAL_ENV', 'live').toLowerCase();
  return env === 'sandbox' ? 'https://api-m.sandbox.paypal.com' : 'https://api-m.paypal.com';
}

function getPayPalAccessToken() {
  const cid = getProp('PAYPAL_CLIENT_ID', '');
  const sec = getProp('PAYPAL_CLIENT_SECRET', '');
  if (!cid || !sec) throw new Error('PAYPAL_CREDENTIALS_MISSING');

  const resp = UrlFetchApp.fetch(getPayPalBaseUrl() + '/v1/oauth2/token', {
    method: 'post',
    headers: {
      Authorization: 'Basic ' + Utilities.base64Encode(cid + ':' + sec),
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    payload: 'grant_type=client_credentials',
    muteHttpExceptions: true
  });
  if (resp.getResponseCode() !== 200) {
    throw new Error('PAYPAL_AUTH_FAIL: ' + resp.getContentText());
  }
  return JSON.parse(resp.getContentText()).access_token;
}

function fetchPayPalSubscription(subId) {
  if (!subId) return null;
  const token = getPayPalAccessToken();
  const resp = UrlFetchApp.fetch(getPayPalBaseUrl() + '/v1/billing/subscriptions/' + encodeURIComponent(subId), {
    method: 'get',
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json'
    },
    muteHttpExceptions: true
  });
  if (resp.getResponseCode() !== 200) {
    return null;
  }
  return JSON.parse(resp.getContentText());
}

function getPlanMap() {
  try {
    const raw = getProp('PLAN_MAP_JSON', '');
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

function resolvePlanMetaFromPayPalPlanId(ppPlanId) {
  const map = getPlanMap();
  const keys = Object.keys(map);
  for (let i = 0; i < keys.length; i++) {
    if (map[keys[i]] === ppPlanId) {
      const parts = keys[i].split('_'); // ej. LATAM_3M
      return { planCode: keys[i], zone: parts[0] || 'INTL', cycle: parts[1] || '1M' };
    }
  }
  return null;
}

// ============================================================================
// 3. ASISTENTE 1-CLIC: CREAR PRODUCTO + 8 PLANES EN PAYPAL (3 DÍAS GRATIS)
//    Ejecuta esta función UNA SOLA VEZ desde el editor de Apps Script después
//    de guardar PAYPAL_CLIENT_ID y PAYPAL_CLIENT_SECRET en Propiedades.
// ============================================================================
function crearPlanesEnPayPal() {
  setupHojasSpinePlan();
  const token = getPayPalAccessToken();
  const base = getPayPalBaseUrl();

  // 1. Crear producto SpinePlan Pro en el catálogo de PayPal
  const prodResp = UrlFetchApp.fetch(base + '/v1/catalogs/products', {
    method: 'post',
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json'
    },
    payload: JSON.stringify({
      name: 'SpinePlan Pro',
      description: 'Software profesional de planificación quirúrgica de columna vertebral',
      type: 'SERVICE',
      category: 'SOFTWARE'
    }),
    muteHttpExceptions: true
  });
  if (prodResp.getResponseCode() < 200 || prodResp.getResponseCode() >= 300) {
    throw new Error('Error creando producto PayPal: ' + prodResp.getContentText());
  }
  const productId = JSON.parse(prodResp.getContentText()).id;

  // 2. Crear los 8 planes (4 ciclos LATAM + 4 ciclos INTL), todos con 3 días gratis ($0) -> cobro automático
  const planMap = {};
  ['LATAM', 'INTL'].forEach(function(zone) {
    ['1M', '3M', '6M', '12M'].forEach(function(cycle) {
      const spec = PRICING_CATALOG[zone][cycle];
      const code = zone + '_' + cycle;

      const planPayload = {
        product_id: productId,
        name: 'SpinePlan Pro - ' + spec.label,
        description: '3 días gratis, luego $' + spec.price + ' USD cada ' + spec.months + ' mes(es)',
        status: 'ACTIVE',
        billing_cycles: [
          {
            frequency: { interval_unit: 'DAY', interval_count: 3 },
            tenure_type: 'TRIAL',
            sequence: 1,
            total_cycles: 1,
            pricing_scheme: {
              fixed_price: { value: '0', currency_code: 'USD' }
            }
          },
          {
            frequency: { interval_unit: 'MONTH', interval_count: spec.months },
            tenure_type: 'REGULAR',
            sequence: 2,
            total_cycles: 0,
            pricing_scheme: {
              fixed_price: { value: spec.price, currency_code: 'USD' }
            }
          }
        ],
        payment_preferences: {
          auto_bill_outstanding: true,
          setup_fee_failure_action: 'CONTINUE',
          payment_failure_threshold: 2
        }
      };

      const pResp = UrlFetchApp.fetch(base + '/v1/billing/plans', {
        method: 'post',
        headers: {
          Authorization: 'Bearer ' + token,
          'Content-Type': 'application/json'
        },
        payload: JSON.stringify(planPayload),
        muteHttpExceptions: true
      });
      if (pResp.getResponseCode() < 200 || pResp.getResponseCode() >= 300) {
        throw new Error('Error creando plan ' + code + ': ' + pResp.getContentText());
      }
      planMap[code] = JSON.parse(pResp.getContentText()).id;
    });
  });

  PropertiesService.getScriptProperties().setProperty('PAYPAL_PRODUCT_ID', productId);
  PropertiesService.getScriptProperties().setProperty('PLAN_MAP_JSON', JSON.stringify(planMap));

  Logger.log('=== PRODUCTO CREADO: ' + productId + ' ===');
  Logger.log('=== COPIA ESTE OBJETO PLAN_IDS EN suscripciones_pro.js ===');
  Logger.log(JSON.stringify(planMap, null, 2));
  return planMap;
}

// ============================================================================
// 4. ACCESO A FILAS DE GOOGLE SHEETS (CON LOCK PARA CONCURRENCIA)
// ============================================================================
function rowToSubObj(rowIdx, row) {
  return {
    rowIdx: rowIdx,
    email: normalizeEmail(row[0]),
    name: String(row[1] || ''),
    country: String(row[2] || ''),
    zone: String(row[3] || 'INTL'),
    planCode: String(row[4] || ''),
    cycle: String(row[5] || ''),
    status: String(row[6] || 'NEW').toUpperCase(),
    startedAt: row[7] ? (row[7] instanceof Date ? row[7].toISOString() : String(row[7])) : '',
    validUntil: row[8] ? (row[8] instanceof Date ? row[8].toISOString() : String(row[8])) : '',
    graceUntil: row[9] ? (row[9] instanceof Date ? row[9].toISOString() : String(row[9])) : '',
    paypalSubId: String(row[10] || ''),
    lastPaymentAt: row[11] ? (row[11] instanceof Date ? row[11].toISOString() : String(row[11])) : '',
    lastAccessAt: row[12] ? (row[12] instanceof Date ? row[12].toISOString() : String(row[12])) : '',
    notes: String(row[13] || '')
  };
}

function writeSubObj(shSubs, sub) {
  const values = [[
    sub.email, sub.name, sub.country, sub.zone, sub.planCode, sub.cycle,
    sub.status, sub.startedAt, sub.validUntil, sub.graceUntil,
    sub.paypalSubId, sub.lastPaymentAt, sub.lastAccessAt, sub.notes
  ]];
  if (sub.rowIdx && sub.rowIdx >= 2) {
    shSubs.getRange(sub.rowIdx, 1, 1, 14).setValues(values);
  } else {
    shSubs.appendRow(values[0]);
    sub.rowIdx = shSubs.getLastRow();
  }
  return sub;
}

function findSubByEmail(shSubs, email) {
  const target = normalizeEmail(email);
  const lastRow = shSubs.getLastRow();
  if (lastRow < 2) return null;
  const data = shSubs.getRange(2, 1, lastRow - 1, 14).getValues();
  for (let i = 0; i < data.length; i++) {
    if (normalizeEmail(data[i][0]) === target) {
      return rowToSubObj(i + 2, data[i]);
    }
  }
  return null;
}

function findSubByPayPalId(shSubs, ppSubId) {
  if (!ppSubId) return null;
  const lastRow = shSubs.getLastRow();
  if (lastRow < 2) return null;
  const data = shSubs.getRange(2, 1, lastRow - 1, 14).getValues();
  for (let i = 0; i < data.length; i++) {
    if (String(data[i][10] || '').trim() === String(ppSubId).trim()) {
      return rowToSubObj(i + 2, data[i]);
    }
  }
  return null;
}

function appendPaymentIfNew(shPays, tx) {
  const lastRow = shPays.getLastRow();
  if (tx.txId && lastRow >= 2) {
    const existing = shPays.getRange(2, 7, lastRow - 1, 1).getValues();
    for (let i = 0; i < existing.length; i++) {
      if (String(existing[i][0] || '').trim() === String(tx.txId).trim()) {
        return false; // Evitar duplicados si PayPal reintenta el webhook
      }
    }
  }
  shPays.appendRow([
    tx.dateIso || new Date().toISOString(),
    normalizeEmail(tx.email),
    tx.zone || '',
    tx.planCode || '',
    Number(tx.amount) || 0,
    tx.currency || 'USD',
    tx.txId || '',
    tx.paypalSubId || '',
    tx.event || '',
    tx.status || 'COMPLETED'
  ]);
  return true;
}

function appendWebhookLog(shLogs, eventType, subId, email, resultStatus, summary) {
  shLogs.appendRow([
    new Date().toISOString(),
    String(eventType || ''),
    String(subId || ''),
    normalizeEmail(email),
    String(resultStatus || ''),
    String(summary || '').slice(0, 300)
  ]);
}

// ============================================================================
// 5. EVALUACIÓN DE ACCESO + PRÓRROGA DE 2 DÍAS (48H) + SYNC PAYPAL
// ============================================================================
function syncSubWithPayPalLive(shSubs, sub) {
  if (!sub || !sub.paypalSubId) return sub;
  const pp = fetchPayPalSubscription(sub.paypalSubId);
  if (!pp || !pp.status) return sub;

  const ppStatus = String(pp.status).toUpperCase();
  const billing = pp.billing_info || {};
  const nextBill = parseIsoSafe(billing.next_billing_time);
  const lastPay = billing.last_payment || null;
  const meta = resolvePlanMetaFromPayPalPlanId(pp.plan_id);
  if (meta) {
    sub.planCode = meta.planCode;
    sub.zone = meta.zone;
    sub.cycle = meta.cycle;
  }

  const now = new Date();
  if (ppStatus === 'ACTIVE') {
    // Determinar si todavía está en los 3 días gratis (sin pago efectivo > 0 aún)
    const paidAmount = lastPay && lastPay.amount ? parseFloat(lastPay.amount.value || '0') : 0;
    const isStillTrial = (paidAmount <= 0 && nextBill && ((nextBill.getTime() - now.getTime()) <= 4 * 24 * 3600 * 1000));
    sub.status = isStillTrial ? 'TRIAL' : 'ACTIVE';
    if (nextBill) {
      sub.validUntil = nextBill.toISOString();
      sub.graceUntil = addHoursIso(nextBill, GRACE_HOURS);
    } else if (!sub.validUntil) {
      sub.validUntil = addDaysIso(now, 3);
      sub.graceUntil = addHoursIso(new Date(sub.validUntil), GRACE_HOURS);
    }
    if (lastPay && lastPay.time && paidAmount > 0) {
      sub.lastPaymentAt = lastPay.time;
    }
  } else if (ppStatus === 'APPROVAL_PENDING') {
    sub.status = 'PENDING';
  } else if (ppStatus === 'SUSPENDED') {
    sub.status = 'SUSPENDED';
    if (!sub.graceUntil) {
      const baseD = parseIsoSafe(sub.validUntil) || now;
      sub.graceUntil = addHoursIso(baseD, GRACE_HOURS);
    }
  } else if (ppStatus === 'CANCELLED') {
    sub.status = 'CANCELLED';
  } else if (ppStatus === 'EXPIRED') {
    sub.status = 'EXPIRED';
  }

  return writeSubObj(shSubs, sub);
}

function evaluateAccess(sub, isAdmin) {
  const now = new Date();
  if (isAdmin) {
    return {
      access: 'full',
      status: 'ADMIN',
      graceHoursLeft: 0,
      daysLeft: 9999
    };
  }
  if (!sub) {
    return { access: 'new', status: 'NEW', graceHoursLeft: 0, daysLeft: 0 };
  }

  const st = String(sub.status || 'NEW').toUpperCase();
  const validDt = parseIsoSafe(sub.validUntil);
  let graceDt = parseIsoSafe(sub.graceUntil);

  if (st === 'CORTESIA') {
    if (!validDt || validDt.getTime() >= now.getTime()) {
      const dl = validDt ? Math.max(1, Math.ceil((validDt.getTime() - now.getTime()) / (86400 * 1000))) : 9999;
      return { access: 'full', status: 'CORTESIA', graceHoursLeft: 0, daysLeft: dl };
    }
  }

  if (st === 'NEW') {
    return { access: 'new', status: 'NEW', graceHoursLeft: 0, daysLeft: 0 };
  }

  // Si aún está dentro de la fecha pagada o del periodo de prueba de 3 días
  if (validDt && validDt.getTime() >= now.getTime() && (st === 'ACTIVE' || st === 'TRIAL' || st === 'CANCELLED')) {
    const dl = Math.max(1, Math.ceil((validDt.getTime() - now.getTime()) / (86400 * 1000)));
    return { access: 'full', status: st, graceHoursLeft: 0, daysLeft: dl };
  }

  // Prórroga de 2 días (48h) cuando vence o falla un pago: NO bloquea, muestra aviso
  if (!graceDt && validDt) {
    graceDt = new Date(validDt.getTime() + GRACE_HOURS * 3600 * 1000);
  }
  if (graceDt && graceDt.getTime() >= now.getTime() && (st === 'ACTIVE' || st === 'TRIAL' || st === 'PAST_DUE' || st === 'SUSPENDED' || st === 'PENDING')) {
    const hrsLeft = Math.max(1, Math.ceil((graceDt.getTime() - now.getTime()) / (3600 * 1000)));
    return { access: 'grace', status: 'GRACE', graceHoursLeft: hrsLeft, daysLeft: 0 };
  }

  return {
    access: 'expired',
    status: (st === 'CANCELLED' || st === 'SUSPENDED') ? st : 'EXPIRED',
    graceHoursLeft: 0,
    daysLeft: 0
  };
}

// ============================================================================
// 6. ENDPOINTS HTTP: doGet (salud) y doPost (API Usuario, Admin y Webhook PayPal)
// ============================================================================
function doGet(e) {
  return jsonOut({
    ok: true,
    service: 'SpinePlan Pro Subscriptions Backend',
    version: '1.0',
    env: getProp('PAYPAL_ENV', 'live')
  });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    const { shSubs, shPays, shLogs } = setupHojasSpinePlan();

    const params = (e && e.parameter) ? e.parameter : {};
    const rawBody = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    let body = {};
    try { body = JSON.parse(rawBody); } catch (err) { body = {}; }

    // ------------------------------------------------------------------------
    // A. WEBHOOK AUTOMÁTICO DE PAYPAL (?webhook_secret=...)
    // ------------------------------------------------------------------------
    if (body && body.event_type) {
      const expectedWhSecret = getProp('WEBHOOK_SECRET', '');
      const providedWhSecret = String(params.webhook_secret || '').trim();
      if (!expectedWhSecret || providedWhSecret !== expectedWhSecret) {
        appendWebhookLog(shLogs, body.event_type, '', '', 'DENIED', 'Invalid webhook_secret');
        return jsonOut({ ok: false, error: 'UNAUTHORIZED_WEBHOOK' });
      }
      return handlePayPalWebhook(body, shSubs, shPays, shLogs);
    }

    // ------------------------------------------------------------------------
    // B. ACCIONES DE USUARIO Y ADMINISTRADOR (Autenticadas con Google ID Token)
    // ------------------------------------------------------------------------
    const action = String(body.action || '').trim();
    const user = verifyGoogleIdToken(body.idToken);
    const isAdmin = isAdminEmail(user.email);

    if (action === 'check_status') {
      let sub = findSubByEmail(shSubs, user.email);
      const country = String(body.country || '').trim().toUpperCase().slice(0, 2);
      const detectedZone = resolveZoneFromCountry(country);
      const nowIso = new Date().toISOString();

      if (!sub) {
        sub = writeSubObj(shSubs, {
          email: user.email,
          name: user.name,
          country: country || '',
          zone: detectedZone,
          planCode: '',
          cycle: '',
          status: isAdmin ? 'CORTESIA' : 'NEW',
          startedAt: nowIso,
          validUntil: '',
          graceUntil: '',
          paypalSubId: '',
          lastPaymentAt: '',
          lastAccessAt: nowIso,
          notes: isAdmin ? 'Administrador' : ''
        });
      } else {
        sub.lastAccessAt = nowIso;
        if (!sub.name && user.name) sub.name = user.name;
        if (!sub.country && country) {
          sub.country = country;
          if (!sub.planCode) sub.zone = detectedZone;
        }
        // Si ya pasó validUntil y tiene PayPal_Sub_ID, consultar PayPal en vivo antes de declarar prórroga/vencido
        const vDt = parseIsoSafe(sub.validUntil);
        if (!isAdmin && sub.paypalSubId && (!vDt || vDt.getTime() < Date.now())) {
          try { sub = syncSubWithPayPalLive(shSubs, sub); } catch (err) {}
        } else {
          writeSubObj(shSubs, sub);
        }
      }

      const evalRes = evaluateAccess(sub, isAdmin);
      return jsonOut({
        ok: true,
        isAdmin: isAdmin,
        user: { email: user.email, name: user.name },
        subscription: sub,
        access: evalRes.access,
        effectiveStatus: evalRes.status,
        graceHoursLeft: evalRes.graceHoursLeft,
        daysLeft: evalRes.daysLeft,
        planMap: getPlanMap()
      });
    }

    if (action === 'confirm_subscription') {
      const ppSubId = String(body.subscriptionId || '').trim();
      if (!ppSubId) return jsonOut({ ok: false, error: 'MISSING_SUBSCRIPTION_ID' });

      const pp = fetchPayPalSubscription(ppSubId);
      if (!pp || !pp.id) {
        return jsonOut({ ok: false, error: 'PAYPAL_VERIFY_FAILED' });
      }

      let sub = findSubByEmail(shSubs, user.email);
      const country = String(body.country || (sub && sub.country) || '').toUpperCase().slice(0, 2);
      const zone = (sub && sub.zone) || resolveZoneFromCountry(country);
      const nowIso = new Date().toISOString();

      if (!sub) {
        sub = {
          email: user.email, name: user.name, country: country, zone: zone,
          planCode: '', cycle: '', status: 'PENDING', startedAt: nowIso,
          validUntil: '', graceUntil: '', paypalSubId: ppSubId,
          lastPaymentAt: '', lastAccessAt: nowIso, notes: ''
        };
      }
      sub.paypalSubId = ppSubId;
      sub.startedAt = sub.startedAt || nowIso;
      sub.lastAccessAt = nowIso;
      if (body.planCode) sub.planCode = String(body.planCode);
      if (body.cycle) sub.cycle = String(body.cycle);

      sub = syncSubWithPayPalLive(shSubs, sub);
      appendWebhookLog(shLogs, 'CLIENT.CONFIRM_SUBSCRIPTION', ppSubId, user.email, sub.status, 'Verified via PayPal API');

      const evalRes = evaluateAccess(sub, isAdmin);
      return jsonOut({
        ok: true,
        isAdmin: isAdmin,
        subscription: sub,
        access: evalRes.access,
        effectiveStatus: evalRes.status,
        graceHoursLeft: evalRes.graceHoursLeft,
        daysLeft: evalRes.daysLeft
      });
    }

    if (action === 'sync_my_subscription') {
      let sub = findSubByEmail(shSubs, user.email);
      if (sub && sub.paypalSubId) {
        sub = syncSubWithPayPalLive(shSubs, sub);
      }
      const evalRes = evaluateAccess(sub, isAdmin);
      return jsonOut({
        ok: true,
        isAdmin: isAdmin,
        subscription: sub,
        access: evalRes.access,
        effectiveStatus: evalRes.status,
        graceHoursLeft: evalRes.graceHoursLeft,
        daysLeft: evalRes.daysLeft
      });
    }

    // ------------------------------------------------------------------------
    // C. ENDPOINTS EXCLUSIVOS DE ADMINISTRADOR
    // ------------------------------------------------------------------------
    if (action === 'admin_dashboard' || action === 'admin_action') {
      const adminSecret = getProp('ADMIN_SECRET', '');
      const hasSecret = adminSecret && String(body.adminSecret || '') === adminSecret;
      if (!isAdmin && !hasSecret) {
        return jsonOut({ ok: false, error: 'FORBIDDEN_ADMIN' });
      }

      if (action === 'admin_dashboard') {
        return jsonOut(buildAdminDashboardPayload(shSubs, shPays));
      }

      if (action === 'admin_action') {
        return jsonOut(executeAdminAction(shSubs, shPays, shLogs, body, user.email));
      }
    }

    return jsonOut({ ok: false, error: 'UNKNOWN_ACTION' });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

// ============================================================================
// 7. PROCESADOR DE WEBHOOKS DE PAYPAL
// ============================================================================
function handlePayPalWebhook(eventObj, shSubs, shPays, shLogs) {
  const evType = String(eventObj.event_type || '');
  const res = eventObj.resource || {};

  // En PAYMENT.SALE.COMPLETED el subscription id viene en resource.billing_agreement_id
  const ppSubId = String(res.billing_agreement_id || res.id || '').trim();
  const payerEmail = normalizeEmail(
    (res.subscriber && res.subscriber.email_address) ||
    (res.payer && res.payer.payer_info && res.payer.payer_info.email) || ''
  );

  let sub = findSubByPayPalId(shSubs, ppSubId) || (payerEmail ? findSubByEmail(shSubs, payerEmail) : null);

  if (!sub && payerEmail && ppSubId) {
    sub = writeSubObj(shSubs, {
      email: payerEmail,
      name: (res.subscriber && res.subscriber.name && res.subscriber.name.given_name) || '',
      country: (res.subscriber && res.subscriber.shipping_address && res.subscriber.shipping_address.address && res.subscriber.shipping_address.address.country_code) || '',
      zone: 'INTL',
      planCode: '', cycle: '', status: 'PENDING',
      startedAt: new Date().toISOString(),
      validUntil: '', graceUntil: '',
      paypalSubId: ppSubId, lastPaymentAt: '', lastAccessAt: '', notes: 'Creado vía Webhook'
    });
  }

  if (evType === 'PAYMENT.SALE.COMPLETED') {
    const amountVal = (res.amount && (res.amount.total || res.amount.value)) ? parseFloat(res.amount.total || res.amount.value) : 0;
    const currency = (res.amount && (res.amount.currency || res.amount.currency_code)) || 'USD';
    const txId = String(res.id || '');

    if (sub) {
      sub.lastPaymentAt = new Date().toISOString();
      sub = syncSubWithPayPalLive(shSubs, sub);
    }
    appendPaymentIfNew(shPays, {
      dateIso: res.create_time || new Date().toISOString(),
      email: sub ? sub.email : payerEmail,
      zone: sub ? sub.zone : '',
      planCode: sub ? sub.planCode : '',
      amount: amountVal,
      currency: currency,
      txId: txId,
      paypalSubId: ppSubId,
      event: evType,
      status: 'COMPLETED'
    });
    appendWebhookLog(shLogs, evType, ppSubId, sub ? sub.email : payerEmail, sub ? sub.status : 'NO_MATCH', 'USD ' + amountVal);
    return jsonOut({ ok: true });
  }

  if (evType === 'BILLING.SUBSCRIPTION.ACTIVATED' || evType === 'BILLING.SUBSCRIPTION.RE-ACTIVATED') {
    if (sub) sub = syncSubWithPayPalLive(shSubs, sub);
    appendWebhookLog(shLogs, evType, ppSubId, sub ? sub.email : payerEmail, sub ? sub.status : 'NO_MATCH', 'Activated');
    return jsonOut({ ok: true });
  }

  if (evType === 'BILLING.SUBSCRIPTION.PAYMENT.FAILED') {
    if (sub) {
      sub.status = 'PAST_DUE';
      sub.graceUntil = addHoursIso(new Date(), GRACE_HOURS); // 48h de prórroga desde el fallo
      sub = writeSubObj(shSubs, sub);
    }
    appendPaymentIfNew(shPays, {
      dateIso: new Date().toISOString(),
      email: sub ? sub.email : payerEmail,
      zone: sub ? sub.zone : '',
      planCode: sub ? sub.planCode : '',
      amount: 0,
      currency: 'USD',
      txId: String(eventObj.id || ''),
      paypalSubId: ppSubId,
      event: evType,
      status: 'FAILED'
    });
    appendWebhookLog(shLogs, evType, ppSubId, sub ? sub.email : payerEmail, 'PAST_DUE', 'Grace 48h started');
    return jsonOut({ ok: true });
  }

  if (evType === 'BILLING.SUBSCRIPTION.SUSPENDED') {
    if (sub) {
      sub.status = 'SUSPENDED';
      if (!parseIsoSafe(sub.graceUntil)) sub.graceUntil = addHoursIso(new Date(), GRACE_HOURS);
      sub = writeSubObj(shSubs, sub);
    }
    appendWebhookLog(shLogs, evType, ppSubId, sub ? sub.email : payerEmail, 'SUSPENDED', 'Subscription suspended');
    return jsonOut({ ok: true });
  }

  if (evType === 'BILLING.SUBSCRIPTION.CANCELLED') {
    if (sub) {
      sub.status = 'CANCELLED';
      sub = writeSubObj(shSubs, sub);
    }
    appendWebhookLog(shLogs, evType, ppSubId, sub ? sub.email : payerEmail, 'CANCELLED', 'Cancelled by user/PayPal');
    return jsonOut({ ok: true });
  }

  if (evType === 'BILLING.SUBSCRIPTION.EXPIRED') {
    if (sub) {
      sub.status = 'EXPIRED';
      sub = writeSubObj(shSubs, sub);
    }
    appendWebhookLog(shLogs, evType, ppSubId, sub ? sub.email : payerEmail, 'EXPIRED', 'Expired');
    return jsonOut({ ok: true });
  }

  appendWebhookLog(shLogs, evType, ppSubId, payerEmail, 'IGNORED', 'Unhandled event');
  return jsonOut({ ok: true });
}

// ============================================================================
// 8. PANEL DE ADMINISTRADOR (RESUMEN, PAGOS Y ACCIONES EN 1 CLIC)
// ============================================================================
function buildAdminDashboardPayload(shSubs, shPays) {
  const subs = [];
  const lastS = shSubs.getLastRow();
  if (lastS >= 2) {
    const data = shSubs.getRange(2, 1, lastS - 1, 14).getValues();
    for (let i = 0; i < data.length; i++) {
      if (!data[i][0]) continue;
      const s = rowToSubObj(i + 2, data[i]);
      const ev = evaluateAccess(s, isAdminEmail(s.email));
      s.effectiveAccess = ev.access;
      s.effectiveStatus = ev.status;
      s.graceHoursLeft = ev.graceHoursLeft;
      s.daysLeft = ev.daysLeft;
      subs.push(s);
    }
  }

  const pays = [];
  const now = new Date();
  const curMonthPrefix = now.toISOString().slice(0, 7); // YYYY-MM
  let monthRevenue = 0;
  let totalRevenue = 0;

  const lastP = shPays.getLastRow();
  if (lastP >= 2) {
    const pData = shPays.getRange(2, 1, lastP - 1, 10).getValues();
    for (let i = pData.length - 1; i >= 0; i--) {
      const r = pData[i];
      if (!r[0] && !r[1]) continue;
      const dIso = r[0] instanceof Date ? r[0].toISOString() : String(r[0] || '');
      const amt = Number(r[4]) || 0;
      const st = String(r[9] || '').toUpperCase();
      if (st === 'COMPLETED' && amt > 0) {
        totalRevenue += amt;
        if (dIso.indexOf(curMonthPrefix) === 0) monthRevenue += amt;
      }
      if (pays.length < 150) {
        pays.push({
          dateIso: dIso,
          email: normalizeEmail(r[1]),
          zone: String(r[2] || ''),
          planCode: String(r[3] || ''),
          amount: amt,
          currency: String(r[5] || 'USD'),
          txId: String(r[6] || ''),
          paypalSubId: String(r[7] || ''),
          event: String(r[8] || ''),
          status: st
        });
      }
    }
  }

  const kpis = {
    total: subs.length,
    active: 0,
    trial: 0,
    graceOrPending: 0,
    cancelledOrExpired: 0,
    cortesia: 0,
    monthRevenue: Math.round(monthRevenue * 100) / 100,
    totalRevenue: Math.round(totalRevenue * 100) / 100
  };

  subs.forEach(function(s) {
    const es = s.effectiveStatus;
    if (es === 'ACTIVE') kpis.active++;
    else if (es === 'TRIAL') kpis.trial++;
    else if (es === 'GRACE' || es === 'PENDING' || es === 'PAST_DUE') kpis.graceOrPending++;
    else if (es === 'CORTESIA' || es === 'ADMIN') kpis.cortesia++;
    else if (es === 'CANCELLED' || es === 'EXPIRED' || es === 'SUSPENDED') kpis.cancelledOrExpired++;
  });

  // Ordenar por último acceso más reciente
  subs.sort(function(a, b) {
    return String(b.lastAccessAt || b.startedAt || '').localeCompare(String(a.lastAccessAt || a.startedAt || ''));
  });

  return { ok: true, kpis: kpis, subscriptions: subs, payments: pays };
}

function executeAdminAction(shSubs, shPays, shLogs, body, adminEmail) {
  const op = String(body.op || '').trim();
  const targetEmail = normalizeEmail(body.targetEmail);
  if (!targetEmail) return { ok: false, error: 'MISSING_TARGET_EMAIL' };

  let sub = findSubByEmail(shSubs, targetEmail);
  const now = new Date();
  const nowIso = now.toISOString();

  if (op === 'add_cortesia_email' || op === 'set_cortesia') {
    const days = Number(body.days) || 0; // 0 = permanente
    const validUntil = days > 0 ? addDaysIso(now, days) : '';
    if (!sub) {
      sub = {
        email: targetEmail,
        name: String(body.targetName || targetEmail.split('@')[0]),
        country: String(body.country || 'DO').toUpperCase(),
        zone: 'LATAM',
        planCode: 'CORTESIA',
        cycle: days > 0 ? (days + 'D') : 'ILIMITADO',
        status: 'CORTESIA',
        startedAt: nowIso,
        validUntil: validUntil,
        graceUntil: '',
        paypalSubId: '',
        lastPaymentAt: '',
        lastAccessAt: '',
        notes: String(body.notes || ('Cortesía por ' + adminEmail))
      };
    } else {
      sub.status = 'CORTESIA';
      sub.planCode = 'CORTESIA';
      sub.validUntil = validUntil;
      sub.graceUntil = '';
      if (body.notes) sub.notes = String(body.notes);
    }
    writeSubObj(shSubs, sub);
    appendWebhookLog(shLogs, 'ADMIN.CORTESIA', '', targetEmail, 'CORTESIA', 'By ' + adminEmail);
    return buildAdminDashboardPayload(shSubs, shPays);
  }

  if (!sub) return { ok: false, error: 'USER_NOT_FOUND' };

  if (op === 'extend_days') {
    const addD = Math.max(1, Number(body.days) || 7);
    const base = parseIsoSafe(sub.validUntil);
    const startFrom = (base && base.getTime() > now.getTime()) ? base : now;
    sub.validUntil = addDaysIso(startFrom, addD);
    sub.graceUntil = addHoursIso(new Date(sub.validUntil), GRACE_HOURS);
    if (sub.status !== 'CORTESIA') sub.status = 'ACTIVE';
    sub.notes = (sub.notes ? sub.notes + ' | ' : '') + '+' + addD + 'd (' + nowIso.slice(0, 10) + ')';
    writeSubObj(shSubs, sub);
    appendWebhookLog(shLogs, 'ADMIN.EXTEND', sub.paypalSubId, targetEmail, sub.status, '+' + addD + 'd');
    return buildAdminDashboardPayload(shSubs, shPays);
  }

  if (op === 'revoke') {
    sub.status = 'CANCELLED';
    sub.validUntil = nowIso;
    sub.graceUntil = '';
    sub.notes = (sub.notes ? sub.notes + ' | ' : '') + 'Revocado ' + nowIso.slice(0, 10);
    writeSubObj(shSubs, sub);
    appendWebhookLog(shLogs, 'ADMIN.REVOKE', sub.paypalSubId, targetEmail, 'CANCELLED', 'By ' + adminEmail);
    return buildAdminDashboardPayload(shSubs, shPays);
  }

  if (op === 'sync_paypal') {
    if (sub.paypalSubId) {
      syncSubWithPayPalLive(shSubs, sub);
      appendWebhookLog(shLogs, 'ADMIN.SYNC_PAYPAL', sub.paypalSubId, targetEmail, sub.status, 'Manual sync');
    }
    return buildAdminDashboardPayload(shSubs, shPays);
  }

  return { ok: false, error: 'UNKNOWN_ADMIN_OP' };
}
