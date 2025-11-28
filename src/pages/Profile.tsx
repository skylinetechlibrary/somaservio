import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { ArrowLeft, Edit, Trash2, Download, Upload as UploadIcon, Eye, Plus, Moon, Sun, Users } from "lucide-react";
import { Link } from "react-router-dom";
import somaLogo from "@/assets/soma-logo-new.png";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { useTheme } from "next-themes";
import Navigation from "@/components/Navigation";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import VerifiedBadge from "@/components/VerifiedBadge";
import { useColorTheme, ColorTheme, themes as colorThemes } from "@/hooks/useColorTheme";
import { Palette } from "lucide-react";

const Profile = () => {
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();
  const { colorTheme, saveTheme } = useColorTheme();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [downloads, setDownloads] = useState<any[]>([]);
  const [uploads, setUploads] = useState<any[]>([]);
  const [videos, setVideos] = useState<any[]>([]);
  const [viewingResource, setViewingResource] = useState<any>(null);
  const [editingResource, setEditingResource] = useState<any>(null);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  useEffect(() => {
    checkUser();
  }, []);

  useEffect(() => {
    if (user) {
      fetchFollowCounts(user.id);
    }
  }, [user]);

  const checkUser = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        navigate("/auth");
        return;
      }
      setUser(session.user);
      await fetchProfile(session.user.id);
      await fetchDownloads(session.user.id);
      await fetchUploads(session.user.id);
      await fetchVideos(session.user.id);
    } catch (error) {
      console.error("Error checking user:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchProfile = async (userId: string) => {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .single();

    if (error) {
      console.error("Error fetching profile:", error);
    } else {
      setProfile(data);
    }
  };

  const fetchFollowCounts = async (userId: string) => {
    const { count: followersCount } = await supabase
      .from("followers")
      .select("*", { count: "exact", head: true })
      .eq("following_id", userId);

    const { count: followingCount } = await supabase
      .from("followers")
      .select("*", { count: "exact", head: true })
      .eq("follower_id", userId);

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
    const { data, error } = await supabase
      .from("resources")
      .select("*")
      .eq("uploader_id", userId)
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
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching videos:", error);
    } else {
      setVideos(data || []);
    }
  };

  const validateUrl = (url: string) => {
    if (!url) return true; // Empty is valid
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    // Validate social media URLs
    const socialFields = ['youtube', 'tiktok', 'facebook', 'linkedin', 'instagram', 'twitter'];
    for (const field of socialFields) {
      if (profile[field] && !validateUrl(profile[field])) {
        toast.error(`Invalid ${field} URL`);
        setSaving(false);
        return;
      }
    }

    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          first_name: profile.first_name,
          last_name: profile.last_name,
          bio: profile.bio,
          school_or_workplace: profile.school_or_workplace,
          qualification: profile.qualification,
          teaching_experience: profile.teaching_experience,
          subject: profile.subject,
          title_at_workplace: profile.title_at_workplace,
          youtube: profile.youtube,
          tiktok: profile.tiktok,
          facebook: profile.facebook,
          linkedin: profile.linkedin,
          instagram: profile.instagram,
          twitter: profile.twitter,
          whatsapp: profile.whatsapp,
        })
        .eq("id", user.id);

      if (error) throw error;
      toast.success("Profile updated successfully!");
    } catch (error: any) {
      toast.error(error.message || "Failed to update profile");
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png'];
    if (!allowedTypes.includes(file.type)) {
      toast.error('Please upload a JPG, JPEG, or PNG image');
      return;
    }

    // Validate file size (2MB)
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Image size must be less than 2MB');
      return;
    }

    setUploadingAvatar(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}-${Date.now()}.${fileExt}`;
      const filePath = `${user.id}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, {
          upsert: true
        });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);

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

  const handleDeleteResource = async (resourceId: string) => {
    if (!confirm("Are you sure you want to delete this resource?")) return;

    try {
      const { error } = await supabase
        .from("resources")
        .delete()
        .eq("id", resourceId);

      if (error) throw error;
      toast.success("Resource deleted successfully!");
      fetchUploads(user.id);
    } catch (error: any) {
      toast.error(error.message || "Failed to delete resource");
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
      const { data, error } = await supabase.storage
        .from("library-resources")
        .createSignedUrl(uploads.find(u => u.id === resourceId)?.file_path, 3600);
      
      if (error) throw error;
      if (data?.signedUrl) {
        window.open(data.signedUrl, '_blank');
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to view resource");
    }
  };

  const handleEditResource = (resource: any) => {
    setEditingResource(resource);
  };

  const handleSaveResourceEdit = async () => {
    if (!editingResource) return;

    try {
      const { error } = await supabase
        .from("resources")
        .update({
          title: editingResource.title,
        })
        .eq("id", editingResource.id);

      if (error) throw error;
      toast.success("Resource updated successfully!");
      setEditingResource(null);
      fetchUploads(user.id);
    } catch (error: any) {
      toast.error(error.message || "Failed to update resource");
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/");
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-gradient-to-r from-primary via-secondary to-accent text-white p-2 md:p-4 shadow-lg">
        <div className="container mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 md:gap-3 min-w-0 flex-1">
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
        </div>
      </header>

      <main className="container mx-auto p-6">
        <Tabs defaultValue="info" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="info">Profile Info</TabsTrigger>
            <TabsTrigger value="downloads">Downloads</TabsTrigger>
            <TabsTrigger value="uploads">Uploads</TabsTrigger>
            <TabsTrigger value="videos">Videos</TabsTrigger>
          </TabsList>

          <TabsContent value="info">
            <Card>
              <CardHeader>
                <CardTitle>Personal Information</CardTitle>
                <CardDescription>Update your profile information</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="mb-6 flex flex-col items-center gap-4">
                  <div className="relative">
                    <Avatar className="h-32 w-32">
                      <AvatarImage src={profile?.avatar_url || ""} />
                      <AvatarFallback className="text-3xl">
                        {profile?.first_name?.[0]}
                        {profile?.last_name?.[0]}
                      </AvatarFallback>
                    </Avatar>
                    <VerifiedBadge isVerified={profile?.is_verified} className="absolute bottom-0 right-0" />
                  </div>
                  <div className="text-center">
                    <Label htmlFor="avatar-upload" className="cursor-pointer">
                      <Button type="button" variant="outline" size="sm" disabled={uploadingAvatar} asChild>
                        <span>
                          {uploadingAvatar ? "Uploading..." : "Change Avatar"}
                        </span>
                      </Button>
                    </Label>
                    <Input
                      id="avatar-upload"
                      type="file"
                      accept="image/jpeg,image/jpg,image/png"
                      className="hidden"
                      onChange={handleAvatarUpload}
                    />
                    <p className="text-xs text-muted-foreground mt-2">
                      JPG, JPEG, or PNG. Max 2MB.
                    </p>
                  </div>
                  <div className="flex gap-6">
                    <div className="text-center">
                      <p className="font-bold text-xl">{uploads.length}</p>
                      <p className="text-sm text-muted-foreground">Resources</p>
                    </div>
                    <div className="text-center">
                      <p className="font-bold text-xl">{followersCount}</p>
                      <p className="text-sm text-muted-foreground">Followers</p>
                    </div>
                    <div className="text-center">
                      <p className="font-bold text-xl">{followingCount}</p>
                      <p className="text-sm text-muted-foreground">Following</p>
                    </div>
                  </div>
                </div>

                <div className="mb-6 p-4 border rounded-lg bg-card">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      {theme === "dark" ? (
                        <Moon className="h-5 w-5 text-foreground" />
                      ) : (
                        <Sun className="h-5 w-5 text-foreground" />
                      )}
                      <div>
                        <Label htmlFor="theme-toggle" className="font-medium">
                          Dark Mode
                        </Label>
                        <p className="text-sm text-muted-foreground">
                          Toggle between light and dark theme
                        </p>
                      </div>
                    </div>
                    <Switch
                      id="theme-toggle"
                      checked={theme === "dark"}
                      onCheckedChange={(checked) => setTheme(checked ? "dark" : "light")}
                    />
                  </div>
                </div>

                <div className="mb-6 p-4 border rounded-lg bg-card">
                  <div className="flex items-center gap-3 mb-4">
                    <Palette className="h-5 w-5 text-foreground" />
                    <div>
                      <Label className="font-medium">Color Theme</Label>
                      <p className="text-sm text-muted-foreground">
                        Choose your preferred color scheme
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {Object.entries(colorThemes).map(([key, themeData]) => (
                      <button
                        key={key}
                        onClick={async () => {
                          try {
                            await saveTheme(key as ColorTheme);
                            toast.success(`${themeData.name} theme applied!`);
                          } catch (error) {
                            toast.error("Failed to save theme");
                          }
                        }}
                        className={`p-3 rounded-lg border-2 transition-all hover:scale-105 ${
                          colorTheme === key
                            ? "border-primary shadow-md"
                            : "border-border hover:border-muted-foreground"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className="flex gap-1">
                            <div
                              className="w-6 h-6 rounded-full border"
                              style={{ backgroundColor: themeData.preview.primary }}
                            />
                            <div
                              className="w-6 h-6 rounded-full border"
                              style={{ backgroundColor: themeData.preview.secondary }}
                            />
                            <div
                              className="w-6 h-6 rounded-full border"
                              style={{ backgroundColor: themeData.preview.background }}
                            />
                          </div>
                          <div className="flex-1 text-left">
                            <p className="font-medium text-sm">{themeData.name}</p>
                            {colorTheme === key && (
                              <p className="text-xs text-primary">Active</p>
                            )}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="bio">Bio</Label>
                    <Textarea
                      id="bio"
                      value={profile?.bio || ""}
                      onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                      placeholder="Tell us about yourself..."
                      rows={3}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="first-name">First Name *</Label>
                      <Input
                        id="first-name"
                        value={profile?.first_name || ""}
                        onChange={(e) => setProfile({ ...profile, first_name: e.target.value })}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="last-name">Last Name *</Label>
                      <Input
                        id="last-name"
                        value={profile?.last_name || ""}
                        onChange={(e) => setProfile({ ...profile, last_name: e.target.value })}
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="school">School/Place of Work</Label>
                    <Input
                      id="school"
                      value={profile?.school_or_workplace || ""}
                      onChange={(e) => setProfile({ ...profile, school_or_workplace: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="qualification">Qualification</Label>
                    <Input
                      id="qualification"
                      value={profile?.qualification || ""}
                      onChange={(e) => setProfile({ ...profile, qualification: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="experience">Teaching Experience</Label>
                    <Input
                      id="experience"
                      value={profile?.teaching_experience || ""}
                      onChange={(e) => setProfile({ ...profile, teaching_experience: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="subject">Subject</Label>
                    <Input
                      id="subject"
                      value={profile?.subject || ""}
                      onChange={(e) => setProfile({ ...profile, subject: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="title">Title at Place of Work</Label>
                    <Input
                      id="title"
                      value={profile?.title_at_workplace || ""}
                      onChange={(e) => setProfile({ ...profile, title_at_workplace: e.target.value })}
                    />
                  </div>

                  <div className="border-t pt-4 mt-6">
                    <h3 className="text-lg font-semibold mb-4">Social Links</h3>
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="youtube">YouTube URL</Label>
                        <Input
                          id="youtube"
                          type="url"
                          value={profile?.youtube || ""}
                          onChange={(e) => setProfile({ ...profile, youtube: e.target.value })}
                          placeholder="https://youtube.com/@yourhandle"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="tiktok">TikTok URL</Label>
                        <Input
                          id="tiktok"
                          type="url"
                          value={profile?.tiktok || ""}
                          onChange={(e) => setProfile({ ...profile, tiktok: e.target.value })}
                          placeholder="https://tiktok.com/@yourhandle"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="facebook">Facebook URL</Label>
                        <Input
                          id="facebook"
                          type="url"
                          value={profile?.facebook || ""}
                          onChange={(e) => setProfile({ ...profile, facebook: e.target.value })}
                          placeholder="https://facebook.com/yourprofile"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="linkedin">LinkedIn URL</Label>
                        <Input
                          id="linkedin"
                          type="url"
                          value={profile?.linkedin || ""}
                          onChange={(e) => setProfile({ ...profile, linkedin: e.target.value })}
                          placeholder="https://linkedin.com/in/yourprofile"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="instagram">Instagram URL</Label>
                        <Input
                          id="instagram"
                          type="url"
                          value={profile?.instagram || ""}
                          onChange={(e) => setProfile({ ...profile, instagram: e.target.value })}
                          placeholder="https://instagram.com/yourhandle"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="twitter">Twitter/X URL</Label>
                        <Input
                          id="twitter"
                          type="url"
                          value={profile?.twitter || ""}
                          onChange={(e) => setProfile({ ...profile, twitter: e.target.value })}
                          placeholder="https://twitter.com/yourhandle"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="whatsapp">WhatsApp Number/Link</Label>
                        <Input
                          id="whatsapp"
                          value={profile?.whatsapp || ""}
                          onChange={(e) => setProfile({ ...profile, whatsapp: e.target.value })}
                          placeholder="https://wa.me/1234567890 or +1234567890"
                        />
                      </div>
                    </div>
                  </div>

                  <Button type="submit" disabled={saving}>
                    {saving ? "Saving..." : "Save Changes"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="downloads">
            <Card>
              <CardHeader>
                <CardTitle>Your Downloads</CardTitle>
                <CardDescription>Resources you have downloaded</CardDescription>
              </CardHeader>
              <CardContent>
                {downloads.length === 0 ? (
                  <p className="text-muted-foreground">No downloads yet</p>
                ) : (
                  <div className="space-y-2">
                    {downloads.map((download) => (
                      <div key={download.id} className="flex items-center justify-between p-3 border rounded-lg">
                        <div>
                          <p className="font-medium">{download.resources?.title}</p>
                          <p className="text-sm text-muted-foreground">
                            Downloaded: {new Date(download.downloaded_at).toLocaleDateString()}
                          </p>
                        </div>
                        <Download className="h-4 w-4 text-muted-foreground" />
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="uploads">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Your Uploads</CardTitle>
                  <CardDescription>Resources you have uploaded</CardDescription>
                </div>
                <Link to="/library">
                  <Button size="sm">
                    <Plus className="h-4 w-4 mr-2" />
                    Upload Resource
                  </Button>
                </Link>
              </CardHeader>
              <CardContent>
                {uploads.length === 0 ? (
                  <p className="text-muted-foreground">No uploads yet</p>
                ) : (
                  <div className="space-y-2">
                    {uploads.map((upload) => (
                      <div key={upload.id} className="flex items-center justify-between p-3 border rounded-lg">
                        <div className="flex-1">
                          <p className="font-medium">{upload.title}</p>
                          <p className="text-sm text-muted-foreground">
                            Uploaded: {new Date(upload.created_at).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Button variant="ghost" size="icon" onClick={() => handleViewResource(upload.id)} title="View">
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleEditResource(upload)} title="Edit">
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDeleteResource(upload.id)} title="Delete">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="videos">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Your Videos</CardTitle>
                  <CardDescription>Video lessons you have uploaded</CardDescription>
                </div>
                <Link to="/videos">
                  <Button size="sm">
                    <Plus className="h-4 w-4 mr-2" />
                    Upload Video
                  </Button>
                </Link>
              </CardHeader>
              <CardContent>
                {videos.length === 0 ? (
                  <p className="text-muted-foreground">No videos yet</p>
                ) : (
                  <div className="space-y-2">
                    {videos.map((video) => (
                      <div key={video.id} className="flex items-center justify-between p-3 border rounded-lg">
                        <div className="flex-1">
                          <p className="font-medium">{video.title}</p>
                          <p className="text-sm text-muted-foreground">
                            Views: {video.views_count} | Downloads: {video.downloads_count}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Button variant="ghost" size="icon" onClick={() => window.open(video.video_url, '_blank')} title="View">
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDeleteVideo(video.id)} title="Delete">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      {/* Edit Resource Dialog */}
      {editingResource && (
        <Dialog open={!!editingResource} onOpenChange={() => setEditingResource(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Resource</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="edit-title">Title</Label>
                <Input
                  id="edit-title"
                  value={editingResource.title}
                  onChange={(e) => setEditingResource({ ...editingResource, title: e.target.value })}
                />
              </div>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setEditingResource(null)}>Cancel</Button>
                <Button onClick={handleSaveResourceEdit}>Save Changes</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      <Navigation />
    </div>
  );
};

export default Profile;
