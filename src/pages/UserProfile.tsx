import ProfileSortToggle from "@/components/profile/ProfileSortToggle";
import ProfileSearch from "@/components/profile/ProfileSearch";
import { sortProfileContent, type ProfileContentSort } from "@/lib/profile-content-sort";
import Seo from "@/components/seo/Seo";
import { useState, useEffect, useMemo } from "react";
import { useNavigate, useParams, useSearchParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { ArrowLeft, MessageCircle, UserPlus, UserMinus } from "lucide-react";
import { Youtube, Music, Facebook, Linkedin, Instagram, Twitter, MessageSquare } from "lucide-react";
import Navigation from "@/components/Navigation";
import VerifiedBadge from "@/components/VerifiedBadge";
import ProfileResourceCard from "@/components/library/ProfileResourceCard";
import ProfileVideoCard from "@/components/library/ProfileVideoCard";
import { useProfileVideoBookmarks } from "@/hooks/useProfileVideoBookmarks";
import ResourcePreview from "@/components/library/ResourcePreview";
import PaginationControls from "@/components/ui/pagination-controls";
import { usePagination, PUBLIC_PAGE_SIZE } from "@/hooks/usePagination";


const UserProfile = () => {
  const navigate = useNavigate();
  const { userId } = useParams();
  // Tab lives in the URL (?tab=...) so Back from a video restores it.
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") || "resources";
  const handleTabChange = (tab: string) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("tab", tab);
      return next;
    }, { replace: true });
  };
  const [currentUser, setCurrentUser] = useState<any>(null);
  const videoBookmarks = useProfileVideoBookmarks(currentUser?.id);
  const [profile, setProfile] = useState<any>(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [uploads, setUploads] = useState<any[]>([]);
  const [videos, setVideos] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [resourcesSort, setResourcesSort] = useState<ProfileContentSort>("latest");
  const [videosSort, setVideosSort] = useState<ProfileContentSort>("latest");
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
    }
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
    // School-owned uploads belong to the school page, never a public user profile.
    const { data } = await supabase
      .from("resources")
      .select("*")
      .eq("uploader_id", id)
      .eq("status", "approved")
      .is("published_school_id", null)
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
      .is("school_id", null)
      .is("published_school_id", null)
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
    const matches = uploads.filter((r) => !q ||
      (r.title || "").toLowerCase().includes(q) ||
      (r.subject || "").toLowerCase().includes(q) ||
      (r.resource_type || "").toLowerCase().includes(q)
    );
    return sortProfileContent(matches, resourcesSort, (r) => r.created_at, (r) => r.download_count);
  }, [uploads, searchQuery, resourcesSort]);

  const uploadsPagination = usePagination(filteredUploads, {
    pageSize: PUBLIC_PAGE_SIZE,
    resetKey: `${searchQuery}:${resourcesSort}:${filteredUploads.length}`,
  });

  const sortedVideos = useMemo(() =>
    sortProfileContent(videos, videosSort, (v) => v.created_at, (v) => v.views_count),
    [videos, videosSort],
  );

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
      <Seo
        title={`${profile.first_name || ""} ${profile.last_name || ""}`.trim() || "Member profile"}
        description={profile.bio || `Profile, uploads and video lessons shared by this SOMA KONNECT member.`}
        path={`/profile/${profile.id}`}
        image={profile.avatar_url}
        type="profile"
      />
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
        <Card className="mb-6 overflow-hidden">
          {/* Cover */}
          <div className="relative h-32 md:h-44 bg-gradient-to-r from-primary via-secondary to-accent">
            {profile.banner_url && (
              <img src={profile.banner_url} alt="Cover" className="absolute inset-0 w-full h-full object-cover" />
            )}
          </div>
          <CardContent className="pt-0">
            <div className="flex flex-col md:flex-row items-center gap-6">
              <Avatar className="h-32 w-32 -mt-8 border-4 border-background shadow-lg">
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

        <Tabs value={activeTab} onValueChange={handleTabChange}>
          <TabsList>
            <TabsTrigger value="resources">Resources ({uploads.length})</TabsTrigger>
            <TabsTrigger value="videos">Videos ({videos.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="resources">
            <Card>
              <CardHeader className="space-y-3">
                <CardTitle>Uploaded Resources</CardTitle>
                <div className="flex items-center gap-2">
                  <ProfileSearch
                    value={searchQuery}
                    onChange={setSearchQuery}
                    placeholder="Search resources by title, subject..."
                    label="resources"
                  />
                  <ProfileSortToggle value={resourcesSort} onChange={setResourcesSort} label="resources" />
                </div>
              </CardHeader>
              <CardContent>
                {uploads.length === 0 ? (
                  <p className="text-muted-foreground">No resources uploaded yet</p>
                ) : filteredUploads.length === 0 ? (
                  <p className="text-muted-foreground">No resources match "{searchQuery}"</p>
                ) : (
                  <>
                    <div className="card-grid-stable grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
                      {uploadsPagination.pageItems.map((resource: any) => (
                        <ProfileResourceCard
                          key={resource.id}
                          resource={resource}
                          currentUserId={currentUser?.id}
                          onPreview={() => setSelectedResource(resource)}
                          onDownload={() => handleDownload(resource)}
                        />
                      ))}
                    </div>
                    <div className="mt-4">
                      <PaginationControls
                        page={uploadsPagination.page}
                        totalPages={uploadsPagination.totalPages}
                        onPageChange={uploadsPagination.setPage}
                        totalItems={uploadsPagination.total}
                        pageSize={PUBLIC_PAGE_SIZE}
                      />
                    </div>
                  </>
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
              <CardHeader className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle>Uploaded Videos</CardTitle>
                  <ProfileSortToggle value={videosSort} onChange={setVideosSort} label="videos" />
                </div>
              </CardHeader>
              <CardContent>
                {videos.length === 0 ? (
                  <p className="text-muted-foreground">No videos uploaded yet</p>
                ) : (
                  <div className="grid min-w-0 grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
                    {sortedVideos.map((video) => (
                      <ProfileVideoCard
                        key={video.id}
                        video={video}
                        creator={profile}
                        onPlay={() => navigate(`/videos?v=${video.id}&u=${userId}`)}
                        isSaved={videoBookmarks.savedIds.includes(video.id)}
                        savePending={videoBookmarks.pendingId !== null}
                        onSave={() => videoBookmarks.toggle(video.id)}
                      />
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
