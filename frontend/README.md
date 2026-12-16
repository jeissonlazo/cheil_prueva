# Frontend

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.1.5.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.

## Autenticación (Fase 1)

- Contratos reales de NestJS en `src/app/core/auth/models/`:
  - `POST /api/v1/auth/login` → `{ accessToken, tokenType: "Bearer", expiresIn: "15m", user }` y cookie `HttpOnly` con el refresh token.
  - `POST /api/v1/auth/register` → crea un usuario `USER` (el `role` no se acepta) y devuelve la misma sesión que el login.
  - `POST /api/v1/auth/refresh` → renueva el access token con la cookie de refresh y rota el refresh token.
  - `POST /api/v1/auth/logout` → revoca el refresh token y borra la cookie.
  - `GET /api/v1/auth/me` → objeto `user` (`id`, `email`, `firstName`, `lastName`, `role`, `isActive`, `createdAt`, `updatedAt`).
- Pantallas: `/login` y `/register` (sign up con auto-login), enlazadas entre sí y desde la landing.
- `AuthService`: login, register, refresh (una sola petición compartida entre llamadas concurrentes), `getCurrentUser`, `restoreSession` y logout.
- `AuthStore`: estado con signals (`user`, `accessToken`, `isAuthenticated`, `isAdmin`) y persistencia.
- `authInterceptor`: añade `Authorization: Bearer` a las peticiones a la API. Ante un `401` intenta `POST /auth/refresh` y reintenta la petición original una vez; si el refresh falla, limpia la sesión y redirige a `/login`.
- `authGuard` y `roleGuard`: protegen rutas; `/admin` y `/admin/**` requieren `ADMIN` (`data.roles`). Ambos comparten `ensureSession()`, que reutiliza el access token vigente o lo renueva con la cookie de refresh antes de decidir; así no hay condiciones de carrera entre guards paralelos. Un `USER` autenticado que intenta entrar a `/admin` es redirigido al inicio público y un usuario sin sesión válida al login con `returnUrl`.
- `provideAppInitializer` ejecuta `restoreSession()` antes de mostrar rutas: con access token vigente revalida `/auth/me`; si falta o expiró intenta renovarlo con la cookie de refresh.

### Persistencia de sesión

- **Refresh token**: cookie `HttpOnly`, `Secure` en producción y `SameSite` configurable (`REFRESH_COOKIE_SAMESITE`, por defecto `lax`), limitada a `/api/v1/auth` y con vigencia de 30 días (`REFRESH_TOKEN_TTL_DAYS`). El backend guarda solo su hash SHA-256 y lo rota en cada uso; reutilizar un token rotado revoca toda la familia de sesión. Al cambiar/restablecer la contraseña se revocan todas las sesiones del usuario.
- **Access token**: JWT de 15 minutos en memoria y en `sessionStorage` (clave `nts.auth.session`) para sobrevivir a recargas de la pestaña. Si expira, se renueva de forma transparente con la cookie de refresh.
- **Logout**: limpia la sesión local y llama a `/auth/logout` para revocar el refresh token y borrar la cookie.

**Riesgo residual:** `sessionStorage` es accesible desde JavaScript, así que un XSS podría robar el access token mientras esté vigente. El refresh token no es accesible desde JS por ser `HttpOnly`.

### Probar el flujo

1. Backend: `cd backend && npm run start:dev` (usa Neon).
2. Frontend: `cd frontend && npm start` → `http://localhost:4200`.
3. Abrir `http://localhost:4200/login` y entrar con los usuarios del seed (`SEED_ADMIN_*` / `SEED_USER_*` de `backend/.env`).
4. Pruebas: `npm test`.

## Hoteles (Fase 2)

- Modelos en `src/app/features/hotels/models/` y servicio HTTP en `services/hotels.service.ts`.
- Componentes: `hotel-filters` (búsqueda con debounce + estado), `hotel-table` (tabla, acciones y confirmación de borrado con Spartan Alert Dialog), `hotel-form` y `hotel-status-badge`.
- Páginas administrativas (rol `ADMIN`): `/admin/hotels`, `/admin/hotels/new`, `/admin/hotels/:id/edit`.
- El listado consume `GET /api/v1/hotels?search=&status=&page=&limit=`. Con sesión `ADMIN` el backend incluye inactivos y admite el filtro de estado; sin sesión solo devuelve `ACTIVE` (el filtro `INACTIVE` público responde `400`).
- Estados: loading (skeleton), empty (Spartan Empty), error con reintento y notificaciones con Spartan Sonner.
- Seed de 12 hoteles demo (`npm run db:seed` en `backend/`).

## Fotografías (Fase 3)

- `HotelPhotoManager` integrado en la edición del hotel: arrastrar y soltar, selección múltiple, previsualización, barra de progreso, validación (JPEG/PNG/WebP, 5 MB, máximo 10), fotografía principal, reordenar y eliminar con confirmación.
- Subida directa a Cloudinary: el frontend solicita una firma temporal a `POST /api/v1/hotels/:id/photos/upload-signature` y luego registra los metadatos con `POST /api/v1/hotels/:id/photos`. El API Secret nunca llega al navegador.
- `HotelPhotosService`: listar, firma, registrar, actualizar, marcar principal, eliminar y subir con progreso.
- Consulta pública `GET /api/v1/hotels/:id/photos` (solo hoteles activos); el ADMIN puede ver cualquier hotel.
- Requiere `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` y `CLOUDINARY_API_SECRET` válidos en `backend/.env`. Si Cloudinary rechaza credenciales, la subida queda en error en el gestor sin perder la selección.

## Habitaciones (Fase 4)

- `HotelRoomsManager` integrado en `/admin/hotels/:id/edit`: resumen (tipos activos, unidades totales, disponibles y mantenimiento), pestañas **Tipos / Unidades / Disponibilidad**, búsqueda y filtros, tarjetas, formularios en diálogos Spartan y notificaciones Sonner.
- `RoomsService` y modelos `room-type`, `room-unit` y `room-availability`; formularios `RoomTypeFormComponent` y `RoomUnitFormComponent`.
- `RoomType`: nombre único por hotel, capacidad > 0, precio ≥ 0, moneda ISO 4217 y estado `ACTIVE`/`INACTIVE`. `RoomUnit`: número único por hotel, piso opcional y estado `AVAILABLE`/`MAINTENANCE`/`INACTIVE`; `AVAILABLE` es estado operativo, no disponibilidad por fechas.
- Endpoints públicos: `GET /api/v1/hotels/:id/room-types` y `GET /api/v1/hotels/:id/availability?checkIn=&checkOut=&guests=&rooms=`. CRUD de tipos y unidades solo `ADMIN` bajo `/api/v1/hotels/:id/room-types` y `/api/v1/hotels/:id/room-units`. Eliminar un tipo con unidades devuelve `409`.
- Disponibilidad v1 informativa: cuenta unidades `AVAILABLE` de tipos `ACTIVE`. `rooms` es opcional (por defecto 1); se exige capacidad por habitación `ceil(guests / rooms)` y al menos `rooms` unidades disponibles del mismo tipo. `checkIn < checkOut`, `checkOut` posterior, `checkIn` no anterior a hoy (fecha local del servidor hasta que `Hotel` tenga `timezone`), `guests >= 1` y `rooms >= 1`.
- El solapamiento de intervalos `[checkIn, checkOut)` está implementado y probado mediante `ReservationAvailabilityProvider` (proveedor vacío en v1, sin tabla `Reservation`). Al incorporar reservas solo se conecta el proveedor.

## Experiencia pública (Fase 5)

- `PublicLayoutComponent` (`src/app/core/layout/public-layout.component.*`) es independiente del shell administrativo y monta las rutas de `src/app/features/public/public.routes.ts`. El panel sigue bajo `/admin` con `AppShellComponent` y `NavbarComponent`; las pantallas de autenticación siguen fuera de ambos layouts.
- Rutas: `/` (`HomeComponent`), `/hotels` (`HotelCatalogComponent`) y `/hotels/:id` (`HotelDetailComponent`).
- Portada: hero con `HotelSearchBarComponent` (pestañas por tipo de alojamiento, destino, fechas, adultos/niños/habitaciones y botón Buscar), hasta 6 alojamientos activos recientes y acceso al catálogo. El buscador navega a `/hotels` con los criterios en los query params.
- Catálogo: reutiliza la barra de búsqueda y añade filtros por calificación mínima/máxima, orden por nombre, ciudad, calificación o más recientes, paginación de 9 por página y filtros sincronizados con la URL. Incluye estados loading, empty y error con reintento. Las peticiones siempre envían `status=ACTIVE`, incluso con sesión ADMIN.
- `HotelCardComponent`: media con `primaryPhotoUrl` o placeholder “Foto del hotel”, badge del tipo de alojamiento, corazón de favorito local, nombre, ciudad/país, reseñas reales si existen o “Sin reseñas”, hasta 3 amenidades con icono y contador “+N más”, precio “Desde” con `priceFrom`/`currency`, y CTA “Ver hotel”. No muestra descripción ni promociones/cancelación gratuita porque no están modeladas. Al abrir la ficha desde el catálogo conserva las fechas y la ocupación para prellenar la consulta.
- Ficha: `HotelGalleryComponent` (foto principal primero, miniaturas y placeholder si no hay fotos), `HotelInformationComponent`, `RoomTypeListComponent` (capacidad, camas y precio base), `AvailabilitySearchComponent` (fechas, huéspedes, habitaciones, tabla informativa y aviso de que no constituye una reserva) y `HotelReviewsComponent` (listado, calificación propia y edición/eliminación). Reutiliza `HotelsService`, `HotelPhotosService`, `RoomsService` y `HotelReviewsService` sin servicios HTTP duplicados.
- Contrato público de hoteles: la respuesta añade `propertyType`, `amenities`, `primaryPhotoUrl`, `rating` (nullable), `reviewCount`, `priceFrom` y `currency`. La calificación se calcula desde reseñas reales; hay filtros y orden por calificación desde la Fase 6. No hay filtro por precio.
- En Prisma, `Hotel` incorpora `ratingAvg` y `reviewCount` (migración `20261215190000_hotel_rating_review_count`), `propertyType` (`HotelPropertyType`, migración `20261215200000_hotel_property_type`) y `amenities` (`String[]`, migración `20261215210000_hotel_amenities`). La API mantiene la visibilidad administrativa de hoteles/tipos inactivos, pero la experiencia pública los oculta y la ficha valida que el hotel sea `ACTIVE`.
- Pruebas: specs de `home`, `hotel-catalog`, `hotel-card`, `hotel-search-bar`, `guest-selector`, `hotel-catalog-filters.model`, `hotel-detail`, `hotel-gallery`, `availability-search`, `hotel-reviews`, `hotel-rating`, `hotel-reviews.service` y `favorites.service`, además de `hotels.service`, `rooms.service` y `app.routes`.

## Búsqueda y disponibilidad en catálogo (actualización)

- `Hotel.propertyType` usa `HOTEL` / `APARTMENT` / `RESORT` / `HOSTEL`. El formulario admin permite elegir el tipo; la tabla administrativa lo muestra. El seed asigna tipos variados para que las pestañas de la portada tengan resultados.
- La barra compartida es `HotelSearchBarComponent`: pestañas de tipo, `Destino` (coincide por ciudad o nombre de hotel), fechas con el `HlmDatePicker` de Spartan, selector `GuestSelectorComponent` (adultos, niños y habitaciones) y botón `Buscar`. En la portada las fechas por defecto son el próximo viernes y domingo, con 2 adultos y 1 habitación; en el catálogo las fechas son opcionales.
- `GET /api/v1/hotels` acepta además `destination`, `propertyType`, `checkIn`, `checkOut`, `adults`, `children` y `rooms`. Sin fechas no se aplica el filtro de disponibilidad; si se envían fechas deben ir juntas. El backend filtra por disponibilidad antes de paginar para que `totalItems` y las páginas sean correctos.
- Regla v1 de disponibilidad por habitación: `guestsPerRoom = ceil((adultos + niños) / habitaciones)`; se requiere un tipo activo con capacidad al menos `guestsPerRoom` y al menos `rooms` unidades disponibles del mismo tipo. No se combinan tipos de habitación distintos en una misma búsqueda. Se mantiene la compatibilidad de `GET /hotels/:id/availability` con `guests` y se añadió `rooms` (por defecto 1).
- `GET /api/v1/hotels/cities` sigue alimentando las sugerencias de destino (nombres de ciudades; no incluye país). El campo Destino acepta texto libre con ciudad o nombre de hotel.
- La ficha recibe `checkIn`, `checkOut`, `guests` y `rooms` en query params desde la tarjeta, prellena el formulario y ejecuta la consulta automáticamente.
- No hay filtro por precio. El subtítulo de la portada se adaptó para no prometer comparación de precios; las calificaciones reales y su filtrado se incorporan en la Fase 6.

## Tarjeta de alojamiento (actualización)

- La tarjeta se inspiró en la referencia de marketplaces: imagen o placeholder, badge superior izquierdo, corazón superior derecho, nombre, ubicación, reseñas, chips de amenidades, precio “Desde” y botón “Ver hotel”.
- El badge superior izquierdo muestra el **tipo de alojamiento** real (Hotel, Apartamento, Resort o Hostal). No se muestran “Oferta -20%” ni “Cancelación gratis” porque no existen esos datos en el dominio; añadirlos requeriría un módulo de promociones/cancelaciones.
- Las reseñas usan los campos reales `rating` (escala 0–5) y `reviewCount`. Mientras no existan reseñas, la tarjeta muestra “Sin reseñas” y no inventa estrellas ni valoraciones. El precio “Desde” es el `basePrice` del tipo de habitación **activo** más económico; si el hotel no tiene tipos activos, muestra “Precio no disponible”.
- `Hotel.amenities` es un arreglo de textos. El formulario admin lo edita como lista separada por comas; el backend recorta, elimina vacíos y deduplica (máximo 30 amenidades de 40 caracteres). El seed carga amenidades de ejemplo reales para cada hotel demo.
- `HotelsService` calcula `priceFrom` y `currency` en listado y detalle incluyendo el tipo activo más económico, sin consultas N+1. La respuesta de creación/actualización devuelve `priceFrom: null` hasta que existan tipos de habitación.
- Los favoritos son locales al dispositivo (`FavoritesService`, clave `localStorage` `nts.favoriteHotels`). El corazón alterna el estado y persiste al recargar, pero no se sincroniza con una cuenta ni con otros dispositivos.
- La ubicación visible es ciudad/país; todavía no existe un campo de barrio o zona. El seed conserva las fotos/descripciones existentes; la descripción ya no se muestra en la tarjeta, solo en la ficha.

## Calificaciones y reseñas (Fase 6)

- Prisma añade `HotelReview` (`id`, `hotelId`, `userId`, `rating` entero 1–5, `comment?`, timestamps) con unique `(hotelId, userId)`, CHECK de rating 1–5, FK a `Hotel` y `User` con borrado en cascada. `Hotel.ratingAvg` (Decimal 3,2 nullable) y `reviewCount` son los agregados mantenidos por la aplicación.
- Endpoints bajo `/api/v1/hotels/:hotelId/reviews`:
  - `POST` autenticado (cualquier rol autenticado): crea o reemplaza la reseña del usuario del JWT. No acepta `userId` en el body. Hotel inexistente/inactivo → 404. Devuelve `{ id, hotelId, rating, comment, createdAt, hotelRating: { ratingAvg, reviewCount } }`.
  - `GET` público: paginado (`page`, `limit` máximo 50), `sortBy=createdAt|rating`, `sortOrder=asc|desc`; items con autor `{ firstName, lastName }`, sin email ni identificadores internos.
  - `GET /me` autenticado: devuelve la reseña propia o una respuesta vacía si aún no existe (el servicio frontend la normaliza a `null`).
  - `DELETE /me` autenticado: elimina solo la reseña propia; 204; recalcula agregados; si era la última deja `ratingAvg=null` y `reviewCount=0`.
- `POST` y `DELETE` bloquean la fila del hotel con `SELECT ... FOR UPDATE` dentro de una transacción Prisma, hacen el upsert/delete y recalculan `ratingAvg`/`reviewCount` en la misma transacción. Eso serializa escrituras concurrentes del mismo hotel.
- `GET /api/v1/hotels` añade `minRating` y `maxRating` (1–5, admite decimales), `minRating <= maxRating` (si no, 400), y `sortBy=rating` con `NULLS LAST` en ambos sentidos. Los hoteles sin reseñas quedan excluidos al usar filtros de calificación.
- Ningún DTO de hoteles acepta `ratingAvg`/`reviewCount`; con `forbidNonWhitelisted` esos campos se rechazan con 400.
- UI: `HotelRatingComponent` compartido en tarjeta, ficha y reseñas; `HotelReviewsComponent` en la ficha permite a usuarios autenticados publicar, editar y eliminar su calificación con confirmación, y a anónimos ver el listado y un enlace de login con `returnUrl`. El listado se puede ordenar y paginar. El catálogo añade selects de calificación mínima/máxima y opciones de orden por calificación, sincronizados con la URL.
- Seed: 10 reseñas demo creadas con las cuentas `admin@nts.local` y `user@nts.local`; los promedios se recalculan al final del seed. Las tarjetas de hoteles sin reseñas siguen mostrando “Sin reseñas”.
- No hay moderación de reseñas: todas las reseñas cuentan. Los administradores no pueden editar/eliminar reseñas de otros usuarios; solo gestionan la propia. La política de borrado de usuario es en cascada; no hay endpoint de baja de usuario y, si se añade, deberá recalcular los agregados de los hoteles afectados. El seed y las pruebas cubren upsert único, concurrencia, cascada de hotel, filtros, orden y DTOs.

## Recuperación de contraseña

- Enlace **¿Olvidaste tu contraseña?** en `/login`.
- `/forgot-password`: paso 1 solicita el correo; paso 2 valida el código de 5 dígitos enviado por Resend y permite reenviarlo (espera de 60 s).
- `/reset-password`: define la nueva contraseña (8–72 caracteres y confirmación) y, al terminar, vuelve a `/login` con un aviso de éxito.
- El email y el código verificado se conservan solo en memoria (`PasswordResetStore`); el código no viaja en la URL. `/reset-password` redirige a `/forgot-password` si no hay un código verificado.

## Navbar y navegación

- `NavbarComponent` y `UserMenuComponent` viven en `src/app/shared/components/` y se muestran dentro del shell (`src/app/core/layout/app-shell.component.ts`) para las rutas de la aplicación. Las pantallas de autenticación (`/login`, `/register`, `/forgot-password`, `/reset-password`) quedan fuera del shell y no muestran navbar.
- La experiencia pública (Fase 5) usa `PublicLayoutComponent`, con cabecera y pie propios y `UserMenuComponent` para la sesión autenticada; no usa `NavbarComponent` ni `AppShellComponent`. El panel ADMIN sigue bajo `/admin` con el shell y su navbar.
- Sin sesión: enlaces **Iniciar sesión** y **Crear cuenta**.
- Con sesión: menú desplegable con iniciales, nombre, correo y rol; opciones **Inicio** y **Cerrar sesión**.
- Usuarios `ADMIN`: además ven **Panel** y el botón **Gestión de hoteles** (`/admin/hotels`) en la barra superior (escritorio) y en el menú desplegable (móvil y escritorio).
