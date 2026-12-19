export const CATEGORIES = {
  ENTREVISTAS: {
    label: '01-Entrevistas-URGENTE',
    archive: false,
    markRead: false,
    star: true,
  },
  POSTULACIONES: {
    label: '02-Postulaciones',
    archive: true,
    markRead: false,
    star: false,
  },
  ALERTAS_EMPLEO: {
    label: '03-Alertas-Empleo',
    archive: true,
    markRead: false,
    star: false,
  },
  BANCOS_PAGOS: {
    label: '04-Bancos-Pagos',
    archive: false,
    markRead: false,
    star: false,
  },
  RECIBOS_FACTURAS: {
    label: '05-Recibos-Facturas',
    archive: false,
    markRead: false,
    star: false,
  },
  COMPRAS_ENVIOS: {
    label: '06-Compras-Envios',
    archive: false,
    markRead: false,
    star: false,
  },
  SEGURIDAD_OTP: {
    label: '07-Codigos-Seguridad',
    archive: true,
    markRead: false,
    star: false,
  },
  PROMOS_BASURA: {
    label: '08-Promos-Basura',
    archive: true,
    markRead: false,
    star: false,
  },
};

export function normalizeText(value = '') {
  return String(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Deterministic Layer-1 email classifier tuned with Emerson's real auditInbox() data.
 * Priority order ensures real interview/process invitations are NEVER archived.
 */
export function classifyByRules(email) {
  const from = normalizeText(email.from);
  const subject = normalizeText(email.subject);
  const snippet = normalizeText(email.snippet);
  const combined = `${from} ${subject} ${snippet}`;

  // 1. ENTREVISTAS / PROCESOS ACTIVOS CON EMPRESAS (highest priority — NEVER archive!)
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

  // 2. PROMOS BANCARIAS Y CALL CENTER (must run BEFORE real bank/job rules)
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

  // 5. CODIGOS OTP Y SEGURIDAD (Telegram, Google, Mercado Libre, etc.)
  if (
    /telegram\.org/i.test(from) ||
    /\b(your code|codigo de verificacion|verification code|security code|one-time|otp|inicio de sesion|nuevo inicio de sesion|new sign-in|alerta de seguridad|security alert|restablecer contrasena|reset your password|confirmar tu correo|2fa)\b/i.test(
      `${subject} ${snippet}`,
    )
  ) {
    return 'SEGURIDAD_OTP';
  }

  // 6. BANCOS Y PAGOS REALES (Colombia)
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

  // 7. RECIBOS, FACTURAS Y SUSCRIPCIONES (incl. ETB / coguasimales.co)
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

export function parseAiCategory(rawText = '') {
  const cleaned = String(rawText).trim().toUpperCase();
  const validKeys = [...Object.keys(CATEGORIES), 'PERSONAL'];
  for (const key of validKeys) {
    if (cleaned === key || cleaned.includes(`"${key}"`) || new RegExp(`\\b${key}\\b`).test(cleaned)) {
      return key;
    }
  }
  return 'PERSONAL';
}
