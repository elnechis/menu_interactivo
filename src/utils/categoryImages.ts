import type { Product } from '../types/menu.ts';

const PIZZA_IMG = '/src/assets/images/dish_pizza_1797963532450.jpg';
const BURGER_IMG = '/src/assets/images/dish_burger_1797963533061.jpg';
const ASADO_IMG = '/src/assets/images/dish_asado_1797963532747.jpg';
const PERRO_FRIES_IMG = '/src/assets/images/dish_perro_fries_1797963532463.jpg';
const COCTEL_IMG = '/src/assets/images/dish_coctel_1797963533197.jpg';
const MICHELADA_BEBIDAS_IMG = '/src/assets/images/dish_michelada_limonada_1797963534535.jpg';

const SLUG_TO_FALLBACK: Record<string, string> = {
  entradas: PERRO_FRIES_IMG,
  'pizzas-tradicionales': PIZZA_IMG,
  'pizzas-especiales': PIZZA_IMG,
  hamburguesas: BURGER_IMG,
  asados: ASADO_IMG,
  desgranados: ASADO_IMG,
  perros: PERRO_FRIES_IMG,
  cocteles: COCTEL_IMG,
  micheladas: MICHELADA_BEBIDAS_IMG,
  bebidas: MICHELADA_BEBIDAS_IMG,
};

export function getCategoryFallbackImage(categorySlug: string, categoryName = ''): string {
  if (SLUG_TO_FALLBACK[categorySlug]) {
    return SLUG_TO_FALLBACK[categorySlug];
  }
  const text = `${categorySlug} ${categoryName}`.toLowerCase();
  if (text.includes('pizza')) return PIZZA_IMG;
  if (text.includes('hamburg') || text.includes('burger')) return BURGER_IMG;
  if (text.includes('asado') || text.includes('desgranad') || text.includes('carne')) return ASADO_IMG;
  if (text.includes('perro') || text.includes('entrada') || text.includes('fries')) return PERRO_FRIES_IMG;
  if (text.includes('coctel') || text.includes('mojito') || text.includes('vino')) return COCTEL_IMG;
  if (text.includes('michelada') || text.includes('bebida') || text.includes('limonada')) return MICHELADA_BEBIDAS_IMG;
  return PIZZA_IMG;
}

export function sanitizeClientImageUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/api/uploads/') ||
    trimmed.startsWith('/src/assets/')
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Reject malformed or non-HTTP(S) schemes such as javascript: or data:
  }
  return '';
}

export function resolveProductImage(product: Pick<Product, 'imageUrl' | 'categorySlug' | 'categoryName'>): string {
  const safeUrl = sanitizeClientImageUrl(product.imageUrl || '');
  if (safeUrl) {
    return safeUrl;
  }
  return getCategoryFallbackImage(product.categorySlug, product.categoryName);
}

