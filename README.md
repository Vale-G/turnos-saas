# Turnly

Turnly es una aplicación SaaS para que negocios administren servicios, profesionales, disponibilidad, reservas, clientes, caja e informes. La aplicación utiliza páginas públicas de reserva y un panel autenticado.

## Stack

- Next.js 16 con App Router, React 19 y TypeScript.
- Supabase para autenticación, PostgreSQL y políticas RLS.
- Mercado Pago para checkout, señas y suscripciones.
- Resend para notificaciones.
- Tailwind CSS 4.

## Desarrollo local

Requisitos: Node.js compatible con las dependencias fijadas en `package-lock.json` y npm.

```bash
npm ci
npm run dev
```

## Controles

```bash
npm test
npm run lint
npm run typecheck
npm run build
```

Los controles locales no sustituyen las pruebas de integración, RLS, concurrencia ni E2E. La CI de GitHub Actions es la evidencia de referencia para cada commit; consultar [Pruebas y CI](docs/TESTING.md).

## Documentación técnica

- [Contexto rápido para agentes](docs/AI_CONTEXT.md)
- [Resumen del producto](docs/PROJECT_OVERVIEW.md)
- [Arquitectura](docs/ARCHITECTURE.md)
- [Seguridad](docs/SECURITY.md)
- [Base de datos y RLS](docs/DATABASE_AND_RLS.md)
- [Pagos y suscripciones](docs/PAYMENTS.md)
- [Pruebas y CI](docs/TESTING.md)
- [Roadmap y puertas de salida](docs/ROADMAP.md)
- [Changelog](docs/CHANGELOG.md)

## Seguridad y despliegues

No usar credenciales, pagos ni datos reales en pruebas. No aplicar migraciones ni cambios RLS sobre producción desde una rama de trabajo. No fusionar ni desplegar una candidata sin revisión independiente y aprobación explícita. Un Preview en estado READY no demuestra que esté conectado a un Supabase de QA ni que los flujos funcionales estén aprobados.
