# Estructura de Datos — Gmail Organizer

## 1. Categorías (`CATEGORIES`)
Cada categoría define la etiqueta de Gmail y la política de acción aplicada sobre cada hilo:

```js
{
  label: string,     // Nombre exacto de la etiqueta en Gmail
  archive: boolean,  // true = moveToArchive() | false = se queda en Recibidos
  markRead: false,   // Siempre false para respetar correos sin leer
  star: boolean,     // true = destacar mensaje (solo 01-Entrevistas-URGENTE)
}
```

| Clave | Etiqueta | `archive` | `markRead` | `star` |
| :--- | :--- | :---: | :---: | :---: |
| `ENTREVISTAS` | `01-Entrevistas-URGENTE` | `false` | `false` | `true` |
| `POSTULACIONES` | `02-Postulaciones` | `true` | `false` | `false` |
| `ALERTAS_EMPLEO` | `03-Alertas-Empleo` | `true` | `false` | `false` |
| `BANCOS_PAGOS` | `04-Bancos-Pagos` | `false` | `false` | `false` |
| `RECIBOS_FACTURAS` | `05-Recibos-Facturas` | `false` | `false` | `false` |
| `COMPRAS_ENVIOS` | `06-Compras-Envios` | `false` | `false` | `false` |
| `SEGURIDAD_OTP` | `07-Codigos-Seguridad` | `true` | `false` | `false` |
| `PROMOS_BASURA` | `08-Promos-Basura` | `true` | `false` | `false` |

---

## 2. Objeto de entrada al clasificador (`email`)
```js
{
  from: string,           // Remitente crudo ("Nombre <correo@dominio.com>")
  subject: string,        // Asunto del último mensaje del hilo
  snippet: string,        // Primeros 500 caracteres de plainBody
  hasUnsubscribe: boolean // true si existe cabecera List-Unsubscribe
}
```
Todos los campos de texto pasan por `normalizeText_()` (minúsculas, normalización Unicode NFD sin tildes y espacios colapsados) antes de evaluar expresiones regulares.

---

## 3. Escudo de dominios protegidos (`PROTECTED_DOMAINS_NEVER_TRASH`)
Lista de dominios (y subdominios mediante `domain.endsWith('.' + p)`) que **jamás** se envían a Papelera durante la limpieza de correos antiguos:
- **Educación y gobierno:** `sena.edu.co`, `dian.gov.co`, `gov.co`
- **Bancos y finanzas:** `ayn.notificacionesbancolombia.com`, `an.notificacionesbancolombia.com`, `nu.com.co`, `nequi.com.co`
- **Facturas y salud:** `coguasimales.co`, `saludtotal.com.co`
- **Personales y seguridad:** `gmail.com`, `accounts.google.com`

---

## 4. Propiedades persistentes (`PropertiesService.getScriptProperties()`)
| Propiedad | Uso | Obligatoria |
| :--- | :--- | :---: |
| `GEMINI_API_KEY` | API key de Google AI Studio (`gemini-3.5-flash-lite`) | No |
| `GROQ_API_KEY` | API key de Groq para fallback en cascada | No |
| `BACKLOG_OFFSET` | Cursor numérico usado por `runBacklogCleanup()` para avanzar lotes sin repetir `PERSONAL` | Automática |
