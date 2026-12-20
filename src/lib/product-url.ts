import { slugify } from '@/lib/slug';

/** Human-readable uniform-type URL with the unchanged product UUID for exact lookup. */
export function productUrlSlug(product: { id: string; name: string; type: string }): string {
  const readable = slugify(product.type || product.name || 'uniform');
  return `${readable || 'uniform'}-${product.id}`;
}
