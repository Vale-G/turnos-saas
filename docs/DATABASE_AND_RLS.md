# Base de datos y RLS

## Lo confirmado

En una revisión de solo lectura del proyecto Supabase activo el 2026-10-26:

- RLS está habilitado en las tablas revisadas, pero eso no basta si existen policies permisivas y grants públicos.
- `public.turno`: política SELECT pública con `true`, INSERT público con `WITH CHECK (true)`; `anon` tiene SELECT e INSERT.
- `public.negocio`: SELECT público para `anon` y `authenticated` con `true`; existe la columna `mp_access_token`.
- `public.bloqueo`: lectura pública amplia y política de gestión que comprueba autenticación, no propiedad del negocio.
- Se revisaron también grants/policies de `bloquehorario` y permisos de funciones `SECURITY DEFINER`; sus combinaciones requieren análisis individual.
- Solo se identificaron dos migraciones registradas y no se localizó la fuente SQL de las policies actuales en el repositorio.

## No hacer

No ejecutar migraciones ni cambiar RLS sobre la base activa para experimentar. No revocar permisos de funciones privilegiadas sin revisar callers y comportamiento esperado.

## Siguiente estrategia

1. Localizar o reconstruir de forma verificada la fuente de esquema y migraciones.
2. Obtener un proyecto Supabase aislado.
3. Diseñar acceso público de mínimo privilegio y validación de propiedad por negocio.
4. Probar roles anon, propietario A, propietario B y administrador; incluir doble reserva concurrente.
5. Preparar migración revisable, rollback y evidencia antes de solicitar aprobación de despliegue.

Ver también [Seguridad](SECURITY.md) y el [plan P0 del PR #10](https://github.com/Vale-G/turnos-saas/pull/10).


## Sandbox Tunero 2 — verificación separada del proyecto activo (2026-10-29)

Este apartado corresponde únicamente al proyecto de prueba `Tunero 2` (`hwrlimcunbenxsvfbklr`), no al esquema de producción de Turnly.

- Estado Supabase: `ACTIVE_HEALTHY`; PostgreSQL 17.
- Tablas públicas: `negocios`, `perfiles`, `turnos`, `lista_negra`; la inspección informó cero filas y RLS habilitado.
- La herramienta de listado no devolvió migraciones registradas. Esto no prueba que el esquema carezca de cambios manuales.
- `perfiles` no tiene políticas; las tablas `negocios`, `turnos` y `lista_negra` tienen policies `FOR ALL` para `public`, con `WITH CHECK` nulo en las policies consultadas. Requiere análisis por operación.
- `public.rls_auto_enable()` es `SECURITY DEFINER` y `anon`/ `authenticated` pueden ejecutarla. No se ejecutó ni se inspeccionó su cuerpo.
- No coincide con el esquema esperado por Turnly (`negocio`, `turno`, `servicio`, `staff`, `bloqueo`, `bloquehorario`). No usar todavía como sandbox funcional, no cargar fixtures ni aplicar migraciones hasta validar la fuente de verdad.


## Fuente de esquema verificada en catálogo — 2026-10-29 (solo lectura)

Se consultaron exclusivamente metadatos de `information_schema` y `pg_constraint` del proyecto Supabase activo (`akpwhsizquuhhlwincqs`), sin leer filas, valores de configuración, tokens ni datos de clientes. El catálogo confirma las tablas `negocio`, `turno`, `servicio`, `staff`, `bloqueo`, `bloquehorario`, `adminrol` y `config`, entre otras. El proyecto `Tunero 2` tiene otro esquema; **no son intercambiables**.

- `negocio`: PK `id`, `owner_id`, `slug` (UNIQUE), horarios de apertura/cierre, días laborales, `activo` y una columna privada `mp_access_token` (solo se verificó su existencia, no su valor).
- `servicio`: PK `id`, FK `negocio_id`, `duracion` (entero), `precio`, `seña_tipo` y `seña_valor`.
- `staff`: PK `id`, FK `negocio_id`, `activo`.
- `turno`: PK `id`, FK a `negocio`, `servicio` y `staff`, `fecha`, `hora`, `estado`, datos de cliente y campos de pago. La consulta de constraints CHECK/UNIQUE/EXCLUDE para `turno`, `servicio`, `staff` y `bloqueo` no devolvió filas; **no hay evidencia de una exclusión transaccional de solapamientos** en esos tipos de constraint. Revisar índices y triggers antes de concluir que no existe otra protección.
- `bloqueo`: PK `id`, FKs a `negocio` y `staff`, `fecha`, `hora_inicio`, `hora_fin`.
- `bloquehorario`: PK `id`, FK `negocio_id`, `recurrente`, `dia_semana`, `fecha`, `hora_inicio`, `hora_fin`.
- El historial de migraciones registrado en producción muestra `20260328185034_fix_pascal_case_views_and_missing_columns` y `20260328185037_fix_bloque_horario_rls_policy`; no demuestra que el esquema entero esté versionado.

**Pendiente para un sandbox fiel:** obtener un snapshot *solo de esquema* que incluya tipos, defaults, claves, índices, vistas, triggers, funciones y políticas RLS, revisar cuidadosamente funciones privilegiadas y preparar una migración versionada y reversible. No copiar datos ni secretos; no aplicar automáticamente a `Tunero 2` ni a producción. La evidencia de columnas/FK por sí sola no es una migración lista para ejecutar.


## Ciclo de vida de asignaciones de staff — 2026-12-01

La migración `20261129054721_staff_assignments.sql` crea `turnly_private.staff_assignment` y las funciones de invitación, aceptación y revocación.

**Hallazgo QA:** quitar la última asignación o reemplazar a un empleado podía dejar su fila `public.adminrol` con `role='staff'`. `turnly_private.can_access_business(uuid)` concede acceso al tenant cuando existe esa fila, aunque ya no haya asignación activa.

**Corrección candidata:** `20261201000100_staff_assignment_revocation.sql`, en la rama `codex/fix-staff-revocation-20261201`. La función actualizada:
- serializa operaciones por identidad con advisory locks;
- conserva el rol mientras exista otra asignación activa del mismo empleado en el negocio;
- elimina únicamente el rol `staff` huérfano al revocar la última asignación o reemplazar al profesional;
- no elimina roles owner/admin.

La migración es aditiva y está pendiente de CI/revisión. Solo se carga en pruebas aisladas; no se aplicó a Supabase QA ni producción. Ver regresión en `tests/database-security.test.mjs`.


### Datos legados que requieren auditoría

La migración `20261201000100_staff_assignment_revocation.sql` evita dejar un rol `staff` huérfano en nuevas revocaciones o reemplazos. **No elimina automáticamente** roles huérfanos creados antes de la corrección.

Consulta de solo lectura para ejecutar únicamente sobre una restauración privada compatible, no sobre producción desde este flujo:

```sql
select ar.user_id, ar.negocio_id
from public.adminrol ar
where ar.role = 'staff'
  and not exists (
    select 1
    from turnly_private.staff_assignment a
    where a.user_id = ar.user_id
      and a.negocio_id = ar.negocio_id
  );
```

Revisar los resultados y su historial antes de diseñar cualquier limpieza. La prueba PGlite de PR #32 pasó en CI, pero no prueba datos legados ni concurrencia de asignaciones en Supabase real.


### Regresión RLS posterior a revocación — 2026-12-02

La revisión QA del 01/12 detectó que la prueba anterior no consultaba las tablas tenant directamente después de retirar el último rol. La nueva regresión en tests/database-security.test.mjs consulta negocio, servicio, staff y turno bajo authenticated con fixtures sintéticos:

- con dos asignaciones, el empleado conserva acceso a las reservas de ambos profesionales;
- después de retirar una asignación, conserva acceso al negocio y solo a la reserva del profesional restante;
- después de retirar la última asignación o reemplazar al empleado, las consultas de tenant del usuario anterior deben devolver cero filas.

La prueba concurrente de PostgreSQL 17 en tests/native-concurrency.sh ejecuta dos revocaciones finales simultáneas y verifica que no quede ni el rol adminrol.staff ni can_access_business=true. CI de esta ampliación pendiente; no es evidencia de Supabase remoto ni de datos legados.


## Auditoría de entorno Supabase — 2026-12-02 (solo metadatos)

- Proyecto ref registrado como producción: akpwhsizquuhhlwincqs, estado INACTIVE. No se intentó reactivar ni consultar datos.
- Tunero 2, ref hwrlimcunbenxsvfbklr: ACTIVE_HEALTHY, PostgreSQL 17. Tiene RLS habilitado en negocio, servicio, staff, turno y adminrol; conteos de metadatos: negocio 1, servicio 1, staff 1, turno 2. No se leyeron filas ni secretos.
- También conserva las tablas legacy negocios, turnos, perfiles y lista_negra. El historial de migraciones tiene 11 entradas hasta 20261118143016; no registra varias migraciones posteriores presentes en el repo, entre ellas owner_operations, owner_insights, atomic_onboarding, commercial_subscriptions, qa_security_gates, booking_cash_permissions, staff_assignments y staff_assignment_revocation. Algunos nombres coinciden con migraciones tempranas pero los IDs de versión difieren.
- El otro proyecto activo consultado contiene tablas de OmniFix (workshops, devices, repair_orders, etc.), no es QA de Turnly.
- Conclusión: Tunero 2 podría ser un entorno de pruebas previo, pero no se confirmó que sus filas sean sintéticas ni que su esquema/ledger esté sincronizado. No ejecutar migraciones, escrituras, pagos ni E2E allí. Hace falta designar un proyecto QA vacío/descartable y reconciliar el historial con el repo antes de probar RLS remoto.
