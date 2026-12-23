# Runbook: Supabase QA aislado y consolidación de ramas

Este documento prepara la ejecución de la puerta **P0** sobre un **proyecto Supabase QA nuevo, vacío y descartable** (sin usar producción `akpwhsizquuhhlwincqs` ni `Tunero 2` `hwrlimcunbenxsvfbklr`).

## 1. Cadena de verdad y consolidación de PRs (sin fusionar)

Referencias verificadas el 2026-12-23:

| Referencia | SHA | Fecha | Estado / Rol |
| --- | --- | --- | --- |
| Producción Vercel (último deployment documentado) | `bc234fb0b8` | 2026-04-01 | `Fix sync of turnos metrics and superadmin PRO toggle` |
| Rama estable `codex/revisar-informes-de-turnos-cancelados` | `07bd2ee75b` | 2026-04-01 | Posterior al deployment de producción |
| `main` | `a226534d4b` | 2026-05-29 | **Sin** `supabase/migrations/` |
| Cadena QA apilada `#31 → #32 → #33 → #34` | `ce37403209` | 2026-12-04 | CI sintética verde (`5/5` en run `47323978515`); borradores |
| Esta rama `codex/qa-hardening-20261223` | desde `ce37403209` | 2026-12-23 | Suma fix de doble liquidación, preflight de respaldo, plan QA completo y parche de vulnerabilidades npm |

PRs borrador relevantes:

| PR | Rama | Base | Nota |
| --- | --- | --- | --- |
| #10–#11 | `codex/auditoria-turnly-2026-10-26`, `codex/ci-automatico-lint-build` | `codex/revisar-informes-de-turnos-cancelados` | Históricos; #11 falla solo ESLint (`run 42607962688`). Superados por la cadena #31–#34. |
| #14–#29 | Ramas intermedias de seguridad, personalización, MVP, suscripciones y estabilización | Apiladas | Revisar cierre/archivo una vez aprobada la candidata única. |
| #30 | `codex/turnly-final-close-20261124` | `main` | Candidata previa a QA gates. |
| #31 → #32 → #33 → #34 | `codex/turnly-release-qa-gates` → `codex/qa-docs-refresh-20261204` | Cadena draft | Base actual de QA y documentación. |

**Recomendación:** antes de abrir el piloto, aprobar explícitamente una única rama candidata de integración (partiendo de `codex/qa-hardening-20261223`), no fusionar PRs antiguos por separado y mantener `main` y producción congelados hasta aprobar P0/P1/P2.

## 2. Brecha crítica del esquema base para un proyecto QA vacío

En `supabase/migrations/` hay **24 migraciones** en total:
- La primera migración ([`20261031015309_booking_security_and_intervals.sql`](../../supabase/migrations/20261031015309_booking_security_and_intervals.sql)) ejecuta `ALTER TABLE` sobre tablas base existentes (`adminrol`, `negocio`, `servicio`, `staff`, `turno`, `bloqueo`, `bloquehorario`, `clientenota`, `gasto`, `suscripcion`, `webhook_event`, `config`, `mercadopago_connection`). **No crea el esquema base desde cero.**
- [`20261109002302_legacy_sandbox_surface_lockdown.sql`](../../supabase/migrations/20261109002302_legacy_sandbox_surface_lockdown.sql) apunta exclusivamente a objetos heredados de `Tunero 2` (`public.rls_auto_enable()`, `negocios`, `turnos`, `perfiles`, `lista_negra`) y debe **excluirse** en un proyecto limpio.

### Qué hace `scripts/qa-migration-plan.sh` ahora

- `--versions` / `--checksums` / `--sql`: conserva exactamente las **11 migraciones** pendientes sobre `Tunero 2` (`20261118000100` a `20261129054721`), requeridas por `tests/release-manifest.sh`.
- `--post-qa-versions` / `--post-qa-checksums` / `--post-qa-sql`: emite las **2 migraciones** posteriores a `20261129054721`:
  - `20261201000100_staff_assignment_revocation`
  - `20261223000100_prevent_double_settlement`
- `--full-versions` / `--full-checksums` / `--full-sql`: emite las **23 migraciones** aplicables a un proyecto Supabase QA limpio (excluyendo `20261109002302_legacy_sandbox_surface_lockdown`).

### Requisito previo al bootstrap de un QA vacío

Elegir **una** de estas fuentes para crear las tablas base antes de correr `--full-sql`:
1. Snapshot DDL **solo esquema** (sin datos ni secretos) exportado desde una copia privada compatible.
2. Migración baseline revisada construida a partir de [`tests/fixtures/schema.sql`](../../tests/fixtures/schema.sql) **después** de validar tipos, defaults, PK/UNIQUE/FK e índices faltantes contra el catálogo real.

## 3. Pasos al recibir el nuevo proyecto Supabase QA

Una vez que el PM cree el proyecto Supabase QA exclusivo y entregue el `project_ref` (cargando claves solo por variables/gestor de secretos, **nunca por chat**):

1. **Actualizar allowlists en un cambio revisado** (sin desactivar controles):
   - [`lib/preview-isolation.ts`](../../lib/preview-isolation.ts): actualizar `qa` al nuevo `<QA_REF>` y `qaBranch` a la rama QA aprobada. Mantener `assertPreviewIsolation` y las variables bloqueadas.
   - [`scripts/backup-qa.py`](../../scripts/backup-qa.py): actualizar `QA_HOST` a `db.<QA_REF>.supabase.co`.
2. **Validar conectividad y binarios**: verificar `pg_dump`, `psql` y `pg_restore` 17 (`verify_tools()` ahora exige los tres) y conexión directa TLS `verify-full`.
3. **Aplicar esquema base** (DDL sin datos) y verificar tablas base.
4. **Aplicar las 23 migraciones en una sola transacción**:
   ```bash
   plan=$(mktemp /ruta/privada/turnly-full-plan.XXXXXX)
   bash scripts/qa-migration-plan.sh --full-sql > "$plan" &&
     psql -X --single-transaction -v ON_ERROR_STOP=1 -f "$plan"
   ```
5. **Registrar el ledger** (solo después de comprobar el SQL):
   ```bash
   versions=$(bash scripts/qa-migration-plan.sh --full-versions)
   supabase migration repair --remote=<QA_REF> --status applied $versions
   ```
6. **Ejecutar matriz P0 remota (datos ficticios)**:

| Escenario | Resultado obligatorio |
| --- | --- |
| `anon` | Solo accede a superficie pública permitida; `0` filas en `turno`, `negocio` privado y `turnly_private.*` |
| Negocio A (`owner`) | Lee/gestiona exclusivamente filas de A |
| Negocio B (`owner`) | `0` filas y error de permiso al intentar acceder/modificar A |
| Empleado A (con 2 asignaciones → 1 → 0) | Conserva acceso con 1 asignación; al revocar la última o reemplazarlo, `0` filas en `negocio`/`servicio`/`staff`/`turno` y `can_access_business=false` |
| Cliente | No lee ni modifica turnos ajenos |
| API pública | No permite inyectar `monto_sena`, `precio`, `duracion_minutos`, `hora_fin`, `sena_pagada` ni crear solapamientos |
| Credenciales MP | Nunca aparecen en respuestas públicas ni en el bundle `.next/static` |
| Pagos duplicados | Dos `payment_id` distintos para la misma seña/saldo → solo uno liquida; el segundo devuelve `false` |
| Concurrencia PG17 | Dos reservas simultáneas al mismo horario → solo 1 persiste; dos revocaciones simultáneas → `0` acceso residual; dos pagos distintos simultáneos → solo 1 liquida |

7. **Capturar respaldo y probar restauración real** en una base descartable usando `scripts/backup-qa.py` + `pg_restore`.
8. **Habilitar E2E remoto y Sandbox de Mercado Pago** únicamente tras aprobar los puntos 1–7.
