# VegapunkSystems — Tienda de Hardware y Consolas

**Proyecto:** Anti-Seguridad (Propuesta original: *HyperWorld*)  
**Entorno:** Aplicación Web Full-Stack en Entorno Local de Laboratorio

### Equipo de Trabajo

| Integrante | Carnet |
| :--- | :--- |
| Luis Amílcar García Ruiz | `00114124` |
| Daniel Steven Ayala Rosales | `00225324` |
| Kevin Daniel Rosa Pacheco | `00210024` |
| Brayan Gabriel Alfaro Canizalez | `00221324` |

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
* El registro de nuevos usuarios valida cuentas de correo electrónico `@gmail.com` y genera un código numérico de 6 dígitos enviado vía SMTP para activar la cuenta (`/api/register` y `/api/verify`).
* La asignación de roles en el backend se determina según el correo registrado en las listas definidas en el servidor (`administrador`, `vendedor` o `comprador` por defecto).

---

## 2. Arquitectura Completa

### Entorno de Despliegue y Stack Tecnológico

La aplicación está diseñada para ejecutarse de forma **estrictamente local** dentro de una máquina virtual con **Ubuntu Server** conectada a la red del laboratorio, sin exposición a internet ni dependencia de servicios en la nube.

* **Sistema Operativo:** Ubuntu Server (Máquina Virtual).
* **Servidor Web y Proxy Inverso:** **Nginx**, encargado de recibir las peticiones HTTP entrantes y redirigir el tráfico hacia el servidor de aplicaciones Node.js.
* **Frontend:** **HTML5**, **CSS3** (diseño responsivo adaptado a escritorio, tablet y móvil) y **JavaScript puro (Vanilla JS)** utilizando `Fetch API` y `localStorage`.
* **Backend:** **Node.js** (ES Modules) con **Express.js (`^5.3.0`)**.
* **Carga de Archivos:** **Multer (`^2.5.0`)** para el almacenamiento local de imágenes de productos en `public/uploads/`.
* **Servicio de Correo:** **Nodemailer (`^10.6.0`)** para el envío de códigos de verificación en el registro de usuarios.
* **Base de Datos y Contenerización:** **MySQL 8.0** ejecutándose en un contenedor **Docker** (`vegapunk_db`) orquestado mediante `docker-compose.yml`.
* **Gestor de Paquetes:** **pnpm (`12.21.0`)**.

> **Justificación de Restricciones Técnicas:** La comunicación con MySQL se implementa directamente mediante el driver nativo **`mysql2` (`^3.24.6`)**, prescindiendo intencionalmente de ORMs (como Prisma o Sequelize) para mantener control directo sobre las sentencias SQL ejecutadas por el backend.

---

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

---

### Estructura de Carpetas

```text
anti-seguridad/
├── docker-compose.yml       # Definición del contenedor MySQL 8.0 (vegapunk_db)
├── init.sql                 # Script DDL y datos iniciales de la BD hardware_store
├── package.json             # Metadatos, scripts y dependencias del proyecto
├── pnpm-lock.yaml           # Archivo de bloqueo de versiones (pnpm)
├── server.js                # Servidor Express, endpoints REST, Multer y Nodemailer
├── README.md                # Documentación técnica del repositorio
└── public/                  # Recursos estáticos servidos al cliente
    ├── index.html           # Catálogo público, paneles de Vendedor/Admin y modal de carrito
    ├── login.html           # Vista de inicio de sesión
    ├── register.html        # Vista de registro y verificación por código
    ├── css/
    │   └── style.css        # Hoja de estilos global y reglas responsivas
    ├── js/
    │   └── app.js           # Lógica del cliente, control de vistas, carrito y consumo de API
    └── uploads/             # Almacenamiento físico de imágenes cargadas por vendedores






flowchart LR
    subgraph Cliente ["Red del Laboratorio — Navegador Web"]
        UI["Vistas HTML5 / CSS3<br/>(index, login, register)"]
        JS["Lógica Cliente<br/>(public/js/app.js)"]
        UI --- JS
    end

    subgraph VM ["Ubuntu Server (VM Local)"]
        NGX["Nginx<br/>(Servidor Web & Proxy Inverso)"]

        subgraph App ["Backend Node.js (Puerto 3000)"]
            EXP["Express.js 5 API REST<br/>(server.js)"]
            MUL["Multer<br/>(public/uploads/)"]
            NOD["Nodemailer<br/>(SMTP)"]
            EXP --- MUL
            EXP --- NOD
        end

        subgraph Docker ["Contenedor Docker (Puerto 3306)"]
            DB[("MySQL 8.0<br/>BD: hardware_store")]
        end
    end

    JS -- "HTTP (Puerto 80)" --> NGX
    NGX -- "Proxy Pass (Puerto 3000)" --> EXP
    EXP -- "Consultas SQL (mysql2)" --> DB
    NOD -. "Envío de código 6 dígitos" .-> SMTP["Servidor SMTP Gmail"]



gitGraph
    commit id: "init: estructura base"
    branch develop
    checkout develop
    commit id: "chore: setup express y docker mysql"

    branch feature/frontend-ui
    checkout feature/frontend-ui
    commit id: "feat: catalogo y vistas html"
    commit id: "style: css responsivo"
    checkout develop
    merge feature/frontend-ui

    branch feature/api-auth-crud
    checkout feature/api-auth-crud
    commit id: "feat: login, registro y roles"
    commit id: "feat: crud productos y usuarios"
    checkout develop
    merge feature/api-auth-crud

    branch release/v1.0.0
    checkout release/v1.0.0
    commit id: "docs: actualizar README.md"
    checkout main
    merge release/v1.0.0 tag: "v1.0.0"
    checkout develop
    merge release/v1.0.0
