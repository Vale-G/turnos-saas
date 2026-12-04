# Roadmap técnico y puertas de salida


## Estado vigente de puertas — 2026-12-04

- PR #33: regresión sintética de revocación staff aprobada por CI [46873872886](https://github.com/Vale-G/turnos-saas/actions/runs/46873872886), HEAD `c7efaf8739c11c58aed23d5adee363e7f7e0a007`; 5/5 jobs success y QA reporta 110/110 unitarias. No equivale a release aprobado.
- P0 abierto: Supabase QA compatible/aislado y pruebas remotas Auth/RLS anon, propietario A y propietario B.
- P1 abierto: impedir doble liquidación para IDs de pago distintos y preferencias concurrentes; validar backup/restauración en copia privada PostgreSQL 17.
- Vercel Preview de PR #33 permanece bloqueado por `assertPreviewIsolation`; mantener fail-closed.
- PR #11 sigue draft; último run observado 42607962688 (2026-11-09) falló ESLint con 26 errores/15 warnings frente a baseline 37/15.
- No iniciar Día 11/12 ni declarar GO hasta cerrar P0/P1 y completar QA remota aislada.


El orden es deliberado: no avanzar a funciones nuevas mientras el riesgo crítico de reservas/datos siga abierto.

## Prioridad inmediata

1. **P0 — contención pública:** perfil de negocio con campos permitidos, disponibilidad sin filas privadas y creación de reservas validada.
2. **P0/P1 — RLS multiempresa:** comprobar propiedad de negocio en lectura/escritura y funciones privilegiadas.
3. **CI:** mantener lint y build como controles independientes; corregir deuda de lint incrementalmente sin desactivar reglas.
4. **Pagos:** validar señas, checkout, webhooks e idempotencia con sandbox/mocks.
5. **QA:** incorporar tests unitarios de lógica pura, integración de endpoints y E2E críticos cuando exista entorno aislado.
6. **Confiabilidad:** investigar las vulnerabilidades de dependencias de forma acotada; no usar `npm audit fix --force`.

## Bloqueos actuales

- Existe un proyecto Supabase de prueba (`Tunero 2`), pero no es un sandbox compatible todavía: su esquema difiere del que usa la aplicación y sus permisos requieren revisión antes de cargar fixtures.
- No se encontró en el repo la fuente SQL de las policies actuales.
- CI actual (run [40779968499](https://github.com/Vale-G/turnos-saas/actions/runs/40779968499)): build aprobado, pruebas unitarias 5/5 aprobadas, lint fallido con 27 errores/15 warnings; baseline de la rama base 37/15. La CI global sigue fallida.
- Existe `npm test` con cinco pruebas unitarias de helpers puros; integración/E2E y flujos críticos aún no están probados.
- La referencia desplegada en producción (`bc234fb`) difiere de la punta de la rama estable observada (`07bd2ee`).

## Puerta de salida para P0

No considerar el riesgo contenido hasta demostrar, con evidencia reproducible, que anon no puede leer turnos privados ni campos sensibles, que una reserva válida sigue funcionando, que hay aislamiento entre negocios y que las reservas concurrentes no generan solapamientos. No fusionar ni desplegar sin revisión y aprobación explícitas.


## Actualización de prioridad — 2026-10-27

- **Urgente, antes de funciones nuevas:** preparar una actualización controlada de `next` y `eslint-config-next`. La auditoría de [run 40503354300](https://github.com/Vale-G/turnos-saas/actions/runs/40503354300) reportó 20 vulnerabilidades (incluida una crítica); el proyecto declara Next.js 16.1.6.
- La advisory oficial [GHSA-2464-fhr4-w9xw](https://github.com/vercel/next.js/security/advisories/GHSA-2464-fhr4-w9xw) confirma el parche desde 16.4.1; el release estable observado es [16.4.3](https://github.com/vercel/next.js/releases). Regenerar el lockfile y probar compatibilidad en rama aislada antes de considerar mitigado el riesgo.
- El run 40503354300 compiló, pero lint sigue fallando con 32 errores y 15 warnings; baseline exacto tiene 37 errores y 15 warnings. No aprobar ni fusionar el PR.


## Seguimiento — 2026-10-29 (Día 4)

**Estado: BLOQUEADO por la puerta P0; no avanzar a funciones posteriores.**

- Confirmado en código estable: `app/reservar/[slug]/page.tsx` lee el negocio con `select('*')`, consulta turnos desde el navegador y crea turnos con una inserción directa a Supabase.
- Confirmado en Vercel: deployment de producción `READY` en `bc234fb0b8c981935602168ca0b6982d24d0956f`; la rama estable está en `07bd2ee75b16e91a3d31f63b60cf7d8796d614cf`. No son el mismo commit.
- `Tunero 2` no sirve aún para pruebas funcionales: el esquema es incompatible y `rls_auto_enable()` es una función `SECURITY DEFINER` ejecutable por roles públicos.
- Trabajo seguro realizado: inspección estática, comparación de esquemas, comprobación de CI y actualización de evidencia; sin cambios de runtime, migraciones ni escrituras.
- Requisito para desbloquear: una fuente de verdad verificable del esquema de Turnly (migraciones SQL versionadas o exportación revisada, sin secretos) y un entorno aislado compatible.
- No se considera contenida la exposición pública de reservas/tokens ni aprobado el sprint.


### CI del commit documental — 2026-10-29

- Commit examinado: `d9f32322e14a4b3412d3e8f4df166fc653c08993`; run [40862792874](https://github.com/Vale-G/turnos-saas/actions/runs/40862792874).
- Build aprobado; tests 5/5 aprobados; lint fallido con 27 errores/15 warnings.
- Los jobs informativos de baseline y auditoría se omitieron por ser un evento push. El último baseline/audit de PR es run [40779968499](https://github.com/Vale-G/turnos-saas/actions/runs/40779968499): base 37 errores/15 warnings; 20 vulnerabilidades.
- No se cierra la puerta P0 ni se declara QA aprobado.


## Puertas vigentes — 2026-12-01

No avanzar a nuevas funciones ni cerrar el sprint como validado mientras sigan abiertas estas condiciones:

1. **P0 — Preview y datos:** acreditar que el Preview de PR #31 usa exclusivamente Supabase QA compatible; después validar Auth y flujos E2E con datos ficticios.
2. **P1 — empleados:** corregir revocación/reemplazo de asignaciones y demostrar que la cuenta anterior pierde lecturas del tenant. La migración candidata está en `codex/fix-staff-revocation-20261201`; CI/QA pendientes.
3. **P1 — pagos:** impedir dos IDs de pago aprobados para la misma seña/saldo y probar preferencias concurrentes.
4. **P1 operativo — respaldo:** validar `pg_dump`, `psql` y `pg_restore` en PostgreSQL 17 y demostrar restauración real sobre copia privada.
5. **Runtime CI:** resolver la advertencia de dependencias que requieren Node >=24 frente al runner Node 22 mediante cambio controlado y compatible con Vercel.

La CI del HEAD previo [46274850257](https://github.com/Vale-G/turnos-saas/actions/runs/46274850257) pasó; no sustituye estas puertas ni la QA independiente.


## Seguimiento de puertas — 2026-12-01

- P1 de revocación de staff: corrección candidata en PR #32; [CI 46637839948](https://github.com/Vale-G/turnos-saas/actions/runs/46637839948) pasó 110/110 pruebas y cinco jobs. Pendiente re-QA independiente sobre el HEAD final y auditoría de roles huérfanos en restauración privada.
- P1 de pagos: sigue abierto el rechazo de un segundo ID para la misma seña/saldo; no se cambió.
- P0 Preview/Auth: Vercel bloqueó PR #32 por `assertPreviewIsolation`, como corresponde a una rama no autorizada. No retirar la guardia; se necesita validar en la rama candidata con configuración Supabase QA confirmada.
- Dependencias: `npm audit` detectó 1 crítica `cross-spawn@7.0.6` (dev transitiva de ESLint; fix disponible). No actualizar a ciegas.
- Runtime CI: Node 22 sigue generando EBADENGINE para paquetes que requieren Node >=24.


## Seguimiento de puertas — 2026-12-02

- P1 staff: PR #32 mantiene la corrección candidata de revocación. QA encontró cobertura insuficiente: faltaban SELECT RLS directos tras revocación y concurrencia de revocaciones sobre PostgreSQL real.
- Trabajo de hoy: rama codex/qa-staff-rls-concurrency-20261202, derivada del HEAD 0d67c9beec62fe918ea2e26a1747d9a64dd622f3 de PR #32 (no de producción porque el defecto está en esa candidata). Se amplían regresiones PGlite y PostgreSQL 17 sintético. CI y re-QA independiente quedan pendientes del nuevo HEAD.
- P0 Preview/Auth: sigue abierto. Los Preview de la rama de corrección están bloqueados por assertPreviewIsolation; no quitar la protección ni habilitar una rama no autorizada.
- P1 pagos: doble liquidación de una misma seña/saldo con IDs distintos y creación concurrente de preferencias siguen sin corregir.
- P1 respaldo: falta preflight real de pg_dump, psql y pg_restore y restauración verificada en copia privada.
- Runtime/dependencias: CI del HEAD anterior pasó, pero se reportó una vulnerabilidad crítica transitiva en cross-spawn y advertencias EBADENGINE (Node 22 frente a paquetes que declaran >=24). Sin actualización automática.
- No iniciar funciones del Día 11 ni declarar GO de release hasta cerrar P0/P1 y completar QA remota aislada.


## Actualización de entorno y QA — 2026-12-02

- P1 staff: la cobertura añadida en PR #33 pasó CI sintética (110/110, lint, build, HTTP, Chromium y PG17; run 46872793353). El test concurrente confirma que dos revocaciones finales no dejan rol staff ni acceso al negocio. Falta re-QA remoto; no es aprobación de release.
- Supabase: no hay un sandbox Turnly limpio y completamente migrado verificado. Tunero 2 tiene las tablas principales con RLS, pero contiene 1 negocio, 1 servicio, 1 staff y 2 turnos; mantiene tablas legacy y su historial no incluye las migraciones posteriores del repo. Tratarlo como data-bearing y no ejecutar escrituras, migraciones ni E2E. El ref registrado como producción figura INACTIVE. El proyecto secundario activo es de OmniFix.
- Vercel: ambos Preview del PR #33 fallan en assertPreviewIsolation porque la rama no está autorizada como candidata. Mantener fail-closed; la autorización de rama y la designación de Supabase QA requieren intervención del PM.
- P1 pagos: doble liquidación y preferencias concurrentes siguen abiertas. P1 backup: falta preflight/restauración PG17 en copia privada.
- No iniciar Día 11 hasta cerrar P0/P1 y conseguir un entorno remoto aislado y autorizado.
