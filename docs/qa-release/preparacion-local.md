# Preparación local de la candidata

**NO-GO comercial.** Base de este trabajo: `bed2b4979540a105f03585534c135ef960da1abc`. El PR #31 seguía abierto, en borrador y con esa punta al consultar GitHub. La rama local que partía de `67d18a0` se conservó.

## Vercel Preview

El conector autenticado confirmó nueve overrides de rama y cero despliegues, sin solicitar descifrado. Hay un solo override de `SUPABASE_SERVICE_ROLE_KEY` con destino exclusivo Preview y rama `codex/turnly-release-qa-gates`. Sigue con `type: plain` y `visibility: config`. Seis variables generales abarcan Preview y Production. Los nueve overrides incluyen las seis claves solapadas, pero el relevamiento de metadatos no acredita sus valores ni las firmas de los JWT. Tampoco se observaron variables generales de correo o cron.

La CLI instalada 66.6.0 ofrece la actualización de un override existente por proyecto, entorno y rama. `--type secret` pide la visibilidad Secret de una variable del proyecto. No hace falta crear un objeto compartido. La CLI actualiza el valor y tipo juntos. La API ofrece `PATCH /v9/projects/{projectId}/env/{envId}` con `type` y `value` opcionales, pero la conversión sin reenviar el valor no está comprobada. El rechazo previo de la interfaz sigue siendo la única evidencia de esa vía.

Tras autorizar la actualización, usar la cuenta propietaria y una fuente privada que entregue exactamente el JWT vigente de QA por stdin. Si la CLI carece de sesión, iniciar primero `vercel login`. Ejecutar desde la cuenta y el alcance del proyecto confirmados.

```bash
vercel env update SUPABASE_SERVICE_ROLE_KEY \
  --project prj_06p3hERcVbFVzTrZGO2sfAo9UJ9M \
  --environment preview --git-branch codex/turnly-release-qa-gates \
  --type secret < /ruta/privada/al/JWT-vigente-de-QA
```

Volver a listar sin descifrado. Comparar ID, nombre, destino y rama, y exigir `type: sensitive` y `visibility: secret` antes de autorizar el deployment. Si Vercel rechaza la actualización, conservar el override y registrar el código de error sin incluir el cuerpo que pudiera contener valores.

La guarda local exige la rama candidata y ambos interruptores desactivados. Deriva el origen público de `VERCEL_URL` y falla si hay un origen público contradictorio. Antes del deployment autorizado, comprobar que Vercel exponga las variables de sistema y aporte metadatos Git del commit. La verificación con credenciales reales, redirects de Auth y la configuración efectiva del despliegue quedan para ese control.

## Supabase y pagos

Se conserva el PASS previo de recuperación y ensayo de nueve migraciones documentado en [recuperación y activación](recovery-and-activation.md). Mantener las 11 equivalencias históricas y el respaldo fuera de Git. QA principal queda pendiente de autorización específica para migrar o escribir datos de prueba.

El conector informó `ACTIVE_HEALTHY` y PostgreSQL `17.6.1.104`. El historial conserva 11 entradas y termina en `20261118143016 reminder_delivery`. Las migraciones de la candidata siguen pendientes.

El Sandbox SaaS exige `TURNLY_SAAS_SANDBOX_SUPABASE_REF`, una URL Supabase que coincida con esa referencia, credenciales de prueba y un origen HTTPS dedicado. Rechaza QA principal, producción y los entornos Vercel Preview y Production. Mercado Pago real queda BLOCKED hasta autorizar origen, base descartable, credenciales de prueba y operaciones del proveedor.

## Evidencia y alcance

| Control | Resultado |
| --- | --- |
| CI de la base remota | PASS en lint, suite sintética, PostgreSQL nativo y job de build con pruebas HTTP y Chromium. [Controles del PR #31](https://github.com/Vale-G/turnos-saas/actions/runs/45625718669). |
| Suite local | PASS en 20/20 archivos ejecutados secuencialmente. Las regresiones agregadas después para aislamiento Preview y Sandbox también pasaron en la ejecución focalizada. |
| ESLint | PASS en el repositorio durante la iteración y en los archivos de código definitivos. |
| Dependencias de producción | PASS. `npm audit --omit=dev` reportó cero vulnerabilidades. |
| HTTP con Next local | PASS con Auth y PostgREST simulados en loopback. Cubrió errores de validación, alta y gestión de reserva, historial privado, suscripción inactiva, formularios de recuperación y JSON nulo en notificaciones. |
| Chromium local | PASS con Auth simulado. Portada y formularios sin desborde a 360, 768 y 1280 px, teclado y persistencia del modo oscuro. Alta a 390 px con fallo de transporte, segundo intento y callback de confirmación al origen activo. |
| Notificaciones | Corrección local del JSON nulo, idempotencia de envío y tratamiento de errores. Entrega real no ejecutada. |
| Build local inicial | FAIL al descargar Inter de Google Fonts. Se incorporó Inter Variable v4.1 con licencia SIL OFL y `next/font/local`. El binario completo pesa 352240 bytes antes de transferirlo. [Fuente y licencia](https://github.com/rsms/inter/tree/v4.1). |
| Build de producción y TypeScript | PASS local con `npm run build -- --webpack` y variables sintéticas. Generó 47 páginas estáticas. Turbopack quedó BLOCKED por el socket interno de PostCSS en este host. La configuración predeterminada de CI conserva Turbopack. |
| Bundle público | PASS. El build local contiene la clave pública sintética en 19 archivos y la búsqueda de la clave privada sintética en `.next/static` no encontró coincidencias. CI ahora incorpora el control de la clave privada. |
| Concurrencia con PostgreSQL 17 en esta sesión | No ejecutada. El servidor nativo 17 no está instalado y el socket de Docker denegó el acceso. Se conserva la evidencia existente de CI y la recuperación privada. |
| Autenticación, onboarding y agenda con datos del entorno | BLOCKED por falta de una instancia de prueba aprobada con Auth real. Se conserva la [matriz previa por módulo](README.md#cobertura-por-módulo), incluida la evidencia histórica de reservas, agenda y aislamiento local. |
| Caja, Insights, suscripción y superadministración | Cobertura sintética en la suite o evidencia histórica según el módulo. Quedan pendientes recorridos completos con usuarios reales de prueba, incluyendo roles y recuperación de errores. |
| UX y accesibilidad | Evidencia histórica de reserva y panel, con pruebas automatizadas de portada y formularios. Falta certificar la navegación completa del producto en móvil, tablet y escritorio con ambos roles operativos. |
