# Especificación funcional y técnica complementaria -- NTS

**Versión:** 1.0\
**Fecha:** 15 de diciembre de 2026\
**Stack:** Angular + Spartan UI + Tailwind CSS (BEM para estilos
propios) / NestJS + TypeScript / PostgreSQL + Prisma.

Este documento complementa las arquitecturas backend y frontend. Define
reglas de negocio, contrato API, componentes, habitaciones y
disponibilidad, seguridad, rendimiento y manejo de errores.

# 1. Alcance y principios

Perfiles: - **Administrador:** gestiona hoteles, fotografías, tipos de
habitación y unidades físicas. - **Usuario público:** consulta hoteles
activos, filtra, pagina, consulta detalles y disponibilidad.

Principios obligatorios: 1. Las reglas de negocio y validaciones
críticas se ejecutan en backend. 2. Búsqueda, filtros, ordenamiento,
paginación y disponibilidad se ejecutan en backend/PostgreSQL. Angular
nunca descarga todos los registros para filtrarlos localmente. 3.
OpenAPI será el contrato común entre Angular y NestJS. 4. No exponer
directamente entidades Prisma: usar DTOs y modelos de respuesta. 5. El
público solo consulta hoteles activos y no eliminados. 6. Las
operaciones que afecten inventario deben ser consistentes ante
concurrencia.

# 2. Reglas de negocio

## 2.1 Hotel

  -----------------------------------------------------------------------
  Elemento                            Regla
  ----------------------------------- -----------------------------------
  Identificador                       UUID generado por backend

  Nombre                              Obligatorio, 1--150 caracteres tras
                                      eliminar espacios externos

  Nombre duplicado                    Permitido; hoteles distintos se
                                      identifican por UUID

  Descripción                         Opcional; máximo recomendado 5.000
                                      caracteres

  Calificación                        Calculada a partir de reseñas
                                      aprobadas; no editable por
                                      administrador

  Rango                               Reseña entre 1 y 5; el promedio
                                      puede ser decimal (ej. 3.5)

  Sin reseñas                         `rating: null`, `reviewCount: 0`

  Fotografías                         Una o varias URLs opcionales;
                                      máximo una principal

  Estado                              `ACTIVE` / `INACTIVE`

  Visibilidad pública                 Solo hoteles activos

  Eliminación                         Física, respetando integridad
                                      referencial

  Búsqueda                            Parcial e insensible a
                                      mayúsculas/minúsculas

  Ordenamiento                        Nombre o calificación,
                                      ascendente/descendente

  Paginación                          Obligatoria y ejecutada en backend
  -----------------------------------------------------------------------

### Calificaciones y reseñas

-   La calificación agregada es el promedio de las reseñas aprobadas y
    no eliminadas.
-   El DTO de creación/edición de hotel no acepta `rating`.
-   Se recomienda que cada reseña tenga puntuación entera de 1 a 5. El
    promedio del hotel sí puede tener decimales.
-   Si se persiste un promedio para acelerar lecturas, debe actualizarse
    al crear, modificar, aprobar o eliminar reseñas.
-   En ordenamiento por calificación, los hoteles sin reseñas se ubican
    al final en ambos sentidos.
-   Si la prueba no solicita gestión de reseñas, se puede implementar el
    modelo/cálculo y dejar la creación de reseñas fuera del alcance.

## 2.2 Estado y eliminación

-   Los hoteles inactivos siguen visibles para administradores y pueden
    editarse/reactivarse.
-   No aparecen en listados ni detalles públicos.
-   Un detalle público de hotel inactivo, inexistente o eliminado
    responde `404`, sin revelar cuál es el caso.
-   La eliminación física solo la realiza un administrador y requiere
    confirmación en UI.
-   Fotos, tipos y unidades sin historial pueden eliminarse en cascada.
    Si existen reservas u otros registros que deban conservarse,
    bloquear la eliminación y responder `409 Conflict`.
-   Ocultar botones en Angular no sustituye la autorización backend.

## 2.3 Fotografías

-   Cada foto tiene `id`, `url`, `altText` opcional, `sortOrder` e
    indicador `isPrimary`.
-   Máximo una fotografía principal por hotel.
-   Aceptar únicamente URL HTTP/HTTPS; rechazar esquemas como
    `javascript:`.
-   Para la prueba, utilizar URLs externas. La carga binaria de archivos
    puede quedar fuera de alcance.
-   Al eliminar un hotel, eliminar sus registros de fotografías.

## 2.4 Búsqueda, filtros y paginación

Todos se ejecutan en backend: - `search`: coincidencia parcial sobre
nombre, insensible a mayúsculas. - `minRating`, `maxRating`: rango sobre
promedio calculado. Hoteles sin reseñas no coinciden con un filtro de
rating. - `status`: solo endpoint administrativo. - Público: no aceptar
filtros que permitan consultar inactivos. - `sortBy`: `name` o
`rating`. - `sortOrder`: `asc` o `desc`. - Añadir `id` como criterio
secundario para orden estable. - `page` desde 1; `limit` desde 1, máximo
recomendado 50. - Respuesta incluye `items`, `page`, `limit`,
`totalItems`, `totalPages`. - Parámetros inválidos responden `400`; no
corregirlos silenciosamente. - PostgreSQL `ILIKE` es suficiente para la
búsqueda de esta prueba. No se requiere Elasticsearch.

# 3. Habitaciones y disponibilidad por fecha

La disponibilidad no debe modelarse con un booleano permanente en la
habitación. Una habitación puede estar libre en un rango y ocupada en
otro.

## 3.1 Modelo recomendado

Separar el tipo comercial de la unidad física:

**RoomType** (categoría, por ejemplo "Estándar", "Suite"): - `id`,
`hotelId`, `name`, `description` - `capacity` (entero positivo) -
`bedConfiguration` - `basePrice` (decimal no negativo, si el precio está
en alcance) - `currency` (ISO 4217, por ejemplo COP) - `isActive`,
`createdAt`, `updatedAt`

**RoomUnit** (habitación física, por ejemplo 201, 202): - `id`,
`roomTypeId`, `roomNumber` - `status`: `ACTIVE` o `OUT_OF_SERVICE` -
`createdAt`, `updatedAt`

`roomNumber` debe ser único dentro del hotel, no globalmente. Si se
requiere conocer inventario físico, contar unidades `RoomUnit`; no
utilizar un número editable como única fuente de verdad.

**Reservation** (si se habilitan reservas): - `id`, `roomUnitId`,
`checkIn`, `checkOut` - `status`, `guestCount`, `createdAt`, `updatedAt`

Estados sugeridos: - `PENDING`: solo bloquea inventario si existe una
retención con vencimiento. - `CONFIRMED`: bloquea inventario. -
`CANCELLED`, `EXPIRED`: no bloquean. - `COMPLETED`: estancia terminada;
no bloquea fechas futuras.

Para una versión sencilla sin pagos, bastan `CONFIRMED` y `CANCELLED`.

## 3.2 Convención de fechas

-   `checkIn` y `checkOut` se reciben como `YYYY-MM-DD`, fechas locales
    del hotel.
-   `checkIn` debe ser anterior a `checkOut`.
-   La estancia usa intervalo semiabierto `[checkIn, checkOut)`.
-   La fecha de salida no cuenta como noche ocupada.
-   Una reserva que termina el día 10 y otra que comienza el día 10 son
    consecutivas, no solapadas.
-   No convertir fechas de estancia a timestamps UTC sin definir primero
    la zona horaria del hotel.

## 3.3 Cálculo de disponibilidad

Existe solapamiento cuando:

``` text
existing.checkIn < requested.checkOut
AND existing.checkOut > requested.checkIn
```

Una unidad está disponible si: 1. Pertenece al hotel y tipo solicitado.
2. Está activa y no está fuera de servicio. 3. No tiene una reserva
bloqueante que se solape con el rango solicitado.

Por tipo:

``` text
availableUnits = activeUnits - overlappingBlockedUnits
```

El backend debe evitar conteos negativos o dobles. Para el usuario
público puede devolverse el número de unidades disponibles, sin revelar
números de habitación.

## 3.4 Reglas de disponibilidad

1.  La consulta requiere `checkIn` y `checkOut`.
2.  La entrada debe ser hoy o posterior, según zona horaria del hotel.
3.  La salida debe ser posterior a la entrada.
4.  `guests` debe ser entero mayor que cero.
5.  La disponibilidad se calcula exclusivamente en backend.
6.  Solo se incluyen hoteles activos, tipos activos y unidades activas.
7.  Unidades fuera de servicio no cuentan.
8.  Reservas canceladas o expiradas no bloquean.
9.  Reservas confirmadas bloquean `[checkIn, checkOut)`.
10. La capacidad del tipo debe ser igual o superior al número de
    huéspedes.
11. La disponibilidad consultada es informativa hasta confirmar una
    reserva.

## 3.5 Concurrencia y prevención de sobreventa

Si se implementa confirmación de reservas, no basta con consultar
disponibilidad y luego insertar la reserva: dos peticiones simultáneas
podrían reservar la última unidad.

Requisitos: - Validar y asignar unidad dentro de una transacción
PostgreSQL. - Bloquear la unidad candidata durante la asignación (por
ejemplo, `SELECT ... FOR UPDATE`) o aplicar una estrategia
equivalente. - Después de adquirir el bloqueo, volver a comprobar
solapamientos. - Crear la reserva en la misma transacción. - Si no hay
inventario, responder `409 Conflict`. - Definir timeout y tratamiento
controlado de conflictos/reintentos. - Considerar una restricción
PostgreSQL de exclusión sobre rangos de fechas para impedir reservas
confirmadas solapadas por unidad. Puede requerir migración SQL
personalizada porque Prisma no representa todas las restricciones
nativas. - No confiar en una validación previa fuera de la transacción.

Si no hay reservas en esta entrega, implementar disponibilidad de solo
lectura y documentar que no garantiza inventario hasta una futura
confirmación.

## 3.6 Administración

El administrador podrá: - Crear/editar tipos de habitación. - Definir
capacidad, camas, descripción y precio base. - Crear/editar/desactivar
unidades físicas. - Marcar unidades fuera de servicio. - Consultar
inventario y disponibilidad por fechas.

Validaciones: - Capacidad: entero positivo. - Precio: no negativo (o
positivo si no se permiten habitaciones gratuitas). - Número de
habitación único dentro del hotel. - La unidad debe pertenecer al hotel
propietario del tipo. - No crear reserva para más huéspedes que la
capacidad. - No eliminar tipos con reservas asociadas; desactivar o
aplicar política de conservación.

## 3.7 Alcance recomendado

**Incluir en esta prueba si el requerimiento de habitaciones es
explícito:** - CRUD de tipos y unidades. - Consulta pública de tipos. -
Consulta de disponibilidad por fechas. - Exclusión de unidades
inactivas/fuera de servicio. - Modelo preparado para reservas.

**Dejar como siguiente fase salvo requerimiento expreso:** -
Crear/confirmar/cancelar reservas. - Retenciones temporales. - Pagos. -
Tarifas por temporada. - Políticas de cancelación. - Check-in/check-out
operativo.

# 4. Contrato API y comunicación

## 4.1 OpenAPI / Swagger

NestJS debe publicar OpenAPI/Swagger como fuente común de: - Rutas,
métodos y parámetros. - DTOs de entrada y esquemas de respuesta. -
Códigos HTTP y errores. - Autenticación. - Ejemplos.

Rutas sugeridas en desarrollo: - `/api/docs`: Swagger UI. - `/api-json`:
documento OpenAPI JSON.

Angular consume mediante `HttpClient` y modelos TypeScript generados
desde OpenAPI o sincronizados con él. No mantener modelos manuales
divergentes.

## 4.2 Convenciones

-   Prefijo: `/api/v1`.
-   JSON.
-   Propiedades `camelCase`.
-   UUID para IDs.
-   Fechas de estancia `YYYY-MM-DD`.
-   Timestamps de auditoría ISO 8601 UTC.
-   DTOs separados para crear, actualizar, consultar y responder.
-   No exponer entidades Prisma.

## 4.3 Respuesta paginada

``` json
{
  "items": [
    {
      "id": "uuid",
      "name": "Hotel Central",
      "rating": 4.5,
      "reviewCount": 18,
      "mainImageUrl": "https://example.com/hotel.jpg"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "totalItems": 35,
    "totalPages": 4
  }
}
```

Es un ejemplo; mantener exactamente la misma convención en todos los
listados.

## 4.4 Error estándar

``` json
{
  "statusCode": 400,
  "code": "VALIDATION_ERROR",
  "message": "The request contains invalid fields.",
  "details": [
    {
      "field": "name",
      "messages": ["Name is required."]
    }
  ],
  "requestId": "correlation-id"
}
```

`code` debe ser estable; `message` legible; `details` opcional;
`requestId` correlaciona la respuesta con logs. Nunca incluir SQL, stack
trace, secretos, tokens ni rutas internas.

## 4.5 Códigos HTTP

  Código   Uso
  -------- ---------------------------------------------------
  200      Consulta/actualización exitosa con cuerpo
  201      Recurso creado
  204      Eliminación exitosa sin cuerpo
  400      DTO o parámetros inválidos
  401      No autenticado/token inválido o expirado
  403      Sin permisos
  404      Recurso inexistente o no visible
  409      Conflicto de negocio/inventario
  422      Opcional; usar solo si se adopta consistentemente
  429      Rate limit
  500      Error inesperado

Elegir una convención para errores de validación/reglas (`400` o `422`)
y no alternarlas arbitrariamente.

## 4.6 Endpoints sugeridos

**Autenticación** - `POST /api/v1/auth/login` -
`POST /api/v1/auth/refresh` (si hay refresh tokens) -
`POST /api/v1/auth/logout` (si se implementa revocación)

**Hoteles públicos** - `GET /api/v1/hotels` -- filtros, búsqueda, orden
y paginación. - `GET /api/v1/hotels/:id` -- detalle activo. -
`GET /api/v1/hotels/:id/room-types` -- tipos activos. -
`GET /api/v1/hotels/:id/availability?checkIn=&checkOut=&guests=`.

**Administración** - `GET /api/v1/admin/hotels` -- incluye inactivos. -
`POST /api/v1/admin/hotels`. - `GET /api/v1/admin/hotels/:id`. -
`PATCH /api/v1/admin/hotels/:id`. -
`PATCH /api/v1/admin/hotels/:id/status`. -
`DELETE /api/v1/admin/hotels/:id`.

**Fotos** - `POST /api/v1/admin/hotels/:id/photos`. -
`PATCH /api/v1/admin/hotels/:id/photos/:photoId`. -
`DELETE /api/v1/admin/hotels/:id/photos/:photoId`.

**Habitaciones** - `POST /api/v1/admin/hotels/:id/room-types`. -
`PATCH /api/v1/admin/hotels/:id/room-types/:roomTypeId`. -
`DELETE /api/v1/admin/hotels/:id/room-types/:roomTypeId`. -
`POST /api/v1/admin/room-types/:roomTypeId/units`. -
`PATCH /api/v1/admin/room-units/:unitId`. -
`GET /api/v1/admin/hotels/:id/availability`.

Endpoints de reservas solo si se aprueba ese alcance.

## 4.7 DTOs

-   Usar `class-validator` y `class-transformer` con `ValidationPipe`
    global.
-   Configurar `whitelist: true` y `forbidNonWhitelisted: true`.
-   Validar tipos, longitudes, UUID, URL, enums, rangos y fechas.
-   No aceptar campos de sistema (`id`, `createdAt`, `rating` calculado,
    roles) desde DTOs no autorizados.
-   Validar `checkOut > checkIn`.
-   Los filtros deben usar campos permitidos; nunca interpolar un
    `sortBy` arbitrario en SQL.

# 5. Arquitectura de componentes y UX

## 5.1 HotelCard

Presenta foto principal/placeholder, nombre, promedio y número de
reseñas, descripción breve y acción de detalle. Debe contemplar hotel
sin reseñas e imagen no disponible. Recibe datos por inputs y emite
eventos; no realiza filtros globales.

## 5.2 HotelFilters

Controles: búsqueda por nombre, rango de calificación, orden por
nombre/calificación, dirección y limpiar filtros.

-   Cambios consultan backend; no filtran arrays localmente.
-   Debounce para texto.
-   Reiniciar página a 1 cuando cambia un filtro.
-   Opcionalmente reflejar filtros en query params para
    compartir/recuperar búsquedas.

## 5.3 HotelForm

Debe dividirse en secciones o pestañas:

**Información general** - Nombre, descripción y estado. - No incluir
calificación editable.

**Fotografías** - Añadir una o varias URLs. - Vista previa, texto
alternativo, orden. - Definir principal y eliminar. - Validar URL.

**Tipos de habitación** - Nombre, descripción, capacidad, configuración
de camas, precio base y moneda. - Activar/desactivar. - Mostrar
inventario de unidades.

**Unidades físicas** - Número/código de habitación. - Tipo al que
pertenece. - Estado activa/fuera de servicio. - Validar duplicados
dentro del hotel.

Guardar cada sección mediante operaciones API claras. Evitar una
petición gigante que mezcle hotel, fotos, tipos y unidades si dificulta
validación y manejo de errores.

## 5.4 Componentes adicionales

-   `HotelListPage`: listado público y paginación.
-   `HotelDetailPage`: detalle y tipos de habitación.
-   `AvailabilitySearchForm`: fechas y huéspedes.
-   `RoomTypeCard`: detalle y disponibilidad por tipo.
-   `AdminHotelListPage`: tabla administrativa.
-   `HotelPhotoManager`: gestión de fotos.
-   `RoomTypeForm`: alta/edición reutilizable.
-   `RoomUnitTable`: inventario de unidades.
-   `ConfirmDialog`: confirmación de eliminación.
-   `Pagination`: conectado a paginación de servidor.

## 5.5 Estados de interfaz

Cada vista API debe contemplar: - `loading`: petición en curso; prevenir
dobles envíos. - `success`: datos disponibles. - `empty`: petición
exitosa sin resultados, no es un error. - `error`: fallo y acción de
reintento cuando aplique.

Spartan UI como base, Tailwind para composición y BEM para estilos
personalizados. Accesibilidad: etiquetas, foco visible, teclado y
contraste.

# 6. Seguridad

## 6.1 Contraseñas y autenticación

-   Hash en backend con Argon2id preferido; bcrypt es alternativa con
    coste adecuado.
-   Nunca almacenar/devolver contraseñas en texto plano o hashes.
-   Mensaje de login genérico para no revelar si una cuenta existe.
-   No registrar contraseñas, tokens ni cuerpos de login.

## 6.2 JWT y sesión

-   Firma con secreto/clave robusta desde variables de entorno.
-   Access token de vida corta (referencia: 10--15 minutos).
-   Si hay refresh token: rotación, revocación y almacenar solo su hash.
-   Validar firma y expiración; emisor/audiencia si se configuran.
-   Claims mínimos: `sub`, `role`, `iat`, `exp`.
-   Nunca aceptar roles enviados por el cliente.

Elegir estrategia de almacenamiento: - **Cookie HttpOnly:** `Secure` en
HTTPS, `SameSite` adecuado y protección CSRF para operaciones
mutables. - **Bearer token:** enviar en `Authorization`; evitar
`localStorage` si se busca reducir exposición ante XSS. No mezclar
estrategias sin justificación.

## 6.3 Autorización

-   Guards de autenticación y roles en NestJS.
-   Cada operación sensible valida permisos en backend.
-   Usuario público no puede crear, editar, activar, desactivar ni
    eliminar hoteles/fotos/habitaciones.
-   Denegar por defecto cuando no exista regla explícita.

## 6.4 Validación y XSS

-   Validar DTOs, rutas y query params.
-   Rechazar propiedades no declaradas.
-   Limitar longitud, tamaño de payload y cantidad de elementos.
-   Validar URLs con protocolos HTTP/HTTPS.
-   Usar Prisma o SQL parametrizado; nunca concatenar SQL con entradas.
-   No renderizar HTML de usuario sin sanitización.
-   Angular escapa interpolaciones por defecto; evitar
    `bypassSecurityTrust...` e `innerHTML` con datos no confiables.
-   Habilitar Helmet y límites de tamaño de request.

## 6.5 CORS, secretos y rate limit

-   CORS solo para orígenes frontend definidos por entorno.
-   No usar `origin: *` con credenciales.
-   Separar configuración dev/test/prod.
-   Validar variables obligatorias al iniciar.
-   No versionar `.env`, claves ni credenciales; mantener `.env.example`
    ficticio.
-   HTTPS en despliegues.
-   Rate limit para login y endpoints sensibles; responder `429` y
    opcionalmente `Retry-After`.
-   No bloquear cuentas permanentemente sin política definida.

## 6.6 Checklist

-   [ ] Argon2id/bcrypt configurado.
-   [ ] JWT con expiración y validación.
-   [ ] Guards de roles.
-   [ ] Rate limit en login.
-   [ ] DTO validation global.
-   [ ] CORS restrictivo y Helmet.
-   [ ] Secretos fuera del repositorio.
-   [ ] Logs sin tokens/contraseñas.
-   [ ] Errores internos ocultos en producción.
-   [ ] URLs y contenido validados.
-   [ ] CSRF si se usan cookies.

# 7. Rendimiento

Para esta prueba no se necesitan microservicios, Redis, Elasticsearch ni
caché distribuida.

Implementar solo: - Búsqueda, filtros, ordenamiento, paginación y
disponibilidad en backend. - Límite máximo de página. - Índices en
claves foráneas y campos consultados frecuentemente. - Evitar consultas
N+1. - Seleccionar solo campos necesarios. - Debounce en búsqueda
Angular. - Ignorar/cancelar respuestas obsoletas al cambiar filtros
rápidamente. - Optimizar tamaño de imágenes.

No incorporar Kubernetes, CDN propia, réplicas de lectura ni
infraestructura compleja.

# 8. Observabilidad y manejo de errores

## 8.1 Objetivo

Identificar peticiones, devolver errores uniformes, evitar filtración de
información y mostrar estados útiles en Angular. No se requiere Datadog,
Grafana ni infraestructura avanzada.

## 8.2 Backend: logs estructurados

Usar logger NestJS o Pino. Campos recomendados: - `timestamp`, `level`,
`message` - `requestId`, `method`, `path`, `statusCode`, `durationMs` -
`userId` cuando sea seguro - `errorCode`

No registrar contraseñas, Authorization headers, cookies, JWT, refresh
tokens, datos personales innecesarios ni payloads completos de login.

Niveles: - `debug`: desarrollo. - `info`: inicio y operaciones
relevantes. - `warn`: situaciones recuperables o uso inválido
repetido. - `error`: excepciones/fallos que requieren atención.

## 8.3 requestId

-   Generar UUID por petición.
-   Propagarlo en el contexto de la petición.
-   Incluirlo en logs y header `X-Request-Id`.
-   Incluirlo en cuerpos de error.
-   Si el cliente envía uno, aceptarlo solo si tiene formato/longitud
    válida; si no, generar otro.
-   No usarlo como autenticación/autorización.

## 8.4 Exception filter global

Implementar filtro global NestJS que: 1. Capture excepciones HTTP y
errores inesperados. 2. Las mapee al formato estándar. 3. Asigne
`statusCode` y `code`. 4. Añada `requestId`. 5. Registre con nivel
apropiado. 6. Oculte stack trace, SQL y detalles internos en producción.
7. Preserve mensajes seguros de validación. 8. Evite registrar dos veces
la misma excepción.

Mapeo:

  Situación                  HTTP Código
  ------------------------ ------ -----------------------
  DTO inválido                400 `VALIDATION_ERROR`
  Token inválido/ausente      401 `UNAUTHORIZED`
  Rol insuficiente            403 `FORBIDDEN`
  Recurso no encontrado       404 `RESOURCE_NOT_FOUND`
  Conflicto de negocio        409 `BUSINESS_CONFLICT`
  Rate limit                  429 `RATE_LIMIT_EXCEEDED`
  Error inesperado            500 `INTERNAL_ERROR`

## 8.5 Health checks

-   `GET /api/health`: proceso activo.
-   `GET /api/health/ready`: aplicación lista y PostgreSQL accesible.
-   No exponer credenciales, hosts internos ni detalles de conexión.
-   Ante fallo, devolver HTTP no exitoso y mensaje genérico.

## 8.6 Frontend: interceptor HTTP

Implementar interceptor global que: - Normalice errores a un modelo
común. - Lea `requestId`. - Gestione `401` (limpiar sesión/renovar según
estrategia). - Gestione `403` (acceso denegado). - Gestione `404` (no
encontrado). - Gestione `409` (conflicto, por ejemplo inventario
agotado). - Gestione `429` (esperar antes de reintentar). - Gestione
`5xx` y fallos de red. - Evite notificaciones duplicadas si el
componente maneja el error localmente.

Modelo sugerido:

``` ts
export interface ApiError {
  statusCode: number;
  code: string;
  message: string;
  details?: Array<{
    field: string;
    messages: string[];
  }>;
  requestId?: string;
}
```

Si no existe cuerpo HTTP (fallo de red), normalizar igualmente el error.
No descartar `code` ni detalles seguros.

## 8.7 Notificaciones y comportamiento

-   Éxito: "Hotel actualizado".
-   Validación: mensaje junto al campo.
-   Conflicto de negocio: "No hay habitaciones disponibles para esas
    fechas".
-   Error inesperado: mensaje genérico y requestId si existe.
-   Nunca mostrar stack trace o mensaje técnico sin procesar.

  Operación                         Error           UI esperada
  --------------------------------- --------------- -----------------------------------
  Listar hoteles                    Red/5xx         Estado error y reintentar
  Búsqueda sin resultados           200 vacío       Estado empty
  Crear hotel                       400             Errores en campos
  Editar inexistente                404             Informar recurso no disponible
  Eliminar con dependencias         409             Explicar que no se puede eliminar
  Consultar inactivo públicamente   404             No encontrado
  Login incorrecto                  401             Mensaje genérico
  Sin permisos                      403             Acceso denegado
  Disponibilidad insuficiente       409             Inventario no disponible
  API inaccesible                   Sin respuesta   Error de conexión/reintentar

## 8.8 Pruebas de errores

Backend: - DTO inválido devuelve formato esperado. - Error inesperado no
expone stack trace en producción. - requestId aparece en header y
error. - Health/readiness responden correctamente. - Logs no contienen
tokens ni contraseñas. - Códigos HTTP y códigos de aplicación son
consistentes.

Frontend: - Probar loading, empty, success y error. - Probar interceptor
con 401, 403, 404, 409, 429 y 500. - Asociar errores de validación a
campos. - Error de red no debe romper la vista. - Evitar notificaciones
duplicadas.

# 9. Criterios de aceptación

## Hoteles

-   [ ] Nombre obligatorio y máximo 150.
-   [ ] Se permiten nombres duplicados con UUID distintos.
-   [ ] No se acepta calificación manual.
-   [ ] Promedio proviene de reseñas aprobadas.
-   [ ] Sin reseñas: rating null y reviewCount 0.
-   [ ] Inactivos no aparecen en público.
-   [ ] Admin puede consultar inactivos.
-   [ ] Eliminación física respeta dependencias.
-   [ ] Búsqueda parcial e insensible a mayúsculas.

## Consultas backend

-   [ ] Filtros, ordenamiento y paginación en servidor.
-   [ ] Límite máximo de página.
-   [ ] Campos de ordenamiento permitidos.
-   [ ] Orden estable.
-   [ ] Filtros combinados correctamente.

## Habitaciones

-   [ ] Hotel tiene varios tipos; tipo tiene varias unidades.
-   [ ] Número único dentro del hotel.
-   [ ] Fuera de servicio no disponible.
-   [ ] Fechas y huéspedes validados.
-   [ ] Disponibilidad calculada en backend.
-   [ ] Intervalo `[checkIn, checkOut)`.
-   [ ] Si hay reservas, no se sobrevende bajo concurrencia.

## API y seguridad

-   [ ] Swagger/OpenAPI documentado.
-   [ ] DTOs validados.
-   [ ] Formatos de éxito/error uniformes.
-   [ ] Angular sincronizado con OpenAPI.
-   [ ] Contraseñas hasheadas y rutas admin protegidas.
-   [ ] Rate limit, CORS y secretos configurados.
-   [ ] Errores internos ocultos.

## Errores y observabilidad

-   [ ] requestId por petición.
-   [ ] Logs estructurados sin datos sensibles.
-   [ ] Exception filter global.
-   [ ] Health y readiness.
-   [ ] Frontend loading/empty/error/success.
-   [ ] Interceptor HTTP centralizado.

# 10. Decisiones pendientes

1.  **Reseñas:** ¿se implementa creación de reseñas o solo el cálculo?
    Recomendación: cálculo/modelo; creación fuera de alcance si no se
    solicita.
2.  **Fotos:** URLs externas o carga de archivos. Recomendación: URLs
    externas.
3.  **Habitaciones:** solo inventario y disponibilidad o también
    reservas. Recomendación: consulta de disponibilidad ahora; reservas
    después salvo requisito expreso.
4.  **Precios:** incluir `basePrice` solo si se necesita mostrar
    precios.
5.  **Zona horaria:** definir zona del hotel para validar fechas.
6.  **Eliminación con dependencias:** bloquear si existen
    reservas/historial; cascada para fotos/unidades sin historial.
7.  **Moderación:** incluir solo reseñas aprobadas en el promedio.

# 11. Orden de implementación

**Fase 1 -- Núcleo** 1. Esquema Prisma y migraciones. 2. Autenticación y
roles. 3. CRUD de hoteles. 4. Estado y eliminación física. 5.
Fotografías por URL. 6. Listado público con filtros/paginación en
backend. 7. Swagger/OpenAPI.

**Fase 2 -- Habitaciones** 1. RoomType. 2. RoomUnit. 3. Validaciones de
capacidad/pertenencia. 4. Consulta de disponibilidad por fechas. 5.
Pruebas de límites, solapamientos y unidades fuera de servicio. 6. Si
hay reservas: transacciones y concurrencia antes de habilitar
confirmación.

**Fase 3 -- Calidad** 1. Exception filter. 2. requestId y logs
estructurados. 3. Health/readiness. 4. Interceptor y estados UI. 5.
Pruebas unitarias, integración y E2E. 6. Revisión de seguridad.

# 12. Advertencia sobre el stack

El enunciado original de la prueba solicitaba .NET Core para backend.
Este proyecto utiliza NestJS + PostgreSQL por decisión tecnológica.
Confirmar que el evaluador acepta la sustitución. Si .NET es
obligatorio, las reglas de negocio, contrato OpenAPI y diseño de datos
siguen siendo reutilizables, pero la implementación backend debe
adaptarse.
