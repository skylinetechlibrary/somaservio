import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { uploadToR2 } from "@/lib/r2";

export default function StudioSettings() {
  const [userId, setUserId] = useState<string | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [bio, setBio] = useState("");
  const [bannerUrl, setBannerUrl] = useState<string | null>(null);
  const [twitter, setTwitter] = useState("");
  const [instagram, setInstagram] = useState("");
  const [youtube, setYoutube] = useState("");
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setUserId(user.id);
      const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
      if (data) {
        setFirstName(data.first_name ?? "");
        setLastName(data.last_name ?? "");
        setBio((data as any).bio ?? "");
        setBannerUrl((data as any).banner_url ?? null);
        const s = (data as any).social_links ?? {};
        setTwitter(s.twitter ?? ""); setInstagram(s.instagram ?? ""); setYoutube(s.youtube ?? ""); setWebsite(s.website ?? "");
      }
    })();
  }, []);

  const uploadBanner = async (f: File) => {
    if (!userId) return;
    try {
      const path = `${userId}/banner-${Date.now()}.${f.name.split(".").pop()}`;
      const { publicUrl } = await uploadToR2("avatars", path, f, f.type);
      setBannerUrl(publicUrl);
      toast.success("Banner uploaded");
    } catch (e: any) { toast.error(e.message); }
  };

  const save = async () => {
    if (!userId) return;
    setBusy(true);
    const { error } = await supabase.from("profiles").update({
      first_name: firstName,
      last_name: lastName,
      bio,
      banner_url: bannerUrl,
      social_links: { twitter, instagram, youtube, website },
    } as any).eq("id", userId);
    setBusy(false);
    if (error) toast.error(error.message); else toast.success("Settings saved");
  };

  return (
    <div className="space-y-4 max-w-3xl">
      <h1 className="text-2xl font-bold">Settings</h1>

      <Card className="p-4 space-y-4">
        <div className="font-medium">Branding</div>
        <div className="aspect-[5/1] rounded-md bg-muted overflow-hidden border">
          {bannerUrl && <img src={bannerUrl} alt="banner" className="w-full h-full object-cover" />}
        </div>
        <Input type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && uploadBanner(e.target.files[0])} />
      </Card>

      <Card className="p-4 space-y-3">
        <div className="font-medium">Channel information</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div><Label>First name</Label><Input value={firstName} onChange={(e) => setFirstName(e.target.value)} /></div>
          <div><Label>Last name</Label><Input value={lastName} onChange={(e) => setLastName(e.target.value)} /></div>
          <div className="sm:col-span-2"><Label>About</Label><Textarea rows={4} value={bio} onChange={(e) => setBio(e.target.value)} /></div>
        </div>
      </Card>

      <Card className="p-4 space-y-3">
        <div className="font-medium">Social links</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div><Label>Website</Label><Input value={website} onChange={(e) => setWebsite(e.target.value)} /></div>
          <div><Label>YouTube</Label><Input value={youtube} onChange={(e) => setYoutube(e.target.value)} /></div>
          <div><Label>Twitter / X</Label><Input value={twitter} onChange={(e) => setTwitter(e.target.value)} /></div>
          <div><Label>Instagram</Label><Input value={instagram} onChange={(e) => setInstagram(e.target.value)} /></div>
        </div>
      </Card>

      <div className="flex justify-end"><Button onClick={save} disabled={busy}>{busy ? "Saving…" : "Save settings"}</Button></div>
    </div>
  );
}
