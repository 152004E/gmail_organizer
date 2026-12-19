/**
 * Gmail Safe Trash Cleaner (Google Apps Script)
 * Archivo independiente para pegar en tu proyecto de script.google.com
 * (clic en "+" junto a Archivos -> Secuencia de comandos -> nombre: TrashCleaner).
 *
 * POLITICA SEGURA:
 * - NUNCA borra permanentemente: usa `GmailApp.moveThreadsToTrash()` (recuperable 30 días).
 * - Todo correo del mes actual queda 100% intacto (`before:YYYY/MM/01`).
 * - NUNCA toca correos etiquetados (`has:nouserlabels`) ni favoritos (`-is:starred`).
 * - Protege automáticamente los dominios listados en `PROTECTED_DOMAINS_NEVER_TRASH`.
 *
 * Uso recomendado:
 * 1. Ejecuta `dryRunTrashBeforeThisMonth()` (100% solo lectura) para verificar el conteo.
 * 2. Ejecuta `trashUnlabeledBeforeThisMonth()` las veces necesarias hasta que marque 0.
 */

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
 * y muestra cuántos irían a Papelera y cuántos quedan protegidos.
 */
function dryRunTrashBeforeThisMonth() {
  trashCleanerRun_({ dryRun: true });
}

/**
 * LIMPIEZA REAL A PAPELERA (RECUPERABLE 30 DIAS — NUNCA BORRADO PERMANENTE):
 * Mueve a Papelera únicamente correos anteriores al 1.º de este mes que:
 * - NO tengan ninguna etiqueta (`has:nouserlabels`)
 * - NO estén destacados/favoritos (`-is:starred`)
 * - NO pertenezcan a dominios protegidos (`PROTECTED_DOMAINS_NEVER_TRASH`).
 */
function trashUnlabeledBeforeThisMonth() {
  trashCleanerRun_({ dryRun: false });
}

function trashCleanerFirstOfMonthQuery_() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `before:${year}/${month}/01`;
}

function trashCleanerFetchThreads_(query, maxTotal) {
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

function trashCleanerExtractDomain_(fromRaw) {
  const raw = fromRaw || 'desconocido';
  const match = raw.match(/<([^>]+)>/);
  const email = (match ? match[1] : raw).toLowerCase().trim();
  return email.includes('@') ? email.split('@')[1] : email;
}

function trashCleanerIsProtected_(domain) {
  for (let i = 0; i < PROTECTED_DOMAINS_NEVER_TRASH.length; i++) {
    const p = PROTECTED_DOMAINS_NEVER_TRASH[i];
    if (domain === p || domain.endsWith('.' + p)) return true;
  }
  return false;
}

function trashCleanerRun_(opts) {
  const dateFilter = trashCleanerFirstOfMonthQuery_();
  const query = `has:nouserlabels -is:starred -in:sent -in:drafts -in:trash -in:spam ${dateFilter}`;
  const startTime = Date.now();
  const MAX_MS = 270000; // 4.5 min de margen seguro antes del límite de 6 min
  const allThreads = trashCleanerFetchThreads_(query, 3000);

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
      const domain = trashCleanerExtractDomain_(firstMsg ? firstMsg.getFrom() : '');
      if (trashCleanerIsProtected_(domain)) {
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
