# Development Test -- NTS

## Propuesta de arquitectura y requerimientos técnicos

**Stack propuesto:** Angular + Node.js + NestJS + PostgreSQL\
**Estilo arquitectónico:** monolito modular por capas (modular
monolith)\
**API:** REST sobre HTTP/JSON\
**Objetivo:** gestionar el catálogo de hoteles y permitir que
administradores mantengan la información mientras los usuarios consultan
y filtran los hoteles publicados.

------------------------------------------------------------------------

## 1. Resumen y alcance

El enunciado original solicita una API REST en .NET Core y una
aplicación Angular. Esta propuesta reemplaza .NET Core por **Node.js con
NestJS** y define **PostgreSQL** como motor de persistencia, manteniendo
los requerimientos funcionales.

La solución tendrá dos perfiles:

-   **Administrador:** autenticarse y ejecutar operaciones de creación,
    consulta, actualización y eliminación de hoteles.
-   **Usuario público:** consultar el catálogo y filtrar hoteles por
    nombre y/o calificación. No necesita una cuenta para el alcance
    inicial, salvo que el negocio indique lo contrario.

El alcance inicial no contempla reservas, pagos, disponibilidad de
habitaciones, reseñas de usuarios ni integración con proveedores
externos.

## 2. Objetivos de arquitectura

1.  Separar responsabilidades entre presentación, lógica de negocio y
    persistencia.
2.  Mantener módulos cohesivos y con dependencias explícitas.
3.  Facilitar pruebas unitarias e integración.
4.  Permitir escalar horizontalmente la API sin introducir complejidad
    distribuida prematuramente.
5.  Centralizar la configuración por entorno y no almacenar secretos en
    el repositorio.
6.  Exponer contratos HTTP consistentes, documentados y versionados.
7.  Proteger las operaciones administrativas mediante autenticación y
    autorización por roles.

## 3. Arquitectura general

Se recomienda iniciar con un **monolito modular**. Para el tamaño del
ejercicio, separar el backend en microservicios agregaría despliegue,
comunicación y observabilidad innecesarios. Los módulos internos
permiten evolucionar o extraer componentes en el futuro si el
crecimiento lo justifica.

``` text
┌──────────────────────────────┐
│       Angular Frontend       │
│                              │
│  Catálogo público            │
│  Panel de administración     │
│  Guards / Interceptors       │
└──────────────┬───────────────┘
               │ HTTPS / JSON
               ▼
┌──────────────────────────────┐
│       NestJS REST API        │
│                              │
│  Controllers                 │
│  DTOs / Validation           │
│  Authentication / Roles      │
│  Application Services        │
│  Domain rules                │
│  Persistence repositories    │
└──────────────┬───────────────┘
               │ ORM / SQL
               ▼
┌──────────────────────────────┐
│         PostgreSQL           │
│                              │
│  users                       │
│  hotels                      │
│  migrations                  │
└──────────────────────────────┘
```

### 3.1 Flujo de una petición

1.  Angular realiza una petición HTTP a la API.
2.  El controller recibe la petición y valida los parámetros mediante
    DTOs.
3.  Los guards verifican autenticación y permisos cuando el endpoint es
    privado.
4.  El servicio de aplicación ejecuta el caso de uso y las reglas de
    negocio.
5.  El repositorio consulta o modifica PostgreSQL.
6.  La API devuelve un DTO de respuesta con el código HTTP
    correspondiente.

Los controllers no deben contener reglas de negocio ni consultas SQL
complejas. Los servicios no deben depender de objetos propios de HTTP, y
el acceso a datos debe permanecer encapsulado.

## 4. Arquitectura del backend

### 4.1 Tecnologías y dependencias

  -----------------------------------------------------------------------
  Componente              Tecnología recomendada  Responsabilidad
  ----------------------- ----------------------- -----------------------
  Runtime                 Node.js LTS             Ejecución del backend

  Framework               NestJS                  Módulos, inyección de
                                                  dependencias y API

  Lenguaje                TypeScript              Tipado estático

  Base de datos           PostgreSQL              Persistencia relacional

  ORM                     Prisma                  Consultas tipadas y
                                                  acceso a datos

  Validación              class-validator +       Validación y
                          class-transformer       transformación de DTOs

  Autenticación           Passport + JWT          Identidad y protección
                                                  de endpoints

  Documentación           Swagger / OpenAPI       Contrato de la API

  Pruebas                 Jest + Supertest        Unitarias e integración
                                                  HTTP

  Calidad                 ESLint + Prettier       Estilo y análisis
                                                  estático

  Contenedores            Docker + Docker Compose Entornos reproducibles
  -----------------------------------------------------------------------

**Nota sobre el ORM:** Prisma es una opción adecuada para este alcance
por su tipado y flujo de migraciones. TypeORM también es válido si el
equipo ya tiene experiencia con él; se recomienda elegir uno y evitar
mezclar ORMs.

### 4.2 Capas y responsabilidades

  -----------------------------------------------------------------------
  Capa                    Elementos NestJS        Responsabilidad
  ----------------------- ----------------------- -----------------------
  Presentación            Controllers, Guards,    HTTP, autenticación,
                          Pipes, Interceptors     validación y formato de
                                                  respuesta

  Aplicación              Services / Use cases    Orquestar casos de uso

  Dominio                 Entidades, reglas y     Reglas independientes
                          tipos de dominio        de infraestructura

  Infraestructura         PrismaService,          Persistencia y
                          repositorios            servicios técnicos
  -----------------------------------------------------------------------

Para un ejercicio pequeño, las reglas de dominio pueden vivir
inicialmente en servicios de aplicación bien delimitados. No es
necesario crear abstracciones adicionales sin una necesidad real.

### 4.3 Módulos funcionales

-   **AuthModule:** inicio de sesión, emisión y validación de tokens.
-   **UsersModule:** consulta y administración de usuarios
    administradores, si se requiere gestión de cuentas.
-   **HotelsModule:** CRUD, consulta, filtros y reglas del catálogo.
-   **DatabaseModule:** conexión y ciclo de vida del cliente Prisma.
-   **HealthModule:** endpoint de salud para verificar disponibilidad de
    la aplicación y, opcionalmente, conectividad con la base de datos.

Cada módulo debe declarar sus controllers, providers y dependencias.
Evitar que un módulo acceda directamente a los detalles internos de
otro.

### 4.4 Estructura de carpetas sugerida

``` text
backend/
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
├── src/
│   ├── main.ts
│   ├── app.module.ts
│   ├── common/
│   │   ├── decorators/
│   │   ├── filters/
│   │   ├── guards/
│   │   ├── interceptors/
│   │   └── pipes/
│   ├── config/
│   │   └── configuration.ts
│   ├── database/
│   │   ├── database.module.ts
│   │   └── prisma.service.ts
│   ├── auth/
│   │   ├── auth.module.ts
│   │   ├── auth.controller.ts
│   │   ├── auth.service.ts
│   │   ├── strategies/
│   │   └── dto/
│   ├── users/
│   │   ├── users.module.ts
│   │   ├── users.service.ts
│   │   └── dto/
│   ├── hotels/
│   │   ├── hotels.module.ts
│   │   ├── hotels.controller.ts
│   │   ├── hotels.service.ts
│   │   ├── hotels.repository.ts
│   │   ├── dto/
│   │   └── interfaces/
│   └── health/
│       ├── health.module.ts
│       └── health.controller.ts
├── test/
│   ├── app.e2e-spec.ts
│   └── hotels.e2e-spec.ts
├── .env.example
├── Dockerfile
├── docker-compose.yml
├── package.json
└── README.md
```

## 5. Modelo de datos

### 5.1 Entidad Hotel

Modelo mínimo propuesto:

  Campo         Tipo PostgreSQL   Restricciones / descripción
  ------------- ----------------- ------------------------------------------------
  id            UUID              PK, generado por la aplicación o base de datos
  name          VARCHAR(150)      Obligatorio
  description   TEXT              Opcional
  address       VARCHAR(250)      Opcional en el ejercicio
  city          VARCHAR(100)      Opcional
  country       VARCHAR(100)      Opcional
  rating        NUMERIC(2,1)      Obligatorio, rango de 0.0 a 5.0
  image_url     TEXT              Opcional; URL de imagen
  is_active     BOOLEAN           Por defecto true
  created_at    TIMESTAMPTZ       Fecha de creación
  updated_at    TIMESTAMPTZ       Fecha de última modificación

La calificación se representa como un valor numérico de 0.0 a 5.0. Si el
requerimiento espera únicamente estrellas enteras, se puede cambiar a un
entero de 1 a 5. Esta decisión debe mantenerse consistente entre API,
base de datos y frontend.

### 5.2 Entidad User

  -----------------------------------------------------------------------
  Campo                   Tipo PostgreSQL         Restricciones /
                                                  descripción
  ----------------------- ----------------------- -----------------------
  id                      UUID                    PK

  email                   VARCHAR(180)            Obligatorio y único

  password_hash           TEXT                    Hash; nunca almacenar
                                                  contraseña en texto
                                                  plano

  role                    VARCHAR(30)             Rol inicial: ADMIN

  is_active               BOOLEAN                 Por defecto true

  created_at              TIMESTAMPTZ             Fecha de creación

  updated_at              TIMESTAMPTZ             Fecha de actualización
  -----------------------------------------------------------------------

Para este ejercicio basta con un usuario administrador creado mediante
un proceso de seed. No se debe exponer un endpoint público de registro
de administradores.

### 5.3 Relaciones e índices

En la primera versión, `hotels` y `users` no requieren una relación
directa. Se recomienda:

-   Índice sobre `hotels.rating` para filtros por calificación.
-   Índice sobre `hotels.name` para búsquedas por nombre. Para búsquedas
    parciales e insensibles a mayúsculas, evaluar `pg_trgm` y un índice
    GIN si el volumen lo justifica.
-   Restricción `UNIQUE` sobre `users.email`.
-   Restricciones `CHECK` para garantizar que `rating` esté dentro del
    rango definido.

La búsqueda por nombre puede comenzar con `ILIKE`. No se necesita un
motor de búsqueda externo para el alcance actual.

## 6. Diseño de la API REST

Prefijo recomendado: `/api/v1`.

### 6.1 Endpoints

  ------------------------------------------------------------------------------------
  Método            Endpoint               Acceso                    Descripción
  ----------------- ---------------------- ------------------------- -----------------
  POST              `/api/v1/auth/login`   Público                   Autenticar
                                                                     administrador

  GET               `/api/v1/hotels`       Público                   Listar y filtrar
                                                                     hoteles

  GET               `/api/v1/hotels/:id`   Público                   Obtener detalle
                                                                     de un hotel

  POST              `/api/v1/hotels`       ADMIN                     Crear hotel

  PATCH             `/api/v1/hotels/:id`   ADMIN                     Actualizar
                                                                     parcialmente un
                                                                     hotel

  DELETE            `/api/v1/hotels/:id`   ADMIN                     Eliminar o
                                                                     desactivar un
                                                                     hotel

  GET               `/api/v1/health`       Público/infraestructura   Verificar estado
                                                                     del servicio
  ------------------------------------------------------------------------------------

### 6.2 Filtros, paginación y ordenamiento

`GET /api/v1/hotels` aceptará:

  -----------------------------------------------------------------------
  Parámetro         Tipo              Ejemplo           Descripción
  ----------------- ----------------- ----------------- -----------------
  name              string            `hotel`           Coincidencia
                                                        parcial, sin
                                                        distinguir
                                                        mayúsculas

  rating            number            `4.5`             Calificación
                                                        exacta

  minRating         number            `3`               Calificación
                                                        mínima

  maxRating         number            `5`               Calificación
                                                        máxima

  page              integer           `1`               Página, inicia en
                                                        1

  limit             integer           `10`              Elementos por
                                                        página, con
                                                        máximo
                                                        recomendado de
                                                        100

  sortBy            string            `name`            Campo permitido
                                                        para ordenar

  sortOrder         string            `asc`             `asc` o `desc`
  -----------------------------------------------------------------------

Los filtros `rating` y `minRating`/`maxRating` deben tener una semántica
documentada. Si se envía `rating`, se puede tratar como filtro exacto y
no combinarlo con el rango.

Ejemplo:

``` http
GET /api/v1/hotels?name=marriott&minRating=4&page=1&limit=10&sortBy=rating&sortOrder=desc
```

Respuesta sugerida:

``` json
{
  "data": [
    {
      "id": "a2b8d1d0-0000-4000-8000-000000000001",
      "name": "Hotel Example",
      "description": "Hotel de ejemplo",
      "rating": 4.5,
      "imageUrl": "https://example.com/hotel.jpg"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 10,
    "totalItems": 1,
    "totalPages": 1
  }
}
```

Los valores del ejemplo son ilustrativos. La API debe devolver
únicamente los campos públicos necesarios; nunca debe incluir hashes de
contraseñas u otros datos internos.

### 6.3 Códigos HTTP

-   `200 OK`: consulta o actualización exitosa.
-   `201 Created`: recurso creado.
-   `204 No Content`: eliminación exitosa sin cuerpo de respuesta.
-   `400 Bad Request`: parámetros o DTO inválidos.
-   `401 Unauthorized`: falta autenticación o el token no es válido.
-   `403 Forbidden`: usuario autenticado sin permisos suficientes.
-   `404 Not Found`: hotel inexistente.
-   `409 Conflict`: conflicto con una restricción única, si aplica.
-   `500 Internal Server Error`: error inesperado, sin exponer detalles
    internos.

Formato recomendado para errores:

``` json
{
  "statusCode": 400,
  "message": ["rating must be between 0 and 5"],
  "error": "Bad Request"
}
```

En producción, evitar enviar stack traces, consultas SQL o secretos al
cliente.

## 7. Seguridad y autorización

### 7.1 Autenticación

-   El administrador inicia sesión con correo y contraseña.
-   Las contraseñas se almacenan usando Argon2id o bcrypt con un factor
    de costo adecuado.
-   La API emite un JWT firmado con una clave secreta protegida.
-   Definir expiración del token y estrategia de renovación según las
    necesidades del despliegue.
-   No incluir información sensible en el payload del JWT.

### 7.2 Autorización

-   `GET /hotels` y `GET /hotels/:id` son públicos.
-   Crear, editar y eliminar hoteles requieren un JWT válido y rol
    `ADMIN`.
-   Aplicar guards de autenticación y roles en NestJS.
-   La protección del frontend mediante guards mejora la navegación,
    pero **no sustituye** la autorización del backend.

### 7.3 Controles adicionales

-   Habilitar CORS únicamente para los orígenes del frontend
    autorizados.
-   Validar y normalizar entradas con `ValidationPipe` (`whitelist`,
    `forbidNonWhitelisted` y `transform`).
-   Limitar el tamaño de payloads y aplicar rate limiting, especialmente
    al login.
-   Usar HTTPS en producción.
-   Guardar secretos en variables seguras del entorno o en un gestor de
    secretos.
-   Registrar eventos relevantes sin escribir contraseñas, tokens ni
    datos sensibles en logs.

## 8. Configuración por entorno

Se deben manejar al menos tres entornos:

  -----------------------------------------------------------------------
  Entorno                 Propósito               Configuración
  ----------------------- ----------------------- -----------------------
  development             Desarrollo local        Logs detallados, CORS
                                                  local, base de datos
                                                  Docker

  test                    Pruebas automatizadas   Base de datos aislada y
                                                  datos controlados

  production              Despliegue real         HTTPS, logs
                                                  estructurados, secretos
                                                  seguros y configuración
                                                  restrictiva
  -----------------------------------------------------------------------

Variables sugeridas:

``` dotenv
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://app_user:app_password@localhost:5432/nts_hotels
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=15m
CORS_ORIGIN=http://localhost:4200
```

El archivo `.env` real no debe subirse a Git. Se debe incluir
`.env.example` con nombres de variables y valores ficticios. Validar las
variables requeridas al iniciar la aplicación para fallar temprano ante
una configuración incompleta.

## 9. Requerimientos del frontend Angular

Aunque el foco de este documento es el backend, el frontend debe
integrarse mediante los contratos definidos.

### 9.1 Organización sugerida

``` text
frontend/
└── src/app/
    ├── core/
    │   ├── guards/
    │   ├── interceptors/
    │   ├── services/
    │   └── models/
    ├── shared/
    │   ├── components/
    │   └── pipes/
    ├── features/
    │   ├── public/
    │   │   ├── hotel-list/
    │   │   └── hotel-detail/
    │   ├── admin/
    │   │   ├── dashboard/
    │   │   └── hotel-form/
    │   └── auth/
    │       └── login/
    └── app.routes.ts
```

### 9.2 Funcionalidades

**Vista pública** - Landing page breve para presentar la cadena
hotelera. - Listado de hoteles activos. - Búsqueda por nombre y
calificación. - Paginación y estados de carga, vacío y error. - Diseño
responsive para móvil, tablet y escritorio.

**Vista de administración** - Login de administrador. - Listado de
hoteles con acciones de crear, editar y eliminar. - Formulario con
validaciones equivalentes a las del backend. - Confirmación antes de
eliminar. - Manejo de sesión expirada y errores de autorización.

### 9.3 Recomendaciones técnicas

-   Usar Angular Router y lazy loading por funcionalidades.
-   Centralizar la URL de la API en configuración por entorno.
-   Usar servicios Angular para consumir la API mediante `HttpClient`.
-   Implementar un interceptor para adjuntar el token y manejar
    respuestas `401`.
-   Implementar guards para restringir rutas administrativas.
-   Usar Reactive Forms para los formularios.
-   Mantener interfaces TypeScript alineadas con los DTOs de la API.
-   No confiar en el frontend para validar permisos o reglas de negocio.

Para una aplicación web, evaluar cuidadosamente el almacenamiento del
JWT. Una alternativa más segura frente a ciertos ataques es usar cookies
`HttpOnly`, `Secure` y `SameSite`, con protección CSRF cuando
corresponda. Si se usa almacenamiento accesible desde JavaScript,
considerar el riesgo de XSS y no guardar secretos persistentes
innecesarios.

## 10. Requerimientos técnicos y no funcionales

### 10.1 Requerimientos funcionales del backend

-   **RF-BE-01:** permitir que un administrador autenticado cree un
    hotel.
-   **RF-BE-02:** permitir consultar el detalle de un hotel.
-   **RF-BE-03:** permitir listar hoteles con paginación.
-   **RF-BE-04:** permitir filtrar por nombre y calificación.
-   **RF-BE-05:** permitir actualizar los datos de un hotel.
-   **RF-BE-06:** permitir eliminar o desactivar un hotel.
-   **RF-BE-07:** impedir operaciones de escritura a usuarios no
    autorizados.
-   **RF-BE-08:** validar los datos antes de persistirlos.

### 10.2 Requerimientos no funcionales

-   **RNF-01 -- Mantenibilidad:** módulos y capas con responsabilidades
    delimitadas.
-   **RNF-02 -- Escalabilidad:** API sin estado de sesión en memoria,
    preparada para múltiples instancias.
-   **RNF-03 -- Seguridad:** autenticación, autorización, validación,
    CORS restrictivo y manejo seguro de secretos.
-   **RNF-04 -- Rendimiento:** consultas paginadas e índices para los
    filtros principales.
-   **RNF-05 -- Disponibilidad:** endpoint de health check y manejo
    controlado de errores.
-   **RNF-06 -- Observabilidad:** logs estructurados con contexto de
    petición y sin información sensible.
-   **RNF-07 -- Compatibilidad:** API versionada y contratos
    documentados con OpenAPI.
-   **RNF-08 -- Calidad:** pruebas unitarias, integración y extremo a
    extremo para flujos críticos.
-   **RNF-09 -- Portabilidad:** ejecución local reproducible mediante
    Docker Compose.
-   **RNF-10 -- Responsive:** vistas Angular utilizables en móviles,
    tablets y escritorio.

Los objetivos cuantitativos de latencia, disponibilidad y concurrencia
deben definirse con el evaluador o el negocio. No se deben asumir cifras
sin conocer la infraestructura y la carga esperada.

## 11. Estrategia de pruebas

  -----------------------------------------------------------------------
  Tipo                    Qué validar             Herramientas
  ----------------------- ----------------------- -----------------------
  Unitarias               Reglas de               Jest
                          `HotelsService`,        
                          validaciones y casos de 
                          uso                     

  Integración             Repositorios y          Jest + Prisma
                          operaciones contra      
                          PostgreSQL de pruebas   

  E2E API                 Endpoints, códigos      Supertest
                          HTTP, autenticación y   
                          permisos                

  Frontend                Componentes, servicios, Angular testing tools
                          guards y formularios    

  Manuales                Flujo completo de       Navegador / Postman
                          administrador y usuario 
  -----------------------------------------------------------------------

Casos mínimos de aceptación:

1.  Un usuario público puede listar hoteles activos.
2.  La búsqueda por nombre devuelve coincidencias esperadas.
3.  El filtro por calificación devuelve resultados dentro del criterio.
4.  Una petición con parámetros inválidos devuelve `400`.
5.  Un administrador autenticado puede crear, editar y eliminar un
    hotel.
6.  Una petición anónima no puede ejecutar operaciones administrativas.
7.  Un usuario autenticado sin rol `ADMIN` recibe `403`.
8.  Consultar un identificador inexistente devuelve `404`.
9.  La paginación informa correctamente el total y las páginas.
10. La aplicación conserva un comportamiento adecuado en pantallas
    pequeñas.

## 12. Ejecución local y despliegue

### 12.1 Docker Compose

El entorno local debe incluir al menos:

-   Servicio PostgreSQL con volumen persistente.
-   Servicio backend NestJS.
-   Opcionalmente, servicio frontend Angular.
-   Variables de entorno configuradas sin credenciales reales en el
    archivo versionado.

Ejemplo conceptual de servicios:

``` text
docker-compose
├── postgres   (5432)
├── backend    (3000)
└── frontend   (4200, opcional)
```

### 12.2 Flujo de despliegue

1.  Instalar dependencias usando el lockfile.
2.  Ejecutar lint y pruebas.
3.  Construir la aplicación.
4.  Ejecutar migraciones de base de datos como paso controlado del
    despliegue.
5.  Iniciar la API.
6.  Verificar `/api/v1/health`.
7.  Publicar el frontend configurado con la URL de la API del entorno.

En producción, no ejecutar migraciones destructivas automáticamente sin
revisión y estrategia de respaldo. Configurar backups de PostgreSQL y
definir cómo se restaurarán.

## 13. Repositorio y estándares de entrega

Se recomienda un repositorio público con esta estructura:

``` text
nts-hotel-management/
├── backend/
├── frontend/
├── docs/
│   └── architecture.md
├── .gitignore
└── README.md
```

El `README.md` principal debe incluir:

-   Descripción del proyecto y stack tecnológico.
-   Requisitos previos (Node.js, npm, Docker).
-   Pasos para configurar variables de entorno.
-   Instrucciones para iniciar PostgreSQL.
-   Comandos para instalar, migrar, ejecutar seed y arrancar
    backend/frontend.
-   Credenciales de prueba ficticias o instrucciones para crear el
    administrador local.
-   URL de Swagger y endpoints principales.
-   Comandos para ejecutar pruebas.
-   Decisiones técnicas y limitaciones conocidas.

No publicar credenciales reales, tokens, archivos `.env`, datos
personales ni información sensible.

## 14. Plan de implementación sugerido

  -----------------------------------------------------------------------
  Fase                    Actividades             Resultado
  ----------------------- ----------------------- -----------------------
  1\. Base del proyecto   Crear repositorio,      Estructura ejecutable
                          NestJS, Angular y       
                          Docker Compose          

  2\. Persistencia        Definir esquema Prisma, PostgreSQL listo
                          migraciones y seed      

  3\. Hoteles             CRUD, filtros,          API de hoteles
                          paginación y            
                          validaciones            

  4\. Seguridad           Login, JWT, roles y     Operaciones
                          guards                  administrativas
                                                  protegidas

  5\. Documentación y     Swagger, pruebas        API verificable
  pruebas                 unitarias, integración  
                          y E2E                   

  6\. Frontend público    Landing, catálogo,      Consulta pública
                          filtros y responsive    funcional

  7\. Frontend admin      Login, listado y        Panel administrativo
                          formularios CRUD        funcional

  8\. Entrega             README, revisión de     Repositorio listo para
                          configuración y         evaluación
                          publicación             
  -----------------------------------------------------------------------

## 15. Criterios de aceptación de la solución

La solución se considera lista para entregar cuando:

-   [ ] El backend NestJS inicia correctamente y se conecta a
    PostgreSQL.
-   [ ] Las migraciones permiten crear el esquema desde una base vacía.
-   [ ] El administrador puede autenticarse.
-   [ ] Los endpoints CRUD están protegidos por rol.
-   [ ] El catálogo público permite listar y filtrar por nombre y
    calificación.
-   [ ] La API valida entradas y responde con códigos HTTP coherentes.
-   [ ] Swagger documenta los endpoints y DTOs.
-   [ ] El frontend Angular consume la API y cubre los dos perfiles.
-   [ ] Las vistas son responsive.
-   [ ] Existen pruebas para los flujos principales.
-   [ ] El repositorio incluye instrucciones reproducibles y no contiene
    secretos.

------------------------------------------------------------------------

## 16. Decisiones y consideraciones finales

-   **Monolito modular antes que microservicios:** reduce complejidad
    para el alcance de la prueba y conserva límites internos claros.
-   **PostgreSQL como fuente de verdad:** las operaciones y filtros
    solicitados son relacionales y no justifican una base NoSQL.
-   **Prisma como acceso a datos:** aporta tipado y migraciones; debe
    utilizarse desde una capa de persistencia y no directamente desde
    los controllers.
-   **Soft delete como decisión de negocio:** si se necesita conservar
    historial, `DELETE` puede cambiar `is_active` a `false`; si no,
    puede realizarse eliminación física. Para el catálogo público se
    deben mostrar solo hoteles activos.
-   **Autenticación administrativa mínima:** crear un administrador
    inicial mediante seed y no habilitar registro público de
    administradores.
-   **Escalabilidad pragmática:** mantener la API stateless, paginar
    consultas y añadir índices antes de introducir cachés o servicios
    distribuidos.

Esta arquitectura cubre los requerimientos del Development Test -- NTS y
proporciona una base organizada para evolucionar el sistema sin
sobredimensionar la solución inicial.
