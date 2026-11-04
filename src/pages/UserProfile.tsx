import ProfileContentToolbar from "@/components/profile/ProfileContentToolbar";
import ProfileContentTabs from "@/components/profile/ProfileContentTabs";
import { useProfileTabOrder } from "@/hooks/useProfileTabOrder";
import ProfileExtraContent from "@/components/profile/ProfileExtraContent";
import { useProfileExtraContent } from "@/hooks/useProfileExtraContent";
import { populatedProfileTabs } from "@/lib/profile-content-tabs";
import ProfileSortToggle from "@/components/profile/ProfileSortToggle";
import { sortProfileContent, type ProfileContentSort } from "@/lib/profile-content-sort";
import Seo from "@/components/seo/Seo";
import { useState, useEffect, useMemo, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import ProfileConnectionsDialog from "@/components/profile/ProfileConnectionsDialog";
import { followAction, followCountDelta } from "@/lib/profile-follow";
import { setRedirectAfterLogin } from "@/hooks/useRoutepersistence";
import { useNavigate, useParams, useSearchParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import PublicProfileHeader from "@/components/profile/PublicProfileHeader";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import Navigation from "@/components/Navigation";
import ProfileResourceCard from "@/components/library/ProfileResourceCard";
import ProfileVideoCard from "@/components/library/ProfileVideoCard";
import { useProfileVideoBookmarks } from "@/hooks/useProfileVideoBookmarks";
import ResourcePreview from "@/components/library/ResourcePreview";
import PaginationControls from "@/components/ui/pagination-controls";
import { usePagination, PUBLIC_PAGE_SIZE } from "@/hooks/usePagination";


const UserProfile = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [connections, setConnections] = useState<"followers" | "following" | null>(null);
  const [followStates, setFollowStates] = useState<Record<string, boolean>>({});
  const [pendingFollow, setPendingFollow] = useState<string | null>(null);
  const followLock = useRef(false);
  const tabPreferences = useProfileTabOrder();
  const { userId } = useParams();
  // Tab lives in the URL (?tab=...) so Back from a video restores it.
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") || "overview";
  const handleTabChange = (tab: string) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("tab", tab);
      return next;
    }, { replace: true });
  };
  const [currentUser, setCurrentUser] = useState<any>(null);
  const videoBookmarks = useProfileVideoBookmarks(currentUser?.id);
  const extraContent = useProfileExtraContent(userId, currentUser?.id, true);
  const extraTabs = populatedProfileTabs(Object.fromEntries(Object.entries(extraContent.data || {}).map(([key, rows]) => [key, rows.length])));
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
    setCurrentUser(user);
    setProfile(null);
    setIsFollowing(false);
    setFollowStates({});
    setConnections(null);
    if (userId) {
      fetchProfile(userId);
      if (user) checkIfFollowing(user.id, userId);
      fetchFollowCounts(userId);
      fetchUploads(userId);
      fetchVideos(userId);
    }
  };

  const fetchProfile = async (id: string) => {
    const { data, error } = await supabase.rpc("get_public_profile", { _user_id: id });

    if (error || !data) {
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
    const { data: countRows } = await (supabase.rpc as any)("get_follow_counts", { _user_id: id });
    const followersCount = Number(countRows?.[0]?.followers ?? 0);
    const followingCount = Number(countRows?.[0]?.following ?? 0);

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

  const requireLogin = () => {
    setRedirectAfterLogin(window.location.pathname + window.location.search);
    toast.info("Please login to follow people");
    navigate("/auth");
  };
  const handleConnectionFollow = async (targetId: string, previous: boolean) => {
    if (followLock.current) return;
    followLock.current = true;
    setPendingFollow(targetId);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const action = followAction(user?.id, targetId);
      if (action === "login") { requireLogin(); return; }
      if (action === "self") return;
      const next = !previous;
      const { error } = await supabase.rpc("set_profile_follow", { _target_id: targetId, _following: next });
      if (error) throw error;
      setFollowStates(states => ({ ...states, [targetId]: next }));
      if (targetId === userId) {
        setIsFollowing(next);
        setFollowersCount(count => Math.max(0, count + followCountDelta(previous, next)));
      }
      if (user?.id === userId) setFollowingCount(count => Math.max(0, count + followCountDelta(previous, next)));
      void queryClient.invalidateQueries({ queryKey: ["profile-connections"] });
      if (userId) void fetchFollowCounts(userId);
    } catch {
      toast.error("Could not update follow status. Please try again.");
    } finally {
      followLock.current = false;
      setPendingFollow(null);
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

      <div className="container mx-auto min-w-0 px-3 py-4 sm:px-6 sm:py-6">
        <PublicProfileHeader
          profile={profile}
          followersCount={followersCount}
          followingCount={followingCount}
          isFollowing={isFollowing}
          onFollow={() => { if (userId) void handleConnectionFollow(userId, isFollowing); }}
          onMessage={() => currentUser ? navigate(`/messages?user=${userId}`) : requireLogin()}
          onConnections={setConnections}
          followPending={pendingFollow !== null}
          isSelf={currentUser?.id === userId}
        />
        <ProfileConnectionsDialog ownerId={profile.id} direction={connections} viewerId={currentUser?.id} onClose={() => setConnections(null)} onDirection={setConnections} states={followStates} pendingId={pendingFollow} onFollow={handleConnectionFollow} />

        <Tabs value={activeTab} onValueChange={handleTabChange}>
          <ProfileContentTabs activeTab={activeTab} order={tabPreferences.order} items={[
            { value: "overview", label: "Overview" },
            { value: "resources", label: "Resources" }, { value: "videos", label: "Videos" },
            ...extraTabs.map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1) })),
          ]} />
          <ProfileExtraContent content={extraContent.data} />

          <TabsContent value="overview">
            <section className="space-y-2 py-3">
              <h2 className="text-base font-semibold">About</h2>
              <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{profile.bio || "No bio added yet."}</p>
              {(profile.title_at_workplace || profile.school_or_workplace) && <p className="text-sm text-muted-foreground">{[profile.title_at_workplace, profile.school_or_workplace].filter(Boolean).join(" · ")}</p>}
              {profile.created_at && <p className="text-sm text-muted-foreground">Joined {new Date(profile.created_at).toLocaleDateString("en-US", { month: "short", year: "numeric" })}</p>}
            </section>
          </TabsContent>

          <TabsContent value="resources">
            <Card>
              <CardHeader className="space-y-3">
                <CardTitle>Uploaded Resources</CardTitle>
                <ProfileContentToolbar value={searchQuery} onChange={setSearchQuery} placeholder="Search resources by title, subject..." label="resources" sort={resourcesSort} onSortChange={setResourcesSort} />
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
                        hideCreator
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
