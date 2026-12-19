# Gmail Organizer (Google Apps Script + IA Híbrida)

Organizador automático, auditable y **100% seguro** para Gmail. Corre gratis y sin servidores directamente dentro de tu cuenta de Google (`script.google.com`) mediante **Google Apps Script**, combinando un motor de reglas deterministas con clasificación opcional por IA (**Gemini + Groq**).

---

## Características principales

- **Cero servidores y cero contraseñas:** Se ejecuta de forma nativa en tu propia cuenta de Google Apps Script.
- **Nunca borra permanentemente:** Toda limpieza histórica usa `moveThreadsToTrash()` (Papelera recuperable durante 30 días), respeta tus etiquetas (`has:nouserlabels`), protege tus favoritos (`-is:starred`) y deja intacto todo el mes actual (`before:YYYY/MM/01`).
- **Escudo de dominios críticos:** Protege automáticamente correos de bancos, facturas, educación, salud, gobierno y seguridad aunque no tengan etiqueta ni estrella.
- **No marca correos como leídos (`markRead: false`):** Clasifica y archiva el ruido manteniendo intacto el estado de lectura.
- **IA Híbrida Resiliente (opcional):** Usa `gemini-3.5-flash-lite` como motor principal y fallback automático en cascada con Groq (`openai/gpt-oss-120b` → `llama-3.3-70b-versatile` → `llama-3.1-8b-instant`) solo para correos ambiguos.
- **Auditoría completa de solo lectura:** Incluye [`gas/AuditReport.gs`](./gas/AuditReport.gs) para obtener una radiografía exacta de tu bandeja antes y después de limpiar.

---

## Estructura del proyecto

```text
gmail-organizer/
├── gas/
│   ├── Code.gs              # Organizador principal (8 etiquetas, Capa 1 + IA Capa 2, triggers)
│   ├── TrashCleaner.gs      # Limpieza segura a Papelera de correos viejos (before:YYYY/MM/01)
│   └── AuditReport.gs       # Auditorías y radiografía 100% solo lectura
├── src/
│   └── classifier.js        # Módulo ESM espejo del motor de reglas (Capa 1)
├── tests/
│   └── classifier.test.js   # Suite de pruebas unitarias con Vitest
├── docs/
│   ├── AI_RULES.md          # Reglas de desarrollo y seguridad
│   ├── ARCHITECTURE.md      # Arquitectura de 2 capas y flujo de datos
│   ├── DATA_STRUCTURE.md    # Esquema de categorías, escudos y ScriptProperties
│   └── ROADMAP.md           # Hitos completados y mejoras futuras
├── AGENTS.md
├── .env.example
├── .gitignore
└── LICENSE.md
```

---

## Etiquetas creadas automáticamente

| Etiqueta | Acción en Recibidos | Destacar (⭐) | Marcar leído |
| :--- | :--- | :---: | :---: |
| `01-Entrevistas-URGENTE` | Se queda en Recibidos | Sí | No |
| `02-Postulaciones` | Archiva | No | No |
| `03-Alertas-Empleo` | Archiva | No | No |
| `04-Bancos-Pagos` | Se queda visible | No | No |
| `05-Recibos-Facturas` | Se queda visible | No | No |
| `06-Compras-Envios` | Se queda visible | No | No |
| `07-Codigos-Seguridad` | Archiva | No | No |
| `08-Promos-Basura` | Archiva | No | No |

---

## Seguridad y manejo de API Keys

> **Nunca** pegues tus API keys dentro del código fuente ni las subas a GitHub.

1. Este repositorio no contiene claves ni credenciales reales.
2. En Google Apps Script, ve a **Configuración del proyecto (⚙️) → Propiedades de la secuencia de comandos → Agregar propiedad** y añade:
   - `GEMINI_API_KEY`: tu API key de Google AI Studio *(opcional)*
   - `GROQ_API_KEY`: tu API key de Groq *(opcional)*
3. Consulta [`.env.example`](./.env.example) como referencia. Si no configuras ninguna clave, el organizador funciona 100% con el motor de reglas deterministas.

---

## Instalación y uso paso a paso

1. Entra a **[script.google.com](https://script.google.com)** y crea un **Nuevo proyecto** (`Gmail Organizer`).
2. Reemplaza el contenido de `Código.gs` por [`gas/Code.gs`](./gas/Code.gs) y guarda (`Ctrl + S`).
3. *(Opcional)* Agrega los archivos complementarios en el mismo proyecto (`+` → Secuencia de comandos):
   - `TrashCleaner` → pega [`gas/TrashCleaner.gs`](./gas/TrashCleaner.gs) (limpieza segura a Papelera de correos viejos).
   - `AuditReport` → pega [`gas/AuditReport.gs`](./gas/AuditReport.gs) (auditorías y radiografía solo lectura).
4. **Paso 1 — Auditar sin tocar nada:** Ejecuta `runGmailStatusReport` o `auditUnlabeledNonStarred`.
5. **Paso 2 — Simular antes de mover nada:**
   - `runDryRun` (simula la clasificación de los 50 correos más recientes).
   - `dryRunTrashBeforeThisMonth` (simula qué correos viejos anteriores al 1.º del mes irían a Papelera y cuáles quedan protegidos).
6. **Paso 3 — Limpiar y automatizar:**
   - `trashUnlabeledBeforeThisMonth` (mueve a Papelera correos viejos sin etiqueta ni ⭐, manteniendo intacto este mes y los dominios protegidos).
   - `installHourlyTrigger` (ejecuta `runInboxOrganizer` automáticamente cada 1 hora para mantener tu correo organizado).

---

## Pruebas locales (Vitest + pnpm)

```bash
pnpm install
pnpm test
```

---

## Documentación técnica

- [Arquitectura (`docs/ARCHITECTURE.md`)](./docs/ARCHITECTURE.md)
- [Estructura de datos (`docs/DATA_STRUCTURE.md`)](./docs/DATA_STRUCTURE.md)
- [Reglas de desarrollo (`docs/AI_RULES.md`)](./docs/AI_RULES.md)
- [Roadmap (`docs/ROADMAP.md`)](./docs/ROADMAP.md)
