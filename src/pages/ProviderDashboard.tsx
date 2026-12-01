import { useNavigationState } from '@/hooks/useNavigationState';
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import Navigation from "@/components/Navigation";
import { PostProductDialog } from "@/components/services/PostProductDialog";
import type { ProviderListingRecord } from "@/components/services/providerListingApi";
import { toast } from "sonner";
import {
  ArrowLeft, Plus, Package, Wrench, Eye, Star, Users, Edit, Trash2,
  BarChart3, PauseCircle, PlayCircle, AlertCircle, Settings, MessageSquare,
  ShoppingCart, Loader2
} from "lucide-react";
import { fetchPublicProfile } from "@/lib/public-profiles";

const ProviderDashboard = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [provider, setProvider] = useState<any>(null);
  const [services, setServices] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [quoteRequests, setQuoteRequests] = useState<any[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPostDialog, setShowPostDialog] = useState(false);
  const [editingItem, setEditingItem] = useState<ProviderListingRecord | null>(null);
  const [avgRating, setAvgRating] = useState(0);
  const [activeTab, setActiveTab] = useNavigationState("pages/ProviderDashboard.tsx.activeTab", "overview");
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  useEffect(() => { init(); }, []);

  const init = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { navigate('/auth'); return; }
    setUser(session.user);
    await fetchProvider(session.user.id);
  };

  const fetchProvider = async (userId: string) => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('service_providers')
        .select('*, category:service_categories(name)')
        .eq('user_id', userId)
        .eq('status', 'approved')
        .maybeSingle();

      if (error) throw error;
      if (!data) { toast.error("No approved provider found"); navigate('/profile'); return; }

      setProvider(data);

      // Fetch all items
      const { data: items } = await supabase
        .from('provider_services')
        .select('*')
        .eq('provider_id', data.id)
        .order('created_at', { ascending: false });

      setServices((items || []).filter(i => i.post_type === 'service'));
      setProducts((items || []).filter(i => i.post_type === 'product'));

      // Rating
      const { data: ratingData } = await supabase.rpc('get_provider_average_rating', { provider_uuid: data.id });
      setAvgRating(ratingData || 0);

      // Quote requests
      const { data: quotes } = await supabase
        .from('provider_quote_requests')
        .select('*')
        .eq('provider_id', data.id)
        .order('created_at', { ascending: false });
      
      if (quotes) {
        const withProfiles = await Promise.all(quotes.map(async (q) => {
          const { data: profile } = await fetchPublicProfile(q.user_id);
          return { ...q, profile };
        }));
        setQuoteRequests(withProfiles);
      }

      // Reviews
      const { data: revs } = await supabase
        .from('provider_reviews')
        .select('*')
        .eq('provider_id', data.id)
        .order('created_at', { ascending: false });
      
      if (revs) {
        const withProfiles = await Promise.all(revs.map(async (r) => {
          const { data: profile } = await fetchPublicProfile(r.user_id);
          return { ...r, profile };
        }));
        setReviews(withProfiles);
      }
    } catch (error) {
      console.error('Error:', error);
      toast.error("Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  };

  const toggleActive = async (itemId: string, currentActive: boolean) => {
    setActionLoading(itemId);
    try {
      const { error } = await supabase
        .from('provider_services')
        .update({ is_active: !currentActive })
        .eq('id', itemId);
      if (error) throw error;
      toast.success(currentActive ? "Paused" : "Activated");
      if (user) await fetchProvider(user.id);
    } catch { toast.error("Failed to update"); }
    finally { setActionLoading(null); }
  };

  const deleteItem = async (itemId: string) => {
    if (!confirm("Delete this item?")) return;
    setActionLoading(itemId);
    try {
      const { error } = await supabase.from('provider_services').delete().eq('id', itemId);
      if (error) throw error;
      toast.success("Deleted");
      if (user) await fetchProvider(user.id);
    } catch { toast.error("Failed to delete"); }
    finally { setActionLoading(null); }
  };

  const markOutOfStock = async (itemId: string) => {
    setActionLoading(itemId);
    try {
      const { error } = await supabase
        .from('provider_services')
        .update({ availability: 'out_of_stock' })
        .eq('id', itemId);
      if (error) throw error;
      toast.success("Marked out of stock");
      if (user) await fetchProvider(user.id);
    } catch { toast.error("Failed to update"); }
    finally { setActionLoading(null); }
  };

  const openCreateDialog = () => {
    setEditingItem(null);
    setShowPostDialog(true);
  };

  const openEditDialog = (item: ProviderListingRecord) => {
    setEditingItem(item);
    setShowPostDialog(true);
  };

  const handleDialogOpenChange = (open: boolean) => {
    setShowPostDialog(open);
    if (!open) {
      setEditingItem(null);
    }
  };

  const totalViews = [...services, ...products].reduce((sum, i) => sum + (i.view_count || 0), 0);

  if (loading) {
    return (
      <div className="min-h-screen bg-background pb-20">
        <div className="sticky top-0 z-40 bg-background border-b border-border p-4 flex items-center gap-3">
          <Skeleton className="h-9 w-9" />
          <Skeleton className="h-6 w-40" />
        </div>
        <div className="p-4 space-y-4">
          {[1,2,3].map(i => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}
        </div>
      </div>
    );
  }

  if (!provider) return null;

  const renderItemCard = (item: any, type: 'service' | 'product') => (
    <Card key={item.id} className="overflow-hidden">
      <CardContent className="p-3">
        <div className="flex gap-3">
          {item.images?.[0] && (
            <img src={item.images[0]} alt="" className="w-16 h-16 rounded-lg object-cover flex-shrink-0" />
          )}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <h4 className="font-medium text-sm truncate">{item.name}</h4>
              <div className="flex items-center gap-1 flex-shrink-0">
                {item.is_active ? (
                  <Badge className="bg-green-500/10 text-green-600 border-green-200 text-[10px]">Active</Badge>
                ) : (
                  <Badge variant="secondary" className="text-[10px]">Paused</Badge>
                )}
              </div>
            </div>
            {type === 'product' && (
              <div className="flex items-center gap-2 mt-1">
                {item.price && <span className="text-xs font-semibold text-primary">UGX {item.price.toLocaleString()}</span>}
                <Badge variant="outline" className="text-[10px]">{item.availability === 'available' ? '✓ In Stock' : item.availability === 'out_of_stock' ? '✗ Out of Stock' : 'On Request'}</Badge>
              </div>
            )}
            <div className="flex items-center gap-3 mt-1 text-[10px] text-muted-foreground">
              <span className="flex items-center gap-0.5"><Eye className="h-3 w-3" />{item.view_count || 0} views</span>
              {item.category_label && <Badge variant="outline" className="text-[10px] h-4">{item.category_label}</Badge>}
            </div>
          </div>
        </div>
        <div className="flex gap-1.5 mt-3 border-t border-border pt-2">
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-xs flex-1"
            onClick={() => openEditDialog(item)}
            disabled={actionLoading === item.id}
          >
            <Edit className="h-3 w-3 mr-1" />Edit
          </Button>
          <Button
            variant="ghost" size="sm" className="h-7 text-xs flex-1"
            onClick={() => toggleActive(item.id, item.is_active)}
            disabled={actionLoading === item.id}
          >
            {actionLoading === item.id ? <Loader2 className="h-3 w-3 animate-spin" /> :
              item.is_active ? <><PauseCircle className="h-3 w-3 mr-1" />Pause</> : <><PlayCircle className="h-3 w-3 mr-1" />Activate</>
            }
          </Button>
          {type === 'product' && item.availability !== 'out_of_stock' && (
            <Button variant="ghost" size="sm" className="h-7 text-xs flex-1" onClick={() => markOutOfStock(item.id)} disabled={actionLoading === item.id}>
              <AlertCircle className="h-3 w-3 mr-1" />Out of Stock
            </Button>
          )}
          <Button variant="ghost" size="sm" className="h-7 text-xs text-destructive hover:text-destructive" onClick={() => deleteItem(item.id)} disabled={actionLoading === item.id}>
            <Trash2 className="h-3 w-3" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-background border-b border-border">
        <div className="flex items-center gap-3 p-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <Avatar className="h-8 w-8 rounded-lg">
              <AvatarImage src={provider.logo_url} />
              <AvatarFallback className="rounded-lg bg-primary/10 text-primary text-xs font-bold">
                {provider.business_name?.substring(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <h1 className="text-sm font-bold truncate">{provider.business_name}</h1>
              <p className="text-[10px] text-muted-foreground">Provider Dashboard</p>
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={() => navigate(`/studio/videos/upload?returnTo=${encodeURIComponent('/provider-dashboard')}`)}>
            <Plus className="h-4 w-4 mr-1" />Upload Video
          </Button>
          <Button size="sm" onClick={openCreateDialog}>
            <Plus className="h-4 w-4 mr-1" />Post
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="px-4 mt-3">
        <TabsList className="w-full h-9 grid grid-cols-5">
          <TabsTrigger value="overview" className="text-[10px] px-1">Overview</TabsTrigger>
          <TabsTrigger value="services" className="text-[10px] px-1">Services</TabsTrigger>
          <TabsTrigger value="products" className="text-[10px] px-1">Products</TabsTrigger>
          <TabsTrigger value="requests" className="text-[10px] px-1">Requests</TabsTrigger>
          <TabsTrigger value="reviews" className="text-[10px] px-1">Reviews</TabsTrigger>
        </TabsList>

        {/* Overview */}
        <TabsContent value="overview" className="mt-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Card>
              <CardContent className="p-3 text-center">
                <Wrench className="h-5 w-5 mx-auto text-primary mb-1" />
                <p className="text-2xl font-bold">{services.length}</p>
                <p className="text-[10px] text-muted-foreground">Services</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3 text-center">
                <Package className="h-5 w-5 mx-auto text-primary mb-1" />
                <p className="text-2xl font-bold">{products.length}</p>
                <p className="text-[10px] text-muted-foreground">Products</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3 text-center">
                <Eye className="h-5 w-5 mx-auto text-primary mb-1" />
                <p className="text-2xl font-bold">{totalViews}</p>
                <p className="text-[10px] text-muted-foreground">Total Views</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3 text-center">
                <Star className="h-5 w-5 mx-auto text-yellow-500 mb-1" />
                <p className="text-2xl font-bold">{avgRating.toFixed(1)}</p>
                <p className="text-[10px] text-muted-foreground">Rating</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardContent className="p-3">
              <p className="text-sm font-medium mb-2">Quick Actions</p>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" size="sm" className="h-9 text-xs" onClick={openCreateDialog}>
                  <Wrench className="h-3.5 w-3.5 mr-1.5" />Add Service
                </Button>
                <Button variant="outline" size="sm" className="h-9 text-xs" onClick={openCreateDialog}>
                  <Package className="h-3.5 w-3.5 mr-1.5" />Add Product
                </Button>
                <Button variant="outline" size="sm" className="h-9 text-xs" onClick={() => navigate(`/services/${provider.slug}`)}>
                  <Eye className="h-3.5 w-3.5 mr-1.5" />View Profile
                </Button>
                <Button variant="outline" size="sm" className="h-9 text-xs" onClick={() => setActiveTab('requests')}>
                  <ShoppingCart className="h-3.5 w-3.5 mr-1.5" />
                  Requests ({quoteRequests.length})
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-3 flex items-center gap-3">
              <Users className="h-5 w-5 text-primary" />
              <div>
                <p className="text-sm font-medium">{provider.followers_count || 0} Followers</p>
                <p className="text-[10px] text-muted-foreground">People following your business</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Services */}
        <TabsContent value="services" className="mt-4 space-y-3">
          <Button className="w-full" size="sm" onClick={openCreateDialog}>
            <Plus className="h-4 w-4 mr-1" />Add Service
          </Button>
          {services.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground">
              <Wrench className="h-10 w-10 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No services yet</p>
              <p className="text-xs">Post your first service to start getting requests</p>
            </div>
          ) : services.map(s => renderItemCard(s, 'service'))}
        </TabsContent>

        {/* Products */}
        <TabsContent value="products" className="mt-4 space-y-3">
          <Button className="w-full" size="sm" onClick={openCreateDialog}>
            <Plus className="h-4 w-4 mr-1" />Add Product
          </Button>
          {products.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground">
              <Package className="h-10 w-10 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No products yet</p>
              <p className="text-xs">List your products for schools to discover</p>
            </div>
          ) : products.map(p => renderItemCard(p, 'product'))}
        </TabsContent>

        {/* Requests */}
        <TabsContent value="requests" className="mt-4 space-y-3">
          {quoteRequests.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground">
              <ShoppingCart className="h-10 w-10 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No requests yet</p>
            </div>
          ) : quoteRequests.map(q => (
            <Card key={q.id}>
              <CardContent className="p-3">
                <div className="flex items-center gap-2 mb-2">
                  <Avatar className="h-7 w-7">
                    <AvatarImage src={q.profile?.avatar_url} />
                    <AvatarFallback className="text-[10px]">{q.profile?.first_name?.[0] || 'U'}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <span className="text-sm font-medium">{q.profile?.first_name} {q.profile?.last_name}</span>
                    <p className="text-[10px] text-muted-foreground">{new Date(q.created_at).toLocaleDateString()}</p>
                  </div>
                  <Badge variant={q.status === 'pending' ? 'secondary' : 'default'} className="text-[10px]">{q.status}</Badge>
                </div>
                <p className="text-sm text-muted-foreground">{q.message}</p>
                {q.school_name && <p className="text-xs mt-1">School: {q.school_name}</p>}
                {q.contact_phone && <p className="text-xs text-muted-foreground">📞 {q.contact_phone}</p>}
                {q.contact_email && <p className="text-xs text-muted-foreground">✉️ {q.contact_email}</p>}
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        {/* Reviews */}
        <TabsContent value="reviews" className="mt-4 space-y-3">
          {reviews.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground">
              <Star className="h-10 w-10 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No reviews yet</p>
            </div>
          ) : reviews.map(r => (
            <Card key={r.id}>
              <CardContent className="p-3">
                <div className="flex items-center gap-2 mb-2">
                  <Avatar className="h-7 w-7">
                    <AvatarImage src={r.profile?.avatar_url} />
                    <AvatarFallback className="text-[10px]">{r.profile?.first_name?.[0] || 'U'}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <span className="text-sm font-medium">{r.profile?.first_name} {r.profile?.last_name}</span>
                    <p className="text-[10px] text-muted-foreground">{new Date(r.created_at).toLocaleDateString()}</p>
                  </div>
                  <Badge variant={r.is_approved ? 'default' : 'secondary'} className="text-[10px]">
                    {r.is_approved ? 'Approved' : 'Pending'}
                  </Badge>
                </div>
                <p className="text-sm">{r.content}</p>
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>

      <PostProductDialog
        open={showPostDialog}
        onOpenChange={handleDialogOpenChange}
        providerId={provider.id}
        initialData={editingItem}
        onSuccess={() => user && fetchProvider(user.id)}
      />

      <Navigation />
    </div>
  );
};

export default ProviderDashboard;
