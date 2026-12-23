# Juancho Pizza & Tradición — Menú Digital y Pedidos por WhatsApp

Carta digital interactiva diseñada para que tus clientes exploren todos los platos de forma rápida desde el celular o computador, personalicen cada orden sin necesidad de registrarse y envíen su pedido completo directamente al WhatsApp del restaurante (**304 5910252**).

---

## Cómo Funciona el Menú

![Funcionamiento del Menú — Juancho Pizza & Tradición](src/assets/images/infografia_menu_juancho_final_1797988775304.jpg)

### 1. Navegación compacta en acordeón y fotografías
- **Una categoría a la vez:** Al tocar una categoría, las demás se cierran suavemente y la pantalla sube automáticamente al inicio de la categoría elegida para recorrer los platos de arriba hacia abajo.
- **Buscador instantáneo:** Encuentra rápidamente cualquier pizza, hamburguesa, perro, asado o bebida por nombre o ingrediente.
- **Miniaturas y vista ampliada:** Cada plato muestra una fotografía cuadrada compacta que se amplía en pantalla completa al tocarla, con respaldo visual automático por categoría.

### 2. Personalización del plato y carrito sin registro
- **Tamaños al instante:** En pizzas y platos con porciones (`Small`, `Medium`, `Large`), selecciona el tamaño deseado en la misma fila y agrégalo con un toque.
- **Observaciones por producto y generales:** El cliente puede añadir notas específicas en cada plato (por ejemplo *"sin cebolla"* o *"salsa aparte"*) y aclaraciones generales antes de confirmar.
- **Control en el carrito:** Ajuste rápido de cantidades, eliminación de productos y cálculo en tiempo real del subtotal.

### 3. Modalidades de servicio y formas de pago
- **Domicilio:** Selección de barrio o zona con cálculo automático del costo de envío, dirección exacta y punto de referencia.
- **Para recoger:** Elección rápida de la hora estimada para pasar por el pedido en el local.
- **Para la mesa:** Registro de número de mesa y cantidad de personas para agilizar la atención presencial.
- **Medios de pago:** **Efectivo** (con calculadora automática de cambio), **Nequi**, **Daviplata** y **Datáfono**.

### 4. Envío por WhatsApp y administración de la carta
- **Mensaje listo para WhatsApp:** Al confirmar, se genera un resumen claro con código de pedido, datos de entrega, detalle con observaciones y total a pagar para enviarlo en un toque al **304 5910252** (o copiarlo).
- **Gestión del menú:** Desde el panel administrativo protegido se pueden actualizar precios, marcar platos agotados, ajustar zonas de domicilio, subir fotografías propias y activar o desactivar fotos por plato o en todo el menú.

---

## Categorías de la Carta

- **Entradas**
- **Pizzas Tradicionales**
- **Pizzas Especiales**
- **Hamburguesas**
- **Asados**
- **Desgranados**
- **Perros**
- **Cócteles**
- **Micheladas**
- **Bebidas**

---

## Cómo Funciona el Panel de Administración

El restaurante cuenta con un panel privado de administración (accesible desde `/admin` o desde el enlace **Panel de administración** al final de la carta) diseñado para actualizar todo el menú en segundos sin conocimientos técnicos.

### Acceso seguro
- **Primera visita:** Al entrar por primera vez, el sistema permite crear un usuario y contraseña de administrador para proteger el catálogo y los pedidos.
- **Ingresos posteriores:** Basta con iniciar sesión con ese usuario y contraseña para gestionar la tienda.

### 1. Gestión de Pedidos (**Pedidos**)
- Visualiza cada pedido recibido desde el menú con su código único, fecha y hora, datos del cliente, modalidad (**Domicilio**, **Para recoger** o **Para la mesa**) y método de pago.
- Revisa el detalle completo de platos, tamaños, observaciones por producto y notas generales del pedido.
- Filtra pedidos por estado (**Pendiente**, **En preparación**, **Entregado**, **Cancelado**) y actualiza su avance directamente desde la tabla.

### 2. Edición del Catálogo y Fotografías (**Menú y Precios**)
- **Crear y editar platos:** Agrega nuevos platos o modifica nombre, descripción, categoría, precio único o precios por tamaño (`Small`, `Medium`, `Large`).
- **Disponibilidad al instante:** Cambia cualquier producto entre **Disponible** y **Agotado** con un clic; los platos agotados dejan de mostrarse en la carta pública de inmediato.
- **Control total de fotografías:**
  - **Interruptor general:** Habilita o deshabilita todas las fotos del menú público en un solo botón.
  - **Control por plato:** Activa o oculta la foto de platos específicos (**Visible / Oculta**) manteniendo activas las demás.
  - **Subida o enlace:** Carga una fotografía desde tu celular o computador, pega una URL externa o deja el respaldo visual automático según la categoría del plato.

### 3. Organización de Secciones (**Categorías**)
- Crea nuevas categorías, edita sus nombres o descripciones y ajusta el orden en que aparecen en el acordeón de la carta.

### 4. Tarifas y Datos del Negocio (**Domicilio y Ajustes**)
- **Zonas de domicilio:** Agrega, edita o elimina barrios y sectores con su respectiva tarifa de envío.
- **Ajustes del restaurante:** Actualiza el nombre comercial, el número de WhatsApp receptor de pedidos, la frase principal, el horario de atención, el texto de ubicación y la visibilidad general de fotografías.

