import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { supabase } from '@/integrations/supabase/client';
import { Plus, Search, Edit, Trash2, Package, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { StockControl } from '@/components/admin/StockControl';
import { StockBadge } from '@/components/StockBadge';
import { FlashSaleManager } from '@/components/admin/FlashSaleManager';
import { usePricingChart } from '@/hooks/useProductCache';
import { ProductTypeManager } from '@/components/admin/ProductTypeManager';

interface ProductSize {
  size: string;
  price: number;
  stock?: number;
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
  school_id: string | null;
  schools?: { name: string } | null;
  school_ids?: string[];
  school_names?: string[];
}

interface School {
  id: string;
  name: string;
}

export default function AdminProducts() {
  const pricingChart = usePricingChart();
  const [products, setProducts] = useState<Product[]>([]);
  const [schools, setSchools] = useState<School[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterSchool, setFilterSchool] = useState('all');
  const [filterType, setFilterType] = useState('all');
  const [filterStock, setFilterStock] = useState('all');
  const [productTypes, setProductTypes] = useState<{ slug: string; name: string }[]>([]);

  useEffect(() => {
    fetchProducts();
    fetchSchools();
    fetchProductTypes();
  }, []);

  const fetchProducts = async () => {
    setFetchError(null);
    try {
      // The product inventory is the primary request. Optional school-assignment
      // metadata must never prevent the admin inventory from loading.
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      const [{ data: schoolLinks, error: linksError }, { data: schoolRows, error: schoolsError }] = await Promise.all([
        supabase.from('school_products' as any).select('product_id, school_id'),
        supabase.from('schools').select('id, name'),
      ]);

      if (linksError) console.error('Could not load product-school assignments:', linksError);
      if (schoolsError) console.error('Could not load school names for products:', schoolsError);

      const schoolNames = new Map((schoolRows || []).map((school) => [school.id, school.name]));
      const assignments = new Map<string, { ids: string[]; names: string[] }>();

      if (!linksError) {
        ((schoolLinks || []) as unknown as Array<{ product_id: string; school_id: string }>).forEach((link) => {
          const current = assignments.get(link.product_id) || { ids: [], names: [] };
          if (!current.ids.includes(link.school_id)) current.ids.push(link.school_id);
          const name = schoolNames.get(link.school_id);
          if (name && !current.names.includes(name)) current.names.push(name);
          assignments.set(link.product_id, current);
        });
      }

      const mapped = (data || []).map((p) => {
        const linked = assignments.get(p.id);
        const legacySchoolName = p.school_id ? schoolNames.get(p.school_id) : undefined;
        return {
          ...p,
          stock_quantity: Number(p.stock_quantity ?? 0),
          sizes: (p.sizes as unknown as ProductSize[]) || [],
          school_ids: linked?.ids.length ? linked.ids : (p.school_id ? [p.school_id] : []),
          school_names: linked?.names.length ? linked.names : (legacySchoolName ? [legacySchoolName] : []),
        };
      });
      setProducts(mapped);
    } catch (error) {
      const formatErrorValue = (value: unknown): string => {
        if (typeof value === 'string') return value;
        if (value == null) return '';
        if (value instanceof Error) return value.message;
        try {
          return JSON.stringify(value);
        } catch {
          return Object.prototype.toString.call(value);
        }
      };
      const details = error && typeof error === 'object'
        ? error as Record<string, unknown>
        : null;
      const message = details
        ? [
            formatErrorValue(details.message),
            formatErrorValue(details.details),
            formatErrorValue(details.hint),
            details.code ? `Code: ${formatErrorValue(details.code)}` : '',
          ].filter(Boolean).join(' — ') || formatErrorValue(error) || 'Unknown product loading error'
        : formatErrorValue(error) || 'Unknown product loading error';
      setFetchError(message);
      toast.error(`Could not load products: ${message}`);
      console.error('Admin product inventory fetch failed:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchProductTypes = async () => { const { data } = await supabase.from('product_types').select('slug, name').order('sort_order').order('name'); setProductTypes(data || []); };

  const fetchSchools = async () => {
    const { data } = await supabase.from('schools').select('id, name').order('name');
    setSchools(data || []);
  };

  const deleteProduct = async (id: string) => {
    const { error } = await supabase.from('products').delete().eq('id', id);

    if (error) {
      toast.error('Error deleting product');
    } else {
      toast.success('Product deleted');
      setProducts(products.filter((p) => p.id !== id));
    }
  };

  const filteredProducts = products.filter((product) => {
    const matchesSearch =
      product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (product.school_names || []).some((name) => name.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesSchool = filterSchool === 'all' || (product.school_ids || []).includes(filterSchool);
    const matchesType = filterType === 'all' || product.type === filterType;
    const matchesStock =
      filterStock === 'all' ||
      (filterStock === 'out' && (!product.in_stock || product.stock_quantity <= 0)) ||
      (filterStock === 'low' && product.stock_quantity > 0 && product.stock_quantity <= 10);
    return matchesSearch && matchesSchool && matchesType && matchesStock;
  });

  const updateStock = (id: string, qty: number) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, stock_quantity: qty, in_stock: qty > 0 } : p)),
    );
  };



  const getMinPrice = (sizes: { size: string; price: number }[]) => {
    if (!sizes || sizes.length === 0) return 0;
    return Math.min(...sizes.map((s) => s.price));
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Products</h1>
            <p className="text-muted-foreground">Manage your uniform inventory</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" asChild>
              <Link to="/admin/school-uniform-requirements">
                <Upload className="h-4 w-4 mr-2" />
                Bulk Upload Requirements
              </Link>
            </Button>
            <Button asChild>
              <Link to="/admin/products/new">
                <Plus className="h-4 w-4 mr-2" />
                Add Product
              </Link>
            </Button>
          </div>
        </div>

        <ProductTypeManager />
        <FlashSaleManager products={products} />

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search products..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={filterSchool} onValueChange={setFilterSchool}>
            <SelectTrigger className="w-full sm:w-[180px]">
              <SelectValue placeholder="Filter by school" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Schools</SelectItem>
              {schools.map((school) => (
                <SelectItem key={school.id} value={school.id}>
                  {school.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filterType} onValueChange={setFilterType}>
            <SelectTrigger className="w-full sm:w-[180px]">
              <SelectValue placeholder="Filter by type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              {productTypes.map(({ slug, name }) => (
                <SelectItem key={slug} value={slug}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filterStock} onValueChange={setFilterStock}>
            <SelectTrigger className="w-full sm:w-[170px]">
              <SelectValue placeholder="Stock" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All stock levels</SelectItem>
              <SelectItem value="low">Low stock (≤10)</SelectItem>
              <SelectItem value="out">Sold out</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Products Grid */}
        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
          </div>
        ) : fetchError ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <Package className="h-12 w-12 text-destructive mb-4" />
              <h3 className="text-lg font-semibold mb-2">Products could not be loaded</h3>
              <p className="text-sm text-muted-foreground mb-4 max-w-2xl break-words">{fetchError}</p>
              <Button onClick={() => { setIsLoading(true); void fetchProducts(); }}>Retry loading products</Button>
            </CardContent>
          </Card>
        ) : filteredProducts.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Package className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No products found</h3>
              <p className="text-muted-foreground mb-4">
                {searchQuery || filterSchool !== 'all' || filterType !== 'all'
                  ? 'Try adjusting your filters'
                  : 'Get started by adding your first product'}
              </p>
              <Button asChild>
                <Link to="/admin/products/new">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Product
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredProducts.map((product) => (
              <Card key={product.id} className="overflow-hidden">
                <div className="aspect-video bg-muted relative">
                  {product.image_url ? (
                    <img
                      src={product.image_url}
                      alt={product.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Package className="h-12 w-12 text-muted-foreground" />
                    </div>
                  )}
                  {!product.in_stock && (
                    <Badge className="absolute top-2 right-2 bg-destructive">Sold Out</Badge>
                  )}
                </div>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <h3 className="font-semibold">{product.name}</h3>
                      <p className="text-sm text-muted-foreground">
                        {product.school_names?.length ? product.school_names.join(', ') : 'No school assigned'}
                      </p>
                    </div>
                    <Badge variant="secondary">{productTypes.find((type) => type.slug === product.type)?.name || product.type.replace(/_/g, ' ')}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground mb-3">
                    {product.sizes?.length || 0} sizes • From Ksh{' '}
                    {getMinPrice(product.sizes).toLocaleString()}
                  </p>
                  <div className="mb-3 space-y-2">
                    <StockBadge quantity={product.stock_quantity} inStock={product.in_stock} />
                    {pricingChart[product.type]?.length === product.sizes.length && product.sizes.length > 0 && product.sizes.every((size) => Number.isSafeInteger(size.stock) && Number(size.stock) >= 0 && pricingChart[product.type].some((chartSize) => chartSize.size === size.size)) ? (
                      <p className="text-xs text-muted-foreground">Stock is managed per size. Use Edit to adjust individual sizes.</p>
                    ) : (
                      <StockControl
                        productId={product.id}
                        quantity={product.stock_quantity}
                        onChange={(qty) => updateStock(product.id, qty)}
                      />
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" asChild className="flex-1">
                      <Link to={`/admin/products/${product.id}`}>
                        <Edit className="h-4 w-4 mr-1" />
                        Edit
                      </Link>
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="ghost" size="icon" className="text-destructive">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete Product</AlertDialogTitle>
                          <AlertDialogDescription>
                            Are you sure you want to delete "{product.name}"? This action cannot be
                            undone.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => deleteProduct(product.id)}
                            className="bg-destructive hover:bg-destructive/90"
                          >
                            Delete
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
