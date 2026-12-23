import type { Product, ProductVariant } from '../types/menu.ts';

export function isPizzaCategory(categorySlug: string, categoryName = ''): boolean {
  const slug = categorySlug.toLowerCase();
  const name = categoryName.toLowerCase();
  return slug.includes('pizza') || name.includes('pizza');
}

export function isHalfAndHalfEligiblePizza(
  product: Pick<Product, 'categorySlug' | 'categoryName' | 'hasVariants' | 'variants' | 'available'>
): boolean {
  return (
    product.available &&
    product.hasVariants &&
    product.variants.length > 0 &&
    isPizzaCategory(product.categorySlug, product.categoryName)
  );
}

export function getPizzaSizeOptions(pizzas: Product[]): string[] {
  const seen = new Set<string>();
  const sizes: string[] = [];
  for (const pizza of pizzas) {
    for (const v of pizza.variants) {
      const normalized = v.name.trim();
      if (normalized && !seen.has(normalized.toLowerCase())) {
        seen.add(normalized.toLowerCase());
        sizes.push(normalized);
      }
    }
  }
  return sizes;
}

export function findVariantBySizeName(
  product: Pick<Product, 'variants'>,
  sizeName: string
): ProductVariant | null {
  const target = sizeName.trim().toLowerCase();
  return (
    product.variants.find((v) => v.name.trim().toLowerCase() === target) ?? null
  );
}

export function formatHalfAndHalfName(firstPizzaName: string, secondPizzaName: string): string {
  return `Mitad ${firstPizzaName.trim()} / Mitad ${secondPizzaName.trim()}`;
}

export function computeHalfPizzaPrice(fullPrice: number): number {
  return Math.round(fullPrice / 2);
}

export function computeHalfAndHalfPrice(firstFullPrice: number, secondFullPrice: number): number {
  return computeHalfPizzaPrice(firstFullPrice) + computeHalfPizzaPrice(secondFullPrice);
}
