import type { Product } from '../types/store';

export async function loadFallbackSeedProducts(): Promise<Product[]> {
  const { CORE_SEED_PRODUCTS } = await import('./seedProducts');
  try {
    const { DIGIKALA_EXTRA_PRODUCTS } = await import('./digikalaProducts');
    return [...CORE_SEED_PRODUCTS, ...DIGIKALA_EXTRA_PRODUCTS];
  } catch {
    return [...CORE_SEED_PRODUCTS];
  }
}
