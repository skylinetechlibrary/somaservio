import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useStudioChannel } from "@/hooks/useStudioChannel";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { fetchPublicProfileMap } from "@/lib/public-profiles";

export default function StudioAudience() {
  const { channel } = useStudioChannel();
  const ownerId = channel?.refId;
  const { data: followers = [] } = useQuery({
    queryKey: ["studio-followers", channel?.id],
    enabled: !!ownerId,
    queryFn: async () => {
      let ids: string[] = [];
      if (channel?.type === "school") {
        const { data } = await supabase.from("school_followers").select("user_id").eq("school_id", channel.refId!).limit(100);
        ids = (data ?? []).map((r: any) => r.user_id);
      } else if (channel?.type === "provider") {
        const { data } = await supabase.from("provider_followers").select("user_id").eq("provider_id", channel.refId!).limit(100);
        ids = (data ?? []).map((r: any) => r.user_id);
      } else {
        const { data } = await supabase.from("followers").select("follower_id").eq("following_id", ownerId!).limit(100);
        ids = (data ?? []).map((r: any) => r.follower_id);
      }
      const people = await fetchPublicProfileMap(ids);
      return ids.map((id) => ({ user_id: id, profiles: people.get(id) ?? null }));
    },
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Audience</h1>
        <p className="text-sm text-muted-foreground">People who follow your channel.</p>
      </div>
      <Card className="p-4">
        {followers.length === 0 && <div className="text-sm text-muted-foreground text-center py-8">No followers yet.</div>}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {followers.map((f: any, i: number) => {
            const p = f.profiles;
            const name = [p?.first_name, p?.last_name].filter(Boolean).join(" ") || "User";
            return (
              <div key={i} className="flex items-center gap-3 p-2 rounded-md hover:bg-muted/50">
                <Avatar><AvatarImage src={p?.avatar_url} /><AvatarFallback>{name[0]}</AvatarFallback></Avatar>
                <div className="min-w-0"><div className="text-sm font-medium truncate">{name}</div></div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
