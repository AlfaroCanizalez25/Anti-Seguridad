# Playbook Técnico y de Seguridad — VegapunkSystems (Anti-Seguridad)

Este documento describe los requerimientos, la infraestructura de despliegue y el análisis técnico-defensivo de las debilidades presentes en el proyecto **VegapunkSystems** (`Anti-Seguridad`).

> **Alcance del documento:** Incluye inventario técnico, arquitectura y análisis de vulnerabilidades con sus medidas de remediación. No incluye pasos operativos de explotación ni payloads ofensivos.

---

## 1. Requerimientos del Proyecto

### Software e Infraestructura Base
- **Sistema Operativo del Servidor:** Ubuntu Server (máquina virtual `Vegapunk-UbuntuServer` en VirtualBox, adaptador en modo puente).
- **Contenerización y Orquestación:**
  - Docker (`29.1.3`) y Docker Compose (`2.40.3`)
  - Imágenes base: `mysql:8.0`, `node:22-alpine`, `nginx:alpine`
- **Entorno de Ejecución (API):** Node.js v22 (ES Modules, `"type": "module"`)
- **Gestor de Paquetes:** `pnpm@12.21.0`

### Dependencias de la Aplicación (`package.json`)
- `express` (`^5.3.0`): Framework HTTP y API REST.
- `mysql2` (`^3.24.6`): Driver nativo de MySQL (sin ORM).
- `multer` (`^2.5.0`): Middleware para carga de archivos (`multipart/form-data`) en `public/uploads/`.
- `nodemailer` (`^10.6.0`): Envío de códigos de verificación vía SMTP (Gmail).

### Frontend
- HTML5 (`public/index.html`, `public/login.html`, `public/register.html`)
- CSS3 responsivo (`public/css/style.css`)
- JavaScript Vanilla (`public/js/app.js`) con `Fetch API` y `localStorage`

---

## 2. Infraestructura y Arquitectura

La aplicación se ejecuta mediante **Docker Compose** (`docker-compose.yml`) con tres servicios conectados en la red interna `anti-seguridad_default`:

| Servicio | Contenedor | Imagen / Build | Puerto expuesto | Función |
| :--- | :--- | :--- | :--- | :--- |
| `front` | `vegapunk_front` | `Dockerfile.front` (`nginx:alpine`) | `80:80` | Sirve los archivos estáticos de `public/` y actúa como proxy inverso para `/api/` y `/uploads/` hacia `api:3000`. |
| `api` | `vegapunk_api` | `Dockerfile.api` (`node:22-alpine`) | `3000:3000` | Servidor Express (`server.js`), endpoints REST, subida de imágenes (`./public/uploads:/app/public/uploads`) y conexión a MySQL (`DB_HOST=db`). |
| `db` | `vegapunk_db` | `mysql:8.0` | `3306:3306` | Base de datos `hardware_store` inicializada con `init.sql` y persistencia en el volumen nombrado `mysql_data`. |

### Flujo de Tráfico
1. El cliente accede por HTTP al puerto `80` (`vegapunk_front` / Nginx).
2. Las rutas estáticas (`/`, `/login.html`, `/register.html`, `/css/*`, `/js/*`) se sirven directamente desde `/usr/share/nginx/html`.
3. Las peticiones a `/api/*` y `/uploads/*` se redirigen internamente por la red Docker hacia `http://api:3000` (`client_max_body_size 20M`).
4. `vegapunk_api` consulta a `vegapunk_db` (`db:3306`) mediante `mysql.createPool` con `charset: 'utf8mb4'` y `multipleStatements: true`.

---

## 3. Análisis Técnico de Vulnerabilidades y Remediación

A continuación se detallan las debilidades presentes en el código actual del servidor y del frontend, su ubicación, su impacto teórico y cómo corregirlas.

### 3.1. Inyección SQL (SQLi)
- **Ubicación:** `server.js` en las rutas:
  - `GET /api/productos` (interpolación de `req.query.buscar` en `LIKE`)
  - `POST /api/productos`, `PUT /api/productos/:id`, `PUT /api/productos/:id/stock`, `DELETE /api/productos/:id`
  - `POST /api/facturar` (interpolación de `item.cantidad` e `item.id`)
  - `POST /api/register`, `POST /api/verify`, `POST /api/login`
  - `POST /api/usuarios`, `PUT /api/usuarios/:id`, `DELETE /api/usuarios/:id`
- **Causa técnica:** Las consultas SQL se construyen concatenando directamente variables de entrada del usuario dentro de template strings. Además, el pool de MySQL tiene habilitado `multipleStatements: true` y la consulta de `/api/login` combina `OR` y `AND` sin paréntesis alrededor de las condiciones de identidad.
- **Impacto teórico:** Un atacante podría alterar la lógica de las consultas, eludir la autenticación, leer información de otras tablas o modificar/eliminar registros en `hardware_store`.
- **Remediación:**
  - Usar consultas parametrizadas (`db.query('SELECT ... WHERE id = ?', [id])`) en todos los endpoints.
  - Desactivar `multipleStatements: true` y usar transacciones explícitas para operaciones múltiples como `/api/facturar`.

### 3.2. Cross-Site Scripting (XSS Almacenado y Reflejado)
- **Ubicación:** `public/js/app.js`:
  - **Almacenado:** `renderProducts()` (inserta `prod.nombre`, `prod.categoria`, `prod.descripcion`, `prod.imagen` con `innerHTML`) y `renderAdminTables()` (inserta `p.*` y `u.*` con `innerHTML`).
  - **Reflejado / DOM:** Manejador del formulario `#searchForm` (inserta el término de búsqueda `query` en `banner.innerHTML`).
- **Causa técnica:** Se renderizan datos controlados por el usuario directamente en el DOM usando `innerHTML` sin sanitización ni escape de entidades HTML.
- **Impacto teórico:** Ejecución de JavaScript arbitrario en el navegador de otros usuarios o administradores que visualicen el catálogo, las tablas de administración o resultados de búsqueda, permitiendo robo de datos en `localStorage` o acciones no autorizadas.
- **Remediación:**
  - Reemplazar `innerHTML` por `textContent` / `createElement` para datos dinámicos.
  - Validar y sanitizar entradas tanto en el servidor como en el cliente antes de renderizarlas.

### 3.3. Control de Acceso Roto (Broken Access Control)
- **Ubicación:** `public/js/app.js` (`enforceRoleAccess()`) y todos los endpoints administrativos/de vendedor en `server.js`.
- **Causa técnica:** La verificación de sesión y rol (`comprador`, `vendedor`, `administrador`) ocurre únicamente en el navegador leyendo `localStorage.getItem("hw_active_user")`. El backend en `server.js` no valida tokens, cookies de sesión ni permisos en rutas sensibles como `GET/POST/PUT/DELETE /api/usuarios` o `POST/PUT/DELETE /api/productos`.
- **Impacto teórico:** Cualquier usuario sin autenticación o con un rol inferior puede enviar peticiones directas a la API para crear, modificar o eliminar productos y usuarios, o manipular la sesión en `localStorage` desde el navegador.
- **Remediación:**
  - Implementar autenticación basada en sesiones firmadas o JWT en el servidor.
  - Agregar middlewares de autorización en Express que verifiquen identidad y rol en cada endpoint protegido.

### 3.4. Almacenamiento de Contraseñas en Texto Plano
- **Ubicación:** `init.sql` y `server.js` (`/api/register`, `/api/login`, `/api/usuarios`).
- **Causa técnica:** Las contraseñas se almacenan y comparan directamente en texto claro en la columna `usuarios.password`.
- **Impacto teórico:** Cualquier acceso no autorizado a la base de datos (por SQLi, backups o exposición del puerto `3306`) expone las credenciales de todos los usuarios.
- **Remediación:** Hashear las contraseñas con `bcrypt` o `argon2` antes de guardarlas y verificar con `bcrypt.compare` en `/api/login`.

### 3.5. Subida de Archivos Sin Validación en Servidor
- **Ubicación:** `server.js` (configuración de `multer` y `POST /api/productos`).
- **Causa técnica:** El atributo `accept="image/*"` solo existe en el HTML (`public/index.html`). En el backend, `multer` no define `fileFilter` (tipos MIME / firmas mágicas permitidas) ni `limits.fileSize`.
- **Impacto teórico:** Posibilidad de subir archivos distintos a imágenes, archivos de tamaño excesivo (consumo de disco) o contenido malicioso servido desde `/uploads/`.
- **Remediación:** Configurar `fileFilter` estricto por MIME y extensión permitida (`.jpg`, `.png`, `.webp`), validar el contenido real del archivo y establecer límites de tamaño (`limits: { fileSize: ... }`).

### 3.6. Ausencia de Cabeceras de Seguridad, Rate Limiting y Secretos Hardcodeados
- **Ubicación:** `server.js`, `nginx/default.conf`, `docker-compose.yml`.
- **Causa técnica:**
  - Express mantiene activa la cabecera `X-Powered-By` y no configura cabeceras como `X-Content-Type-Options`, `X-Frame-Options` o `Content-Security-Policy`.
  - No existe limitación de intentos (`rate limiting`) en `/api/login` ni `/api/verify`, facilitando ataques de fuerza bruta.
  - Las credenciales de MySQL (`root` / `rootpassword`) están hardcodeadas en `docker-compose.yml` y como respaldo en `server.js`, y el puerto `3306` está publicado en `0.0.0.0:3306`.
- **Remediación:**
  - Usar `helmet` en Express o configurar cabeceras de seguridad en Nginx (`add_header`).
  - Aplicar `express-rate-limit` en rutas de autenticación y verificación.
  - Mover credenciales a un archivo `.env` (ignorado en `.gitignore`) y evitar exponer el puerto `3306` fuera de la red interna de Docker en producción.
