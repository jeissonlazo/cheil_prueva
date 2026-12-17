# Backend — NTS Hoteles

API REST en **Node.js + NestJS 12**, TypeScript, PostgreSQL y Prisma 7. El proyecto usa un monolito modular; no hay microservicios.

## Requisitos

- Node.js 24 y npm.
- PostgreSQL accesible (Neon o local).
- Credenciales de Cloudinary; el módulo de fotos las exige al iniciar.
- Resend para la recuperación de contraseña por correo.

## Configuración y arranque

```bash
cd backend
npm install
cp .env.example .env
npx prisma migrate deploy
npm run db:seed
npm run start:dev
```

La API se expone en `http://localhost:3000/api/v1`. La configuración de entorno está documentada en [.env.example](.env.example). Las migraciones se aplican con `prisma migrate deploy`; el seed es idempotente y crea los usuarios de desarrollo y los hoteles demo.

Credenciales de seed (solo desarrollo):

- `admin@nts.local` / `ChangeMe123!` — `ADMIN`
- `user@nts.local` / `ChangeMe123!` — `USER`

El seed puede configurarse con `SEED_ADMIN_*` y `SEED_USER_*`. El usuario `USER` existe para validar permisos y flujos públicos autenticados.

## Scripts

```bash
npm run start:dev       # desarrollo con recarga
npm run start:prod      # requiere npm run build
npm run build
npm test                # unitarias (Vitest)
npm run test:e2e        # E2E contra PostgreSQL (Vitest + Supertest)
npm run lint            # oxlint
npm run db:migrate      # crear/aplicar migraciones en desarrollo
npm run db:deploy       # aplicar migraciones en entornos desplegados
npm run db:seed
```

## Arquitectura

```text
src/
├── app.module.ts, app.setup.ts, main.ts
├── database/                 # PrismaService y ciclo de vida
├── generated/prisma/         # cliente Prisma generado
├── modules/
│   ├── auth/                 # login, registro, refresh, logout, recuperación
│   ├── users/
│   ├── hotels/               # CRUD, búsqueda, filtros, opciones y catálogo
│   ├── hotel-photos/         # firma y registro de fotos en Cloudinary
│   ├── rooms/                # tipos, unidades y disponibilidad
│   ├── reviews/              # reseñas y agregados de calificación
│   └── mail/                 # envío de códigos con Resend
└── common/                   # (planificado) filtros, requestId y utilidades
```

Reglas de negocio en servicios; acceso a datos encapsulado en PrismaService; DTOs separados para crear, actualizar, consultar y responder.

## Autenticación y autorización

- `JwtAuthGuard` y `RolesGuard` son guards globales; las rutas públicas usan `@Public()`.
- Login y registro devuelven un access token JWT y escriben el refresh token en una cookie `HttpOnly`, `Secure` en producción, con `SameSite` configurable (`REFRESH_COOKIE_SAMESITE`, `lax` por defecto) y ruta `/api/v1/auth`.
- Endpoints de autenticación: `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/forgot-password`, `POST /auth/verify-reset-code`, `POST /auth/reset-password`, `GET /auth/me`.
- El refresh token se rota en cada uso; se guarda su hash SHA-256 y se revoca la familia de sesión ante reutilización. El logout revoca el token presentado.
- El access token incluye `sub`, `role`, `iat`, `exp` y un `jti` único.
- Pendiente de cierre: rate limiting, Helmet, límite explícito de body, `requestId` y formato uniforme de errores.

## Hoteles, habitaciones y reseñas

- CRUD administrativo bajo `/api/v1/hotels`; el listado público solo muestra hoteles `ACTIVE`. Las rutas administrativas usan el mismo prefijo, no `/api/admin`.
- `GET /api/v1/hotels` admite búsqueda, filtros de calificación (`minRating`, `maxRating`), filtros avanzados (`minPrice`, `maxPrice`, `minStarCategory`, `minGuestScore`, `amenities`, `accommodationTypes`), fechas, ocupación, orden y paginación.
- `GET /api/v1/hotels/filter-options` es público; `GET /api/v1/hotels/amenity-catalog` requiere `ADMIN`.
- Tipos de habitación y unidades bajo `/api/v1/hotels/:hotelId/room-types` y `/room-units`; la disponibilidad está en `/api/v1/hotels/:hotelId/availability` y es informativa. No hay reservas en v1.
- Reseñas bajo `/api/v1/hotels/:hotelId/reviews`; el agregado se recalcula en la misma transacción que la escritura, bloqueando la fila del hotel.
- `Hotel.accommodationType` usa `HOTEL | APARTMENT | RESORT | HOSTEL`; `propertyType` se conserva como alias legado.

## Fotografías

1. El frontend pide una firma temporal con `POST /api/v1/hotels/:hotelId/photos/upload-signature` (ADMIN).
2. Sube la imagen directamente a Cloudinary.
3. Registra los metadatos con `POST /api/v1/hotels/:hotelId/photos`; la API verifica la imagen en Cloudinary.
4. Se pueden editar metadatos, marcar una principal y eliminar la foto.

La única integración de almacenamiento es Cloudinary; no hay soporte local/S3 en este alcance. El API Secret nunca se envía al navegador.

## Base de datos y seed

- Motor: PostgreSQL; esquema y migraciones en [prisma/schema.prisma](prisma/schema.prisma) y [prisma/migrations](prisma/migrations).
- El seed es idempotente: usuarios, hoteles demo, servicios, habitaciones y reseñas; no elimina relaciones ajenas.
- Los agregados de reseñas (`ratingAvg`, `reviewCount`) se recalculan al finalizar el seed.
- La migración de Fase 7 conserva las etiquetas históricas de amenidades y las normaliza en `Amenity`/`HotelAmenity`.

## Pruebas

Las suites unitarias y E2E se ejecutan con Vitest. Las E2E usan PostgreSQL real; revisa `test/*.e2e-spec.ts` para los flujos de hoteles, reseñas, habitaciones, fotos, filtros avanzados y autenticación. El cliente Prisma debe estar generado (`npm install` ejecuta `prisma generate`).

## Observabilidad

El proyecto integra `@nestjs/observe` en [src/app.module.ts](src/app.module.ts). Sin `OBSERVE_APP_KEY` y `OBSERVE_APP_SECRET` no envía telemetría. Para conectarlo:

```bash
npx @nestjs/observe link
```

## Documentación

- [README raíz](../README.md): visión general, instalación y decisiones del proyecto.
- [README frontend](../frontend/README.md): experiencia pública, administración y flujos Angular.
- [Plan de implementación](../docs/implementation-plan.md): alcance, decisiones, notas históricas y pendientes.

## Despliegue de demo

El backend está preparado para Render mediante el [Blueprint raíz](../render.yaml): build con migraciones, seed inicial y variables de entorno declaradas. El frontend se despliega en Vercel y la base en Neon; el proceso completo, las variables y la configuración cross-site (`SameSite=none`) están documentados en el [README raíz](../README.md#despliegue-de-demo-vercel--render--neon--cloudinary).

## Pendientes de cierre

- Seguridad transversal: Helmet, límite de body, rate limiting, `requestId` y errores uniformes.
- Validación de variables de entorno al arranque.
- Health/readiness y Swagger/OpenAPI.
- Ejecutar y verificar el despliegue real en Render/Vercel/Neon.
- Revisar protección CSRF/Origin de refresh/logout con la cookie cross-site.
