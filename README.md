# VegapunkSystems — Tienda de Hardware y Consolas

**Proyecto:** Anti-Seguridad  
**Entorno:** Aplicación Web Full-Stack en Entorno Local de Laboratorio (Ubuntu Server + Docker)

### Equipo de Trabajo

| Integrante | Carnet |
| :--- | :--- |
| Luis Amílcar García Ruiz | `00114124` |
| Daniel Steven Ayala Rosales | `00225324` |
| Kevin Daniel Rosa Pacheco | `00210024` |
| Bryan Gabriel Alfaro Canizalez | `00221324` |

---

## 1. Descripción del Proyecto y Roles del Sistema

**VegapunkSystems** es una aplicación web de comercio electrónico orientada a la venta y gestión de componentes de hardware, equipos armados, consolas y unidades de almacenamiento. La plataforma ofrece una interfaz responsiva conectada a una API REST en Node.js y persistencia en MySQL, permitiendo desde la exploración pública del catálogo hasta la administración integral de inventario, usuarios y facturación.

El sistema separa las funcionalidades en **cuatro roles diferenciados**:

| Rol | Tipo de Acceso | Vistas y Capacidades |
| :--- | :--- | :--- |
| **Público** | Sin autenticación | Acceso al catálogo principal (`index.html`), filtrado por categorías (`PC Armadas`, `Gráficas`, `CPU`, `Consolas`, `Almacenamiento`), uso del buscador de productos y acceso a las pantallas de Inicio de Sesión (`login.html`) y Registro (`register.html`). No tiene acceso al carrito ni a paneles de gestión. |
| **Comprador** | Autenticado (`comprador`) | Acceso completo al catálogo más funciones de compra: agregar y quitar componentes del carrito respetando el stock disponible, y generar facturas comerciales con desglose de compra y descuento automático de inventario en base de datos. |
| **Vendedor** | Autenticado (`vendedor`) | Visualización del catálogo y acceso al **Panel de Vendedor**, diseñado para la carga de inventario y publicación de nuevos productos (nombre, categoría, descripción técnica, precio, stock y subida de imagen física al servidor). |
| **Administrador** | Autenticado (`administrador`) | Acceso centralizado con control total del sistema: **Panel de Administrador** con CRUD completo de productos (crear, editar, incrementar stock y eliminar) y CRUD completo de cuentas de usuario (crear, editar y eliminar), además de las capacidades de vendedor y comprador. |

### Gestión de Registro y Asignación de Roles
* El registro de nuevos usuarios valida cuentas de correo electrónico `@gmail.com` y genera un código numérico de 6 dígitos (`/api/register` y `/api/verify`). Cuando no hay credenciales SMTP configuradas o no existe salida a internet en el laboratorio, el código queda registrado en los logs del contenedor de la API (`docker logs vegapunk_api`).
* La asignación de roles en el backend se determina según el correo registrado en las listas definidas en el servidor (`administrador`, `vendedor` o `comprador` por defecto).

---

## 2. Arquitectura Completa

### Entorno de Despliegue y Stack Tecnológico

La aplicación está diseñada para ejecutarse de forma **estrictamente local** dentro de una máquina virtual con **Ubuntu Server** conectada a la red del laboratorio, sin exposición a internet ni dependencia de servicios en la nube.

* **Sistema Operativo:** Ubuntu Server (Máquina Virtual en VirtualBox en modo **Adaptador Puente / Bridged**).
* **Orquestación:** **Docker** y **Docker Compose** (`docker-compose.yml`) con tres contenedores en la red interna `anti-seguridad_default`.
* **Contenedor Frontend / Proxy Inverso (`vegapunk_front`):** **Nginx (`nginx:alpine`)** en el puerto `80`, encargado de servir los recursos estáticos de `public/` y redirigir `/api/` y `/uploads/` hacia el contenedor de la API.
* **Contenedor Backend / API (`vegapunk_api`):** **Node.js 22 (`node:22-alpine`)** con ES Modules, **Express.js (`^5.3.0`)** en el puerto `3000`, **Multer (`^2.5.0`)** para imágenes en `public/uploads/` y **Nodemailer (`^10.6.0`)**.
* **Frontend:** **HTML5**, **CSS3** (diseño responsivo adaptado a escritorio, tablet y móvil) y **JavaScript puro (Vanilla JS)** utilizando `Fetch API` y `localStorage`.
* **Contenedor Base de Datos (`vegapunk_db`):** **MySQL 8.0** en el puerto `3306` con volumen persistente `mysql_data` e inicialización automática mediante `init.sql`.
* **Gestor de Paquetes:** **pnpm (`12.21.0`)**.

> **Justificación de Restricciones Técnicas:** La comunicación con MySQL se implementa directamente mediante el driver nativo **`mysql2` (`^3.24.6`)**, prescindiendo intencionalmente de ORMs (como Prisma o Sequelize) y de librerías de seguridad como `helmet`, `csurf`, `express-validator` o `DOMPurify` para mantener control directo sobre las sentencias SQL, las cabeceras HTTP y el renderizado en el cliente.

### Diagrama de Arquitectura

```mermaid
flowchart LR
    U["Navegador / Cliente (Red del Laboratorio)"] -->|"HTTP :80"| F["vegapunk_front (Nginx Alpine)"]
    F -->|"Archivos estáticos (HTML/CSS/JS)"| S["/usr/share/nginx/html"]
    F -->|"Proxy /api/* y /uploads/*"| A["vegapunk_api (Node.js 22 + Express :3000)"]
    U -.->|"Acceso directo puerto expuesto :3000"| A
    A -->|"Multer R/W"| UP["Volumen ./public/uploads"]
    A -->|"mysql2 pool :3306"| D["vegapunk_db (MySQL 8.0 :3306)"]
    U -.->|"Puerto expuesto :3306"| D
    D -->|"Persistencia"| V["Volumen Docker mysql_data"]
```

### Esquema de Base de Datos (`hardware_store`)

El modelo relacional se inicializa automáticamente mediante `init.sql` al levantar el contenedor de MySQL y está compuesto por dos tablas principales:

#### Tabla `usuarios`
Almacena la información de identidad, rol y estado de verificación de cada cuenta.

| Columna | Tipo de Dato | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `INT` | `AUTO_INCREMENT`, `PRIMARY KEY` | Identificador único del usuario |
| `username` | `VARCHAR(100)` | `NOT NULL` | Nombre de usuario o nombre completo |
| `email` | `VARCHAR(100)` | `NOT NULL`, `UNIQUE` | Correo electrónico del usuario |
| `password` | `VARCHAR(100)` | `NOT NULL` | Contraseña de acceso |
| `rol` | `VARCHAR(50)` | `DEFAULT 'comprador'` | Rol asignado (`comprador`, `vendedor`, `administrador`) |
| `codigo_verificacion` | `VARCHAR(10)` | `DEFAULT NULL` | Código temporal de 6 dígitos para activación |
| `verificado` | `BOOLEAN` | `DEFAULT FALSE` | Indica si la cuenta fue activada |

#### Tabla `productos`
Almacena el inventario de hardware, precios, existencias y referencia visual.

| Columna | Tipo de Dato | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `INT` | `AUTO_INCREMENT`, `PRIMARY KEY` | Identificador único del producto |
| `nombre` | `VARCHAR(150)` | `NOT NULL` | Nombre comercial del producto |
| `categoria` | `VARCHAR(100)` | `NOT NULL` | Categoría (`PC Armadas`, `Gráficas`, `CPU`, `Consolas`, `Almacenamiento`) |
| `descripcion` | `TEXT` | `NULL` | Especificaciones técnicas y detalles |
| `precio` | `DECIMAL(10,2)` | `NOT NULL` | Precio unitario en dólares (USD) |
| `stock` | `INT` | `NOT NULL`, `DEFAULT 0` | Cantidad de unidades disponibles |
| `imagen` | `VARCHAR(255)` | `NOT NULL` | Ruta local (`/uploads/...`) o URL de la imagen |

### Estructura de Carpetas

```text
anti-seguridad/
├── .dockerignore            # Exclusiones para la construcción de imágenes Docker
├── Dockerfile.api           # Imagen Node.js 22 + pnpm para el backend Express
├── Dockerfile.front         # Imagen Nginx Alpine para el frontend y proxy inverso
├── docker-compose.yml       # Orquestación de vegapunk_db, vegapunk_api y vegapunk_front
├── init.sql                 # Script DDL y datos iniciales de la BD hardware_store
├── nginx/
│   └── default.conf         # Configuración de servidor web y proxy inverso Nginx
├── package.json             # Metadatos, scripts y dependencias del proyecto
├── pnpm-lock.yaml           # Archivo de bloqueo de versiones (pnpm)
├── server.js                # Servidor Express, endpoints REST, Multer y Nodemailer
├── README.md                # Documentación técnica del repositorio
├── PLAYBOOK.md              # Análisis técnico de seguridad y remediaciones
└── public/                  # Recursos estáticos servidos al cliente
    ├── index.html           # Catálogo público, paneles de Vendedor/Admin y modal de carrito
    ├── login.html           # Vista de inicio de sesión
    ├── register.html        # Vista de registro y verificación por código
    ├── css/
    │   └── style.css        # Hoja de estilos global y reglas responsivas
    ├── js/
    │   └── app.js           # Lógica del cliente, control de vistas, carrito y consumo de API
    └── uploads/             # Almacenamiento físico de imágenes cargadas por vendedores
```

---

## 3. Guía de Instalación y Despliegue Paso a Paso

Esta guía permite levantar el proyecto desde cero en menos de 30 minutos dentro del Laboratorio 4.

### Paso 1: Crear o Importar la Máquina Virtual (VirtualBox)
1. Crear una máquina virtual con **Ubuntu Server 24.04 LTS** (2 vCPU, 2–4 GB RAM, 20 GB disco).
2. En **Configuración → Red → Adaptador 1**, seleccionar **Adaptador Puente (Bridged Adapter)** y elegir la interfaz de red física conectada a la red del laboratorio.
3. Iniciar sesión en la consola de Ubuntu Server y verificar la IP asignada por DHCP:
   ```bash
   hostname -I
   ```

### Paso 2: Instalar Prerrequisitos en Ubuntu Server
*(Si ya se utiliza la VM preconfigurada `Vegapunk-UbuntuServer`, Docker y Git ya están instalados; pasar al Paso 3).*

```bash
sudo apt update && sudo apt install -y git docker.io docker-compose-v2 curl
sudo systemctl enable --now docker
sudo usermod -aG docker $USER
newgrp docker
```

### Paso 3: Clonar el Repositorio y Seleccionar la Rama de Entrega
```bash
git clone https://github.com/AlfaroCanizalez25/Anti-Seguridad.git
cd Anti-Seguridad
git checkout main
```

### Paso 4: Construir y Levantar los Contenedores
```bash
docker compose up -d --build
```

El servicio `vegapunk_db` ejecutará automáticamente `init.sql` la primera vez que se cree el volumen `mysql_data`. Cuando esté saludable (`healthy`), arrancarán `vegapunk_api` y `vegapunk_front`.

### Paso 5: Verificar que el Sistema Quedó Funcional
1. Comprobar que los 3 contenedores estén activos:
   ```bash
   docker compose ps
   docker logs vegapunk_api --tail 10
   ```
   En los logs de la API debe aparecer:
   `Servidor VegapunkSystems activo en http://localhost:3000`
   `Conectado exitosamente a la base de datos MySQL (hardware_store)`
2. Comprobar los endpoints localmente o usando la IP de la VM (`<IP_VM>` obtenida con `hostname -I`):
   ```bash
   curl http://localhost/api/health
   curl http://localhost/api/productos
   ```
3. Abrir en el navegador de cualquier equipo del laboratorio:
   - **Sitio Web:** `http://<IP_VM>`
   - **API directa:** `http://<IP_VM>:3000/api/productos`
4. *(Solo si se registra un usuario nuevo en `register.html` sin acceso a internet)*: consultar el código de verificación de 6 dígitos generado en los logs:
   ```bash
   docker logs vegapunk_api --tail 20
   ```

---

## 4. Usuarios y Credenciales de Prueba

Las siguientes cuentas se cargan automáticamente desde `init.sql` con estado `verificado = TRUE`:

| Rol | Usuario | Correo | Contraseña | Acceso |
| :--- | :--- | :--- | :--- | :--- |
| **Administrador** | `Luis Admin` | `luis@gmail.com` | `admin123` | Catálogo, carrito, panel de vendedor, CRUD de productos y CRUD de usuarios |
| **Vendedor** | `Kikuchi` | `kikuchi@gmail.com` | `vendedor123` | Catálogo y panel de carga de nuevos productos |
| **Vendedor** | `Danny` | `danny@gmail.com` | `vendedor123` | Catálogo y panel de carga de nuevos productos |
| **Vendedor** | `Pacheco` | `pacheco@gmail.com` | `vendedor123` | Catálogo y panel de carga de nuevos productos |
| **Comprador** | `Cliente Demo` | `cliente@gmail.com` | `comprador123` | Catálogo, carrito de compras y generación de facturas |

---

## 5. Vulnerabilidades Implementadas (Documentación Técnica)

El proyecto introduce deliberadamente vulnerabilidades tanto a **nivel de código** como a **nivel de servidor**:

### A Nivel de Código de la Aplicación

1. **Inyección SQL (SQLi)**
   * **Ubicación:** `server.js` en `GET /api/productos`, `POST /api/productos`, `PUT /api/productos/:id`, `PUT /api/productos/:id/stock`, `DELETE /api/productos/:id`, `POST /api/facturar`, `POST /api/register`, `POST /api/verify`, `POST /api/login` y CRUD de `/api/usuarios`.
   * **Cómo se introdujo:** Se prescindió de consultas parametrizadas (`?`) y se concatenaron directamente los parámetros de `req.body`, `req.query` y `req.params` dentro de *template strings* SQL. Además, el pool de `mysql2` mantiene habilitado `multipleStatements: true` y la consulta de `/api/login` combina `OR` y `AND` sin paréntesis alrededor de las condiciones de correo/usuario.

2. **Cross-Site Scripting (XSS Almacenado y Reflejado)**
   * **Ubicación:** `public/js/app.js` en `renderProducts()`, `renderAdminTables()` y en el manejador del buscador `#searchForm` (`banner.innerHTML`).
   * **Cómo se introdujo:** Los campos provenientes de la base de datos (`nombre`, `categoria`, `descripcion`, `username`, `email`) y el parámetro de búsqueda del usuario se inyectan directamente en el DOM mediante `innerHTML` sin escape de caracteres HTML ni sanitización.

3. **Fuerza Bruta / Ausencia de Límite de Intentos**
   * **Ubicación:** `server.js` en `POST /api/login` y `POST /api/verify`.
   * **Cómo se introdujo:** No se implementó *rate limiting*, bloqueo temporal de cuenta ni CAPTCHA tras intentos fallidos consecutivos.

4. **Control de Acceso Roto y Credenciales en Texto Plano**
   * **Ubicación:** `public/js/app.js` (`enforceRoleAccess()`), `server.js` y `init.sql`.
   * **Cómo se introdujo:** La restricción de vistas por rol se valida únicamente en el frontend leyendo `localStorage` (`hw_active_user`), sin verificación de sesiones ni tokens en los endpoints de Express; además, las contraseñas se almacenan y comparan sin cifrado ni hash.

5. **Subida de Archivos Sin Validación en Servidor**
   * **Ubicación:** `server.js` (configuración de `multer` y ruta `POST /api/productos`).
   * **Cómo se introdujo:** La restricción `accept="image/*"` existe solo en el HTML (`public/index.html`), mientras que el backend guarda cualquier archivo recibido sin `fileFilter` ni `limits.fileSize`.

### A Nivel de Servidor

1. **Mala Configuración de Cabeceras HTTP (Ausencia de `X-Content-Type-Options: nosniff` y Exposición de `X-Powered-By`)**
   * **Ubicación:** `nginx/default.conf` y `server.js` (línea 16).
   * **Cómo se introdujo:** No se configuró `helmet` en Express ni la directiva `add_header X-Content-Type-Options "nosniff";` en Nginx, dejando además activa la cabecera por defecto `X-Powered-By: Express` y sirviendo archivos subidos en `/uploads/`.

2. **Puertos Abiertos Innecesarios**
   * **Ubicación:** `docker-compose.yml`.
   * **Cómo se introdujo:** Además del puerto web `80:80` de Nginx (`vegapunk_front`), se publicaron hacia todas las interfaces (`0.0.0.0`) el puerto `3000:3000` de la API (`vegapunk_api`) y el puerto `3306:3306` de MySQL (`vegapunk_db`), permitiendo acceso directo a servicios internos que deberían quedar aislados detrás del proxy inverso.

---

## 6. Flujo de Trabajo en GitHub (GitFlow)

El desarrollo del repositorio (`AlfaroCanizalez25/Anti-Seguridad`) sigue el modelo **GitFlow**:

* **Ramas permanentes:**
  * `main`: rama de producción y entrega final (con etiqueta de release **`V1.0.0`**).
  * `develop`: rama de integración continua del equipo.
* **Ramas de apoyo y Pull Requests:**
  * `feature/auth-frontend`: desarrollo de interfaz de tienda, catálogo, vistas por rol, login, registro y facturación (integrada vía **Pull Request #1**).
  * `feature/backend-db`: configuración de Express ES Modules, Docker MySQL, Multer, Nodemailer y conexión a base de datos (integrada vía **Pull Request #2**).
* **Etiquetado y Releases:** publicación de versión estable en `main` bajo el tag `V1.0.0`.
