# Sprint de preparación comercial

**NO-GO.** Rama local `turnly-preparacion-local`, iniciada en `7c143e5`. Se corroboraron los dos heads publicados de GitHub, incluida la punta `bed2b49` del PR #31. El diff previo no mostró coincidencias con los patrones inspeccionados de JWT, claves privadas PEM, secretos Supabase ni tokens de Mercado Pago. Se conserva la evidencia anterior de recuperación y concurrencia, y el producto requiere validación real por rol.

## Producto y calidad

- Agenda mantiene inicio de atención y cambios de estado para operadores. Sólo la administración puede modificar cobros manuales o eliminar turnos. El importe mostrado toma el precio acordado cuando existe. PostgreSQL rechaza cobros introducidos por staff y estados de proveedor introducidos por usuarios autenticados.
- Los endpoints de seña, saldo, checkout y webhook devuelven 400 para JSON nulo. Un webhook de seña o saldo requiere el contexto de su comercio, su credencial y una reserva de ese mismo comercio. El checkout histórico conserva su referencia sin sufijo. Esto mantiene separados los pagos de reserva y la facturación SaaS.
- PASS focalizado en PGlite para staff, propietario, comercio ajeno y rol de servicio. PASS en cuatro archivos focalizados de aislamiento Preview, facturación y notificaciones, más la regresión de referencias de pago. Mercado Pago, correo y Auth reales siguen pendientes. CI queda configurado para la rama de preparación y Vercel Git deshabilitado en la configuración de esa rama.
- PASS de TypeScript, ESLint y build Webpack con 47 páginas prerenderizadas. El bundle público contiene el marcador público y excluye el marcador privado sintético.
- PASS HTTP con Next y un fixture de Auth/PostgREST en loopback. Incluye el alta sin sesión, horario inválido, identidad tomada de la sesión aunque el cuerpo mande otro dueño, conflicto de alta y regresiones de reservas y pagos. El fixture no crea comercios reales.
- PASS Chromium local. Portada y recuperación a 360, 768 y 1280 px, modo oscuro persistente y alta móvil con reintento y callback correcto contra Auth simulado. La concurrencia PostgreSQL 17 mantiene su evidencia de CI anterior. Este sprint no repitió la restauración privada ni certificó un Preview desplegado.
- Pendiente de producto: vinculación e invitación de un usuario empleado al profesional asignado. Hoy el rol de operador tiene acceso a la agenda del negocio. Tampoco se acreditaron onboarding real, caja e informes con usuarios de QA, cancelación de suscripción con el proveedor, auditoría completa de acciones sensibles ni todos los recorridos móviles.
- El límite de solicitudes usa memoria por proceso. Queda pendiente certificar el límite agregado y la procedencia de las cabeceras IP en Vercel.

## Vercel y autorización de despliegue

La consulta de sólo lectura confirmó que el override exclusivo sigue `plain/config`. Está preparado el [comando CLI por proyecto, entorno y rama](preparacion-local.md#vercel-preview). Si la CLI carece de sesión, el conector autenticado expone el mismo endpoint de edición por ID. Con autorización explícita, cotejar proyecto, rama, destino e ID, pedir `PATCH /v9/projects/{projectId}/env/{envId}` con `{"type":"sensitive"}` y excluir los valores del resultado. La API documenta `value` como opcional, pero la conversión sin reenviarlo queda sin comprobar. Si el servicio devuelve un error, detener el cambio y conservar el override. Antes de desplegar, verificar tipo y visibilidad por metadatos, y aprobar por separado el commit y la activación del Preview. [API de edición de Vercel](https://vercel.com/docs/rest-api/projects/edit-an-environment-variable).

## Aplicación controlada a QA

Este procedimiento requiere autorización específica. Seguir las instrucciones de [captura y recuperación](recovery-and-activation.md), usar conexión directa con TLS verificado y `PGPASSFILE` privado, y registrar el commit exacto y los SHA-256 de los archivos de abajo. Preparar la aplicación en una copia descartable con el catálogo y las 11 entradas de QA. La décima migración de esta sesión requiere integrar su verificación con el ensayo previo.

La consulta de sólo lectura confirmó las 11 versiones del mapa de reconciliación, incluida `20261118143016` como última. En local se verificaron los diez nombres y su orden, las seis envolturas transaccionales y el soporte de la CLI de reparación por referencia explícita.

1. Con el tráfico de QA detenido, capturar un respaldo consistente, verificar `sha256sum -c SHA256SUMS` y disponer de una restauración apta. Confirmar proyecto `hwrlimcunbenxsvfbklr`, PostgreSQL 17, las 11 versiones exactas de la tabla histórica, grants de esquema de GraphQL para `service_role`, y la ausencia de versiones nuevas u objetos de un intento parcial. Detenerse ante diferencias.
2. Preparar un archivo en un directorio local privado mediante el bloque siguiente. Revisar que las únicas envolturas transaccionales quitadas sean las líneas exteriores de los seis archivos que las declaran. Ensayar el mismo archivo en la copia antes de aplicar a QA.
3. Ejecutar `psql -X --single-transaction -v ON_ERROR_STOP=1 -f "$turnly_qa_plan"` con el destino QA verificado y autorizado. Un error SQL aborta la transacción. La orden no reconcilia las versiones históricas ni actualiza su ledger administrado.
4. Mantener el tráfico cerrado mientras se cotejan funciones, políticas, permisos, triggers, extensiones y catálogo con el ensayo local. Confirmar el trigger de caja, bloqueo de GraphQL para clientes y ejecución para `service_role`. Las transacciones de prueba que escriban datos y las pruebas de Auth requieren permiso específico. Si coincide, usar la CLI Supabase con soporte de `--remote` para marcar únicamente las diez versiones nuevas. Conservar el manifiesto y las huellas, ya que repair registra versiones y no ejecuta SQL. Volver a listar y comprobar las 11 entradas históricas más las diez nuevas.
5. Si falla un control después del commit SQL, mantener QA cerrado y conservar el estado para diagnóstico. Evaluar una corrección hacia adelante o recuperar el respaldo en una instancia descartable y cotejarla antes de una restauración autorizada. Registrar cuál fue el último paso confirmado, incluyendo el estado del ledger. No usar `db push` ni ejecutar un rollback destructivo automático.

```bash
set -e
turnly_qa_plan=$(mktemp /ruta/privada/turnly-qa-plan.XXXXXX)
for migration in \
  20261118000100_owner_operations \
  20261118000200_owner_insights \
  20261119000100_atomic_onboarding \
  20261123000100_restrict_public_truncate \
  20261123000200_commercial_subscriptions \
  20261123000300_mercadopago_saas_adapter \
  20261123000400_privacy_requests \
  20261123000500_superadmin_directory \
  20261124000100_qa_security_gates \
  20261129052459_booking_cash_permissions
do
  sha256sum "supabase/migrations/${migration}.sql"
  printf '\n-- %s\n' "$migration" >> "$turnly_qa_plan"
  sed -E '/^(begin|commit);$/Id' "supabase/migrations/${migration}.sql" >> "$turnly_qa_plan"
done
```

El comando de ledger se ejecuta únicamente después del cotejo posterior, con la misma autorización del cambio SQL y sin pasar contraseñas en argumentos.

```bash
supabase migration repair --remote=hwrlimcunbenxsvfbklr --status applied \
  20261118000100 20261118000200 20261119000100 20261123000100 20261123000200 \
  20261123000300 20261123000400 20261123000500 20261124000100 20261129052459
```

## Checklist de validación y lanzamiento

- [ ] Autorizar y comprobar override Secret. Autorizar por separado la aplicación del manifiesto a QA y el Preview con SHA identificado.
- [ ] Autorizar callback exacto y buzón capturado de QA, más escrituras explícitas de dos comercios y tres identidades sintéticas. Probar email de alta, login, recuperación, cierre de sesión, alta de comercio, servicios, profesionales y horarios. Comprobar agenda, inicio y fin de atención, caja, historial y negativas entre comercios y roles. Eliminar los datos sintéticos sólo mediante una limpieza aprobada.
- [ ] En Sandbox con base descartable, origen HTTPS y credenciales exclusivamente de prueba, recorrer suscripción, renovación, baja, seña, saldo, rechazo y devolución. Verificar firma, duplicados, reintentos, orden de eventos y conciliación. Registrar IDs del ensayo y estados sin copiar credenciales ni datos de pago.
- [ ] Repetir regresiones de CI en el SHA de integración, verificar responsive con perfiles reales de QA, monitoreo y rollback. Mantener el PR de referencia sin merge hasta la aprobación de integración. La habilitación comercial requiere autorización independiente.

Para integrar, cotejar de nuevo ambas puntas remotas y revisar `git diff bed2b49..turnly-preparacion-local`. Tras autorización, publicar primero en la rama de preparación con Vercel Git deshabilitado y esperar sus jobs. Si el PR #31 conserva `bed2b49`, la integración a su rama admite fast-forward después de revisión. Ante una punta distinta, revisar los commits concurrentes antes de integrar. Conservar el PR existente.
