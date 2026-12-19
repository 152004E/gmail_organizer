/**
 * Gmail Status & Audit Report (100% SOLO LECTURA)
 * Archivo independiente para pegar como nuevo archivo en tu proyecto de script.google.com
 * (clic en "+" junto a Archivos -> Secuencia de comandos -> nombre: AuditReport).
 *
 * NO borra, NO archiva y NO marca ningún correo como leído.
 * Ejecuta la función: `runGmailStatusReport`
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

function auditReportExtractDomain_(fromRaw) {
  const raw = fromRaw || 'desconocido';
  const match = raw.match(/<([^>]+)>/);
  const email = (match ? match[1] : raw).toLowerCase().trim();
  return email.includes('@') ? email.split('@')[1] : email;
}
