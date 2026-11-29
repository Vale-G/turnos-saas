# Turnly · Sprint nocturno del 29/11/2026

**NO-GO comercial.** Trabajo local sobre `turnly-preparacion-local`, con base `757adf7` y árbol de trabajo inicialmente limpio. No se encontró `AGENTS.md` en la raíz. No se consultaron ni modificaron los entornos remotos.

## Cambios

| Prioridad | Resultado | Archivos |
| --- | --- | --- |
| P1 Auth | El cliente envía `sb_flow_id` para que alta, invitación y recuperación seleccionen el verificador del flujo correspondiente. El callback existente sigue aceptando enlaces previos. | `lib/supabase.ts`, `tests/browser-launch-smoke.mjs`, `tests/local-booking-http.mjs` |
| P1 recuperación | El formulario permite corregir el correo o reenviar después de la respuesta genérica. Ambos formularios de recuperación usan colores del tema y campos aptos para pantallas táctiles. | `app/recuperar/page.tsx`, `app/recuperar/restablecer/page.tsx` |
| P1 pagos | Seña y cobro local comparten la creación de preferencias con un plazo de espera de diez segundos. Devuelven 502 si falla el proveedor. Una credencial de prueba exige una URL de Sandbox. La seña persiste el ID solo después de validar la respuesta. | `app/api/sena/route.ts`, `app/api/pago-local/route.ts`, `lib/server/mercadopago-business-preference.mjs`, `tests/mercadopago-business-preference.test.mjs` |
| Ensayo externo | Se actualizó la referencia de la candidata y se incorporaron criterios observables de Auth y checkout de prueba. | [Validación real](validacion-real.md), `docs/qa-release/sprint-nocturno.md` |

**Commits del sprint: 0.** Git devolvió `Read-only file system` al intentar preparar el índice. Los archivos quedan en el árbol de trabajo sobre `757adf7`, sin stage ni commits.

## Pruebas

| Estado | Control |
| --- | --- |
| PASS | Nueve archivos secuenciales con PGlite, permisos de panel, contrato de preferencias, OAuth, rutas Preview, tokens y adaptador SaaS. La cobertura SQL incluye alta atómica, permisos de agenda y caja, reprogramación, cancelación, exclusión de horarios, idempotencia del pago y conciliación simulada de suscripciones. |
| PASS | TypeScript y ESLint focalizado en código y pruebas de navegador y preferencias. Una comprobación con el cliente real de Turnly y transporte simulado confirmó IDs y desafíos PKCE distintos para alta y recuperación. |
| PASS | Sintaxis de los dos recorridos en JavaScript y de los scripts SQL. El manifiesto local emitió las once huellas. `git diff --check` sin incidencias. |
| FAIL | El build Webpack terminó al interpretar la salida de `tsc --showConfig` desde Next. La candidata modificada carece de verificación con build de producción. |
| BLOCKED | HTTP y Chromium. El arranque alternativo en modo desarrollo recibió `listen EPERM` en `127.0.0.1:3100`. Los recorridos agregados comprueban corrección de correo tras un fallo simulado, redirects con IDs de flujo distintos en un mismo perfil y canje contra verificadores sintéticos distintos. |
| BLOCKED | Manifiesto ejecutado contra PostgreSQL 17 y concurrencia nativa. La instalación local de la versión 17 carece de `initdb` y `pg_ctl`. Se conserva la evidencia de corridas anteriores. |
| BLOCKED | E2E completo de onboarding, invitación y revocación en navegador, caja, señas y webhooks con estado persistido. Para certificar estos circuitos faltan un servidor local permitido para los recorridos simulados y los ensayos externos aprobados. |

## Autorizaciones para los ensayos reales

1. **Git y CI.** Registrar los cambios en commits locales cuando el índice sea escribible. Autorizar por separado cualquier actualización de la rama del PR #31 en borrador. Identificar el SHA exacto que pasó CI.
2. **Vercel Preview.** Autorizar la actualización del override de service role por ID y el despliegue del SHA validado. Cotejar rama, visibilidad de secreto, origen exacto y bloqueos de pagos y correo.
3. **Supabase QA y Auth.** Autorizar respaldo privado y ensayo de restauración, aplicación de las once migraciones, conciliación del ledger y cambios acotados del allowlist para el hostname concreto. Aprobar buzón de prueba y datos sintéticos de dos comercios. Comprobar alta y recuperación en dos pestañas, onboarding, revocación de staff, caja y concurrencia. Autorizar por separado la limpieza de datos.
4. **Mercado Pago Sandbox.** Autorizar una base descartable y un origen HTTPS independiente, vendedor, comprador y credenciales de prueba, webhooks y worker de Sandbox. Ensayar seña, saldo, rechazo, devolución, alta SaaS, renovación, baja y eventos repetidos. Aprobar el cierre del entorno por separado.

Secuencia y criterios de aceptación en el [procedimiento de validación real](validacion-real.md).
