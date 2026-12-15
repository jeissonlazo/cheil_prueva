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
  - `POST /api/v1/auth/login` → `{ accessToken, tokenType: "Bearer", expiresIn: "15m", user }`.
  - `POST /api/v1/auth/register` → crea un usuario `USER` (el `role` no se acepta) y devuelve la misma sesión que el login.
  - `GET /api/v1/auth/me` → objeto `user` (`id`, `email`, `firstName`, `lastName`, `role`, `isActive`, `createdAt`, `updatedAt`).
- Pantallas: `/login` y `/register` (sign up con auto-login), enlazadas entre sí y desde la landing.
- `AuthService`: login, `getCurrentUser`, `restoreSession` y logout.
- `AuthStore`: estado con signals (`user`, `accessToken`, `isAuthenticated`, `isAdmin`) y persistencia.
- `authInterceptor`: añade `Authorization: Bearer` a las peticiones a la API y ante `401` limpia la sesión y redirige a `/login`.
- `authGuard` y `roleGuard`: protegen rutas; `/admin` requiere `ADMIN` (`data.roles`).
- `provideAppInitializer` ejecuta `restoreSession()` antes de mostrar rutas, por lo que no se renderiza contenido protegido antes de validar la sesión con `/auth/me`.

### Persistencia de sesión (estrategia temporal)

Se usa `sessionStorage` (clave `nts.auth.session`) para que la sesión sobreviva a la recarga de la pestaña.

**Riesgo:** `sessionStorage` es accesible desde JavaScript, así que un XSS podría robar el token. Para producción se recomienda que el backend entregue el token en una cookie `HttpOnly`, `Secure` y `SameSite` (con protección CSRF), o usar tokens de vida corta con refresh token rotado.

### Probar el flujo

1. Backend: `cd backend && npm run start:dev` (usa Neon).
2. Frontend: `cd frontend && npm start` → `http://localhost:4200`.
3. Abrir `http://localhost:4200/login` y entrar con los usuarios del seed (`SEED_ADMIN_*` / `SEED_USER_*` de `backend/.env`).
4. Pruebas: `npm test`.
