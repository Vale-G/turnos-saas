# Turnly — contexto rápido para agentes de IA


## Estado vigente verificado — 2026-12-04

- Rama estable GitHub: `codex/revisar-informes-de-turnos-cancelados` @ `07bd2ee75b16e91a3d31f63b60cf7d8796d614cf` (intacta). Producción Vercel más reciente: `READY` en `bc234fb0b8c981935602168ca0b6982d24d0956f`; no asumir que ambos SHA son equivalentes.
- PR #33 sigue draft. Head `c7efaf8739c11c58aed23d5adee363e7f7e0a007`; [CI 46873872886](https://github.com/Vale-G/turnos-saas/actions/runs/46873872886): 5/5 jobs success, 110/110 unitarias según QA, PostgreSQL 17, ESLint, build, HTTP y Chromium aprobados en entorno sintético.
- Alcance aprobado: regresión sintética de revocación staff. No es aprobación de release ni valida Supabase Auth/RLS remoto.
- Vercel Preview para #33 sigue ERROR por la guardia fail-closed `lib/preview-isolation.ts:38`; no quitar ni relajar.
- P0 remoto Supabase/Auth/RLS, P1 doble liquidación con IDs distintos y P1 restauración PostgreSQL 17 siguen abiertos. No iniciar funciones de clientes hasta cerrar estas puertas.
- PR #11 sigue draft; último run observado 42607962688 (2026-11-09): ESLint failure, 26 errores/15 warnings frente a baseline 37/15; build y unitarias success. No es un check nuevo del 04/12.


Leer este archivo primero y después solo los documentos necesarios. No inferir que un PR, build o deployment de preview equivale a una corrección en producción.

## Fuente de verdad y ramas

- Repositorio: [Vale-G/turnos-saas](https://github.com/Vale-G/turnos-saas).
- Rama estable de producción confirmada en GitHub el 2026-12-02: `codex/revisar-informes-de-turnos-cancelados` @ `07bd2ee75b16e91a3d31f63b60cf7d8796d614cf`; se mantuvo intacta.
- Último deployment de producción disponible en el historial consultado de Vercel: `READY`, commit `bc234fb0b8c981935602168ca0b6982d24d0956f` (registro creado el `2026-07-01`). No coincide con la punta de la rama estable; no asumir que los commits posteriores estén desplegados.
- PR #10 (borrador): plan de contención P0, rama `codex/auditoria-turnly-2026-10-26`. Solo documentación.
- PR #11 (borrador, abierto y sin merge): rama `codex/ci-automatico-lint-build`, base `07bd2ee75b16e91a3d31f63b60cf7d8796d614cf`, head verificado `9013bf0c95fdbf340f424a94e51a5e3ad0add18a`; run 42607962688 mantiene ESLint fallido (26 errores/15 warnings; baseline 37/15).
- No fusionar, desplegar a producción ni modificar la rama estable sin aprobación explícita. Los deployments de preview no prueban flujos funcionales.

## Qué es el proyecto

Aplicación web Next.js con App Router, React, Supabase y rutas de API para reservas, checkout, señas, suscripciones y notificaciones. Confirmar el comportamiento en código antes de cambiarlo; README.md ya contiene una guía específica de Turnly y sus controles.

## Lectura recomendada

1. [Resumen del producto](PROJECT_OVERVIEW.md)
2. [Arquitectura](ARCHITECTURE.md)
3. [Seguridad](SECURITY.md)
4. [Base de datos y RLS](DATABASE_AND_RLS.md)
5. [Pagos](PAYMENTS.md)
6. [Pruebas y CI](TESTING.md)
7. [Roadmap y bloqueos](ROADMAP.md)
8. [Changelog técnico](CHANGELOG.md)
9. [Plan P0 detallado en PR #10](https://github.com/Vale-G/turnos-saas/pull/10)

## Estado crítico verificado

- P0: políticas públicas demasiado amplias en `turno` y `negocio`; la página de reserva consulta `negocio.select('*')` y lee turnos desde el navegador.
- P1: la política de gestión de `bloqueo` no verifica propiedad del negocio.
- Pagos: el webhook genérico de Mercado Pago no valida firma; faltan verificaciones estrictas de importe, moneda, referencia e idempotencia. El endpoint de señas apunta a `/api/webhooks/sena`, ruta que no se encontró en la rama auditada.
- Run [40501240344](https://github.com/Vale-G/turnos-saas/actions/runs/40501240344): build aprobado; lint bajó de 37 a 35 errores y mantuvo 15 warnings; baseline de la base continúa en 37 errores y 15 warnings. La corrección incremental quitó dos errores JSX.
- `npm test` existe y cubre cinco casos unitarios de helpers puros; no hay integración/E2E. `Tunero 2` está activo pero su esquema no es compatible con Turnly y tiene permisos que requieren revisión; no usarlo aún para validar RLS. No ejecutar migraciones, cambios de RLS ni escrituras en la base activa.

## Reglas de evidencia

Etiquetar cada afirmación como **confirmada**, **inferida** o **pendiente de verificar** cuando corresponda. Nunca guardar secretos, tokens, variables de entorno ni datos personales reales. No afirmar que una prueba pasó sin leer su resultado real. Si el bloqueo es de entorno, continuar solo con trabajo estático/documental seguro.


## Seguimiento más reciente — 2026-10-27

- PR #11 sigue abierto en borrador. El último run observado antes del fix incremental es [40502014733](https://github.com/Vale-G/turnos-saas/actions/runs/40502014733): build aprobado, lint fallido (35 errores, 15 warnings), baseline de lint fallido y auditoría de dependencias informativa.
- La auditoría reportó 20 vulnerabilidades (1 baja, 6 moderadas, 12 altas, 1 crítica) y avisos de Next.js. No se actualizaron dependencias sin regenerar `package-lock.json` y probar compatibilidad.
- Fix de lint en curso en `app/servicios/page.tsx`: tipos explícitos para servicio/negocio y guard previo al guardado. Revisar el siguiente run de CI antes de afirmar el resultado.
- No hay suite de tests ni entorno aislado Supabase. Los riesgos P0 de acceso público a turnos/campos privados y P1 de pagos/RLS continúan sin mitigación.


QA independiente: se solicitó una ejecución inmediata después del cambio; el informe de esa ejecución es asíncrono y todavía no se debe tratar como aprobado.


- Fix incremental nuevo en `app/informes/page.tsx` (commit `d8b9a3f208276c1f7a2e5b8bd38e3629d9ee784e`): tipado de negocio/filas de informes y captura de ID local para consultas; validación de CI pendiente. Mantener el estado global como no aprobado hasta leer el run.


- En `app/informes/page.tsx`, el run 40504213203 detectó una regresión de build: las relaciones Supabase `servicio`/`staff` llegan como arrays. Corregido en commit `d06bfd54987f2d5a4b05606a529d04fc9b38c26f` para admitir objeto o array y usar el primer registro. El siguiente run debe confirmar que build vuelve a pasar.


- Run [40504440927](https://github.com/Vale-G/turnos-saas/actions/runs/40504440927) confirmó build aprobado tras el fix `d06bfd54987f2d5a4b05606a529d04fc9b38c26f`; lint sigue fallando con 30 errores/15 warnings; baseline 37 errores/15 warnings. No marcar CI global como aprobada.


## Seguimiento — 2026-10-28

- Fix incremental en `app/bloqueos/page.tsx`, commit `aaaf6e9be257ff546c10be42f8bd0804cf9f8bf6`: tipos explícitos para negocio/staff/bloqueos, relación staff objeto/array y guard de negocio antes de insertar. CI posterior pendiente de comprobación.
- PR #11 sigue draft y sin merge. Rama base `codex/revisar-informes-de-turnos-cancelados` (SHA `07bd2ee75b16e91a3d31f63b60cf7d8796d614cf`); producción verificada previamente en `bc234fb0b8c981935602168ca0b6982d24d0956f`.
- El Día 3 de contención de lectura pública sigue bloqueado: no existe instancia Supabase de prueba confirmada. No tocar RLS ni producción. El P0 continúa abierto.


### Estado confirmado — 2026-10-28

- Run [40683854423](https://github.com/Vale-G/turnos-saas/actions/runs/40683854423): instalación aprobada, build aprobado, lint fallido con 27 errores/15 warnings; baseline exacto 37 errores/15 warnings. Fix de `app/bloqueos/page.tsx` redujo tres errores.
- Auditoría de dependencias: 20 vulnerabilidades (1 baja, 6 moderadas, 12 altas, 1 crítica); actualización pendiente, sin cambios de lockfile.
- QA independiente invocado; la última consulta seguía `in_progress`, sin resultado final todavía.
- P0 de lectura pública/RLS continúa abierto por falta de instancia Supabase aislada. No modificar producción ni la base activa.


### QA y corrección posterior — 2026-10-28

- QA del commit `aaaf6e9be257ff546c10be42f8bd0804cf9f8bf6` concluyó **NO APROBADO**; reportó build aprobado, lint 27 errores/15 warnings y ausencia de pruebas funcionales. Además identificó que no se validaba fin > inicio y que el borrado no comprobaba errores.
- Se corrigió `app/bloqueos/page.tsx` para validar el rango y comprobar el resultado de eliminación. Se extrajeron helpers puros a `lib/bloqueos-helpers.mjs` con declaraciones TS y se agregaron pruebas Node nativas en `tests/bloqueos-helpers.test.mjs`.
- `package.json` ahora define `npm test`; `.github/workflows/ci.yml` incorpora un job unitario separado. El resultado de CI y el re-QA de esta corrección aún deben comprobarse.
- Los riesgos P0 de RLS/lectura pública y las 20 vulnerabilidades de dependencias siguen abiertos; no tocar producción ni la base activa.


### Resultado final de CI conocido — 2026-10-28

- Run [40684537949](https://github.com/Vale-G/turnos-saas/actions/runs/40684537949), head `2e10b20ab6efe8173d70a517fd9e7e08ba97793a`: build aprobado, 5/5 tests unitarios aprobados, lint fallido con 27 errores/15 warnings; baseline 37 errores/15 warnings; 20 vulnerabilidades (1 crítica).
- La suite Node nativa cubre helpers de rango horario y forma de relación staff; no cubre integración con Supabase ni aislamiento RLS.
- La segunda ejecución de QA fue solicitada; resultado final pendiente. P0 de lectura pública continúa abierto por falta de entorno aislado.


## Seguimiento — 2026-10-29 — Día 4, puerta P0 todavía bloqueada

- Rama estable GitHub: `codex/revisar-informes-de-turnos-cancelados` @ `07bd2ee75b16e91a3d31f63b60cf7d8796d614cf`. Producción Vercel observada: deployment `READY` en `bc234fb0b8c981935602168ca0b6982d24d0956f`; no hacer merge/deploy ni alterar la rama estable.
- PR #11 sigue en borrador. Head `88d146a80c7bcef89632bae2e00539ddea458a3b`; CI run [40779968499](https://github.com/Vale-G/turnos-saas/actions/runs/40779968499): `npm ci` aprobado, `npm test` 5/5 aprobado, `npm run build` aprobado, lint fallido con 27 errores/15 warnings frente a baseline de 37/15; auditoría informativa reporta 20 vulnerabilidades (1 crítica). CI global no aprobada.
- Revisión estática de `app/reservar/[slug]/page.tsx` en la rama estable confirma que el navegador usa `negocio.select('*')`, consulta `turno.select('hora')` para disponibilidad e inserta directamente en `turno`. El riesgo P0 no está contenido.
- `Tunero 2` está `ACTIVE_HEALTHY`, pero sus tablas (`negocios`, `perfiles`, `turnos`, `lista_negra`) no corresponden al esquema que usa Turnly (`negocio`, `turno`, `servicio`, `staff`, `bloqueo`, `bloquehorario`). La herramienta no devolvió migraciones registradas. Además, `public.rls_auto_enable()` es `SECURITY DEFINER` y puede ejecutarse por `anon` y `authenticated`; no se ejecutó ni se modificó.
- Decisión técnica: no implementar una migración o cambio RLS hasta localizar una fuente de verdad verificable del esquema y preparar una estrategia de pruebas aislada. No hay código de runtime modificado en esta jornada.
- Próximo paso: obtener/confirmar esquema SQL versionado compatible; diseñar el endpoint de perfil público con allowlist y la creación de reserva server-side; después preparar migración revisable, pruebas anon/propietario A/propietario B y concurrencia. QA de la documentación de hoy se solicita al equipo independiente.


### Resultado final del run documental 40862792874

- Build: aprobado.
- Pruebas unitarias: 5/5 aprobadas.
- ESLint: fallido, 27 errores y 15 warnings.
- Baseline 37 errores/15 warnings y auditoría de 20 vulnerabilidades proceden del run PR [40779968499](https://github.com/Vale-G/turnos-saas/actions/runs/40779968499); en el run de push los jobs informativos se omitieron.
- No hay cambios de runtime ni pruebas funcionales nuevas. El P0 permanece abierto.


## Seguimiento — 2026-10-29 — trabajo técnico en reservas

- La rama estable sigue en `07bd2ee75b16e91a3d31f63b60cf7d8796d614cf`; producción Vercel permanece en `bc234fb0b8c981935602168ca0b6982d24d0956f`. PR #11 continúa como borrador.
- Se implementó en rama de trabajo el helper `lib/reserva-disponibilidad.mjs` y su declaración `.d.mts`, ocho tests en `tests/reserva-disponibilidad.test.mjs` y la integración en `app/reservar/[slug]/page.tsx`. Commit de integración `a1d4a70b8f3e42074d3e001e6b6bda8137d82cae`.
- Evita mostrar intervalos incompletos, solapamientos con bloqueos parciales y bucles con duración no positiva. No es protección server-side: la app sigue consultando turnos y creando reservas desde el navegador, y no conoce la duración de turnos existentes.
- Consultar `docs/TESTING.md` para pruebas y evidencia de CI; `docs/CHANGELOG.md` para cambios. No fusionar ni desplegar hasta revisión y aprobación. P0 de lectura pública/RLS sigue abierto.


## Seguimiento — 2026-10-30 — auditoría Día 5 y respuesta a QA

- Producción: rama estable `codex/revisar-informes-de-turnos-cancelados` @ `07bd2ee75b16e91a3d31f63b60cf7d8796d614cf`; Vercel producción READY @ `bc234fb0b8c981935602168ca0b6982d24d0956f`. No tocar.
- Trabajo en PR #11 draft, rama `codex/ci-automatico-lint-build`: corrección de duración real de turnos en helper de disponibilidad y fallo cerrado ante datos inválidos/errores de consulta. Ver `docs/TESTING.md` y `docs/CHANGELOG.md`.
- Auditoría de producción (solo metadatos) en `docs/SECURITY.md`: P0 de SELECT/INSERT público persiste; tres funciones SECURITY DEFINER ejecutables por anon/auth; grants amplios. No hubo cambios RLS ni SQL de escritura.
- El cálculo UI **no** garantiza validación transaccional, no evita reservas concurrentes y no resuelve exposición pública de datos. No desplegar ni fusionar. Verificar CI y solicitar re-QA independiente.


### Evidencia CI — 2026-10-30

- Código de reservas probado en `97fb8b96804b8788e225a36ddc66c80bb6acfd90`: [run 41048104243](https://github.com/Vale-G/turnos-saas/actions/runs/41048104243), build aprobado, tests 17/17 aprobados, lint **fallido** 26 errores/15 warnings; auditoría 20 vulnerabilidades. No significa seguridad aprobada.
- Ver `docs/SECURITY.md` para la auditoría de metadatos del Día 5 y `docs/TESTING.md` para limitaciones. Pendiente re-QA y P0 de acceso público/RLS; PR #11 draft, producción intacta.


## Estado verificado — 2026-12-01

### Fuente de verdad y release

- Rama estable indicada para producción: `codex/revisar-informes-de-turnos-cancelados` @ `07bd2ee75b16e91a3d31f63b60cf7d8796d614cf`. No se modificó.
- Deployment de producción Vercel observado: `READY` en `bc234fb0b8c981935602168ca0b6982d24d0956f`. No coincide con la punta actual de la rama; no asumir que los commits posteriores estén desplegados.
- PR #31 sigue abierto y en borrador. Rama `codex/turnly-release-qa-gates`, HEAD `553ff2161397215dd563f0acde0a9357389b3a42`, base PR #30 @ `d1d73b58960c63eb5605f7a6e0a39bce4fc72778`.
- Preview de PR #31 está `READY` en el commit `553ff216`; esto no acredita aislamiento de Supabase/Auth ni E2E remoto.

### CI y QA del HEAD anterior

- GitHub Actions [run 46274850257](https://github.com/Vale-G/turnos-saas/actions/runs/46274850257): cinco jobs `success`; `npm test` 109/109, concurrencia PostgreSQL 17, TypeScript/build, HTTP loopback, Chromium, ESLint y auditoría npm con 0 vulnerabilidades.
- Los logs muestran advertencias `EBADENGINE`: CI usa Node 22 y `@humanfs/core`, `@humanfs/node` y `@humanfs/types` declaran Node >=24. No falló el run; compatibilidad pendiente de alinear.
- La QA independiente del 30/11 sobre `553ff216` NO APROBÓ la candidata para producción: halló revocación incompleta de empleados, posible doble liquidación de seña/saldo y falta de cobertura CI del flujo de asignaciones.

### Corrección aislada en curso

- Rama nueva: `codex/fix-staff-revocation-20261201`, creada desde el HEAD de PR #31 (`553ff216`) porque el defecto está en la candidata y no existe en la rama estable. No modifica la rama estable.
- Migración aditiva: `supabase/migrations/20261201000100_staff_assignment_revocation.sql`, commit `f30564929bb39ecb411e64b1e44abc8de3942bb6`. Al revocar o reemplazar un profesional, elimina el rol `staff` anterior solo cuando ya no conserva otra asignación en el negocio; preserva roles owner/admin.
- Regresión: `tests/database-security.test.mjs`, commit `0cc48cd4fa97e73c4cf64eb8cafc30b2bd639245`. Carga la migración de asignaciones y cubre revocación parcial, revocación final y reemplazo de empleado.
- CI y QA de esta rama todavía pendientes. No se aplicó ninguna migración remota ni se hicieron escrituras en Supabase.

### Bloqueos que siguen abiertos

- P0 de aislamiento real de Preview/Supabase/Auth y E2E remoto: no acreditado.
- P1 de doble liquidación: `turnly_apply_booking_payment` todavía debe impedir un segundo ID de pago aprobado para la misma seña/saldo y cubrir creación concurrente de preferencias.
- P1 de respaldo: `scripts/backup-qa.py` solo comprueba `pg_dump`; faltan preflight de `psql` y `pg_restore`.
- No fusionar, desplegar ni ejecutar migraciones remotas. Consultar [Seguridad](SECURITY.md), [Base de datos/RLS](DATABASE_AND_RLS.md), [Pagos](PAYMENTS.md), [Pruebas](TESTING.md) y [Roadmap](ROADMAP.md).


## Revalidación — 2026-12-01

- PR #32 draft: [fix: revoke staff tenant access after final assignment](https://github.com/Vale-G/turnos-saas/pull/32). Rama `codex/fix-staff-revocation-20261201`, base PR #31 @ `553ff2161397215dd563f0acde0a9357389b3a42`. HEAD probado `ea18f646161ec17bb3cb7d4de9284e4026ebb9b2`.
- El primer run [46637449691](https://github.com/Vale-G/turnos-saas/actions/runs/46637449691) falló en pruebas por un error del fixture de prueba: la migración de asignaciones se cargaba en todos los tests y duplicaba restricciones/cambiaba permisos esperados. Se aisló la carga en `staffAssignmentDatabase()`; no se relajaron controles.
- Revalidación [46637839948](https://github.com/Vale-G/turnos-saas/actions/runs/46637839948): cinco jobs `success`; `npm test` 110/110; concurrencia PostgreSQL 17; ESLint; TypeScript/build; HTTP loopback y Chromium.
- El job informativo de `npm audit` terminó, pero reportó **1 vulnerabilidad crítica**: `cross-spawn@7.0.6` (transitiva de ESLint, dev-only), GHSA-ghv9-86vm-4v8m; hay fix disponible. No se actualizó el lockfile. Siguen advertencias EBADENGINE porque Node 22 ejecuta paquetes que declaran Node >=24.
- Los Preview Vercel `turnos-saas` y `bookit-global-test` fallaron intencionalmente en `assertPreviewIsolation`: solo se permite la rama candidata de QA. No se cambió la allowlist ni se habilitó un Preview para esta rama.
- La regresión PGlite valida revocación parcial/final y reemplazo. No limpia roles huérfanos preexistentes ni demuestra concurrencia real de asignaciones; requiere auditoría de solo lectura sobre una restauración privada.
- Estado global: el P1 de staff tiene una corrección candidata con CI verde; QA remota no aprobada. P1 de doble liquidación, aislamiento Supabase/Auth/E2E y preflight de respaldo siguen abiertos.


## Seguimiento más reciente — 2026-12-02

- PR #32 sigue abierto y en borrador: rama codex/fix-staff-revocation-20261201 @ 0d67c9beec62fe918ea2e26a1747d9a64dd622f3, base codex/turnly-release-qa-gates @ 553ff2161397215dd563f0acde0a9357389b3a42.
- CI del HEAD #32: run 46638521152, cinco jobs success; 110/110 unitarias, lint, TypeScript/build, HTTP loopback y Chromium aprobados. El audit informativo reportó una crítica cross-spawn@7.0.6; CI Node 22 mantiene advertencias EBADENGINE para paquetes que declaran Node >=24.
- QA independiente encontró dos huecos concretos en el cambio de staff: SELECT RLS directo después de revocación y concurrencia de revocaciones simultáneas. No considerarlo aprobado por el test anterior.
- Vercel: el Preview del HEAD #32 termina en ERROR; la protección assertPreviewIsolation debe permanecer. Producción sigue registrada READY en bc234fb, sin deployment nuevo realizado.
- Rama de seguimiento creada desde el HEAD de PR #32: codex/qa-staff-rls-concurrency-20261202. Añade regresión SELECT para negocio, servicio, staff, turno y concurrencia PG17 de dos revocaciones finales. CI y re-QA pendientes.
- P0 de aislamiento Supabase/Auth/E2E, P1 de doble liquidación y P1 de restauración PG17 siguen abiertos. No iniciar Día 11 ni fusionar/desplegar.


## Estado verificado — 2026-12-02 (actualización posterior al QA)

- PR #33, borrador: https://github.com/Vale-G/turnos-saas/pull/33. Rama codex/qa-staff-rls-concurrency-20261202 @ a0c4d30e6a1e904f2c941403472dea494f9e9ad1, base codex/fix-staff-revocation-20261201 @ 0d67c9beec62fe918ea2e26a1747d9a64dd622f3.
- CI run 46872793353: cinco jobs success; 110/110 pruebas unitarias, ESLint, Next build, HTTP loopback, Chromium y PostgreSQL 17. El log contiene “Native staff revocation concurrency PASS”. Baseline ESLint sobre 0d67c9 también aprobó.
- npm audit informativo: 2 vulnerabilidades (1 high, 1 critical); high en minimatch (GHSA-cf2h-pxjq-68xw) y critical en cross-spawn (GHSA-ghv9-86vm-4v8m). No se actualizaron dependencias. Node 22.23.5 genera EBADENGINE para paquetes que requieren >=24.
- Vercel Preview de ambos proyectos falla intencionalmente en lib/preview-isolation.ts:38: “Preview requiere la rama Git candidata de QA.” No retirar esta protección.
- Supabase, solo metadatos: el ref registrado como producción akpwhsizquuhhlwincqs figura INACTIVE. Tunero 2 (hwrlimcunbenxsvfbklr) está ACTIVE_HEALTHY, tiene RLS en las tablas Turnly, pero también datos (1 negocio, 1 servicio, 1 staff, 2 turnos), tablas legacy plurales y un ledger de 11 migraciones que no incluye las migraciones posteriores del repo, incluida staff_assignments/staff_assignment_revocation. No usar para escrituras ni E2E hasta confirmar que es descartable y reconciliar migraciones.
- El otro proyecto Supabase activo consultado contiene tablas de OmniFix, no de Turnly. No se identificó un sandbox Turnly limpio, vacío y completamente migrado.
- Resultado: cobertura local/CI de la corrección de staff aprobada; comportamiento remoto Auth/RLS y release siguen NO aprobados. P0 Supabase/Preview/E2E, P1 doble liquidación y P1 restauración continúan abiertos. No iniciar Día 11.


## Estado verificado — 2026-12-23 (`codex/qa-hardening-20261223`)

- Rama nueva creada desde `codex/qa-docs-refresh-20261204` (`ce37403209`). `main` (`a226534d`), rama estable (`07bd2ee75b`) y producción no fueron modificadas. Sin merge ni deploy.
- **P1 doble liquidación (código y SQL listos):** nueva migración aditiva `supabase/migrations/20261223000100_prevent_double_settlement.sql` (`turnly_private.booking_payment` con unicidad por `payment_id` y un único `approved` por `(turno_id, kind)`), guard de concurrencia en `app/api/sena/route.ts`, regresión PGlite en `tests/database-security.test.mjs` y prueba concurrente en PostgreSQL 17 en `tests/native-concurrency.sh`.
- **P1 preflight de respaldo:** `scripts/backup-qa.py` ahora exige `pg_dump`, `psql` y `pg_restore` versión 17 en `PATH` (`verify_tools()`), cubierto por `tests/backup-qa-preflight.test.mjs`.
- **P0 preparación de Supabase QA limpio:** `scripts/qa-migration-plan.sh` mantiene intacto el modo de 11 migraciones (`--sql`/`--checksums`/`--versions`) y agrega `--post-qa-*` (2 migraciones) y `--full-*` (23 migraciones, excluyendo el lockdown legacy de `Tunero 2`). Runbook completo y tabla de consolidación de PRs en `docs/qa-release/supabase-qa-bootstrap.md`.
- **Dependencias:** overrides acotados en `package.json` (`cross-spawn@7.1.2`, `minimatch@11.0.22` en `@typescript-eslint/typescript-estree`, `semver@6.3.2` y `semver@7.8.6`) → `npm audit` reporta **0 vulnerabilidades** (`critical=0, high=0, moderate=0, low=0`). Se mantiene `@humanfs/node@0.17.0` sin degradar (warnings `EBADENGINE` bajo Node `22.23.5`).
- **Verificación local ejecutada:**
  - `npm test`: **112/112** pruebas en verde (111 en la corrida completa + `tests/backup-qa-preflight.test.mjs` corregido y reejecutado).
  - `npm run lint` y `npm run typecheck`: aprobados sin errores.
  - `npm run build` (con env sintético de CI): aprobado; canary de `SUPABASE_SERVICE_ROLE_KEY` ausente en `.next/static`.
  - PostgreSQL 17.12 en Docker: `tests/native-concurrency.sh` aprobado (incluye `Native booking payment concurrency PASS: only one distinct payment ID settled the booking`), `tests/release-manifest.sh` aprobado (11 migraciones, permisos y restauración sintética), y cadena completa `--full-sql` (23 migraciones en una sola transacción) aprobada sobre `tests/fixtures/schema.sql`.
- **Bloqueos externos que siguen abiertos:** proyecto Supabase QA nuevo y vacío (DDL base + `project_ref` + actualizar allowlists en `lib/preview-isolation.ts` y `scripts/backup-qa.py`), validación Auth/RLS remota con 2 comercios, Sandbox real de Mercado Pago (pagos/webhooks/suscripciones/OAuth), verificación real de proveedor de correo, restauración de backup remoto y decisiones comerciales/legales (precios, límites, términos y privacidad).

