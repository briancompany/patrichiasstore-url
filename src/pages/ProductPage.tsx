import { trackVisitorEvent } from '@/lib/visitor-track';
import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Layout } from '@/components/layout/Layout';
import { AdBanner } from '@/components/AdBanner';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { Loader2, ArrowLeft, ShoppingCart } from 'lucide-react';
import { ShopPriceChart } from '@/components/ShopPriceChart';
import { slugify } from '@/lib/slug';
import { productUrlSlug } from '@/lib/product-url';
import { FlashCountdown } from '@/components/FlashCountdown';
import { flashDiscount, flashSoldPercent, useFlashSales } from '@/lib/flash-sales';
import { Progress } from '@/components/ui/progress';
import { ProductEnquiryButtons } from '@/components/ProductEnquiryButtons';
import { ProductImageZoom } from '@/components/ProductImageZoom';
import { toast } from 'sonner';
import { CartItem } from '@/types/product';
import { STORAGE_KEYS, storageSet } from '@/lib/persist';


interface ProductSize {
  size: string;
  price: number;
}

interface Product {
  id: string;
  name: string;
  type: string;
  description: string | null;
  image_url: string | null;
  sizes: ProductSize[];
  in_stock: boolean;
  school_id: string | null;
  schools?: { id: string; name: string; logo_url: string | null } | null;
}

export default function ProductPage() {
  const { productId: productSlug } = useParams<{ productId: string }>();
  const navigate = useNavigate();
  const [product, setProduct] = useState<Product | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const { byProduct: flashByProduct, refresh: refreshFlashSales } = useFlashSales();
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [quantity, setQuantity] = useState(1);


  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!productSlug) return;
      setIsLoading(true);
      setNotFound(false);

      // Keep old UUID links working, while resolving new readable product URLs.
      const isLegacyId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(productSlug);
      let data: any = null;
      if (isLegacyId) {
        const result = await supabase.from('products').select('id, name, type, description, image_url, sizes, in_stock, school_id').eq('id', productSlug).maybeSingle();
        data = result.data;
      } else {
        // The readable slug ends with the unchanged UUID, allowing an exact indexed lookup.
        const idMatch = productSlug.match(/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i);
        if (idMatch) {
          const result = await supabase.from('products').select('id, name, type, description, image_url, sizes, in_stock, school_id').eq('id', idMatch[1]).maybeSingle();
          if (!result.error && result.data && productUrlSlug(result.data) === productSlug) data = result.data;
        }
      }

      if (!data) {
        if (!cancelled) { setNotFound(true); setIsLoading(false); }
        return;
      }

      // Fetch school details separately; a relationship lookup must not hide a valid product.
      let school: Product['schools'] = null;
      if (data.school_id) {
        const schoolResult = await supabase.from('schools').select('id, name, logo_url').eq('id', data.school_id).maybeSingle();
        school = schoolResult.data || null;
      }
      if (cancelled) return;

      const p: Product = { ...data, schools: school, sizes: (data.sizes as unknown as ProductSize[]) || [] };
      setProduct(p);
      setIsLoading(false);
      if (isLegacyId) navigate(`/shop/product/${productUrlSlug(p)}`, { replace: true });
    };
    void load();
    return () => { cancelled = true; };
  }, [productSlug, navigate]);

  useEffect(() => {
    if (!product || !productSlug) return;
    trackVisitorEvent('product_viewed', { productId: product.id, school: product.schools?.name, meta: { name: product.name } });

    const schoolName = product.schools?.name;
    const title = schoolName
      ? `${schoolName} ${product.name} | Patrichia Kavingo Store`
      : `${product.name} | School Uniform | Patrichia Kavingo Store`;

    const lowestPrice = product.sizes.length > 0
      ? Math.min(...product.sizes.map((s) => s.price))
      : null;

    const description = schoolName
      ? `Buy ${schoolName} ${product.name} at Uhuru Market, Jogoo Road Nairobi. ${lowestPrice ? `From KES ${lowestPrice}. ` : ''}Available in-store at Patrichia Kavingo Store F47. Call +254 726 075 180.`
      : `Buy ${product.name} school uniform in Nairobi at Uhuru Market. ${lowestPrice ? `From KES ${lowestPrice}. ` : ''}Patrichia Kavingo Store F47, Jogoo Road. Call +254 726 075 180.`;

    const canonicalUrl = `${window.location.origin}/shop/product/${productUrlSlug(product)}`;

    document.title = title;

    const setMeta = (selector: string, attr: string, value: string) => {
      const el = document.querySelector(selector);
      if (el) el.setAttribute(attr, value);
    };

    let canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.rel = 'canonical';
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.href = canonicalUrl;

    for (const hreflang of ['en-KE', 'x-default']) {
      let alternateLink = document.querySelector<HTMLLinkElement>(`link[rel="alternate"][hreflang="${hreflang}"]`);
      if (!alternateLink) {
        alternateLink = document.createElement('link');
        alternateLink.rel = 'alternate';
        alternateLink.hreflang = hreflang;
        document.head.appendChild(alternateLink);
      }
      alternateLink.href = canonicalUrl;
    }

    setMeta('meta[name="description"]', 'content', description);
    setMeta('meta[property="og:title"]', 'content', title);
    setMeta('meta[property="og:description"]', 'content', description);
    setMeta('meta[property="og:url"]', 'content', canonicalUrl);
    setMeta('meta[name="twitter:title"]', 'content', title);
    setMeta('meta[name="twitter:description"]', 'content', description);

    if (product.image_url) {
      setMeta('meta[property="og:image"]', 'content', product.image_url);
      setMeta('meta[name="twitter:image"]', 'content', product.image_url);
    }

    // Product + breadcrumb structured data helps search engines understand the landing page.
    let jsonLd = document.getElementById('product-page-jsonld');
    if (!jsonLd) {
      jsonLd = document.createElement('script');
      jsonLd.id = 'product-page-jsonld';
      jsonLd.setAttribute('type', 'application/ld+json');
      document.head.appendChild(jsonLd);
    }
    jsonLd.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      description: product.description || description,
      ...(product.image_url ? { image: [product.image_url] } : {}),
      ...(schoolName ? { brand: { '@type': 'Brand', name: schoolName } } : {}),
      offers: {
        '@type': 'Offer',
        url: canonicalUrl,
        priceCurrency: 'KES',
        ...(lowestPrice !== null ? { price: lowestPrice } : {}),
        availability: product.in_stock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
        seller: {
          '@type': 'ClothingStore',
          name: 'Patrichia Kavingo Uniform Store',
          url: window.location.origin,
        },
      },
      breadcrumb: {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: window.location.origin },
          { '@type': 'ListItem', position: 2, name: 'School Uniforms', item: `${window.location.origin}/uniform-shop` },
          ...(schoolName
            ? [{ '@type': 'ListItem', position: 3, name: `${schoolName} Uniform`, item: `${window.location.origin}/uniform-shop/school/${slugify(schoolName)}` }]
            : []),
          { '@type': 'ListItem', position: schoolName ? 4 : 3, name: product.name, item: canonicalUrl },
        ],
      },
    });

    return () => {
      const currentCanonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      if (currentCanonical?.href === canonicalUrl) currentCanonical.remove();
      for (const hreflang of ['en-KE', 'x-default']) {
        const alternateLink = document.querySelector<HTMLLinkElement>(`link[rel="alternate"][hreflang="${hreflang}"]`);
        if (alternateLink?.href === canonicalUrl) alternateLink.href = `${window.location.origin}/`;
      }
    };
  }, [product, productSlug]);

  const handleOrder = () => {
    if (!product) return;
    if (product.sizes.length > 0 && !selectedSize) {
      toast.error('Please choose a size first');
      return;
    }

    const sizeEntry = product.sizes.find((s) => s.size === selectedSize);
    const activeSale = flashByProduct.get(product.id);
    const unitPrice = activeSale ? activeSale.sale_price : sizeEntry?.price ?? 0;

    if (!unitPrice) {
      toast.error('Price unavailable for this item. Please call or WhatsApp us.');
      return;
    }

    const cartItem: CartItem = {
      product: {
        id: product.id,
        name: product.name,
        school: product.schools?.name || 'General',
        type: product.type as CartItem['product']['type'],
        image: product.image_url || '',
        sizes: product.sizes,
        inStock: product.in_stock,
        description: product.description || undefined,
      },
      selectedSize: sizeEntry?.size || 'Standard',
      quantity,
      price: unitPrice * quantity,
    };

    const cart = [cartItem];
    storageSet(STORAGE_KEYS.shopCart, cart);
    trackVisitorEvent('add_to_cart', { productId: product.id, school: product.schools?.name, meta: { name: product.name, size: cartItem.selectedSize, quantity } });
    navigate('/order', { state: { cart } });
  };


  if (isLoading) {
    return (
      <Layout>
        <div className="flex justify-center items-center py-24">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </Layout>
    );
  }

  if (notFound || !product) {
    return (
      <Layout>
        <div className="w-full min-w-0 max-w-2xl mx-auto py-16 text-center px-4">
          <h1 className="text-2xl font-bold mb-3">Product not found</h1>
          <p className="text-muted-foreground mb-6">This product may no longer be available. Browse our full shop instead.</p>
          <Button asChild><Link to="/shop">Back to Shop</Link></Button>
        </div>
      </Layout>
    );
  }

  const lowestPrice = product.sizes.length > 0
    ? Math.min(...product.sizes.map((s) => s.price))
    : null;
  const sale = flashByProduct.get(product.id);

  return (
    <Layout>
      <div className="w-full min-w-0 max-w-6xl mx-auto py-8 md:py-10 px-4 sm:px-6">
        <AdBanner placement="product" className="mb-4" />
        <Button variant="ghost" size="sm" asChild className="mb-4">
          <Link to={product.schools ? `/uniform-shop/school/${slugify(product.schools.name)}` : '/shop'}>
            <ArrowLeft className="h-4 w-4 mr-1" />
            {product.schools ? `Back to ${product.schools.name}` : 'Back to Shop'}
          </Link>
        </Button>

        <div className="grid md:grid-cols-[minmax(0,1.05fr)_minmax(0,.95fr)] gap-5 md:gap-8 items-start">
          <div className="store-panel p-2 sm:p-3">
            {product.image_url ? (
              <ProductImageZoom src={product.image_url} alt={product.name} className="aspect-square" />
            ) : (
              <div className="w-full rounded-xl bg-muted aspect-square flex items-center justify-center">
                <p className="text-muted-foreground text-sm">No photo yet</p>
              </div>
            )}
          </div>

          <div className="store-panel p-5 sm:p-7 space-y-5">
            {product.schools && (
              <p className="text-sm text-muted-foreground font-medium">{product.schools.name}</p>
            )}
            <h1 className="text-2xl font-bold text-foreground">{product.name}</h1>
            <Badge variant="secondary">{product.type}</Badge>

            {product.description && <p className="text-muted-foreground">{product.description}</p>}

            {sale ? (
              <div className="space-y-3 border-y border-border py-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className="bg-destructive text-destructive-foreground">FLASH SALE</Badge>
                  <Badge variant="secondary">-{flashDiscount(sale)}%</Badge>
                  {sale.title && <span className="font-semibold text-foreground">{sale.title}</span>}
                </div>
                <div className="flex flex-wrap items-baseline gap-3">
                  <span className="text-2xl font-bold text-primary">KES {sale.sale_price.toLocaleString()}</span>
                  <span className="text-muted-foreground line-through">KES {sale.original_price.toLocaleString()}</span>
                </div>
                <p className="text-sm font-semibold text-foreground">Ends in <FlashCountdown endsAt={sale.ends_at} onEnd={refreshFlashSales} /></p>
                {sale.stock_allocated > 0 && (
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-primary">Only {sale.remaining} left at this price</p>
                    <Progress value={flashSoldPercent(sale)} className="h-2" />
                  </div>
                )}
              </div>
            ) : lowestPrice ? (
              <p className="text-xl font-bold text-primary">From KES {lowestPrice.toLocaleString()}</p>
            ) : null}

            {product.sizes.length > 0 && (
              <div>
                <p className="text-sm font-medium mb-2">Choose your size:</p>
                <div className="flex flex-wrap gap-2">
                  {product.sizes.map((s) => (
                    <button
                      key={s.size}
                      type="button"
                      onClick={() => setSelectedSize(s.size)}
                      className={`border rounded-lg px-3 py-1 text-sm transition-colors ${
                        selectedSize === s.size
                          ? 'border-primary bg-primary/10 text-primary font-semibold'
                          : 'border-border hover:border-primary/50'
                      }`}
                    >
                      <span className="font-medium">{s.size}</span>
                      <span className="text-muted-foreground ml-1">
                        KES {(sale ? sale.sale_price : s.price).toLocaleString()}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <p className="text-sm font-medium">Quantity:</p>
              <div className="flex items-center border rounded-lg">
                <Button type="button" variant="ghost" size="sm" onClick={() => setQuantity((q) => Math.max(1, q - 1))}>-</Button>
                <span className="px-3 text-sm font-semibold">{quantity}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setQuantity((q) => {
                      const cap = sale && sale.stock_allocated > 0 ? sale.remaining : 50;
                      if (q + 1 > cap) {
                        toast.error(`Only ${cap} available at this price`);
                        return q;
                      }
                      return q + 1;
                    })
                  }
                >
                  +
                </Button>
              </div>
            </div>

            <Card className="border-blue-100 mt-4 rounded-2xl shadow-sm">
              <CardContent className="py-4 space-y-3">
                <p className="text-sm font-medium">Available in-store & online — Uhuru Market, Store F47, Jogoo Road</p>
                <div className="flex flex-col gap-2">
                  <Button size="lg" className="w-full" onClick={handleOrder}><ShoppingCart className="h-4 w-4 mr-2" />Order Online</Button>
                </div>

                <ProductEnquiryButtons
                  productName={product.name}
                  productUrl={`${window.location.origin}/shop/product/${productUrlSlug(product)}`}
                  size={selectedSize || null}
                  className="flex-col sm:flex-row"
                />
                <p className="text-xs text-muted-foreground text-center">Open Mon–Sat, 8am–6pm · Countrywide delivery available</p>
              </CardContent>
            </Card>
          </div>
        </div>
        <ShopPriceChart />
      </div>
    </Layout>
  );
}
