# Roadmap — Gmail Organizer

## v1.0 (Completado)
- [x] Motor de clasificación determinista en Capa 1 (`src/classifier.js` y `gas/Code.gs`) con 8 etiquetas.
- [x] IA híbrida opcional en Capa 2 (`gemini-3.5-flash-lite` + fallback Groq 3 modelos).
- [x] Política estricta `markRead: false` para no alterar correos sin leer.
- [x] Auditoría completa de solo lectura (`auditInbox`, `auditUnlabeledNonStarred`, `gas/AuditReport.gs`).
- [x] Limpieza histórica segura a Papelera (`dryRunTrashBeforeThisMonth` + `trashUnlabeledBeforeThisMonth`) respetando el mes actual, etiquetas, favoritos (⭐) y dominios protegidos.
- [x] Trigger automático horario (`installHourlyTrigger`).
- [x] Suite de pruebas unitarias con Vitest (`pnpm test`, `10/10`).

## v1.1 (Mejoras futuras opcionales)
- [ ] Limpieza opcional de etiquetas de ruido antiguas (`08-Promos-Basura`, `03-Alertas-Empleo`, `07-Codigos-Seguridad` anteriores a 60 días y sin ⭐).
- [ ] Trigger temporal auto-desactivable para lotes grandes de `trashUnlabeledBeforeThisMonth`.
- [ ] Integración opcional con `@google/clasp` para desplegar `gas/*.gs` directo desde terminal sin copiar y pegar.
- [ ] Resumen semanal opcional por correo con métricas de correos organizados y entrevistas detectadas.
