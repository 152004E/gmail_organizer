# Package Manager Rules

This repository uses pnpm exclusively.

Always use:
- `pnpm install`
- `pnpm add`
- `pnpm remove`
- `pnpm test`
- `pnpm run`

Never use:
- `npm`
- `yarn`

Important:
- Do not create `package-lock.json`
- Do not suggest npm commands
- Respect the existing `pnpm-lock.yaml`

---

# Commits

- **Solo el usuario hace commits.** El agente NUNCA debe ejecutar `git commit`, `git add`, `git push` ni crear PRs sin que el usuario lo pida explícitamente.
- Cuando el trabajo esté listo, el agente debe decir "listo para commitear" y dejar que el usuario haga el commit.

---

# Reglas de Dominio y Arquitectura (Gmail Organizer)

- **Serverless nativo en Google Apps Script**: La automatización corre directamente dentro de la cuenta de Google (`script.google.com`) usando `GmailApp`, sin servidores externos ni almacenamiento de contraseñas.
- **Política de Seguridad (Cero Borrado Permanente)**: Nunca se eliminan correos de forma permanente; toda limpieza usa `moveThreadsToTrash()` (recuperable 30 días), respeta `has:nouserlabels -is:starred`, mantiene intacto el mes en curso (`before:YYYY/MM/01`) y aplica el escudo `PROTECTED_DOMAINS_NEVER_TRASH`.
- **Lectura Respetada (`markRead: false`)**: El organizador etiqueta y archiva ruido sin marcar correos como leídos automáticamente, para que el usuario siempre distinga lo nuevo.
- **Clasificación Híbrida en 2 Capas**: Capa 1 determinista rápida (`src/classifier.js` / `gas/Code.gs`, probada con Vitest) y Capa 2 opcional con IA (`gemini-3.5-flash-lite` principal + fallback Groq 3 modelos).
- **Cero Secretos en el Repositorio**: Las API keys (`GEMINI_API_KEY`, `GROQ_API_KEY`) nunca se escriben en el código fuente; se almacenan exclusivamente en *Script Properties* de Google Apps Script.
