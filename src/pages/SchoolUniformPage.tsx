import { trackVisitorEvent } from '@/lib/visitor-track';
import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Layout } from '@/components/layout/Layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { Loader2, Phone, ArrowLeft, ShoppingCart, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { CartItem } from '@/types/product';
import { STORAGE_KEYS, storageGet, storageSet } from '@/lib/persist';
import { slugify } from '@/lib/slug';
import { ShopPriceChart } from '@/components/ShopPriceChart';
import { usePricingChart } from '@/hooks/useProductCache';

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
  stock_quantity: number;
}

interface UniformRequirement { id: string; uniform_type: string; colour: string; specification: string | null; }

interface School {
  id: string;
  name: string;
  logo_url: string | null;
}

export default function SchoolUniformPage() {
  const pricingChart = usePricingChart();
  const { schoolSlug } = useParams<{ schoolSlug: string }>();
  const navigate = useNavigate();
  const [school, setSchool] = useState<School | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [requirements, setRequirements] = useState<UniformRequirement[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [cart, setCart] = useState<CartItem[]>(() => storageGet<CartItem[]>(STORAGE_KEYS.shopCart) || []);
  const [selectedOptions, setSelectedOptions] = useState<Record<string, { size: string; quantity: number }>>({});

  useEffect(() => {
    const loadSchool = async () => {
      setIsLoading(true);
      setNotFound(false);

      const { data: schools, error } = await supabase
        .from('schools')
        .select('id, name, logo_url')
        .order('name')
        .range(0, 999);

      if (error || !schools) {
        setNotFound(true);
        setIsLoading(false);
        return;
      }

      // Accept legacy numbered URLs, then replace them with the clean school slug.
      const unnumberedLegacySlug = (schoolSlug || '').replace(/^\d+-/, '').replace(/^-+/, '');
      const validSchools = schools.filter((s) =>
        !/^(?:#+|\*+|\d+\.)\s*/.test(String(s.name || '').trim())
      );
      // Preserve previously indexed school URLs when a school's display name changes.
      // These aliases resolve old Google URLs to the current school record; the canonical
      // redirect below then moves visitors to the current clean URL.
      const legacySchoolSlugAliases: Record<string, string[]> = {
        hillcrest: ['hillcrest-international', 'hillcrest-international-school'],
        'hillcrest-international': ['hillcrest'],
        'mangu-high-school': ['-mangu-high-school'],
      };
      const requestedSlugs = new Set([
        schoolSlug || '',
        unnumberedLegacySlug,
      ]);
      const match = validSchools.find((s) => {
        const currentSlug = slugify(s.name);
        if (requestedSlugs.has(currentSlug)) return true;
        return (legacySchoolSlugAliases[currentSlug] || []).some((alias) => requestedSlugs.has(alias));
      });

      if (!match) {
        setNotFound(true);
        setIsLoading(false);
        return;
      }

      setSchool(match);

      // New many-to-many links plus the legacy school_id during the transition.
      const [{ data: schoolLinks }, { data: legacyProducts }, { data: requirementRows }] = await Promise.all([
        supabase
          .from('school_products' as any)
          .select('product:products(id, name, type, description, image_url, sizes, in_stock, stock_quantity)')
          .eq('school_id', match.id)
          .range(0, 999),
        supabase
          .from('products')
          .select('id, name, type, description, image_url, sizes, in_stock, stock_quantity')
          .eq('school_id', match.id)
          .range(0, 999),
        supabase.from('school_uniform_requirements' as any).select('id,uniform_type,colour,specification').eq('school_id', match.id).order('uniform_type'),
      ]);

      const linkedProducts = ((schoolLinks || []) as unknown as Array<{ product: Product | null }>)
        .map((link) => link.product)
        .filter((product): product is Product => Boolean(product));
      const uniqueProducts = new Map<string, Product>();
      [...linkedProducts, ...(legacyProducts || [])].forEach((product) => {
        uniqueProducts.set(product.id, {
          ...product,
          sizes: (product.sizes as unknown as ProductSize[]) || [],
        });
      });

      const mapped = [...uniqueProducts.values()].sort((a, b) => a.type.localeCompare(b.type));
      setProducts(mapped);
      setRequirements((requirementRows || []) as unknown as UniformRequirement[]);
      setIsLoading(false);
    };

    if (schoolSlug) {
      loadSchool();
    }
  }, [schoolSlug]);

  useEffect(() => {
    if (!school || !schoolSlug) return;
    const cleanSlug = slugify(school.name);
    if (schoolSlug !== cleanSlug) {
      navigate(`/uniform-shop/school/${cleanSlug}`, { replace: true });
    }
  }, [school, schoolSlug, navigate]);

  useEffect(() => {
    if (!school || !schoolSlug || schoolSlug !== slugify(school.name)) return;
    trackVisitorEvent('school_viewed', { school: school.name, meta: { name: school.name } });
  }, [school, schoolSlug]);

  useEffect(() => {
    if (!school || !schoolSlug) return;

    const title = `${school.name} Uniform | Patrichia Kavingo Store`;
    const description = `Shop ${school.name} school uniform in Nairobi. Affordable tracksuits, T-shirts, shorts and accessories at Uhuru Market, Jogoo Road. Call +254 726 075 180.`;
    const canonicalUrl = `${window.location.origin}/uniform-shop/school/${slugify(school.name)}`;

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

    // Give Google explicit school-page context after the page data is available.
    let jsonLd = document.getElementById('school-page-jsonld');
    if (!jsonLd) {
      jsonLd = document.createElement('script');
      jsonLd.id = 'school-page-jsonld';
      jsonLd.setAttribute('type', 'application/ld+json');
      document.head.appendChild(jsonLd);
    }
    jsonLd.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: title,
      description,
      url: canonicalUrl,
      isPartOf: {
        '@type': 'WebSite',
        name: 'Patrichia Kavingo Uniform Store',
        url: window.location.origin,
      },
      about: {
        '@type': 'EducationalOrganization',
        name: school.name,
        ...(school.logo_url ? { logo: school.logo_url } : {}),
      },
      breadcrumb: {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: window.location.origin },
          { '@type': 'ListItem', position: 2, name: 'School Uniforms', item: `${window.location.origin}/uniform-shop` },
          { '@type': 'ListItem', position: 3, name: `${school.name} Uniform`, item: canonicalUrl },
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
  }, [school, schoolSlug, products]);

  const handleAddProductToCart = (product: Product) => {
    const option = selectedOptions[product.id];
    const availableSizes = pricingChart[product.type]?.length ? pricingChart[product.type] : product.sizes;
    const selected = availableSizes.find((size) => size.size === (option?.size || availableSizes[0]?.size));
    if (!selected) {
      toast.error('Price or sizes are not available for this item yet. Please contact the store.');
      return;
    }
    const quantity = Math.max(1, Math.floor(option?.quantity || 1));
    const cartProduct: CartItem['product'] = {
      id: product.id,
      name: product.name,
      school: school?.name || 'General',
      type: product.type as CartItem['product']['type'],
      image: product.image_url || '',
      sizes: availableSizes,
      inStock: product.in_stock,
      description: product.description || undefined,
    };
    const nextCart = [...cart];
    const existing = nextCart.findIndex((item) => item.product.id === product.id && item.selectedSize === selected.size);
    if (existing >= 0) {
      nextCart[existing] = { ...nextCart[existing], quantity: nextCart[existing].quantity + quantity, price: nextCart[existing].price + selected.price * quantity };
    } else {
      nextCart.push({ product: cartProduct, selectedSize: selected.size, quantity, price: selected.price * quantity });
    }
    setCart(nextCart);
    storageSet(STORAGE_KEYS.shopCart, nextCart);
    toast.success(`${product.name} added to cart. You can add another uniform.`);
  };

  const handleOrderThisSchool = () => {
    if (school) {
      navigate(`/uniform-shop?school=${school.id}`);
    }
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

  if (notFound || !school) {
    return (
      <Layout>
        <div className="w-full min-w-0 max-w-2xl mx-auto py-16 text-center px-4">
          <h1 className="text-2xl font-bold mb-3">School not found</h1>
          <p className="text-muted-foreground mb-6">
            We couldn't find that school in our system yet. Search for your school below or contact us directly.
          </p>
          <Button asChild>
            <Link to="/uniform-shop">Search Schools</Link>
          </Button>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="w-full min-w-0 max-w-3xl mx-auto py-10 px-4">
        <Button variant="ghost" size="sm" asChild className="mb-4">
          <Link to="/uniform-shop">
            <ArrowLeft className="h-4 w-4 mr-1" />
            Back to school search
          </Link>
        </Button>

        <div className="flex items-center gap-4 mb-6">
          {school.logo_url && (
            <img src={school.logo_url} alt={`${school.name} logo`} className="w-16 h-16 rounded-lg object-cover" />
          )}
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-foreground">{school.name} Uniform</h1>
            <p className="text-muted-foreground">Uhuru Market, Jogoo Road, Nairobi</p>
          </div>
        </div>

        {requirements.length > 0 && (
          <section className="mb-6 rounded-xl border bg-card p-4">
            <h2 className="text-lg font-semibold mb-3">Uniform requirements</h2>
            <p className="text-sm text-muted-foreground mb-3">Required uniform types and colours for this school. Product availability is shown separately below.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {requirements.map((item) => (
                <div key={item.id} className="rounded-lg border p-3">
                  <p className="font-medium">{item.uniform_type}</p>
                  <p className="text-sm text-muted-foreground">Colour: {item.colour}</p>
                  {item.specification && <p className="text-xs text-muted-foreground mt-1">{item.specification}</p>}
                </div>
              ))}
            </div>
          </section>
        )}

        {products.length === 0 ? (
          <Card className="border-primary/20">
            <CardContent className="py-10 px-6 text-center space-y-4">
              <Badge className="mx-auto">In Stock At Our Store</Badge>
              <p className="text-xl font-bold text-foreground">Yes! We supply {school.name} uniforms</p>
              <p className="text-muted-foreground max-w-md mx-auto">
                Photos for this school aren't posted online yet, but our shelves at Uhuru Market are stocked and ready. Most orders are fitted and ready for pickup or delivery the same day you reach out — no need to wait.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
                <Button asChild size="lg">
                  <a href="tel:+254726075180"><Phone className="h-4 w-4 mr-2" />Call Now</a>
                </Button>
                <Button asChild size="lg" variant="outline" className="border-green-500 text-green-600 hover:bg-green-50">
                  <a
                    href={`https://wa.me/254726075180?text=${encodeURIComponent(`Hello! I'm looking for ${school?.name} uniforms. Can you help me?`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    WhatsApp
                  </a>
                </Button>
                <Button variant="outline" size="lg" onClick={handleOrderThisSchool}>Order Online</Button>
              </div>
              <p className="text-xs text-muted-foreground pt-2">
                Uhuru Market, Store F47, Jogoo Road, Nairobi · Open Mon–Sat, 8am–6pm
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {products.map((product) => {
              const sizes = pricingChart[product.type]?.length ? pricingChart[product.type] : product.sizes;
              const option = selectedOptions[product.id];
              return (
                <Card key={product.id} className="h-full hover:shadow-md transition-shadow">
                  {product.image_url && (
                    <img src={product.image_url} alt={product.name} className="w-full h-32 object-cover rounded-t-lg" loading="lazy" />
                  )}
                  <CardContent className="p-3 space-y-3">
                    <p className="font-medium text-sm">{product.name}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">{product.type}</Badge>
                      {product.in_stock && product.stock_quantity > 0 ? (
                        <Badge variant="outline" className="border-emerald-500 text-emerald-700">In stock · {product.stock_quantity}</Badge>
                      ) : (
                        <Badge variant="destructive">Special order · Out of stock</Badge>
                      )}
                    </div>
                    {sizes.length > 0 ? (
                      <>
                        <label className="block text-xs font-medium">Choose size
                          <select
                            className="mt-1 w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                            value={option?.size || sizes[0].size}
                            onChange={(event) => setSelectedOptions((current) => ({ ...current, [product.id]: { size: event.target.value, quantity: current[product.id]?.quantity || 1 } }))}
                          >
                            {sizes.map((size) => <option key={size.size} value={size.size}>{size.size} — KES {Number(size.price).toLocaleString('en-KE')}</option>)}
                          </select>
                        </label>
                        <label className="block text-xs font-medium">Quantity
                          <input
                            type="number" min="1" step="1"
                            className="mt-1 w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                            value={option?.quantity || 1}
                            onChange={(event) => setSelectedOptions((current) => ({ ...current, [product.id]: { size: current[product.id]?.size || sizes[0].size, quantity: Math.max(1, Number(event.target.value) || 1) } }))}
                          />
                        </label>
                        <Button className="w-full" onClick={() => handleAddProductToCart(product)}>
                          <Plus className="h-4 w-4 mr-2" /> Add to Cart
                        </Button>
                      </>
                    ) : (
                      <p className="text-sm text-muted-foreground">Please contact us for size and price details.</p>
                    )}
                  </CardContent>
                </Card>
              );
            })}
            <div className="col-span-full space-y-3">
              {cart.length > 0 && (
                <div className="rounded-xl border-2 border-accent bg-accent/10 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <ShoppingCart className="h-5 w-5" />
                    <div><p className="font-semibold">{cart.reduce((sum, item) => sum + item.quantity, 0)} items in cart</p><p className="text-sm text-muted-foreground">KES {cart.reduce((sum, item) => sum + item.price, 0).toLocaleString('en-KE')}</p></div>
                  </div>
                  <Button onClick={() => navigate('/order', { state: { cart } })}>Proceed to Order <ShoppingCart className="h-4 w-4 ml-2" /></Button>
                </div>
              )}
              <Button onClick={handleOrderThisSchool} variant="outline" className="w-full">Browse all {school.name} uniforms</Button>
            </div>
          </div>
        )}
        <ShopPriceChart />
      </div>
    </Layout>
  );
}
