import { useNavigationState } from '@/hooks/useNavigationState';
import { useResourceHistoryState } from '@/hooks/useResourceHistoryState';
import ProfileContentToolbar from "@/components/profile/ProfileContentToolbar";
import { PROFILE_COLUMNS } from "@/lib/profile-columns";
import ProfileContentTabs from "@/components/profile/ProfileContentTabs";
import ProfileTabOrderSettings from "@/components/profile/ProfileTabOrderSettings";
import SavedItem from "@/components/profile/SavedItem";
import VideoShareDialog from "@/components/videos/VideoShareDialog";
import { useProfileTabOrder } from "@/hooks/useProfileTabOrder";
import ProfileExtraContent from "@/components/profile/ProfileExtraContent";
import { useProfileExtraContent } from "@/hooks/useProfileExtraContent";
import { populatedProfileTabs } from "@/lib/profile-content-tabs";
import { ShellSidebarToggle, ShellHeaderActions } from "@/components/layout/ShellNavSlots";
import { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { deleteFromR2, uploadToR2, getR2OrSignedUrl } from "@/lib/r2";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import { ArrowLeft, Edit, Trash2, Download, Eye, Plus, Moon, Sun, Palette, Youtube, Facebook, Linkedin, Instagram, Twitter, MessageCircle, X, Check, Briefcase, GraduationCap, MapPin, BookOpen, Bookmark, Camera, Forward as Share2, QrCode, Calendar, Globe, Users, FileText, School, Zap, Upload } from "lucide-react";
import QRCode from "qrcode";
import { Badge } from "@/components/ui/badge";
import { Link } from "react-router-dom";
import somaLogo from "@/assets/soma-logo-new.png";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import UploadForm from "@/components/library/UploadForm";
import PaginationControls from "@/components/ui/pagination-controls";
import { usePagination, PUBLIC_PAGE_SIZE } from "@/hooks/usePagination";

import { Switch } from "@/components/ui/switch";
import { useTheme } from "next-themes";
import Navigation from "@/components/Navigation";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import VerifiedBadge from "@/components/VerifiedBadge";
import { useColorTheme, ColorTheme, themes as colorThemes } from "@/hooks/useColorTheme";
import MyProviderSection from "@/components/services/MyProviderSection";
import ProfileResourceCard from "@/components/library/ProfileResourceCard";
import ProfileVideoCard from "@/components/library/ProfileVideoCard";
import ResourcePreview from "@/components/library/ResourcePreview";
import ProfileSortToggle from "@/components/profile/ProfileSortToggle";
import { useIsMobile } from "@/hooks/use-mobile";
import { sortProfileContent, type ProfileContentSort } from "@/lib/profile-content-sort";
import { useProfileVideoBookmarks } from "@/hooks/useProfileVideoBookmarks";
import { EditVideoDialog } from "@/components/studio/EditVideoDialog";
import { fetchPublicProfiles } from "@/lib/public-profiles";

// TikTok icon component
const TikTokIcon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z"/>
  </svg>
);

const Profile = () => {
  const navigate = useNavigate();
  const tabPreferences = useProfileTabOrder();
  const { theme, setTheme } = useTheme();
  const { colorTheme, saveTheme } = useColorTheme();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const videoBookmarks = useProfileVideoBookmarks(user?.id);
  const extraContent = useProfileExtraContent(user?.id, user?.id);
  const extraTabs = populatedProfileTabs(Object.fromEntries(Object.entries(extraContent.data || {}).map(([key, rows]) => [key, rows.length])));
  const [downloads, setDownloads] = useState<any[]>([]);
  const [uploads, setUploads] = useState<any[]>([]);
  const [videos, setVideos] = useState<any[]>([]);
  const [mySchools, setMySchools] = useState<any[]>([]);
  const [savedProviders, setSavedProviders] = useState<any[]>([]);
  const [savedVideos, setSavedVideos] = useState<any[]>([]);
  const [shareSavedVideo, setShareSavedVideo] = useState<any>(null);
  const [savedResources, setSavedResources] = useState<any[]>([]);
  const [savedSchools, setSavedSchools] = useState<any[]>([]);
  const [savedJobs, setSavedJobs] = useState<any[]>([]);
  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [editingResource, setEditingResource] = useState<any>(null);
  const [deletingResourceId, setDeletingResourceId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  // Tab lives in the URL (?tab=...) so returning from a video (Back button)
  // restores the exact tab the viewer came from.
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") || "overview";
  const setActiveTab = useCallback((tab: string) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("tab", tab);
      return next;
    }, { replace: true });
  }, [setSearchParams]);

  
  // Edit mode states
  const [editingBio, setEditingBio] = useState(false);
  const [editingPersonal, setEditingPersonal] = useState(false);
  const [editingSocial, setEditingSocial] = useState(false);
  const [editingTheme, setEditingTheme] = useState(false);
  
  // Temp form data for editing
  const [tempProfile, setTempProfile] = useState<any>(null);
  const [uploadsSearch, setUploadsSearch] = useNavigationState("pages/Profile.tsx.uploadsSearch", "");
  const [downloadsSearch, setDownloadsSearch] = useNavigationState("pages/Profile.tsx.downloadsSearch", "");
  const [videosSearch, setVideosSearch] = useNavigationState("pages/Profile.tsx.videosSearch", "");
  const [uploadsSort, setUploadsSort] = useNavigationState<ProfileContentSort>("pages/Profile.tsx.uploadsSort", "latest");
  const [downloadsSort, setDownloadsSort] = useNavigationState<ProfileContentSort>("pages/Profile.tsx.downloadsSort", "latest");
  const [videosSort, setVideosSort] = useNavigationState<ProfileContentSort>("pages/Profile.tsx.videosSort", "latest");
  const [savedSort, setSavedSort] = useNavigationState<ProfileContentSort>("pages/Profile.tsx.savedSort", "latest");
  const [showCoverEdit, setShowCoverEdit] = useState(false);
  const [showAvatarEdit, setShowAvatarEdit] = useState(false);
  const isMobile = useIsMobile();
  const [previewResource, setPreviewResource] = useResourceHistoryState<any>("pages/Profile.tsx", "resources");

  useEffect(() => {
    checkUser();
  }, []);

  useEffect(() => {
    if (user) {
      fetchFollowCounts(user.id);
    }
  }, [user]);

  useEffect(() => {
    if (profile) {
      setTempProfile({ ...profile });
    }
  }, [profile]);

  const checkUser = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        navigate("/auth");
        return;
      }
      setUser(session.user);
      await Promise.all([fetchProfile(session.user.id), fetchDownloads(session.user.id), fetchUploads(session.user.id), fetchVideos(session.user.id), fetchMySchools(session.user.id), fetchSavedProviders(session.user.id)]);
    } catch (error) {
      console.error("Error checking user:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchMySchools = async (userId: string) => {
    const { data, error } = await supabase
      .from("schools")
      .select("id, name, slug, logo_url, status")
      .eq("owner_id", userId);

    if (error) {
      console.error("Error fetching schools:", error);
    } else {
      setMySchools(data || []);
    }
  };

  const fetchSavedProviders = async (userId: string) => {
    // Everything the user has bookmarked anywhere on the platform, in parallel.
    const [providersRes, videosRes, resourcesRes, schoolsRes, jobsRes] = await Promise.all([
      supabase
        .from("saved_providers")
        .select(`
          id,
          created_at,
          provider:service_providers(
            id,
            business_name,
            slug,
            logo_url,
            district,
            is_verified,
            followers_count,
            category:service_categories(name)
          )
        `)
        .eq("user_id", userId)
        .order("created_at", { ascending: false }),
      supabase
        .from("saved_videos")
        .select("id, created_at, video:videos(*)")
        .eq("user_id", userId)
        .order("created_at", { ascending: false }),
      supabase
        .from("saved_resources")
        .select("id, created_at, resource:resources(*)")
        .eq("user_id", userId)
        .order("created_at", { ascending: false }),
      (supabase as any)
        .from("saved_schools")
        .select("id, created_at, school:schools(id, name, slug, logo_url, district, category, is_verified)")
        .eq("user_id", userId)
        .order("created_at", { ascending: false }),
      (supabase as any)
        .from("saved_jobs")
        .select("id, created_at, job:jobs(id, title, company_name, location, job_type, deadline)")
        .eq("user_id", userId)
        .order("created_at", { ascending: false }),
    ]);

    if (providersRes.error) console.error("Error fetching saved providers:", providersRes.error);
    else setSavedProviders(providersRes.data || []);
    if (videosRes.error) console.error("Error fetching saved videos:", videosRes.error);
    else {
      const rows = (videosRes.data || []).filter((s: any) => s.video);
      const creatorIds = [...new Set(rows.map((s: any) => s.video.user_id).filter(Boolean))] as string[];
      const { data: creators } = creatorIds.length ? await fetchPublicProfiles(creatorIds) : { data: [] };
      const byId = new Map((creators || []).map((creator) => [creator.id, creator]));
      setSavedVideos(rows.map((s: any) => ({ ...s, creator: byId.get(s.video.user_id) || null })));
    }
    if (resourcesRes.error) console.error("Error fetching saved resources:", resourcesRes.error);
    else setSavedResources((resourcesRes.data || []).filter((s: any) => s.resource));
    if (schoolsRes.error) console.error("Error fetching saved schools:", schoolsRes.error);
    else setSavedSchools((schoolsRes.data || []).filter((s: any) => s.school));
    if (jobsRes.error) console.error("Error fetching saved jobs:", jobsRes.error);
    else setSavedJobs((jobsRes.data || []).filter((s: any) => s.job));
  };

  const fetchProfile = async (userId: string) => {
    const { data, error } = await supabase
      .from("profiles")
      .select(PROFILE_COLUMNS)
      .eq("id", userId)
      .single();

    if (error) {
      console.error("Error fetching profile:", error);
    } else {
      setProfile(data);
    }
  };

  const fetchFollowCounts = async (userId: string) => {
    const { data: countRows } = await (supabase.rpc as any)("get_follow_counts", { _user_id: userId });
    const followersCount = Number(countRows?.[0]?.followers ?? 0);
    const followingCount = Number(countRows?.[0]?.following ?? 0);

    setFollowersCount(followersCount || 0);
    setFollowingCount(followingCount || 0);
  };

  const fetchDownloads = async (userId: string) => {
    const { data, error } = await supabase
      .from("downloads")
      .select("*, resources(*)")
      .eq("user_id", userId)
      .order("downloaded_at", { ascending: false });

    if (error) {
      console.error("Error fetching downloads:", error);
    } else {
      setDownloads(data || []);
    }
  };

  const fetchUploads = async (userId: string) => {
    // Personal profile only ever shows personal content. Anything published on
    // behalf of a school lives on that school's page, not here.
    const { data, error } = await supabase
      .from("resources")
      .select("*")
      .eq("uploader_id", userId)
      .is("published_school_id", null)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching uploads:", error);
    } else {
      setUploads(data || []);
    }
  };

  const fetchVideos = async (userId: string) => {
    const { data, error } = await supabase
      .from("videos")
      .select("*")
      .eq("user_id", userId)
      .is("school_id", null)
      .is("published_school_id", null)
      .eq("is_draft", false)
      .eq("deleted", false)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching videos:", error);
    } else {
      setVideos(data || []);
    }
  };

  const validateUrl = (url: string) => {
    if (!url) return true;
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  };

  const handleSaveSection = async (section: 'bio' | 'personal' | 'social') => {
    if (!tempProfile) return;
    setSaving(true);

    if (section === 'social') {
      const socialFields = ['youtube', 'tiktok', 'facebook', 'linkedin', 'instagram', 'twitter'];
      for (const field of socialFields) {
        if (tempProfile[field] && !validateUrl(tempProfile[field])) {
          toast.error(`Invalid ${field} URL`);
          setSaving(false);
          return;
        }
      }
    }

    try {
      let updateData: any = {};
      
      if (section === 'bio') {
        updateData = { bio: tempProfile.bio };
      } else if (section === 'personal') {
        updateData = {
          first_name: tempProfile.first_name,
          last_name: tempProfile.last_name,
          school_or_workplace: tempProfile.school_or_workplace,
          qualification: tempProfile.qualification,
          teaching_experience: tempProfile.teaching_experience,
          subject: tempProfile.subject,
          title_at_workplace: tempProfile.title_at_workplace,
        };
      } else if (section === 'social') {
        updateData = {
          youtube: tempProfile.youtube,
          tiktok: tempProfile.tiktok,
          facebook: tempProfile.facebook,
          linkedin: tempProfile.linkedin,
          instagram: tempProfile.instagram,
          twitter: tempProfile.twitter,
          whatsapp: tempProfile.whatsapp,
        };
      }

      const { error } = await supabase
        .from("profiles")
        .update(updateData)
        .eq("id", user.id);

      if (error) throw error;
      
      setProfile({ ...profile, ...updateData });
      toast.success("Updated successfully!");
      
      if (section === 'bio') setEditingBio(false);
      if (section === 'personal') setEditingPersonal(false);
      if (section === 'social') setEditingSocial(false);
    } catch (error: any) {
      toast.error(error.message || "Failed to update");
    } finally {
      setSaving(false);
    }
  };

  const handleCancelEdit = (section: 'bio' | 'personal' | 'social' | 'theme') => {
    setTempProfile({ ...profile });
    if (section === 'bio') setEditingBio(false);
    if (section === 'personal') setEditingPersonal(false);
    if (section === 'social') setEditingSocial(false);
    if (section === 'theme') setEditingTheme(false);
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png'];
    if (!allowedTypes.includes(file.type)) {
      toast.error('Please upload a JPG, JPEG, or PNG image');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      toast.error('Image size must be less than 2MB');
      return;
    }

    setUploadingAvatar(true);
    try {
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
      // Deterministic filename so a new upload replaces the previous avatar
      // rather than accumulating orphan objects in R2.
      const filePath = `${user.id}/avatar.${ext}`;

      // Best-effort cleanup of a previous avatar with a different extension.
      try {
        const prev = profile?.avatar_url as string | undefined;
        if (prev && prev.includes('/r2-public/avatars/')) {
          const prevPath = decodeURIComponent(prev.split('/r2-public/avatars/')[1]?.split('?')[0] || '');
          if (prevPath && prevPath !== filePath) await deleteFromR2('avatars', prevPath);
        }
      } catch { /* ignore cleanup errors */ }

      const up = await uploadToR2('avatars', filePath, file, file.type);
      // Cache-bust so the browser fetches the new image immediately.
      const publicUrl = `${up.publicUrl}?v=${Date.now()}`;

      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: publicUrl })
        .eq('id', user.id);

      if (updateError) throw updateError;

      setProfile({ ...profile, avatar_url: publicUrl });
      toast.success('Avatar updated successfully!');
    } catch (error: any) {
      toast.error(error.message || 'Failed to upload avatar');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png'];
    if (!allowedTypes.includes(file.type)) {
      toast.error('Please upload a JPG, JPEG, or PNG image');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image size must be less than 5MB');
      return;
    }
    setUploadingCover(true);
    try {
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
      const filePath = `${user.id}/cover.${ext}`;
      try {
        const prev = profile?.banner_url as string | undefined;
        if (prev && prev.includes('/r2-public/avatars/')) {
          const prevPath = decodeURIComponent(prev.split('/r2-public/avatars/')[1]?.split('?')[0] || '');
          if (prevPath && prevPath !== filePath) await deleteFromR2('avatars', prevPath);
        }
      } catch { /* ignore cleanup errors */ }
      const up = await uploadToR2('avatars', filePath, file, file.type);
      const publicUrl = `${up.publicUrl}?v=${Date.now()}`;
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ banner_url: publicUrl })
        .eq('id', user.id);
      if (updateError) throw updateError;
      setProfile({ ...profile, banner_url: publicUrl });
      toast.success('Cover updated successfully!');
    } catch (error: any) {
      toast.error(error.message || 'Failed to upload cover');
    } finally {
      setUploadingCover(false);
    }
  };

  const profileUrl = `${window.location.origin}/profile/${user?.id}`;

  const handleShareProfile = async () => {
    const shareData = {
      title: `${profile?.first_name} ${profile?.last_name} on SOMA KONNECT`,
      text: `Check out ${profile?.first_name} ${profile?.last_name}'s profile on SOMA KONNECT`,
      url: profileUrl,
    };
    if (navigator.share) {
      try { await navigator.share(shareData); return; } catch { /* user cancelled */ }
    }
    try {
      await navigator.clipboard.writeText(profileUrl);
      toast.success('Profile link copied');
    } catch {
      toast.error('Failed to share profile');
    }
  };

  const handleShowQr = async () => {
    try {
      // High error correction so the centered logo never breaks scanning.
      const url = await QRCode.toDataURL(profileUrl, { width: 320, margin: 2, errorCorrectionLevel: "H" });
      setQrDataUrl(url);
      setQrOpen(true);
    } catch {
      toast.error('Failed to generate QR code');
    }
  };

  const shareProfileTo = (channel: "whatsapp" | "facebook" | "soma" | "general") => {
    const text = `Check out ${profile?.first_name} ${profile?.last_name}'s profile on SOMA KONNECT`;
    if (channel === "whatsapp") {
      window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${profileUrl}`)}`, "_blank", "noopener,noreferrer");
    } else if (channel === "facebook") {
      window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(profileUrl)}`, "_blank", "noopener,noreferrer");
    } else if (channel === "soma") {
      navigator.clipboard.writeText(profileUrl).then(
        () => toast.success("Link copied — paste it in a SOMA KONNECT chat"),
        () => toast.error("Failed to copy link"),
      );
    } else {
      handleShareProfile();
    }
  };

  const handleDeleteResource = async (resourceId: string) => {
    const target = uploads.find(u => u.id === resourceId);
    if (!target) return;
    setDeleting(true);
    const prev = uploads;
    // Optimistic UI
    setUploads(prev.filter(u => u.id !== resourceId));
    try {
      // Collect attachment file paths first so we can clean R2 after the DB cascade
      const { data: atts } = await (supabase.from("resource_attachments" as any) as any)
        .select("file_path")
        .eq("parent_resource_id", resourceId);
      const attachmentPaths: string[] = ((atts as any) || []).map((a: any) => a.file_path).filter(Boolean);

      // Delete DB row first — confirm a row was actually removed (RLS no-op returns 0 rows, NOT an error)
      const { data: deletedRows, error } = await supabase
        .from("resources")
        .delete()
        .eq("id", resourceId)
        .select("id");
      if (error) throw error;
      if (!deletedRows || deletedRows.length === 0) {
        throw new Error("You don't have permission to delete this resource, or it no longer exists.");
      }
      // Best-effort storage cleanup (do not fail UI if file already gone)
      if (target.file_path) {
        await deleteFromR2('library-resources', target.file_path).catch((e) =>
          console.warn('Storage file cleanup failed:', e?.message ?? e),
        );
      }
      for (const p of attachmentPaths) {
        await deleteFromR2('library-resources', p).catch(() => {});
      }
      if (target.thumbnail_path) {
        await deleteFromR2('thumbnails', target.thumbnail_path).catch(() => {});
      }
      toast.success("Resource deleted");
    } catch (error: any) {
      setUploads(prev); // revert
      toast.error(error?.message || "Failed to delete resource");
    } finally {
      setDeleting(false);
      setDeletingResourceId(null);
    }
  };

  const handleDeleteVideo = async (videoId: string) => {
    if (!confirm("Are you sure you want to delete this video?")) return;

    try {
      const { error } = await supabase
        .from("videos")
        .delete()
        .eq("id", videoId);

      if (error) throw error;
      toast.success("Video deleted successfully!");
      fetchVideos(user.id);
    } catch (error: any) {
      toast.error(error.message || "Failed to delete video");
    }
  };

  const handleViewResource = async (resourceId: string) => {
    try {
      const path = uploads.find(u => u.id === resourceId)?.file_path;
      if (!path) return;
      const url = await getR2OrSignedUrl("library-resources", path, 3600);
      if (url) window.open(url, '_blank');
    } catch (error: any) {
      toast.error(error.message || "Failed to view resource");
    }
  };

  const handleEditResource = (resource: any) => {
    setEditingResource(resource);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/login", { replace: true });
  };

  const handleDownloadResource = async (resource: any) => {
    if (!resource) return;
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
      toast.success("Downloaded");
    } catch {
      toast.error("Failed to download");
    }
  };

  const filteredUploads = useMemo(() => {
    const q = uploadsSearch.trim().toLowerCase();
    const matches = uploads.filter((r) => !q ||
      [r.title, r.subject, r.class, r.resource_type].some((f) => (f || "").toLowerCase().includes(q))
    );
    return sortProfileContent(matches, uploadsSort, (r) => r.created_at, (r) => r.download_count);
  }, [uploads, uploadsSearch, uploadsSort]);

  const uploadsPagination = usePagination(filteredUploads, {
    pageSize: PUBLIC_PAGE_SIZE,
    resetKey: `${uploadsSearch}:${uploadsSort}:${filteredUploads.length}`,
  });

  const filteredDownloads = useMemo(() => {
    const q = downloadsSearch.trim().toLowerCase();
    const matches = downloads.filter((d) => {
      const r = d.resources || {};
      return !q || [r.title, r.subject, r.class, r.resource_type].some((f: any) => (f || "").toLowerCase().includes(q));
    });
    return sortProfileContent(matches, downloadsSort, (d) => d.downloaded_at, (d) => d.resources?.download_count);
  }, [downloads, downloadsSearch, downloadsSort]);

  const filteredVideos = useMemo(() => {
    const q = videosSearch.trim().toLowerCase();
    const matches = videos.filter((v) => !q ||
      [v.title, v.subject, v.class, v.category, v.subcategory, v.topic].some((f: any) => (f || "").toLowerCase().includes(q))
    );
    return sortProfileContent(matches, videosSort, (v) => v.created_at, (v) => v.views_count);
  }, [videos, videosSearch, videosSort]);

  const sortedSavedProviders = useMemo(() =>
    sortProfileContent(savedProviders, savedSort, (s) => s.created_at, (s) => s.provider?.followers_count),
    [savedProviders, savedSort],
  );

  const getSocialLinks = () => {
    const links = [];
    if (profile?.youtube) links.push({ icon: Youtube, url: profile.youtube, name: 'YouTube', color: 'text-red-600' });
    if (profile?.tiktok) links.push({ icon: TikTokIcon, url: profile.tiktok, name: 'TikTok', color: 'text-foreground' });
    if (profile?.facebook) links.push({ icon: Facebook, url: profile.facebook, name: 'Facebook', color: 'text-blue-600' });
    if (profile?.linkedin) links.push({ icon: Linkedin, url: profile.linkedin, name: 'LinkedIn', color: 'text-blue-700' });
    if (profile?.instagram) links.push({ icon: Instagram, url: profile.instagram, name: 'Instagram', color: 'text-pink-600' });
    if (profile?.twitter) links.push({ icon: Twitter, url: profile.twitter, name: 'Twitter/X', color: 'text-foreground' });
    if (profile?.whatsapp) links.push({ icon: MessageCircle, url: profile.whatsapp.startsWith('http') ? profile.whatsapp : `https://wa.me/${profile.whatsapp.replace(/\D/g, '')}`, name: 'WhatsApp', color: 'text-green-600' });
    return links;
  };

  const getCurrentTheme = () => {
    return colorThemes["elegant-dark"];
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background p-4 space-y-3">
        <div className="h-12 w-full rounded-md bg-muted animate-pulse" />
        <div className="h-40 w-full rounded-md bg-muted animate-pulse" />
        <div className="h-24 w-full rounded-md bg-muted animate-pulse" />
        <div className="h-24 w-full rounded-md bg-muted animate-pulse" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-gradient-to-r from-primary via-secondary to-accent text-white p-2 md:p-4 shadow-lg">
        <div className="container mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 md:gap-3 min-w-0 flex-1">
            <ShellSidebarToggle />
            <Link to="/">
              <Button variant="ghost" size="sm" className="text-white hover:bg-white/10 h-8 px-2">
                <ArrowLeft className="h-3 w-3 md:h-4 md:w-4 md:mr-2" />
                <span className="hidden md:inline">Home</span>
              </Button>
            </Link>
            <img src={somaLogo} alt="SOMA" className="h-6 w-6 md:h-8 md:w-8 bg-white rounded-full border border-muted shadow-sm flex-shrink-0" />
            <h1 className="font-bold text-white drop-shadow-sm text-sm md:text-xl truncate">My Profile</h1>
          </div>
          <Button variant="secondary" onClick={handleLogout} size="sm" className="h-8 px-3 text-xs md:text-sm flex-shrink-0">
            Logout
          </Button>
          <ShellHeaderActions />
        </div>
      </header>

      <main className="container mx-auto p-3 md:p-6 pb-24">
        {/* Profile Header Card */}
        <Card className="overflow-hidden mb-4">
          {/* Cover */}
          <div
            className="group relative h-32 md:h-44 bg-gradient-to-r from-primary via-secondary to-accent cursor-pointer"
            onClick={() => setShowCoverEdit((v) => !v)}
          >
            {profile?.banner_url && (
              <img src={profile.banner_url} alt="Cover" className="absolute inset-0 w-full h-full object-cover" />
            )}
            <div className={`absolute top-2 right-2 md:top-3 md:right-3 transition-opacity ${showCoverEdit ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}>
              <Label htmlFor="cover-upload" className="cursor-pointer" onClick={(e) => e.stopPropagation()}>
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  disabled={uploadingCover}
                  aria-label="Edit cover"
                  title="Edit cover"
                  className="h-8 w-8 rounded-full bg-background/90 hover:bg-background"
                  asChild
                >
                  <span><Camera className={`h-4 w-4 ${uploadingCover ? "animate-pulse" : ""}`} /></span>
                </Button>
              </Label>
              <Input id="cover-upload" type="file" accept="image/jpeg,image/jpg,image/png" className="hidden" onChange={handleCoverUpload} />
            </div>
          </div>
          <CardContent className="pt-0 px-4 md:px-6 pb-4">
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
              {/* Avatar + identity */}
              <div className="flex flex-row items-start sm:items-end gap-3 min-w-0">
                <div className="group relative -mt-5 md:-mt-14 flex-shrink-0">
                  <Avatar
                    className="group h-20 w-20 md:h-28 md:w-28 border-4 border-background shadow-lg cursor-pointer"
                    onClick={() => setShowAvatarEdit((v) => !v)}
                  >
                    <AvatarImage src={profile?.avatar_url || ""} />
                    <AvatarFallback className="text-2xl bg-muted">
                      {profile?.first_name?.[0]}{profile?.last_name?.[0]}
                    </AvatarFallback>
                  </Avatar>
                  <Label
                    htmlFor="avatar-upload"
                    className={`cursor-pointer absolute bottom-1 right-1 transition-opacity ${showAvatarEdit ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="flex items-center justify-center h-7 w-7 rounded-full bg-primary text-primary-foreground border-2 border-background shadow">
                      <Camera className="h-3.5 w-3.5" />
                    </span>
                  </Label>
                  <Input id="avatar-upload" type="file" accept="image/jpeg,image/jpg,image/png" className="hidden" onChange={handleAvatarUpload} />
                </div>
                <div className="flex items-start gap-2 min-w-0 flex-1 pt-2 md:pt-0 pb-1">
                  <div className="text-left min-w-0 flex-1">
                    <h2 className="text-base md:text-xl font-bold inline-flex items-center gap-1 max-w-full">
                      <span className="truncate">{profile?.first_name} {profile?.last_name}</span>
                      <VerifiedBadge isVerified={profile?.is_verified} />
                    </h2>
                    {profile?.email && (
                      <p className="text-xs text-muted-foreground truncate">@{profile.email.split('@')[0]}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-muted-foreground">
                      {profile?.created_at && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          Joined {new Date(profile.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                        </span>
                      )}
                      <span className="hidden md:inline-flex items-center gap-1">
                        <Globe className="h-3 w-3" />www.somakonnect.com
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleShowQr}
                    aria-label="Show QR code"
                    className="md:hidden flex-shrink-0 inline-flex h-16 w-16 items-center justify-center rounded-xl bg-primary/10 text-primary hover:bg-primary/20 self-start mt-1"
                  >
                    <QrCode className="h-9 w-9" />
                  </button>
                </div>
              </div>
              {/* Stats + actions */}
              <div className="flex flex-col items-stretch md:items-end gap-2.5 flex-shrink-0 min-w-0">
                <div className="flex gap-1 md:gap-3 min-w-0">
                  <div className="flex flex-1 md:flex-none flex-col items-center rounded-lg border px-1 md:px-3 py-1 min-w-0">
                    <div className="flex items-center justify-center gap-1 min-w-0">
                      <FileText className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                      <p className="font-bold text-xs md:text-sm leading-none">{uploads.length}</p>
                    </div>
                    <p className="mt-0.5 text-center text-[9px] min-[360px]:text-[10px] leading-none text-muted-foreground whitespace-nowrap">Resources</p>
                  </div>
                  <div className="flex flex-1 md:flex-none flex-col items-center rounded-lg border px-1 md:px-3 py-1 min-w-0">
                    <div className="flex items-center justify-center gap-1 min-w-0">
                      <Users className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                      <p className="font-bold text-xs md:text-sm leading-none">{followersCount}</p>
                    </div>
                    <p className="mt-0.5 text-center text-[9px] min-[360px]:text-[10px] leading-none text-muted-foreground whitespace-nowrap">Followers</p>
                  </div>
                  <div className="flex flex-1 md:flex-none flex-col items-center rounded-lg border px-1 md:px-3 py-1 min-w-0">
                    <div className="flex items-center justify-center gap-1 min-w-0">
                      <Users className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                      <p className="font-bold text-xs md:text-sm leading-none">{followingCount}</p>
                    </div>
                    <p className="mt-0.5 text-center text-[9px] min-[360px]:text-[10px] leading-none text-muted-foreground whitespace-nowrap">Following</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleShareProfile}
                    aria-label="Share profile"
                    className="md:hidden flex-shrink-0 flex items-center justify-center gap-1 rounded-lg bg-primary/10 text-primary px-2.5 text-xs font-semibold hover:bg-primary/20"
                  >
                    <Share2 className="h-4 w-4" />
                    <span className="hidden min-[380px]:inline">Share</span>
                  </button>
                </div>
                <div className="hidden md:flex gap-2">
                  <Button size="sm" variant="outline" className="h-8 text-xs hover:bg-primary hover:text-primary-foreground hover:border-primary" onClick={() => { setActiveTab("overview"); setEditingPersonal(true); }}>
                    <Edit className="h-3.5 w-3.5 mr-1.5" />Edit Profile
                  </Button>
                  <Button size="sm" variant="outline" className="h-8 text-xs hover:bg-primary hover:text-primary-foreground hover:border-primary" onClick={handleShareProfile}>
                    <Share2 className="h-3.5 w-3.5 mr-1.5" />Share Profile
                  </Button>
                  <Button size="sm" variant="outline" className="h-8 text-xs hover:bg-primary hover:text-primary-foreground hover:border-primary" onClick={handleShowQr}>
                    <QrCode className="h-3.5 w-3.5 mr-1.5" />QR Code
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <div className="relative">
          <ProfileContentTabs activeTab={activeTab} order={tabPreferences.order} items={[
            { value: "overview", label: "Overview" }, { value: "resources", label: "Resources" },
            { value: "downloads", label: "Downloads" }, { value: "videos", label: "Videos" }, { value: "saved", label: "Saved" },
            ...extraTabs.map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1) })),
          ]} />
          <div className="mb-2 flex justify-end"><ProfileTabOrderSettings order={tabPreferences.order} onSave={tabPreferences.saveOrder} /></div>
          </div>
          <ProfileExtraContent content={extraContent.data} />

          <TabsContent value="overview">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
              {/* Left column */}
              <div className="space-y-3">

            {/* Bio Section */}
            <Card>
              <CardHeader className="pb-1.5 pt-4 px-4">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">About</CardTitle>
                  {!editingBio ? (
                    <Button variant="ghost" size="sm" onClick={() => setEditingBio(true)}>
                      <Edit className="h-4 w-4" />
                    </Button>
                  ) : (
                    <div className="flex gap-1">
                      <Button variant="ghost" size="sm" onClick={() => handleCancelEdit('bio')}>
                        <X className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => handleSaveSection('bio')} disabled={saving}>
                        <Check className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent className="px-4 pb-3">
                {editingBio ? (
                  <Textarea
                    value={tempProfile?.bio || ""}
                    onChange={(e) => setTempProfile({ ...tempProfile, bio: e.target.value })}
                    placeholder="Tell us about yourself..."
                    rows={3}
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {profile?.bio || "No bio added yet. Click edit to add your bio."}
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Personal Information Section */}
            <Card>
              <CardHeader className="pb-1.5 pt-4 px-4">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Personal Information</CardTitle>
                  {!editingPersonal ? (
                    <Button variant="ghost" size="sm" onClick={() => setEditingPersonal(true)}>
                      <Edit className="h-4 w-4" />
                    </Button>
                  ) : (
                    <div className="flex gap-1">
                      <Button variant="ghost" size="sm" onClick={() => handleCancelEdit('personal')}>
                        <X className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => handleSaveSection('personal')} disabled={saving}>
                        <Check className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent className="px-4 pb-3">
                {editingPersonal ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs">First Name</Label>
                        <Input
                          value={tempProfile?.first_name || ""}
                          onChange={(e) => setTempProfile({ ...tempProfile, first_name: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Last Name</Label>
                        <Input
                          value={tempProfile?.last_name || ""}
                          onChange={(e) => setTempProfile({ ...tempProfile, last_name: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">School/Workplace</Label>
                      <Input
                        value={tempProfile?.school_or_workplace || ""}
                        onChange={(e) => setTempProfile({ ...tempProfile, school_or_workplace: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Title/Position</Label>
                      <Input
                        value={tempProfile?.title_at_workplace || ""}
                        onChange={(e) => setTempProfile({ ...tempProfile, title_at_workplace: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Qualification</Label>
                      <Input
                        value={tempProfile?.qualification || ""}
                        onChange={(e) => setTempProfile({ ...tempProfile, qualification: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Teaching Experience</Label>
                      <Input
                        value={tempProfile?.teaching_experience || ""}
                        onChange={(e) => setTempProfile({ ...tempProfile, teaching_experience: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Subject</Label>
                      <Input
                        value={tempProfile?.subject || ""}
                        onChange={(e) => setTempProfile({ ...tempProfile, subject: e.target.value })}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {profile?.school_or_workplace && (
                      <div className="flex items-center gap-2 text-sm">
                        <MapPin className="h-4 w-4 text-muted-foreground" />
                        <span>{profile.school_or_workplace}</span>
                      </div>
                    )}
                    {profile?.qualification && (
                      <div className="flex items-center gap-2 text-sm">
                        <GraduationCap className="h-4 w-4 text-muted-foreground" />
                        <span>{profile.qualification}</span>
                      </div>
                    )}
                    {profile?.teaching_experience && (
                      <div className="flex items-center gap-2 text-sm">
                        <Briefcase className="h-4 w-4 text-muted-foreground" />
                        <span>{profile.teaching_experience} experience</span>
                      </div>
                    )}
                    {profile?.subject && (
                      <div className="flex items-center gap-2 text-sm">
                        <BookOpen className="h-4 w-4 text-muted-foreground" />
                        <span>{profile.subject}</span>
                      </div>
                    )}
                    {!profile?.school_or_workplace && !profile?.qualification && !profile?.teaching_experience && !profile?.subject && (
                      <p className="text-sm text-muted-foreground">No information added yet. Click edit to add your details.</p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Appearance Section */}
            <Card>
              <CardHeader className="pb-1.5 pt-4 px-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Palette className="h-4 w-4 text-muted-foreground" />
                    <CardTitle className="text-base">Appearance</CardTitle>
                  </div>
                  {!editingTheme ? (
                    <Button variant="ghost" size="sm" onClick={() => setEditingTheme(true)}>
                      <Edit className="h-4 w-4" />
                    </Button>
                  ) : (
                    <Button variant="ghost" size="sm" onClick={() => setEditingTheme(false)}>
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-3 px-4 pb-3">
                {!editingTheme ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                      <div className="flex items-center gap-3">
                        {theme === "dark" ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
                        <span className="text-sm font-medium">{theme === "dark" ? "Dark Mode" : "Light Mode"}</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                      <div className="flex items-center gap-3">
                        <div className="flex gap-1">
                          {[getCurrentTheme().preview.primary, getCurrentTheme().preview.secondary, getCurrentTheme().preview.background].map((color, i) => (
                            <div key={i} className="w-5 h-5 rounded-full border" style={{ backgroundColor: color }} />
                          ))}
                        </div>
                        <span className="text-sm font-medium">{getCurrentTheme().name}</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between p-3 rounded-lg border">
                      <div className="flex items-center gap-3">
                        {theme === "dark" ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
                        <div>
                          <p className="text-sm font-medium">Dark Mode</p>
                          <p className="text-xs text-muted-foreground">Toggle light/dark theme</p>
                        </div>
                      </div>
                      <Switch
                        checked={theme === "dark"}
                        onCheckedChange={(checked) => setTheme(checked ? "dark" : "light")}
                      />
                    </div>
                    <div className="p-3 rounded-lg border-2 border-primary bg-primary/5">
                      <div className="flex items-center gap-2">
                        <div className="flex gap-0.5">
                          {[colorThemes["elegant-dark"].preview.primary, colorThemes["elegant-dark"].preview.secondary, colorThemes["elegant-dark"].preview.background].map((color, i) => (
                            <div key={i} className="w-4 h-4 rounded-full border" style={{ backgroundColor: color }} />
                          ))}
                        </div>
                        <span className="text-xs font-medium">Elegant Dark</span>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Social Links Section */}
            <Card>
              <CardHeader className="pb-1.5 pt-4 px-4">
                <div className="flex items-center justify-between">
                  {(editingSocial || getSocialLinks().length > 0) ? <CardTitle className="text-base">Social Links</CardTitle> : <span />}
                  {!editingSocial ? (
                    <Button variant="ghost" size="sm" onClick={() => setEditingSocial(true)}>
                      <Edit className="h-4 w-4" />
                    </Button>
                  ) : (
                    <div className="flex gap-1">
                      <Button variant="ghost" size="sm" onClick={() => handleCancelEdit('social')}>
                        <X className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => handleSaveSection('social')} disabled={saving}>
                        <Check className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent className="px-4 pb-3">
                {editingSocial ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Youtube className="h-4 w-4 text-red-600 flex-shrink-0" />
                      <Input
                        value={tempProfile?.youtube || ""}
                        onChange={(e) => setTempProfile({ ...tempProfile, youtube: e.target.value })}
                        placeholder="YouTube URL"
                        className="flex-1"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <TikTokIcon className="h-4 w-4 flex-shrink-0" />
                      <Input
                        value={tempProfile?.tiktok || ""}
                        onChange={(e) => setTempProfile({ ...tempProfile, tiktok: e.target.value })}
                        placeholder="TikTok URL"
                        className="flex-1"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <Facebook className="h-4 w-4 text-blue-600 flex-shrink-0" />
                      <Input
                        value={tempProfile?.facebook || ""}
                        onChange={(e) => setTempProfile({ ...tempProfile, facebook: e.target.value })}
                        placeholder="Facebook URL"
                        className="flex-1"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <Linkedin className="h-4 w-4 text-blue-700 flex-shrink-0" />
                      <Input
                        value={tempProfile?.linkedin || ""}
                        onChange={(e) => setTempProfile({ ...tempProfile, linkedin: e.target.value })}
                        placeholder="LinkedIn URL"
                        className="flex-1"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <Instagram className="h-4 w-4 text-pink-600 flex-shrink-0" />
                      <Input
                        value={tempProfile?.instagram || ""}
                        onChange={(e) => setTempProfile({ ...tempProfile, instagram: e.target.value })}
                        placeholder="Instagram URL"
                        className="flex-1"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <Twitter className="h-4 w-4 flex-shrink-0" />
                      <Input
                        value={tempProfile?.twitter || ""}
                        onChange={(e) => setTempProfile({ ...tempProfile, twitter: e.target.value })}
                        placeholder="Twitter/X URL"
                        className="flex-1"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <MessageCircle className="h-4 w-4 text-green-600 flex-shrink-0" />
                      <Input
                        value={tempProfile?.whatsapp || ""}
                        onChange={(e) => setTempProfile({ ...tempProfile, whatsapp: e.target.value })}
                        placeholder="WhatsApp number or link"
                        className="flex-1"
                      />
                    </div>
                  </div>
                ) : (
                  <div>
                    {getSocialLinks().length > 0 ? (
                      <div className="flex flex-wrap gap-3">
                        {getSocialLinks().map((link, index) => (
                          <a
                            key={index}
                            href={link.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`p-2 rounded-full bg-muted hover:bg-muted/80 transition-colors ${link.color}`}
                            title={link.name}
                          >
                            <link.icon className="h-5 w-5" />
                          </a>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">No social links added yet. Click edit to add your links.</p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
              </div>

              {/* Right column */}
              <div className="space-y-3">
                {/* My Schools Section */}
                {mySchools.length > 0 && (
                  <Card>
                    <CardHeader className="pb-1.5 pt-4 px-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <GraduationCap className="h-4 w-4 text-muted-foreground" />
                          <CardTitle className="text-base">My Schools</CardTitle>
                        </div>
                        {mySchools.some((s: any) => s.status === 'approved') && (
                          <Link to="/school-dashboard">
                            <Button variant="ghost" size="sm" className="text-primary">
                              Manage All
                            </Button>
                          </Link>
                        )}
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-2 px-4 pb-3">
                      {mySchools.map((school: any) => (
                        <div key={school.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                          <div className="flex items-center gap-3 min-w-0">
                            {school.logo_url ? (
                              <img src={school.logo_url} alt={school.name} className="w-10 h-10 rounded-lg object-cover flex-shrink-0" />
                            ) : (
                              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                                <span className="text-sm font-bold text-primary">{school.name.charAt(0)}</span>
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-medium text-sm truncate">{school.name}</span>
                                <Badge
                                  variant={school.status === 'approved' ? 'default' : school.status === 'pending' ? 'secondary' : 'destructive'}
                                  className="text-[10px] flex-shrink-0"
                                >
                                  {school.status}
                                </Badge>
                              </div>
                            </div>
                          </div>
                          {school.status === 'approved' ? (
                            <Link to="/school-dashboard" className="flex-shrink-0">
                              <Button variant="outline" size="sm">
                                Dashboard
                              </Button>
                            </Link>
                          ) : (
                            <span className="text-xs text-muted-foreground flex-shrink-0">Pending review</span>
                          )}
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                )}

                {/* My Provider Section */}
                <MyProviderSection userId={user?.id} />

                {/* Quick Actions */}
                <Card>
                  <CardHeader className="pb-1.5 pt-4 px-4">
                    <div className="flex items-center gap-2">
                      <Zap className="h-4 w-4 text-muted-foreground" />
                      <CardTitle className="text-base">Quick Actions</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent className="px-4 pb-3">
                    <div className="grid grid-cols-2 gap-2">
                      <Link to="/library">
                        <div className="flex flex-col items-center justify-center gap-1.5 rounded-lg bg-primary text-primary-foreground p-3 h-full hover:bg-primary/90 transition-colors">
                          <FileText className="h-5 w-5" />
                          <span className="text-[11px] font-medium text-center">Create Resource</span>
                        </div>
                      </Link>
                      <Link to="/studio/videos/upload">
                        <div className="flex flex-col items-center justify-center gap-1.5 rounded-lg bg-secondary text-secondary-foreground p-3 h-full hover:bg-secondary/90 transition-colors">
                          <Upload className="h-5 w-5" />
                          <span className="text-[11px] font-medium text-center">Upload Content</span>
                        </div>
                      </Link>
                      <Link to="/school-dashboard">
                        <div className="flex flex-col items-center justify-center gap-1.5 rounded-lg bg-accent text-accent-foreground p-3 h-full hover:bg-accent/90 transition-colors">
                          <School className="h-5 w-5" />
                          <span className="text-[11px] font-medium text-center">Manage Schools</span>
                        </div>
                      </Link>
                      <Link to="/services">
                        <div className="flex flex-col items-center justify-center gap-1.5 rounded-lg bg-primary/80 text-primary-foreground p-3 h-full hover:bg-primary/70 transition-colors">
                          <Briefcase className="h-5 w-5" />
                          <span className="text-[11px] font-medium text-center">Manage Services</span>
                        </div>
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="resources">
            <Card>
              <CardHeader className="space-y-3">
                <div className="flex flex-row items-center justify-between gap-2">
                  <div>
                    <CardTitle>Your Resources</CardTitle>
                    <CardDescription>Resources you have shared with the community</CardDescription>
                  </div>
                  <Link to="/library">
                    <Button size="sm">
                      <Plus className="h-4 w-4 mr-1" />
                      Upload
                    </Button>
                  </Link>
                </div>
                <ProfileContentToolbar value={uploadsSearch} onChange={setUploadsSearch} placeholder="Search by title, subject, class, type..." label="resources" sort={uploadsSort} onSortChange={setUploadsSort} />
              </CardHeader>
              <CardContent>
                {uploads.length === 0 ? (
                  <p className="text-muted-foreground">No resources yet</p>
                ) : filteredUploads.length === 0 ? (
                  <p className="text-muted-foreground">No resources match "{uploadsSearch}"</p>
                ) : (
                  <>
                    <div className="card-grid-stable grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
                      {uploadsPagination.pageItems.map((upload: any) => (
                        <ProfileResourceCard
                          key={upload.id}
                          resource={upload}
                          currentUserId={user?.id}
                          onPreview={() => setPreviewResource(upload)}
                          onDownload={() => handleDownloadResource(upload)}
                          onEdit={() => handleEditResource(upload)}
                          onDelete={() => setDeletingResourceId(upload.id)}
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
          </TabsContent>

          <TabsContent value="downloads">
            <Card>
              <CardHeader className="space-y-3">
                <div>
                  <CardTitle>Your Downloads</CardTitle>
                  <CardDescription>Resources you have downloaded</CardDescription>
                </div>
                <ProfileContentToolbar value={downloadsSearch} onChange={setDownloadsSearch} placeholder="Search by title, subject, class, type..." label="downloads" sort={downloadsSort} onSortChange={setDownloadsSort} />
              </CardHeader>
              <CardContent>
                {downloads.length === 0 ? (
                  <p className="text-muted-foreground">No downloads yet</p>
                ) : filteredDownloads.length === 0 ? (
                  <p className="text-muted-foreground">No downloads match "{downloadsSearch}"</p>
                ) : (
                  <div className="card-grid-stable grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">

                    {filteredDownloads.map((download) => download.resources && (
                      <ProfileResourceCard
                        key={download.id}
                        resource={download.resources}
                        currentUserId={user?.id}
                        dateLabel="Downloaded"
                        dateValue={download.downloaded_at}
                        onPreview={() => setPreviewResource(download.resources)}
                        onDownload={() => handleDownloadResource(download.resources)}
                      />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="videos">
            <Card>
              <CardHeader className="space-y-3">
                <div className="flex flex-row items-center justify-between gap-2">
                  <div>
                    <CardTitle>Your Videos</CardTitle>
                    <CardDescription>Video lessons you have uploaded</CardDescription>
                  </div>
                  <Link to="/studio/videos/upload">
                    <Button size="sm">
                      <Plus className="h-4 w-4 mr-1" />
                      Upload
                    </Button>
                  </Link>
                </div>
                <ProfileContentToolbar value={videosSearch} onChange={setVideosSearch} placeholder="Search by title, subject, class, category..." label="videos" sort={videosSort} onSortChange={setVideosSort} />
              </CardHeader>
              <CardContent>
                {videos.length === 0 ? (
                  <p className="text-muted-foreground">No videos yet</p>
                ) : filteredVideos.length === 0 ? (
                  <p className="text-muted-foreground">No videos match "{videosSearch}"</p>
                ) : (
                  <div className="grid min-w-0 grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
                    {filteredVideos.map((video) => (
                      <ProfileVideoCard
                        key={video.id}
                        video={video}
                        creator={profile}
                        isOwner
                        isSaved={videoBookmarks.savedIds.includes(video.id)}
                        savePending={videoBookmarks.pendingId !== null}
                        onSave={() => videoBookmarks.toggle(video.id)}
                        onPlay={() => navigate(`/videos?v=${video.id}${(video.user_id || user?.id) ? `&u=${video.user_id || user?.id}` : ""}`)}
                        onEdit={() => setEditingVideoId(video.id)}
                        onDelete={() => handleDeleteVideo(video.id)}
                      />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>


          <TabsContent value="saved">
            <Card>
              <CardHeader className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Bookmark className="h-5 w-5" />
                      Saved
                    </CardTitle>
                    <CardDescription>Everything you've bookmarked across SOMA KONNECT</CardDescription>
                  </div>
                  <ProfileSortToggle value={savedSort} onChange={setSavedSort} label="saved" />
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                {savedProviders.length + savedVideos.length + savedResources.length + savedSchools.length + savedJobs.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">
                    Nothing saved yet. Tap the bookmark icon on videos, resources, schools, jobs or providers and they'll appear here.
                  </p>
                ) : (
                  <>
                    {savedVideos.length > 0 && (
                      <section>
                        <h3 className="mb-2 text-sm font-semibold text-muted-foreground">Videos ({savedVideos.length})</h3>
                        <div className="grid min-w-0 grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
                          {sortProfileContent(savedVideos, savedSort, (s) => s.created_at, (s) => s.video?.views_count).map((saved: any) => (
                            <SavedItem key={saved.id} date={saved.created_at}><ProfileVideoCard
                              video={saved.video}
                              creator={saved.creator}
                              isSaved
                              savePending={videoBookmarks.pendingId !== null}
                              onSave={async () => { await videoBookmarks.toggle(saved.video.id); await fetchSavedProviders(user.id); }}
                              onShare={() => setShareSavedVideo(saved.video)}
                              onPlay={() => navigate(`/videos?v=${saved.video.id}${saved.video.user_id ? `&u=${saved.video.user_id}` : ""}`)}
                            /></SavedItem>
                          ))}
                        </div>
                      </section>
                    )}
                    {savedResources.length > 0 && (
                      <section>
                        <h3 className="mb-2 text-sm font-semibold text-muted-foreground">Resources ({savedResources.length})</h3>
                        <div className="card-grid-stable grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
                          {sortProfileContent(savedResources, savedSort, (s) => s.created_at, (s) => s.resource?.download_count).map((saved: any) => (
                            <SavedItem key={saved.id} date={saved.created_at}><ProfileResourceCard
                              resource={saved.resource}
                              currentUserId={user?.id}
                              onPreview={() => setPreviewResource(saved.resource)}
                              onDownload={() => handleDownloadResource(saved.resource)}
                            /></SavedItem>
                          ))}
                        </div>
                      </section>
                    )}
                    {savedSchools.length > 0 && (
                      <section>
                        <h3 className="mb-2 text-sm font-semibold text-muted-foreground">Schools ({savedSchools.length})</h3>
                        <div className="space-y-3">
                          {sortProfileContent(savedSchools, savedSort, (s) => s.created_at, (s) => s.school?.followers_count).map((saved: any) => (
                            <SavedItem key={saved.id} date={saved.created_at}><Link
                              to={`/schools/${saved.school?.slug}`}
                              className="flex items-center gap-3 p-3 rounded-lg border hover:bg-muted transition-colors"
                            >
                              <Avatar className="h-10 w-10 rounded-lg">
                                <AvatarImage src={saved.school?.logo_url} />
                                <AvatarFallback className="rounded-lg bg-primary/10 text-primary text-sm font-semibold">
                                  {saved.school?.name?.substring(0, 2).toUpperCase()}
                                </AvatarFallback>
                              </Avatar>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1">
                                  <p className="font-medium text-sm truncate">{saved.school?.name}</p>
                                  {saved.school?.is_verified && <VerifiedBadge isVerified />}
                                </div>
                                <p className="text-xs text-muted-foreground capitalize">
                                  {saved.school?.category} • {saved.school?.district}
                                </p>
                              </div>
                            </Link></SavedItem>
                          ))}
                        </div>
                      </section>
                    )}
                    {savedJobs.length > 0 && (
                      <section>
                        <h3 className="mb-2 text-sm font-semibold text-muted-foreground">Jobs ({savedJobs.length})</h3>
                        <div className="space-y-3">
                          {sortProfileContent(savedJobs, savedSort, (s) => s.created_at, () => 0).map((saved: any) => (
                            <SavedItem key={saved.id} date={saved.created_at}><Link
                              to="/jobs"
                              className="flex items-center gap-3 p-3 rounded-lg border hover:bg-muted transition-colors"
                            >
                              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 flex-shrink-0">
                                <Briefcase className="h-5 w-5 text-primary" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-sm truncate">{saved.job?.title}</p>
                                <p className="text-xs text-muted-foreground">
                                  {saved.job?.company_name} • {saved.job?.location}
                                </p>
                              </div>
                            </Link></SavedItem>
                          ))}
                        </div>
                      </section>
                    )}
                    {savedProviders.length > 0 && (
                      <section>
                        <h3 className="mb-2 text-sm font-semibold text-muted-foreground">Service Providers ({savedProviders.length})</h3>
                        <div className="space-y-3">
                          {sortedSavedProviders.map((saved) => (
                            <SavedItem key={saved.id} date={saved.created_at}><Link
                              to={`/services/${saved.provider?.slug}`}
                              className="flex items-center gap-3 p-3 rounded-lg border hover:bg-muted transition-colors"
                            >
                              <Avatar className="h-10 w-10 rounded-lg">
                                <AvatarImage src={saved.provider?.logo_url} />
                                <AvatarFallback className="rounded-lg bg-primary/10 text-primary text-sm font-semibold">
                                  {saved.provider?.business_name?.substring(0, 2).toUpperCase()}
                                </AvatarFallback>
                              </Avatar>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1">
                                  <p className="font-medium text-sm truncate">{saved.provider?.business_name}</p>
                                  {saved.provider?.is_verified && (
                                    <VerifiedBadge isVerified />
                                  )}
                                </div>
                                <p className="text-xs text-muted-foreground">
                                  {saved.provider?.category?.name} • {saved.provider?.district}
                                </p>
                              </div>
                            </Link></SavedItem>
                          ))}
                        </div>
                      </section>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      {/* Profile QR Code Dialog */}
      <VideoShareDialog isOpen={!!shareSavedVideo} onClose={() => setShareSavedVideo(null)} video={shareSavedVideo} />
      <Dialog open={qrOpen} onOpenChange={setQrOpen}>
        <DialogContent className="max-w-xs">
          <DialogHeader>
            <DialogTitle>Profile QR Code</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col items-center gap-4 py-2">
            {qrDataUrl && (
              <div className="relative">
                <img src={qrDataUrl} alt="Profile QR code" className="w-56 h-56 rounded-lg border" />
                <img
                  src={somaLogo}
                  alt="SOMA KONNECT"
                  className="absolute left-1/2 top-1/2 h-12 w-12 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-background shadow"
                />
              </div>
            )}
            <div className="flex items-center justify-center gap-2">
              <Button variant="outline" size="icon" className="h-9 w-9 rounded-full text-green-600 hover:bg-green-600 hover:text-white" aria-label="Share on WhatsApp" title="Share on WhatsApp" onClick={() => shareProfileTo("whatsapp")}>
                <MessageCircle className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="icon" className="h-9 w-9 rounded-full text-blue-600 hover:bg-blue-600 hover:text-white" aria-label="Share on Facebook" title="Share on Facebook" onClick={() => shareProfileTo("facebook")}>
                <Facebook className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="icon" className="h-9 w-9 rounded-full hover:bg-primary hover:text-primary-foreground" aria-label="Copy link for SOMA KONNECT" title="Copy link for SOMA KONNECT" onClick={() => shareProfileTo("soma")}>
                <img src={somaLogo} alt="" className="h-5 w-5 rounded-full" />
              </Button>
              <Button variant="outline" size="icon" className="h-9 w-9 rounded-full hover:bg-primary hover:text-primary-foreground" aria-label="Share" title="Share" onClick={() => shareProfileTo("general")}>
                <Share2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Video Dialog */}
      <EditVideoDialog
        videoId={editingVideoId}
        onClose={() => setEditingVideoId(null)}
        onSaved={() => { setEditingVideoId(null); if (user) fetchVideos(user.id); }}
      />

      {/* Edit Resource Dialog - full upload form pre-populated */}
      {editingResource && (
        <Dialog open={!!editingResource} onOpenChange={(open) => !open && setEditingResource(null)}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Resource</DialogTitle>
            </DialogHeader>
            <UploadForm
              editingResource={editingResource}
              onClose={() => setEditingResource(null)}
              onSaved={() => { setEditingResource(null); fetchUploads(user.id); }}
            />
          </DialogContent>
        </Dialog>
      )}

      {/* Delete confirmation */}
      <AlertDialog open={!!deletingResourceId} onOpenChange={(open) => !open && setDeletingResourceId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this resource?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. The resource file and database record will be permanently removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              onClick={() => deletingResourceId && handleDeleteResource(deletingResourceId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {previewResource && (
        <ResourcePreview
          resource={previewResource}
          onClose={() => setPreviewResource(null)}
          onDownload={() => handleDownloadResource(previewResource)}
        />
      )}

      <Navigation />
    </div>
  );
};

export default Profile;
