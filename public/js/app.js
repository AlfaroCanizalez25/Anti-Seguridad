// ==========================================
// 1. DATOS INICIALES (Catálogo de Hardware y Usuarios)
// ==========================================
const defaultProducts = [
    {
        id: 1,
        nombre: "PC Gamer Titan — Ryzen 7 + RTX 4070 Super",
        categoria: "PC Armadas",
        descripcion: "Equipo completo armado: Ryzen 7 7800X3D, RTX 4070 Super 12GB, 32GB RAM DDR5 6000MHz, 1TB NVMe Gen4 y fuente 750W 80+ Gold.",
        precio: 1699.99,
        stock: 5,
        imagen: "https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=700&q=80"
    },
    {
        id: 2,
        nombre: "PC Workstation & Gaming — Core i5 + RTX 4060",
        categoria: "PC Armadas",
        descripcion: "Intel Core i5-13400F, NVIDIA RTX 4060 8GB, 16GB RAM DDR4, SSD NVMe 1TB, gabinete ATX con flujo de aire optimizado.",
        precio: 949.99,
        stock: 8,
        imagen: "https://images.unsplash.com/photo-1593640408182-31c70c8268f5?auto=format&fit=crop&w=700&q=80"
    },
    {
        id: 3,
        nombre: "NVIDIA GeForce RTX 4080 Super 16GB GDDR6X",
        categoria: "Gráficas",
        descripcion: "Tarjeta gráfica de triple ventilador con soporte para DLSS 3, Ray Tracing avanzado y salidas HDMI 2.1 / DisplayPort 1.4a.",
        precio: 1049.00,
        stock: 4,
        imagen: "https://images.unsplash.com/photo-1591488320449-011701bb6704?auto=format&fit=crop&w=700&q=80"
    },
    {
        id: 4,
        nombre: "AMD Ryzen 7 7800X3D (Socket AM5)",
        categoria: "CPU",
        descripcion: "Procesador de 8 núcleos y 16 hilos con tecnología 3D V-Cache de 96MB, frecuencia boost de hasta 5.0 GHz.",
        precio: 399.99,
        stock: 12,
        imagen: "https://images.unsplash.com/photo-1555617981-dac3880eac6e?auto=format&fit=crop&w=700&q=80"
    },
    {
        id: 5,
        nombre: "Sony PlayStation 5 Slim (Edición con Lector)",
        categoria: "Consolas",
        descripcion: "Consola PS5 con 1TB SSD ultra rápido, mando inalámbrico DualSense incluido, salida 4K a 120Hz.",
        precio: 499.99,
        stock: 10,
        imagen: "https://images.unsplash.com/photo-1606813907291-d86efa9b94db?auto=format&fit=crop&w=700&q=80"
    },
    {
        id: 6,
        nombre: "Microsoft Xbox Series X 1TB — Negro",
        categoria: "Consolas",
        descripcion: "12 Teraflops de potencia gráfica, 1TB SSD personalizado, soporte 4K nativo a 120 FPS y mando inalámbrico Xbox.",
        precio: 489.99,
        stock: 7,
        imagen: "https://images.unsplash.com/photo-1621259182978-fbf93132d53d?auto=format&fit=crop&w=700&q=80"
    },
    {
        id: 7,
        nombre: "Samsung 990 PRO 2TB NVMe M.2 PCIe 4.0",
        categoria: "Almacenamiento",
        descripcion: "Unidad de estado sólido M.2 NVMe con velocidades de lectura de hasta 7,450 MB/s y escritura de 6,900 MB/s.",
        precio: 179.99,
        stock: 18,
        imagen: "https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?auto=format&fit=crop&w=700&q=80"
    },
    {
        id: 8,
        nombre: "SSD Kingston A400 960GB SATA III 2.5\"",
        categoria: "Almacenamiento",
        descripcion: "Unidad SSD SATA 2.5 pulgadas ideal para actualizar laptops o almacenamiento secundario de juegos.",
        precio: 64.99,
        stock: 25,
        imagen: "https://images.unsplash.com/photo-1531492746076-161ca9bcad58?auto=format&fit=crop&w=700&q=80"
    }
];

const defaultUsers = [
    { id: 1, username: "admin", email: "admin@hardwarelab.local", rol: "administrador" },
    { id: 2, username: "vendedor_pro", email: "ventas@hardwarelab.local", rol: "vendedor" },
    { id: 3, username: "cliente_demo", email: "cliente@hardwarelab.local", rol: "comprador" }
];

// Cargar estado desde localStorage (mientras se conecta el backend Express + MySQL)
let products = JSON.parse(localStorage.getItem("hw_products")) || defaultProducts;
let users = JSON.parse(localStorage.getItem("hw_users")) || defaultUsers;
let cart = JSON.parse(localStorage.getItem("hw_cart")) || [];
let currentCategory = "Todos";

function saveState() {
    localStorage.setItem("hw_products", JSON.stringify(products));
    localStorage.setItem("hw_users", JSON.stringify(users));
    localStorage.setItem("hw_cart", JSON.stringify(cart));
}

// ==========================================
// 2. RENDERIZADO DEL CATÁLOGO (INTENCIONALMENTE CON innerHTML PARA XSS)
// ==========================================
function renderProducts(list = products) {
    const grid = document.getElementById("productGrid");
    if (!grid) return;

    if (list.length === 0) {
        grid.innerHTML = `<p>No se encontraron productos en esta categoría.</p>`;
        return;
    }

    // NOTA DE SEGURIDAD DEL PROYECTO:
    // Se usa innerHTML sin escapar para permitir demostrar XSS almacenado en nombre/descripción
    grid.innerHTML = list.map(prod => `
        <article class="product-card">
            <img src="${prod.imagen}" alt="${prod.nombre}" class="product-img">
            <div class="product-body">
                <span class="product-category">${prod.categoria}</span>
                <h3 class="product-title">${prod.nombre}</h3>
                <div class="product-desc">${prod.descripcion}</div>
                <div class="product-footer">
                    <div>
                        <span class="product-price">$${Number(prod.precio).toFixed(2)}</span>
                        <span class="product-stock">Stock: ${prod.stock} uds.</span>
                    </div>
                    <button class="btn-primary" onclick="addToCart(${prod.id})" ${prod.stock <= 0 ? 'disabled' : ''}>
                        ${prod.stock > 0 ? 'Agregar' : 'Agotado'}
                    </button>
                </div>
            </div>
        </article>
    `).join("");
}

// ==========================================
// 3. CARRITO Y GENERACIÓN DE FACTURA (ROL COMPRADOR)
// ==========================================
function updateCartUI() {
    const countEl = document.getElementById("cartCount");
    const container = document.getElementById("cartItemsContainer");
    const totalEl = document.getElementById("cartTotal");

    if (countEl) {
        const totalItems = cart.reduce((acc, item) => acc + item.cantidad, 0);
        countEl.textContent = totalItems;
    }

    if (!container || !totalEl) return;

    if (cart.length === 0) {
        container.innerHTML = `<p style="color: var(--text-secondary);">No has seleccionado productos todavía.</p>`;
        totalEl.textContent = "0.00";
        return;
    }

    let total = 0;
    container.innerHTML = cart.map(item => {
        const subtotal = item.precio * item.cantidad;
        total += subtotal;
        return `
            <div class="cart-item">
                <div>
                    <strong>${item.nombre}</strong><br>
                    <small>$${Number(item.precio).toFixed(2)} x ${item.cantidad} = $${subtotal.toFixed(2)}</small>
                </div>
                <button class="btn-danger" onclick="removeFromCart(${item.id})">Quitar</button>
            </div>
        `;
    }).join("");

    totalEl.textContent = total.toFixed(2);
}

window.addToCart = function(productId) {
    const prod = products.find(p => p.id === productId);
    if (!prod || prod.stock <= 0) return;

    const existing = cart.find(item => item.id === productId);
    if (existing) {
        if (existing.cantidad < prod.stock) {
            existing.cantidad += 1;
        } else {
            alert("Has alcanzado el stock máximo disponible de este producto.");
        }
    } else {
        cart.push({
            id: prod.id,
            nombre: prod.nombre,
            precio: Number(prod.precio),
            cantidad: 1
        });
    }

    saveState();
    updateCartUI();
};

window.removeFromCart = function(productId) {
    cart = cart.filter(item => item.id !== productId);
    saveState();
    updateCartUI();
};

function generateInvoice() {
    const invoiceBox = document.getElementById("invoiceOutput");
    if (!invoiceBox) return;

    if (cart.length === 0) {
        alert("Agrega al menos un componente al carrito para generar la factura.");
        return;
    }

    const facturaId = "FAC-" + Math.floor(100000 + Math.random() * 900000);
    const fecha = new Date().toLocaleString("es-SV");
    let total = 0;

    const rows = cart.map(item => {
        const sub = item.precio * item.cantidad;
        total += sub;

        // Descontar stock en catálogo
        const prod = products.find(p => p.id === item.id);
        if (prod && prod.stock >= item.cantidad) {
            prod.stock -= item.cantidad;
        }

        return `• ${item.cantidad}x ${item.nombre} — $${sub.toFixed(2)}`;
    }).join("<br>");

    invoiceBox.classList.remove("hidden");
    invoiceBox.innerHTML = `
        <strong>========================================</strong><br>
        <strong>FACTURA COMERCIAL — HARDWARELAB</strong><br>
        <strong>========================================</strong><br>
        <strong>N° Factura:</strong> ${facturaId}<br>
        <strong>Fecha:</strong> ${fecha}<br>
        <strong>Rol activo:</strong> Comprador Autenticado<br>
        ----------------------------------------<br>
        <strong>Detalle de Compra:</strong><br>
        ${rows}<br>
        ----------------------------------------<br>
        <strong>TOTAL FACTURADO: $${total.toFixed(2)} USD</strong><br>
        <strong>========================================</strong>
    `;

    cart = [];
    saveState();
    updateCartUI();
    renderProducts();
    renderAdminTables();
}

// ==========================================
// 4. PANEL DE ADMINISTRADOR (CRUD PRODUCTOS Y USUARIOS)
// ==========================================
function renderAdminTables() {
    const prodTable = document.getElementById("adminProductsTable");
    const userTable = document.getElementById("adminUsersTable");

    if (prodTable) {
        prodTable.innerHTML = products.map(p => `
            <tr>
                <td>#${p.id}</td>
                <td>${p.nombre}</td>
                <td>${p.categoria}</td>
                <td>$${Number(p.precio).toFixed(2)}</td>
                <td>${p.stock}</td>
                <td>
                    <button class="btn-outline" onclick="restockProduct(${p.id})">+ Stock</button>
                    <button class="btn-danger" onclick="deleteProduct(${p.id})">Eliminar</button>
                </td>
            </tr>
        `).join("");
    }

    if (userTable) {
        userTable.innerHTML = users.map(u => `
            <tr>
                <td>#${u.id}</td>
                <td>${u.username}</td>
                <td>${u.email}</td>
                <td>${u.rol}</td>
                <td>
                    <button class="btn-outline" onclick="editUser(${u.id})">Editar</button>
                    <button class="btn-danger" onclick="deleteUser(${u.id})">Eliminar</button>
                </td>
            </tr>
        `).join("");
    }
}

window.deleteProduct = function(id) {
    products = products.filter(p => p.id !== id);
    saveState();
    renderProducts();
    renderAdminTables();
};

window.restockProduct = function(id) {
    const prod = products.find(p => p.id === id);
    if (prod) {
        prod.stock += 5;
        saveState();
        renderProducts();
        renderAdminTables();
    }
};

window.deleteUser = function(id) {
    users = users.filter(u => u.id !== id);
    saveState();
    renderAdminTables();
};

window.editUser = function(id) {
    const u = users.find(user => user.id === id);
    if (!u) return;
    document.getElementById("editUserId").value = u.id;
    document.getElementById("adminUsername").value = u.username;
    document.getElementById("adminEmail").value = u.email;
    document.getElementById("adminUserRole").value = u.rol;
    document.getElementById("saveUserBtn").textContent = "Actualizar Usuario";
};

// ==========================================
// 5. EVENTOS E INICIALIZACIÓN
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
    renderProducts();
    updateCartUI();
    renderAdminTables();

    // Filtros de categoría
    const filterBtns = document.querySelectorAll(".filter-btn");
    filterBtns.forEach(btn => {
        btn.addEventListener("click", () => {
            filterBtns.forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            currentCategory = btn.dataset.category;

            if (currentCategory === "Todos") {
                renderProducts(products);
            } else {
                renderProducts(products.filter(p => p.categoria === currentCategory));
            }
        });
    });

    // Buscador (Sin sanitización para permitir reflejar búsquedas en el DOM)
    const searchForm = document.getElementById("searchForm");
    if (searchForm) {
        searchForm.addEventListener("submit", (e) => {
            e.preventDefault();
            const query = document.getElementById("searchInput").value.trim();
            const banner = document.getElementById("searchBanner");

            if (!query) {
                banner.classList.add("hidden");
                renderProducts(products);
                return;
            }

            banner.classList.remove("hidden");
            // innerHTML deliberado para pruebas de XSS reflejado
            banner.innerHTML = `Resultados de búsqueda para: <strong>${query}</strong>`;

            const filtered = products.filter(p =>
                p.nombre.toLowerCase().includes(query.toLowerCase()) ||
                p.descripcion.toLowerCase().includes(query.toLowerCase()) ||
                p.categoria.toLowerCase().includes(query.toLowerCase())
            );
            renderProducts(filtered);
        });
    }

    // Selector de Rol (Permite alternar entre Público, Comprador, Vendedor y Admin)
    const roleSelector = document.getElementById("roleSelector");
    if (roleSelector) {
        roleSelector.addEventListener("change", (e) => {
            const role = e.target.value;
            const viewVendedor = document.getElementById("viewVendedor");
            const viewAdmin = document.getElementById("viewAdmin");

            viewVendedor.classList.add("hidden");
            viewAdmin.classList.add("hidden");

            if (role === "vendedor") {
                viewVendedor.classList.remove("hidden");
            } else if (role === "admin") {
                viewVendedor.classList.remove("hidden");
                viewAdmin.classList.remove("hidden");
            }
        });
    }

    // Formulario de Vendedor (Carga de Producto)
    const sellerForm = document.getElementById("sellerProductForm");
    if (sellerForm) {
        sellerForm.addEventListener("submit", (e) => {
            e.preventDefault();
            const newProd = {
                id: products.length ? Math.max(...products.map(p => p.id)) + 1 : 1,
                nombre: document.getElementById("prodNombre").value,
                categoria: document.getElementById("prodCategoria").value,
                descripcion: document.getElementById("prodDescripcion").value,
                precio: parseFloat(document.getElementById("prodPrecio").value),
                stock: parseInt(document.getElementById("prodStock").value, 10),
                imagen: document.getElementById("prodImagen").value
            };

            products.unshift(newProd);
            saveState();
            renderProducts();
            renderAdminTables();
            sellerForm.reset();
            alert("Producto agregado al catálogo exitosamente.");
        });
    }

    // Formulario CRUD de Usuarios (Administrador)
    const adminUserForm = document.getElementById("adminUserForm");
    if (adminUserForm) {
        adminUserForm.addEventListener("submit", (e) => {
            e.preventDefault();
            const editId = document.getElementById("editUserId").value;
            const username = document.getElementById("adminUsername").value;
            const email = document.getElementById("adminEmail").value;
            const rol = document.getElementById("adminUserRole").value;

            if (editId) {
                const u = users.find(user => user.id === Number(editId));
                if (u) {
                    u.username = username;
                    u.email = email;
                    u.rol = rol;
                }
                document.getElementById("editUserId").value = "";
                document.getElementById("saveUserBtn").textContent = "Guardar Usuario";
            } else {
                users.push({
                    id: users.length ? Math.max(...users.map(u => u.id)) + 1 : 1,
                    username,
                    email,
                    rol
                });
            }

            saveState();
            renderAdminTables();
            adminUserForm.reset();
        });
    }

    // Modal del Carrito y Factura
    const cartBtn = document.getElementById("cartBtn");
    const cartModal = document.getElementById("cartModal");
    const closeCartBtn = document.getElementById("closeCartBtn");
    const clearCartBtn = document.getElementById("clearCartBtn");
    const generateInvoiceBtn = document.getElementById("generateInvoiceBtn");

    if (cartBtn && cartModal) {
        cartBtn.addEventListener("click", () => {
            document.getElementById("invoiceOutput").classList.add("hidden");
            cartModal.classList.remove("hidden");
        });
    }
    if (closeCartBtn) {
        closeCartBtn.addEventListener("click", () => cartModal.classList.add("hidden"));
    }
    if (clearCartBtn) {
        clearCartBtn.addEventListener("click", () => {
            cart = [];
            saveState();
            updateCartUI();
        });
    }
    if (generateInvoiceBtn) {
        generateInvoiceBtn.addEventListener("click", generateInvoice);
    }

    // Manejo de Login y Registro (Preparado para enviar a Express.js con fetch)
    const loginForm = document.getElementById("loginForm");
    if (loginForm) {
        loginForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const username = document.getElementById("username").value;
            const password = document.getElementById("password").value;
            const feedback = document.getElementById("loginFeedback");

            try {
                const res = await fetch("/api/login", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ username, password })
                });
                const data = await res.json();
                if (res.ok) {
                    window.location.href = "index.html";
                } else {
                    feedback.classList.remove("hidden");
                    feedback.textContent = data.error || "Credenciales inválidas";
                }
            } catch (err) {
                // Modo demostración local si el servidor Express aún no está corriendo
                feedback.classList.remove("hidden");
                feedback.textContent = "Modo vista previa local: redirigiendo al catálogo...";
                setTimeout(() => window.location.href = "index.html", 900);
            }
        });
    }
});