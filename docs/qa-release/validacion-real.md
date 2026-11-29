# Candidata para validación real

**NO-GO comercial.** Mantener deshabilitado el despliegue Git de ambas ramas. Durante la preparación, la punta publicada de `turnly-preparacion-local` era `757adf7`, descendiente de `bed2b49`, que seguía siendo la punta del PR #31 en borrador. Integrar únicamente por fast-forward tras nueva verificación, CI y autorización para actualizar la rama del PR. Mantener cerrado el merge y registrar por separado el SHA de cualquier despliegue.

## Once migraciones y recuperación

`scripts/qa-migration-plan.sh` es la fuente única del orden para el ensayo y la aplicación. Los modos de generación trabajan localmente y escriben a stdout.

```bash
bash scripts/qa-migration-plan.sh --checksums
bash scripts/qa-migration-plan.sh --versions
bash tests/release-manifest.sh
```

El último comando requiere binarios PostgreSQL 17, inicia un clúster descartable con socket Unix privado y lo detiene al finalizar. Conserva el respaldo sintético y los registros. Verifica las once migraciones en una transacción, restauración, GraphQL sobre un stub y operaciones de dos comercios con RLS, invitación, caja y gestión pública. La evidencia con GraphQL real pertenece al ensayo privado previo. [Recuperación y reconciliación histórica](recovery-and-activation.md).

Con autorización de QA, cerrar tráfico y trabajos, verificar destino y TLS de la conexión directa, la lista exacta de las 11 versiones históricas y la ausencia de objetos o versiones candidatas parciales. Capturar y verificar el respaldo privado. Ensayar el plan sobre una copia descartable compatible con el catálogo real. Desde el SHA aprobado, generar y aplicar el archivo completo sólo si la generación pasa.

```bash
turnly_plan=$(mktemp /ruta/privada/turnly-qa-plan.XXXXXX)
bash scripts/qa-migration-plan.sh --sql > "$turnly_plan" &&
  psql -X --single-transaction -v ON_ERROR_STOP=1 -f "$turnly_plan"
```

Tras la aplicación y antes de abrir tráfico, comprobar el dato de partida, ACL de GraphQL para los tres roles y la matriz de staff, caja, RLS y reservas. Registrar únicamente las once versiones nuevas, con la CLI que admite `--remote` y después del cotejo. `repair` registra el ledger. El SQL se ejecuta sólo en el paso anterior.

```bash
turnly_versions=$(bash scripts/qa-migration-plan.sh --versions) &&
  supabase migration repair --remote=hwrlimcunbenxsvfbklr --status applied $turnly_versions
```

Exigir 11 versiones históricas y 11 nuevas. Si falla SQL, comprobar el rollback antes de reintentar. Si falla un control después del commit, mantener QA cerrado, identificar si se registró el ledger y decidir corrección hacia adelante o restauración autorizada. Conservar huellas y respaldo. `db push` queda fuera del procedimiento.

## Preview y origen de Auth

1. Autorizar el cambio del override existente del proyecto `prj_06p3hERcVbFVzTrZGO2sfAo9UJ9M`, Preview, rama `codex/turnly-release-qa-gates`. Confirmar que su ID sea único por metadatos. El override sigue `plain/config`. Usar [CLI por stdin o propuesta de PATCH por ID](preparacion-local.md#vercel-preview). Al finalizar, cotejar ID, rama, destino exclusivo, `sensitive` y `secret` sin pedir descifrado. Mantener las integraciones desactivadas y comprobar URL y roles de las dos claves de QA.
2. Autorizar el despliegue del SHA integrado. Obtener el hostname exacto `VERCEL_URL` desde los metadatos del despliegue autenticado. Comparar SHA, rama, proyecto y destino. Abrir ese origen durante toda la prueba para conservar las cookies PKCE. El hostname todavía no existe como dato verificado de un despliegue autorizado.
3. Autorizar la configuración de Auth únicamente en QA. Agregar al allowlist el hostname exacto y el path `/auth/callback`, incluyendo coincidencia acotada de query para `next` y el `sb_flow_id` generado por el SDK. GoTrue compara la URL con query, por lo que el path solo no basta. Para cada destino fijo, usar la forma `https://HOST/auth/callback\?next=/onboarding&sb_flow_id=*` y sustituir el destino por `/recuperar/restablecer`, `/accesos-equipo` y `/dashboard` según los flujos aprobados. Verificar la forma de la URL emitida por la candidata en el navegador sin guardar códigos ni verificadores. Si se prueba Google desde una reserva, agregar únicamente el slug sintético autorizado con el mismo formato. Mantener el hostname literal y validar que el destino no caiga en el Site URL por defecto. [Comparación de redirects en GoTrue](https://github.com/supabase/auth/blob/master/internal/utilities/request.go) · [Sintaxis del allowlist](https://supabase.com/docs/guides/auth/redirect-urls).

4. La candidata agrega `sb_flow_id` en el cliente Auth. Como criterio de aceptación, abrir alta y recuperación en pestañas del mismo perfil, verificar que ambos redirects incluyan IDs distintos y canjear los dos enlaces en ese perfil. Conservar una prueba de compatibilidad con un enlace previo sin el parámetro. Antes de cualquier despliegue posterior a producción, autorizar y confirmar la compatibilidad del allowlist de ese entorno por separado.

## Dos comercios y E2E

Crear los datos únicamente después de aprobar Auth, buzón capturado y escrituras sintéticas. Usar los formularios de producto con cuatro cuentas del buzón de QA y un sufijo de corrida único en ambos slugs. Conservar los IDs en un registro privado. Cada perfil del navegador usa una sesión separada.

| Perfil | Preparación y criterio de pase |
| --- | --- |
| Propietario A | Alta y confirmación. Crear `qa-a-SUFIJO` con profesionales A1 y A2, un servicio de 30 min, días y horas abiertos y seña desactivada. Invitar al empleado sólo a A1. Verificar ambos profesionales en agenda y caja propia. |
| Propietario B | Alta y confirmación. Crear `qa-b-SUFIJO` con B1 y las mismas reglas. Verificar agenda propia y que A no aparece. |
| Empleado A | Abrir `/accesos-equipo`; confirmar cuenta y aceptar la invitación. Ver A1, iniciar y cerrar atención en un turno asignado. A2 y B quedan fuera. Verificar rechazo de cobro, revocar la asignación y refrescar la agenda. |
| Cliente | Reservar A1, A2 y B1 en horarios válidos. Abrir un turno de A1 desde el historial, reprogramar a un horario libre, comprobar que el anterior se libera y cancelar. Una gestión con token ajeno falla. Enviar dos reservas simultáneas para un mismo intervalo libre y comprobar una sola persistencia. |

Durante la corrida, abrir recuperación e inicio de alta en pestañas distintas del mismo perfil y canjear ambas con el buzón capturado. Comprobar código vencido, cierre de sesión y retorno al mismo hostname. Revisar formularios, invitación, agenda, reserva y gestión a 360 y 768 px con teclado. Documentar cada resultado antes de autorizar limpieza de datos. La fixture SQL ejecutada localmente está en [postflight sintético](../../tests/fixtures/release-postflight.sql).

## Sandbox independiente

Autorizar por separado una base Supabase descartable y un origen HTTPS ajeno a Vercel Preview y Production. Aprobar el borrado o cierre de la base descartable como operación separada. Crear una aplicación y cuentas de prueba del proveedor. Cargar las credenciales por el gestor de secretos del entorno. Para SaaS, configurar `TURNLY_SAAS_BILLING=sandbox`, `TURNLY_SAAS_SANDBOX_SUPABASE_REF`, `TURNLY_SAAS_SANDBOX_ORIGIN`, token `TEST-`, ID de aplicación y cobrador, secreto de webhook y secreto del worker. Confirmar que `NEXT_PUBLIC_SITE_URL` coincida exactamente con ese origen. Para cobros de comercio, usar otra configuración de prueba y comprobar que las credenciales cargadas en la base descartable correspondan al vendedor de prueba.

Registrar en el proveedor de prueba `/api/webhooks/suscripcion` para SaaS y `/api/webhooks/mercadopago` para reservas. Probar con cuenta compradora de prueba, sin correo real ni credenciales productivas. Verificar alta, autorización, cobro, renovación, rechazo y baja SaaS. Probar seña, saldo, rechazo y devolución por separado. Para los comercios con credencial `TEST-`, comprobar que el proveedor entregue `sandbox_init_point` y que el checkout se abra en ese destino. Si el proveedor omite ese campo, registrar el error 502 y frenar la corrida de cobros. Repetir cada evento y comprobar firma, alcance del comercio, idempotencia, reintentos y conciliación. Guardar únicamente IDs de prueba y estado contable esperado/observado. Cualquier aprobación comercial posterior requiere evidencia del proveedor. [Cuentas de prueba de Mercado Pago](https://www.mercadopago.com.ar/developers/es/docs/subscriptions/additional-content/your-integrations/test/accounts).
