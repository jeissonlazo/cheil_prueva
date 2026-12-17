# NTS Hoteles — Gestión de hoteles

Aplicación full stack para administrar hoteles y publicar su catálogo. El backend está implementado con **Node.js + NestJS + TypeScript + PostgreSQL/Prisma** y el frontend con **Angular (standalone)**.

[Español](#español) · [English](#english)

---

## Español

### Descripción general

- **Backend:** API REST en NestJS con PostgreSQL (Prisma), autenticación JWT con refresh token en cookie `HttpOnly`, fotos en Cloudinary y recuperación de contraseña por Resend.
- **Frontend:** aplicación Angular que consume la API para el catálogo público y la administración de hoteles, habitaciones, fotos y reseñas.
- **Despliegue de demo:** frontend Angular en Vercel, backend NestJS en Render, PostgreSQL en Neon y fotos en Cloudinary.

### Estructura del proyecto

```text
.
├── backend/     API NestJS, Prisma, migraciones, seed y pruebas
├── frontend/    Aplicación Angular (standalone)
├── docs/        Plan de implementación y documentos de requisitos
├── render.yaml  Blueprint de despliegue del backend en Render
└── README.md    Este documento
```

### Requisitos previos

- **Node.js 24** y **npm** (verificado con Node 24.19).
- **PostgreSQL** accesible (Neon o una instancia local).
- Cuenta de **Cloudinary**: la API no arranca sin las credenciales de Cloudinary porque el módulo de fotos las exige al iniciar.
- Cuenta de **Resend** (opcional en desarrollo; necesaria para enviar códigos reales de recuperación de contraseña).

### 1. Correr el backend (API NestJS)

```bash
cd backend
npm install
cp .env.example .env
```

En Windows PowerShell:

```powershell
cd backend
npm install
Copy-Item .env.example .env
```

Configura `backend/.env`. Variables mínimas para arrancar:

| Variable | Descripción |
| --- | --- |
| `DATABASE_URL` | Cadena de conexión de PostgreSQL/Neon. |
| `JWT_SECRET` | Secreto largo y aleatorio para firmar JWT. |
| `JWT_EXPIRES_IN` | Vigencia del access token (por defecto `15m`). |
| `CLOUDINARY_CLOUD_NAME` | Nombre de la nube de Cloudinary. |
| `CLOUDINARY_API_KEY` | API Key de Cloudinary. |
| `CLOUDINARY_API_SECRET` | API Secret de Cloudinary. |
| `RESEND_API_KEY` | API key de Resend (para recuperación de contraseña). |
| `RESEND_FROM_EMAIL` | Remitente verificado en Resend. |
| `CORS_ORIGIN` | Origen permitido del frontend (`http://localhost:4200`). |
| `PORT` | Puerto del backend (por defecto `3000`). |

El resto de variables (seed, límites de imágenes, SameSite de la cookie, observabilidad) están documentadas en [`backend/.env.example`](backend/.env.example).

Aplica migraciones y carga los datos de prueba:

```bash
npx prisma migrate deploy
npm run db:seed
```

Arranca la API en modo desarrollo (con recarga automática):

```bash
npm run start:dev
```

La API queda disponible en `http://localhost:3000/api/v1`.

Para compilar y ejecutar en modo producción local:

```bash
npm run build
npm run start:prod
```

Credenciales creadas por el seed (solo desarrollo):

- `admin@nts.local` / `ChangeMe123!` (rol `ADMIN`)
- `user@nts.local` / `ChangeMe123!` (rol `USER`)

Cámbialas en entornos reales mediante `SEED_ADMIN_PASSWORD` y `SEED_USER_PASSWORD`.

### 2. Correr el frontend (Angular)

Con el backend ya ejecutándose, en otra terminal:

```bash
cd frontend
npm install
cp .env.example .env
npm start
```

En Windows PowerShell:

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm start
```

El frontend queda en `http://localhost:4200`.

El script `npm start` ejecuta antes `npm run env:generate`, que genera `src/environments/environment.generated.ts` a partir de `frontend/.env`. Variables relevantes:

| Variable | Descripción |
| --- | --- |
| `API_URL` | URL base de la API (por defecto `http://localhost:3000/api/v1`). |
| `NODE_ENV` | Entorno de compilación. |

> En `frontend/.env` solo deben ir valores públicos: todo lo que se escriba ahí termina en el bundle que descarga el navegador. Nunca incluyas secretos.

Para generar el build de producción:

```bash
npm run build
```

El resultado estático se genera en `frontend/dist/frontend/browser`.

### Puertos y URLs por defecto

| Servicio | URL |
| --- | --- |
| Backend (API) | `http://localhost:3000/api/v1` |
| Frontend (Angular) | `http://localhost:4200` |

### Orden recomendado para ejecutar

1. Tener PostgreSQL/Neon accesible y `backend/.env` configurado.
2. Instalar dependencias del backend, aplicar migraciones y ejecutar el seed.
3. Arrancar el backend con `npm run start:dev`.
4. Configurar `frontend/.env` con `API_URL=http://localhost:3000/api/v1`.
5. Instalar dependencias del frontend y arrancar con `npm start`.
6. Abrir `http://localhost:4200`.

### Pruebas y calidad

Backend:

```bash
cd backend
npm test
npm run test:e2e
npm run lint
npm run build
```

Frontend:

```bash
cd frontend
npm test
npm run build
```

Las pruebas del backend incluyen suites unitarias y E2E contra PostgreSQL real; las del frontend usan Vitest + Angular TestBed.

### Solución de problemas

- **La API no arranca:** revisa que `DATABASE_URL`, `JWT_SECRET` y las tres variables de Cloudinary estén definidas; son obligatorias para iniciar.
- **Error de CORS en el navegador:** confirma que `CORS_ORIGIN` en `backend/.env` coincide con la URL del frontend (`http://localhost:4200`).
- **El frontend no conecta con la API:** verifica `API_URL` en `frontend/.env` y vuelve a ejecutar `npm start` (o `npm run env:generate`) para regenerar el archivo de entorno.
- **No llega el correo de recuperación:** configura `RESEND_API_KEY` y `RESEND_FROM_EMAIL`.
- **La foto no se sube:** verifica las credenciales de Cloudinary y que el origen esté permitido en CORS.

### Despliegue de demo (Vercel + Render + Neon + Cloudinary)

La configuración está preparada en el repositorio:

- [`frontend/vercel.json`](frontend/vercel.json): build Angular, salida `dist/frontend/browser` y rewrites SPA.
- [`render.yaml`](render.yaml): Blueprint del backend Node.js con migraciones en el build, seed inicial y variables de entorno.
- [`frontend/scripts/generate-env.mjs`](frontend/scripts/generate-env.mjs): combina `frontend/.env` con `process.env` para que Vercel inyecte `API_URL` en el build.

Pasos resumidos:

1. Crear la base en Neon y copiar `DATABASE_URL`.
2. Configurar Cloudinary y Resend.
3. Desplegar el backend en Render con el Blueprint y completar las variables `sync: false`.
4. Desplegar el frontend en Vercel (Root Directory `frontend`) con `API_URL=https://<tu-servicio>.onrender.com/api/v1`.
5. Ajustar `CORS_ORIGIN` en Render con el dominio final de Vercel y redeploy si cambió.

Notas cross-site: con frontend y API en dominios distintos, `REFRESH_COOKIE_SAMESITE=none` es obligatorio (la cookie se marca `Secure`) y `CORS_ORIGIN` debe contener el dominio exacto de Vercel. Para más detalle del despliegue, consulta el [plan de implementación](docs/implementation-plan.md).

### Autenticación, fotos y alcance

- El access token es un JWT corto enviado como `Authorization: Bearer`; el refresh token va en cookie `HttpOnly`, `Secure` en producción, con `SameSite` configurable (`lax` por defecto) y ruta `/api/v1/auth`.
- El frontend guarda el access token en memoria y en `sessionStorage`; el refresh token no es accesible desde JavaScript.
- Las fotos se suben directamente a Cloudinary con una firma temporal emitida por el backend; el API Secret nunca sale del servidor. No hay soporte de almacenamiento local/S3.
- Las reservas quedan fuera de v1; la disponibilidad es informativa.

### Documentación

- [README del frontend](frontend/README.md): arquitectura Angular, flujos, componentes, pruebas y decisiones de UI.
- [README del backend](backend/README.md): módulos, endpoints, configuración y pruebas.
- [Plan de implementación](docs/implementation-plan.md): alcance, arquitectura, decisiones, notas históricas y pendientes.

---

## English

### Overview

- **Backend:** NestJS REST API with PostgreSQL (Prisma), JWT authentication with a refresh token in an `HttpOnly` cookie, Cloudinary-hosted photos and password recovery through Resend.
- **Frontend:** Angular application that consumes the API for the public catalog and for managing hotels, rooms, photos and reviews.
- **Demo deployment:** Angular frontend on Vercel, NestJS backend on Render, PostgreSQL on Neon and photos on Cloudinary.

### Project structure

```text
.
├── backend/     NestJS API, Prisma, migrations, seed and tests
├── frontend/    Angular application (standalone)
├── docs/        Implementation plan and requirements documents
├── render.yaml  Render deployment blueprint for the backend
└── README.md    This document
```

### Prerequisites

- **Node.js 24** and **npm** (verified with Node 24.19).
- Reachable **PostgreSQL** (Neon or a local instance).
- **Cloudinary** account: the API will not start without the Cloudinary credentials, since the photos module requires them at startup.
- **Resend** account (optional in development; required to send real password recovery codes).

### 1. Run the backend (NestJS API)

```bash
cd backend
npm install
cp .env.example .env
```

On Windows PowerShell:

```powershell
cd backend
npm install
Copy-Item .env.example .env
```

Configure `backend/.env`. Minimum variables to start:

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | PostgreSQL/Neon connection string. |
| `JWT_SECRET` | Long random secret for signing JWTs. |
| `JWT_EXPIRES_IN` | Access token lifetime (default `15m`). |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name. |
| `CLOUDINARY_API_KEY` | Cloudinary API Key. |
| `CLOUDINARY_API_SECRET` | Cloudinary API Secret. |
| `RESEND_API_KEY` | Resend API key (for password recovery). |
| `RESEND_FROM_EMAIL` | Verified sender in Resend. |
| `CORS_ORIGIN` | Allowed frontend origin (`http://localhost:4200`). |
| `PORT` | Backend port (default `3000`). |

The remaining variables (seed, image limits, cookie SameSite, observability) are documented in [`backend/.env.example`](backend/.env.example).

Apply migrations and load the demo data:

```bash
npx prisma migrate deploy
npm run db:seed
```

Start the API in development mode (auto-reload):

```bash
npm run start:dev
```

The API is available at `http://localhost:3000/api/v1`.

To build and run in local production mode:

```bash
npm run build
npm run start:prod
```

Credentials created by the seed (development only):

- `admin@nts.local` / `ChangeMe123!` (`ADMIN` role)
- `user@nts.local` / `ChangeMe123!` (`USER` role)

Change them in real environments through `SEED_ADMIN_PASSWORD` and `SEED_USER_PASSWORD`.

### 2. Run the frontend (Angular)

With the backend running, open another terminal:

```bash
cd frontend
npm install
cp .env.example .env
npm start
```

On Windows PowerShell:

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm start
```

The frontend is available at `http://localhost:4200`.

`npm start` first runs `npm run env:generate`, which creates `src/environments/environment.generated.ts` from `frontend/.env`. Relevant variables:

| Variable | Description |
| --- | --- |
| `API_URL` | API base URL (default `http://localhost:3000/api/v1`). |
| `NODE_ENV` | Build environment. |

> Only public values belong in `frontend/.env`: anything written there ends up in the bundle downloaded by the browser. Never put secrets there.

To produce a production build:

```bash
npm run build
```

The static output is generated in `frontend/dist/frontend/browser`.

### Default ports and URLs

| Service | URL |
| --- | --- |
| Backend (API) | `http://localhost:3000/api/v1` |
| Frontend (Angular) | `http://localhost:4200` |

### Recommended startup order

1. Have PostgreSQL/Neon reachable and `backend/.env` configured.
2. Install backend dependencies, apply migrations and run the seed.
3. Start the backend with `npm run start:dev`.
4. Set `frontend/.env` to `API_URL=http://localhost:3000/api/v1`.
5. Install frontend dependencies and start with `npm start`.
6. Open `http://localhost:4200`.

### Tests and quality

Backend:

```bash
cd backend
npm test
npm run test:e2e
npm run lint
npm run build
```

Frontend:

```bash
cd frontend
npm test
npm run build
```

Backend tests include unit suites and E2E suites against a real PostgreSQL database; frontend tests use Vitest + Angular TestBed.

### Troubleshooting

- **The API does not start:** check that `DATABASE_URL`, `JWT_SECRET` and the three Cloudinary variables are defined; they are required to boot.
- **CORS error in the browser:** make sure `CORS_ORIGIN` in `backend/.env` matches the frontend URL (`http://localhost:4200`).
- **The frontend cannot reach the API:** verify `API_URL` in `frontend/.env` and run `npm start` (or `npm run env:generate`) again to regenerate the environment file.
- **Password recovery email is not received:** configure `RESEND_API_KEY` and `RESEND_FROM_EMAIL`.
- **Photo upload fails:** verify the Cloudinary credentials and that the origin is allowed by CORS.

### Demo deployment (Vercel + Render + Neon + Cloudinary)

The repository already includes the configuration:

- [`frontend/vercel.json`](frontend/vercel.json): Angular build, `dist/frontend/browser` output and SPA rewrites.
- [`render.yaml`](render.yaml): Node.js backend Blueprint with migrations in the build, initial seed and environment variables.
- [`frontend/scripts/generate-env.mjs`](frontend/scripts/generate-env.mjs): merges `frontend/.env` with `process.env` so Vercel injects `API_URL` at build time.

Summary of steps:

1. Create the database on Neon and copy `DATABASE_URL`.
2. Configure Cloudinary and Resend.
3. Deploy the backend on Render with the Blueprint and fill in the `sync: false` variables.
4. Deploy the frontend on Vercel (Root Directory `frontend`) with `API_URL=https://<your-service>.onrender.com/api/v1`.
5. Set `CORS_ORIGIN` on Render to the final Vercel domain and redeploy if it changed.

Cross-site notes: with frontend and API on different domains, `REFRESH_COOKIE_SAMESITE=none` is required (the cookie is marked `Secure`) and `CORS_ORIGIN` must contain the exact Vercel domain. For full deployment details, see the [implementation plan](docs/implementation-plan.md).

### Authentication, photos and scope

- The access token is a short-lived JWT sent as `Authorization: Bearer`; the refresh token lives in an `HttpOnly`, `Secure` (in production) cookie with configurable `SameSite` (`lax` by default) and path `/api/v1/auth`.
- The frontend keeps the access token in memory and `sessionStorage`; the refresh token is not accessible from JavaScript.
- Photos are uploaded directly to Cloudinary using a temporary signature issued by the backend; the API Secret never leaves the server. There is no local/S3 storage support.
- Bookings are out of scope for v1; availability is informational only.

### Documentation

- [Frontend README](frontend/README.md): Angular architecture, flows, components, tests and UI decisions.
- [Backend README](backend/README.md): modules, endpoints, configuration and tests.
- [Implementation plan](docs/implementation-plan.md): scope, architecture, decisions, historical notes and pending work.
