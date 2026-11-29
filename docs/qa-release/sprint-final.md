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

El [procedimiento vigente de validación real](validacion-real.md#once-migraciones-y-recuperación) reemplaza el manifiesto inicial de diez archivos.

## Checklist de validación y lanzamiento

- [ ] Autorizar y comprobar override Secret. Autorizar por separado la aplicación del manifiesto a QA y el Preview con SHA identificado.
- [ ] Autorizar callback exacto y buzón capturado de QA, más escrituras explícitas de dos comercios y tres identidades sintéticas. Probar email de alta, login, recuperación, cierre de sesión, alta de comercio, servicios, profesionales y horarios. Comprobar agenda, inicio y fin de atención, caja, historial y negativas entre comercios y roles. Eliminar los datos sintéticos sólo mediante una limpieza aprobada.
- [ ] En Sandbox con base descartable, origen HTTPS y credenciales exclusivamente de prueba, recorrer suscripción, renovación, baja, seña, saldo, rechazo y devolución. Verificar firma, duplicados, reintentos, orden de eventos y conciliación. Registrar IDs del ensayo y estados sin copiar credenciales ni datos de pago.
- [ ] Repetir regresiones de CI en el SHA de integración, verificar responsive con perfiles reales de QA, monitoreo y rollback. Mantener el PR de referencia sin merge hasta la aprobación de integración. La habilitación comercial requiere autorización independiente.

Para integrar, cotejar de nuevo ambas puntas remotas y revisar `git diff bed2b49..turnly-preparacion-local`. Tras autorización, publicar primero en la rama de preparación con Vercel Git deshabilitado y esperar sus jobs. Si el PR #31 conserva `bed2b49`, la integración a su rama admite fast-forward después de revisión. Ante una punta distinta, revisar los commits concurrentes antes de integrar. Conservar el PR existente.
