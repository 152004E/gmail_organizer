# Arquitectura — Gmail Organizer

## Visión general
**Gmail Organizer** es un sistema **100% serverless** que corre directamente dentro de Google Apps Script (`script.google.com`) con acceso nativo a `GmailApp`, acompañado de un módulo espejo en Node.js (`src/classifier.js`) para pruebas unitarias deterministas con Vitest.

```mermaid
flowchart TD
    A["Gmail Inbox (in:inbox)"] --> B["Capa 1: Reglas Deterministas (classifyByRules_)"]
    B -->|Match exacto| D["Acción segura por categoría"]
    B -->|Ambiguo / null| C["Capa 2: IA Híbrida (opcional)"]
    C --> C1["Primario: Gemini (gemini-3.5-flash-lite)"]
    C1 -->|Error / Cuota| C2["Fallback: Groq (gpt-oss-120b -> llama-3.3-70b -> llama-3.1-8b)"]
    C1 -->|Categoría válida| D
    C2 -->|Categoría válida| D
    C2 -->|Sin clave o duda| E["PERSONAL (Dejar intacto en Recibidos)"]
    D --> F["Etiquetar + (⭐ si entrevista) + (Archivar si ruido) + markRead: false"]
```

---

## Componentes principales

### 1. Motor principal (`gas/Code.gs`)
- **Clasificación Capa 1 (`classifyByRules_`):** Evalúa reglas por prioridad estricta para garantizar que una invitación a entrevista o un banco real **nunca** caigan en `PROMOS_BASURA`:
  1. `ENTREVISTAS` (prioridad máxima, siempre ⭐ y visible en Recibidos)
  2. `PROMOS_BASURA` (dominios de marketing explícitos antes de reglas bancarias/empleo)
  3. `POSTULACIONES`
  4. `ALERTAS_EMPLEO`
  5. `SEGURIDAD_OTP`
  6. `BANCOS_PAGOS`
  7. `RECIBOS_FACTURAS`
  8. `COMPRAS_ENVIOS`
  9. `PROMOS_BASURA` (fallback por `List-Unsubscribe` o patrones de marketing)
- **Clasificación Capa 2 (`classifyWithAi_`):** Solo se invoca si Capa 1 devuelve `null` y existen `GEMINI_API_KEY` o `GROQ_API_KEY` en `PropertiesService.getScriptProperties()`.
- **Triggers automáticos:** `installHourlyTrigger()` programa `runInboxOrganizer()` cada 1 hora; `removeTriggers()` elimina todos los triggers del proyecto.

### 2. Limpiador seguro a Papelera (`gas/TrashCleaner.gs`)
- Archivo independiente con prefijo propio (`trashCleaner..._`) para evitar colisiones de scope global en Google Apps Script.
- Construye dinámicamente `before:YYYY/MM/01` para dejar intacto el mes en curso.
- Excluye correos etiquetados (`has:nouserlabels`), favoritos (`-is:starred`), enviados, borradores, papelera y spam.
- Aplica `PROTECTED_DOMAINS_NEVER_TRASH` antes de mover bloques de 100 hilos con `GmailApp.moveThreadsToTrash()`.
- Incluye guardia de tiempo de 4.5 minutos para evitar el timeout de 6 minutos de Google Apps Script.

### 3. Reporte de auditoría (`gas/AuditReport.gs`)
- Archivo independiente 100% de solo lectura (`runGmailStatusReport`, `auditInbox`, `auditUnlabeledNonStarred`) con prefijos propios (`auditReport..._`).
- Pagina búsquedas de 500 en 500 sin descargar cuerpos para reportar conteos exactos en segundos y muestrea los últimos 300 hilos de `in:inbox` para el Top 25 de dominios.

### 4. Suite local de pruebas (`src/classifier.js` + `tests/classifier.test.js`)
- Replica exactamente la Capa 1 en JavaScript ESM y la valida con Vitest (`pnpm test`) antes de copiar cambios a `script.google.com`.
