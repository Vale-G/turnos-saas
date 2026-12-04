# Pruebas y validaciones


## Estado vigente de CI y QA — 2026-12-04

- PR #33, HEAD `c7efaf8739c11c58aed23d5adee363e7f7e0a007`: [run 46873872886](https://github.com/Vale-G/turnos-saas/actions/runs/46873872886), completed/success, 5/5 jobs. Jobs verificados: ESLint, baseline, unitarias con PostgreSQL 17, build con HTTP/Chromium y auditoría informativa. QA asociado reporta 110/110 unitarias aprobadas.
- Este resultado cubre regresiones sintéticas de revocación staff; no acredita Supabase Auth/RLS remoto, aislamiento multiempresa remoto ni release.
- Vercel Preview de #33: ERROR por `assertPreviewIsolation` en `lib/preview-isolation.ts:38`; protección intencional, no desactivarla.
- PR #11: último run observado 42607962688 (2026-11-09), ESLint failure (26 errores/15 warnings; baseline 37/15), build y unitarias success. Es evidencia histórica, no ejecución del 04/12.
- Pendiente: Supabase QA aislado, pagos/idempotencia con IDs distintos y concurrencia, backup/restauración PostgreSQL 17. No ejecutar migraciones ni escrituras en proyectos reales.


## Comandos disponibles

En la raíz del repositorio:

- `npm ci`: instala las dependencias usando `package-lock.json`.
- `npm run lint`: ejecuta ESLint.
- `npm run build`: intenta compilar la aplicación Next.js para producción.
- `npm audit --json`: inspecciona vulnerabilidades declaradas para el lockfile; no actualiza paquetes.

Estado al 2026-10-29: `package.json` declara `npm test` con Node `node:test`; hay cinco pruebas unitarias de helpers puros. No hay suite de integración ni E2E, y las pruebas de RLS están bloqueadas por falta de un sandbox compatible.

## Automatización de CI

El workflow [CI - Lint y build](../.github/workflows/ci.yml) se ejecuta en pushes a ramas `codex/**`, en pull requests dirigidos a `codex/revisar-informes-de-turnos-cancelados` y manualmente desde GitHub Actions.

- Lint y build son jobs independientes; un fallo de ESLint no omite la compilación.
- El job de build usa valores ficticios apuntando a localhost solo para inicializar el cliente público durante prerender. No utiliza credenciales reales ni debe desplegar artefactos.
- En pull requests se ejecuta un baseline informativo de ESLint sobre el SHA base exacto.
- En pull requests también se ejecuta `npm audit --json` como diagnóstico informativo; no actualiza dependencias y no oculta el fallo del job ESLint.

## Evidencia de CI

### Antes de separar los jobs

- Commit: `f871b0553352dbc0fee8cb2733964d8f0c2b86e8`.
- Ejecución: [run 40411983369](https://github.com/Vale-G/turnos-saas/actions/runs/40411983369).
- `npm ci`: aprobado.
- `npm run lint`: fallido, 37 errores y 15 warnings.
- `npm run build`: omitido porque lint falló en el mismo job.
- Instalación informó 20 vulnerabilidades (1 baja, 6 moderadas, 12 altas y 1 crítica). El detalle por paquete está pendiente de la nueva tarea de auditoría.

### Jobs independientes y placeholders locales

- Commit: `06e751192e6438b7c28ffb884a29fd6129e6173e`.
- Ejecución: [run 40500358257](https://github.com/Vale-G/turnos-saas/actions/runs/40500358257).
- `npm ci`: aprobado en ambos jobs.
- `npm run lint`: fallido con 37 errores y 15 warnings.
- `npm run build`: aprobado con placeholders públicos ficticios de localhost; no se usaron credenciales reales.

### Baseline exacto de la rama base

- Ejecución: [run 40500691882](https://github.com/Vale-G/turnos-saas/actions/runs/40500691882).
- SHA base exacto: `07bd2ee75b16e91a3d31f63b60cf7d8796d614cf`.
- **Base: 37 errores y 15 warnings. PR antes del fix: 37 errores y 15 warnings.** La deuda de lint inicial ya estaba en la base.

### Limpieza incremental de lint

- Fix: commit `20485a0fe924d71a292fcc9d8bf1e0cb160a096f`, archivo `app/terminos/page.tsx`.
- Cambio: escapar dos comillas en el texto JSX con `&quot;`, sin alterar texto visible ni lógica.
- Validación: [run 40501240344](https://github.com/Vale-G/turnos-saas/actions/runs/40501240344).
- `npm ci`: aprobado en los tres jobs.
- `npm run build`: aprobado.
- `npm run lint` en el PR: 35 errores y 15 warnings.
- Baseline en la base exacta: 37 errores y 15 warnings.
- Repetición del head documental: [run 40501476049](https://github.com/Vale-G/turnos-saas/actions/runs/40501476049), mismo resultado.
- Resultado: el fix quitó dos errores JSX y no agregó errores nuevos.

### Auditoría detallada de dependencias

La tarea informativa de `npm audit --json` se acaba de agregar al workflow para identificar paquetes, severidad, rangos afectados y disponibilidad de corrección. El primer reporte queda pendiente. No ejecutar `npm audit fix --force` ni actualizar dependencias a ciegas.

## Limitaciones y estrategia de QA

- Lint y build no reemplazan las pruebas funcionales de reservas, permisos/RLS, pagos y webhooks.
- No usar credenciales, pagos ni datos reales para probar. Los tests de integración requieren mocks, sandbox y un entorno de Supabase aislado.
- No ejecutar migraciones ni pruebas de escritura contra la base activa.
- Registrar por commit el comando, resultado, vínculo al run y cualquier bloqueo.

## Prioridad de pruebas pendientes

1. Lectura anónima: no revelar filas de `turno` ni campos privados de `negocio`.
2. RLS multiempresa: propietario A no lee ni administra datos de negocio B.
3. Reserva pública: validar servicio, staff, horarios, bloqueos y solapamientos; cubrir concurrencia.
4. Pagos/señas: importe, moneda, referencia, estado, firma e idempotencia.
5. Suscripciones: plan permitido, pago confirmado, trial vigente/vencido y errores.
6. Notificaciones: validación, escape HTML y límites de envío.

Las pruebas de RLS y flujos reales permanecen bloqueadas hasta disponer de un entorno de prueba aislado.


### Seguimiento 2026-10-27 — run 40502014733 y fix incremental

- Run: [40502014733](https://github.com/Vale-G/turnos-saas/actions/runs/40502014733), ejecutado sobre el merge ref del PR #11 cuyo head examinado era `e0a07fa73ac2e240d9261324fffad59f0ff42f5e`.
- `npm ci`: aprobado en los jobs que lo ejecutaron.
- `npm run build`: aprobado; compiló 32 páginas con placeholders ficticios locales. Esto no prueba los flujos de negocio.
- `npm run lint`: fallido, 35 errores y 15 warnings; el baseline de la rama base también falló. El baseline no es un gate de aprobación.
- `npm audit --json`: ejecutado. El informe reporta 20 vulnerabilidades (1 baja, 6 moderadas, 12 altas y 1 crítica); Next.js aparece en varios avisos, incluidos rangos críticos. No se cambiaron dependencias porque no hay un lockfile regenerado por npm ni prueba de compatibilidad en este entorno.
- Fix incremental posterior: `app/servicios/page.tsx` reemplaza tres usos de `any` por tipos locales de negocio/servicio y convierte precio/duración/importe de seña a string al poblar inputs; añade un guard para evitar guardar si falta el negocio. No se alteró el flujo normal de guardar servicios.
- Run [40503354300](https://github.com/Vale-G/turnos-saas/actions/runs/40503354300), head `442650520caec2ef6a1c45632a7519e0b71c428f`: `npm ci` aprobado; build aprobado; lint fallido con **32 errores y 15 warnings**. Baseline exacto de la rama base: **37 errores y 15 warnings**. El cambio en `app/servicios/page.tsx` redujo tres errores sin desactivar reglas. La CI global continúa fallida.
- No se ejecutaron tests unitarios, integración ni E2E. El aislamiento RLS, reservas, pagos y webhooks sigue bloqueado por falta de un entorno Supabase de prueba.


### Resultado confirmado del fix de tipado — 2026-10-27

- Run [40503354300](https://github.com/Vale-G/turnos-saas/actions/runs/40503354300): build **APROBADO**; lint **FALLIDO** con 32 errores/15 warnings; baseline de la base 37 errores/15 warnings; auditoría informativa ejecutada y mantiene 20 vulnerabilidades.
- Fix `app/servicios/page.tsx` redujo el total del PR de 35 a 32 errores. Los errores restantes siguen bloqueando la CI.
- QA independiente fue invocado inmediatamente tras el cambio; el resultado de esa ejecución aún no se había recibido al actualizar este archivo.


### QA de respaldo — 2026-10-27 — head documental `21d69c58673b223c7ddbcec134501bf1d3f7280b`

- La última modificación de código examinada sigue siendo el tipado incremental de `app/servicios/page.tsx`; los commits posteriores de esta validación solo actualizan documentación. No se repitió QA funcional de negocio porque no hay un nuevo diff de runtime.
- Revalidación de continuidad: [run 40503627422](https://github.com/Vale-G/turnos-saas/actions/runs/40503627422), sobre el head documental indicado.
- `npm ci`: aprobado.
- `npm run build`: aprobado; se generaron las 32 páginas estáticas con placeholders ficticios locales.
- `npm run lint`: fallido, **32 errores y 15 warnings**.
- Baseline exacto `07bd2ee75b16e91a3d31f63b60cf7d8796d614cf`: **37 errores y 15 warnings**. La reducción de cinco errores se mantiene y no hay aumento de warnings.
- `npm audit --json`: 20 vulnerabilidades (1 baja, 6 moderadas, 12 altas y 1 crítica). El paquete directo `next@16.1.6` está en el rango vulnerable reportado; npm indica `16.4.3` como versión de corrección disponible. No se actualizaron dependencias.
- El run confirma que los commits documentales no introdujeron regresiones de lint/build; **no aprueba la CI global** porque el gate de lint continúa fallando.
- No existen tests unitarios/integración/E2E ni un entorno de Supabase aislado confirmado. Reservas, RLS, concurrencia, pagos/webhooks e trial continúan **BLOQUEADOS/NO PROBADOS**.
- P0 de acceso público a filas de turnos y campos privados/token potencialmente expuesto sigue sin mitigación. P1 de pagos, webhooks, aislamiento por negocio y notificaciones sigue pendiente.

No se hizo merge, despliegue, migración, cambio de RLS, escritura en la base activa ni modificación de secretos. Próximas acciones: corregir lint incrementalmente, planificar actualización coordinada de `next`/`eslint-config-next` y validar los flujos críticos en un entorno aislado.


### Fix incremental siguiente — 2026-10-27

- Commit de código: `d8b9a3f208276c1f7a2e5b8bd38e3629d9ee784e`, archivo `app/informes/page.tsx`.
- Se agregaron tipos locales para negocio y filas de métricas, y se capturó `negocioId` antes de las consultas/realtime para evitar usos de `any` y accesos no estrechados. El cambio pretende eliminar dos errores de lint sin cambiar cálculos ni consultas de negocio.
- CI y revisión QA del nuevo head aún pendientes; no afirmar que el cambio pasó hasta comprobar build y lint. No se añadieron pruebas funcionales porque no existe suite configurada.


### Regresión detectada y corrección — 2026-10-27

- Run [40504213203](https://github.com/Vale-G/turnos-saas/actions/runs/40504213203) probó el tipado inicial de `app/informes/page.tsx`: lint bajó a 30 errores/15 warnings, pero **build falló** porque Supabase devuelve las relaciones `servicio` y `staff` como arrays, no como objetos únicos.
- La causa quedó identificada en el log TypeScript de `app/informes/page.tsx:70`. Se corrigió en commit `d06bfd54987f2d5a4b05606a529d04fc9b38c26f` permitiendo relaciones como objeto o array y tomando el primer registro cuando llega un array. Esto también hace que los cálculos de informes lean el resultado de la relación array.
- La corrección es una hipótesis de arreglo hasta que un nuevo run confirme build y lint. No se declara aprobado todavía.


### Revalidación de la normalización de relaciones — 2026-10-27

- Run [40504440927](https://github.com/Vale-G/turnos-saas/actions/runs/40504440927) terminó para el head documental `e89d3b2d0c5fb8be6f157e624c424b789c85335b`, que incluye el fix de código `d06bfd54987f2d5a4b05606a529d04fc9b38c26f`.
- `npm ci`: aprobado; build: **APROBADO**; lint: **FALLIDO**, 30 errores y 15 warnings; baseline exacto: 37 errores y 15 warnings; auditoría informativa ejecutada.
- El build ya pasa tras admitir relaciones Supabase como objeto o array. La CI global sigue fallando por lint; no se desactivaron reglas.
- La revisión QA independiente fue solicitada de nuevo para este ciclo; su estado/resultado debe comprobarse por separado.


### Fix incremental de tipos en bloqueos — 2026-10-28

- Rama: `codex/ci-automatico-lint-build`; PR #11; commit de código `aaaf6e9be257ff546c10be42f8bd0804cf9f8bf6`.
- Archivo: `app/bloqueos/page.tsx`. Se reemplazaron tres estados `any` por tipos locales para negocio, staff y bloqueos; se contempló la relación `staff` como objeto o array y se añadió un guard si no hay negocio antes de crear un bloqueo.
- Intención: eliminar tres errores `no-explicit-any` sin cambiar consultas ni permisos. No es una corrección de RLS; las políticas de bloqueo siguen pendientes.
- Validación posterior al commit: pendiente de la ejecución de GitHub Actions. No afirmar que lint/build pasan hasta leer el run más reciente.
- No se ejecutaron pruebas funcionales ni escrituras en Supabase. No se modificó producción.


### Resultado CI — 2026-10-28 — run 40683854423

- Commit comprobado: `0d09ffa964565486cf6d4ae991447bc508422ed1`; PR #11, rama `codex/ci-automatico-lint-build`.
- `npm ci`: aprobado; `npm run build`: **APROBADO**; `npm run lint`: **FALLIDO**, 27 errores y 15 warnings.
- Baseline de la rama base exacta `07bd2ee75b16e91a3d31f63b60cf7d8796d614cf`: 37 errores y 15 warnings. La corrección de `app/bloqueos/page.tsx` redujo tres errores; no se desactivaron reglas.
- `npm audit`: 20 vulnerabilidades reportadas (1 baja, 6 moderadas, 12 altas, 1 crítica). No se actualizaron dependencias.
- QA independiente se solicitó tras el cambio; la última consulta lo mantenía en curso. Resultado final de QA: pendiente.
- No hay pruebas unitarias/integración/E2E configuradas/ejecutadas ni entorno Supabase aislado confirmado. Los riesgos P0 de RLS/lectura pública y P1 de pagos siguen sin mitigación.


### Seguimiento QA y pruebas unitarias de bloqueos — 2026-10-28

- QA independiente del head `0d09ffa964565486cf6d4ae991447bc508422ed1` concluyó **NO APROBADO**: build aprobado, lint 27 errores/15 warnings, sin pruebas funcionales. Hallazgos reproducibles estáticos: el formulario no validaba fin > inicio y la eliminación mostraba éxito sin comprobar el error de Supabase.
- Corrección posterior en `app/bloqueos/page.tsx`: se valida el rango horario antes de insertar; la eliminación solo actualiza la UI y muestra éxito si Supabase no devuelve error; la relación staff se normaliza mediante helper puro.
- Nuevos archivos: `lib/bloqueos-helpers.mjs`, `lib/bloqueos-helpers.d.mts`, `tests/bloqueos-helpers.test.mjs`. Cobertura: relación como objeto/array/vacía/nula y rango horario válido/invertido/igual/formato inválido.
- Se agregó `npm test` usando `node:test` sin dependencias nuevas y job separado `unit-tests` en `.github/workflows/ci.yml`.
- Validación de esta corrección: pendiente del run CI posterior al commit `b3b92b14abc1e92ece7c0cbb8d3eb20233aa8e74` y del re-QA independiente. No declarar aprobados los tests hasta leer los logs.
- No se ejecutaron escrituras en Supabase; RLS y aislamiento entre negocios siguen sin probarse.


### Resultado de la suite unitaria y re-QA — 2026-10-28

- Run [40684537949](https://github.com/Vale-G/turnos-saas/actions/runs/40684537949), head `2e10b20ab6efe8173d70a517fd9e7e08ba97793a`: instalación aprobada, build aprobado y **5/5 pruebas unitarias aprobadas**. El job ESLint falló con 27 errores/15 warnings; el baseline exacto de la base fue 37 errores/15 warnings. Auditoría: 20 vulnerabilidades (1 baja, 6 moderadas, 12 altas, 1 crítica).
- La suite cubre helpers puros; no prueba el endpoint, la autorización ni la escritura real de bloqueos. El test de UI/DB sigue bloqueado por ausencia de Supabase aislado.
- QA independiente fue invocado tras el cambio de validación horaria y manejo de errores; el informe de esa segunda ejecución todavía no estaba disponible al actualizar este registro.
- No se modificó Supabase, RLS, datos, secretos ni producción. CI global sigue **NO APROBADA** por ESLint.


### QA de respaldo — 2026-10-28 — head `e2641b68454676b17002481bcd40e278afdd64cb`

- PR #11 continúa abierto, en borrador y sin fusionar. Base `codex/revisar-informes-de-turnos-cancelados` @ `07bd2ee75b16e91a3d31f63b60cf7d8796d614cf`; rama de trabajo `codex/ci-automatico-lint-build`.
- El único cambio desde el head previamente probado es documental: `docs/SUPABASE_SANDBOX_REVIEW.md`. No hay nuevo cambio de runtime, por lo que no se repitió la batería funcional de la app.
- CI del head actual: [run 40691251109](https://github.com/Vale-G/turnos-saas/actions/runs/40691251109).
  - `npm ci`: aprobado.
  - `npm test`: **5/5 aprobadas**, 0 fallos (helpers puros de bloqueos).
  - `npm run build`: aprobado.
  - `npm run lint`: **fallido, 27 errores y 15 warnings**.
  - Baseline exacto de la base: **37 errores y 15 warnings**.
  - `npm audit`: 20 vulnerabilidades (1 baja, 6 moderadas, 12 altas y 1 crítica).
- La documentación del sandbox `Tunero 2` fue contrastada con el conector Supabase en modo de solo lectura. Proyecto `hwrlimcunbenxsvfbklr`, estado `ACTIVE_HEALTHY`, PostgreSQL 17. Se encontraron cuatro tablas públicas (`negocios`, `perfiles`, `turnos`, `lista_negra`), todas con RLS habilitado y cero filas. El listado de migraciones no devolvió registros.
- El esquema no es compatible con el Turnly documentado (`negocio`, `turno`, `bloqueo`, `bloquehorario`, `servicio`, `staff`); no usar este proyecto para probar la app hasta reconciliar el esquema mediante una fuente de verdad revisada.
- Metadatos de políticas del sandbox: `perfiles` tiene RLS sin políticas; las otras tres tablas tienen políticas `FOR ALL` aplicadas a `public` con predicados de propiedad. `WITH CHECK` figura como nulo, lo que por sí solo no demuestra bypass (PostgreSQL puede reutilizar `USING` como check); aun así, deben probarse INSERT/UPDATE con roles aislados. El advisor informa que las cuatro tablas son visibles a través del esquema GraphQL para `anon` y `authenticated`; la visibilidad no demuestra por sí sola acceso a filas. La función `public.rls_auto_enable()` es `SECURITY DEFINER` y ejecutable por `anon` y `authenticated`; no se ejecutó ni se inspeccionó su cuerpo.
- Resultado: CI global **NO APROBADA** por lint. Seguridad funcional de Turnly y pruebas de reservas/RLS/pagos **BLOQUEADAS** hasta tener un sandbox compatible y revisar el acceso de la función privilegiada. No se hicieron escrituras, migraciones, cambios de RLS ni cambios de secretos.


## Evidencia actualizada — 2026-10-29

- Rama de trabajo: `codex/ci-automatico-lint-build`; head comprobado `88d146a80c7bcef89632bae2e00539ddea458a3b`; PR #11 abierto y en borrador.
- Run [40779968499](https://github.com/Vale-G/turnos-saas/actions/runs/40779968499): `npm ci` aprobado; `npm test` aprobado con 5/5; `npm run build` aprobado; `npm run lint` fallido con 27 errores/15 warnings; baseline exacto de la rama base: 37 errores/15 warnings; auditoría informativa: 20 vulnerabilidades (1 baja, 6 moderadas, 12 altas, 1 crítica).
- Interpretación: el trabajo previo redujo la deuda de lint frente a la base, pero la CI obligatoria sigue fallando. La compilación no valida permisos ni flujos funcionales.
- Revisión de la página pública en la rama estable: `app/reservar/[slug]/page.tsx` realiza lecturas directas de negocio/turnos y una inserción directa de turno desde el navegador. La exposición P0 no está contenida.
- Bloqueo de integración: `Tunero 2` está activo, pero su esquema no coincide con el de Turnly; no ejecutar migraciones ni pruebas de escritura hasta disponer de fuente de verdad y plan revisado.


### Run confirmado — 2026-10-29 — commit documental d9f3232

- Run [40862792874](https://github.com/Vale-G/turnos-saas/actions/runs/40862792874): instalación de dependencias aprobada; `npm test` 5/5; build aprobado; lint fallido con 27 errores/15 warnings.
- Los jobs de baseline y auditoría se omitieron en el evento `push`. Para baseline y vulnerabilidades usar el run de PR [40779968499](https://github.com/Vale-G/turnos-saas/actions/runs/40779968499): base 37 errores/15 warnings; auditoría 20 vulnerabilidades (1 crítica).
- El commit probado contiene documentación únicamente. No valida la seguridad funcional de reservas ni RLS.


## 2026-10-29 — pruebas de generación de horarios de reserva

- Cambio en `app/reservar/[slug]/page.tsx`: se extrajo el cálculo de franjas a `lib/reserva-disponibilidad.mjs` (declaraciones `.d.mts`) y se añadieron `tests/reserva-disponibilidad.test.mjs`.
- Los ocho casos nuevos verifican cierre de jornada, duración inválida, bloqueos parciales, horas ocupadas dentro de una franja, límite para hoy y formatos inválidos. `npm test` ejecuta también los cinco casos previos de bloqueos.
- **Validación:** pendiente de leer los jobs del workflow sobre el commit de código `a1d4a70b8f3e42074d3e001e6b6bda8137d82cae` o un descendiente que lo incluya. No atribuir a este cambio resultados de CI anteriores.
- **Límite de seguridad:** este cálculo solo filtra opciones en el navegador. La consulta de turnos existente no incluye duración del servicio previo, por lo que no puede detectar todos los solapamientos; tampoco resuelve concurrencia, autorización, RLS, ni validación server-side. No tratarlo como mitigación del P0.


## 2026-10-30 — corrección de hallazgos QA de disponibilidad (pendiente de CI)

- PR #11, rama `codex/ci-automatico-lint-build`. El QA anterior reportó [solapamiento por duración desconocida y bloqueos inválidos](https://github.com/Vale-G/turnos-saas/pull/11#issuecomment-6504934143).
- El helper ahora requiere ocupaciones con `hora` y `duracion`, compara intervalos por intersección y no ofrece horarios si hay registros o bloqueos inválidos. La página pública consulta `servicio(duracion)` para los turnos existentes y no ofrece horarios ante error de consulta.
- Tests agregados: duración mixta, turno que empezó antes del slot, registros sin duración, bloques inválidos, intervalos adyacentes y listas inválidas. No son pruebas de base ni de concurrencia.
- **Resultados de CI para este cambio: pendientes de comprobar.** No afirmar que `npm test`, build o lint pasaron hasta leer el run correspondiente al nuevo commit.
- P0 de lectura pública y reserva directa desde navegador **sin corregir**. La consulta anidada requiere acceso de lectura a `servicio` y no reemplaza el endpoint seguro pendiente.


### CI confirmada del fix de intervalos — 2026-10-30

- Head de código probado: `97fb8b96804b8788e225a36ddc66c80bb6acfd90` (incluye commits `84abdf7` y `2a51690`), PR #11 draft.
- [GitHub Actions run 41048104243](https://github.com/Vale-G/turnos-saas/actions/runs/41048104243): `npm ci` aprobado; `npm test` **17/17 aprobado**; `npm run build` **aprobado**; `npm run lint` **fallido con 26 errores y 15 warnings**. El baseline previo del PR era 37/15; el head previo 27/15.
- Auditoría informativa mantiene **20 vulnerabilidades (1 baja, 6 moderadas, 12 altas, 1 crítica)**; no se actualizaron dependencias.
- Las pruebas unitarias validan intervalos, no RLS, disponibilidad server-side, concurrencia, pagos ni aislamiento multiempresa. QA independiente pendiente de veredicto. Sin merge ni despliegue.


## 2026-11-03 — QA inmediato y revalidación de límites de intervalo

- Head inicial de desarrollo `56e8b32be7a1e02f7e183652a83bfb3164ef6917`, PR #11. [Run 41626909728](https://github.com/Vale-G/turnos-saas/actions/runs/41626909728): `npm ci` completó; 18/19 pruebas unitarias pasaron, una falló. La falla corresponde a una expectativa incorrecta del test nuevo: el bloqueo 09:30:00–10:00:00 no se solapa con un turno que empieza exactamente a las 10:00. El resultado real `['10:00', '11:00']` es correcto para intervalos semiabiertos.
- Corrección del test: `tests/reserva-disponibilidad.test.mjs`, commit `d0b4a4e87d38f4c78e19b3c367e5c281813d0ebf`; no se cambió lógica productiva para satisfacer una expectativa incorrecta. Revalidación de CI posterior pendiente.
- QA: la corrección de segundos no cero falla cerrado; la selección obsoleta se limpia al cambiar servicio y se vuelve a comprobar en el cliente antes de confirmar. No se ejecutó E2E; no afirmar protección contra peticiones manipuladas o carreras.
- P0 de lectura pública/RLS, transacciones de reserva y pagos sigue sin aprobar. No se modificaron producción, migraciones, permisos ni secretos.


## 2026-12-01 — regresión de revocación de staff

- Rama: `codex/fix-staff-revocation-20261201`, creada desde PR #31 @ `553ff2161397215dd563f0acde0a9357389b3a42`; rama estable `codex/revisar-informes-de-turnos-cancelados` @ `07bd2ee75b16e91a3d31f63b60cf7d8796d614cf` intacta.
- Migraciones de prueba cargadas por `database()`: `20261129054721_staff_assignments.sql` y `20261201000100_staff_assignment_revocation.sql`.
- Regresión agregada en `tests/database-security.test.mjs`: dos asignaciones de un mismo empleado, revocación parcial que conserva acceso, revocación final que elimina el rol, reemplazo por otro empleado y conservación del rol owner.
- Commits de implementación: migración `f30564929bb39ecb411e64b1e44abc8de3942bb6`; test `0cc48cd4fa97e73c4cf64eb8cafc30b2bd639245`.
- **Estado:** test escrito, todavía no ejecutado en esta rama. La CI previa del HEAD anterior [46274850257](https://github.com/Vale-G/turnos-saas/actions/runs/46274850257) pasó 109 pruebas, pero no incluye esta migración ni esta regresión. Esperar CI del nuevo PR antes de marcarla aprobada.
- Integración Supabase QA, RLS remoto, Auth real, E2E y Mercado Pago Sandbox siguen bloqueados/no probados.


## 2026-12-01 — resultado CI de PR #32

- Primer run [46637449691](https://github.com/Vale-G/turnos-saas/actions/runs/46637449691): falló `npm test` por el fixture de prueba. La migración de asignaciones se había agregado al constructor compartido `database()`, alterando tests que esperan el esquema anterior y duplicando `staff_id_negocio_key`.
- Corrección de test harness: migraciones `20261129054721_staff_assignments.sql` y `20261201000100_staff_assignment_revocation.sql` se cargan ahora solo en `staffAssignmentDatabase()`. No se cambió la lógica para ocultar la falla.
- Re-run del HEAD `ea18f646161ec17bb3cb7d4de9284e4026ebb9b2`: [46637839948](https://github.com/Vale-G/turnos-saas/actions/runs/46637839948), cinco jobs aprobados. `npm test`: **110 pass / 0 fail**; PostgreSQL 17 nativo: concurrencia de reservas, cupos y pagos aprobada; ESLint aprobado; TypeScript/build, HTTP loopback y Chromium aprobados.
- `npm audit` detectó 1 crítica: `cross-spawn@7.0.6`, transitiva de ESLint, rango vulnerable 7.0.0–7.0.6, GHSA-ghv9-86vm-4v8m, fix disponible. No se aplicó una actualización automática.
- Advertencias: `@humanfs/core`, `@humanfs/node` y `@humanfs/types` requieren Node >=24, mientras CI usa Node 22. No bloqueó este run.
- Vercel Preview de PR #32 no está disponible: ambos proyectos fallaron en `assertPreviewIsolation` porque la rama de corrección no es la rama candidata autorizada. No se debe quitar esta protección.
- Alcance no probado: Supabase QA/Auth real, RLS remoto, concurrencia de asignaciones sobre PostgreSQL real, E2E de gestión de staff y Mercado Pago Sandbox.


## 2026-12-02 — regresión RLS y concurrencia de revocación de staff

- Hallazgo que se cierra parcialmente: la prueba PGlite anterior verificaba can_access_business() y la eliminación de adminrol, pero no consultaba directamente las cuatro tablas de tenant bajo authenticated.
- tests/database-security.test.mjs ahora prepara reservas sintéticas para dos profesionales y comprueba SELECT en negocio, servicio, staff y turno: acceso con dos asignaciones, acceso limitado tras revocación parcial y cero filas tras revocación final/reemplazo.
- tests/native-concurrency.sh aplica la migración 20261201000100_staff_assignment_revocation.sql en PostgreSQL 17 local de CI y ejecuta dos revocaciones finales simultáneas para una misma identidad. Comprueba que no queden asignaciones, rol staff ni acceso al negocio.
- Validación: pendiente de GitHub Actions para esta rama. No se ejecutó una base remota ni se usaron credenciales reales. El resultado esperado se considera no probado hasta leer el run del nuevo commit.
- Límite: PGlite y PostgreSQL 17 sintético no sustituyen Supabase Auth/RLS remoto ni la auditoría de roles huérfanos legados en una restauración privada.


## Resultado confirmado — PR #33 — 2026-12-02

- Rama codex/qa-staff-rls-concurrency-20261202, commit a0c4d30e6a1e904f2c941403472dea494f9e9ad1, PR #33 draft.
- GitHub Actions [run 46872793353](https://github.com/Vale-G/turnos-saas/actions/runs/46872793353): cinco jobs success. Pruebas unitarias 110/110; ESLint aprobado; Next build aprobado; HTTP loopback y Chromium aprobados; PostgreSQL 17 aprobado.
- Evidencia específica del nuevo caso: “Native staff revocation concurrency PASS: final role and tenant access removed”. La prueba PGlite amplía SELECT directo bajo authenticated sobre negocio, servicio, staff y turno tras revocación parcial/final/reemplazo.
- Baseline ESLint ejecutado sobre el SHA base exacto 0d67c9beec62fe918ea2e26a1747d9a64dd622f3: aprobado.
- npm audit es informativo y encontró 2 vulnerabilidades (1 high, 1 critical): minimatch GHSA-cf2h-pxjq-68xw y cross-spawn GHSA-ghv9-86vm-4v8m. No se ejecutó fix ni actualización. CI usa Node 22.23.5; @humanfs/core, @humanfs/node y @humanfs/types declaran >=24 y generan EBADENGINE.
- Vercel Preview de los dos proyectos falló por la guardia fail-closed de lib/preview-isolation.ts:38, que exige la rama candidata autorizada. No es un fallo de los tests de staff; tampoco se debe desactivar la guardia.
- QA de esta ampliación de pruebas: APROBADO en CI sintética. QA de Supabase Auth/RLS remoto, datos legados y release: BLOQUEADO/NO PROBADO.
- Supabase read-only: el proyecto Turnos 2 contiene 1 negocio, 1 servicio, 1 staff y 2 turnos; el ledger lista 11 migraciones hasta 20261118143016 y no incluye las migraciones posteriores del repo. No se usó para pruebas ni escrituras. Ver DATABASE_AND_RLS.md.
