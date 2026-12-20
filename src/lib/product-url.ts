import { slugify } from '@/lib/slug';

/** Human-readable, stable product URL with a short unique suffix. */
export function productUrlSlug(product: { id: string; name: string; type: string }): string {
  const readable = slugify(`${product.type || 'uniform'}-${product.name || 'product'}`);
  return `${readable || 'uniform-product'}-${product.id.slice(0, 8)}`;
}
