# Entrega 8 — Suscripciones (MODO DEMO) y ayuda de IA

Estado: **implementada y probada en desarrollo**. **No hay cobros reales ni IA externa conectada.**

## Suscripciones y pagos — MODO DEMO

- Pie de página → «Suscripción y pagos» (solo administradores). Un aviso de MODO DEMO aparece en todas las pantallas de pago.
- **Planes de ejemplo**: Contratista Básico, Contratista Pro y Mandante Gestión.
- **Quién paga y quién recibe** se registran por separado: una mandante puede pagar el servicio de una contratista vinculada.
- **Pasarela simulada**: «Simular pago aprobado / rechazado».
  - El simulador envía al servidor una **notificación firmada**, igual que un proveedor real.
  - El servidor solo activa la suscripción al verificar la firma y el monto. El regreso del navegador no confirma nada.
- **Sin doble cobro**: una suscripción abierta por empresa, un cobro por período y repetir el clic no duplica.
- Notificaciones duplicadas ignoradas; firmas falsas y montos distintos rechazados y registrados.
- Cancelación (vigente hasta el fin del período), renovación 7 días antes y reembolso (solo plataforma).
- Historial de cobros y panel de conciliación en «Plataforma».
- **Separación obligatoria**: el pago no toca documentos, homologación ni habilitación. Una prueba lo verifica.
- Análisis de Flow, Mercado Pago y Transbank, y de facturación SII: `docs/PAGOS_ANALISIS.md`. Las tarifas deben verificarse en las fuentes oficiales.

## Ayuda de IA para documentos

- **Opcional y doble llave**:
  - la instalación debe tenerla configurada (`AI_PROVIDER`);
  - cada empresa contratista debe autorizarla en «Mi empresa». Viene desactivada.
- Quien carga un documento puede pedir «Sugerir datos con IA».
  - Ve fechas de emisión y vencimiento y el RUT detectados, con su **nivel de confianza**, **de dónde salió** cada dato y **qué no se detectó**.
- **La IA nunca aprueba ni rechaza**: no crea revisiones ni decisiones.
  - Una persona confirma o descarta.
  - Confirmar solo completa fechas que estaban vacías.
- **Registro completo**: proveedor, modelo, versión, versión de instrucciones, resultado, confianza, quién la pidió, quién la confirmó y qué cambió.
- **Proveedor actual: «demo»**. Son reglas simples sin servicios externos y solo lee texto de PDFs simples.
- **Pendiente con aprobación**: conectar un modelo real (por ejemplo Gemini). Requiere:
  - que el dueño autorice enviar documentos con datos personales a un tercero;
  - una clave de API;
  - verificar la documentación oficial. Desde este entorno no se pudo consultar, así que no se escribió código sin verificar.

## Pruebas (130 en total, 10 nuevas)

- Firma, idempotencia, monto, doble cobro, pago por una contratista vinculada.
- Rechazo, cancelación y reembolso.
- Registro inmutable de notificaciones.
- Ruta de notificaciones protegida.
- Separación entre pago y cumplimiento.
- IA: detección, doble autorización, sin efecto en revisiones y confirmación humana registrada.
- Prueba en navegador: pago simulado → suscripción activa, notificación sin firma rechazada, sugerencia de IA → confirmación → fecha guardada.

## Variables nuevas

- `PAYMENT_WEBHOOK_SECRET` (obligatoria en producción).
- `AI_PROVIDER`.
