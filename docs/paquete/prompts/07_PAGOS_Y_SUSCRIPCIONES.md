# PROMPT 07 — PAGOS Y SUSCRIPCIONES EN CHILE

Diseña el modelo comercial sin acoplar el estado de pago al estado legal o preventivo.

## Modelo comercial

- Contratistas pueden pagar por homologación, continuidad y servicios.
- Mandantes pueden pagar por administración y supervisión de contratistas.
- Una mandante puede asumir el pago de una contratista.
- Registrar claramente quién contrata, quién paga y quién recibe el servicio.
- Evitar doble cobro por la misma prestación.
- Permitir planes mensuales/anuales y cobros únicos cuando el modelo lo requiera.

## Requisitos técnicos

Evaluar proveedores disponibles en Chile (por ejemplo, Flow, Mercado Pago o Transbank) y verificar documentación, costos, condiciones y APIs vigentes antes de seleccionar.

- Checkout seguro.
- Confirmación de pagos en backend.
- Webhooks autenticados/validados.
- Idempotencia.
- Conciliación.
- Historial de transacciones.
- Reintentos controlados.
- Cancelaciones y reembolsos.
- Gestión de suscripciones.
- Manejo de pagos fallidos.
- Entorno sandbox y pruebas.

No activar servicios por el solo retorno del navegador. El backend debe verificar la transacción con el proveedor.

## Facturación

Evaluar integración con proveedor de facturación electrónica compatible con SII. No afirmar cumplimiento tributario sin validar el flujo real.

## Separación obligatoria

Mantener estados distintos:
- Estado comercial/suscripción.
- Estado de pago.
- Estado documental.
- Estado de homologación.
- Estado de habilitación del trabajador.

Un pago no convierte un requisito en cumplido ni un incumplimiento en aprobado.

Presenta primero un diseño y análisis de proveedores; no integres pagos reales sin aprobación.
