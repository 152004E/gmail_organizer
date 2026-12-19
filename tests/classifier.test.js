import { describe, expect, it } from 'vitest';
import { CATEGORIES, classifyByRules, parseAiCategory } from '../src/classifier.js';

describe('Gmail Organizer classifier', () => {
  it('prioritizes recruiter interview invitations and never archives them', () => {
    const cat = classifyByRules({
      from: 'laura.gomez@empresa-tech.co',
      subject: 'Invitación a entrevista técnica - Desarrollador Junior',
      snippet: 'Hola Emerson, te enviamos link de meet.google.com para agendar entrevista mañana.',
      hasUnsubscribe: false,
    });
    expect(cat).toBe('ENTREVISTAS');
    expect(CATEGORIES[cat].archive).toBe(false);
    expect(CATEGORIES[cat].star).toBe(true);
  });

  it('classifies Computrabajo / Magneto application confirmations into POSTULACIONES', () => {
    const cat = classifyByRules({
      from: 'notificaciones@co.computrabajo.com',
      subject: 'Te has postulado a Tester QA Junior',
      snippet: 'Tu candidatura fue enviada correctamente a la empresa.',
      hasUnsubscribe: true,
    });
    expect(cat).toBe('POSTULACIONES');
    expect(CATEGORIES[cat].archive).toBe(true);
  });

  it('classifies daily job alerts into ALERTAS_EMPLEO', () => {
    const cat = classifyByRules({
      from: 'alertas@magneto365.com',
      subject: 'Nuevas ofertas de trabajo para ti en Bogotá',
      snippet: 'Revisa estas vacantes recomendadas.',
      hasUnsubscribe: true,
    });
    expect(cat).toBe('ALERTAS_EMPLEO');
  });

  it('classifies Colombian bank notifications into BANCOS_PAGOS (visible)', () => {
    const cat = classifyByRules({
      from: 'notificaciones@nequi.com.co',
      subject: 'Transferencia exitosa por $150.000',
      snippet: 'Comprobante de pago en tu cuenta Nequi.',
      hasUnsubscribe: false,
    });
    expect(cat).toBe('BANCOS_PAGOS');
    expect(CATEGORIES[cat].archive).toBe(false);
  });

  it('classifies invoices and subscriptions into RECIBOS_FACTURAS (visible)', () => {
    const cat = classifyByRules({
      from: 'googleplay-noreply@google.com',
      subject: 'Tu recibo de Google One (Gemini)',
      snippet: 'Suscripción renovada correctamente. Factura electrónica adjunta.',
      hasUnsubscribe: false,
    });
    expect(cat).toBe('RECIBOS_FACTURAS');
    expect(CATEGORIES[cat].archive).toBe(false);
  });

  it('classifies Mercado Libre / Amazon / shipping updates into COMPRAS_ENVIOS', () => {
    const cat = classifyByRules({
      from: 'no-responder@mercadolibre.com.co',
      subject: 'Tu pedido va en camino',
      snippet: 'Número de guía Servientrega 123456789.',
      hasUnsubscribe: true,
    });
    expect(cat).toBe('COMPRAS_ENVIOS');
    expect(CATEGORIES[cat].archive).toBe(false);
  });

  it('classifies OTP and security alerts into SEGURIDAD_OTP', () => {
    const cat = classifyByRules({
      from: 'no-reply@accounts.google.com',
      subject: 'Alerta de seguridad: nuevo inicio de sesión',
      snippet: 'Tu código de verificación es 482910.',
      hasUnsubscribe: false,
    });
    expect(cat).toBe('SEGURIDAD_OTP');
    expect(CATEGORIES[cat].archive).toBe(true);
  });

  it('classifies marketing newsletters with List-Unsubscribe into PROMOS_BASURA', () => {
    const cat = classifyByRules({
      from: 'ofertas@tiendaropa.com',
      subject: 'Último día: 50% OFF en toda la tienda',
      snippet: 'Aprovecha este descuento exclusivo.',
      hasUnsubscribe: true,
    });
    expect(cat).toBe('PROMOS_BASURA');
    expect(CATEGORIES[cat].archive).toBe(true);
  });

  it('returns null for ambiguous personal emails so AI or inbox keeps them safe', () => {
    const cat = classifyByRules({
      from: 'amigo@gmail.com',
      subject: '¿Nos vemos el sábado?',
      snippet: 'Avísame a qué hora puedes.',
      hasUnsubscribe: false,
    });
    expect(cat).toBeNull();
    expect(parseAiCategory('ENTREVISTAS')).toBe('ENTREVISTAS');
    expect(parseAiCategory('respuesta rara')).toBe('PERSONAL');
  });

  it('handles Emerson real audit domains accurately (Bancolombia real vs promo, ETB, Pandape, Computrabajo)', () => {
    expect(
      classifyByRules({
        from: 'noreply@pandape.com',
        subject: 'En INFOMEDIA SERVICE S.A. Estamos gestionando tu perfil',
        snippet: 'Revisa tu proceso activo.',
        hasUnsubscribe: true,
      }),
    ).toBe('ENTREVISTAS');

    expect(
      classifyByRules({
        from: 'alertas@ayn.notificacionesbancolombia.com',
        subject: 'Alertas y Notificaciones',
        snippet: 'Bancolombia le informa un movimiento.',
        hasUnsubscribe: true,
      }),
    ).toBe('BANCOS_PAGOS');

    expect(
      classifyByRules({
        from: 'promo@mercadeo.correobancolombia.com',
        subject: 'Prepárate para comprar tu viaje soñado',
        snippet: 'Oferta de tarjeta.',
        hasUnsubscribe: true,
      }),
    ).toBe('PROMOS_BASURA');

    expect(
      classifyByRules({
        from: 'facturacion@coguasimales.co',
        subject: 'Información Factura ETB',
        snippet: 'Adjunto factura del mes.',
        hasUnsubscribe: false,
      }),
    ).toBe('RECIBOS_FACTURAS');

    expect(
      classifyByRules({
        from: 'notificaciones@computrabajo.com',
        subject: 'Seguimiento de tu candidatura a la vacante Analista Junior de Mesa de Ayuda',
        snippet: 'La empresa ha visto tu CV.',
        hasUnsubscribe: true,
      }),
    ).toBe('POSTULACIONES');

    expect(
      classifyByRules({
        from: 'ofertas@market.temuemail.com',
        subject: 'Oops, we missed something important!',
        snippet: 'Descuentos de hoy.',
        hasUnsubscribe: true,
      }),
    ).toBe('PROMOS_BASURA');

    expect(
      classifyByRules({
        from: 'noreply@emailmagneto365.com',
        subject: 'Has sido preseleccionado(a) para entrevista.',
        snippet: 'Confirma tu asistencia.',
        hasUnsubscribe: false,
      }),
    ).toBe('ENTREVISTAS');
  });
});
