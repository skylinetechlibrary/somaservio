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
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { toast } from "sonner";
import { ArrowLeft, Play, Eye, Download, Search, Heart, Share2, Menu, ChevronDown, MessageCircle, Mail, Copy } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import somaLogo from "@/assets/soma-logo-new.png";
import { EDUCATION_LEVELS, CLASS_LEVELS_BY_EDUCATION, SUBJECTS_BY_CLASS, OTHER_VIDEO_CATEGORIES, WISDOM_VIDEO_CATEGORIES, type ClassLevel } from "@/lib/constants";
import Navigation from "@/components/Navigation";
import NotificationBell from "@/components/NotificationBell";
import { Video as VideoIcon } from "lucide-react";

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
  const [uploadType, setUploadType] = useState<"educational" | "other" | "wisdom">("educational");
  const [likedVideos, setLikedVideos] = useState<Set<string>>(new Set());
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [wisdomExpanded, setWisdomExpanded] = useState(true);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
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
    wisdomCategory: "",
    wisdomSubcategory: "",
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
    if (user) {
      fetchLikedVideos();
    }
  }, [user]);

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

  const fetchLikedVideos = async () => {
    if (!user) return;
    try {
      const { data, error } = await supabase
        .from("video_likes")
        .select("video_id")
        .eq("user_id", user.id);

      if (error) throw error;
      setLikedVideos(new Set(data.map((like) => like.video_id)));
    } catch (error) {
      console.error("Error fetching liked videos:", error);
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
      case "most_liked":
        filtered.sort((a, b) => (b.likes_count || 0) - (a.likes_count || 0));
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

  const getVideoCounts = (categoryKey: string, subcategory?: string) => {
    if (subcategory) {
      return videos.filter(v => v.subcategory === subcategory).length;
    }
    return videos.filter(v => v.category === categoryKey).length;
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

    if (uploadType === "wisdom" && (!formData.wisdomCategory || !formData.wisdomSubcategory)) {
      toast.error("Please select a wisdom category and subcategory");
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
      let videoData: any = {
        user_id: user.id,
        title: formData.title,
        description: formData.description,
        video_url: formData.video_url,
        thumbnail_url: publicUrl,
        contact: formData.contact || null,
      };

      if (uploadType === "educational") {
        videoData = {
          ...videoData,
          level: formData.level,
          class: formData.class,
          subject: formData.subject,
          topic: formData.topic || null,
          subtopic: formData.subtopic || null,
          category: null,
          subcategory: null,
        };
      } else if (uploadType === "other") {
        videoData = {
          ...videoData,
          category: formData.category,
          subcategory: formData.subcategory || null,
          level: null,
          class: null,
          subject: null,
          topic: null,
          subtopic: null,
        };
      } else if (uploadType === "wisdom") {
        videoData = {
          ...videoData,
          category: formData.wisdomCategory,
          subcategory: formData.wisdomSubcategory,
          level: null,
          class: null,
          subject: null,
          topic: null,
          subtopic: null,
        };
      }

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
        wisdomCategory: "",
        wisdomSubcategory: "",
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

  const handleLikeToggle = async (e: React.MouseEvent, videoId: string) => {
    e.stopPropagation();
    if (!user) {
      toast.error("Please login to like videos");
      navigate("/auth");
      return;
    }

    try {
      const isLiked = likedVideos.has(videoId);
      
      if (isLiked) {
        // Unlike
        await supabase
          .from("video_likes")
          .delete()
          .eq("video_id", videoId)
          .eq("user_id", user.id);
        
        const newLiked = new Set(likedVideos);
        newLiked.delete(videoId);
        setLikedVideos(newLiked);
      } else {
        // Like
        await supabase
          .from("video_likes")
          .insert({ video_id: videoId, user_id: user.id });
        
        const newLiked = new Set(likedVideos);
        newLiked.add(videoId);
        setLikedVideos(newLiked);
      }

      // Update likes count
      const video = videos.find(v => v.id === videoId);
      const newCount = isLiked 
        ? Math.max(0, (video.likes_count || 0) - 1)
        : (video.likes_count || 0) + 1;
      
      await supabase
        .from("videos")
        .update({ likes_count: newCount })
        .eq("id", videoId);
      
      fetchVideos();
    } catch (error) {
      console.error("Error toggling like:", error);
      toast.error("Failed to update like");
    }
  };

  const handleShare = (e: React.MouseEvent, video: any) => {
    e.stopPropagation();
    setSelectedVideo(video);
    setShareDialogOpen(true);
  };

  const shareToSocial = (platform: string) => {
    const url = encodeURIComponent(window.location.href);
    const text = encodeURIComponent(selectedVideo?.title || "Check out this video!");
    
    const urls: Record<string, string> = {
      whatsapp: `https://wa.me/?text=${text}%20${url}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${url}`,
      twitter: `https://twitter.com/intent/tweet?text=${text}&url=${url}`,
      telegram: `https://t.me/share/url?url=${url}&text=${text}`,
      email: `mailto:?subject=${text}&body=${url}`,
    };

    if (platform === "copy") {
      navigator.clipboard.writeText(window.location.href);
      toast.success("Link copied to clipboard!");
      setShareDialogOpen(false);
    } else if (urls[platform]) {
      window.open(urls[platform], "_blank");
      setShareDialogOpen(false);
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
    setSidebarOpen(false);
  };

  const SidebarContent = () => (
    <div className="space-y-2">
      {/* Wisdom Videos Collapsible Section */}
      <Collapsible open={wisdomExpanded} onOpenChange={setWisdomExpanded}>
        <CollapsibleTrigger asChild>
          <Button variant="ghost" className="w-full justify-between">
            <span className="font-semibold">Wisdom Videos</span>
            <ChevronDown className={`h-4 w-4 transition-transform ${wisdomExpanded ? "rotate-180" : ""}`} />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="ml-2 space-y-1">
          {Object.entries(WISDOM_VIDEO_CATEGORIES).map(([key, category]) => (
            <div key={key} className="space-y-1">
              <Button
                variant="ghost"
                className="w-full justify-start text-sm font-medium pl-4"
                onClick={() => handleCategorySelect(key)}
              >
                {category.name}
              </Button>
              <div className="ml-4 space-y-1">
                {category.subcategories.map((subcat) => {
                  const count = getVideoCounts(key, subcat);
                  return (
                    <Button
                      key={subcat}
                      variant={selectedCategory === subcat ? "secondary" : "ghost"}
                      className="w-full justify-start text-xs pl-6"
                      onClick={() => handleCategorySelect(subcat)}
                    >
                      {subcat} ({count})
                    </Button>
                  );
                })}
              </div>
            </div>
          ))}
        </CollapsibleContent>
      </Collapsible>

      {/* Other Video Categories */}
      {Object.entries(OTHER_VIDEO_CATEGORIES).map(([key, category]) => {
        const count = getVideoCounts(key);
        return (
          <Button
            key={key}
            variant={selectedCategory === key ? "secondary" : "ghost"}
            className="w-full justify-between text-sm"
            onClick={() => handleCategorySelect(key)}
          >
            <span>{category.name}</span>
            <span className="text-xs text-muted-foreground">({count})</span>
          </Button>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      
      {/* Live Classes Section */}
      <div className="container mx-auto px-4 py-6 border-b">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl font-bold">Live Classes</h2>
            <p className="text-sm text-muted-foreground">Join teachers who are live now</p>
          </div>
          <Button
            onClick={() => navigate("/live-now")}
            variant="secondary"
            className="gap-2"
          >
            <VideoIcon className="h-4 w-4" />
            View All Live
          </Button>
        </div>
      </div>

      <header className="bg-gradient-to-r from-primary via-secondary to-accent text-white p-3 shadow-lg">
        <div className="container mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Link to="/">
              <Button variant="ghost" size="sm" className="text-white hover:bg-white/10 h-8 px-2">
                <ArrowLeft className="h-4 w-4 mr-1" />
                <span className="hidden sm:inline">Home</span>
              </Button>
            </Link>
            <img src={somaLogo} alt="SOMA" className="h-6 w-6 sm:h-8 sm:w-8 bg-white rounded-full border border-muted shadow-sm flex-shrink-0" />
            <h1 className="font-bold text-white drop-shadow-sm text-sm sm:text-xl truncate">Video Lessons</h1>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <NotificationBell />
            <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button variant="secondary" size="sm" className="h-8 px-2 sm:px-4 text-xs sm:text-sm flex-shrink-0">
                <span className="hidden sm:inline">Upload Video</span>
                <span className="sm:hidden">Upload</span>
              </Button>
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
                    <TabsList className="grid w-full grid-cols-3">
                      <TabsTrigger value="educational">Educational</TabsTrigger>
                      <TabsTrigger value="wisdom">Wisdom</TabsTrigger>
                      <TabsTrigger value="other">Other</TabsTrigger>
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
                ) : uploadType === "wisdom" ? (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="wisdomCategory">Category *</Label>
                      <Select 
                        value={formData.wisdomCategory} 
                        onValueChange={(value) => setFormData({ ...formData, wisdomCategory: value, wisdomSubcategory: "" })}
                        required
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select category" />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(WISDOM_VIDEO_CATEGORIES).map(([key, cat]) => (
                            <SelectItem key={key} value={key}>
                              {cat.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    {formData.wisdomCategory && (
                      <div className="space-y-2">
                        <Label htmlFor="wisdomSubcategory">Subcategory *</Label>
                        <Select 
                          value={formData.wisdomSubcategory} 
                          onValueChange={(value) => setFormData({ ...formData, wisdomSubcategory: value })}
                          required
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select subcategory" />
                          </SelectTrigger>
                          <SelectContent>
                            {WISDOM_VIDEO_CATEGORIES[formData.wisdomCategory as keyof typeof WISDOM_VIDEO_CATEGORIES]?.subcategories.map((subcat) => (
                              <SelectItem key={subcat} value={subcat}>
                                {subcat}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="space-y-2">
                    <Label htmlFor="category">Category *</Label>
                    <Select 
                      value={formData.category} 
                      onValueChange={(value) => setFormData({ ...formData, category: value })}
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
        </div>
      </header>

      {/* Level Tabs */}
      <div className="bg-card border-b sticky top-0 z-10">
        <div className="container mx-auto">
          <Tabs value={selectedLevel} onValueChange={handleLevelSelect}>
            <TabsList className="w-full justify-start overflow-x-auto flex-nowrap rounded-none bg-transparent h-auto p-0">
              <TabsTrigger value="all" className="rounded-none data-[state=active]:border-b-2 data-[state=active]:border-primary text-xs sm:text-sm px-2 sm:px-4">
                All
              </TabsTrigger>
              {EDUCATION_LEVELS.map((level) => (
                <TabsTrigger 
                  key={level.id} 
                  value={level.id}
                  className="rounded-none data-[state=active]:border-b-2 data-[state=active]:border-primary whitespace-nowrap text-xs sm:text-sm px-2 sm:px-4"
                >
                  {level.name}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>
      </div>

      <div className="container mx-auto p-4 sm:p-6 pb-24 md:pb-6">
        <div className="flex gap-6">
          {/* Desktop Sidebar */}
          <aside className="w-64 hidden lg:block">
            <Card className="sticky top-24">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Other Videos</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <ScrollArea className="h-[calc(100vh-16rem)] px-4 pb-4">
                  <SidebarContent />
                </ScrollArea>
              </CardContent>
            </Card>
          </aside>

          {/* Mobile Sidebar Sheet */}
          <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
            <SheetTrigger asChild>
              <Button 
                variant="outline" 
                size="sm" 
                className="fixed left-4 bottom-20 z-20 lg:hidden shadow-lg"
              >
                <Menu className="h-4 w-4 mr-2" />
                Categories
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72">
              <SheetHeader>
                <SheetTitle>Video Categories</SheetTitle>
              </SheetHeader>
              <ScrollArea className="h-[calc(100vh-8rem)] mt-4">
                <SidebarContent />
              </ScrollArea>
            </SheetContent>
          </Sheet>

          {/* Main Content */}
          <main className="flex-1">
            {/* Search and Sort */}
            <div className="flex gap-2 sm:gap-4 mb-6">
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
                <SelectTrigger className="w-[140px] sm:w-[180px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest">Newest First</SelectItem>
                  <SelectItem value="oldest">Oldest First</SelectItem>
                  <SelectItem value="most_viewed">Most Viewed</SelectItem>
                  <SelectItem value="most_liked">Most Liked</SelectItem>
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
              <div className="grid gap-4 sm:gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3">
                {filteredVideos.map((video) => (
                  <Card key={video.id} className="shadow-card hover:shadow-elegant transition-all overflow-hidden group">
                    <div className="cursor-pointer" onClick={() => handleVideoClick(video)}>
                      {video.thumbnail_url && (
                        <div className="w-full h-40 sm:h-48 overflow-hidden relative">
                          <img src={video.thumbnail_url} alt={video.title} className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-black/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                            <Play className="h-12 w-12 text-white" />
                          </div>
                        </div>
                      )}
                      <CardHeader className="pb-2">
                        <CardTitle className="text-base sm:text-lg line-clamp-2">
                          {video.title}
                        </CardTitle>
                        {(video.level || video.class || video.subject) && (
                          <CardDescription className="text-xs">
                            {[video.level, video.class, video.subject].filter(Boolean).join(" • ")}
                          </CardDescription>
                        )}
                        {video.category && (
                          <CardDescription className="text-xs">
                            {WISDOM_VIDEO_CATEGORIES[video.category as keyof typeof WISDOM_VIDEO_CATEGORIES]?.name || 
                             OTHER_VIDEO_CATEGORIES[video.category as keyof typeof OTHER_VIDEO_CATEGORIES]?.name}
                            {video.subcategory && ` - ${video.subcategory}`}
                          </CardDescription>
                        )}
                      </CardHeader>
                    </div>
                    <CardContent className="space-y-2 pt-0">
                      <p className="text-xs sm:text-sm line-clamp-2">{video.description}</p>
                      <div className="flex items-center justify-between pt-2 border-t">
                        <div className="flex items-center gap-3 text-xs sm:text-sm text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Eye className="h-3 w-3 sm:h-4 sm:w-4" />
                            {video.views_count || 0}
                          </span>
                          <button
                            onClick={(e) => handleLikeToggle(e, video.id)}
                            className="flex items-center gap-1 hover:text-red-500 transition-colors"
                          >
                            <Heart 
                              className={`h-3 w-3 sm:h-4 sm:w-4 ${likedVideos.has(video.id) ? "fill-red-500 text-red-500" : ""}`}
                            />
                            {video.likes_count || 0}
                          </button>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => handleShare(e, video)}
                          className="h-7 px-2"
                        >
                          <Share2 className="h-3 w-3 sm:h-4 sm:w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Video Player Dialog */}
      {selectedVideo && !shareDialogOpen && (
        <Dialog open={!!selectedVideo && !shareDialogOpen} onOpenChange={() => setSelectedVideo(null)}>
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
                  {WISDOM_VIDEO_CATEGORIES[selectedVideo.category as keyof typeof WISDOM_VIDEO_CATEGORIES]?.name ||
                   OTHER_VIDEO_CATEGORIES[selectedVideo.category as keyof typeof OTHER_VIDEO_CATEGORIES]?.name}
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
                <div className="flex items-center gap-6 pt-2 border-t">
                  <span className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Eye className="h-4 w-4" />
                    {selectedVideo.views_count || 0} views
                  </span>
                  <button
                    onClick={(e) => handleLikeToggle(e, selectedVideo.id)}
                    className="flex items-center gap-2 text-sm hover:text-red-500 transition-colors"
                  >
                    <Heart 
                      className={`h-4 w-4 ${likedVideos.has(selectedVideo.id) ? "fill-red-500 text-red-500" : ""}`}
                    />
                    {selectedVideo.likes_count || 0} likes
                  </button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(e) => handleShare(e, selectedVideo)}
                  >
                    <Share2 className="h-4 w-4 mr-2" />
                    Share
                  </Button>
                </div>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Share Dialog */}
      <Dialog open={shareDialogOpen} onOpenChange={setShareDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Share Video</DialogTitle>
            <DialogDescription>Share this video on social media</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4">
            <Button onClick={() => shareToSocial("whatsapp")} className="flex items-center gap-2">
              <MessageCircle className="h-4 w-4" />
              WhatsApp
            </Button>
            <Button onClick={() => shareToSocial("facebook")} className="flex items-center gap-2">
              <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
              </svg>
              Facebook
            </Button>
            <Button onClick={() => shareToSocial("twitter")} className="flex items-center gap-2">
              <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M23.953 4.57a10 10 0 01-2.825.775 4.958 4.958 0 002.163-2.723c-.951.555-2.005.959-3.127 1.184a4.92 4.92 0 00-8.384 4.482C7.69 8.095 4.067 6.13 1.64 3.162a4.822 4.822 0 00-.666 2.475c0 1.71.87 3.213 2.188 4.096a4.904 4.904 0 01-2.228-.616v.06a4.923 4.923 0 003.946 4.827 4.996 4.996 0 01-2.212.085 4.936 4.936 0 004.604 3.417 9.867 9.867 0 01-6.102 2.105c-.39 0-.779-.023-1.17-.067a13.995 13.995 0 007.557 2.209c9.053 0 13.998-7.496 13.998-13.985 0-.21 0-.42-.015-.63A9.935 9.935 0 0024 4.59z"/>
              </svg>
              Twitter
            </Button>
            <Button onClick={() => shareToSocial("telegram")} className="flex items-center gap-2">
              <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>
              </svg>
              Telegram
            </Button>
            <Button onClick={() => shareToSocial("email")} className="flex items-center gap-2">
              <Mail className="h-4 w-4" />
              Email
            </Button>
            <Button onClick={() => shareToSocial("copy")} variant="outline" className="col-span-2 flex items-center gap-2">
              <Copy className="h-4 w-4" />
              Copy Link
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      
      <Navigation />
    </div>
  );
};

export default Videos;
