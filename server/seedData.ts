import type { Category, DeliveryZone, Product, StoreSettings } from '../src/types/menu.ts';

export const DEFAULT_SETTINGS: StoreSettings = {
  storeName: 'Juancho Pizza & Tradición',
  storeTagline: 'Pizza artesanal, parrilla y tradición en cada bocado',
  whatsappNumber: '573045910252',
  whatsappDisplay: '304 5910252',
  scheduleText: 'Martes a Domingo · 4:00 p. m. – 11:30 p. m.',
  addressText: 'Atención en mesa, para recoger y domicilio',
  showPhotos: true,
};

export const INITIAL_CATEGORIES: Category[] = [
  { id: 1, slug: 'entradas', name: 'Entradas de la Casa', description: 'Para abrir el apetito antes del plato fuerte', sortOrder: 1, active: true },
  { id: 2, slug: 'pizzas-tradicionales', name: 'Pizzas Tradicionales', description: 'Masa artesanal disponible en Small, Medium y Large', sortOrder: 2, active: true },
  { id: 3, slug: 'pizzas-especiales', name: 'Pizzas Especiales', description: 'Recetas exclusivas de la casa en tres tamaños', sortOrder: 3, active: true },
  { id: 4, slug: 'hamburguesas', name: 'Hamburguesas', description: 'En pan de papa con carnes tipo smash o tradicional', sortOrder: 4, active: true },
  { id: 5, slug: 'asados', name: 'Asados', description: 'Cortes a la plancha con papa francesa y ensalada', sortOrder: 5, active: true },
  { id: 6, slug: 'desgranados', name: 'Desgranados', description: 'Gratinados con queso, papa ripio y maíz dulce', sortOrder: 6, active: true },
  { id: 7, slug: 'perros', name: 'Perros', description: 'Perros calientes artesanales en pan de papa', sortOrder: 7, active: true },
  { id: 8, slug: 'cocteles', name: 'Cocteles', description: 'Mojitos, margaritas, sangría y copa de vino', sortOrder: 8, active: true },
  { id: 9, slug: 'micheladas', name: 'Micheladas', description: 'Refrescantes combinaciones con frutas y sodas', sortOrder: 9, active: true },
  { id: 10, slug: 'bebidas', name: 'Bebidas', description: 'Limonadas frescas, aguas y gaseosas', sortOrder: 10, active: true },
];

export const INITIAL_DELIVERY_ZONES: DeliveryZone[] = [
  { id: 1, name: 'Zona Centro / Cercana', fee: 4000, active: true },
  { id: 2, name: 'Zona Norte / Cabecera', fee: 6000, active: true },
  { id: 3, name: 'Zona Sur / Occidente', fee: 7000, active: true },
  { id: 4, name: 'Área Metropolitana / Extendida', fee: 9000, active: true },
];

interface SeedProductDef {
  id: number;
  categoryId: number;
  name: string;
  description: string;
  price?: number;
  featured?: boolean;
  variants?: Array<{ name: string; price: number }>;
}

const RAW_PRODUCTS: SeedProductDef[] = [
  // 1. Entradas de la Casa
  {
    id: 1,
    categoryId: 1,
    name: 'Fries',
    description: 'Papas a la francesa acompañado con tocineta, salsa de la casa y queso.',
    price: 13000,
    featured: true,
  },
  {
    id: 2,
    categoryId: 1,
    name: 'Bordes de queso',
    description: 'Adicional de borde relleno de queso mozzarella fundido según el tamaño de tu pizza.',
    variants: [
      { name: 'Small', price: 6000 },
      { name: 'Medium', price: 8000 },
      { name: 'Large', price: 10000 },
    ],
  },

  // 2. Pizzas Tradicionales
  {
    id: 3,
    categoryId: 2,
    name: 'Jamón & Queso',
    description: 'Jamón seleccionado sobre salsa de tomate artesanal y queso mozzarella fundido.',
    variants: [
      { name: 'Small', price: 23000 },
      { name: 'Medium', price: 32000 },
      { name: 'Large', price: 40000 },
    ],
  },
  {
    id: 4,
    categoryId: 2,
    name: 'Primavera',
    description: 'Fresca combinación tradicional con vegetales seleccionados y mozzarella.',
    variants: [
      { name: 'Small', price: 24000 },
      { name: 'Medium', price: 32000 },
      { name: 'Large', price: 40000 },
    ],
  },
  {
    id: 5,
    categoryId: 2,
    name: 'Pollo & Champiñones',
    description: 'Pechuga de pollo desmechada, champiñones frescos y queso mozzarella.',
    featured: true,
    variants: [
      { name: 'Small', price: 28000 },
      { name: 'Medium', price: 36000 },
      { name: 'Large', price: 45000 },
    ],
  },
  {
    id: 6,
    categoryId: 2,
    name: 'Pollo & Jamón',
    description: 'Dúo clásico de pollo jugoso y jamón ahumado con abundante mozzarella.',
    variants: [
      { name: 'Small', price: 26000 },
      { name: 'Medium', price: 35000 },
      { name: 'Large', price: 46000 },
    ],
  },
  {
    id: 7,
    categoryId: 2,
    name: 'Hawaiana',
    description: 'Trozos dulces de piña, jamón tradicional y queso mozzarella fundido.',
    variants: [
      { name: 'Small', price: 25000 },
      { name: 'Medium', price: 34000 },
      { name: 'Large', price: 42000 },
    ],
  },
  {
    id: 8,
    categoryId: 2,
    name: 'Peperoni',
    description: 'Generosas láminas de pepperoni crujiente sobre salsa de la casa y mozzarella.',
    featured: true,
    variants: [
      { name: 'Small', price: 27000 },
      { name: 'Medium', price: 37000 },
      { name: 'Large', price: 47000 },
    ],
  },

  // 3. Pizzas Especiales
  {
    id: 9,
    categoryId: 3,
    name: 'Formaggi Spicci',
    description: 'Mozzarella fundido, miel picante, doble tajada de queso gouda & parmesano rallado.',
    featured: true,
    variants: [
      { name: 'Small', price: 30000 },
      { name: 'Medium', price: 38000 },
      { name: 'Large', price: 48000 },
    ],
  },
  {
    id: 10,
    categoryId: 3,
    name: 'Dolci',
    description: 'Una mezcla irresistible de sabores con trozos dulces de durazno, jamón, tocineta & mozzarella fundido.',
    variants: [
      { name: 'Small', price: 28000 },
      { name: 'Medium', price: 35000 },
      { name: 'Large', price: 45000 },
    ],
  },
  {
    id: 11,
    categoryId: 3,
    name: 'La Casa de Juancho',
    description: 'Lomito de carne, cebolla caramelizada, granos de maíz dulce & láminas de pepperoni sobre una base de queso mozzarella.',
    featured: true,
    variants: [
      { name: 'Small', price: 35000 },
      { name: 'Medium', price: 45000 },
      { name: 'Large', price: 55000 },
    ],
  },
  {
    id: 12,
    categoryId: 3,
    name: 'Mister Juanchito',
    description: 'Una explosión de sabor: butifarra, salchicha ranchera, pollo y chorizo, champiñones en una base de queso mozzarella y salsa tártara.',
    variants: [
      { name: 'Small', price: 38000 },
      { name: 'Medium', price: 48000 },
      { name: 'Large', price: 60000 },
    ],
  },
  {
    id: 13,
    categoryId: 3,
    name: 'La Consentida de Juancho',
    description: 'Una explosión de sabor con pollo grille, tocineta, queso parmesano y salsa ranch.',
    variants: [
      { name: 'Small', price: 36000 },
      { name: 'Medium', price: 46000 },
      { name: 'Large', price: 58000 },
    ],
  },

  // 4. Hamburguesas
  {
    id: 14,
    categoryId: 4,
    name: 'Tradicional',
    description: 'Pan de papa, carne tradicional, salsa de la casa, queso, tocineta & vegetales frescos.',
    price: 20000,
  },
  {
    id: 15,
    categoryId: 4,
    name: 'Bumanguesa',
    description: 'Pan de papa, carne tradicional, pollo desmechado, salsa tártara, queso, tocineta & vegetales frescos.',
    price: 26000,
    featured: true,
  },
  {
    id: 16,
    categoryId: 4,
    name: 'Cheese',
    description: 'Pan de papa, 3 carnes tipo smash con tocineta, quesos, jamón, salsa de la casa y mermelada de tocineta.',
    price: 30000,
  },
  {
    id: 17,
    categoryId: 4,
    name: 'Juanchito',
    description: 'Pan de papa, 2 carnes tipo smash con tocineta, quesos, salsa de la casa & vegetales.',
    price: 25000,
  },
  {
    id: 18,
    categoryId: 4,
    name: 'Mansion Juancho',
    description: 'Pan de papa, 2 carnes tipo smash, jamón, tocineta, queso cheddar, salsa de la casa & pimentón caramelizado.',
    price: 30000,
  },

  // 5. Asados
  {
    id: 19,
    categoryId: 5,
    name: 'Pechuga',
    description: 'Papa francesa, ensalada de la casa, pechuga asada a la plancha.',
    price: 25000,
  },
  {
    id: 20,
    categoryId: 5,
    name: 'Lomo',
    description: 'Papa francesa, ensalada de la casa, lomo de cerdo asado a la plancha.',
    price: 25000,
  },
  {
    id: 21,
    categoryId: 5,
    name: 'Mixto',
    description: 'Papa francesa o patacones, queso frito, chorizo, ensalada de la casa, pechuga y lomito a la plancha.',
    price: 30000,
    featured: true,
  },

  // 6. Desgranados
  {
    id: 22,
    categoryId: 6,
    name: 'Pollo',
    description: 'Papa francesa, pollo, papa ripio, queso gratinado, salsa de la casa y maíz.',
    price: 25000,
  },

  // 7. Perros
  {
    id: 23,
    categoryId: 7,
    name: 'Tradicional',
    description: 'Pan de papa, salchicha americana, quesos, tocineta y papa fosforito.',
    price: 15000,
  },
  {
    id: 24,
    categoryId: 7,
    name: 'Italo-Hawaiano',
    description: 'Pan de papa, salchicha ranchera, piña, tocineta, salsa de la casa.',
    price: 18000,
  },
  {
    id: 25,
    categoryId: 7,
    name: 'Estelar',
    description: 'Pan de papa, salchicha suiza, salsa de quesos, cebolla crunchy, maíz & tocineta.',
    price: 20000,
  },

  // 8. Cocteles
  { id: 26, categoryId: 8, name: 'Piña colada', description: 'Coctel cremoso tropical con piña y crema de coco.', price: 20000 },
  { id: 27, categoryId: 8, name: 'Mojito', description: 'Clásico mojito refrescante con hierbabuena y limón.', price: 18000 },
  { id: 28, categoryId: 8, name: 'Mojito Maracuya', description: 'Mojito artesanal infusionado con pulpa de maracuyá.', price: 18000 },
  { id: 29, categoryId: 8, name: 'Mojito Fresa', description: 'Mojito refrescante con fresas frescas maceradas.', price: 18000 },
  { id: 30, categoryId: 8, name: 'Mojito Lulo', description: 'Mojito cítrico preparado con lulo colombiano.', price: 18000 },
  { id: 31, categoryId: 8, name: 'Margarita Tamarindo', description: 'Margarita equilibrada con toque ácido y dulce de tamarindo.', price: 15000 },
  { id: 32, categoryId: 8, name: 'Margarita Frutos Rojos', description: 'Margarita frutal con mezcla de frutos rojos.', price: 15000 },
  { id: 33, categoryId: 8, name: 'Margarita Frutos Amarillos', description: 'Margarita tropical con frutos amarillos.', price: 15000 },
  { id: 34, categoryId: 8, name: 'Margarita Maracuya', description: 'Margarita clásica con maracuyá natural.', price: 15000 },
  { id: 35, categoryId: 8, name: 'Margarita Corozo', description: 'Margarita de sabor intenso preparada con corozo.', price: 15000 },
  { id: 36, categoryId: 8, name: 'Copa Sangría', description: 'Sangría de vino tinto con trozos de fruta fresca.', price: 20000 },
  { id: 37, categoryId: 8, name: 'Tinto de verano', description: 'Vino tinto frío con toque cítrico refrescante.', price: 20000 },
  { id: 38, categoryId: 8, name: 'Copa de vino tinto', description: 'Copa servida de vino tinto de la casa.', price: 12000 },

  // 9. Micheladas
  { id: 39, categoryId: 9, name: 'Soda', description: 'Michelada clásica preparada con soda y limón.', price: 8000 },
  { id: 40, categoryId: 9, name: 'Kola', description: 'Michelada tradicional con kola.', price: 8000 },
  { id: 41, categoryId: 9, name: 'Ginger', description: 'Michelada refrescante con ginger ale.', price: 8000 },
  { id: 42, categoryId: 9, name: 'Frutos Rojos', description: 'Michelada especial con reducción de frutos rojos.', price: 12000 },
  { id: 43, categoryId: 9, name: 'Frutos Verdes', description: 'Michelada ácida y refrescante con frutos verdes.', price: 12000 },
  { id: 44, categoryId: 9, name: 'Frutos Amarillos', description: 'Michelada tropical con frutos amarillos.', price: 12000 },
  { id: 45, categoryId: 9, name: 'Rosas', description: 'Michelada aromática sabor a rosas.', price: 10000 },
  { id: 46, categoryId: 9, name: 'Sandía', description: 'Michelada frutal con sabor a sandía fresca.', price: 10000 },
  { id: 47, categoryId: 9, name: 'Cereza', description: 'Michelada dulce y refrescante sabor cereza.', price: 10000 },
  { id: 48, categoryId: 9, name: 'Granadilla', description: 'Michelada suave preparada con granadilla.', price: 10000 },
  { id: 49, categoryId: 9, name: 'Mango Biche', description: 'Michelada con mango biche, sal y limón.', price: 10000 },

  // 10. Bebidas
  { id: 50, categoryId: 10, name: 'Limonada natural', description: 'Limonada recién exprimida bien fría.', price: 10000 },
  { id: 51, categoryId: 10, name: 'Limonada cerezada', description: 'Limonada natural mezclada con cereza.', price: 12000 },
  { id: 52, categoryId: 10, name: 'Limonada de coco', description: 'Cremosa limonada de coco preparada al momento.', price: 15000 },
  { id: 53, categoryId: 10, name: 'Agua natural', description: 'Botella de agua purificada sin gas.', price: 4000 },
  { id: 54, categoryId: 10, name: 'Agua con gas', description: 'Botella de agua mineral con gas.', price: 4000 },
  { id: 55, categoryId: 10, name: 'Agua saborizada', description: 'Botella de agua saborizada refrescante.', price: 3000 },
  { id: 56, categoryId: 10, name: 'Soda', description: 'Soda personal fría.', price: 3000 },
  { id: 57, categoryId: 10, name: 'Gaseosa personales', description: 'Gaseosa personal fría (indicar sabor en observaciones).', price: 5000 },
];

export function buildInitialProducts(): Product[] {
  const categoryMap = new Map(INITIAL_CATEGORIES.map((c) => [c.id, c]));
  let variantCounter = 1;

  return RAW_PRODUCTS.map((item, idx) => {
    const category = categoryMap.get(item.categoryId)!;
    const hasVariants = Boolean(item.variants && item.variants.length > 0);
    const variants = (item.variants ?? []).map((v, vIdx) => ({
      id: variantCounter++,
      productId: item.id,
      name: v.name,
      price: v.price,
      sortOrder: vIdx + 1,
    }));

    return {
      id: item.id,
      categoryId: item.categoryId,
      categorySlug: category.slug,
      categoryName: category.name,
      name: item.name,
      description: item.description,
      price: hasVariants ? variants[0].price : (item.price ?? 0),
      hasVariants,
      variants,
      imageUrl: '',
      showPhoto: true,
      available: true,
      featured: Boolean(item.featured),
      sortOrder: idx + 1,
    };
  });
}
