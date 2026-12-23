# Juancho Pizza & Tradición — Menú Web, Carrito WhatsApp y Panel Admin

Aplicación web responsive para pedidos en línea vía WhatsApp (`304 5910252`) con menú en acordeón, fotografías configurables por plato y a nivel general, observaciones por producto y por pedido, tres modalidades (**Domicilio**, **Para recoger** y **Para la mesa**) y panel administrativo protegido en `/admin`.

## Cómo Funciona el Menú

![Funcionamiento del Menú — Juancho Pizza & Tradición](src/assets/images/infografia_menu_juancho_final_1797988775304.jpg)

1. **Menú en acordeón:** 10 categorías organizadas para abrir una a la vez con desplazamiento automático al inicio, buscador instantáneo y miniaturas cuadradas ampliables.
2. **Personaliza tu plato:** Selector rápido de tamaño (`Small`, `Medium`, `Large`) y observaciones individuales o generales del pedido sin necesidad de registro.
3. **Modalidad y pago:** Soporte completo para **Domicilio** (tarifas por zona), **Para recoger** (hora estimada) o **Para la mesa**, con pago en **Efectivo** (cálculo de cambio), **Nequi**, **Daviplata** o **Datáfono**.
4. **WhatsApp y Panel `/admin`:** Envío directo del pedido formateado al WhatsApp **304 5910252** y gestión completa en `/admin` (pedidos, precios, categorías, zonas y visibilidad de fotografías) con persistencia en MySQL.

---

## Guía Paso a Paso: Despliegue en Subdominio de Hostinger con MySQL y GitHub Automático

Esta arquitectura está preparada para **Hostinger Node.js Web App (hPanel)** con persistencia total en **MySQL** (incluyendo categorías, platos, pedidos, ajustes y fotografías subidas desde `/admin`) y despliegues automáticos en cada `push` a GitHub.

### Paso 1: Subir el código a GitHub
1. Crea un repositorio en tu cuenta de **GitHub** (público o privado), por ejemplo `juancho-pizza-menu`.
2. Desde AI Studio usa la opción de **GitHub** para sincronizar el proyecto con ese repositorio en la rama `main` (o sube los archivos desde tu máquina con `git push -u origin main`).
3. Verifica que archivos sensibles como `.env`, `node_modules/` y `data/` permanezcan ignorados (ya están excluidos en `.gitignore`).

### Paso 2: Crear la base de datos MySQL en Hostinger
1. Ingresa a **Hostinger hPanel** → **Bases de datos** → **Gestión**.
2. Crea una nueva base de datos MySQL y anota estos datos exactos:
   - **Nombre de la base de datos** (`DB_NAME`)
   - **Usuario MySQL** (`DB_USER`)
   - **Contraseña** (`DB_PASSWORD`)
   - **Host** (`DB_HOST`): en el mismo plan de Hostinger normalmente es `localhost` (o el servidor MySQL indicado en hPanel).
   - **Puerto** (`DB_PORT`): `3306`
3. **Tablas y datos iniciales**: No necesitas importar nada manualmente; al iniciar por primera vez, el servidor crea automáticamente todas las tablas (incluida `uploaded_images` para guardar las fotos subidas desde `/admin`) y carga las 10 categorías, 57 platos y 4 zonas iniciales si la base está vacía. *(Opcionalmente puedes importar `database/schema.sql` desde phpMyAdmin).*

### Paso 3: Conectar Subdominio + GitHub en Hostinger hPanel (Despliegue Automático)
1. En **Hostinger hPanel**, ve a **Sitios web** → **Añadir sitio web** (o **Crear sitio**) → selecciona **Node.js / Aplicación Web (Web App)**.
2. Selecciona o crea tu **subdominio** (ejemplo: `carta.tudominio.com`). Hostinger aprovisionará el certificado **SSL (HTTPS)** automáticamente.
3. En origen del código selecciona **Importar repositorio Git** → **Conectar con GitHub**, autoriza tu cuenta y elige tu repositorio y la rama **`main`**.
4. Configura los parámetros de compilación y ejecución:
   - **Versión de Node.js**: `22.x` (o `24.x`; configurado también en `package.json`)
   - **Comando de instalación**: `npm install`
   - **Comando de compilación (Build command)**: `npm run build`
   - **Comando de inicio (Start command)**: `npm start`

### Paso 4: Configurar las Variables de Entorno en hPanel
En la sección **Variables de entorno** del asistente o en la configuración de tu Web App en hPanel, agrega:

```env
NODE_ENV=production
PORT=3000
DB_HOST=localhost
DB_PORT=3306
DB_USER=tu_usuario_mysql
DB_PASSWORD=tu_contrasena_mysql
DB_NAME=tu_nombre_bd_mysql
ADMIN_SESSION_SECRET=pon_aqui_una_clave_larga_y_aleatoria_de_32_caracteres
```

> **Nota sobre `/admin`:** Si dejas `ADMIN_USERNAME` y `ADMIN_PASSWORD` sin definir, al abrir por primera vez `https://tu-subdominio.com/admin` el sistema te permitirá crear tu usuario y contraseña de forma segura. Configurar `ADMIN_SESSION_SECRET` evita que tu sesión se cierre si Hostinger reinicia el servicio.

### Paso 5: Verificar Despliegue, Persistencia y Auto-Actualización
1. Haz clic en **Implementar / Deploy** en hPanel y espera a que el registro muestre que el despliegue finalizó.
2. Abre `https://tu-subdominio.com/api/health` en tu navegador: debes ver `{"ok":true,"storageMode":"mysql"}`. Si aparece `"mysql"`, tu menú, pedidos y fotos ya persisten en la base de datos de Hostinger.
3. Entra a `https://tu-subdominio.com/admin` y crea tu cuenta administradora inicial.
4. **Cómo actualizar automáticamente en cualquier momento:**
   - Cada vez que hagas cambios (en AI Studio o localmente) y los envíes a la rama `main` de tu repositorio en GitHub, Hostinger detectará el `push` automáticamente, ejecutará `npm install`, `npm run build` y reiniciará la app **sin borrar** tus pedidos, precios, ajustes ni fotografías almacenadas en MySQL.

---

## Ejecución local de referencia
- Desarrollo: `npm run dev`
- Compilación producción: `npm run build`
- Arranque producción: `npm start`
