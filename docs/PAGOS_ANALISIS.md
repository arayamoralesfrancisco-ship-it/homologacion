# Pagos y suscripciones — diseño y análisis de proveedores en Chile

Estado: la aplicación funciona en **MODO DEMO**:
- no se cobra dinero real;
- no se pide ni se guarda ningún dato de tarjeta;
- los precios son de ejemplo.

Conectar un proveedor real requiere **la aprobación del dueño** y los pasos de la sección 5.

> Importante: no se pudo consultar la documentación ni las tarifas vigentes de los proveedores desde este entorno. Todo dato comercial (comisiones, plazos de abono, requisitos de afiliación) debe **verificarse en el sitio oficial de cada proveedor** antes de decidir.

## 1. Modelo comercial implementado

- **Quién recibe el servicio** (`subscriber`) y **quién paga** (`payer`) se registran por separado. Así una mandante puede pagar el servicio de una contratista vinculada.
- **Sin doble cobro**:
  - una sola suscripción abierta por empresa receptora (índice único en la base);
  - un solo cobro por suscripción y período (clave de idempotencia);
  - repetir el clic en «pagar» devuelve el mismo cobro pendiente.
- **Planes de ejemplo**: Contratista Básico, Contratista Pro y Mandante Gestión (mensuales). Los planes anuales y los cobros únicos usan el mismo modelo cambiando `months`.
- **Estados separados**:

| Estado | Dónde vive | ¿Afecta el cumplimiento? |
|---|---|---|
| Comercial / suscripción | `subscriptions.status` | **No** |
| Pago | `payment_transactions.status` | **No** |
| Documental | revisiones de documentos | — |
| Homologación (empresa) | decisiones de homologación | — |
| Habilitación (trabajador) | decisiones por asignación | — |

Una prueba automática verifica que pagar o cancelar no cambia el estado de habilitación.

## 2. Flujo técnico (igual con un proveedor real)

1. El administrador elige un plan.
2. El servidor crea un cobro `PENDIENTE` con su clave de idempotencia y redirige al checkout del proveedor.
3. El proveedor avisa al servidor (`/api/pagos/webhook`).
4. El servidor:
   1. **verifica la firma**;
   2. ignora eventos repetidos (`payment_events` con `eventId` único);
   3. **comprueba que el monto coincide**;
   4. recién entonces marca el cobro `PAGADO` y la suscripción `ACTIVA`.

   Con un proveedor real, además se **consulta la transacción en su API** antes de confirmarla.
5. El regreso del navegador **no confirma nada**: la página solo muestra lo que ya guardó la notificación.
6. Otros casos:
   - Rechazo: `PAGO_FALLIDO`, y se puede reintentar con un cobro nuevo.
   - Cancelación: al fin del período pagado.
   - Reembolso: solo el administrador de la plataforma; el cobro queda `REEMBOLSADO`.
7. **Conciliación**: «Plataforma → Cobros y conciliación» lista los cobros y las notificaciones, incluidas las de firma inválida o monto distinto.

## 3. Proveedores a evaluar

| Criterio | Flow | Mercado Pago | Transbank (Webpay / Oneclick) |
|---|---|---|---|
| Medios de pago | Tarjetas (vía Webpay), transferencias y otros (verificar) | Tarjetas, saldo Mercado Pago y otros (verificar) | Tarjetas de crédito, débito y prepago |
| Suscripciones o cobro recurrente | Tiene API de suscripciones y planes (verificar el alcance) | Tiene suscripciones o «preapproval» (verificar disponibilidad en Chile) | Oneclick permite inscribir una tarjeta y cobrar después. La lógica de suscripción queda de nuestro lado |
| Notificaciones al servidor | Sí (confirmación por URL; verificar el esquema de firma) | Sí (webhooks con firma; verificar) | Confirmación con «commit» de la transacción desde el servidor |
| Ambiente de pruebas | Sí (sandbox) | Sí (credenciales de prueba) | Sí (ambiente de integración) |
| Requisitos para operar | Cuenta de empresa (verificar) | Cuenta de vendedor (verificar) | Afiliación comercial con Transbank (verificar plazos y requisitos) |
| SDK para Node.js | API REST con firma HMAC (verificar) | SDK oficial (verificar versión) | SDK oficial `transbank-sdk` (verificar versión) |
| Comisiones y plazos de abono | **A verificar** | **A verificar** | **A verificar** |

### Recomendación preliminar (sujeta a verificación)

- **Para partir: Flow o Mercado Pago.** Ambos ofrecen suscripciones listas, menos trámites de afiliación y sandbox.
  - Flow es muy usado por empresas chilenas que facturan a otras empresas.
  - Mercado Pago es conocido por los usuarios.
- **Transbank Oneclick**: conviene si se busca la menor comisión con tarjetas y se acepta más trabajo de afiliación e integración.
- Con todos, la aplicación ya tiene la estructura: se agrega un «adaptador» por proveedor (crear el cobro, verificar la notificación y consultar la transacción) sin tocar el resto.

## 4. Facturación electrónica (SII)

- La aplicación **no emite documentos tributarios** y no se afirma cumplimiento tributario.
- Opciones a evaluar: proveedores de facturación electrónica con API, como OpenFactura/Haulmer, Bsale o LibreDTE (verificar).
  - El flujo sería: un pago confirmado emite la factura o boleta por API y guarda el folio en el cobro.
- Debe validarlo el contador de la empresa: tipo de documento, exenciones y datos del receptor.

## 5. Pasos para pasar a pagos reales (requieren aprobación)

1. Elegir el proveedor y abrir la cuenta de empresa. Lo hace el dueño, no la aplicación.
2. Leer la documentación oficial vigente e implementar el adaptador (crear cobro, verificar firma, consultar la transacción).
3. Probar en el sandbox:
   - pago aprobado y rechazado;
   - notificación duplicada;
   - firma falsa;
   - monto alterado;
   - cancelación y reembolso.
4. Guardar las claves del proveedor solo en las variables de entorno de Vercel.
5. Integrar la facturación electrónica y validarla con el contador.
6. Publicar términos de servicio, política de reembolsos y política de privacidad.
7. Activarlo en producción con un monto bajo y conciliar contra el panel del proveedor.
