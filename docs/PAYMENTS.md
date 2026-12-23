# Pagos, señas y suscripciones

## Rutas y módulos observados

- `app/api/checkout/route.ts`: crea checkout de un turno usando precio del servicio y usuario autenticado.
- `app/api/sena/route.ts`: crea preferencia de seña con `monto_sena` recibido del cliente y token `mp_access_token` del negocio.
- `app/api/webhooks/mercadopago/route.ts`: consulta el pago a Mercado Pago y procesa el turno; la ruta no llama a `verificarFirmaMercadoPago`.
- `app/api/webhooks/suscripcion/route.ts`: llama a `verificarFirmaMercadoPago` antes de consultar y procesar el pago.
- `lib/mercadopago.ts` y `lib/webhooks/mercadopago-handler.ts`: creación de preferencia, consulta de pago y actualización de estados.

## Riesgos confirmados

- El checkout valida algunas relaciones, pero falta validar de forma completa propiedad/estado cobrable del turno.
- La seña acepta el importe del cuerpo, actualiza el turno sin comprobar suficientemente errores y construye `external_reference` con sufijo `|sena`.
- `/api/sena` configura `notification_url` a `/api/webhooks/sena`; esa ruta no se encontró en la rama revisada.
- El webhook genérico no valida firma en su Route Handler y el procesamiento no valida estrictamente importe, moneda, referencia esperada e idempotencia.
- La construcción del manifiesto de firma de Mercado Pago necesita contrastarse con documentación oficial y pruebas válidas/inválidas antes de depender de ella.
- El flujo de señas debe separarse del flujo de suscripción de Turnly.

## Criterios antes de habilitar cambios

- Verificar firma según documentación vigente.
- Consultar el pago con credencial privada de servidor.
- Comparar referencia, turno/negocio, importe, moneda y estado esperado.
- Hacer el procesamiento idempotente y no permitir regresiones de estado.
- Probar con sandbox/mocks: aprobado, rechazado, importe incorrecto, moneda incorrecta, referencia inválida, firma incorrecta y duplicados.

No se enviaron pagos reales ni se modificaron credenciales.


## Hallazgo QA de doble liquidación — 2026-11-30

La revisión de PR #31 encontró que `public.turnly_apply_booking_payment` deduplica por `p_event_key`, pero no impide necesariamente que IDs de pago distintos liquiden el mismo concepto del turno.

- Para `p_kind='sena'`, la función puede volver a aceptar el importe de `monto_sena` aunque `sena_pagada` ya sea true.
- Para `p_kind='full'`, no hay una protección completa contra un segundo ID una vez aplicado `saldo_mp`.
- El bloqueo de fila serializa las llamadas, pero no reemplaza una restricción de unicidad por turno/concepto/pago.
- La prueba existente cubre replay del mismo event key/payment ID, no dos IDs distintos ni dos preferencias concurrentes.

**Pendiente P1:** definir un registro de pagos por turno y concepto que permita la transición del mismo ID (pending → approved) y rechace una segunda liquidación distinta; cubrir dos IDs y creación concurrente de preferencias con PostgreSQL 17. No se modificó la lógica de pagos en la corrección de revocación de staff. No ejecutar pagos reales ni habilitar Sandbox sin autorización.


## Corrección candidata — 2026-12-23 (`codex/qa-hardening-20261223`)

- Migración aditiva [`supabase/migrations/20261223000100_prevent_double_settlement.sql`](../supabase/migrations/20261223000100_prevent_double_settlement.sql):
  - Crea `turnly_private.booking_payment` con clave única global por `payment_id` e índice único parcial por `(turno_id, kind) where status = 'approved'`, RLS habilitado y sin permisos para `public`/`anon`/`authenticated`.
  - Actualiza `public.turnly_apply_booking_payment` para: (1) permitir transición `pending`/`in_process` → `approved` del mismo `payment_id`, (2) rechazar un segundo `payment_id` distinto cuando el concepto ya está liquidado (por tabla nueva, por columnas legadas `sena_pagada`/`saldo_mp` o por `pago_estado='cobrado'`), (3) impedir el reuso de un `payment_id` entre reservas o conceptos, y (4) no regresar ni cancelar una reserva confirmada/liquidada por eventos tardíos.
- En [`app/api/sena/route.ts`](../app/api/sena/route.ts), el `update` que guarda `mp_preference_id` ahora exige `estado in ('pendiente','confirmado')`, `sena_pagada = false`, `saldo_mp is null` y `pago_estado <> 'cobrado'`.
- Pendiente externo: probar el flujo completo contra Sandbox de Mercado Pago (firma, webhook real, reembolsos, devoluciones y preferencias simultáneas contra la API real del proveedor).
