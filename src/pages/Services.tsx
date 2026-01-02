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
import Navigation from "@/components/Navigation";
import { ServiceProviderCard } from "@/components/services/ServiceProviderCard";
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
  TrendingUp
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
  category: Category;
  subcategory: Subcategory;
  avg_rating?: number;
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
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedSubcategory, setSelectedSubcategory] = useState<string | null>(null);
  const [selectedDistrict, setSelectedDistrict] = useState<string>("");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [activeTab, setActiveTab] = useState("all");
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    checkUser();
    fetchCategories();
    fetchProviders();
  }, []);

  const checkUser = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    setUser(user);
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
          *,
          category:service_categories(*),
          subcategory:service_subcategories(*)
        `)
        .eq('is_active', true)
        .eq('status', 'approved')
        .order('is_verified', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Fetch ratings for each provider
      const providersWithRatings = await Promise.all(
        (data || []).map(async (provider) => {
          const { data: ratingData } = await supabase
            .rpc('get_provider_average_rating', { provider_uuid: provider.id });
          return { ...provider, avg_rating: ratingData || 0 };
        })
      );

      setProviders(providersWithRatings);
    } catch (error) {
      console.error('Error fetching providers:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredProviders = providers.filter(provider => {
    const matchesSearch = searchQuery === "" || 
      provider.business_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      provider.description?.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesCategory = !selectedCategory || provider.category?.id === selectedCategory;
    const matchesSubcategory = !selectedSubcategory || provider.subcategory?.id === selectedSubcategory;
    const matchesDistrict = !selectedDistrict || provider.district === selectedDistrict;
    const matchesVerified = !verifiedOnly || provider.is_verified;

    return matchesSearch && matchesCategory && matchesSubcategory && matchesDistrict && matchesVerified;
  });

  const verifiedProviders = filteredProviders.filter(p => p.is_verified);
  const topRatedProviders = [...filteredProviders].sort((a, b) => (b.avg_rating || 0) - (a.avg_rating || 0)).slice(0, 10);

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
  };

  const filteredSubcategories = selectedCategory 
    ? subcategories.filter(s => s.category_id === selectedCategory)
    : subcategories;

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-background border-b border-border">
        <div className="p-4">
          <div className="flex items-center justify-between mb-3">
            <h1 className="text-xl font-bold">Services & Supplies</h1>
            <Button size="sm" onClick={handleAddService}>
              <Plus className="h-4 w-4 mr-1" />
              Add
            </Button>
          </div>

          {/* Search Bar */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search services..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" size="icon">
                  <Filter className="h-4 w-4" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-80">
                <SheetHeader>
                  <SheetTitle>Filters</SheetTitle>
                </SheetHeader>
                <div className="space-y-4 mt-4">
                  <div>
                    <label className="text-sm font-medium mb-2 block">Category</label>
                    <Select value={selectedCategory || ""} onValueChange={(v) => {
                      setSelectedCategory(v || null);
                      setSelectedSubcategory(null);
                    }}>
                      <SelectTrigger>
                        <SelectValue placeholder="All categories" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">All categories</SelectItem>
                        {categories.map(cat => (
                          <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {selectedCategory && (
                    <div>
                      <label className="text-sm font-medium mb-2 block">Subcategory</label>
                      <Select value={selectedSubcategory || ""} onValueChange={(v) => setSelectedSubcategory(v || null)}>
                        <SelectTrigger>
                          <SelectValue placeholder="All subcategories" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="">All subcategories</SelectItem>
                          {filteredSubcategories.map(sub => (
                            <SelectItem key={sub.id} value={sub.id}>{sub.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <div>
                    <label className="text-sm font-medium mb-2 block">District</label>
                    <Select value={selectedDistrict} onValueChange={setSelectedDistrict}>
                      <SelectTrigger>
                        <SelectValue placeholder="All districts" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">All districts</SelectItem>
                        {UGANDA_DISTRICTS.map(district => (
                          <SelectItem key={district} value={district}>{district}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="verified"
                      checked={verifiedOnly}
                      onCheckedChange={(checked) => setVerifiedOnly(checked === true)}
                    />
                    <label htmlFor="verified" className="text-sm">Verified providers only</label>
                  </div>

                  <Button variant="outline" className="w-full" onClick={clearFilters}>
                    Clear Filters
                  </Button>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>

        {/* Category Pills */}
        <ScrollArea className="w-full">
          <div className="flex gap-2 px-4 pb-3">
            <Button
              variant={!selectedCategory ? "default" : "outline"}
              size="sm"
              onClick={() => {
                setSelectedCategory(null);
                setSelectedSubcategory(null);
              }}
              className="whitespace-nowrap"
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
                  className="whitespace-nowrap"
                >
                  <Icon className="h-3 w-3 mr-1" />
                  {cat.name}
                </Button>
              );
            })}
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

      {/* Main Content */}
      <div className="p-4">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="w-full mb-4">
            <TabsTrigger value="all" className="flex-1">All</TabsTrigger>
            <TabsTrigger value="verified" className="flex-1">
              <BadgeCheck className="h-3 w-3 mr-1" />
              Verified
            </TabsTrigger>
            <TabsTrigger value="top" className="flex-1">
              <TrendingUp className="h-3 w-3 mr-1" />
              Top Rated
            </TabsTrigger>
          </TabsList>

          <TabsContent value="all">
            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3, 4, 5, 6].map(i => (
                  <Card key={i} className="h-48 animate-pulse bg-muted" />
                ))}
              </div>
            ) : filteredProviders.length === 0 ? (
              <div className="text-center py-12">
                <Package className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="font-semibold mb-2">No providers found</h3>
                <p className="text-muted-foreground text-sm mb-4">
                  {searchQuery ? "Try a different search term" : "Be the first to add a service!"}
                </p>
                <Button onClick={handleAddService}>
                  <Plus className="h-4 w-4 mr-1" />
                  Add Service
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredProviders.map(provider => (
                  <ServiceProviderCard 
                    key={provider.id} 
                    provider={provider} 
                    onClick={() => navigate(`/services/${provider.slug}`)}
                  />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="verified">
            {verifiedProviders.length === 0 ? (
              <div className="text-center py-12">
                <BadgeCheck className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="font-semibold mb-2">No verified providers yet</h3>
                <p className="text-muted-foreground text-sm">
                  Verified providers will appear here
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {verifiedProviders.map(provider => (
                  <ServiceProviderCard 
                    key={provider.id} 
                    provider={provider} 
                    onClick={() => navigate(`/services/${provider.slug}`)}
                  />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="top">
            {topRatedProviders.length === 0 ? (
              <div className="text-center py-12">
                <Star className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="font-semibold mb-2">No rated providers yet</h3>
                <p className="text-muted-foreground text-sm">
                  Top rated providers will appear here
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {topRatedProviders.map(provider => (
                  <ServiceProviderCard 
                    key={provider.id} 
                    provider={provider} 
                    onClick={() => navigate(`/services/${provider.slug}`)}
                  />
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      <AddServiceDialog
        open={showAddDialog}
        onOpenChange={setShowAddDialog}
        categories={categories}
        subcategories={subcategories}
        onSuccess={() => {
          fetchProviders();
          toast.success("Service submitted for approval!");
        }}
      />

      <Navigation />
    </div>
  );
};

export default Services;
