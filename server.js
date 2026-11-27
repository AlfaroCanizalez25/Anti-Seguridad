import express from 'express';
import mysql from 'mysql2';
import multer from 'multer';
import nodemailer from 'nodemailer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Desactivar X-Powered-By por defecto o dejar cabeceras sin X-Content-Type-Options (Vulnerabilidad de servidor)
const uploadDir = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

app.use('/uploads', express.static(uploadDir));
app.use(express.static(path.join(__dirname, 'public')));

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname);
        const baseName = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_-]/g, '_');
        cb(null, `${Date.now()}-${baseName}${ext}`);
    }
});
const upload = multer({ storage });

const db = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || 'rootpassword',
    database: process.env.DB_NAME || 'hardware_store',
    charset: 'utf8mb4',
    multipleStatements: true,
    waitForConnections: true,
    connectionLimit: 10
});

function connectWithRetry(retries = 15, delayMs = 3000) {
    db.getConnection((err, connection) => {
        if (err) {
            console.error(`Error conectando a MySQL (${retries} reintentos restantes):`, err.message);
            if (retries > 0) {
                setTimeout(() => connectWithRetry(retries - 1, delayMs), delayMs);
            }
            return;
        }
        console.log('Conectado exitosamente a la base de datos MySQL (hardware_store)');
        connection.release();
    });
}

connectWithRetry();

// ==========================================
// CONFIGURACIÓN DE CORREOS Y ROLES POR CORREO
// ==========================================
const GMAIL_USER = process.env.GMAIL_USER || 'TU_CORREO@gmail.com';
const GMAIL_APP_PASS = process.env.GMAIL_APP_PASS || 'TU_CONTRASENA_DE_APLICACION';

// Lista blanca de correos para asignar roles automáticamente
const ADMIN_EMAILS = ['luis@gmail.com', GMAIL_USER.toLowerCase()];
const VENDOR_EMAILS = ['kikuchi@gmail.com', 'danny@gmail.com', 'pacheco@gmail.com'];

function getRoleByEmail(email) {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (ADMIN_EMAILS.includes(cleanEmail)) return 'administrador';
    if (VENDOR_EMAILS.includes(cleanEmail)) return 'vendedor';
    return 'comprador';
}

const isSmtpConfigured =
    GMAIL_USER !== 'TU_CORREO@gmail.com' &&
    GMAIL_APP_PASS !== 'TU_CONTRASENA_DE_APLICACION';

const transporter = nodemailer.createTransport({
    service: 'gmail',
    connectionTimeout: 3000,
    greetingTimeout: 3000,
    auth: {
        user: GMAIL_USER,
        pass: GMAIL_APP_PASS
    }
});

// ==========================================
// 1. RUTAS DE PRODUCTOS (CRUD COMPLETO)
// ==========================================
app.get('/api/productos', (req, res) => {
    const buscar = req.query.buscar || '';
    const sql = buscar
        ? `SELECT * FROM productos WHERE nombre LIKE '%${buscar}%' OR descripcion LIKE '%${buscar}%' OR categoria LIKE '%${buscar}%' ORDER BY id DESC`
        : `SELECT * FROM productos ORDER BY id DESC`;

    db.query(sql, (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

app.post('/api/productos', upload.single('imagen'), (req, res) => {
    const { nombre, categoria, descripcion, precio, stock } = req.body;
    if (!req.file) {
        return res.status(400).json({ error: 'Debes seleccionar un archivo de imagen desde tu dispositivo.' });
    }

    const rutaImagen = `/uploads/${req.file.filename}`;
    const sql = `INSERT INTO productos (nombre, categoria, descripcion, precio, stock, imagen) 
                 VALUES ('${nombre}', '${categoria}', '${descripcion}', ${precio}, ${stock}, '${rutaImagen}')`;

    db.query(sql, (err, result) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ id: result.insertId, imagen: rutaImagen, mensaje: 'Producto guardado en el servidor.' });
    });
});

// Actualizar producto completo (CRUD Administrador)
app.put('/api/productos/:id', (req, res) => {
    const { nombre, categoria, precio, stock } = req.body;
    const sql = `UPDATE productos SET nombre = '${nombre}', categoria = '${categoria}', precio = ${precio}, stock = ${stock} WHERE id = ${req.params.id}`;
    db.query(sql, (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ mensaje: 'Producto actualizado correctamente' });
    });
});

app.put('/api/productos/:id/stock', (req, res) => {
    const sql = `UPDATE productos SET stock = stock + 1 WHERE id = ${req.params.id}`;
    db.query(sql, (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ mensaje: 'Stock actualizado' });
    });
});

app.post('/api/facturar', (req, res) => {
    const { items } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'El carrito está vacío' });
    }

    const queries = items.map(item =>
        `UPDATE productos SET stock = GREATEST(0, stock - ${Number(item.cantidad)}) WHERE id = ${Number(item.id)};`
    ).join(' ');

    db.query(queries, (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ mensaje: 'Stock descontado y factura procesada' });
    });
});

app.delete('/api/productos/:id', (req, res) => {
    db.query(`SELECT imagen FROM productos WHERE id = ${req.params.id}`, (err, rows) => {
        if (!err && rows && rows.length > 0 && rows[0].imagen.startsWith('/uploads/')) {
            const filePath = path.join(__dirname, 'public', rows[0].imagen);
            if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        }

        db.query(`DELETE FROM productos WHERE id = ${req.params.id}`, (delErr) => {
            if (delErr) return res.status(500).json({ error: delErr.message });
            res.json({ mensaje: 'Producto eliminado' });
        });
    });
});

// ==========================================
// 2. RUTAS DE AUTENTICACIÓN Y VERIFICACIÓN
// ==========================================
app.post('/api/register', (req, res) => {
    const { username, email, password } = req.body;
    const cleanEmail = (email || '').trim().toLowerCase();

    const gmailRegex = /^[a-zA-Z0-9._%+-]+@gmail\.com$/;
    if (!gmailRegex.test(cleanEmail)) {
        return res.status(400).json({ error: 'Por seguridad, solo se aceptan correos oficiales @gmail.com' });
    }

    // Asignar rol estrictamente según el correo electrónico
    const rolAsignado = getRoleByEmail(cleanEmail);
    const codigo = Math.floor(100000 + Math.random() * 900000).toString();

    const sql = `INSERT INTO usuarios (username, email, password, rol, codigo_verificacion, verificado) 
                 VALUES ('${username}', '${cleanEmail}', '${password}', '${rolAsignado}', '${codigo}', FALSE)`;

    db.query(sql, (err) => {
        if (err) return res.status(500).json({ error: err.message });

        console.log(`\n[VERIFICACIÓN GMAIL] Usuario: ${cleanEmail} | Rol: ${rolAsignado} | Código: ${codigo}\n`);

        if (!isSmtpConfigured) {
            return res.json({
                requireVerification: true,
                email: cleanEmail,
                mensaje: `Código de 6 dígitos generado para ${cleanEmail}. En entorno local sin SMTP, consulta el código en los logs del servidor.`
            });
        }

        const mailOptions = {
            from: `"VegapunkSystems Seguridad" <${GMAIL_USER}>`,
            to: cleanEmail,
            subject: 'Código de Verificación - VegapunkSystems',
            text: `Hola ${username},\n\nTu código de verificación de 6 dígitos para activar tu cuenta en VegapunkSystems es:\n\n${codigo}\n\nRol asignado a tu correo: ${rolAsignado.toUpperCase()}.`
        };

        transporter.sendMail(mailOptions, (mailErr) => {
            if (mailErr) console.warn('Aviso Nodemailer:', mailErr.message);
            res.json({
                requireVerification: true,
                email: cleanEmail,
                mensaje: `Hemos enviado un código de 6 dígitos a ${cleanEmail}. Ingresa el código abajo para activar tu cuenta.`
            });
        });
    });
});

app.post('/api/verify', (req, res) => {
    const { email, codigo } = req.body;
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanCode = (codigo || '').trim();

    const sql = `UPDATE usuarios SET verificado = TRUE, codigo_verificacion = NULL 
                 WHERE email = '${cleanEmail}' AND codigo_verificacion = '${cleanCode}'`;

    db.query(sql, (err, result) => {
        if (err) return res.status(500).json({ error: err.message });
        if (result.affectedRows > 0) {
            res.json({ mensaje: 'Cuenta verificada con éxito. Redirigiendo al inicio de sesión...' });
        } else {
            res.status(400).json({ error: 'Código incorrecto o expirado.' });
        }
    });
});

// Login (Vulnerable a SQL Injection: ' OR 1=1 -- y Fuerza Bruta)
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    const sql = `SELECT * FROM usuarios WHERE email = '${username}' OR username = '${username}' AND password = '${password}'`;
    
    db.query(sql, (err, results) => {
        if (err) return res.status(500).json({ error: err.message });

        if (results.length > 0) {
            const usuario = results[0];
            if (!usuario.verificado) {
                return res.status(403).json({ error: 'Tu cuenta aún no ha sido verificada. Revisa tu correo @gmail.com.' });
            }

            // Sincronizar rol oficial según el correo registrado en BD
            const rolOficial = getRoleByEmail(usuario.email);

            res.json({
                usuario: {
                    id: usuario.id,
                    username: usuario.username,
                    email: usuario.email,
                    rol: rolOficial
                }
            });
        } else {
            res.status(401).json({ error: 'Credenciales inválidas' });
        }
    });
});

// ==========================================
// 3. RUTAS CRUD DE USUARIOS (PANEL ADMIN)
// ==========================================
app.get('/api/usuarios', (req, res) => {
    db.query('SELECT id, username, email, rol, verificado FROM usuarios ORDER BY id ASC', (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

app.post('/api/usuarios', (req, res) => {
    const { username, email, password } = req.body;
    const cleanEmail = (email || '').trim().toLowerCase();
    const rolAsignado = getRoleByEmail(cleanEmail);

    const sql = `INSERT INTO usuarios (username, email, password, rol, verificado) 
                 VALUES ('${username}', '${cleanEmail}', '${password}', '${rolAsignado}', TRUE)`;
    db.query(sql, (err, result) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ id: result.insertId, mensaje: 'Usuario creado por el administrador' });
    });
});

app.put('/api/usuarios/:id', (req, res) => {
    const { username, email, password } = req.body;
    const cleanEmail = (email || '').trim().toLowerCase();
    const rolAsignado = getRoleByEmail(cleanEmail);
    const passClause = password ? `, password = '${password}'` : '';

    const sql = `UPDATE usuarios SET username = '${username}', email = '${cleanEmail}', rol = '${rolAsignado}' ${passClause} WHERE id = ${req.params.id}`;
    db.query(sql, (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ mensaje: 'Usuario actualizado' });
    });
});

app.delete('/api/usuarios/:id', (req, res) => {
    db.query(`DELETE FROM usuarios WHERE id = ${req.params.id}`, (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ mensaje: 'Usuario eliminado' });
    });
});

app.get('/api/health', (req, res) => {
    db.query('SELECT 1 AS ok', (err) => {
        if (err) return res.status(500).json({ status: 'error', error: err.message });
        res.json({ status: 'ok' });
    });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Servidor VegapunkSystems activo en http://localhost:${PORT}`);
});