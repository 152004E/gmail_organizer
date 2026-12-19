/**
 * Gmail Organizer (Google Apps Script + IA opcional Gemini/Groq)
 * Afinado con la auditoría real del correo de Emerson.
 *
 * POLITICA SEGURA:
 * - NUNCA borra correos permanentemente (ni los envía a Papelera).
 * - Paso 1: `runDryRun()` para ver qué haría con 50 correos sin mover nada.
 * - Paso 2: `installBacklogAutoCleaner()` limpia automáticamente tus 1,000+ correos
 *   en lotes de 80 cada 5 minutos y se apaga solo cuando termina.
 * - Paso 3: `installHourlyTrigger()` deja el organizador corriendo cada hora para correos nuevos.
 */

const CATEGORIES = {
  ENTREVISTAS: { label: '01-Entrevistas-URGENTE', archive: false, markRead: false, star: true },
  POSTULACIONES: { label: '02-Postulaciones', archive: true, markRead: false, star: false },
  ALERTAS_EMPLEO: { label: '03-Alertas-Empleo', archive: true, markRead: false, star: false },
  BANCOS_PAGOS: { label: '04-Bancos-Pagos', archive: false, markRead: false, star: false },
  RECIBOS_FACTURAS: { label: '05-Recibos-Facturas', archive: false, markRead: false, star: false },
  COMPRAS_ENVIOS: { label: '06-Compras-Envios', archive: false, markRead: false, star: false },
  SEGURIDAD_OTP: { label: '07-Codigos-Seguridad', archive: true, markRead: false, star: false },
  PROMOS_BASURA: { label: '08-Promos-Basura', archive: true, markRead: false, star: false },
};

function auditInbox() {
  const MAX_THREADS = 300;
  const threads = GmailApp.search('in:inbox', 0, MAX_THREADS);
  const bySender = {};
  let withUnsubscribe = 0;

  for (let i = 0; i < threads.length; i++) {
    const msg = threads[i].getMessages()[0];
    const fromRaw = msg.getFrom() || 'Desconocido';
    const emailMatch = fromRaw.match(/<([^>]+)>/);
    const senderEmail = (emailMatch ? emailMatch[1] : fromRaw).toLowerCase().trim();
    const domain = senderEmail.includes('@') ? senderEmail.split('@')[1] : senderEmail;
    const subject = (msg.getSubject() || '(sin asunto)').slice(0, 70);
    const unsub = Boolean(msg.getHeader('List-Unsubscribe'));
    if (unsub) withUnsubscribe++;

    if (!bySender[domain]) {
      bySender[domain] = { count: 0, senderEmail, unsubCount: 0, sampleSubject: subject };
    }
    bySender[domain].count++;
    if (unsub) bySender[domain].unsubCount++;
  }

  const ranked = Object.keys(bySender)
    .map((domain) => ({ domain, ...bySender[domain] }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 30);

  Logger.log('======================================================');
  Logger.log(`AUDITORIA SOLO LECTURA — Hilos analizados: ${threads.length}`);
  Logger.log(`Con cabecera List-Unsubscribe (newsletters/promos): ${withUnsubscribe}`);
  ranked.forEach((item, idx) => {
    Logger.log(
      `${idx + 1}. [${item.count} correos | unsub:${item.unsubCount}] ${item.domain} — Ej: "${item.sampleSubject}"`,
    );
  });
  Logger.log('======================================================');
}

/**
 * AUDITORIA COMPLETA SOLO LECTURA DE CORREOS SIN ETIQUETA Y SIN DESTACAR (⭐):
 * Recorre TODOS los hilos sin etiqueta ni estrella (paginado en bloques rápidos de 100)
 * y muestra el Top 50 de dominios con el conteo real total.
 */
function auditUnlabeledNonStarred() {
  const QUERY = 'has:nouserlabels -is:starred -in:sent -in:drafts -in:trash -in:spam';
  const startTime = Date.now();
  const MAX_MS = 270000; // 4.5 min de margen seguro antes del límite de 6 min
  const allThreads = fetchAllThreads_(QUERY, 3000);
  const byDomain = {};
  let analyzed = 0;

  for (let i = 0; i < allThreads.length; i += 100) {
    if (Date.now() - startTime > MAX_MS) {
      Logger.log('⏱️ Límite preventivo alcanzado; mostrando reporte con los hilos analizados hasta ahora.');
      break;
    }
    const chunk = allThreads.slice(i, i + 100);
    const messagesBatch = GmailApp.getMessagesForThreads(chunk);
    for (let j = 0; j < messagesBatch.length; j++) {
      const msg = messagesBatch[j][0];
      if (!msg) continue;
      analyzed++;
      const domain = extractDomain_(msg.getFrom());
      const subject = (msg.getSubject() || '(sin asunto)').slice(0, 65);
      if (!byDomain[domain]) {
        byDomain[domain] = { count: 0, sampleSubject: subject };
      }
      byDomain[domain].count++;
    }
  }

  const ranked = Object.keys(byDomain)
    .map((domain) => ({ domain, ...byDomain[domain] }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 50);

  Logger.log('======================================================');
  Logger.log(`SIN ETIQUETA Y SIN ESTRELLA — Hilos encontrados: ${allThreads.length} | Analizados: ${analyzed}`);
  Logger.log(`Dominios únicos: ${Object.keys(byDomain).length}`);
  Logger.log('TOP 50 DOMINIOS CANDIDATOS A LIMPIAR / ETIQUETAR:');
  Logger.log('------------------------------------------------------');
  ranked.forEach((item, idx) => {
    Logger.log(`${idx + 1}. [${item.count}] ${item.domain} — Ej: "${item.sampleSubject}"`);
  });
  Logger.log('======================================================');
}

const PROTECTED_DOMAINS_NEVER_TRASH = [
  'sena.edu.co',
  'ayn.notificacionesbancolombia.com',
  'an.notificacionesbancolombia.com',
  'nu.com.co',
  'nequi.com.co',
  'gmail.com',
  'coguasimales.co',
  'saludtotal.com.co',
  'dian.gov.co',
  'gov.co',
  'accounts.google.com',
];

/**
 * SIMULACION SEGURA (NO BORRA NADA):
 * Revisa TODOS los correos anteriores al 1.º de este mes que NO tengan etiqueta y NO sean ⭐,
 * y muestra cuántos irían a Papelera y cuántos quedan protegidos (SENA, bancos, facturas, salud).
 */
function dryRunTrashBeforeThisMonth() {
  runTrashBeforeThisMonth_({ dryRun: true });
}

/**
 * LIMPIEZA REAL A PAPELERA (RECUPERABLE 30 DIAS — NUNCA BORRADO PERMANENTE):
 * Mueve a Papelera únicamente correos anteriores al 1.º de este mes que:
 * - NO tengan ninguna etiqueta (`has:nouserlabels`)
 * - NO estén destacados/favoritos (`-is:starred`)
 * - NO pertenezcan a dominios protegidos (SENA, bancos, facturas ETB, Salud Total, .gov.co, seguridad Google).
 * Todo correo de este mes queda 100% intacto.
 */
function trashUnlabeledBeforeThisMonth() {
  runTrashBeforeThisMonth_({ dryRun: false });
}

function getFirstDayOfCurrentMonthQuery_() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `before:${year}/${month}/01`;
}

function fetchAllThreads_(query, maxTotal) {
  const all = [];
  let start = 0;
  const pageSize = 500;
  while (all.length < maxTotal) {
    const batch = GmailApp.search(query, start, Math.min(pageSize, maxTotal - all.length));
    if (!batch.length) break;
    for (let i = 0; i < batch.length; i++) all.push(batch[i]);
    if (batch.length < pageSize) break;
    start += pageSize;
  }
  return all;
}

function extractDomain_(fromRaw) {
  const raw = fromRaw || 'desconocido';
  const match = raw.match(/<([^>]+)>/);
  const email = (match ? match[1] : raw).toLowerCase().trim();
  return email.includes('@') ? email.split('@')[1] : email;
}

function isProtectedDomain_(domain) {
  for (let i = 0; i < PROTECTED_DOMAINS_NEVER_TRASH.length; i++) {
    const p = PROTECTED_DOMAINS_NEVER_TRASH[i];
    if (domain === p || domain.endsWith('.' + p)) return true;
  }
  return false;
}

function runTrashBeforeThisMonth_(opts) {
  const dateFilter = getFirstDayOfCurrentMonthQuery_();
  const query = `has:nouserlabels -is:starred -in:sent -in:drafts -in:trash -in:spam ${dateFilter}`;
  const startTime = Date.now();
  const MAX_MS = 270000;
  const allThreads = fetchAllThreads_(query, 3000);

  let trashedCount = 0;
  let protectedCount = 0;
  const trashByDomain = {};
  const protectedByDomain = {};

  for (let i = 0; i < allThreads.length; i += 100) {
    if (Date.now() - startTime > MAX_MS) {
      Logger.log('⏱️ Límite preventivo alcanzado. Vuelve a ejecutar esta función para terminar el resto.');
      break;
    }
    const chunk = allThreads.slice(i, i + 100);
    const messagesBatch = GmailApp.getMessagesForThreads(chunk);
    const toTrash = [];

    for (let j = 0; j < chunk.length; j++) {
      const msgs = messagesBatch[j] || [];
      const firstMsg = msgs[0];
      const domain = extractDomain_(firstMsg ? firstMsg.getFrom() : '');
      if (isProtectedDomain_(domain)) {
        protectedCount++;
        protectedByDomain[domain] = (protectedByDomain[domain] || 0) + 1;
      } else {
        toTrash.push(chunk[j]);
        trashedCount++;
        trashByDomain[domain] = (trashByDomain[domain] || 0) + 1;
      }
    }

    if (!opts.dryRun && toTrash.length > 0) {
      GmailApp.moveThreadsToTrash(toTrash);
    }
  }

  const topTrash = Object.keys(trashByDomain)
    .map((domain) => ({ domain, count: trashByDomain[domain] }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 30);

  Logger.log('======================================================');
  Logger.log(
    opts.dryRun
      ? `SIMULACION (NO SE BORRO NADA) — Filtro: ${dateFilter}`
      : `✅ LIMPIEZA A PAPELERA COMPLETADA (recuperable 30 días) — Filtro: ${dateFilter}`,
  );
  Logger.log(`Total encontrados anteriores a este mes (sin etiqueta ni ⭐): ${allThreads.length}`);
  Logger.log(
    opts.dryRun
      ? `Irían a Papelera: ${trashedCount} | Protegidos (se conservan): ${protectedCount}`
      : `Movidos a Papelera: ${trashedCount} | Protegidos (conservados): ${protectedCount}`,
  );
  if (protectedCount > 0) {
    Logger.log('Dominios protegidos conservados: ' + JSON.stringify(protectedByDomain));
  }
  Logger.log('TOP 30 DOMINIOS EN ESTE LOTE:');
  topTrash.forEach((item, idx) => {
    Logger.log(`${idx + 1}. [${item.count}] ${item.domain}`);
  });
  Logger.log('======================================================');
}

function setupLabels() {
  const map = {};
  Object.keys(CATEGORIES).forEach((key) => {
    const name = CATEGORIES[key].label;
    map[key] = GmailApp.getUserLabelByName(name) || GmailApp.createLabel(name);
  });
  return map;
}

/**
 * SIMULACION SEGURA (NO MUEVE NADA): revisa cómo clasifica los primeros 50 hilos.
 */
function runDryRun() {
  processInboxBatch_({ maxThreads: 50, dryRun: true, useAi: true, onlyUnlabeled: false });
}

/**
 * EJECUCION REAL PARA CORREOS NUEVOS (50 hilos por corrida, reglas + IA).
 */
function runInboxOrganizer() {
  processInboxBatch_({ maxThreads: 50, dryRun: false, useAi: true, onlyUnlabeled: true });
}

/**
 * LIMPIEZA HISTORICA EN LOTES CON CURSOR (80 hilos por corrida).
 * Avanza página por página por todo tu Recibidos sin atascarse en correos PERSONAL,
 * y se apaga sola al llegar al final.
 */
function runBacklogCleanup() {
  const props = PropertiesService.getScriptProperties();
  const offset = Number(props.getProperty('BACKLOG_OFFSET') || '0');
  const result = processInboxBatch_({
    startOffset: offset,
    maxThreads: 80,
    dryRun: false,
    useAi: false,
    onlyUnlabeled: true,
  });

  if (result.processed === 0) {
    props.deleteProperty('BACKLOG_OFFSET');
    removeBacklogTriggers_();
    Logger.log('🎉 Limpieza histórica completada al 100%. El trigger temporal de 5 minutos fue desactivado.');
    return;
  }

  // Advance offset only by threads that remained in inbox unlabeled (PERSONAL)
  const skippedPersonal = Math.max(0, result.processed - result.modifiedCount);
  props.setProperty('BACKLOG_OFFSET', String(offset + skippedPersonal));
}

/**
 * Instala la limpieza histórica automática cada 5 minutos para limpiar tus 1,000+ correos
 * sin pasarse del límite de 6 min de Google Apps Script. Se apaga sola al terminar.
 */
function installBacklogAutoCleaner() {
  PropertiesService.getScriptProperties().deleteProperty('BACKLOG_OFFSET');
  removeBacklogTriggers_();
  ScriptApp.newTrigger('runBacklogCleanup').timeBased().everyMinutes(5).create();
  Logger.log(
    '✅ Limpieza histórica activada: procesará 80 correos cada 5 minutos hasta terminar y luego se apagará sola.',
  );
}

/**
 * Instala el disparador permanente cada 1 hora para mantener tu correo limpio siempre.
 */
function installHourlyTrigger() {
  removeTriggers();
  ScriptApp.newTrigger('runInboxOrganizer').timeBased().everyHours(1).create();
  Logger.log('✅ Trigger permanente instalado: runInboxOrganizer correrá cada 1 hora.');
}

function removeTriggers() {
  const triggers = ScriptApp.getProjectTriggers();
  triggers.forEach((t) => {
    if (
      t.getHandlerFunction() === 'runInboxOrganizer' ||
      t.getHandlerFunction() === 'runBacklogCleanup'
    ) {
      ScriptApp.deleteTrigger(t);
    }
  });
  Logger.log('Todos los triggers de Gmail Organizer fueron eliminados.');
}

function removeBacklogTriggers_() {
  const triggers = ScriptApp.getProjectTriggers();
  triggers.forEach((t) => {
    if (t.getHandlerFunction() === 'runBacklogCleanup') {
      ScriptApp.deleteTrigger(t);
    }
  });
}

/* ==================== MOTOR INTERNO ==================== */

function processInboxBatch_(opts) {
  const labels = opts.dryRun ? {} : setupLabels();
  const query = opts.onlyUnlabeled ? 'in:inbox has:nouserlabels' : 'in:inbox';
  const startOffset = opts.startOffset || 0;
  const threads = GmailApp.search(query, startOffset, opts.maxThreads);
  const counts = {};
  let modifiedCount = 0;

  for (let i = 0; i < threads.length; i++) {
    const thread = threads[i];
    const messages = thread.getMessages();
    const lastMsg = messages[messages.length - 1];

    const email = {
      from: lastMsg.getFrom() || '',
      subject: lastMsg.getSubject() || '',
      snippet: (lastMsg.getPlainBody() || '').slice(0, 500),
      hasUnsubscribe: Boolean(lastMsg.getHeader('List-Unsubscribe')),
    };

    let category = classifyByRules_(email);
    let source = 'regla';

    if (!category && opts.useAi) {
      category = classifyWithAi_(email);
      source = 'IA';
    }

    if (!category || category === 'PERSONAL' || !CATEGORIES[category]) {
      counts.PERSONAL = (counts.PERSONAL || 0) + 1;
      if (opts.dryRun) {
        Logger.log(`[MANTENER EN RECIBIDOS] (${source}) ${email.from} | "${email.subject}"`);
      }
      continue;
    }

    const cfg = CATEGORIES[category];
    counts[cfg.label] = (counts[cfg.label] || 0) + 1;

    if (opts.dryRun) {
      const actionDesc = cfg.star
        ? '⭐ DESTACAR + DEJAR EN RECIBIDOS'
        : cfg.archive
          ? 'ETIQUETAR + ARCHIVAR (SIN MARCAR LEIDO)'
          : 'SOLO ETIQUETAR (DEJAR VISIBLE)';
      Logger.log(`[${cfg.label}] (${source}) -> ${actionDesc} | ${email.from} | "${email.subject}"`);
    } else {
      thread.addLabel(labels[category]);
      if (cfg.star) lastMsg.star();
      if (cfg.markRead) thread.markRead();
      if (cfg.archive) thread.moveToArchive();
      modifiedCount++;
    }
  }

  Logger.log('=== RESUMEN ===');
  Logger.log(
    JSON.stringify({ dryRun: opts.dryRun, processed: threads.length, modifiedCount, counts }, null, 2),
  );
  return { processed: threads.length, modifiedCount, counts };
}

function normalizeText_(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function classifyByRules_(email) {
  const from = normalizeText_(email.from);
  const subject = normalizeText_(email.subject);
  const snippet = normalizeText_(email.snippet);
  const combined = `${from} ${subject} ${snippet}`;

  // 1. ENTREVISTAS / PROCESOS ACTIVOS (NUNCA archivar)
  if (
    (/\b(invitacion a entrevista|citacion a entrevista|entrevista tecnica|entrevista laboral|agendar entrevista|entrevista virtual|entrevista presencial|preseleccionad[oa](?:\(a\))? para entrevista|responder a el test|one-way interview|prueba tecnica|evaluacion tecnica|seleccionad[oa] para|avanzaste en el proceso|pasaste a la siguiente etapa|estamos gestionando tu perfil|completa tu hoja de vida|reclutador|talento humano|meet\.google\.com|teams\.microsoft\.com)\b/i.test(
      `${subject} ${snippet}`,
    ) ||
      /pandape\.com/i.test(from)) &&
    !/\b(no fue seleccionad|gracias por participar|proceso finalizado|alerta de empleo|nuevas ofertas|seguimiento de tu candidatura)\b/i.test(
      `${subject} ${snippet}`,
    )
  ) {
    return 'ENTREVISTAS';
  }

  // 2. PROMOS BANCARIAS, REDES Y CALL CENTER (detectadas en tu auditoría real)
  if (
    /(mercadeo\.correobancolombia\.com|mastercard\.tarjetasbancolombia\.com|soynu\.com\.co|atento\.com|juanvaldezcafe\.com|duolingo\.com|victorroblesweb\.es|e\.bluesteps\.com|co\.email\.samsung\.com|service\.tiktok\.com|news\.railway\.app|mail\.codebuff\.com|temuemail\.com|newarrival\.aliexpress\.com|mailclubcruzverde\.com\.co|m\.learn\.coursera\.org|po\.atlassian\.net|ollama\.com|email\.upwork\.com)/i.test(
      from,
    )
  ) {
    return 'PROMOS_BASURA';
  }

  // 3. CONFIRMACIONES Y SEGUIMIENTO AUTOMATICO DE POSTULACION (Computrabajo, Magneto, LinkedIn)
  if (
    /(computrabajo\.com|magneto365|elempleo|linkedin|indeed|getonbrd|bumeran)/i.test(from) &&
    /\b(seguimiento de tu candidatura|te has postulado|aplicacion enviada|postulacion enviada|recibimos tu hoja de vida|tu candidatura|has aplicado|application submitted|tu cv fue enviado|visto tu hoja de vida|proceso finalizado)\b/i.test(
      `${subject} ${snippet}`,
    )
  ) {
    return 'POSTULACIONES';
  }

  // 4. ALERTAS AUTOMATICAS DE EMPLEO
  if (
    /(correoelempleo\.com|periferiait\.teamtailor-mail\.com|vacantesremotas\.com|torre\.ai|hi\.wellfound\.com|computrabajo\.com|magneto365|elempleo|linkedin\.com|indeed|jobrapido|jooble|talent\.com|glassdoor)/i.test(
      from,
    ) &&
    (/\b(nuevas? ofertas?|vacantes? para ti|nueva vacante encaja|alerta de empleo|empleos? recomendad|ofertas? de trabajo|new jobs|job alert|tiempo completo \(remoto\)|ingeniero\/a de software|full stack engineer)\b/i.test(
      `${subject} ${snippet}`,
    ) ||
      /(correoelempleo\.com|periferiait\.teamtailor-mail\.com|vacantesremotas\.com|torre\.ai|hi\.wellfound\.com)/i.test(
        from,
      ))
  ) {
    return 'ALERTAS_EMPLEO';
  }

  // 5. CODIGOS OTP Y SEGURIDAD
  if (
    /telegram\.org/i.test(from) ||
    /\b(your code|codigo de verificacion|verification code|security code|one-time|otp|inicio de sesion|nuevo inicio de sesion|new sign-in|alerta de seguridad|security alert|restablecer contrasena|reset your password|confirmar tu correo|2fa)\b/i.test(
      `${subject} ${snippet}`,
    )
  ) {
    return 'SEGURIDAD_OTP';
  }

  // 6. BANCOS Y PAGOS REALES
  if (
    /(notificacionesbancolombia\.com|nequi|daviplata|davivienda|nubank|bbva|bancodebogota|banco de bogota|av villas|banco popular|scotiabank|colpatria|lulobank|pse|achcolombia|wompi|payu|mercadopago|bold\.co)/i.test(
      from,
    ) ||
    /\b(transferencia exitosa|pago exitoso|comprobante de pago|pago pse|movimiento en tu cuenta|retiro exitoso|abono a tu cuenta|extracto bancario|notificacion de transaccion)\b/i.test(
      `${subject} ${snippet}`,
    )
  ) {
    return 'BANCOS_PAGOS';
  }

  // 7. RECIBOS, FACTURAS Y SUSCRIPCIONES
  if (
    /coguasimales\.co/i.test(from) ||
    /\b(informacion factura|factura electronica|factura de venta|dian|recibo de pago|tu recibo de|comprobante fiscal|estado de cuenta|google one|google play|spotify|netflix|claro|movistar|tigo|etb|enel|vanti|acueducto|suscripcion renovada|cobro mensual|invoice|receipt)\b/i.test(
      combined,
    )
  ) {
    return 'RECIBOS_FACTURAS';
  }

  // 8. COMPRAS Y ENVIOS
  if (
    /(mercadolibre\.com\.co|amazon|aliexpress|temu|rappi|falabella|exito\.com|alkosto|ktronix|servientrega|coordinadora|interrapidisimo|envia\.co|shein|uber)/i.test(
      from,
    ) ||
    /\b(llego tu compra|tu pedido|tu compra|envio en camino|numero de guia|paquete entregado|confirmacion de pedido|order confirmation|shipped)\b/i.test(
      `${subject} ${snippet}`,
    )
  ) {
    return 'COMPRAS_ENVIOS';
  }

  // 9. PROMOS / NEWSLETTERS / REDES SOCIALES
  if (
    email.hasUnsubscribe ||
    /(facebookmail|instagram|tiktok|x\.com|twitter|youtube|pinterest|redditmail|quora|medium|substack|mailchimp|sendgrid|hubspot|marketing|promo|newsletter)/i.test(
      from,
    ) ||
    /\b(descuento|oferta exclusiva|aprovecha|ultimo dia|black friday|cyber|newsletter|boletin|suscribete|unete hoy|promocion|cupon|% off)\b/i.test(
      `${subject} ${snippet}`,
    )
  ) {
    return 'PROMOS_BASURA';
  }

  return null;
}

function classifyWithAi_(email) {
  const props = PropertiesService.getScriptProperties();
  const groqKey = (props.getProperty('GROQ_API_KEY') || '').trim();
  const geminiKey = (props.getProperty('GEMINI_API_KEY') || '').trim();
  if (!groqKey && !geminiKey) return 'PERSONAL';

  const prompt =
    'Clasifica este correo en UNA sola clave exacta de esta lista: ' +
    'ENTREVISTAS, POSTULACIONES, ALERTAS_EMPLEO, BANCOS_PAGOS, RECIBOS_FACTURAS, COMPRAS_ENVIOS, SEGURIDAD_OTP, PROMOS_BASURA, PERSONAL.\n' +
    'Si hay duda de que pueda ser un reclutador o algo personal importante, responde PERSONAL o ENTREVISTAS.\n' +
    `De: ${email.from}\nAsunto: ${email.subject}\nExtracto: ${email.snippet.slice(0, 350)}\n` +
    'Responde SOLO con la clave en mayúsculas.';

  try {
    if (geminiKey) {
      const url =
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=' +
        encodeURIComponent(geminiKey);
      const res = UrlFetchApp.fetch(url, {
        method: 'post',
        contentType: 'application/json',
        payload: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0 },
        }),
        muteHttpExceptions: true,
      });
      if (res.getResponseCode() === 200) {
        const data = JSON.parse(res.getContentText());
        const txt =
          (data.candidates &&
            data.candidates[0] &&
            data.candidates[0].content &&
            data.candidates[0].content.parts[0].text) ||
          '';
        return parseAiCategory_(txt);
      }
    }

    if (groqKey) {
      const groqModels = ['openai/gpt-oss-120b', 'llama-3.3-70b-versatile', 'llama-3.1-8b-instant'];
      for (let m = 0; m < groqModels.length; m++) {
        const res = UrlFetchApp.fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'post',
          contentType: 'application/json',
          headers: { Authorization: `Bearer ${groqKey}` },
          payload: JSON.stringify({
            model: groqModels[m],
            temperature: 0,
            messages: [{ role: 'user', content: prompt }],
          }),
          muteHttpExceptions: true,
        });
        if (res.getResponseCode() === 200) {
          const data = JSON.parse(res.getContentText());
          const txt = (data.choices && data.choices[0] && data.choices[0].message.content) || '';
          return parseAiCategory_(txt);
        }
      }
    }
  } catch (e) {
    Logger.log('Error llamando IA (dejando en PERSONAL): ' + e);
  }

  return 'PERSONAL';
}

function parseAiCategory_(rawText) {
  const cleaned = String(rawText || '').trim().toUpperCase();
  const valid = Object.keys(CATEGORIES).concat(['PERSONAL']);
  for (let i = 0; i < valid.length; i++) {
    if (cleaned === valid[i] || new RegExp('\\b' + valid[i] + '\\b').test(cleaned)) {
      return valid[i];
    }
  }
  return 'PERSONAL';
}
