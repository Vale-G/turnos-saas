# Cierre P0 de empleados y QA

**NO-GO comercial.** La rama y su referencia local de seguimiento coincidían en `455f3a2` al inicio. Las operaciones de este sprint son locales.

## Acceso por profesional

En **Staff**, un administrador prepara una invitación a un correo que puede compartir mediante `/accesos-equipo`. El empleado entra con una sesión de ese correo confirmado y acepta la invitación. Si todavía necesita una cuenta, `/accesos-equipo/registro` crea únicamente su identidad. La invitación dura siete días y se consume al aceptar. Un empleado puede tener varios profesionales en un comercio, acorde al modelo actual de un comercio por cuenta operativa. Reemplazar una invitación conserva el acceso activo hasta la nueva aceptación. Quitar acceso revoca la asignación y cancela la invitación pendiente. El rol del comercio permanece para permitir futuras reasignaciones.

Los RPC verifican al administrador y al destinatario de la invitación en PostgreSQL. El enlace a un profesional de otro comercio y la apropiación de cuentas con otro rol o comercio se rechazan. Los roles staff anteriores arrancan sin asignaciones. RLS limita lectura y escritura de turnos y bloqueos por profesional. Los bloqueos de comercio completo y las notas generales de clientes se reservan a administración, con lectura de los horarios generales para el equipo. El cliente conserva la lectura de su reserva y el servidor conserva los flujos públicos por token. La caja y eliminación siguen reservadas a administración. Los bloqueos nuevos tienen una clave foránea compuesta que impide mezclar profesional y comercio. Antes de validar esa restricción para datos históricos, auditar los bloqueos legados.

## Ensayo y activación

`tests/release-manifest.sh` inicializa PostgreSQL 17 en un socket Unix privado. Aplica el manifiesto de diez SQL de [preparación](sprint-final.md#aplicación-controlada-a-qa) en una transacción, aplica después `20261129054721_staff_assignments.sql` y recupera un respaldo previo en otra base. Usa una fixture sintética de esquema, Auth y GraphQL, y omite el evento legado del sandbox plural. La prueba de función GraphQL verifica ACL y ejecución sobre el stub. Se conserva la evidencia anterior de GraphQL y Vault reales.

Para una intervención autorizada, usar el [manifiesto vigente de once migraciones](validacion-real.md#once-migraciones-y-recuperación). Planificar con los comercios la creación de invitaciones antes de habilitar la agenda de empleados. Aplicar el procedimiento de respaldo, cierre, cotejo y recuperación de [recuperación y activación](recovery-and-activation.md).

## Auth QA y reservas

El callback preserva `sb_flow_id` durante el intercambio PKCE y responde con destinos relativos para conservar el origen de las cookies. Para QA real se necesitan un origen previamente aprobado, su callback en la lista permitida, un buzón capturado y autorización de escritura en el entorno descartable. Probar primero confirmación y recuperación superpuestas en dos pestañas, canje vencido, cierre de sesión, regreso de ambos orígenes permitidos y rechazo de otros destinos. Probar después propietario nuevo, onboarding, dos empleados asignados, invitación expirada o revocada, reenvío a otra identidad y cruces entre comercios. La invitación se comparte manualmente. El flujo local no envía correos.

Reservas públicas y reprogramaciones conservan sus operaciones de rol de servicio y el control de solapamientos de PostgreSQL. Mantener los circuitos de seña y saldo separados del SaaS. Antes de lanzamiento quedan pendientes el E2E de reservas con Auth real, el Sandbox de Mercado Pago y el ensayo de concurrencia con el flujo completo del proveedor.

## Evidencia local

- PostgreSQL nativo 17.12 aplicó los diez archivos del manifiesto en una transacción y luego la migración de asignaciones. Se conservó el dato sintético, se verificaron permisos y dependencias, y `pg_restore --exit-on-error` recuperó la base inicial en una base separada a partir del dump con SHA-256 verificado.
- TypeScript, ESLint y build Webpack de producción pasaron en secuencia. El build generó 49 páginas estáticas.
- HTTP pasó con Next y Auth/PostgREST simulados en loopback. Cubrió cookie de sesión, alta y recuperación con el verificador indicado, flujo ausente o código vencido, destino externo descartado, rutas de equipo, onboarding y gestión de reservas. El primer ensayo mostró un cambio de host a `localhost`. La redirección relativa lo corrigió y pasó la nueva ejecución.
- La regresión SQL focalizada pasó en PGlite. Cubrió dos empleados y dos comercios, cuenta sin confirmar, aceptación y revocación, límites de caja y bloqueos, y reprogramación y cancelación públicas con token. La reprogramación rechazó un turno ocupado con `23P01`. La concurrencia nativa y Chromium conservan la evidencia anterior.
