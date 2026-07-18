import { useState, useEffect, useMemo } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { ArrowLeft, MessageCircle, UserPlus, UserMinus, Search } from "lucide-react";
import { Youtube, Music, Facebook, Linkedin, Instagram, Twitter, MessageSquare } from "lucide-react";
import Navigation from "@/components/Navigation";
import VerifiedBadge from "@/components/VerifiedBadge";
import ProfileResourceCard from "@/components/library/ProfileResourceCard";
import ResourcePreview from "@/components/library/ResourcePreview";

const UserProfile = () => {
  const navigate = useNavigate();
  const { userId } = useParams();
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [uploads, setUploads] = useState<any[]>([]);
  const [videos, setVideos] = useState<any[]>([]);
  const [employments, setEmployments] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedResource, setSelectedResource] = useState<any | null>(null);

  useEffect(() => {
    checkUser();
  }, [userId]);

  const checkUser = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      navigate("/auth");
      return;
    }
    setCurrentUser(user);
    if (userId) {
      fetchProfile(userId);
      checkIfFollowing(user.id, userId);
      fetchFollowCounts(userId);
      fetchUploads(userId);
      fetchVideos(userId);
      fetchEmployments(userId);
    }
  };

  const fetchEmployments = async (id: string) => {
    const { data } = await supabase
      .from("school_teacher_employments")
      .select("id,status,role,started_at,schools:schools!school_teacher_employments_school_id_fkey(id,name,slug,logo_url,status)")
      .eq("user_id", id)
      .eq("status", "active");
    setEmployments((data || []).filter((r: any) => r.schools?.status === "approved"));
  };

  const fetchProfile = async (id: string) => {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", id)
      .single();

    if (error) {
      toast.error("Failed to load profile");
      navigate("/");
    } else {
      setProfile(data);
    }
  };

  const checkIfFollowing = async (currentUserId: string, targetUserId: string) => {
    const { data } = await supabase
      .from("followers")
      .select("id")
      .eq("follower_id", currentUserId)
      .eq("following_id", targetUserId)
      .maybeSingle();

    setIsFollowing(!!data);
  };

  const fetchFollowCounts = async (id: string) => {
    const { count: followersCount } = await supabase
      .from("followers")
      .select("*", { count: "exact", head: true })
      .eq("following_id", id);

    const { count: followingCount } = await supabase
      .from("followers")
      .select("*", { count: "exact", head: true })
      .eq("follower_id", id);

    setFollowersCount(followersCount || 0);
    setFollowingCount(followingCount || 0);
  };

  const fetchUploads = async (id: string) => {
    const { data } = await supabase
      .from("resources")
      .select("*")
      .eq("uploader_id", id)
      .eq("status", "approved")
      .order("created_at", { ascending: false });

    setUploads(data || []);
  };

  const fetchVideos = async (id: string) => {
    const nowIso = new Date().toISOString();
    const { data } = await supabase
      .from("videos")
      .select("*")
      .eq("user_id", id)
      .eq("deleted", false)
      .eq("is_draft", false)
      .neq("status", "scheduled")
      .neq("visibility", "private")
      .or(`scheduled_at.is.null,scheduled_at.lte.${nowIso}`)
      .order("created_at", { ascending: false });

    setVideos(data || []);
  };

  const handleFollow = async () => {
    if (!currentUser || !userId) return;

    if (isFollowing) {
      const { error } = await supabase
        .from("followers")
        .delete()
        .eq("follower_id", currentUser.id)
        .eq("following_id", userId);

      if (error) {
        toast.error("Failed to unfollow");
      } else {
        setIsFollowing(false);
        fetchFollowCounts(userId);
        toast.success("Unfollowed successfully");
      }
    } else {
      const { error } = await supabase
        .from("followers")
        .insert({
          follower_id: currentUser.id,
          following_id: userId,
        });

      if (error) {
        toast.error("Failed to follow");
      } else {
        setIsFollowing(true);
        fetchFollowCounts(userId);
        toast.success("Following successfully");
      }
    }
  };

  const filteredUploads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return uploads;
    return uploads.filter((r) =>
      (r.title || "").toLowerCase().includes(q) ||
      (r.subject || "").toLowerCase().includes(q) ||
      (r.resource_type || "").toLowerCase().includes(q)
    );
  }, [uploads, searchQuery]);

  const handleDownload = async (resource: any) => {
    if (!currentUser) {
      toast.error("Please login to download resources");
      navigate("/auth");
      return;
    }
    try {
      const { data: sess } = await supabase.auth.getSession();
      const accessToken = sess?.session?.access_token;
      const supabaseUrl = (supabase as any).supabaseUrl || (import.meta as any).env?.VITE_SUPABASE_URL;
      const anonKey = (supabase as any).supabaseKey || (import.meta as any).env?.VITE_SUPABASE_PUBLISHABLE_KEY;

      const res = await fetch(`${supabaseUrl}/functions/v1/download-resource`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: anonKey,
          Authorization: `Bearer ${accessToken || anonKey}`,
        },
        body: JSON.stringify({ resourceId: resource.id }),
      });
      if (!res.ok) {
        let msg = `Download failed (${res.status})`;
        try { const j = await res.json(); if (j?.error) msg = j.error; } catch {}
        toast.error(msg);
        return;
      }
      const pathName = (resource.file_path || "").split("/").pop() || "";
      const ext = pathName.includes(".") ? (pathName.split(".").pop() || "").toLowerCase() : "";
      const titleHasExt = /\.[A-Za-z0-9]+$/.test(resource.title || "");
      let fileName = titleHasExt ? resource.title : ext ? `${resource.title}.${ext}` : resource.title;
      const cd = res.headers.get("Content-Disposition") || "";
      const m = /filename="?([^"]+)"?/i.exec(cd);
      if (m?.[1]) fileName = m[1];
      const buffer = await res.arrayBuffer();
      const blob = new Blob([buffer], { type: res.headers.get("Content-Type") || resource.file_type || "application/octet-stream" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setUploads((prev) => prev.map((r) => r.id === resource.id ? { ...r, download_count: (r.download_count || 0) + 1 } : r));
      toast.success("Downloaded");
    } catch (e) {
      toast.error("Failed to download");
    }
  };

  if (!profile) {
    return (
      <div className="min-h-screen bg-background p-4 space-y-3">
        <div className="h-32 w-full rounded-md bg-muted animate-pulse" />
        <div className="h-6 w-1/2 rounded bg-muted animate-pulse" />
        <div className="h-4 w-3/4 rounded bg-muted animate-pulse" />
        <div className="h-40 w-full rounded-md bg-muted animate-pulse" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-16">
      <header className="bg-gradient-to-r from-primary via-secondary to-accent text-white p-4 shadow-lg">
        <div className="container mx-auto flex items-center gap-3">
          <Link to="/">
            <Button variant="ghost" size="sm" className="text-white hover:bg-white/10">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
          </Link>
          <h1 className="font-bold text-white drop-shadow-sm text-xl">User Profile</h1>
        </div>
      </header>

      <Navigation />

      <div className="container mx-auto p-6">
        <Card className="mb-6">
          <CardContent className="pt-6">
            <div className="flex flex-col md:flex-row items-center gap-6">
              <Avatar className="h-32 w-32">
                <AvatarImage src={profile.avatar_url || ""} />
                <AvatarFallback className="text-3xl">
                  {profile.first_name[0]}
                  {profile.last_name[0]}
                </AvatarFallback>
              </Avatar>

              <div className="flex-1 text-center md:text-left">
                <div className="flex items-center justify-center md:justify-start gap-2 mb-2">
                  <h2 className="text-3xl font-bold">
                    {profile.first_name} {profile.last_name}
                  </h2>
                  <VerifiedBadge isVerified={profile.is_verified} />
                </div>

                {profile.bio && <p className="text-muted-foreground mb-4">{profile.bio}</p>}

                <div className="flex gap-6 justify-center md:justify-start mb-4">
                  <div>
                    <p className="font-bold text-xl">{uploads.length}</p>
                    <p className="text-sm text-muted-foreground">Resources</p>
                  </div>
                  <div>
                    <p className="font-bold text-xl">{followersCount}</p>
                    <p className="text-sm text-muted-foreground">Followers</p>
                  </div>
                  <div>
                    <p className="font-bold text-xl">{followingCount}</p>
                    <p className="text-sm text-muted-foreground">Following</p>
                  </div>
                </div>

                <div className="flex gap-2 justify-center md:justify-start">
                  <Button onClick={handleFollow} variant={isFollowing ? "outline" : "default"}>
                    {isFollowing ? (
                      <>
                        <UserMinus className="h-4 w-4 mr-2" />
                        Unfollow
                      </>
                    ) : (
                      <>
                        <UserPlus className="h-4 w-4 mr-2" />
                        Follow
                      </>
                    )}
                  </Button>
                  {(isFollowing || followersCount > 0) && (
                    <Button variant="outline" onClick={() => navigate(`/messages?user=${userId}`)}>
                      <MessageCircle className="h-4 w-4 mr-2" />
                      Message
                    </Button>
                  )}
                </div>

                {/* Social Profiles */}
                {(profile.youtube || profile.tiktok || profile.facebook || profile.linkedin || profile.instagram || profile.twitter || profile.whatsapp) && (
                  <div className="mt-6">
                    <h3 className="text-sm font-semibold mb-3">Social Profiles</h3>
                    <div className="flex flex-wrap gap-3">
                      {profile.youtube && (
                        <a href={profile.youtube} target="_blank" rel="noopener noreferrer" className="hover:opacity-80 transition-opacity">
                          <Button variant="outline" size="icon">
                            <Youtube className="h-5 w-5 text-red-600" />
                          </Button>
                        </a>
                      )}
                      {profile.tiktok && (
                        <a href={profile.tiktok} target="_blank" rel="noopener noreferrer" className="hover:opacity-80 transition-opacity">
                          <Button variant="outline" size="icon">
                            <Music className="h-5 w-5" />
                          </Button>
                        </a>
                      )}
                      {profile.facebook && (
                        <a href={profile.facebook} target="_blank" rel="noopener noreferrer" className="hover:opacity-80 transition-opacity">
                          <Button variant="outline" size="icon">
                            <Facebook className="h-5 w-5 text-blue-600" />
                          </Button>
                        </a>
                      )}
                      {profile.linkedin && (
                        <a href={profile.linkedin} target="_blank" rel="noopener noreferrer" className="hover:opacity-80 transition-opacity">
                          <Button variant="outline" size="icon">
                            <Linkedin className="h-5 w-5 text-blue-700" />
                          </Button>
                        </a>
                      )}
                      {profile.instagram && (
                        <a href={profile.instagram} target="_blank" rel="noopener noreferrer" className="hover:opacity-80 transition-opacity">
                          <Button variant="outline" size="icon">
                            <Instagram className="h-5 w-5 text-pink-600" />
                          </Button>
                        </a>
                      )}
                      {profile.twitter && (
                        <a href={profile.twitter} target="_blank" rel="noopener noreferrer" className="hover:opacity-80 transition-opacity">
                          <Button variant="outline" size="icon">
                            <Twitter className="h-5 w-5 text-blue-400" />
                          </Button>
                        </a>
                      )}
                      {profile.whatsapp && (
                        <a href={profile.whatsapp.startsWith('http') ? profile.whatsapp : `https://wa.me/${profile.whatsapp.replace(/[^0-9]/g, '')}`} target="_blank" rel="noopener noreferrer" className="hover:opacity-80 transition-opacity">
                          <Button variant="outline" size="icon">
                            <MessageSquare className="h-5 w-5 text-green-600" />
                          </Button>
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {employments.length > 0 && (
          <Card className="mb-6">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Currently teaching at</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-3">
                {employments.map((e: any) => (
                  <Link
                    key={e.id}
                    to={`/schools/${e.schools?.slug ?? e.schools?.id}`}
                    className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 hover:border-primary/40 hover:bg-primary/5 transition-colors"
                  >
                    {e.schools?.logo_url ? (
                      <img src={e.schools.logo_url} alt={e.schools.name} className="h-8 w-8 rounded object-cover" />
                    ) : (
                      <div className="h-8 w-8 rounded bg-muted" />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium leading-tight truncate max-w-[180px]">{e.schools?.name}</p>
                      <p className="text-[11px] text-muted-foreground">{e.role ?? "Teacher"}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
        )}


        <Tabs defaultValue="resources">
          <TabsList>
            <TabsTrigger value="resources">Resources ({uploads.length})</TabsTrigger>
            <TabsTrigger value="videos">Videos ({videos.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="resources">
            <Card>
              <CardHeader className="space-y-3">
                <CardTitle>Uploaded Resources</CardTitle>
                <div className="relative">
                  <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search resources by title, subject..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </CardHeader>
              <CardContent>
                {uploads.length === 0 ? (
                  <p className="text-muted-foreground">No resources uploaded yet</p>
                ) : filteredUploads.length === 0 ? (
                  <p className="text-muted-foreground">No resources match "{searchQuery}"</p>
                ) : (
                  <div className="card-grid-stable grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
                    {filteredUploads.map((resource) => (
                      <ProfileResourceCard
                        key={resource.id}
                        resource={resource}
                        currentUserId={currentUser?.id}
                        onPreview={() => setSelectedResource(resource)}
                        onDownload={() => handleDownload(resource)}
                      />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
            {selectedResource && (
              <ResourcePreview
                resource={selectedResource}
                onClose={() => setSelectedResource(null)}
                onDownload={() => handleDownload(selectedResource)}
              />
            )}
          </TabsContent>


          <TabsContent value="videos">
            <Card>
              <CardHeader>
                <CardTitle>Uploaded Videos</CardTitle>
              </CardHeader>
              <CardContent>
                {videos.length === 0 ? (
                  <p className="text-muted-foreground">No videos uploaded yet</p>
                ) : (
                  <div className="grid md:grid-cols-2 gap-4">
                    {videos.map((video) => (
                      <div key={video.id} className="border rounded-lg p-4">
                        <h3 className="font-semibold mb-2">{video.title}</h3>
                        <p className="text-sm text-muted-foreground">
                          Views: {video.views_count} | Likes: {video.likes_count}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default UserProfile;
