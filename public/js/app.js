// ==========================================
// 1. ESTADO GLOBAL Y SESIÓN AUTENTICADA
// ==========================================
let products = [];
let users = [];
let cart = JSON.parse(localStorage.getItem("hw_cart")) || [];
let currentCategory = "Todos";
let pendingVerificationEmail = "";

function getActiveUser() {
    return JSON.parse(localStorage.getItem("hw_active_user") || "null");
}

function saveCart() {
    localStorage.setItem("hw_cart", JSON.stringify(cart));
}

// Control estricto de vistas según el usuario que inició sesión
function enforceRoleAccess() {
    const activeUser = getActiveUser();
    const viewVendedor = document.getElementById("viewVendedor");
    const viewAdmin = document.getElementById("viewAdmin");
    const cartBtn = document.getElementById("cartBtn");
    const loginLink = document.getElementById("loginLink");
    const registerLink = document.getElementById("registerLink");
    const logoutBtn = document.getElementById("logoutBtn");
    const userBadge = document.getElementById("userBadge");

    // Ocultar paneles restringidos por defecto (Vista Público)
    if (viewVendedor) viewVendedor.classList.add("hidden");
    if (viewAdmin) viewAdmin.classList.add("hidden");
    if (cartBtn) cartBtn.classList.add("hidden");

    if (!activeUser) {
        // MODO PÚBLICO (Sin sesión: Catedrático o visitante)
        if (loginLink) loginLink.classList.remove("hidden");
        if (registerLink) registerLink.classList.remove("hidden");
        if (logoutBtn) logoutBtn.classList.add("hidden");
        if (userBadge) userBadge.classList.add("hidden");
        return;
    }

    // USUARIO AUTENTICADO
    if (loginLink) loginLink.classList.add("hidden");
    if (registerLink) registerLink.classList.add("hidden");
    if (logoutBtn) logoutBtn.classList.remove("hidden");

    const rol = (activeUser.rol || "comprador").toLowerCase();
    if (userBadge) {
        userBadge.classList.remove("hidden");
        userBadge.textContent = `${activeUser.username} (${rol.toUpperCase()})`;
    }

    if (rol === "comprador") {
        // Comprador: Puede usar el carrito y generar facturas
        if (cartBtn) cartBtn.classList.remove("hidden");
    } else if (rol === "vendedor") {
        // Vendedor (Kikuchi, Danny, Pacheco): Ve panel de carga de productos y catálogo
        if (viewVendedor) viewVendedor.classList.remove("hidden");
    } else if (rol === "administrador" || rol === "admin") {
        // Administrador (Luis): Ve CRUD total, panel de vendedor y carrito
        if (viewAdmin) viewAdmin.classList.remove("hidden");
        if (viewVendedor) viewVendedor.classList.remove("hidden");
        if (cartBtn) cartBtn.classList.remove("hidden");
        loadUsers();
    }
}

// Cargar productos desde MySQL
async function loadProducts(searchQuery = "") {
    try {
        const url = searchQuery
            ? `/api/productos?buscar=${encodeURIComponent(searchQuery)}`
            : `/api/productos`;
        const res = await fetch(url);
        if (!res.ok) throw new Error("Error al obtener productos");
        products = await res.json();
        renderProducts(
            currentCategory === "Todos" || searchQuery
                ? products
                : products.filter(p => p.categoria === currentCategory)
        );
        renderAdminTables();
    } catch (err) {
        console.error("Error cargando catálogo desde el backend:", err);
    }
}

// Cargar usuarios desde MySQL (Solo cuando entra el Administrador)
async function loadUsers() {
    try {
        const res = await fetch("/api/usuarios");
        if (!res.ok) throw new Error("Error al obtener usuarios");
        users = await res.json();
        renderAdminTables();
    } catch (err) {
        console.error("Error cargando usuarios desde el backend:", err);
    }
}

// ==========================================
// 2. RENDERIZADO DEL CATÁLOGO (CON innerHTML PARA STORED XSS)
// ==========================================
function renderProducts(list = products) {
    const grid = document.getElementById("productGrid");
    if (!grid) return;

    if (list.length === 0) {
        grid.innerHTML = `<p>No se encontraron productos en esta categoría.</p>`;
        return;
    }

    const activeUser = getActiveUser();
    const canBuy = activeUser && (activeUser.rol === "comprador" || activeUser.rol === "administrador");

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
                    ${
                        canBuy
                            ? `<button class="btn-primary" onclick="addToCart(${prod.id})" ${prod.stock <= 0 ? 'disabled' : ''}>
                                   ${prod.stock > 0 ? 'Agregar' : 'Agotado'}
                               </button>`
                            : `<a href="login.html" class="btn-outline" style="font-size: 0.85rem;">Inicia sesión para comprar</a>`
                    }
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
    const activeUser = getActiveUser();
    if (!activeUser) {
        window.location.href = "login.html";
        return;
    }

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

    saveCart();
    updateCartUI();
};

window.removeFromCart = function(productId) {
    cart = cart.filter(item => item.id !== productId);
    saveCart();
    updateCartUI();
};

async function generateInvoice() {
    const invoiceBox = document.getElementById("invoiceOutput");
    const activeUser = getActiveUser();
    if (!invoiceBox || !activeUser) return;

    if (cart.length === 0) {
        alert("Agrega al menos un componente al carrito para generar la factura.");
        return;
    }

    try {
        const res = await fetch("/api/facturar", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ items: cart })
        });

        if (!res.ok) {
            alert("Hubo un problema al procesar la factura en el servidor.");
            return;
        }

        const facturaId = "FAC-" + Math.floor(100000 + Math.random() * 900000);
        const fecha = new Date().toLocaleString("es-SV");
        let total = 0;

        const rows = cart.map(item => {
            const sub = item.precio * item.cantidad;
            total += sub;
            return `${item.cantidad}x ${item.nombre} — $${sub.toFixed(2)}`;
        }).join("<br>");

        invoiceBox.classList.remove("hidden");
        invoiceBox.innerHTML = `
            <strong>========================================</strong><br>
            <strong>FACTURA COMERCIAL — VEGAPUNKSYSTEMS</strong><br>
            <strong>========================================</strong><br>
            <strong>N° Factura:</strong> ${facturaId}<br>
            <strong>Fecha:</strong> ${fecha}<br>
            <strong>Cliente:</strong> ${activeUser.username} (${activeUser.email})<br>
            ----------------------------------------<br>
            <strong>Detalle de Compra:</strong><br>
            ${rows}<br>
            ----------------------------------------<br>
            <strong>TOTAL FACTURADO: $${total.toFixed(2)} USD</strong><br>
            <strong>========================================</strong>
        `;

        cart = [];
        saveCart();
        updateCartUI();
        await loadProducts();
    } catch (err) {
        console.error("Error al generar factura:", err);
    }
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
                    <button class="btn-outline" onclick="editProduct(${p.id})">Editar</button>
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

window.editProduct = function(id) {
    const p = products.find(prod => prod.id === id);
    const form = document.getElementById("adminProductForm");
    if (!p || !form) return;

    form.classList.remove("hidden");
    document.getElementById("editProdId").value = p.id;
    document.getElementById("editProdNombre").value = p.nombre;
    document.getElementById("editProdCategoria").value = p.categoria;
    document.getElementById("editProdPrecio").value = p.precio;
    document.getElementById("editProdStock").value = p.stock;
};
window.deleteProduct = async function(id) {
    if (!confirm("¿Estás seguro de eliminar este producto?")) return;
    try {
        const res = await fetch(`/api/productos/${id}`, { method: "DELETE" });
        if (res.ok) {
            await loadProducts();
        } else {
            const errData = await res.json().catch(() => ({}));
            alert(errData.error || "No se pudo eliminar el producto.");
        }
    } catch (err) {
        console.error("Error eliminando producto:", err);
        alert("Error de conexión al eliminar el producto.");
    }
};

window.restockProduct = async function(id) {
    try {
        const res = await fetch(`/api/productos/${id}/stock`, { method: "PUT" });
        if (res.ok) {
            await loadProducts();
        } else {
            alert("No se pudo actualizar el stock.");
        }
    } catch (err) {
        console.error("Error sumando stock:", err);
    }
};


window.deleteUser = async function(id) {
    await fetch(`/api/usuarios/${id}`, { method: "DELETE" });
    await loadUsers();
};

window.editUser = function(id) {
    const u = users.find(user => user.id === id);
    if (!u) return;
    document.getElementById("editUserId").value = u.id;
    document.getElementById("adminUsername").value = u.username;
    document.getElementById("adminEmail").value = u.email;
    document.getElementById("adminPassword").value = "";
    document.getElementById("adminUserRole").value = u.rol;
    document.getElementById("saveUserBtn").textContent = "Actualizar Usuario";
};

// ==========================================
// 5. EVENTOS E INICIALIZACIÓN
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
    enforceRoleAccess();
    loadProducts();
    updateCartUI();

    // Botón de Cerrar Sesión
    const logoutBtn = document.getElementById("logoutBtn");
    if (logoutBtn) {
        logoutBtn.addEventListener("click", () => {
            localStorage.removeItem("hw_active_user");
            window.location.href = "index.html";
        });
    }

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

    // Buscador conectado a MySQL (Permite SQLi y XSS reflejado)
    const searchForm = document.getElementById("searchForm");
    if (searchForm) {
        searchForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const query = document.getElementById("searchInput").value.trim();
            const banner = document.getElementById("searchBanner");

            if (!query) {
                banner.classList.add("hidden");
                await loadProducts();
                return;
            }

            banner.classList.remove("hidden");
            banner.innerHTML = `Resultados de búsqueda para: <strong>${query}</strong>`;
            await loadProducts(query);
        });
    }

    // Formulario de Vendedor: Subida de Imagen Física con FormData y Multer
    const sellerForm = document.getElementById("sellerProductForm");
    if (sellerForm) {
        sellerForm.addEventListener("submit", async (e) => {
            e.preventDefault();

            const fileInput = document.getElementById("prodImagen");
            if (!fileInput.files || !fileInput.files[0]) {
                alert("Por favor selecciona una imagen desde tu computadora.");
                return;
            }

            const formData = new FormData();
            formData.append("nombre", document.getElementById("prodNombre").value);
            formData.append("categoria", document.getElementById("prodCategoria").value);
            formData.append("descripcion", document.getElementById("prodDescripcion").value);
            formData.append("precio", document.getElementById("prodPrecio").value);
            formData.append("stock", document.getElementById("prodStock").value);
            formData.append("imagen", fileInput.files[0]);

            try {
                const res = await fetch("/api/productos", {
                    method: "POST",
                    body: formData
                });
                const data = await res.json();

                if (res.ok) {
                    alert("Producto e imagen guardados en el servidor exitosamente.");
                    sellerForm.reset();
                    await loadProducts();
                } else {
                    alert("Error: " + (data.error || "No se pudo guardar el producto."));
                }
            } catch (err) {
                alert("Error de conexión con el servidor.");
            }
        });
    }

    // Formulario de Edición de Productos (Administrador CRUD)
    const adminProductForm = document.getElementById("adminProductForm");
    if (adminProductForm) {
        adminProductForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const id = document.getElementById("editProdId").value;
            const nombre = document.getElementById("editProdNombre").value;
            const categoria = document.getElementById("editProdCategoria").value;
            const precio = document.getElementById("editProdPrecio").value;
            const stock = document.getElementById("editProdStock").value;

            await fetch(`/api/productos/${id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ nombre, categoria, precio, stock })
            });

            adminProductForm.reset();
            adminProductForm.classList.add("hidden");
            await loadProducts();
        });
    }

    // Formulario CRUD de Usuarios (Administrador)
    const adminUserForm = document.getElementById("adminUserForm");
    if (adminUserForm) {
        adminUserForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const editId = document.getElementById("editUserId").value;
            const username = document.getElementById("adminUsername").value;
            const email = document.getElementById("adminEmail").value;
            const password = document.getElementById("adminPassword").value;
            const rol = document.getElementById("adminUserRole").value;

            if (editId) {
                await fetch(`/api/usuarios/${editId}`, {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ username, email, password, rol })
                });
                document.getElementById("editUserId").value = "";
                document.getElementById("saveUserBtn").textContent = "Guardar Usuario";
            } else {
                await fetch("/api/usuarios", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ username, email, password: password || "123456", rol })
                });
            }

            adminUserForm.reset();
            await loadUsers();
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
            saveCart();
            updateCartUI();
        });
    }
    if (generateInvoiceBtn) {
        generateInvoiceBtn.addEventListener("click", generateInvoice);
    }

    // Manejo de Login conectado a Express + MySQL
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
                    localStorage.setItem("hw_active_user", JSON.stringify(data.usuario));
                    window.location.href = "index.html";
                } else {
                    feedback.classList.remove("hidden");
                    feedback.textContent = data.error || "Credenciales inválidas";
                }
            } catch (err) {
                feedback.classList.remove("hidden");
                feedback.textContent = "Error al conectar con el servidor Express.";
            }
        });
    }

    // Manejo de Registro (@gmail.com) + Verificación de Código de 6 dígitos
    const registerForm = document.getElementById("registerForm");
    const verifyForm = document.getElementById("verifyForm");

    if (registerForm) {
        registerForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const username = document.getElementById("regUsername").value.trim();
            const email = document.getElementById("regEmail").value.trim();
            const password = document.getElementById("regPassword").value;
            const feedback = document.getElementById("registerFeedback");

            if (!email.toLowerCase().endsWith("@gmail.com")) {
                feedback.classList.remove("hidden");
                feedback.textContent = "Solo se permiten correos originales de Google (@gmail.com).";
                return;
            }

            try {
                const res = await fetch("/api/register", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ username, email, password })
                });
                const data = await res.json();

                feedback.classList.remove("hidden");
                if (res.ok) {
                    pendingVerificationEmail = data.email;
                    feedback.textContent = data.mensaje;
                    registerForm.classList.add("hidden");
                    if (verifyForm) verifyForm.classList.remove("hidden");
                } else {
                    feedback.textContent = data.error || "Error al registrar usuario.";
                }
            } catch (err) {
                feedback.classList.remove("hidden");
                feedback.textContent = "Error al conectar con el servidor.";
            }
        });
    }

    if (verifyForm) {
        verifyForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const codigo = document.getElementById("verifyCodeInput").value.trim();
            const feedback = document.getElementById("registerFeedback");

            try {
                const res = await fetch("/api/verify", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email: pendingVerificationEmail, codigo })
                });
                const data = await res.json();

                feedback.classList.remove("hidden");
                if (res.ok) {
                    feedback.textContent = data.mensaje;
                    setTimeout(() => {
                        window.location.href = "login.html";
                    }, 1200);
                } else {
                    feedback.textContent = data.error || "Código inválido.";
                }
            } catch (err) {
                feedback.classList.remove("hidden");
                feedback.textContent = "Error al verificar el código.";
            }
        });
    }
});