# Plan de implementación — Gestión de hoteles (Development Test NTS)

> **Estado:** propuesta lista para ejecutar.
> **Base:** [enunciado original](../Development%20Test.pdf), [arquitectura backend](./nts_backend_architecture_requirements.md), [arquitectura frontend](./nts_frontend_architecture_best_practices.md), [reglas de negocio, API, seguridad y errores](./nts_business_rules_api_security_availability_errors.md).

## 1. Contexto y punto de partida

El enunciado original pide:

- **Backend** con API REST (originalmente .NET Core) para un CRUD de hoteles administrado y listado/filtrado por **nombre** y/o **calificación**.
- **Frontend Angular** para dos perfiles:
  - **Administrador:** crear, listar, editar y eliminar hoteles.
  - **Usuario público:** landing page breve de la cadena hotelera, listado de hoteles y búsqueda por nombre o calificación.
- Aplicación **responsive**, con separación de responsabilidades, escalabilidad, reutilización y configuración por entornos.

Los tres documentos complementarios amplían el alcance y proponen el stack **Angular + Spartan UI + Tailwind + BEM / NestJS + PostgreSQL + Prisma**.

## 2. Decisiones confirmadas

| Tema | Decisión |
| --- | --- |
| Stack backend | **NestJS + TypeScript + PostgreSQL + Prisma** (sustituye .NET Core). |
| Alcance funcional | **Ampliado sin reservas**: hoteles, fotos, tipos de habitación, unidades físicas, disponibilidad por fechas, reseñas individuales y calificación calculada. |
| Entregable de este plan | `docs/implementation-plan.md`. |

> ⚠️ **Riesgo crítico:** el PDF original exige .NET Core y el proyecto usará NestJS. Según la advertencia del documento de reglas (§12), se debe **confirmar con el evaluador** que la sustitución es aceptable. Si .NET fuera obligatorio, el contrato OpenAPI, las reglas de negocio y el diseño de datos de este plan siguen siendo reutilizables; solo cambia la implementación del backend.

## 3. Alcance funcional

### 3.1 Incluido

- **Autenticación administrativa:** login con email/contraseña, JWT de acceso corto, rol `ADMIN`; usuario seed sin rol admin para validar `403`. Sin registro público de administradores.
- **CRUD de hoteles (admin):** crear, listar (incluye inactivos), ver detalle, editar parcialmente, activar/desactivar y eliminar físicamente.
- **Fotografías por URL:** alta, edición y baja; máximo una principal por hotel; validación de esquema `http/https`.
- **Calificación:** promedio de todas las reseñas individuales registradas; **no editable** directamente por el administrador; sin reseñas → `rating: null`, `reviewCount: 0`. Los usuarios autenticados pueden crear/actualizar/eliminar su propia reseña; no hay moderación de reseñas en v1.
- **Catálogo público (solo hoteles `ACTIVE`):** búsqueda parcial por nombre (insensible a mayúsculas), rango de calificación, orden por nombre/calificación, paginación y orden estable; todo en backend/PostgreSQL.
- **Habitaciones:** CRUD administrativo de tipos de habitación (`RoomType`) y unidades físicas (`RoomUnit`); número de habitación único dentro del hotel; unidades fuera de servicio no disponibles.
- **Disponibilidad por fechas:** `GET` público y administrativo con `checkIn`/`checkOut` (`YYYY-MM-DD`, intervalo semiabierto `[checkIn, checkOut)`), `guests`, capacidad y unidades activas; **solo lectura e informativa** (sin reservas, no garantiza inventario hasta una futura confirmación).
- **Transversales:** Swagger/OpenAPI, validación global de DTOs, formato uniforme de errores, `requestId`, logs estructurados, health/readiness, Helmet, CORS restrictivo, rate limit en login, manejo seguro de secretos.
- **Frontend Angular:** landing/catálogo, detalle con tipos y búsqueda de disponibilidad, login, panel admin (listado, formulario de hotel con secciones General/Fotos/Tipos/Unidades), guards, interceptor, estados loading/empty/success/error, responsive y accesibilidad.
- **Calidad y entrega:** Prisma migrations + seed, Docker Compose, pruebas unitarias/integración/E2E, README, repositorio público.

### 3.2 Excluido (fuera de alcance v1)

- Reservas, confirmación, cancelación, retenciones, pagos, tarifas por temporada, políticas de cancelación, check-in/out operativo.
- Moderación de reseñas y edición/eliminación de reseñas ajenas por parte de ADMIN.
- Carga binaria/almacenamiento de imágenes (solo URLs externas).
- Refresh tokens y logout con revocación (v1 solo access token; se podrá añadir después).
- Gestión de cuentas de usuario / registro público.
- Elasticsearch, Redis, caché distribuida, microservicios, Kubernetes.
- Edición manual de la calificación.

## 4. Resolución de discrepancias entre documentos

Los documentos no siempre coinciden; la implementación usará las siguientes convenciones únicas:

| Tema | Decisión para el plan |
| --- | --- |
| Listado paginado | `{ "items": [...], "pagination": { "page", "limit", "totalItems", "totalPages" } }` (documento de reglas). |
| Búsqueda por nombre | Query param `search` (parcial, `ILIKE`); no se utiliza `name`. |
| Filtro de calificación | `minRating`/`maxRating` sobre el promedio; sin filtro exacto `rating`. |
| Límite de página | Máximo **50** (documento de reglas). |
| Ordenamiento | `sortBy` ∈ {`name`, `rating`}; `sortOrder` ∈ {`asc`, `desc`}; desempate por `id` para orden estable; hoteles sin reseñas al final en ambos sentidos (`NULLS LAST`). |
| Estado y eliminación | `PATCH .../status` para activar/desactivar; `DELETE` es **físico**. |
| Calificación | Calculada desde todas las reseñas registradas; nunca aceptada en DTOs de creación/edición; columna interna `rating_avg`, propiedad API `rating`. |
| Health | `/api/health` y `/api/health/ready` (fuera del prefijo `/api/v1`). |
| Swagger/OpenAPI | `/api/docs` (UI) y `/api-json` (documento). |
| Errores | Formato estándar con `statusCode`, `code`, `message`, `details?`, `requestId`; validación con **400** (`VALIDATION_ERROR`), no 422. |
| DTOs | Separados para crear, actualizar, consultar y responder; nunca exponer entidades Prisma. |
| Precio | `basePrice` + `currency` (ISO 4217, default `COP`) incluidos en `RoomType`. |
| Zona horaria | Campo `timezone` (IANA) en `Hotel` para validar `checkIn >= hoy`; default propuesto `America/Bogota` (a confirmar). |
| Token en frontend | Bearer en `Authorization`; token en memoria + `sessionStorage` para sobrevivir recarga; se documenta el riesgo XSS y la alternativa HttpOnly cookie + CSRF (a confirmar). |
| Idioma | UI y mensajes legibles en español; `code` de error estable en inglés. |

## 5. Arquitectura de la solución

### 5.1 Estructura del repositorio

```text
prueva_sansung/
├── backend/                 # NestJS + Prisma
├── frontend/                # Angular (standalone, feature-based)
├── docs/
│   ├── nts_backend_architecture_requirements.md
│   ├── nts_frontend_architecture_best_practices.md
│   ├── nts_business_rules_api_security_availability_errors.md
│   └── implementation-plan.md
├── Development Test.pdf
├── docker-compose.yml       # postgres + backend (+ frontend opcional)
├── .gitignore
└── README.md
```

### 5.2 Backend — monolito modular por capas

Módulos NestJS y responsabilidades:

| Módulo | Responsabilidad |
| --- | --- |
| `DatabaseModule` | Ciclo de vida del cliente Prisma. |
| `ConfigModule` | Configuración por entorno y validación de variables obligatorias al iniciar. |
| `AuthModule` | Login, emisión/validación de JWT, estrategia Passport. |
| `UsersModule` | Consulta de usuarios para autenticación; sin endpoints de gestión en v1. |
| `HotelsModule` | CRUD de hoteles, estado, eliminación física, fotos y listado público. |
| `RoomsModule` | Tipos de habitación, unidades físicas y cálculo de disponibilidad. |
| `ReviewsModule` | CRUD de la reseña propia, listado público paginado, cálculo transaccional de `ratingAvg` y `reviewCount`. |
| `HealthModule` | `/api/health` y `/api/health/ready`. |
| `Common` | Guards (`JwtAuthGuard`, `RolesGuard`), decoradores (`@Roles`, `@CurrentUser`), filtro global de excepciones, interceptor/middleware de `requestId`, pipe de validación, interceptores de logging. |

Capas: **Presentación** (controllers, guards, pipes, interceptores) → **Aplicación** (services/casos de uso) → **Dominio** (reglas en servicios bien delimitados) → **Infraestructura** (PrismaService y repositorios). Los controllers no contienen reglas de negocio ni SQL; los services no dependen de objetos HTTP; el acceso a datos queda encapsulado.

Estructura de carpetas sugerida:

```text
backend/
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
├── src/
│   ├── main.ts
│   ├── app.module.ts
│   ├── common/{decorators,filters,guards,interceptors,pipes}/
│   ├── config/{configuration.ts,env.validation.ts}
│   ├── database/{database.module.ts,prisma.service.ts}
│   ├── auth/{auth.module.ts,auth.controller.ts,auth.service.ts,strategies/,dto/}
│   ├── users/{users.module.ts,users.service.ts}
│   ├── hotels/{hotels.module.ts,hotels.controller.ts,admin-hotels.controller.ts,
│   │          hotels.service.ts,hotels.repository.ts,photos/,dto/}
│   ├── rooms/{rooms.module.ts,room-types/,room-units/,availability/,dto/}
│   ├── reviews/{reviews.module.ts,review-aggregate.service.ts}
│   └── health/{health.module.ts,health.controller.ts}
├── test/{app.e2e-spec.ts,hotels.e2e-spec.ts,rooms.e2e-spec.ts}
├── .env.example
├── Dockerfile
├── docker-compose.yml
├── package.json
└── README.md
```

Transversal del backend:

1. `ValidationPipe` global con `whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`.
2. Filtro global de excepciones → formato estándar de error con `requestId`.
3. `requestId` por petición: se acepta uno del cliente solo si cumple formato/longitud (UUID); si no, se genera; se propaga a logs, al header `X-Request-Id` y al cuerpo de error.
4. Logger estructurado (Pino o logger Nest) con `timestamp`, `level`, `message`, `requestId`, `method`, `path`, `statusCode`, `durationMs`, `userId`, `errorCode`; sin contraseñas, tokens, cookies ni payloads de login.
5. Seguridad HTTP: Helmet, CORS por orígenes configurados, límite de tamaño de request, rate limit en login (`429`), HTTPS en producción.
6. Configuración validada al arranque; `.env` fuera de Git y `.env.example` ficticio.

### 5.3 Frontend — feature-based (Angular standalone)

```text
frontend/src/app/
├── core/
│   ├── auth/auth.service.ts, auth.models.ts
│   ├── guards/admin.guard.ts
│   ├── interceptors/auth.interceptor.ts, error.interceptor.ts
│   ├── services/notification.service.ts
│   └── models/ (contratos alineados con OpenAPI)
├── shared/
│   ├── components/{page-header,loading-state,empty-state,confirm-dialog,pagination,rating}/
│   ├── models/{api-response.model.ts,api-error.model.ts}
│   └── utils/
├── features/
│   ├── public/{pages/{landing-page,hotel-detail-page},components/{hotel-card,hotel-filters,room-type-card,availability-search-form},services/public-hotels.service.ts}
│   ├── admin/{pages/{admin-dashboard,admin-hotel-list,hotel-create,hotel-edit},components/{hotel-form,hotel-photo-manager,room-type-form,room-unit-table},services/admin-hotels.service.ts}
│   └── auth/pages/login-page/
├── app.config.ts
├── app.routes.ts
└── app.component.ts
```

- **UI:** Spartan UI como base de componentes interactivos; Tailwind para layout/responsive/utilidades; **BEM** para estilos propios. Verificar en la documentación vigente y en la versión instalada nombres de imports, selectores y comandos; fijar versiones compatibles en el lockfile.
- **Rutas:** `/` (landing + catálogo), `/hotels/:id` (detalle), `/login`, `/admin` (dashboard, `ADMIN`), `/admin/hotels`, `/admin/hotels/new`, `/admin/hotels/:id/edit`. Lazy loading por feature y `adminGuard` en rutas administrativas.
- **Estado:** Signals para estado local/derivado; RxJS para HTTP, cancelación y composición; sin NgRx. Cada vista maneja `loading`, `success`, `empty`, `error` (con reintento cuando aplique).
- **Sincronización de contratos:** modelos TypeScript alineados con OpenAPI; se recomienda generarlos desde `/api-json` (p. ej. `openapi-typescript`) como script, con fallback manual si el tiempo no lo permite.

### 5.4 Flujo de una petición

1. Angular llama a la API (interceptor adjunta token y normaliza errores).
2. Controller recibe y valida parámetros con DTOs (`ValidationPipe`).
3. Guards verifican autenticación y rol en endpoints privados.
4. Service de aplicación ejecuta el caso de uso y reglas de negocio.
5. Repositorio/Prisma consulta o modifica PostgreSQL.
6. Se devuelve un DTO de respuesta (nunca la entidad Prisma) con el código HTTP correspondiente.

## 6. Modelo de datos (Prisma)

### 6.1 Entidades

| Entidad | Campos clave | Reglas |
| --- | --- | --- |
| `User` | `id` UUID, `email` único (≤180), `passwordHash`, `role` (`USER`/`ADMIN`), `isActive`, timestamps | Sin registro público. Seed crea admin y un usuario no-admin para probar `403`. |
| `Hotel` | `id` UUID, `name` (1–150, trim), `description` (opcional), `address` (≤250), `city` (≤100), `country` (≤100), `timezone` IANA, `status` (`ACTIVE`/`INACTIVE`), `ratingAvg` (nullable), `reviewCount` (default 0), timestamps | Nombre obligatorio; duplicados permitidos (UUID distinto); `rating` no editable; público solo `ACTIVE`. |
| `HotelPhoto` | `id`, `hotelId`, `url`, `altText?`, `sortOrder`, `isPrimary`, timestamps | Máximo una principal por hotel; solo `http/https`. |
| `HotelReview` | `id`, `hotelId`, `userId`, `rating` (entero 1–5), `comment?`, timestamps | Unique `(hotelId, userId)`; FK en cascada a `Hotel` y `User`; todas las reseñas cuentan; endpoints propios de Fase 6 y sin moderación en v1. |
| `RoomType` | `id`, `hotelId`, `name`, `description?`, `capacity` (>0), `bedConfiguration?`, `basePrice` (≥0), `currency` (ISO 4217, default `COP`), `isActive`, timestamps | Preview de tipo comercial. |
| `RoomUnit` | `id`, `hotelId`, `roomTypeId`, `roomNumber` (≤20), `status` (`ACTIVE`/`OUT_OF_SERVICE`), timestamps | `roomNumber` único dentro del hotel; la unidad debe pertenecer al hotel del tipo. |
| `Reservation` | — | **No se crea en v1.** El esquema queda preparado para añadirla sin cambiar `RoomType`/`RoomUnit`. |

> `RoomUnit.hotelId` se mantiene (además de `roomTypeId`) para poder aplicar la restricción `UNIQUE (hotelId, roomNumber)` en PostgreSQL; el servicio valida que `roomTypeId` pertenezca a ese hotel.

> **Actualización Fase 4 (implementada):** el modelo final difiere de la tabla anterior en estos puntos:
> - `RoomType.status` (`ACTIVE`/`INACTIVE`) reemplaza a `isActive`; `name` es único por hotel y se añadieron `CHECK` de capacidad y precio.
> - `RoomUnit.status` usa `AVAILABLE`/`MAINTENANCE`/`INACTIVE`; se añadió `floor` opcional; se mantiene `hotelId` y `UNIQUE(hotelId, roomNumber)`.
> - `Reservation` sigue sin crearse. La disponibilidad es informativa y el solapamiento `[checkIn, checkOut)` está aislado en `ReservationAvailabilityProvider` (proveedor vacío) para conectarlo cuando existan reservas.
> - Los endpoints de habitaciones se exponen bajo `/api/v1/hotels/:hotelId/...` (GET público de tipos/disponibilidad y mutaciones ADMIN), no bajo `/api/v1/admin/...`.
> - Eliminar un tipo con unidades devuelve `409`. `checkIn` no anterior a hoy se valida con la fecha local del servidor mientras `Hotel` no tenga `timezone`.

> **Actualización Fase 5 (implementada):**
> - `Hotel` añade `ratingAvg` (nullable) y `reviewCount` (default 0), expuestos como `rating` y `reviewCount` en la respuesta. Sin reseñas, `rating` es `null` y `reviewCount` es 0; el módulo de reseñas y los filtros/orden por calificación siguen pendientes.
> - La respuesta de hotel (listado y detalle) añade `primaryPhotoUrl` con la foto principal o `null`. Se calcula incluyendo la relación `photos` en la misma consulta, sin N+1.
> - Migración aplicada: `20261215190000_hotel_rating_review_count`. El seed no asigna calificaciones artificiales.
> - `Hotel` sigue sin `timezone`; la disponibilidad mantiene la validación con la fecha local del servidor.

> **Actualización búsqueda avanzada (implementada):**
> - Nuevo enum `HotelPropertyType` (`HOTEL`, `APARTMENT`, `RESORT`, `HOSTEL`) y columna `Hotel.propertyType` (default `HOTEL`) con migración `20261215200000_hotel_property_type` e índice `(status, propertyType)`. El seed asigna tipos variados a los hoteles demo.
> - La disponibilidad acepta `rooms` (default 1). Regla v1: `guestsPerRoom = ceil(guests / rooms)`; se exige un tipo `ACTIVE` con `capacity >= guestsPerRoom` y al menos `rooms` unidades disponibles del mismo tipo. No se combinan tipos de habitación distintos.
> - El catálogo puede filtrar por disponibilidad antes de paginar mediante `AvailabilityService.findAvailableHotelIds`; el proveedor de reservas (vacío en v1) sigue siendo el punto de extensión para descontar solapamientos.

> **Actualización tarjeta pública (implementada):**
> - `Hotel.amenities` es `String[]` (default vacío), con migración `20261215210000_hotel_amenities`; el seed carga amenidades de ejemplo. El DTO admin acepta hasta 30 amenidades de 40 caracteres y el servicio recorta/elimina vacíos/deduplica.
> - `HotelResponseDto` añade `amenities`, `priceFrom` y `currency`. `priceFrom`/`currency` no se persisten: se calculan con el tipo de habitación `ACTIVE` de menor `basePrice` incluido en la consulta de listado/detalle.
> - La tarjeta pública muestra media o placeholder “Foto del hotel”, badge de tipo, favorito local (`localStorage`), ciudad/país, reseñas reales o “Sin reseñas”, hasta 3 amenidades y “+N más”, precio “Desde” y CTA “Ver hotel”.
> - Siguen fuera de alcance las ofertas, la cancelación gratuita y los barrios/zonas; no se muestran datos inventados. La calificación usa la escala existente 0–5.

> **Actualización Fase 6 (implementada):**
> - Nuevo modelo `HotelReview` (`id`, `hotelId`, `userId`, `rating` entero 1–5, `comment?`, timestamps) con migración `20261215230000_hotel_reviews`, unique `(hotelId, userId)`, CHECK de rating y FK en cascada a `Hotel` y `User`. `User` y `Hotel` incorporan la relación `hotelReviews`/`reviews`.
> - `HotelReviewsService` hace upsert/delete de la reseña propia y recalcula `ratingAvg` (Decimal 3,2) y `reviewCount` dentro de la misma transacción Prisma, bloqueando la fila del hotel con `SELECT ... FOR UPDATE`.
> - `HotelQueryDto` añade `minRating`, `maxRating` (1–5) y `sortBy=rating`; el índice `(status, rating_avg)` se añadió en `20261215240000_hotel_rating_index`.
> - El seed crea 10 reseñas demo con las cuentas `admin@nts.local` y `user@nts.local` y recalcula los agregados.

> **Actualización Fase 7 (implementada):**
> - Migración `20261215250000_phase7_advanced_filters`: el enum `HotelPropertyType` pasa a `HotelAccommodationType` y la columna `property_type` a `accommodation_type` conservando datos e índice; se añade `Hotel.starCategory` (`Int?`, CHECK 1–5) con índice `(status, star_category)`.
> - Nuevo catálogo `Amenity` (`id`, `code` único, `name`, `isFilterable`) y relación `HotelAmenity` (`hotelId`, `amenityId`, `sortOrder`; PK compuesta, FK en cascada e índice por `amenityId`). La migración conserva todas las etiquetas históricas de `Hotel.amenities`: inserta los cinco servicios iniciales filtrables, mapea etiquetas conocidas a códigos estables y las desconocidas a `LEGACY_<hash>` no filtrables; verifica catálogo y relaciones antes de eliminar la columna antigua.
> - El seed es idempotente: 15 servicios de catálogo (cinco filtrables), 48 relaciones, categorías `5/4/3/2` y nulas, y precios reales variados por hotel. Repetir el seed mantiene los conteos y no elimina relaciones ajenas.
> - `propertyType`, `minRating` y `maxRating` se conservan como contrato legado; el modelo Prisma usa `accommodationType`. El detalle de la API y de la UI está en `frontend/README.md`.

### 6.2 Propuesta de `schema.prisma`

```prisma
generator client { provider = "prisma-client-js" }
datasource db { provider = "postgresql"; url = env("DATABASE_URL") }

enum Role { USER ADMIN }
enum HotelStatus { ACTIVE INACTIVE }
enum ReviewStatus { PENDING APPROVED REJECTED }
enum RoomUnitStatus { ACTIVE OUT_OF_SERVICE }

model User {
  id           String   @id @default(uuid()) @db.Uuid
  email        String   @unique @db.VarChar(180)
  passwordHash String   @map("password_hash") @db.Text
  role         Role     @default(USER)
  isActive     Boolean  @default(true) @map("is_active")
  createdAt    DateTime @default(now()) @map("created_at") @db.Timestamptz()
  updatedAt    DateTime @updatedAt @map("updated_at") @db.Timestamptz()
  @@map("users")
}

model Hotel {
  id          String      @id @default(uuid()) @db.Uuid
  name        String      @db.VarChar(150)
  description String?     @db.Text
  address     String?     @db.VarChar(250)
  city        String?     @db.VarChar(100)
  country     String?     @db.VarChar(100)
  timezone    String      @default("America/Bogota") @db.VarChar(64)
  status      HotelStatus @default(ACTIVE)
  ratingAvg   Decimal?    @map("rating_avg") @db.Decimal(3, 2)
  reviewCount Int         @default(0) @map("review_count")
  createdAt   DateTime    @default(now()) @map("created_at") @db.Timestamptz()
  updatedAt   DateTime    @updatedAt @map("updated_at") @db.Timestamptz()

  photos    HotelPhoto[]
  reviews   Review[]
  roomTypes RoomType[]
  roomUnits RoomUnit[]

  @@index([status])
  @@index([status, ratingAvg])
  @@index([name])
  @@map("hotels")
}

model HotelPhoto {
  id        String   @id @default(uuid()) @db.Uuid
  hotelId   String   @map("hotel_id") @db.Uuid
  url       String   @db.Text
  altText   String?  @map("alt_text") @db.VarChar(200)
  sortOrder Int      @default(0) @map("sort_order")
  isPrimary Boolean  @default(false) @map("is_primary")
  createdAt DateTime @default(now()) @map("created_at") @db.Timestamptz()
  updatedAt DateTime @updatedAt @map("updated_at") @db.Timestamptz()

  hotel Hotel @relation(fields: [hotelId], references: [id], onDelete: Cascade)

  @@index([hotelId])
  @@map("hotel_photos")
}

model Review {
  id        String       @id @default(uuid()) @db.Uuid
  hotelId   String       @map("hotel_id") @db.Uuid
  rating    Int
  comment   String?      @db.Text
  status    ReviewStatus @default(PENDING)
  deletedAt DateTime?    @map("deleted_at") @db.Timestamptz()
  createdAt DateTime     @default(now()) @map("created_at") @db.Timestamptz()
  updatedAt DateTime     @updatedAt @map("updated_at") @db.Timestamptz()

  hotel Hotel @relation(fields: [hotelId], references: [id], onDelete: Cascade)

  @@index([hotelId, status])
  @@map("reviews")
}

model RoomType {
  id               String   @id @default(uuid()) @db.Uuid
  hotelId          String   @map("hotel_id") @db.Uuid
  name             String   @db.VarChar(100)
  description      String?  @db.Text
  capacity         Int
  bedConfiguration String?  @map("bed_configuration") @db.VarChar(150)
  basePrice        Decimal  @map("base_price") @db.Decimal(12, 2)
  currency         String   @default("COP") @db.Char(3)
  isActive         Boolean  @default(true) @map("is_active")
  createdAt        DateTime @default(now()) @map("created_at") @db.Timestamptz()
  updatedAt        DateTime @updatedAt @map("updated_at") @db.Timestamptz()

  hotel Hotel      @relation(fields: [hotelId], references: [id], onDelete: Cascade)
  units RoomUnit[]

  @@index([hotelId, isActive])
  @@map("room_types")
}

model RoomUnit {
  id         String         @id @default(uuid()) @db.Uuid
  hotelId    String         @map("hotel_id") @db.Uuid
  roomTypeId String         @map("room_type_id") @db.Uuid
  roomNumber String         @map("room_number") @db.VarChar(20)
  status     RoomUnitStatus @default(ACTIVE)
  createdAt  DateTime       @default(now()) @map("created_at") @db.Timestamptz()
  updatedAt  DateTime       @updatedAt @map("updated_at") @db.Timestamptz()

  hotel    Hotel    @relation(fields: [hotelId], references: [id], onDelete: Cascade)
  roomType RoomType @relation(fields: [roomTypeId], references: [id], onDelete: Cascade)

  @@unique([hotelId, roomNumber])
  @@index([roomTypeId, status])
  @@map("room_units")
}
```

### 6.3 Restricciones e índices añadidos en migraciones SQL

Prisma no representa todas las restricciones nativas, así que se añaden a la migración:

```sql
ALTER TABLE reviews
  ADD CONSTRAINT reviews_rating_check CHECK (rating BETWEEN 1 AND 5);

ALTER TABLE room_types
  ADD CONSTRAINT room_types_capacity_check CHECK (capacity > 0),
  ADD CONSTRAINT room_types_base_price_check CHECK (base_price >= 0);

-- Máximo una fotografía principal por hotel
CREATE UNIQUE INDEX hotel_photos_one_primary
  ON hotel_photos (hotel_id)
  WHERE is_primary = TRUE;
```

- Índices ya declarados: `hotels(status)`, `hotels(status, ratingAvg)`, `hotels(name)`, `hotel_photos(hotel_id)`, `reviews(hotel_id, status)`, `room_types(hotel_id, isActive)`, `room_units(roomTypeId, status)` y únicos (`users.email`, `room_units(hotel_id, roomNumber)`).
- Opcional si el volumen lo justifica: `pg_trgm` + índice GIN sobre `hotels.name` para `ILIKE`; para la prueba basta `ILIKE`.

### 6.4 Cálculo de la calificación

- `HotelReviewsService` recalcula, dentro de la misma transacción que cualquier alta/actualización/eliminación de la reseña propia, `ratingAvg = AVG(rating)` y `reviewCount = COUNT(*)` de todas las reseñas del hotel. El `Decimal(3,2)` de PostgreSQL redondea a dos decimales; si no hay reseñas deja `ratingAvg = null` y `reviewCount = 0`.
- La operación bloquea la fila del hotel con `SELECT ... FOR UPDATE`, serializando escrituras concurrentes del mismo hotel. Si la reseña no existe al eliminar, responde 404; si el hotel no existe o no está `ACTIVE`, 404.
- Orden por calificación: `NULLS LAST` en `asc` y `desc`, con `id` como criterio secundario. Prisma admite `orderBy: { ratingAvg: { sort, nulls: 'last' } }`.
- En respuestas DTO, `Decimal` de Prisma se mapea a `number`; la propiedad API es `rating`. Los endpoints de reseñas están implementados en Fase 6; no hay moderación ni estado de aprobación en v1.

### 6.5 Seed (`prisma db seed`, idempotente)

- Administrador: `admin@nts.local` (contraseña vía variable de entorno de seed; se documenta en README una credencial ficticia de desarrollo).
- Usuario autenticado sin rol `ADMIN` (p. ej. `user@nts.local`) para probar `403`.
- 12 hoteles ficticios: activos e inactivos, con y sin reseñas (para `rating: null`), con amenities y tipos/unidades.
- 10 reseñas demo creadas con las cuentas `admin@nts.local` y `user@nts.local`; al final del seed se recalculan `ratingAvg` y `reviewCount` de todos los hoteles demo.
- 3 tipos de habitación por hotel y 6 unidades por hotel con estados `AVAILABLE`/`MAINTENANCE`/`INACTIVE`, números únicos dentro del hotel.

## 7. Contrato API (resumen)

### 7.1 Convenciones

- Prefijo `/api/v1`, JSON, propiedades `camelCase`, IDs UUID.
- Fechas de estancia `YYYY-MM-DD`; timestamps de auditoría ISO 8601 UTC.
- DTOs separados de crear/actualizar/consultar/responder; nunca exponer entidades Prisma.
- Respuesta paginada uniforme: `{ "items": [...], "pagination": { "page", "limit", "totalItems", "totalPages" } }`.

### 7.2 Endpoints

**Autenticación**

| Método | Endpoint | Acceso | Descripción |
| --- | --- | --- | --- |
| POST | `/api/v1/auth/login` | Público (rate limit) | Valida email/contraseña y devuelve access token JWT (`sub`, `role`, `iat`, `exp`) + usuario. Mensaje de error genérico. |

*(Refresh/logout no forman parte de v1.)*

**Hoteles públicos**

| Método | Endpoint | Acceso | Descripción |
| --- | --- | --- | --- |
| GET | `/api/v1/hotels` | Público | Lista/filtra/ordena/pagina hoteles `ACTIVE`. |
| GET | `/api/v1/hotels/:id` | Público | Detalle con fotos; `404` si inactivo o inexistente (sin revelar cuál). |
| GET | `/api/v1/hotels/:id/room-types` | Público | Tipos de habitación activos del hotel activo. |
| GET | `/api/v1/hotels/:id/availability` | Público | Disponibilidad informativa por fechas y huéspedes. |

**Administración — hoteles**

| Método | Endpoint | Acceso | Descripción |
| --- | --- | --- | --- |
| GET | `/api/v1/admin/hotels` | ADMIN | Listado administrativo (incluye inactivos; filtro `status`). |
| POST | `/api/v1/admin/hotels` | ADMIN | Crea hotel (`201`). |
| GET | `/api/v1/admin/hotels/:id` | ADMIN | Detalle administrativo con fotos, tipos y unidades. |
| PATCH | `/api/v1/admin/hotels/:id` | ADMIN | Actualización parcial. |
| PATCH | `/api/v1/admin/hotels/:id/status` | ADMIN | Activar/desactivar (`{ status }`). |
| DELETE | `/api/v1/admin/hotels/:id` | ADMIN | Eliminación física (`204`). |

**Administración — fotografías**

| Método | Endpoint | Acceso | Descripción |
| --- | --- | --- | --- |
| POST | `/api/v1/admin/hotels/:id/photos` | ADMIN | Alta de foto por URL (`201`). |
| PATCH | `/api/v1/admin/hotels/:id/photos/:photoId` | ADMIN | Edita URL, texto alternativo, orden o principal. |
| DELETE | `/api/v1/admin/hotels/:id/photos/:photoId` | ADMIN | Baja de foto (`204`). |

**Administración — habitaciones**

| Método | Endpoint | Acceso | Descripción |
| --- | --- | --- | --- |
| POST | `/api/v1/admin/hotels/:id/room-types` | ADMIN | Crea tipo de habitación. |
| PATCH | `/api/v1/admin/hotels/:id/room-types/:roomTypeId` | ADMIN | Edita tipo de habitación. |
| DELETE | `/api/v1/admin/hotels/:id/room-types/:roomTypeId` | ADMIN | Elimina tipo y sus unidades (`204`). |
| POST | `/api/v1/admin/room-types/:roomTypeId/units` | ADMIN | Crea unidad física. |
| PATCH | `/api/v1/admin/room-units/:unitId` | ADMIN | Edita número/estado de la unidad. |
| GET | `/api/v1/admin/hotels/:id/availability` | ADMIN | Inventario y disponibilidad para administración. |

**Infraestructura / documentación**

| Método | Endpoint | Acceso | Descripción |
| --- | --- | --- | --- |
| GET | `/api/health` | Público/infra | Proceso activo. |
| GET | `/api/health/ready` | Público/infra | Ready: ping a PostgreSQL; `503` genérico si falla. |
| GET | `/api/docs` | Dev/infra | Swagger UI. |
| GET | `/api-json` | Dev/infra | Documento OpenAPI JSON. |

### 7.3 Parámetros de consulta del catálogo

Público `GET /api/v1/hotels`:

| Parámetro | Tipo | Default | Regla |
| --- | --- | --- | --- |
| `search` | string | — | Coincidencia parcial sobre `name`, sin distinguir mayúsculas (`ILIKE`). |
| `minRating` | number 1–5 | — | Promedio ≥ valor. Hoteles sin reseñas no coinciden. |
| `maxRating` | number 1–5 | — | Promedio ≤ valor. `minRating <= maxRating`; si no, `400`. |
| `sortBy` | `name` \| `rating` | `name` | Solo campos permitidos. |
| `sortOrder` | `asc` \| `desc` | `asc` | — |
| `page` | integer ≥1 | 1 | — |
| `limit` | integer 1–50 | 10 | Máximo 50. |

- Parámetros desconocidos o inválidos → `400` (`VALIDATION_ERROR`), sin corregirlos silenciosamente.
- Endpoint público no acepta `status` (no permite consultar inactivos).
- Admin `GET /api/v1/admin/hotels` añade `status` (`ACTIVE`/`INACTIVE`) y admite los mismos filtros/orden/paginación.
- Orden estable: criterio principal + `id`; en `rating`, hoteles sin reseñas al final en ambos sentidos.

> **Actualización Fase 5 (contrato implementado):**
> - `GET /api/v1/hotels` acepta `search`, `city` (coincidencia parcial insensible a mayúsculas), `sortBy` (`name`, `city`, `createdAt`), `sortOrder` (`asc`, `desc`), `page` y `limit` (máximo 50). Por defecto: `sortBy=name`, `sortOrder=asc`, con desempate por `id`.
> - `status` solo lo usa el ADMIN en la API; sin token el backend siempre restringe a `ACTIVE`. El catálogo público envía además `status=ACTIVE` para que una sesión ADMIN tampoco muestre inactivos.
> - Nuevo endpoint público `GET /api/v1/hotels/cities`: ciudades distintas de hoteles activos, ordenadas.
> - En Fase 5 no se implementaron `minRating`, `maxRating`, `sortBy=rating` ni filtro por precio. El filtro/orden por calificación se incorporó en Fase 6 y el filtro por precio en Fase 7 (ver notas siguientes).
> - Los endpoints administrativos siguen bajo `/api/v1/hotels` (no existe el prefijo `/api/v1/admin/...`).

> **Actualización búsqueda avanzada (implementada):**
> - `GET /api/v1/hotels` añade `destination` (nombre o ciudad, parcial e insensible a mayúsculas), `propertyType`, `checkIn`, `checkOut`, `adults` (1–50), `children` (0–50) y `rooms` (1–50). `checkIn` y `checkOut` deben enviarse juntos; el filtro de disponibilidad solo se aplica si ambos están presentes. Sin fechas, la ocupación no filtra.
> - El filtro de disponibilidad se calcula sobre todos los hoteles candidatos antes de paginar, para que `totalItems` y `totalPages` sean correctos. No se hace una consulta por hotel para obtener la portada.
> - `GET /api/v1/hotels/:id/availability` acepta `rooms` (default 1) y la respuesta incluye `rooms`. Regla v1: capacidad por habitación `ceil(guests / rooms)` y `rooms` unidades disponibles de un mismo tipo; no se combinan tipos.
> - La portada sigue enviando por defecto `propertyType=HOTEL`; desde la Fase 7 el catálogo `/hotels` sin tipo no preselecciona ninguno y muestra todos los alojamientos activos, mientras la URL legada con `propertyType` se sigue interpretando. El campo Destino se apoya en las ciudades activas de `/hotels/cities` y también acepta el nombre de un hotel.
> - En la actualización de búsqueda seguían fuera de alcance los filtros por precio y calificación, las reseñas y la comparación de precios/opiniones; el texto de portada se ajustó a las capacidades reales. Las reseñas y el filtro/orden por calificación se implementaron en Fase 6 y los filtros de precio, categoría, servicios y puntuación en Fase 7.

> **Actualización tarjeta pública (implementada):**
> - La respuesta de hotel añade `amenities` (texto), `priceFrom` (número o `null`) y `currency` (código ISO o `null`). `priceFrom` es el menor `basePrice` entre los tipos `ACTIVE` del hotel; no depende de las fechas de la búsqueda.
> - La tarjeta usa el tipo de alojamiento como badge; las ofertas/cancelación gratuita no están modeladas y no se renderizan. Los favoritos son locales al dispositivo (`nts.favoriteHotels`) y no se sincronizan con backend.
> - El formulario admin añade el campo Amenidades como lista separada por comas; el backend normaliza el arreglo. Las pruebas cubren creación/actualización, precio mínimo, tarjeta, favoritos y E2E de navegador.

> **Actualización Fase 6 (implementada):**
> - `POST /api/v1/hotels/:hotelId/reviews` (autenticado; cualquier rol, siempre como el usuario del JWT): body `{ rating: 1–5 entero, comment?: string ≤2000 }`; crea o reemplaza la reseña propia; hotel inexistente/inactivo → 404. Responde `{ id, hotelId, rating, comment, createdAt, hotelRating: { ratingAvg, reviewCount } }`.
> - `GET /api/v1/hotels/:hotelId/reviews` (público): `page`, `limit` (máx. 50), `sortBy=createdAt|rating`, `sortOrder=asc|desc`; items `{ id, rating, comment, createdAt, user: { firstName, lastName } }`; paginación uniforme; 404 si el hotel no está activo.
> - `GET /api/v1/hotels/:hotelId/reviews/me` (autenticado): reseña propia o respuesta vacía si no existe. `DELETE /api/v1/hotels/:hotelId/reviews/me`: 204, solo la propia, recalcula agregados; 404 si no existe.
> - `GET /api/v1/hotels` añade `minRating`/`maxRating` (1–5, decimales permitidos), `minRating <= maxRating` (si no, 400) y `sortBy=rating` con `NULLS LAST`; los hoteles sin reseñas se excluyen con filtros de rating y quedan al final al ordenar.
> - DTOs de hoteles no aceptan `ratingAvg` ni `reviewCount` (400 por `forbidNonWhitelisted`). Reseñas demo en seed y UI descrita en `frontend/README.md`.

> **Actualización Fase 7 (implementada):**
> - `GET /api/v1/hotels` añade `minPrice`, `maxPrice` (≥ 0, `minPrice <= maxPrice`), `minStarCategory` (entero 1–5), `minGuestScore` (0–10), `amenities` (repetición o códigos separados por coma) y `accommodationTypes` (repetición o separados por coma). Conserva todos los filtros y parámetros previos.
> - Semántica: precio = al menos un tipo `ACTIVE` en rango inclusivo; `minStarCategory` excluye nulos; `minGuestScore` exige `ratingAvg >= minGuestScore / 2` y excluye nulos, combinándose con `minRating`/`maxRating`; servicios = AND de todos los códigos y solo los cinco filtrables; tipos = OR y se une al alias `propertyType`. Todo se resuelve en PostgreSQL antes de paginar y de aplicar disponibilidad, sin duplicar hoteles.
> - Nuevos endpoints: `GET /api/v1/hotels/filter-options` (público; precio mínimo/máximo real de tipos activos de hoteles activos, servicios filtrables, tipos, categorías y umbrales de puntuación) y `GET /api/v1/hotels/amenity-catalog` (ADMIN; catálogo completo con `isFilterable`).
> - `Hotel.amenities` deja de ser un arreglo de textos; la respuesta de hotel mantiene `amenities` con nombres y añade `amenityCodes`, `accommodationType`, `propertyType` legado y `starCategory`. Los DTO de creación/actualización aceptan `amenityCodes` o `amenities` legado y `accommodationType` o `propertyType` (si difieren, 400).
> - Seed y pruebas: cinco servicios filtrables y diez heredados, 48 relaciones, categorías/precios variados; 9 E2E específicos de filtros contra PostgreSQL. UI y limitaciones en `frontend/README.md`.

### 7.4 Ejemplos de respuesta

Listado:

```json
{
  "items": [
    {
      "id": "a2b8d1d0-0000-4000-8000-000000000001",
      "name": "Hotel Central",
      "rating": 4.5,
      "reviewCount": 18,
      "mainImageUrl": "https://example.com/hotel.jpg",
      "description": "Hotel céntrico de ejemplo",
      "city": "Bogotá",
      "country": "Colombia"
    }
  ],
  "pagination": { "page": 1, "limit": 10, "totalItems": 35, "totalPages": 4 }
}
```

Detalle público: `id`, `name`, `description`, `address`, `city`, `country`, `rating`, `reviewCount`, `photos` (`id`, `url`, `altText`, `sortOrder`, `isPrimary`). Los tipos de habitación se consultan en su endpoint.

Disponibilidad:

```json
{
  "checkIn": "2026-01-10",
  "checkOut": "2026-01-12",
  "guests": 2,
  "roomTypes": [
    { "roomTypeId": "uuid", "name": "Estándar", "capacity": 2, "availableUnits": 3 }
  ]
}
```

- Solo tipos activos con `capacity >= guests`; `availableUnits = unidades ACTIVE` de ese tipo (se excluyen `OUT_OF_SERVICE`); nunca negativo.
- v1 es informativo (sin reservas que bloqueen fechas); el cálculo se deja estructurado para añadir solapamientos `[checkIn, checkOut)` en una fase futura.

### 7.5 Error estándar

```json
{
  "statusCode": 400,
  "code": "VALIDATION_ERROR",
  "message": "La petición contiene campos inválidos.",
  "details": [{ "field": "name", "messages": ["El nombre es obligatorio."] }],
  "requestId": "correlation-id"
}
```

| Situación | HTTP | `code` |
| --- | --- | --- |
| DTO o parámetros inválidos | 400 | `VALIDATION_ERROR` |
| No autenticado / token inválido o expirado | 401 | `UNAUTHORIZED` |
| Sin permisos | 403 | `FORBIDDEN` |
| Recurso inexistente o no visible | 404 | `RESOURCE_NOT_FOUND` |
| Conflicto de negocio/inventario | 409 | `BUSINESS_CONFLICT` |
| Rate limit | 429 | `RATE_LIMIT_EXCEEDED` |
| Error inesperado | 500 | `INTERNAL_ERROR` |

Nunca incluir SQL, stack trace, secretos, tokens ni rutas internas.

### 7.6 DTOs y validaciones destacadas

- `CreateHotelDto`: `name` obligatorio (1–150 tras `trim`), `description` opcional (≤5000), `address` (≤250), `city` (≤100), `country` (≤100), `timezone` IANA opcional, `status` opcional (default `ACTIVE`). **No acepta `rating`, `id`, `createdAt`, `updatedAt`.**
- `UpdateHotelDto`: parcial con las mismas reglas; no permite cambiar `rating` ni campos de sistema.
- Fotos: `url` válida con protocolo `http`/`https` (rechazar `javascript:` y otros); `isPrimary` booleano; `sortOrder` entero ≥0. Al marcar una como principal, la anterior se degrada en una transacción.
- `RoomType`: `name` obligatorio, `capacity` entero >0, `basePrice` ≥0, `currency` ISO 4217 (3 letras), `isActive` booleano.
- `RoomUnit`: `roomNumber` obligatorio; unicidad dentro del hotel → violación devuelve `409`/`400` según convención definida (usar `409 BUSINESS_CONFLICT` con detalle del campo); tipo debe pertenecer al mismo hotel.
- Disponibilidad: `checkIn`/`checkOut` requeridos (`YYYY-MM-DD`, fechas válidas), `checkOut > checkIn`, `checkIn >= hoy` según `timezone` del hotel, `guests` entero >0.

## 8. Seguridad y operación

- **Contraseñas:** Argon2id (preferido) o bcrypt con coste adecuado; nunca devueltas ni registradas.
- **JWT:** secreto robusto de entorno, expiración 10–15 min, claims mínimos `sub`/`role`/`iat`/`exp`, validación de firma y expiración; roles nunca aceptados del cliente.
- **Autorización:** guards de autenticación + rol en NestJS; denegar por defecto; `GET` públicos y escrituras solo `ADMIN`.
- **Validación y XSS:** DTOs estrictos, límites de longitud y payload, URLs `http/https`, Prisma/SQL parametrizado; Angular escapa por defecto, sin `innerHTML` ni `bypassSecurityTrust` con datos no confiables.
- **Red:** CORS solo para orígenes configurados (sin `origin: *` con credenciales), Helmet, rate limit en login (`429`), HTTPS en despliegues.
- **Secretos y entornos:** `.env` fuera de Git, `.env.example` ficticio, validación de variables obligatorias al inicio; `development`, `test`, `production`.

Variables de entorno (backend):

```dotenv
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://app_user:app_password@localhost:5432/nts_hotels
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=15m
CORS_ORIGIN=http://localhost:4200
```

- **Logs:** estructurados, con `requestId`; sin tokens/contraseñas/cookies/datos personales innecesarios.
- **Health/readiness:** `/api/health` y `/api/health/ready` sin exponer hosts ni credenciales.
- **Docker Compose:** `postgres` (5432, volumen persistente, healthcheck), `backend` (3000, depende de postgres healthy), `frontend` opcional (4200). Build reproducible con lockfile; migraciones y seed documentados.

## 9. Frontend: detalle funcional

### 9.1 Rutas

| Ruta | Perfil | Pantalla |
| --- | --- | --- |
| `/` | Público | Landing/catálogo: hero breve, filtros, grid de hoteles, paginación. |
| `/hotels/:id` | Público | Detalle: fotos, datos, tipos de habitación y búsqueda de disponibilidad. |
| `/login` | Público | Login de administrador. |
| `/admin` | ADMIN | Dashboard. |
| `/admin/hotels` | ADMIN | Listado administrativo (incluye inactivos) con acciones. |
| `/admin/hotels/new` | ADMIN | Crear hotel. |
| `/admin/hotels/:id/edit` | ADMIN | Editar hotel en secciones: General, Fotos, Tipos de habitación, Unidades. |

### 9.2 Componentes y comportamiento

- **Catálogo público:** `HotelSearchBarComponent` (pestañas por tipo, destino, fechas, adultos/niños/habitaciones) y controles de calificación mínima/máxima y orden por nombre/ciudad/calificación/recientes, sincronizados con la URL; paginación de servidor y estados loading/empty/error. Sin debounce: la búsqueda se aplica al pulsar Buscar.
- **Tarjeta de hotel:** `HotelCardComponent` con media o placeholder “Foto del hotel”, badge de tipo, favorito local, nombre, ubicación, promedio/reseñas reales o “Sin reseñas”, amenidades, precio “Desde” y CTA “Ver hotel”.
- **Ficha:** galería, información, tipos de habitación, disponibilidad y `HotelReviewsComponent`; el detalle recarga los agregados del hotel tras crear/editar/eliminar una reseña.
- **Paginación:** conectada a paginación de servidor y conserva filtros activos.
- **Estados:** `loading` (evitar dobles envíos), `success`, `empty` (sin resultados, no es error) y `error` (con reintento cuando aplique).
- **Admin:** tabla/lista responsive (en pantallas pequeñas se transforma en tarjetas o scroll horizontal controlado), acciones editar/eliminar, confirmación antes de eliminar (`ConfirmDialogComponent`), notificaciones de éxito ("Hotel actualizado") y errores comprensibles.
- **Formulario de hotel:** Reactive Forms tipados; secciones/tabs General, Fotos, Tipos de habitación, Unidades; se guarda por sección con operaciones API separadas; validaciones equivalentes al backend; no incluir calificación editable; deshabilitar envío mientras hay petición en curso; conservar datos ante error recuperable; mensajes junto al campo y no mostrar errores antes de interacción/intento de envío.
- **Fotos:** vista previa, texto alternativo, orden, marcar principal y eliminar; validación de URL.
- **Habitaciones:** `RoomTypeFormComponent` (nombre, descripción, capacidad, camas, precio base, moneda, activo), `RoomUnitTableComponent` (número/código, tipo, estado activa/fuera de servicio, validar duplicados dentro del hotel).

### 9.3 HTTP, errores y sesión

- `PublicHotelsService` y `AdminHotelsService` separados por responsabilidad; URL base en `environment`.
- Interceptor que adjunta el token e interceptor/función que normaliza errores al modelo `ApiError` (`statusCode`, `code`, `message`, `details?`, `requestId?`), lee `requestId` y gestiona `401` (limpiar sesión/renovar según estrategia), `403`, `404`, `409`, `429` y `5xx`/red; evitar notificaciones duplicadas si el componente maneja el error localmente.
- `AuthService` centraliza sesión; `adminGuard` permite solo sesión válida con rol `ADMIN`; sin sesión redirige a `/login`, rol inválido redirige a acceso denegado o público. Los guards **no** sustituyen la autorización del backend.
- Token: `Authorization: Bearer <token>`; almacenamiento en memoria (`signal`) + `sessionStorage` para recargar la pestaña; alternativa más segura (cookie `HttpOnly` + `Secure` + `SameSite` + CSRF) documentada como decisión pendiente.

### 9.4 Accesibilidad y responsive

- HTML semántico, `label` asociado a cada input, foco visible, navegación por teclado, contraste suficiente, no depender solo del color, textos alternativos descriptivos y errores comprensibles.
- Diseño mobile-first con Tailwind; verificar al menos **360 px, 768 px, 1024 px y 1440 px**.
- BEM para clases propias; evitar selectores profundos o sobrescritura frágil de Spartan UI; no duplicar con CSS utilidades que Tailwind ya resuelve.

## 10. Estrategia de pruebas

| Tipo | Alcance | Herramientas |
| --- | --- | --- |
| Unitarias backend | Reglas de `HotelsService`, validaciones de DTO, fechas/rangos de disponibilidad, cálculo del agregado de reseñas, `RolesGuard`, login genérico | Jest |
| Integración backend | Repositorios contra PostgreSQL de pruebas: unicidad de foto principal, `roomNumber` único por hotel, cascadas, orden con `NULLS LAST`, paginación/filtros | Jest + Prisma |
| E2E API | Endpoints, códigos HTTP, auth/permisos, formato de error, `requestId`, health/readiness | Supertest |
| Frontend | Servicios, interceptor (401/403/404/409/429/500/red), guards, validadores de formularios, componentes y estados | Angular testing tools / runner compatible |
| Manuales / E2E | Flujo público y administrativo completo, responsive, accesibilidad | Navegador / Playwright (opcional) |

Casos mínimos de aceptación (backend):

1. Público lista solo hoteles activos; inactivo/inexistente responde `404` en detalle.
2. `search` devuelve coincidencias parciales sin distinguir mayúsculas; filtros `minRating`/`maxRating` excluyen sin reseñas; hoteles sin reseñas al final al ordenar por `rating`.
3. Parámetros inválidos (p. ej. `limit=1000`, `page=0`, `minRating>maxRating`) → `400`.
4. Paginación informa `totalItems` y `totalPages` correctos; orden estable con `id`.
5. Admin autenticado crea, edita, activa/desactiva y elimina un hotel; respuestas `201`/`200`/`204`.
6. Petición anónima a endpoints admin → `401`; usuario autenticado sin rol `ADMIN` → `403`.
7. El DTO de hotel no acepta `rating` (propiedad no permitida → `400`).
8. Fotos: máximo una principal; URL `javascript:` rechazada.
9. Habitaciones: número único dentro del hotel; fuera de servicio no cuenta en disponibilidad; capacidad/guests validados.
10. `requestId` en header y cuerpo de error; error `500` sin stack trace en producción; health/ready correctos.
11. Logs no contienen tokens ni contraseñas.

Casos mínimos de aceptación (frontend):

1. El catálogo muestra datos desde la API y la paginación conserva filtros activos.
2. Búsqueda con debounce y cancelación de respuestas obsoletas.
3. Estados loading, empty, success y error se muestran correctamente.
4. Usuario no autenticado no navega a rutas admin; `adminGuard` redirige.
5. Admin crea, edita y elimina hotel previa confirmación.
6. Errores de validación del backend se muestran junto al campo correspondiente.
7. Interfaz usable en móvil, tablet y escritorio (360/768/1024/1440).

## 11. Fases de implementación

Estimaciones orientativas para un desarrollador; son ajustables y dependen de la validación con el evaluador.

| Fase | Actividades clave | Entregable | Estimación |
| --- | --- | --- | --- |
| **0. Preparación e infraestructura** | Inicializar repo y estructura; scaffolds de NestJS y Angular; Docker Compose con PostgreSQL; `.env.example`, `.gitignore`; lint/Prettier; verificar matriz de versiones Angular/Spartan/Tailwind; README base. | Proyecto ejecutable con BD local. | 0.5–1 día |
| **1. Persistencia y seed** | `schema.prisma`, migración inicial + SQL de restricciones/índices, `PrismaService`, seed idempotente (admin, no-admin, hoteles, fotos, reseñas, tipos, unidades). | PostgreSQL listo con datos de prueba. | 1 día |
| **2. Núcleo transversal backend** | Config validada, `ValidationPipe` global, filtro de excepciones, `requestId`, logging, health/ready, Swagger/OpenAPI, Helmet/CORS/rate limit/límites de body. | API con contrato y errores uniformes. | 1 día |
| **3. Autenticación y autorización** | `UsersModule`, `AuthModule`, login + JWT, guards de autenticación/rol; pruebas `401`/`403`. | Operaciones administrativas protegidas. | 0.5–1 día |
| **4. Hoteles, fotos y calificación (admin)** | CRUD de hoteles, estado, eliminación física con cascada, endpoints de fotos con principal única, `ReviewAggregateService`, pruebas unitarias e integración. | Administración de hoteles y fotos funcional. | 1.5 días |
| **5. Catálogo público y habitaciones** | Listado público con `search`, rango de rating, orden, paginación; detalle; CRUD admin de tipos/unidades; consulta de tipos; disponibilidad por fechas con validaciones; pruebas. | Catálogo y habitaciones expuestos por API. | 2 días |
| **6. Frontend base y público** | Tailwind + Spartan UI (según documentación vigente), BEM, estructura feature-based, environments, modelos/servicios, interceptor, guards; landing/catálogo con filtros, paginación y estados; detalle con tipos y búsqueda de disponibilidad; responsive y accesibilidad. | Experiencia pública funcional. | 2–3 días |
| **7. Frontend admin** | Login, dashboard, listado admin responsive, formulario de hotel por secciones (General/Fotos/Tipos/Unidades), confirmación de borrado, notificaciones y manejo de errores. | Panel administrativo funcional. | 2–3 días |
| **8. Calidad y pruebas** | Pruebas unitarias/integración/E2E backend; pruebas de frontend; revisión de seguridad (secretos, CORS, logs, rate limit, validación de URLs); revisión de accesibilidad y responsive; lint/build. | Aplicación verificada. | 1.5–2 días |
| **9. Entrega** | README completo (stack, requisitos, entornos, comandos, migraciones/seed, credenciales ficticias, URL Swagger/endpoints, pruebas, decisiones y limitaciones); Docker Compose de extremo a extremo; build de producción; publicación en repositorio público. | Repositorio listo para evaluación. | 0.5–1 día |

**Dependencias:** 1 → 2 → 3 → 4 → 5 (backend completo antes de integrar frontend, o en paralelo a partir de fase 4); 6 → 7; 8 → 9. API estable (Swagger) desbloquea el frontend.

**Total orientativo:** ≈ 14–18 días de trabajo de un desarrollador.

## 12. Criterios de aceptación globales

**Backend y datos**

- [ ] NestJS inicia y se conecta a PostgreSQL; migraciones crean el esquema desde una BD vacía.
- [ ] Seed genera admin, usuario no-admin, hoteles, fotos, reseñas y habitaciones coherentes.
- [ ] Login admin funciona; `401` sin token, `403` sin rol `ADMIN`.
- [ ] CRUD admin completo con `201`/`200`/`204`; eliminación física con cascada y `409` ante conflicto futuro.
- [ ] El público solo ve hoteles activos; inactivo/inexistente → `404`.
- [ ] `search` parcial sin mayúsculas; `minRating`/`maxRating` sobre promedio; sin reseñas → `rating: null`, `reviewCount: 0`, excluidos de filtros de rating y al final al ordenar.
- [ ] Paginación y orden estables; `limit` máximo 50; parámetros inválidos → `400`.
- [ ] DTOs validados; `rating` no aceptado en creación/edición; URLs solo `http/https`.
- [ ] Fotos: máximo una principal; tipos/unidades con validaciones de capacidad, pertenencia y número único.
- [ ] Disponibilidad: fechas/huéspedes validados, `[checkIn, checkOut)`, unidades fuera de servicio excluidas, solo hoteles/tipos activos, cálculo en backend.

**API, seguridad y observabilidad**

- [ ] Swagger/OpenAPI documenta rutas, DTOs, códigos y auth.
- [ ] Formato de éxito y error uniformes; `requestId` en header y error.
- [ ] Filtro global de excepciones; errores internos ocultos en producción.
- [ ] Health y readiness funcionales.
- [ ] Contraseñas hasheadas, JWT con expiración, rate limit en login, CORS restrictivo, Helmet, secretos fuera del repositorio.
- [ ] Logs estructurados sin datos sensibles.

**Frontend**

- [ ] Proyecto Angular inicia; Spartan UI y Tailwind configurados según documentación vigente; BEM en estilos propios.
- [ ] Landing/catálogo consume API; filtros por nombre/calificación, orden y paginación en backend conservando filtros.
- [ ] Detalle con fotos, tipos y búsqueda de disponibilidad.
- [ ] Login y panel admin: listado, alta, edición, activación/desactivación y eliminación con confirmación; secciones de fotos, tipos y unidades.
- [ ] Guards en rutas admin; interceptor normaliza errores y adjunta token.
- [ ] Estados loading/empty/success/error; errores de validación por campo; sin dobles envíos.
- [ ] Responsive verificado en 360/768/1024/1440; accesibilidad básica.
- [ ] Pruebas de flujos principales; README de frontend.

**Entrega**

- [ ] Docker Compose levanta BD + backend (+ frontend opcional).
- [ ] README principal reproducible: requisitos, entornos, instalación, migraciones, seed, arranque, credenciales ficticias, Swagger, pruebas y limitaciones.
- [ ] Repositorio público sin secretos ni archivos de entorno reales.
- [ ] Decisión de sustitución de .NET Core confirmada con el evaluador.

## 13. Riesgos y decisiones pendientes

| # | Tema | Estado / recomendación |
| --- | --- | --- |
| 1 | Sustitución de .NET Core por NestJS | **Crítico.** Confirmar con el evaluador antes de invertir en el backend. |
| 2 | Zona horaria del hotel para `checkIn >= hoy` | Propuesto: campo `timezone` IANA por hotel, default `America/Bogota`; confirmar valor por defecto. |
| 3 | Almacenamiento del token en frontend | Propuesto: Bearer en `Authorization` con token en memoria + `sessionStorage`. Alternativa más segura: cookie `HttpOnly` + `Secure` + `SameSite` + CSRF. Confirmar. |
| 4 | Refresh tokens / revocación | Fuera de v1 (access token 15 min, re-login al expirar). Añadir si el evaluador lo requiere. |
| 5 | Eliminación de hotel con reseñas | v1: cascada (fotos, tipos, unidades, reseñas). Con reservas/historial futuro: bloquear con `409`. Confirmar. |
| 6 | Compatibilidad de versiones Angular / Spartan UI / Tailwind / Prisma | Verificar matrices oficiales al crear el proyecto y fijar versiones en lockfile; no asumir imports ni comandos. |
| 7 | Precisión de la calificación | Redondeo a 2 decimales (half-up); UI formatea a 1–2 decimales. Confirmar si se requiere 1 decimal. |
| 8 | Alcance de precios en disponibilidad | `basePrice` + `currency` se muestran en tipos de habitación; no hay cálculo de total por noches. |
| 9 | Generación de tipos TypeScript desde OpenAPI | Recomendado como script (`openapi-typescript`); fallback manual sincronizado en `core/models`. |
| 10 | Creación/moderación de reseñas | Creación/edición/eliminación de la reseña propia implementada en Fase 6; la moderación de reseñas ajenas por ADMIN sigue fuera de alcance. El borrado de usuario es en cascada y no hay endpoint de baja de usuario; si se añade, debe recalcular los agregados de los hoteles afectados. |
| 11 | Moneda del filtro de precio | Fase 7 compara el `basePrice` numérico de tipos activos y la UI lo presenta en COP; no hay conversión si se crea un tipo en otra moneda. Confirmar si una siguiente iteración debe restringir el filtro a COP o convertir divisas. |

## 14. Próximos pasos inmediatos

1. **Confirmar con el evaluador** la aceptación de NestJS en lugar de .NET Core (riesgo #1).
2. Confirmar zona horaria por defecto (#2) y estrategia de almacenamiento del token (#3).
3. Ejecutar **Fase 0:** inicializar backend, frontend y Docker Compose.
4. Ejecutar **Fase 1:** `schema.prisma`, migraciones y seed.
5. Avanzar por fases 2 → 5 hasta tener la API estable y documentada, y luego 6 → 9 para frontend, calidad y entrega.
