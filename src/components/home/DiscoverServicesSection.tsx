import { Link } from 'react-router-dom';
import { ShoppingBag, ChevronRight, MapPin, BadgeCheck, Star } from 'lucide-react';
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Skeleton } from '@/components/ui/skeleton';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { dedupeById, stablePrimitiveKey } from '@/lib/stability';
import { useStableAsync } from '@/hooks/useStableAsync';

const DiscoverServicesSection = () => {
  const [providers, setProviders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { run } = useStableAsync();

  useEffect(() => {
    const fetch = async () => {
      await run(async (signal) => {
        const { data } = await (supabase
          .from('service_providers' as any)
          .select('id, business_name, slug, description, logo_url, district, is_verified, category:service_categories(name)')
          .eq('is_approved', true)
          .order('created_at', { ascending: false })
          .limit(8)
          .abortSignal(signal) as any);
        setProviders(dedupeById(data || []));
      }, { key: 'home:services', cancelPrevious: true }).catch(() => {
        setProviders([]);
      }).finally(() => {
        setLoading(false);
      });
    };
    fetch();
  }, [run]);

  if (loading) {
    return (
      <section className="relative z-10 px-4 mb-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-bold">Discover Services</h2>
        </div>
        <div className="flex gap-3 overflow-hidden">
          {[1, 2, 3].map(i => (
            <Skeleton key={stablePrimitiveKey('discover-service-skeleton', i)} className="min-w-[180px] h-36 rounded-2xl" />
          ))}
        </div>
      </section>
    );
  }

  if (providers.length === 0) return null;

  return (
    <section className="relative z-10 px-4 mb-6 lg:mb-10">
      <div className="flex items-center justify-between mb-3 lg:mb-5">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-violet-500/15 flex items-center justify-center">
            <ShoppingBag className="h-4 w-4 text-violet-600" />
          </div>
          <div>
            <h2 className="text-base lg:text-xl font-bold leading-tight">Discover Services</h2>
            <p className="text-[10px] lg:text-xs text-muted-foreground">Providers & supplies you may need</p>
          </div>
        </div>
        <Link to="/services" className="flex items-center gap-0.5 text-xs lg:text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
          View All <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      <div className="rail-to-grid lg:grid-cols-6 flex gap-3 overflow-x-auto pb-2 -mx-4 px-4 lg:px-0 snap-x snap-mandatory scrollbar-hide">
        {dedupeById(providers).map(provider => (
          <Link key={provider.id} to={`/services/${provider.slug}`} className="snap-start shrink-0 w-[180px] lg:w-auto">
            <div className="rounded-2xl border border-border/50 overflow-hidden bg-card shadow-sm hover:shadow-md transition-all duration-200 active:scale-[0.98] card-interactive p-3 lg:p-4 flex flex-col items-center text-center gap-2 h-full">
              <Avatar className="h-14 w-14 lg:h-16 lg:w-16 rounded-xl border border-border/50">
                <AvatarImage src={provider.logo_url} alt={provider.business_name} className="object-cover" />
                <AvatarFallback className="rounded-xl bg-violet-500/10 text-violet-600 font-bold text-base">
                  {provider.business_name?.substring(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="w-full">
                <div className="flex items-center justify-center gap-1">
                  <p className="text-[11px] lg:text-[13px] font-semibold line-clamp-1">{provider.business_name}</p>
                  {provider.is_verified && <BadgeCheck className="h-3 w-3 text-accent shrink-0" />}
                </div>
                {provider.category?.name && (
                  <p className="text-[9px] lg:text-[11px] text-accent font-medium mt-0.5">{provider.category.name}</p>
                )}
                {provider.district && (
                  <p className="text-[9px] lg:text-[11px] text-muted-foreground flex items-center justify-center gap-0.5 mt-0.5">
                    <MapPin className="h-2 w-2" />{provider.district}
                  </p>
                )}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
};

export default DiscoverServicesSection;
