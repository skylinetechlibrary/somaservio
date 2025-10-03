import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { ArrowLeft, Play, Eye, Download } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import somaLogo from "@/assets/soma-logo-new.png";
import { EDUCATION_LEVELS, CLASS_LEVELS_BY_EDUCATION, SUBJECTS_BY_CLASS, type ClassLevel } from "@/lib/constants";
import Navigation from "@/components/Navigation";

const Videos = () => {
  const navigate = useNavigate();
  const [videos, setVideos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [open, setOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedVideo, setSelectedVideo] = useState<any>(null);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [thumbnailPreview, setThumbnailPreview] = useState<string>("");
  const [formData, setFormData] = useState({
    title: "",
    level: "",
    class: "",
    subject: "",
    description: "",
    topic: "",
    subtopic: "",
    contact: "",
    video_url: "",
  });

  const getClassesForLevel = (levelId: string) => {
    if (levelId === 'early_years') return CLASS_LEVELS_BY_EDUCATION.early_years;
    if (levelId === 'primary') return CLASS_LEVELS_BY_EDUCATION.primary;
    if (levelId === 'secondary') return CLASS_LEVELS_BY_EDUCATION.secondary;
    return [];
  };

  const getSubjectsForClass = (classId: string) => {
    return SUBJECTS_BY_CLASS[classId as ClassLevel] || [];
  };

  useEffect(() => {
    checkUser();
    fetchVideos();
  }, []);

  const checkUser = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    setUser(session?.user || null);
  };

  const fetchVideos = async () => {
    try {
      const { data, error } = await supabase
        .from("videos")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setVideos(data || []);
    } catch (error) {
      console.error("Error fetching videos:", error);
      toast.error("Failed to load videos");
    } finally {
      setLoading(false);
    }
  };

  const handleThumbnailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setThumbnailFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setThumbnailPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleUploadVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast.error("Please login to upload a video");
      navigate("/auth");
      return;
    }

    if (!thumbnailFile) {
      toast.error("Please upload a thumbnail image");
      return;
    }

    setUploading(true);
    try {
      // Upload thumbnail first
      const fileExt = thumbnailFile.name.split('.').pop();
      const fileName = `${Math.random()}.${fileExt}`;
      const filePath = `${user.id}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('video-thumbnails')
        .upload(filePath, thumbnailFile);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('video-thumbnails')
        .getPublicUrl(filePath);

      // Insert video with thumbnail URL
      const { error } = await supabase.from("videos").insert({
        user_id: user.id,
        ...formData,
        thumbnail_url: publicUrl,
      });

      if (error) throw error;
      toast.success("Video uploaded successfully!");
      setOpen(false);
      setFormData({
        title: "",
        level: "",
        class: "",
        subject: "",
        description: "",
        topic: "",
        subtopic: "",
        contact: "",
        video_url: "",
      });
      setThumbnailFile(null);
      setThumbnailPreview("");
      fetchVideos();
    } catch (error: any) {
      toast.error(error.message || "Failed to upload video");
    } finally {
      setUploading(false);
    }
  };

  const handleVideoClick = async (video: any) => {
    setSelectedVideo(video);
    
    // Track view
    try {
      await supabase.from("video_views").insert({
        video_id: video.id,
        user_id: user?.id || null,
      });
      
      // Update views count
      await supabase
        .from("videos")
        .update({ views_count: (video.views_count || 0) + 1 })
        .eq("id", video.id);
      
      fetchVideos();
    } catch (error) {
      console.error("Error tracking view:", error);
    }
  };

  const getEmbedUrl = (url: string) => {
    if (url.includes("youtube.com") || url.includes("youtu.be")) {
      const videoId = url.includes("youtu.be")
        ? url.split("/").pop()
        : new URL(url).searchParams.get("v");
      return `https://www.youtube.com/embed/${videoId}`;
    }
    return url;
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-gradient-to-r from-primary via-secondary to-accent text-white p-4 shadow-lg">
        <div className="container mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/">
              <Button variant="ghost" size="sm" className="text-white hover:bg-white/10">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Home
              </Button>
            </Link>
            <img src={somaLogo} alt="SOMA" className="h-8 w-8 bg-white rounded-full border border-muted shadow-sm" />
            <h1 className="font-bold text-white drop-shadow-sm text-xl">Video Lessons</h1>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button variant="secondary">Upload Video</Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Upload Video Lesson</DialogTitle>
                <DialogDescription>Add a new video lesson to the library</DialogDescription>
              </DialogHeader>
              <form onSubmit={handleUploadVideo} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="thumbnail">Thumbnail/Photo *</Label>
                  <Input
                    id="thumbnail"
                    type="file"
                    accept="image/*"
                    onChange={handleThumbnailChange}
                    required
                  />
                  {thumbnailPreview && (
                    <div className="mt-2">
                      <img src={thumbnailPreview} alt="Thumbnail preview" className="w-full h-48 object-cover rounded-lg" />
                    </div>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="title">Video Title *</Label>
                  <Input
                    id="title"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="level">Level</Label>
                    <Select 
                      value={formData.level} 
                      onValueChange={(value) => setFormData({ ...formData, level: value, class: "", subject: "" })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select level" />
                      </SelectTrigger>
                      <SelectContent>
                        {EDUCATION_LEVELS.map((level) => (
                          <SelectItem key={level.id} value={level.id}>
                            {level.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="class">Class</Label>
                    <Select 
                      value={formData.class} 
                      onValueChange={(value) => setFormData({ ...formData, class: value, subject: "" })}
                      disabled={!formData.level}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select class" />
                      </SelectTrigger>
                      <SelectContent>
                        {getClassesForLevel(formData.level).map((classItem) => (
                          <SelectItem key={classItem.id} value={classItem.id}>
                            {classItem.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="subject">Subject</Label>
                  <Select 
                    value={formData.subject} 
                    onValueChange={(value) => setFormData({ ...formData, subject: value })}
                    disabled={!formData.class}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select subject" />
                    </SelectTrigger>
                    <SelectContent>
                      {getSubjectsForClass(formData.class).map((subject) => (
                        <SelectItem key={subject} value={subject}>
                          {subject}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">Description *</Label>
                  <Textarea
                    id="description"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    rows={3}
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="topic">Topic</Label>
                    <Input
                      id="topic"
                      value={formData.topic}
                      onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="subtopic">Subtopic</Label>
                    <Input
                      id="subtopic"
                      value={formData.subtopic}
                      onChange={(e) => setFormData({ ...formData, subtopic: e.target.value })}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="video_url">Video URL *</Label>
                  <Input
                    id="video_url"
                    value={formData.video_url}
                    onChange={(e) => setFormData({ ...formData, video_url: e.target.value })}
                    placeholder="YouTube or other video platform URL"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contact">Contact</Label>
                  <Input
                    id="contact"
                    value={formData.contact}
                    onChange={(e) => setFormData({ ...formData, contact: e.target.value })}
                  />
                </div>
                <Button type="submit" disabled={uploading} className="w-full">
                  {uploading ? "Uploading..." : "Upload Video"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </header>

      <main className="container mx-auto p-6 pb-24 md:pb-6">
        {loading ? (
          <div className="text-center">Loading videos...</div>
        ) : videos.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <Play className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground">No videos uploaded yet. Be the first to upload!</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {videos.map((video) => (
              <Card key={video.id} className="shadow-card hover:shadow-elegant transition-all cursor-pointer overflow-hidden" onClick={() => handleVideoClick(video)}>
                {video.thumbnail_url && (
                  <div className="w-full h-48 overflow-hidden">
                    <img src={video.thumbnail_url} alt={video.title} className="w-full h-full object-cover" />
                  </div>
                )}
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Play className="h-5 w-5" />
                    {video.title}
                  </CardTitle>
                  {(video.level || video.class || video.subject) && (
                    <CardDescription>
                      {[video.level, video.class, video.subject].filter(Boolean).join(" • ")}
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent className="space-y-2">
                  <p className="text-sm line-clamp-2">{video.description}</p>
                  {(video.topic || video.subtopic) && (
                    <p className="text-xs text-muted-foreground">
                      {[video.topic, video.subtopic].filter(Boolean).join(" - ")}
                    </p>
                  )}
                  <div className="flex items-center gap-4 text-sm text-muted-foreground pt-2">
                    <span className="flex items-center gap-1">
                      <Eye className="h-4 w-4" />
                      {video.views_count || 0}
                    </span>
                    <span className="flex items-center gap-1">
                      <Download className="h-4 w-4" />
                      {video.downloads_count || 0}
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>

      {selectedVideo && (
        <Dialog open={!!selectedVideo} onOpenChange={() => setSelectedVideo(null)}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{selectedVideo.title}</DialogTitle>
              {(selectedVideo.level || selectedVideo.class || selectedVideo.subject) && (
                <DialogDescription>
                  {[selectedVideo.level, selectedVideo.class, selectedVideo.subject].filter(Boolean).join(" • ")}
                </DialogDescription>
              )}
            </DialogHeader>
            <div className="space-y-4">
              <div className="aspect-video">
                <iframe
                  src={getEmbedUrl(selectedVideo.video_url)}
                  className="w-full h-full rounded-lg"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
              <div className="space-y-2">
                <p className="text-sm">{selectedVideo.description}</p>
                {(selectedVideo.topic || selectedVideo.subtopic) && (
                  <p className="text-sm text-muted-foreground">
                    <strong>Topic:</strong> {[selectedVideo.topic, selectedVideo.subtopic].filter(Boolean).join(" - ")}
                  </p>
                )}
                {selectedVideo.contact && (
                  <p className="text-sm">
                    <strong>Contact:</strong> {selectedVideo.contact}
                  </p>
                )}
                <div className="flex items-center gap-4 text-sm text-muted-foreground pt-2">
                  <span className="flex items-center gap-1">
                    <Eye className="h-4 w-4" />
                    {selectedVideo.views_count || 0} views
                  </span>
                  <span className="flex items-center gap-1">
                    <Download className="h-4 w-4" />
                    {selectedVideo.downloads_count || 0} downloads
                  </span>
                </div>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
      
      <Navigation />
    </div>
  );
};

export default Videos;
