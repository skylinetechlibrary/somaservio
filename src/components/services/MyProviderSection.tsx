import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Briefcase } from "lucide-react";

interface Props {
  userId: string | undefined;
}

const MyProviderSection = ({ userId }: Props) => {
  const [provider, setProvider] = useState<any>(null);

  useEffect(() => {
    if (userId) fetchProvider(userId);
  }, [userId]);

  const fetchProvider = async (uid: string) => {
    const { data } = await supabase
      .from('service_providers')
      .select('id, business_name, logo_url, status, slug')
      .eq('user_id', uid)
      .maybeSingle();
    setProvider(data);
  };

  if (!provider) return null;

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center gap-2">
          <Briefcase className="h-4 w-4 text-muted-foreground" />
          <CardTitle className="text-base">My Service Provider</CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
          <div className="flex items-center gap-3">
            {provider.logo_url ? (
              <img
                src={(() => {
                  // inline optimized URL — keep simple to avoid extra import
                  const u = provider.logo_url as string;
                  return u.includes('/storage/v1/object/public/')
                    ? u.replace('/storage/v1/object/public/', '/storage/v1/render/image/public/') + '?width=80&quality=75'
                    : u;
                })()}
                alt={provider.business_name}
                className="w-10 h-10 rounded-lg object-cover"
                loading="lazy"
                decoding="async"
              />
            ) : (
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <span className="text-sm font-bold text-primary">{provider.business_name?.charAt(0)}</span>
              </div>
            )}
            <div>
              <span className="font-medium text-sm">{provider.business_name}</span>
              <Badge
                variant={provider.status === 'approved' ? 'default' : provider.status === 'pending' ? 'secondary' : 'destructive'}
                className="ml-2 text-[10px]"
              >
                {provider.status}
              </Badge>
            </div>
          </div>
          {provider.status === 'approved' ? (
            <Link to="/provider-dashboard">
              <Button variant="outline" size="sm">Dashboard</Button>
            </Link>
          ) : (
            <span className="text-xs text-muted-foreground">Pending review</span>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default MyProviderSection;
