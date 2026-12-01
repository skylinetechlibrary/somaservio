import { useNavigationState } from '@/hooks/useNavigationState';
import { ShellSidebarToggle, ShellHeaderActions } from "@/components/layout/ShellNavSlots";
import Seo from "@/components/seo/Seo";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import Navigation from "@/components/Navigation";
import { ServiceProviderCard } from "@/components/services/ServiceProviderCard";
import { ServiceProductCard } from "@/components/services/ServiceProductCard";
import { AddServiceDialog } from "@/components/services/AddServiceDialog";
import { 
  Search, 
  Plus, 
  Filter, 
  BookOpen, 
  Package, 
  Building, 
  Calendar, 
  Compass,
  Star,
  BadgeCheck,
  TrendingUp,
  X,
  Wrench,
  Store,
  Users
} from "lucide-react";
import { UGANDA_DISTRICTS } from "@/components/schools/types";
import { toast } from "sonner";

interface Category {
  id: string;
  name: string;
  slug: string;
  icon: string;
}

interface Subcategory {
  id: string;
  category_id: string;
  name: string;
  slug: string;
}

interface Provider {
  id: string;
  business_name: string;
  slug: string;
  description: string;
  logo_url: string;
  district: string;
  is_verified: boolean;
  status: string;
  followers_count: number;
  category: Category;
  subcategory: Subcategory;
  avg_rating?: number;
}

interface Product {
  id: string;
  name: string;
  description: string;
  price: number | null;
  price_type: string;
  post_type: string;
  availability: string;
  delivery_option: string;
  images: string[] | null;
  view_count: number;
  provider: {
    id: string;
    slug: string;
    business_name: string;
    logo_url: string;
    is_verified: boolean;
    district: string;
    category: { name: string } | null;
  };
}

const CATEGORY_ICONS: Record<string, any> = {
  'academic-learning': BookOpen,
  'school-essentials': Package,
  'infrastructure-development': Building,
  'events-activities': Calendar,
  'trips-tours-leisure': Compass
};

const Services = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [productsLoading, setProductsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useNavigationState("pages/Services.tsx.searchQuery", "");
  const [selectedCategory, setSelectedCategory] = useNavigationState<string | null>("pages/Services.tsx.selectedCategory", null);
  const [selectedSubcategory, setSelectedSubcategory] = useNavigationState<string | null>("pages/Services.tsx.selectedSubcategory", null);
  const [selectedDistrict, setSelectedDistrict] = useNavigationState<string>("pages/Services.tsx.selectedDistrict", "");
  const [verifiedOnly, setVerifiedOnly] = useNavigationState("pages/Services.tsx.verifiedOnly", false);
  const [minRating, setMinRating] = useNavigationState<number>("pages/Services.tsx.minRating", 0);
  const [activeTab, setActiveTab] = useNavigationState("pages/Services.tsx.activeTab", "products");
  const [productTypeFilter, setProductTypeFilter] = useNavigationState<"all" | "product" | "service">("pages/Services.tsx.productTypeFilter", "all");
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [isProvider, setIsProvider] = useState(false);

  useEffect(() => {
    checkUser();
    fetchCategories();
    fetchProviders();
    fetchProducts();
  }, []);

  const checkUser = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    setUser(user);
    if (user) {
      const { count } = await supabase
        .from('service_providers')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id);
      setIsProvider((count || 0) > 0);
    }
  };

  const fetchCategories = async () => {
    const { data: cats } = await supabase
      .from('service_categories')
      .select('*')
      .order('name');
    
    if (cats) setCategories(cats);

    const { data: subs } = await supabase
      .from('service_subcategories')
      .select('*')
      .order('name');
    
    if (subs) setSubcategories(subs);
  };

  const fetchProviders = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('service_providers')
        .select(`
          id, business_name, slug, description, logo_url, district, is_verified, status, followers_count, created_at,
          category:service_categories(id, name, slug),
          subcategory:service_subcategories(id, name, slug)
        `)
        .eq('is_active', true)
        .eq('status', 'approved')
        .order('is_verified', { ascending: false })
        .order('followers_count', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) throw error;

      if (!data || data.length === 0) {
        setProviders([]);
        return;
      }

      // Batch fetch ratings for all providers at once instead of N+1
      const providerIds = data.map(p => p.id);
      // Individual ratings are private; averages come from a totals-only function.
      const { data: summaries } = await supabase
        .rpc('get_provider_rating_summaries', { _provider_ids: providerIds });

      const ratingMap = new Map<string, number>();
      (summaries || []).forEach((r: any) => ratingMap.set(r.provider_id, Number(r.average_rating) || 0));

      const providersWithRatings = data.map(provider => {
        const avg = ratingMap.get(provider.id) || 0;
        return { ...provider, avg_rating: Math.round(avg * 10) / 10 };
      });

      setProviders(providersWithRatings as unknown as Provider[]);
    } catch (error) {
      console.error('Error fetching providers:', error);
      toast.error("Failed to load providers");
    } finally {
      setLoading(false);
    }
  };

  const fetchProducts = async () => {
    setProductsLoading(true);
    try {
      const { data, error } = await supabase
        .from('provider_services')
        .select(`
          id, name, description, price, price_type, post_type, availability, delivery_option, images, view_count, created_at,
          provider:service_providers!inner(
            id, slug, business_name, logo_url, is_verified, district, status, is_active,
            category:service_categories(name)
          )
        `)
        .eq('is_active', true)
        .eq('provider.status', 'approved')
        .eq('provider.is_active', true)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setProducts((data || []) as unknown as Product[]);
    } catch (error) {
      console.error('Error fetching products:', error);
    } finally {
      setProductsLoading(false);
    }
  };

  const filteredProviders = providers.filter(provider => {
    const matchesSearch = searchQuery === "" || 
      provider.business_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      provider.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      provider.district?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      provider.category?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      provider.subcategory?.name?.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesCategory = !selectedCategory || provider.category?.id === selectedCategory;
    const matchesSubcategory = !selectedSubcategory || provider.subcategory?.id === selectedSubcategory;
    const matchesDistrict = !selectedDistrict || provider.district === selectedDistrict;
    const matchesVerified = !verifiedOnly || provider.is_verified;
    const matchesRating = minRating === 0 || (provider.avg_rating || 0) >= minRating;

    return matchesSearch && matchesCategory && matchesSubcategory && matchesDistrict && matchesVerified && matchesRating;
  });

  const filteredProducts = products.filter(product => {
    const matchesSearch = searchQuery === "" || 
      product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.provider.business_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.provider.district?.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesDistrict = !selectedDistrict || product.provider.district === selectedDistrict;
    const matchesVerified = !verifiedOnly || product.provider.is_verified;
    const matchesType = productTypeFilter === "all" || product.post_type === productTypeFilter;

    return matchesSearch && matchesDistrict && matchesVerified && matchesType;
  });

  const verifiedProviders = filteredProviders.filter(p => p.is_verified);
  const topRatedProviders = [...filteredProviders]
    .filter(p => (p.avg_rating || 0) > 0)
    .sort((a, b) => (b.avg_rating || 0) - (a.avg_rating || 0))
    .slice(0, 10);

  // Featured providers for horizontal scroll
  const featuredProviders = providers.filter(p => p.is_verified).slice(0, 8);

  const handleAddService = () => {
    if (!user) {
      toast.error("Please login to add a service");
      navigate('/auth');
      return;
    }
    setShowAddDialog(true);
  };

  const clearFilters = () => {
    setSelectedCategory(null);
    setSelectedSubcategory(null);
    setSelectedDistrict("");
    setVerifiedOnly(false);
    setMinRating(0);
    setSearchQuery("");
    setProductTypeFilter("all");
  };

  const hasActiveFilters = selectedCategory || selectedSubcategory || selectedDistrict || verifiedOnly || minRating > 0 || productTypeFilter !== "all";

  const filteredSubcategories = selectedCategory 
    ? subcategories.filter(s => s.category_id === selectedCategory)
    : subcategories;

  const ProductsList = () => {
    if (productsLoading) {
      return (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <Card key={i} className="overflow-hidden">
              <Skeleton className="aspect-[4/3] w-full" />
              <CardContent className="p-3">
                <Skeleton className="h-4 w-3/4 mb-2" />
                <Skeleton className="h-3 w-1/2" />
              </CardContent>
            </Card>
          ))}
        </div>
      );
    }

    if (filteredProducts.length === 0) {
      return (
        <div className="text-center py-12">
          <Package className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
          <h3 className="font-semibold mb-2">No products or services found</h3>
          <p className="text-muted-foreground text-sm mb-4">
            {searchQuery || hasActiveFilters ? "Try adjusting your search or filters" : "Be the first to post!"}
          </p>
          {hasActiveFilters && (
            <Button variant="outline" onClick={clearFilters} className="mb-4">
              <X className="h-4 w-4 mr-1" />
              Clear Filters
            </Button>
          )}
        </div>
      );
    }

    return (
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {filteredProducts.map(product => (
          <ServiceProductCard key={product.id} product={product} />
        ))}
      </div>
    );
  };

  const ProvidersList = ({ providersList }: { providersList: Provider[] }) => {
    if (loading) {
      return (
        <div className="card-grid-stable grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">

          {[1, 2, 3, 4, 5, 6].map(i => (
            <Card key={i} className="overflow-hidden">
              <CardContent className="p-3">
                <div className="flex gap-3">
                  <Skeleton className="h-12 w-12 rounded-lg flex-shrink-0" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                    <Skeleton className="h-3 w-full" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      );
    }

    if (providersList.length === 0) {
      return (
        <div className="text-center py-12">
          <Store className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
          <h3 className="font-semibold mb-2">No providers found</h3>
          <p className="text-muted-foreground text-sm mb-4">
            {searchQuery || hasActiveFilters ? "Try adjusting your search or filters" : "Be the first to add a service!"}
          </p>
          {hasActiveFilters && (
            <Button variant="outline" onClick={clearFilters} className="mb-4">
              <X className="h-4 w-4 mr-1" />
              Clear Filters
            </Button>
          )}
          <div>
            <Button onClick={handleAddService}>
              <Plus className="h-4 w-4 mr-1" />
              Add Service
            </Button>
          </div>
        </div>
      );
    }

    return (
      <div className="card-grid-stable grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {providersList.map(provider => (
          <ServiceProviderCard 
            key={provider.id} 
            provider={provider} 
            onClick={() => navigate(`/services/${provider.slug}`)}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-background pb-20">
      <Seo title="School Services & Supplies" description="Find trusted providers of school services, supplies and equipment on SOMA KONNECT." path="/services" />
      {/* Header */}
      <div className="sticky top-0 z-40 bg-background border-b border-border">
        <div className="p-3">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2"><ShellSidebarToggle /><h1 className="text-lg font-bold">Services & Supplies</h1></div>
            <div className="flex items-center gap-2">
            <Button size="sm" onClick={handleAddService} className="h-8">
              <Plus className="h-4 w-4 mr-1" />
              {isProvider ? "Post" : "Add"}
            </Button>
            <ShellHeaderActions />
            </div>
          </div>

          {/* Search Bar */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search products, services, providers..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 h-9"
              />
              {searchQuery && (
                <button 
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                >
                  <X className="h-4 w-4 text-muted-foreground" />
                </button>
              )}
            </div>
            <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" size="icon" className="h-9 w-9 relative">
                  <Filter className="h-4 w-4" />
                  {hasActiveFilters && (
                    <span className="absolute -top-1 -right-1 h-2 w-2 bg-primary rounded-full" />
                  )}
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-80">
                <SheetHeader>
                  <SheetTitle>Filters</SheetTitle>
                </SheetHeader>
                <div className="space-y-4 mt-4">
                  {activeTab === "products" && (
                    <div>
                      <label className="text-sm font-medium mb-2 block">Type</label>
                      <Select value={productTypeFilter} onValueChange={(v) => setProductTypeFilter(v as any)}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All</SelectItem>
                          <SelectItem value="product">Products only</SelectItem>
                          <SelectItem value="service">Services only</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  {activeTab === "providers" && (
                    <div>
                      <label className="text-sm font-medium mb-2 block">Category</label>
                      <Select value={selectedCategory || "all"} onValueChange={(v) => {
                        setSelectedCategory(v === "all" ? null : v);
                        setSelectedSubcategory(null);
                      }}>
                        <SelectTrigger>
                          <SelectValue placeholder="All categories" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All categories</SelectItem>
                          {categories.map(cat => (
                            <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  {activeTab === "providers" && selectedCategory && filteredSubcategories.length > 0 && (
                    <div>
                      <label className="text-sm font-medium mb-2 block">Subcategory</label>
                      <Select value={selectedSubcategory || "all"} onValueChange={(v) => setSelectedSubcategory(v === "all" ? null : v)}>
                        <SelectTrigger>
                          <SelectValue placeholder="All subcategories" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All subcategories</SelectItem>
                          {filteredSubcategories.map(sub => (
                            <SelectItem key={sub.id} value={sub.id}>{sub.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <div>
                    <label className="text-sm font-medium mb-2 block">District</label>
                    <Select value={selectedDistrict || "all"} onValueChange={(v) => setSelectedDistrict(v === "all" ? "" : v)}>
                      <SelectTrigger>
                        <SelectValue placeholder="All districts" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All districts</SelectItem>
                        {UGANDA_DISTRICTS.map(district => (
                          <SelectItem key={district} value={district}>{district}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {activeTab === "providers" && (
                    <div>
                      <label className="text-sm font-medium mb-2 block">Minimum Rating</label>
                      <Select value={minRating.toString()} onValueChange={(v) => setMinRating(Number(v))}>
                        <SelectTrigger>
                          <SelectValue placeholder="Any rating" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="0">Any rating</SelectItem>
                          <SelectItem value="3">3+ stars</SelectItem>
                          <SelectItem value="4">4+ stars</SelectItem>
                          <SelectItem value="4.5">4.5+ stars</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="verified"
                      checked={verifiedOnly}
                      onCheckedChange={(checked) => setVerifiedOnly(checked === true)}
                    />
                    <label htmlFor="verified" className="text-sm">Verified providers only</label>
                  </div>

                  <div className="flex gap-2 pt-2">
                    <Button variant="outline" className="flex-1" onClick={clearFilters}>
                      Clear All
                    </Button>
                    <Button className="flex-1" onClick={() => setFiltersOpen(false)}>
                      Apply
                    </Button>
                  </div>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>

        {/* Main Tabs: Products vs Providers */}
        <div className="px-3 pb-2">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-2 h-9">
              <TabsTrigger value="products" className="text-xs">
                <Package className="h-3.5 w-3.5 mr-1.5" />
                Products & Services
              </TabsTrigger>
              <TabsTrigger value="providers" className="text-xs">
                <Store className="h-3.5 w-3.5 mr-1.5" />
                Providers
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </div>

      {/* Featured Providers - Horizontal Scroll */}
      {activeTab === "products" && featuredProviders.length > 0 && (
        <div className="py-3 border-b border-border">
          <div className="px-3 flex items-center justify-between mb-2">
            <h2 className="text-sm font-semibold">Featured Providers</h2>
            <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setActiveTab("providers")}>
              View all
            </Button>
          </div>
          <ScrollArea className="w-full">
            <div className="flex gap-3 px-3">
              {featuredProviders.map(provider => (
                <Card 
                  key={provider.id}
                  className="flex-shrink-0 w-32 cursor-pointer hover:border-primary/50 transition-colors"
                  onClick={() => navigate(`/services/${provider.slug}`)}
                >
                  <CardContent className="p-3 flex flex-col items-center text-center">
                    <Avatar className="h-12 w-12 mb-2">
                      <AvatarImage src={provider.logo_url} />
                      <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                        {provider.business_name.substring(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex items-center gap-1 mb-0.5">
                      <span className="text-xs font-medium line-clamp-1">{provider.business_name}</span>
                      {provider.is_verified && (
                        <BadgeCheck className="h-3 w-3 text-primary flex-shrink-0" />
                      )}
                    </div>
                    <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                      <Users className="h-2.5 w-2.5" />
                      <span>{provider.followers_count || 0}</span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
            <ScrollBar orientation="horizontal" />
          </ScrollArea>
        </div>
      )}

      {/* Type Filter Pills for Products */}
      {activeTab === "products" && (
        <div className="px-3 py-2 border-b border-border">
          <div className="flex gap-1.5">
            <Button
              variant={productTypeFilter === "all" ? "default" : "outline"}
              size="sm"
              onClick={() => setProductTypeFilter("all")}
              className="h-7 text-xs px-2.5"
            >
              All
            </Button>
            <Button
              variant={productTypeFilter === "product" ? "default" : "outline"}
              size="sm"
              onClick={() => setProductTypeFilter("product")}
              className="h-7 text-xs px-2.5"
            >
              <Package className="h-3 w-3 mr-1" />
              Products
            </Button>
            <Button
              variant={productTypeFilter === "service" ? "default" : "outline"}
              size="sm"
              onClick={() => setProductTypeFilter("service")}
              className="h-7 text-xs px-2.5"
            >
              <Wrench className="h-3 w-3 mr-1" />
              Services
            </Button>
          </div>
        </div>
      )}

      {/* Category Pills for Providers */}
      {activeTab === "providers" && (
        <ScrollArea className="w-full border-b border-border">
          <div className="flex gap-1.5 px-3 py-2">
            <Button
              variant={!selectedCategory ? "default" : "outline"}
              size="sm"
              onClick={() => {
                setSelectedCategory(null);
                setSelectedSubcategory(null);
              }}
              className="whitespace-nowrap h-7 text-xs px-2.5"
            >
              All
            </Button>
            {categories.map(cat => {
              const Icon = CATEGORY_ICONS[cat.slug] || Package;
              return (
                <Button
                  key={cat.id}
                  variant={selectedCategory === cat.id ? "default" : "outline"}
                  size="sm"
                  onClick={() => {
                    setSelectedCategory(cat.id);
                    setSelectedSubcategory(null);
                  }}
                  className="whitespace-nowrap h-7 text-xs px-2.5"
                >
                  <Icon className="h-3 w-3 mr-1" />
                  {cat.name}
                </Button>
              );
            })}
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      )}

      {/* Results count */}
      <div className="px-3 py-2 text-xs text-muted-foreground">
        {activeTab === "products" ? (
          <>
            {filteredProducts.length} {productTypeFilter === "all" ? "item" : productTypeFilter}{filteredProducts.length !== 1 ? 's' : ''} found
          </>
        ) : (
          <>
            {filteredProviders.length} provider{filteredProviders.length !== 1 ? 's' : ''} found
          </>
        )}
        {hasActiveFilters && (
          <Button variant="link" size="sm" className="text-xs h-auto p-0 ml-2" onClick={clearFilters}>
            Clear filters
          </Button>
        )}
      </div>

      {/* Main Content */}
      <div className="px-3">
        {activeTab === "products" ? (
          <ProductsList />
        ) : (
          <Tabs defaultValue="all">
            <TabsList className="w-full mb-3 h-9">
              <TabsTrigger value="all" className="flex-1 text-xs">
                All ({filteredProviders.length})
              </TabsTrigger>
              <TabsTrigger value="verified" className="flex-1 text-xs">
                <BadgeCheck className="h-3 w-3 mr-1" />
                Verified ({verifiedProviders.length})
              </TabsTrigger>
              <TabsTrigger value="top" className="flex-1 text-xs">
                <TrendingUp className="h-3 w-3 mr-1" />
                Top Rated
              </TabsTrigger>
            </TabsList>

            <TabsContent value="all" className="mt-0">
              <ProvidersList providersList={filteredProviders} />
            </TabsContent>

            <TabsContent value="verified" className="mt-0">
              {verifiedProviders.length === 0 && !loading ? (
                <div className="text-center py-12">
                  <BadgeCheck className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="font-semibold mb-2">No verified providers yet</h3>
                  <p className="text-muted-foreground text-sm">
                    Verified providers will appear here after admin approval
                  </p>
                </div>
              ) : (
                <ProvidersList providersList={verifiedProviders} />
              )}
            </TabsContent>

            <TabsContent value="top" className="mt-0">
              {topRatedProviders.length === 0 && !loading ? (
                <div className="text-center py-12">
                  <Star className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="font-semibold mb-2">No rated providers yet</h3>
                  <p className="text-muted-foreground text-sm">
                    Rate providers to see them ranked here
                  </p>
                </div>
              ) : (
                <ProvidersList providersList={topRatedProviders} />
              )}
            </TabsContent>
          </Tabs>
        )}
      </div>

      <AddServiceDialog
        open={showAddDialog}
        onOpenChange={setShowAddDialog}
        categories={categories}
        subcategories={subcategories}
        onSuccess={() => {
          fetchProviders();
          toast.success("Service submitted for approval! You'll be notified once it's reviewed.");
        }}
      />

      <Navigation />
    </div>
  );
};

export default Services;
