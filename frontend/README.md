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
- Catálogo: barra superior con destino, fechas y huéspedes (sin pestañas de tipo en el catálogo), orden por nombre, ciudad, calificación o más recientes, paginación de 9 por página y un panel lateral de filtros sincronizado con la URL. Incluye estados loading, empty y error con reintento; en móvil el panel se abre en un modal. Las peticiones siempre envían `status=ACTIVE`, incluso con sesión ADMIN. Ver **Filtros avanzados del catálogo (Fase 7)**.
- `HotelCardComponent`: media con `primaryPhotoUrl` o placeholder “Foto del hotel”, badge del tipo de alojamiento, corazón de favorito local, nombre, ciudad/país, reseñas reales si existen o “Sin reseñas”, hasta 3 amenidades con icono y contador “+N más”, precio “Desde” con `priceFrom`/`currency`, y CTA “Ver hotel”. No muestra descripción ni promociones/cancelación gratuita porque no están modeladas. Al abrir la ficha desde el catálogo conserva las fechas y la ocupación para prellenar la consulta.
- Ficha: `HotelGalleryComponent` (foto principal primero, miniaturas y placeholder si no hay fotos), `HotelInformationComponent`, `RoomTypeListComponent` (capacidad, camas y precio base), `AvailabilitySearchComponent` (fechas, huéspedes, habitaciones, tabla informativa y aviso de que no constituye una reserva) y `HotelReviewsComponent` (listado, calificación propia y edición/eliminación). Reutiliza `HotelsService`, `HotelPhotosService`, `RoomsService` y `HotelReviewsService` sin servicios HTTP duplicados.
- Contrato público de hoteles: la respuesta añade `accommodationType` (con el alias legado `propertyType`), `starCategory`, `amenities` (nombres), `amenityCodes`, `primaryPhotoUrl`, `rating` (nullable), `reviewCount`, `priceFrom` y `currency`. La calificación se calcula desde reseñas reales; hay filtros y orden por calificación desde la Fase 6 y filtros por precio, categoría, servicios y puntuación desde la Fase 7.
- En Prisma, `Hotel` incorpora `ratingAvg` y `reviewCount` (migración `20261215190000_hotel_rating_review_count`), el campo de tipo de alojamiento (originalmente `propertyType`, migración `20261215200000_hotel_property_type`) y las amenidades (originalmente `amenities String[]`, migración `20261215210000_hotel_amenities`). La Fase 7 normaliza las amenidades en `Amenity`/`HotelAmenity`, renombra el tipo a `accommodationType` y añade `starCategory`; ver la sección de Fase 7. La API mantiene la visibilidad administrativa de hoteles/tipos inactivos, pero la experiencia pública los oculta y la ficha valida que el hotel sea `ACTIVE`.
- Pruebas: specs de `home`, `hotel-catalog`, `hotel-card`, `hotel-search-bar`, `guest-selector`, `hotel-catalog-filters.model`, `hotel-detail`, `hotel-gallery`, `availability-search`, `hotel-reviews`, `hotel-rating`, `hotel-reviews.service` y `favorites.service`, además de `hotels.service`, `rooms.service` y `app.routes`.

## Búsqueda y disponibilidad en catálogo (actualización)

- `Hotel.accommodationType` usa `HOTEL` / `APARTMENT` / `RESORT` / `HOSTEL` (antes `Hotel.propertyType`, alias que se conserva en la API). El formulario admin permite elegir tipo, categoría y servicios del catálogo; la tabla administrativa muestra tipo y categoría. El seed asigna tipos variados para que las pestañas de la portada tengan resultados.
- La barra compartida es `HotelSearchBarComponent`: pestañas de tipo, `Destino` (coincide por ciudad o nombre de hotel), fechas con el `HlmDatePicker` de Spartan, selector `GuestSelectorComponent` (adultos, niños y habitaciones) y botón `Buscar`. En la portada las fechas por defecto son el próximo viernes y domingo, con 2 adultos y 1 habitación; en el catálogo las fechas son opcionales.
- `GET /api/v1/hotels` acepta además `destination`, `propertyType`, `checkIn`, `checkOut`, `adults`, `children` y `rooms`; desde Fase 7 añade `accommodationTypes`, `minPrice`, `maxPrice`, `minStarCategory`, `minGuestScore` y `amenities`. Sin fechas no se aplica el filtro de disponibilidad; si se envían fechas deben ir juntas. El backend filtra por disponibilidad antes de paginar para que `totalItems` y las páginas sean correctos.
- Regla v1 de disponibilidad por habitación: `guestsPerRoom = ceil((adultos + niños) / habitaciones)`; se requiere un tipo activo con capacidad al menos `guestsPerRoom` y al menos `rooms` unidades disponibles del mismo tipo. No se combinan tipos de habitación distintos en una misma búsqueda. Se mantiene la compatibilidad de `GET /hotels/:id/availability` con `guests` y se añadió `rooms` (por defecto 1).
- `GET /api/v1/hotels/cities` sigue alimentando las sugerencias de destino (nombres de ciudades; no incluye país). El campo Destino acepta texto libre con ciudad o nombre de hotel.
- La ficha recibe `checkIn`, `checkOut`, `guests` y `rooms` en query params desde la tarjeta, prellena el formulario y ejecuta la consulta automáticamente.
- El subtítulo de la portada se adaptó para no prometer comparación de precios; las calificaciones reales y su filtrado se incorporaron en la Fase 6. Los filtros por precio, categoría, servicios y puntuación se incorporaron en la Fase 7.

## Tarjeta de alojamiento (actualización)

- La tarjeta se inspiró en la referencia de marketplaces: imagen o placeholder, badge superior izquierdo, corazón superior derecho, nombre, ubicación, reseñas, chips de amenidades, precio “Desde” y botón “Ver hotel”.
- El badge superior izquierdo muestra el **tipo de alojamiento** real (Hotel, Apartamento, Resort o Hostal). No se muestran “Oferta -20%” ni “Cancelación gratis” porque no existen esos datos en el dominio; añadirlos requeriría un módulo de promociones/cancelaciones.
- Las reseñas usan los campos reales `rating` (escala 0–5) y `reviewCount`. Mientras no existan reseñas, la tarjeta muestra “Sin reseñas” y no inventa estrellas ni valoraciones. El precio “Desde” es el `basePrice` del tipo de habitación **activo** más económico; si el hotel no tiene tipos activos, muestra “Precio no disponible”.
- Desde la Fase 7 `Hotel.amenities` ya no es un arreglo de textos: las etiquetas históricas se migraron a un catálogo normalizado `Amenity` + `HotelAmenity` conservando todas las etiquetas. El formulario admin selecciona servicios del catálogo; los cinco servicios iniciales (`WIFI`, `POOL`, `BREAKFAST`, `PARKING`, `AIR_CONDITIONING`) son los únicos filtrables en el panel público y los heredados siguen disponibles para administración.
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
- UI: `HotelRatingComponent` compartido en tarjeta, ficha y reseñas; `HotelReviewsComponent` en la ficha permite a usuarios autenticados publicar, editar y eliminar su calificación con confirmación, y a anónimos ver el listado y un enlace de login con `returnUrl`. El listado se puede ordenar y paginar. El catálogo añadió en Fase 6 selects de calificación mínima/máxima y orden por calificación; en Fase 7 esos selects se reemplazaron por el panel de filtros y la puntuación de huéspedes, manteniendo `minRating`/`maxRating` en la API y en la URL por compatibilidad.
- Seed: 10 reseñas demo creadas con las cuentas `admin@nts.local` y `user@nts.local`; los promedios se recalculan al final del seed. Las tarjetas de hoteles sin reseñas siguen mostrando “Sin reseñas”.
- No hay moderación de reseñas: todas las reseñas cuentan. Los administradores no pueden editar/eliminar reseñas de otros usuarios; solo gestionan la propia. La política de borrado de usuario es en cascada; no hay endpoint de baja de usuario y, si se añade, deberá recalcular los agregados de los hoteles afectados. El seed y las pruebas cubren upsert único, concurrencia, cascada de hotel, filtros, orden y DTOs.

## Filtros avanzados del catálogo (Fase 7)

- Prisma: `Hotel.accommodationType` (`HotelAccommodationType`, antes `HotelPropertyType`/`propertyType`) y `Hotel.starCategory` (nullable, CHECK 1–5). Las amenidades pasan de `String[]` a `Amenity` (`code`, `name`, `isFilterable`) + `HotelAmenity` (`hotelId`, `amenityId`, `sortOrder`). Migración `20261215250000_phase7_advanced_filters`.
- La migración conserva todas las etiquetas históricas de `Hotel.amenities`: las cinco iniciales (`WIFI`, `POOL`, `BREAKFAST`, `PARKING`, `AIR_CONDITIONING`) quedan filtrables; las etiquetas conocidas adicionales reciben códigos estables y las desconocidas se conservan como `LEGACY_<hash>` no filtrables. Antes de eliminar la columna antigua, la migración verifica que cada etiqueta tenga registro en el catálogo y su relación; si falta alguna, aborta.
- La API mantiene `propertyType` como alias de compatibilidad en consulta y respuesta, además de `minRating`/`maxRating` y todos los parámetros anteriores. `accommodationTypes` se combina con OR; `propertyType` legado se une a esa selección. `create`/`update` aceptan `accommodationType` o `propertyType` (si ambos difieren, 400) y `amenityCodes` o el `amenities` legado.
- Nuevos filtros de `GET /api/v1/hotels`:
  - `minPrice`/`maxPrice`: el hotel cumple si al menos un tipo de habitación `ACTIVE` tiene `basePrice` dentro del rango inclusivo. No se exige unidad disponible ni se usa `priceFrom` recortado.
  - `minStarCategory`: categoría mínima (1–5); excluye hoteles con `starCategory` nulo.
  - `minGuestScore`: escala 0–10 normalizada; internamente exige `ratingAvg >= minGuestScore / 2` (escala 1–5). Excluye hoteles sin reseñas. Si se combina con `minRating`, prevalece el límite inferior mayor.
  - `amenities`: códigos de servicios con semántica AND (todos deben estar presentes). Solo se aceptan los cinco códigos filtrables; un código inválido devuelve 400.
  - `accommodationTypes`: multi-selección con OR; acepta parámetros repetidos o separados por coma.
  - Los filtros se aplican en Prisma antes de paginar; con fechas se combinan con disponibilidad y se mantienen el orden, el total y la ausencia de duplicados.
- Endpoints nuevos: `GET /api/v1/hotels/filter-options` (público; rango real de precios de tipos activos de hoteles activos, los cinco servicios filtrables y umbrales disponibles) y `GET /api/v1/hotels/amenity-catalog` (ADMIN; catálogo completo, incluidos servicios heredados).
- Frontend: `HotelFiltersComponent` independiente en `src/app/features/public/hotel-catalog/components/hotel-filters/`. Slider doble con inputs nativos (`type=range`) e inputs numéricos en COP, sin agregar librerías de UI; checkboxes de tipo y servicios; chips de categoría y puntuación. Sincroniza con la URL, aplica al confirmar el cambio y muestra estados loading, error con reintento y vacío. En escritorio es sidebar; en móvil se abre con `HlmDialog` y se cierra con «Ver resultados».
- La barra superior del catálogo ya no muestra pestañas de tipo ni selects de calificación; la portada conserva sus pestañas. Restablecer limpia destino, fechas, ocupación (vuelve a 2 adultos/0 niños/1 habitación), precio, categoría, puntuación, servicios, tipos y filtros legados, conserva el orden y vuelve a la página 1. Sin fechas, la URL no conserva ocupación. `/hotels` sin tipo muestra todos los alojamientos activos; la portada sigue navegando con `propertyType` de un solo tipo y la URL legada se interpreta.
- Admin: el formulario elige tipo, categoría y servicios de todo el catálogo con marca «Filtrable» para los cinco iniciales; la tabla muestra tipo y categoría. El componente de filtros administrativo se renombró a `AdminHotelFiltersComponent`.
- Seed: 15 servicios de catálogo (cinco filtrables y diez heredados) y 48 relaciones; categorías `5/4/3/2` y nulas; precios variados por hotel derivados de tipos de habitación reales. Ejecutar el seed dos veces mantiene 15 servicios, 48 relaciones, 10 reseñas, 36 tipos y 72 unidades, sin relaciones huérfanas.
- Pruebas: 165 unitarias y 44 E2E del backend (9 de filtros avanzados contra PostgreSQL); 246 unitarias del frontend; E2E de navegador con 19 comprobaciones de filtros, 26 de búsqueda, 13 de reseñas y 3 del formulario admin. Los filtros usan el valor numérico de `basePrice` y la UI lo presenta en COP; no hay conversión de moneda si se crean tipos en otra divisa.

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
