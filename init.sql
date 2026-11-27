SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS hardware_store CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE hardware_store;

CREATE TABLE IF NOT EXISTS usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(100) NOT NULL,
    rol VARCHAR(50) DEFAULT 'comprador',
    codigo_verificacion VARCHAR(10) DEFAULT NULL,
    verificado BOOLEAN DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS productos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(150) NOT NULL,
    categoria VARCHAR(100) NOT NULL,
    descripcion TEXT,
    precio DECIMAL(10,2) NOT NULL,
    stock INT NOT NULL DEFAULT 0,
    imagen VARCHAR(255) NOT NULL
);

-- Cuentas oficiales del equipo (Ya verificadas para entrar directo desde el Login)
INSERT INTO usuarios (username, email, password, rol, verificado) VALUES
('Luis Admin', 'luis@gmail.com', 'admin123', 'administrador', TRUE),
('Kikuchi', 'kikuchi@gmail.com', 'vendedor123', 'vendedor', TRUE),
('Danny', 'danny@gmail.com', 'vendedor123', 'vendedor', TRUE),
('Pacheco', 'pacheco@gmail.com', 'vendedor123', 'vendedor', TRUE),
('Cliente Demo', 'cliente@gmail.com', 'comprador123', 'comprador', TRUE);

-- Catálogo inicial para que la vista pública muestre productos desde el inicio
INSERT INTO productos (nombre, categoria, descripcion, precio, stock, imagen) VALUES
('PC Gamer Titan — Ryzen 7 + RTX 4070 Super', 'PC Armadas', 'Equipo completo armado: Ryzen 7 7800X3D, RTX 4070 Super 12GB, 32GB RAM DDR5 6000MHz, 1TB NVMe Gen4 y fuente 750W 80+ Gold.', 1699.99, 5, 'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=700&q=80'),
('PC Workstation & Gaming — Core i5 + RTX 4060', 'PC Armadas', 'Intel Core i5-13400F, NVIDIA RTX 4060 8GB, 16GB RAM DDR4, SSD NVMe 1TB, gabinete ATX con flujo de aire optimizado.', 949.99, 8, 'https://images.unsplash.com/photo-1593640408182-31c70c8268f5?auto=format&fit=crop&w=700&q=80'),
('NVIDIA GeForce RTX 4080 Super 16GB GDDR6X', 'Gráficas', 'Tarjeta gráfica de triple ventilador con soporte para DLSS 3, Ray Tracing avanzado y salidas HDMI 2.1 / DisplayPort 1.4a.', 1049.00, 4, 'https://images.unsplash.com/photo-1591488320449-011701bb6704?auto=format&fit=crop&w=700&q=80'),
('AMD Ryzen 7 7800X3D (Socket AM5)', 'CPU', 'Procesador de 8 núcleos y 16 hilos con tecnología 3D V-Cache de 96MB, frecuencia boost de hasta 5.0 GHz.', 399.99, 12, 'https://images.unsplash.com/photo-1555617981-dac3880eac6e?auto=format&fit=crop&w=700&q=80'),
('Sony PlayStation 5 Slim (Edición con Lector)', 'Consolas', 'Consola PS5 con 1TB SSD ultra rápido, mando inalámbrico DualSense incluido, salida 4K a 120Hz.', 499.99, 10, 'https://images.unsplash.com/photo-1606813907291-d86efa9b94db?auto=format&fit=crop&w=700&q=80'),
('Samsung 990 PRO 2TB NVMe M.2 PCIe 4.0', 'Almacenamiento', 'Unidad de estado sólido M.2 NVMe con velocidades de lectura de hasta 7,450 MB/s y escritura de 6,900 MB/s.', 179.99, 18, 'https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?auto=format&fit=crop&w=700&q=80'),
('Control GTA VI', 'Consolas', 'DualSense Edición Limitada GTA VI', 84.99, 5, '/uploads/1794953938816-Control-GTA-VI.jpg');
