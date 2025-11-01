import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import { ArrowLeft, Play, Eye, Download, Search } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import somaLogo from "@/assets/soma-logo-new.png";
import { EDUCATION_LEVELS, CLASS_LEVELS_BY_EDUCATION, SUBJECTS_BY_CLASS, OTHER_VIDEO_CATEGORIES, type ClassLevel } from "@/lib/constants";
import Navigation from "@/components/Navigation";

const Videos = () => {
  const navigate = useNavigate();
  const [videos, setVideos] = useState<any[]>([]);
  const [filteredVideos, setFilteredVideos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [open, setOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedVideo, setSelectedVideo] = useState<any>(null);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [thumbnailPreview, setThumbnailPreview] = useState<string>("");
  const [selectedLevel, setSelectedLevel] = useState<string>("all");
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [uploadType, setUploadType] = useState<"educational" | "other">("educational");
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
    category: "",
    subcategory: "",
  });

  const getClassesForLevel = (levelId: string) => {
    if (levelId === 'early_years') return CLASS_LEVELS_BY_EDUCATION.early_years;
    if (levelId === 'primary') return CLASS_LEVELS_BY_EDUCATION.primary;
    if (levelId === 'secondary') return CLASS_LEVELS_BY_EDUCATION.secondary;
    if (levelId === 'vocational') return CLASS_LEVELS_BY_EDUCATION.vocational;
    if (levelId === 'university') return CLASS_LEVELS_BY_EDUCATION.university;
    return [];
  };

  const getSubjectsForClass = (classId: string) => {
    return SUBJECTS_BY_CLASS[classId as ClassLevel] || [];
  };

  useEffect(() => {
    checkUser();
    fetchVideos();
  }, []);

  useEffect(() => {
    filterAndSortVideos();
  }, [videos, selectedLevel, selectedCategory, searchQuery, sortBy]);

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

  const filterAndSortVideos = () => {
    let filtered = [...videos];

    // Filter by level or category
    if (selectedLevel !== "all") {
      filtered = filtered.filter(v => v.level === selectedLevel);
    }
    if (selectedCategory) {
      filtered = filtered.filter(v => v.category === selectedCategory || v.subcategory === selectedCategory);
    }

    // Filter by search query
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(v => 
        v.title?.toLowerCase().includes(query) ||
        v.description?.toLowerCase().includes(query) ||
        v.subject?.toLowerCase().includes(query) ||
        v.topic?.toLowerCase().includes(query)
      );
    }

    // Sort
    switch (sortBy) {
      case "newest":
        filtered.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        break;
      case "oldest":
        filtered.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
        break;
      case "most_viewed":
        filtered.sort((a, b) => (b.views_count || 0) - (a.views_count || 0));
        break;
      case "a-z":
        filtered.sort((a, b) => a.title.localeCompare(b.title));
        break;
      case "z-a":
        filtered.sort((a, b) => b.title.localeCompare(a.title));
        break;
    }

    setFilteredVideos(filtered);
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

    // Validate required fields based on upload type
    if (uploadType === "educational" && (!formData.level || !formData.class || !formData.subject)) {
      toast.error("Please fill in all required educational fields");
      return;
    }

    if (uploadType === "other" && !formData.category) {
      toast.error("Please select a category");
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
      const videoData = uploadType === "educational" 
        ? {
            user_id: user.id,
            title: formData.title,
            level: formData.level,
            class: formData.class,
            subject: formData.subject,
            description: formData.description,
            topic: formData.topic || null,
            subtopic: formData.subtopic || null,
            contact: formData.contact || null,
            video_url: formData.video_url,
            thumbnail_url: publicUrl,
            category: null,
            subcategory: null,
          }
        : {
            user_id: user.id,
            title: formData.title,
            description: formData.description,
            video_url: formData.video_url,
            thumbnail_url: publicUrl,
            category: formData.category,
            subcategory: formData.subcategory || null,
            level: null,
            class: null,
            subject: null,
            topic: null,
            subtopic: null,
            contact: formData.contact || null,
          };

      const { error } = await supabase.from("videos").insert(videoData);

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
        category: "",
        subcategory: "",
      });
      setThumbnailFile(null);
      setThumbnailPreview("");
      setUploadType("educational");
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

  const handleLevelSelect = (level: string) => {
    setSelectedLevel(level);
    setSelectedCategory("");
  };

  const handleCategorySelect = (category: string) => {
    setSelectedCategory(category);
    setSelectedLevel("all");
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
                  <Label>Upload Type *</Label>
                  <Tabs value={uploadType} onValueChange={(v: any) => setUploadType(v)}>
                    <TabsList className="grid w-full grid-cols-2">
                      <TabsTrigger value="educational">Educational Level</TabsTrigger>
                      <TabsTrigger value="other">Other Videos</TabsTrigger>
                    </TabsList>
                  </Tabs>
                </div>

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

                {uploadType === "educational" ? (
                  <>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="level">Level *</Label>
                        <Select 
                          value={formData.level} 
                          onValueChange={(value) => setFormData({ ...formData, level: value, class: "", subject: "" })}
                          required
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
                        <Label htmlFor="class">Class *</Label>
                        <Select 
                          value={formData.class} 
                          onValueChange={(value) => setFormData({ ...formData, class: value, subject: "" })}
                          disabled={!formData.level}
                          required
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
                      <Label htmlFor="subject">Subject *</Label>
                      <Select 
                        value={formData.subject} 
                        onValueChange={(value) => setFormData({ ...formData, subject: value })}
                        disabled={!formData.class}
                        required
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
                  </>
                ) : (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="category">Category *</Label>
                      <Select 
                        value={formData.category} 
                        onValueChange={(value) => setFormData({ ...formData, category: value, subcategory: "" })}
                        required
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select category" />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(OTHER_VIDEO_CATEGORIES).map(([key, cat]) => (
                            <SelectItem key={key} value={key}>
                              {cat.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    {formData.category && OTHER_VIDEO_CATEGORIES[formData.category as keyof typeof OTHER_VIDEO_CATEGORIES]?.subcategories.length > 0 && (
                      <div className="space-y-2">
                        <Label htmlFor="subcategory">Subcategory</Label>
                        <Select 
                          value={formData.subcategory} 
                          onValueChange={(value) => setFormData({ ...formData, subcategory: value })}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select subcategory (optional)" />
                          </SelectTrigger>
                          <SelectContent>
                            {OTHER_VIDEO_CATEGORIES[formData.category as keyof typeof OTHER_VIDEO_CATEGORIES].subcategories.map((subcat) => (
                              <SelectItem key={subcat} value={subcat}>
                                {subcat}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                  </>
                )}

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

      {/* Level Tabs */}
      <div className="bg-card border-b sticky top-0 z-10">
        <div className="container mx-auto">
          <Tabs value={selectedLevel} onValueChange={handleLevelSelect}>
            <TabsList className="w-full justify-start overflow-x-auto flex-nowrap rounded-none bg-transparent h-auto p-0">
              <TabsTrigger value="all" className="rounded-none data-[state=active]:border-b-2 data-[state=active]:border-primary">
                All Videos
              </TabsTrigger>
              {EDUCATION_LEVELS.map((level) => (
                <TabsTrigger 
                  key={level.id} 
                  value={level.id}
                  className="rounded-none data-[state=active]:border-b-2 data-[state=active]:border-primary whitespace-nowrap"
                >
                  {level.name}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>
      </div>

      <div className="container mx-auto p-6 pb-24 md:pb-6">
        <div className="flex gap-6">
          {/* Sidebar */}
          <aside className="w-64 hidden md:block">
            <Card className="sticky top-24">
              <CardHeader>
                <CardTitle className="text-base">Other Videos</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <ScrollArea className="h-[calc(100vh-16rem)]">
                  <div className="space-y-1 p-4">
                    {Object.entries(OTHER_VIDEO_CATEGORIES).map(([key, category]) => (
                      <div key={key}>
                        <Button
                          variant={selectedCategory === key ? "secondary" : "ghost"}
                          className="w-full justify-start text-sm font-normal"
                          onClick={() => handleCategorySelect(key)}
                        >
                          {category.name}
                        </Button>
                        {category.subcategories.length > 0 && (
                          <div className="ml-4 mt-1 space-y-1">
                            {category.subcategories.map((subcat) => (
                              <Button
                                key={subcat}
                                variant={selectedCategory === subcat ? "secondary" : "ghost"}
                                className="w-full justify-start text-xs font-normal"
                                onClick={() => handleCategorySelect(subcat)}
                              >
                                {subcat}
                              </Button>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </aside>

          {/* Main Content */}
          <main className="flex-1">
            {/* Search and Sort */}
            <div className="flex gap-4 mb-6">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search videos..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest">Newest First</SelectItem>
                  <SelectItem value="oldest">Oldest First</SelectItem>
                  <SelectItem value="most_viewed">Most Viewed</SelectItem>
                  <SelectItem value="a-z">A-Z</SelectItem>
                  <SelectItem value="z-a">Z-A</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {loading ? (
              <div className="text-center">Loading videos...</div>
            ) : filteredVideos.length === 0 ? (
              <Card>
                <CardContent className="p-12 text-center">
                  <Play className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-muted-foreground">
                    {searchQuery || selectedLevel !== "all" || selectedCategory
                      ? "No videos found matching your filters"
                      : "No videos uploaded yet. Be the first to upload!"}
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {filteredVideos.map((video) => (
                  <Card key={video.id} className="shadow-card hover:shadow-elegant transition-all cursor-pointer overflow-hidden" onClick={() => handleVideoClick(video)}>
                    {video.thumbnail_url && (
                      <div className="w-full h-48 overflow-hidden relative">
                        <img src={video.thumbnail_url} alt={video.title} className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-black/20 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
                          <Play className="h-12 w-12 text-white" />
                        </div>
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
                      {video.category && (
                        <CardDescription>
                          {OTHER_VIDEO_CATEGORIES[video.category as keyof typeof OTHER_VIDEO_CATEGORIES]?.name}
                          {video.subcategory && ` - ${video.subcategory}`}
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
        </div>
      </div>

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
              {selectedVideo.category && (
                <DialogDescription>
                  {OTHER_VIDEO_CATEGORIES[selectedVideo.category as keyof typeof OTHER_VIDEO_CATEGORIES]?.name}
                  {selectedVideo.subcategory && ` - ${selectedVideo.subcategory}`}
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