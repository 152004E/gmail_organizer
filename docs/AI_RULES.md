# Reglas & Guías (AI_RULES) para Gmail Organizer

## Comunicación
- **Modo cavernícola**: técnico, sin relleno, conciso, directo al grano.
- **Feedback constructivo**: no halagar ni dar la razón por defecto; señalar inconsistencias o riesgos de seguridad directamente.

## Convenciones de Código (Google Apps Script + ESM / Vitest)
- **Gestor de Paquetes**: Uso EXCLUSIVO de `pnpm`. Prohibido el uso de `npm` o `yarn`.
- **Paridad de Reglas**: Toda regla agregada o modificada en `gas/Code.gs` (`classifyByRules_`) debe reflejarse en `src/classifier.js` (`classifyByRules`) y cubrirse con pruebas en `tests/classifier.test.js`.
- **Simplicidad**: Evitar abstracciones innecesarias; Google Apps Script ejecuta archivos `.gs` en un mismo scope global, por lo que funciones auxiliares en archivos adicionales (`gas/AuditReport.gs`) deben usar prefijos únicos para evitar colisiones de nombres.
- **Límites de Google Apps Script**: Toda operación masiva debe usar paginación (`start`, `500`), lectura por lotes (`GmailApp.getMessagesForThreads` en bloques de 100) y guardia preventiva de tiempo (`<= 4.5 min`) antes del timeout de 6 minutos.

## Reglas de Seguridad y Dominio
- **Gestión de Versiones**: **El agente NUNCA hace commits.** Solo el usuario hace `git add`, `git commit` y `git push`. Al terminar una tarea, avisar con *"listo para commitear"*.
- **Cero Borrado Permanente**: Prohibido eliminar mensajes permanentemente. Toda limpieza masiva debe usar `moveThreadsToTrash()` (recuperable 30 días), requerir dry-run previo y respetar `has:nouserlabels -is:starred` + `before:YYYY/MM/01` + `PROTECTED_DOMAINS_NEVER_TRASH`.
- **No Marcar Como Leído**: Todas las categorías mantienen `markRead: false`.
- **Cero Secretos**: Nunca escribir API keys ni correos personales en archivos versionados. Las claves se leen únicamente desde `PropertiesService.getScriptProperties()`.
