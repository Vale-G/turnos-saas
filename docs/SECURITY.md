# Seguridad — estado y prioridades

## Riesgos confirmados por revisión estática/metadatos (2026-10-26)

- **P0 — datos de reservas:** `public.turno` tiene política SELECT pública con `true` y política INSERT pública con `WITH CHECK (true)`; el rol `anon` tiene SELECT/INSERT.
- **P0 — campos privados de negocio:** `public.negocio` permite SELECT público con `true`; la página pública usa `select('*')` y la tabla contiene `mp_access_token`. El valor del token no se leyó; tratarlo como potencialmente expuesto.
- **P1 — propiedad:** política ALL de `bloqueo` exige autenticación, pero no verifica que el registro pertenezca al negocio del usuario.
- **P1 — pagos:** webhook genérico sin verificación de firma; validaciones de importe, moneda, referencia e idempotencia incompletas.
- **P1 — correo:** `/api/notificar` recibe destinatarios y contenido del cliente e interpola texto en HTML sin escape contextual suficiente.

## Estado de mitigación

Los hallazgos están documentados, no corregidos. El [PR #10](https://github.com/Vale-G/turnos-saas/pull/10) contiene un plan de contención P0 y sigue en borrador. No se modificó producción ni Supabase.

## Reglas

- Nunca exponer service-role keys, tokens de proveedor o columnas administrativas al navegador.
- No cambiar policies/migraciones sobre la base activa desde una rama de trabajo.
- Probar anon, propietario, otro negocio y administrador con datos ficticios en un entorno aislado.
- Considerar potencialmente expuesto el token de Mercado Pago hasta contener y verificar el acceso; coordinar rotación segura sin registrar su valor.


## Riesgo de dependencias — verificado el 2026-10-27

- `package.json` fija `next` en 16.1.6 y `eslint-config-next` en 16.1.6.
- El job `npm audit --json` del [run 40503354300](https://github.com/Vale-G/turnos-saas/actions/runs/40503354300) reportó 20 vulnerabilidades (1 baja, 6 moderadas, 12 altas, 1 crítica), con advisories críticas de Next.js.
- La advisory oficial [GHSA-2464-fhr4-w9xw](https://github.com/vercel/next.js/security/advisories/GHSA-2464-fhr4-w9xw) marca afectadas las versiones 16.0.0–16.4.0 y parche desde 16.4.1. El release estable oficial observado es [16.4.3](https://github.com/vercel/next.js/releases).
- Acción pendiente: actualizar `next` y `eslint-config-next` de forma coordinada, regenerar `package-lock.json` con npm, revisar los demás paquetes afectados y ejecutar `npm ci`, lint, build y regresión. No usar `npm audit fix --force`. Ninguna dependencia fue actualizada en esta jornada.


## Verificación adicional — 2026-10-29

- Revisión estática de `app/reservar/[slug]/page.tsx` en `codex/revisar-informes-de-turnos-cancelados` confirma que el navegador hace `negocio.select('*')`, lee horas de `turno` para disponibilidad e inserta directamente una reserva en `turno`. Es un riesgo de diseño/permiso, no una prueba nueva de acceso efectivo a datos.
- El P0 sigue sin mitigación. No se aplicó ninguna policy ni migración porque `Tunero 2` no tiene el esquema compatible y la fuente SQL de las policies actuales sigue sin localizarse.
- CI del PR #11, run [40779968499](https://github.com/Vale-G/turnos-saas/actions/runs/40779968499): build aprobado y tests 5/5 aprobados; lint fallido con 27 errores/15 warnings; baseline 37/15. No declarar seguridad ni QA funcional aprobados.


## Auditoría de metadatos de producción — 2026-10-30 (Día 5)

- **Confirmado en lectura de catálogos, sin consultar filas:** RLS habilitado en `adminrol`, `servicio`, `staff`, `clientenota`, `gasto`, `suscripcion`, `webhook_event`, `negocio`, `turno`, `bloqueo` y `bloquehorario`. No se alteró producción.
- **P0 confirmado:** `turno` mantiene SELECT pública con predicado `true` e INSERT público con check `true`; `negocio` mantiene SELECT público con `true`. RLS habilitado no contiene estas exposiciones.
- **Revisión de permisos:** los roles `anon` y `authenticated` muestran grants amplios en tablas auditadas, incluso TRUNCATE; las políticas RLS pueden limitar SELECT/INSERT/UPDATE/DELETE, pero RLS no protege TRUNCATE. No se probó una vía de explotación y PostgREST no expone TRUNCATE directamente; revisar y reducir grants tras verificar dependencias.
- **Revisión de policies:** `webhook_event` tiene policy ALL con predicado false (sin acceso directo según metadatos); `adminrol` solo tiene policies SELECT vinculadas a identidad; `servicio` y `staff` tienen policies SELECT públicas amplias, además de gestión por dueño; `clientenota`, `gasto` y `suscripcion` tienen policies de propiedad basadas en auth. Son observaciones estáticas, no pruebas de aislamiento entre negocios.
- **SECURITY DEFINER:** `public.get_negocio_id_for_user()`, `public.handle_new_user()` y `public.registrar_movimiento_stock(...)` son ejecutables por `anon` y `authenticated` según el catálogo y el advisor de Supabase. Tienen search_path configurado a `public`; no se leyó su cuerpo ni se ejecutaron. Se requiere auditar los callers y las comprobaciones de autorización antes de restringir privilegios.
- El advisor también reporta protección de contraseñas filtradas deshabilitada. Referencias: [lint de funciones privilegiadas](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable) y [protección de contraseñas](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).
- **Puerta P0 abierta:** no hay pruebas de rol anónimo/propietario A/propietario B en sandbox compatible. No modificar policies, grants ni tokens de producción en esta rama.


## Revisión independiente del release — 2026-11-30 / seguimiento 2026-12-01

La QA independiente del PR #31 (`553ff2161397215dd563f0acde0a9357389b3a42`) confirmó CI verde, pero dejó la candidata en **NO-GO para producción**.

- **P1 — revocación de empleados:** `turnly_set_staff_assignment(..., NULL)` y el reemplazo en `turnly_accept_staff_assignment` podían eliminar/cambiar `staff_assignment` sin retirar el `adminrol` `staff` huérfano. Como `can_access_business` admite ese rol, el empleado anterior podía conservar lecturas del negocio.
- **Corrección propuesta en rama aislada:** `codex/fix-staff-revocation-20261201`, migración `20261201000100_staff_assignment_revocation.sql` y regresión en `tests/database-security.test.mjs`. El cambio solo está en GitHub; CI y QA del nuevo HEAD están pendientes. No se aplicó en ninguna base.
- **P1 — pagos:** la función `turnly_apply_booking_payment` aún puede aceptar IDs distintos para la misma seña/saldo; falta conciliación atómica por turno y concepto, y pruebas de preferencias concurrentes.
- **P0 operativo:** el Preview READY no demuestra conexión aislada a Supabase QA ni autenticación remota probada. No ejecutar migraciones, pagos, correo ni E2E con escrituras hasta acreditar el aislamiento.

La CI previa [46274850257](https://github.com/Vale-G/turnos-saas/actions/runs/46274850257) pasó 109 pruebas y los jobs de build, lint y Chromium; esa evidencia corresponde al HEAD anterior, no a la corrección nueva.


## Resultado de la corrección de revocación — 2026-12-01

La regresión añadida en PR #32 pasó en GitHub Actions [46637839948](https://github.com/Vale-G/turnos-saas/actions/runs/46637839948): 110/110 pruebas y cinco jobs verdes. El escenario verifica que revocar una asignación conserva el rol si el empleado tiene otra, que revocar la última elimina el rol staff y que reemplazar al empleado retira el acceso del anterior.

**Límite importante:** la migración nueva corrige revocaciones/reemplazos futuros. No ejecuta limpieza masiva de filas `adminrol` staff que ya pudieran haber quedado huérfanas por versiones anteriores. Antes de autorizar una migración remota, auditar esas filas en una restauración privada y revisar cada caso; no borrarlas automáticamente en producción.

Los Preview Vercel de la rama de corrección fallaron por la protección `assertPreviewIsolation`, que exige la rama candidata de QA. La protección se mantuvo. Sigue abierto el P1 de doble liquidación y no se probó Supabase Auth/RLS remoto.


## Revisión de acceso de staff — 2026-12-02

La corrección candidata de revocación requiere demostrar no solo que desaparece adminrol.staff, sino que las políticas RLS dejan de devolver filas. Se amplían pruebas sintéticas sobre negocio, servicio, staff y turno, además de dos revocaciones concurrentes en PostgreSQL 17. Hasta que CI y QA independiente revisen el nuevo HEAD, el control se considera pendiente. No se aplicó la migración a Supabase ni se alteraron permisos remotos.


## Entorno remoto de QA — 2026-12-02

La consulta de solo metadatos detectó que el proyecto Turnos 2 está activo y tiene RLS habilitado en las tablas Turnly, pero no es un sandbox vacío: los conteos muestran 1 negocio, 1 servicio, 1 staff y 2 turnos. No se leyeron filas ni valores de mp_access_token. El ledger contiene 11 migraciones y no refleja varias migraciones posteriores del repo, incluida la corrección de revocación de staff. No usarlo para escrituras o pruebas E2E hasta confirmar que los datos son descartables y reconciliar el esquema.

El ref registrado como producción figura INACTIVE; no se intentó reactivar. El otro proyecto activo conectado pertenece a OmniFix. No hay todavía un entorno Turnly remoto limpio, completamente migrado y autorizado para probar anon/propietario A/propietario B.
