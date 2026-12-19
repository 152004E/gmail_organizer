/**
 * Gmail Status & Audit Report (100% SOLO LECTURA)
 * Archivo independiente para pegar como nuevo archivo en tu proyecto de script.google.com
 * (clic en "+" junto a Archivos -> Secuencia de comandos -> nombre: AuditReport).
 *
 * NO borra, NO archiva y NO marca ningún correo como leído.
 * Funciones disponibles:
 * - `runGmailStatusReport()`     -> Radiografía completa (conteos exactos + etiquetas + Top 25 en Recibidos).
 * - `auditInbox()`               -> Top 30 dominios en Recibidos (in:inbox) con conteo de List-Unsubscribe.
 * - `auditUnlabeledNonStarred()` -> Escaneo paginado de correos sin etiqueta ni ⭐ (Top 50 dominios).
 */

function runGmailStatusReport() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const firstOfMonth = `${year}/${month}/01`;

  // Conteos exactos rápidos (paginando de 500 en 500, sin descargar cuerpos)
  const inboxTotal = auditReportCount_('in:inbox', 15000);
  const inboxUnread = auditReportCount_('in:inbox is:unread', 15000);
  const thisMonthTotal = auditReportCount_(
    `-in:sent -in:drafts -in:trash -in:spam after:${year}/${month}/01`,
    15000,
  );
  const oldUnlabeledTotal = auditReportCount_(
    `has:nouserlabels -is:starred -in:sent -in:drafts -in:trash -in:spam before:${firstOfMonth}`,
    15000,
  );
  const starredTotal = auditReportCount_('is:starred -in:trash -in:spam', 15000);
  const trashTotal = auditReportCount_('in:trash', 15000);

  // Conteo por cada etiqueta de usuario en Gmail
  const userLabels = GmailApp.getUserLabels();
  const labelStats = [];
  for (let i = 0; i < userLabels.length; i++) {
    const lbl = userLabels[i];
    const name = lbl.getName();
    const escaped = name.replace(/"/g, '\\"');
    const count = auditReportCount_(`label:"${escaped}" -in:trash -in:spam`, 10000);
    labelStats.push({ name, count });
  }
  labelStats.sort((a, b) => a.name.localeCompare(b.name));

  // Top 25 dominios que siguen actualmente en Recibidos (in:inbox)
  const inboxSample = GmailApp.search('in:inbox', 0, 300);
  const byDomain = {};
  for (let i = 0; i < inboxSample.length; i += 100) {
    const chunk = inboxSample.slice(i, i + 100);
    const msgsBatch = GmailApp.getMessagesForThreads(chunk);
    for (let j = 0; j < msgsBatch.length; j++) {
      const msg = msgsBatch[j][0];
      if (!msg) continue;
      const domain = auditReportExtractDomain_(msg.getFrom());
      const subject = (msg.getSubject() || '(sin asunto)').slice(0, 60);
      if (!byDomain[domain]) {
        byDomain[domain] = { count: 0, sampleSubject: subject };
      }
      byDomain[domain].count++;
    }
  }
  const topInbox = Object.keys(byDomain)
    .map((domain) => ({ domain, ...byDomain[domain] }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 25);

  Logger.log('======================================================');
  Logger.log(`📊 RADIOGRAFIA ACTUAL DE TU GMAIL (corte mes: ${firstOfMonth})`);
  Logger.log('------------------------------------------------------');
  Logger.log(`📥 Recibidos (in:inbox):                       ${inboxTotal} (sin leer: ${inboxUnread})`);
  Logger.log(`📅 Correos de este mes (desde ${firstOfMonth}):  ${thisMonthTotal}`);
  Logger.log(`🧹 Viejos SIN etiqueta y SIN ⭐ (antes ${firstOfMonth}): ${oldUnlabeledTotal}`);
  Logger.log(`⭐ Favoritos (is:starred):                     ${starredTotal}`);
  Logger.log(`🗑️ En Papelera (recuperables 30 días):         ${trashTotal}`);
  Logger.log('------------------------------------------------------');
  Logger.log('🏷️ CORREOS POR ETIQUETA:');
  labelStats.forEach((l) => {
    Logger.log(`   - ${l.name}: ${l.count}`);
  });
  Logger.log('------------------------------------------------------');
  Logger.log(`🔎 TOP 25 DOMINIOS EN RECIBIDOS (muestra de ${inboxSample.length} hilos):`);
  topInbox.forEach((item, idx) => {
    Logger.log(`${idx + 1}. [${item.count}] ${item.domain} — Ej: "${item.sampleSubject}"`);
  });
  Logger.log('======================================================');
}

function auditInbox() {
  const MAX_THREADS = 300;
  const threads = GmailApp.search('in:inbox', 0, MAX_THREADS);
  const bySender = {};
  let withUnsubscribe = 0;

  for (let i = 0; i < threads.length; i++) {
    const msg = threads[i].getMessages()[0];
    const domain = auditReportExtractDomain_(msg.getFrom());
    const subject = (msg.getSubject() || '(sin asunto)').slice(0, 70);
    const unsub = Boolean(msg.getHeader('List-Unsubscribe'));
    if (unsub) withUnsubscribe++;

    if (!bySender[domain]) {
      bySender[domain] = { count: 0, unsubCount: 0, sampleSubject: subject };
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

function auditUnlabeledNonStarred() {
  const QUERY = 'has:nouserlabels -is:starred -in:sent -in:drafts -in:trash -in:spam';
  const startTime = Date.now();
  const MAX_MS = 270000;
  const allThreads = auditReportFetchThreads_(QUERY, 3000);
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
      const domain = auditReportExtractDomain_(msg.getFrom());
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

function auditReportCount_(query, maxCap) {
  let total = 0;
  let start = 0;
  const pageSize = 500;
  while (total < maxCap) {
    const batch = GmailApp.search(query, start, Math.min(pageSize, maxCap - total));
    total += batch.length;
    if (batch.length < pageSize) break;
    start += pageSize;
  }
  return total;
}

function auditReportFetchThreads_(query, maxTotal) {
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

function auditReportExtractDomain_(fromRaw) {
  const raw = fromRaw || 'desconocido';
  const match = raw.match(/<([^>]+)>/);
  const email = (match ? match[1] : raw).toLowerCase().trim();
  return email.includes('@') ? email.split('@')[1] : email;
}
