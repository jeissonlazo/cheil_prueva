# Development Test -- NTS

## Arquitectura frontend, requerimientos técnicos y buenas prácticas

**Stack propuesto:** Angular + TypeScript + Spartan UI + Tailwind CSS\
**Integración:** API REST NestJS + PostgreSQL\
**Arquitectura:** frontend modular por funcionalidades (feature-based)\
**Objetivo:** construir una aplicación responsive para consultar hoteles
y permitir que administradores gestionen el catálogo.

------------------------------------------------------------------------

## 1. Objetivo y alcance

Este documento define la arquitectura del frontend para el Development
Test -- NTS. La aplicación Angular tendrá dos experiencias principales:

-   **Usuario público:** landing page, catálogo de hoteles y filtros por
    nombre y calificación.
-   **Administrador:** autenticación y panel para crear, consultar,
    editar y eliminar hoteles.

La interfaz no requiere un diseño visual avanzado, pero debe ser clara,
consistente, accesible y responsive.

El frontend consumirá la API REST de NestJS. La API será la fuente de
verdad para los datos, las validaciones y los permisos. El frontend no
debe implementar reglas de seguridad como sustituto del backend.

## 2. Tecnologías

  -----------------------------------------------------------------------
  Área                    Tecnología              Uso
  ----------------------- ----------------------- -----------------------
  Framework               Angular                 Aplicación SPA

  Lenguaje                TypeScript              Tipado y mantenibilidad

  UI                      Spartan UI              Componentes accesibles
                                                  y primitivas de
                                                  interfaz

  Estilos                 Tailwind CSS            Layout, spacing,
                                                  responsive y utilidades

  Convención CSS          BEM                     Clases propias para
                                                  estilos específicos de
                                                  componentes

  Routing                 Angular Router          Navegación y lazy
                                                  loading

  HTTP                    Angular HttpClient      Consumo de la API

  Formularios             Reactive Forms          Formularios y
                                                  validaciones

  Estado                  Signals / RxJS          Estado local y flujos
                                                  asíncronos

  Testing                 Angular testing tools / Pruebas de componentes
                          Jest o runner           y servicios
                          compatible              

  Calidad                 ESLint + Prettier       Análisis estático y
                                                  formato
  -----------------------------------------------------------------------

### 2.1 Spartan UI

Se utilizará **Spartan UI** como librería de componentes:

-   Documentación: https://spartan.ng/components/accordion
-   Preferir componentes de Spartan para patrones de interfaz
    disponibles, como acordeones, diálogos, menús, formularios y otros
    elementos interactivos.
-   Mantener una apariencia coherente reutilizando componentes y
    patrones compartidos.
-   Consultar la documentación de cada componente antes de
    implementarlo, especialmente sus requisitos de instalación,
    directivas, accesibilidad y estilos.
-   No crear wrappers propios para todos los componentes por defecto.
    Crear componentes de abstracción únicamente cuando aporten una API
    de uso más simple o una regla visual compartida.
-   Verificar la compatibilidad de las versiones de Angular, Spartan UI
    y Tailwind CSS al instalar dependencias. Fijar versiones compatibles
    en el lockfile.

Spartan UI ofrece componentes y primitivas que se integran con el
ecosistema Angular y Tailwind. La implementación exacta de cada
componente debe seguir la documentación vigente del sitio oficial. No
asumir nombres de imports, selectores o comandos de instalación sin
verificarlos en la versión instalada.

### 2.2 Estrategia de estilos: Tailwind CSS + BEM

Se utilizará Tailwind CSS para estilos de composición y utilidades, y
BEM para clases CSS propias de componentes.

**Tailwind CSS se utilizará para:** - Layout con flexbox y grid. -
Espaciado, alineación y tamaños. - Breakpoints responsive. - Tipografía
y colores utilitarios. - Estados visuales sencillos.

**BEM se utilizará para:** - Estilos propios de un componente que no se
expresen cómodamente con utilidades. - Variantes y estados visuales
específicos. - Estructuras CSS que deban mantenerse legibles y
encapsuladas.

Convención BEM:

``` text
.block {}
.block__element {}
.block--modifier {}
.block__element--modifier {}
```

Ejemplo para una tarjeta de hotel:

``` html
<article class="hotel-card">
  <img class="hotel-card__image" src="..." alt="..." />
  <div class="hotel-card__content">
    <h2 class="hotel-card__title">Hotel Example</h2>
    <p class="hotel-card__rating">4.5 / 5</p>
  </div>
  <div class="hotel-card__actions">
    ...
  </div>
</article>
```

``` scss
.hotel-card {
  display: flex;
  flex-direction: column;

  &__image {
    width: 100%;
    aspect-ratio: 16 / 9;
    object-fit: cover;
  }

  &__content {
    padding: 1rem;
  }

  &__title {
    font-weight: 600;
  }

  &--featured {
    /* Variante visual específica */
  }
}
```

Reglas: 1. No crear clases genéricas como `.title`, `.container` o
`.button` para estilos globales que puedan colisionar. 2. No mezclar
nombres BEM con nombres de clases de otros componentes. 3. Evitar
selectores profundos que dependan de la estructura interna de Spartan
UI. 4. No sobrescribir estilos internos de Spartan UI salvo que la
documentación ofrezca un mecanismo de personalización soportado. 5.
Evitar duplicar con CSS una utilidad que Tailwind ya resuelve
claramente. 6. Mantener los estilos específicos junto al componente
cuando la configuración de Angular lo permita.

## 3. Arquitectura general del frontend

Se recomienda una arquitectura **feature-based**. Cada funcionalidad
mantiene sus páginas, componentes, modelos y servicios específicos. Las
capacidades compartidas se ubican en `shared`, mientras que los
servicios transversales y la configuración se ubican en `core`.

``` text
┌────────────────────────────────────────────┐
│              Angular Application           │
│                                            │
│  Public Feature          Admin Feature     │
│  ├── Landing             ├── Dashboard      │
│  ├── Hotel Catalog       ├── Hotel List     │
│  └── Hotel Detail        └── Hotel Form     │
│                                            │
│  Core                  Shared              │
│  ├── Auth               ├── UI components   │
│  ├── HTTP               ├── Pipes           │
│  ├── Guards             ├── Directives      │
│  └── Config             └── Models          │
└──────────────────────┬─────────────────────┘
                       │ HttpClient
                       ▼
              ┌──────────────────┐
              │ NestJS REST API  │
              └──────────────────┘
```

### 3.1 Responsabilidades

  -----------------------------------------------------------------------
  Área                                Responsabilidad
  ----------------------------------- -----------------------------------
  Pages                               Componer la pantalla y coordinar
                                      componentes

  Components                          Presentar información y gestionar
                                      interacciones locales

  Services                            Encapsular llamadas HTTP y lógica
                                      de aplicación reutilizable

  Models                              Definir interfaces y tipos de datos

  Guards                              Controlar navegación según sesión y
                                      rol

  Interceptors                        Adjuntar credenciales y gestionar
                                      errores HTTP transversales

  Shared                              Componentes y utilidades
                                      reutilizables sin dependencia de
                                      una feature concreta

  Core                                Servicios singleton, configuración
                                      y capacidades transversales
  -----------------------------------------------------------------------

Las páginas no deben contener llamadas HTTP directas ni concentrar toda
la lógica de negocio. Los componentes visuales reutilizables deben
recibir datos mediante inputs y emitir eventos mediante outputs cuando
corresponda.

## 4. Estructura de carpetas

Estructura sugerida para una aplicación Angular moderna:

``` text
frontend/
├── public/
│   └── assets/
│       ├── images/
│       └── icons/
├── src/
│   ├── app/
│   │   ├── core/
│   │   │   ├── auth/
│   │   │   │   ├── auth.service.ts
│   │   │   │   └── auth.models.ts
│   │   │   ├── guards/
│   │   │   │   └── admin.guard.ts
│   │   │   ├── interceptors/
│   │   │   │   └── auth.interceptor.ts
│   │   │   └── services/
│   │   │       └── notification.service.ts
│   │   ├── shared/
│   │   │   ├── components/
│   │   │   │   ├── page-header/
│   │   │   │   ├── loading-state/
│   │   │   │   ├── empty-state/
│   │   │   │   └── confirm-dialog/
│   │   │   ├── models/
│   │   │   │   ├── api-response.model.ts
│   │   │   │   └── pagination.model.ts
│   │   │   └── utils/
│   │   ├── features/
│   │   │   ├── public/
│   │   │   │   ├── pages/
│   │   │   │   │   ├── landing-page/
│   │   │   │   │   └── hotel-detail-page/
│   │   │   │   ├── components/
│   │   │   │   │   ├── hotel-card/
│   │   │   │   │   └── hotel-filters/
│   │   │   │   └── services/
│   │   │   │       └── public-hotels.service.ts
│   │   │   ├── admin/
│   │   │   │   ├── pages/
│   │   │   │   │   ├── admin-dashboard/
│   │   │   │   │   └── hotel-management/
│   │   │   │   ├── components/
│   │   │   │   │   └── hotel-form/
│   │   │   │   └── services/
│   │   │   │       └── admin-hotels.service.ts
│   │   │   └── auth/
│   │   │       └── pages/
│   │   │           └── login-page/
│   │   ├── app.config.ts
│   │   ├── app.routes.ts
│   │   └── app.component.ts
│   ├── environments/
│   │   ├── environment.ts
│   │   └── environment.production.ts
│   ├── styles.scss
│   └── index.html
├── .editorconfig
├── .gitignore
├── angular.json
├── package.json
└── README.md
```

La estructura puede ajustarse a la versión de Angular y a la
configuración standalone del proyecto. Se recomienda usar componentes
standalone y lazy loading cuando la versión del framework lo permita.

## 5. Navegación y perfiles de usuario

### 5.1 Rutas propuestas

  Ruta                       Perfil    Pantalla
  -------------------------- --------- -------------------------------------
  `/`                        Público   Landing y catálogo
  `/hotels/:id`              Público   Detalle del hotel, si se implementa
  `/login`                   Público   Inicio de sesión
  `/admin`                   ADMIN     Dashboard
  `/admin/hotels`            ADMIN     Administración de hoteles
  `/admin/hotels/new`        ADMIN     Crear hotel
  `/admin/hotels/:id/edit`   ADMIN     Editar hotel

Las rutas administrativas deben estar protegidas con un guard. Después
de iniciar sesión, el usuario debe ser redirigido al panel
administrativo.

### 5.2 Guards y autorización

-   `AdminGuard`: comprueba que exista una sesión válida y que el
    usuario tenga el rol `ADMIN`.
-   Si no existe sesión, redirigir a `/login`.
-   Si existe sesión, pero el rol no es válido, redirigir a una pantalla
    pública o de acceso denegado.
-   El backend debe validar el token y el rol en cada operación
    protegida.

Un guard de Angular no es una barrera de seguridad real: cualquier
usuario puede modificar el código ejecutado en el navegador. La
autorización definitiva pertenece a NestJS.

## 6. Integración con la API

### 6.1 Configuración

La URL base de la API debe centralizarse en la configuración del
entorno:

``` typescript
export const environment = {
  production: false,
  apiUrl: 'http://localhost:3000/api/v1'
};
```

En producción se debe utilizar la URL correspondiente al despliegue. No
duplicar URLs en servicios o componentes.

### 6.2 Servicios

Separar la integración pública y administrativa por responsabilidad.
Ambos pueden reutilizar un servicio de hoteles común si no se duplican
reglas ni contratos.

Ejemplo conceptual:

``` typescript
@Injectable({ providedIn: 'root' })
export class HotelsService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/hotels`;

  getHotels(params: HotelQueryParams) {
    return this.http.get<PaginatedResponse<Hotel>>(
      this.apiUrl,
      { params: toHttpParams(params) }
    );
  }

  getHotelById(id: string) {
    return this.http.get<Hotel>(`${this.apiUrl}/${id}`);
  }

  createHotel(payload: CreateHotelDto) {
    return this.http.post<Hotel>(this.apiUrl, payload);
  }

  updateHotel(id: string, payload: UpdateHotelDto) {
    return this.http.patch<Hotel>(`${this.apiUrl}/${id}`, payload);
  }

  deleteHotel(id: string) {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
```

Este ejemplo es orientativo. La implementación final debe alinearse con
los DTOs y el formato real de respuesta del backend.

### 6.3 Contratos TypeScript

``` typescript
export interface Hotel {
  id: string;
  name: string;
  description?: string;
  address?: string;
  city?: string;
  country?: string;
  rating: number;
  imageUrl?: string;
  isActive: boolean;
}

export interface HotelQueryParams {
  name?: string;
  rating?: number;
  minRating?: number;
  maxRating?: number;
  page?: number;
  limit?: number;
  sortBy?: 'name' | 'rating' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    page: number;
    limit: number;
    totalItems: number;
    totalPages: number;
  };
}
```

Los tipos deben coincidir con el contrato del backend. Si el backend
utiliza nombres distintos, se debe acordar una convención y mantenerla
consistente; no corregir discrepancias silenciosamente en múltiples
componentes.

## 7. Gestión de formularios

Los formularios deben implementarse con **Reactive Forms**.

### 7.1 Formulario de hotel

Campos propuestos:

  Campo         Validación
  ------------- ------------------------------------
  name          Obligatorio, máximo 150 caracteres
  description   Opcional
  address       Opcional, máximo 250 caracteres
  city          Opcional
  country       Opcional
  rating        Obligatorio, entre 0 y 5
  imageUrl      Opcional, URL válida
  isActive      Booleano

Validaciones: - Mostrar mensajes claros junto al campo. - No mostrar
errores antes de que el usuario interactúe o intente enviar el
formulario. - Deshabilitar el envío mientras la petición está en
curso. - Mantener los datos ingresados cuando ocurra un error
recuperable. - La validación del frontend mejora la experiencia, pero el
backend debe repetir todas las validaciones relevantes.

## 8. Diseño de pantallas

### 8.1 Landing y catálogo público

Elementos recomendados:

1.  Header con identidad de la cadena hotelera y navegación.
2.  Sección principal con título, descripción y llamada a la acción.
3.  Sección de búsqueda con filtro por nombre y calificación.
4.  Grid responsive de tarjetas de hoteles.
5.  Paginación.
6.  Footer con información general.

La tarjeta de hotel debe mostrar, como mínimo: - Imagen o placeholder. -
Nombre. - Calificación. - Descripción breve, si existe. - Ubicación, si
existe.

### 8.2 Panel administrativo

Elementos recomendados:

1.  Header o sidebar de navegación.
2.  Título y descripción de la sección.
3.  Acción principal para crear un hotel.
4.  Tabla o listado responsive.
5.  Acciones para editar y eliminar.
6.  Formulario de creación y edición.
7.  Confirmación antes de eliminar.
8.  Indicadores de carga, error y operación exitosa.

En pantallas pequeñas, las tablas anchas deben transformarse en tarjetas
o permitir una visualización horizontal controlada sin romper el layout.

## 9. Componentes reutilizables y Spartan UI

Crear componentes compartidos para patrones que se repitan en varias
features, por ejemplo:

  Componente                 Responsabilidad
  -------------------------- -----------------------------------
  `HotelCardComponent`       Presentar información de un hotel
  `HotelFiltersComponent`    Capturar filtros de búsqueda
  `PageHeaderComponent`      Título y acciones de una página
  `LoadingStateComponent`    Estado de carga
  `EmptyStateComponent`      Estado sin resultados
  `ConfirmDialogComponent`   Confirmar acciones destructivas
  `RatingComponent`          Presentar una calificación

Spartan UI debe utilizarse cuando exista un componente adecuado para la
interacción. Por ejemplo, un accordion puede servir para agrupar filtros
avanzados o preguntas frecuentes, pero no debe utilizarse únicamente por
estar disponible si un formulario simple es más claro.

Criterios de uso: - Priorizar accesibilidad y comportamiento por
teclado. - Utilizar los patrones de composición documentados por
Spartan. - Evitar modificar directamente el DOM para controlar
componentes. - Mantener las variantes visuales consistentes. -
Encapsular patrones repetidos solo cuando exista una necesidad real.

## 10. Estado y comportamiento asíncrono

Para el alcance del proyecto no es necesario incorporar una librería
global de estado como NgRx.

Recomendación: - Usar **Signals** para estado local y derivado de
componentes cuando resulte apropiado. - Usar **RxJS** para peticiones
HTTP, cancelación, composición de streams y operaciones asíncronas. -
Mantener el estado del catálogo cerca de la feature pública. - Mantener
el estado de administración dentro de la feature admin. - Evitar
duplicar el mismo dato en múltiples stores o servicios.

Estados mínimos que debe manejar cada pantalla: - `loading` -
`success` - `empty` - `error`

Para filtros reactivos, utilizar debounce en el campo de nombre para
evitar una petición por cada pulsación. Cancelar o descartar solicitudes
anteriores cuando el usuario siga escribiendo, de manera que una
respuesta antigua no reemplace resultados más recientes.

## 11. Autenticación en frontend

-   Implementar una pantalla de login para administradores.
-   Centralizar el estado de autenticación en `AuthService`.
-   Utilizar un interceptor para adjuntar credenciales de acuerdo con el
    mecanismo acordado con el backend.
-   Manejar respuestas `401` y `403` de forma consistente.
-   Cerrar la sesión cuando corresponda y limpiar el estado sensible en
    memoria.

**Almacenamiento de credenciales:** evaluar el uso de cookies
`HttpOnly`, `Secure` y `SameSite` frente a tokens accesibles desde
JavaScript. Si se utilizan cookies, definir la protección CSRF. Si se
utiliza JWT en el navegador, considerar el riesgo de XSS y evitar
almacenar tokens de larga duración en `localStorage` cuando exista una
alternativa más segura.

No incluir secretos de backend en el bundle de Angular. Las variables de
entorno del frontend son visibles para el usuario final.

## 12. Responsive design y accesibilidad

### 12.1 Breakpoints

Utilizar breakpoints consistentes con Tailwind CSS:

  Dispositivo   Consideración
  ------------- -------------------------------------------------------
  Mobile        Una columna, navegación compacta, acciones accesibles
  Tablet        Dos columnas cuando el espacio lo permita
  Desktop       Grid de varias columnas y panel administrativo amplio

No diseñar únicamente para un ancho específico. Verificar como mínimo: -
360 px de ancho. - 768 px de ancho. - 1024 px de ancho. - 1440 px de
ancho.

### 12.2 Accesibilidad

-   Utilizar HTML semántico.
-   Asociar cada input con su label.
-   No depender únicamente del color para comunicar estados.
-   Garantizar contraste suficiente.
-   Asegurar navegación por teclado.
-   Mantener foco visible.
-   Utilizar textos alternativos descriptivos en imágenes relevantes.
-   Proporcionar mensajes de error comprensibles.
-   Respetar las convenciones de accesibilidad de los componentes
    Spartan utilizados.

## 13. Manejo de errores y notificaciones

Centralizar el manejo de errores HTTP transversales mediante
interceptores o servicios compartidos, sin ocultar errores que cada
pantalla necesite tratar específicamente.

Comportamiento esperado: - `400`: mostrar errores de validación
asociados al formulario o filtros. - `401`: gestionar sesión no válida o
expirada. - `403`: informar que el usuario no tiene permisos. - `404`:
mostrar que el recurso no existe. - `500`: mostrar un mensaje genérico y
permitir reintentar cuando sea razonable.

No mostrar mensajes técnicos internos, stack traces ni detalles de
infraestructura.

## 14. Buenas prácticas del proyecto

### 14.1 Arquitectura y organización

1.  Organizar el código por funcionalidades, no únicamente por tipo de
    archivo.
2.  Mantener componentes pequeños y enfocados en una sola
    responsabilidad.
3.  Separar páginas, componentes visuales, servicios y modelos.
4.  Usar lazy loading para funcionalidades que no sean necesarias al
    iniciar.
5.  Mantener `core` para capacidades transversales y `shared` para
    elementos reutilizables.
6.  Evitar dependencias circulares entre features.
7.  No crear abstracciones genéricas hasta que exista una necesidad
    demostrable.
8.  Mantener los contratos del frontend sincronizados con los DTOs del
    backend.

### 14.2 Angular y TypeScript

1.  Preferir componentes standalone en versiones modernas de Angular.
2.  Utilizar `inject()` o inyección por constructor de manera
    consistente.
3.  Usar tipos explícitos en modelos, parámetros y respuestas HTTP.
4.  Evitar `any`; preferir `unknown` cuando el tipo no esté definido.
5.  Activar y respetar las opciones estrictas de TypeScript.
6.  Usar Reactive Forms para formularios con validaciones.
7.  Evitar lógica compleja en templates.
8.  No utilizar `subscribe()` anidados; preferir operadores RxJS o
    `async` pipe.
9.  Limpiar suscripciones cuando el ciclo de vida del componente lo
    requiera; utilizar mecanismos como `takeUntilDestroyed` cuando estén
    disponibles.
10. Evitar manipular el DOM directamente; preferir bindings y APIs de
    Angular.
11. No utilizar servicios singleton como almacenes globales de cualquier
    tipo de dato sin una razón clara.
12. Mantener nombres consistentes para componentes, servicios,
    interfaces y archivos.

### 14.3 UI y estilos

1.  Utilizar Spartan UI para patrones de interacción disponibles y
    documentados.
2.  Utilizar Tailwind para composición y utilidades.
3.  Utilizar BEM para clases CSS propias y específicas de componentes.
4.  No mezclar múltiples estrategias para resolver el mismo estilo.
5.  Evitar `!important` salvo una excepción justificada.
6.  No sobrescribir selectores internos de la librería de UI de forma
    frágil.
7.  Mantener consistencia en spacing, tipografía, colores y estados.
8.  Diseñar mobile-first y probar los breakpoints.
9.  Incluir estados de carga, vacío, error y éxito.
10. Reutilizar componentes cuando exista repetición real, no por
    anticipación.

### 14.4 Rendimiento

1.  Evitar peticiones HTTP redundantes.
2.  Aplicar debounce a búsquedas de texto.
3.  Cancelar peticiones obsoletas cuando cambien los filtros.
4.  Usar paginación en el catálogo; no cargar todos los hoteles sin
    límite.
5.  Optimizar imágenes y definir dimensiones o aspect ratio para evitar
    saltos de layout.
6.  Utilizar lazy loading de rutas y recursos cuando aporte valor.
7.  Evitar cálculos costosos en templates.
8.  Utilizar `track` en bloques `@for` para identificar elementos de
    forma estable.
9.  Revisar el tamaño del bundle antes de añadir dependencias.

### 14.5 Seguridad

1.  No considerar los guards como mecanismo de autorización definitivo.
2.  No incluir secretos ni credenciales en el código del frontend.
3.  No renderizar HTML no confiable mediante mecanismos que omitan la
    sanitización de Angular.
4.  Validar y normalizar datos antes de enviarlos, sin confiar en ello
    como sustituto del backend.
5.  Evitar registrar tokens o información sensible en consola.
6.  Definir correctamente CORS y autenticación en coordinación con el
    backend.
7.  Evitar dependencias innecesarias y mantenerlas actualizadas.

### 14.6 Calidad y colaboración

1.  Configurar ESLint y Prettier.
2.  Ejecutar lint y pruebas antes de crear un pull request.
3.  Escribir pruebas para servicios, guards, formularios y componentes
    con lógica relevante.
4.  Utilizar nombres descriptivos y evitar abreviaturas ambiguas.
5.  Mantener commits pequeños y con mensajes claros.
6.  No subir `node_modules`, archivos de entorno reales ni artefactos de
    build.
7.  Documentar decisiones técnicas no evidentes.
8.  Revisar accesibilidad y responsive antes de considerar terminada una
    pantalla.

## 15. Estrategia de pruebas

  -----------------------------------------------------------------------
  Tipo                                Alcance
  ----------------------------------- -----------------------------------
  Unitarias                           Servicios, validadores, utilidades
                                      y lógica de componentes

  Componentes                         Renderizado, inputs, outputs y
                                      estados

  Guards                              Acceso permitido y denegado según
                                      sesión y rol

  Interceptors                        Adjuntar credenciales y manejar
                                      errores

  Integración                         Consumo de API con respuestas
                                      simuladas o entorno de prueba

  E2E                                 Flujos públicos y administrativos
                                      completos
  -----------------------------------------------------------------------

Casos mínimos:

1.  La landing muestra el catálogo recibido desde la API.
2.  La búsqueda por nombre actualiza los resultados.
3.  El filtro por calificación funciona correctamente.
4.  La paginación conserva los filtros activos.
5.  Los estados de carga, vacío y error se muestran correctamente.
6.  Un usuario no autenticado no puede navegar a rutas administrativas.
7.  Un administrador puede crear un hotel.
8.  Un administrador puede editar un hotel.
9.  Un administrador puede eliminar un hotel previa confirmación.
10. Los errores de validación del backend se muestran de manera
    comprensible.
11. La interfaz funciona en móvil, tablet y escritorio.

## 16. Configuración y ejecución

### 16.1 Requisitos previos

-   Node.js en una versión LTS compatible con la versión de Angular
    seleccionada.
-   npm.
-   Angular CLI compatible con el proyecto.
-   Backend NestJS disponible.
-   PostgreSQL disponible a través del backend.
-   Docker, opcional para ejecutar el entorno completo.

Consultar las matrices oficiales de compatibilidad de Angular y Spartan
UI antes de fijar versiones.

### 16.2 Comandos habituales

Los comandos exactos dependen de la versión y del package manager
configurado:

``` bash
# Instalar dependencias
npm install

# Ejecutar en desarrollo
npm start

# Ejecutar pruebas
npm test

# Ejecutar lint
npm run lint

# Generar build de producción
npm run build
```

La configuración de Spartan UI y Tailwind debe realizarse siguiendo las
instrucciones oficiales correspondientes a las versiones instaladas.

## 17. Criterios de aceptación del frontend

-   [ ] El proyecto Angular inicia correctamente.
-   [ ] Spartan UI está instalado y configurado siguiendo su
    documentación.
-   [ ] Tailwind CSS está configurado y funciona con los componentes.
-   [ ] Los estilos propios siguen BEM.
-   [ ] La landing presenta la cadena hotelera.
-   [ ] El catálogo obtiene los hoteles desde la API.
-   [ ] Los filtros por nombre y calificación funcionan.
-   [ ] La paginación funciona y conserva los filtros.
-   [ ] Existe una pantalla de login para administradores.
-   [ ] El administrador puede crear, editar y eliminar hoteles.
-   [ ] Las rutas administrativas tienen guards.
-   [ ] La API sigue siendo responsable de autorizar las operaciones.
-   [ ] Los estados de carga, vacío, error y éxito están implementados.
-   [ ] Los formularios cuentan con validaciones.
-   [ ] La aplicación es responsive.
-   [ ] Se cubren los flujos principales mediante pruebas.
-   [ ] El README documenta instalación y ejecución.

## 18. Plan de implementación

  -----------------------------------------------------------------------
  Fase                    Actividades             Resultado
  ----------------------- ----------------------- -----------------------
  1\. Inicialización      Crear Angular,          Proyecto base
                          configurar TypeScript,  
                          lint y estructura       

  2\. UI                  Instalar Spartan UI y   Sistema visual base
                          configurar Tailwind     

  3\. Core                Configurar rutas,       Infraestructura
                          servicios HTTP, modelos frontend
                          e interceptor           

  4\. Catálogo            Landing, tarjetas,      Experiencia pública
                          filtros y paginación    

  5\. Autenticación       Login, AuthService,     Acceso administrativo
                          interceptor y guards    

  6\. Administración      Listado y formularios   Gestión de hoteles
                          CRUD                    

  7\. Calidad             Pruebas, accesibilidad  Aplicación validada
                          y responsive            

  8\. Entrega             README, build y         Frontend listo para
                          revisión final          evaluación
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 19. Decisiones finales

-   **Angular:** framework principal para construir una SPA modular.
-   **Spartan UI:** librería de componentes para acelerar la
    construcción de interfaces accesibles y consistentes.
-   **Tailwind CSS:** herramienta principal para layout, responsive y
    utilidades.
-   **BEM:** convención obligatoria para las clases CSS propias de los
    componentes cuando se requieran estilos personalizados.
-   **Feature-based architecture:** organización por funcionalidades
    públicas, administrativas y autenticación.
-   **Signals + RxJS:** gestión de estado local y operaciones asíncronas
    sin incorporar una solución global innecesaria.
-   **Reactive Forms:** formularios tipados y validados.
-   **NestJS como autoridad:** autenticación y autorización definitivas
    en el backend.

Esta arquitectura mantiene el frontend sencillo para el alcance de la
prueba, pero organizado para incorporar nuevas funcionalidades sin
acoplar la interfaz a detalles internos de la API.
