import { useNavigationState } from '@/hooks/useNavigationState';
import { useState, useEffect, useMemo } from "react";
import { Search, Heart, Eye, Bookmark, Forward as Share2, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { CLASS_LEVELS_BY_EDUCATION, SUBJECTS_BY_CLASS, TERMS } from "@/lib/constants";
import type { ClassLevel, EducationLevel } from "@/lib/constants";
import VerifiedBadge from "@/components/VerifiedBadge";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useSyllabusTopics, useSyllabusSubjects } from "@/hooks/useSyllabus";

interface EducVideo {
  id: string;
  title: string;
  description: string | null;
  video_url: string;
  thumbnail_url: string | null;
  user_id: string | null;
  views_count: number;
  likes_count: number;
  comments_count: number;
  bookmarks_count?: number;
  shares_count?: number;
  level: string | null;
  class: string | null;
  subject: string | null;
  topic: string | null;
  subtopic?: string | null;
  category: string | null;
  subcategory: string | null;
  created_at: string;
  uploader?: {
    id: string;
    first_name: string;
    last_name: string;
    avatar_url: string | null;
    is_verified: boolean;
  };
}

interface EducVideoFeedProps {
  videos: EducVideo[];
  loading: boolean;
  likedVideos: Set<string>;
  savedVideos: Set<string>;
  onLike: (videoId: string) => Promise<void>;
  onSave: (videoId: string) => Promise<void>;
  onShare: (video: EducVideo) => void;
  onUpload: () => void;
  onVideoClick: (video: EducVideo) => void;
}

function formatCount(count: number) {
  if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M`;
  if (count >= 1000) return `${(count / 1000).toFixed(1)}K`;
  return count.toString();
}

function getYouTubeThumbnail(url: string): string | null {
  try {
    if (url.includes("youtu.be/")) return `https://img.youtube.com/vi/${url.split("youtu.be/")[1]?.split("?")[0]}/mqdefault.jpg`;
    if (url.includes("youtube.com")) {
      const id = new URL(url).searchParams.get("v") || url.match(/\/(?:shorts|embed|live)\/([a-zA-Z0-9_-]+)/)?.[1];
      if (id) return `https://img.youtube.com/vi/${id}/mqdefault.jpg`;
    }
  } catch {}
  return null;
}

const EducVideoFeed = ({
  videos,
  loading,
  likedVideos,
  savedVideos,
  onLike,
  onSave,
  onShare,
  onUpload,
  onVideoClick,
}: EducVideoFeedProps) => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useNavigationState("components/videos/EducVideoFeed.tsx.searchQuery", "");
  const [userEducationLevel, setUserEducationLevel] = useState<EducationLevel | null>(null);
  const [selectedClass, setSelectedClass] = useNavigationState("components/videos/EducVideoFeed.tsx.selectedClass", "all");
  const [selectedSubject, setSelectedSubject] = useNavigationState("components/videos/EducVideoFeed.tsx.selectedSubject", "all");
  const [selectedTerm, setSelectedTerm] = useNavigationState("components/videos/EducVideoFeed.tsx.selectedTerm", "all");
  const [selectedTopic, setSelectedTopic] = useNavigationState("components/videos/EducVideoFeed.tsx.selectedTopic", "all");

  // Load user's education level
  useEffect(() => {
    const loadLevel = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("education_level")
            .eq("id", session.user.id)
            .single();
          if (profile?.education_level) {
            setUserEducationLevel(profile.education_level as EducationLevel);
            return;
          }
        }
      } catch (e) {
        console.error("Error loading education level:", e);
      }
      setUserEducationLevel("primary" as EducationLevel);
    };
    loadLevel();
  }, []);

  // Class options based on user's education level
  const classOptions = useMemo(() => {
    if (!userEducationLevel) return [];
    return CLASS_LEVELS_BY_EDUCATION[userEducationLevel] || [];
  }, [userEducationLevel]);

  const subjectOptions = useMemo(() => {
    if (selectedClass === "all") return [];
    return SUBJECTS_BY_CLASS[selectedClass as ClassLevel] || [];
  }, [selectedClass]);

  // Find syllabus subject ID for topic lookup
  const { subjects: syllabusSubjects } = useSyllabusSubjects(selectedClass !== "all" ? selectedClass : undefined);
  const matchedSubjectId = useMemo(() => {
    if (selectedSubject === "all") return undefined;
    const found = syllabusSubjects.find(s => s.name === selectedSubject);
    return found?.id;
  }, [selectedSubject, syllabusSubjects]);

  // Fetch topics from syllabus
  const { topics: syllabusTopics } = useSyllabusTopics(
    matchedSubjectId,
    selectedTerm !== "all" ? selectedTerm : undefined,
    undefined
  );

  const handleClassChange = (val: string) => {
    setSelectedClass(val);
    setSelectedSubject("all");
    setSelectedTerm("all");
    setSelectedTopic("all");
  };

  const handleSubjectChange = (val: string) => {
    setSelectedSubject(val);
    setSelectedTerm("all");
    setSelectedTopic("all");
  };

  const handleTermChange = (val: string) => {
    setSelectedTerm(val);
    setSelectedTopic("all");
  };

  // Filter educational videos
  const educVideos = useMemo(() => {
    let filtered = videos.filter((v) => v.level && v.subject);

    // Auto-filter by user's education level
    if (userEducationLevel) {
      filtered = filtered.filter((v) => v.level === userEducationLevel);
    }
    if (selectedClass !== "all") {
      filtered = filtered.filter((v) => v.class === selectedClass);
    }
    if (selectedSubject !== "all") {
      filtered = filtered.filter((v) => v.subject === selectedSubject);
    }
    if (selectedTerm !== "all") {
      filtered = filtered.filter((v) => v.topic === selectedTerm);
    }
    if (selectedTopic !== "all") {
      filtered = filtered.filter((v) => v.subtopic === selectedTopic);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (v) =>
          v.title?.toLowerCase().includes(q) ||
          v.description?.toLowerCase().includes(q) ||
          v.subject?.toLowerCase().includes(q) ||
          v.topic?.toLowerCase().includes(q) ||
          v.subtopic?.toLowerCase().includes(q) ||
          v.class?.replace("_", " ").toLowerCase().includes(q) ||
          `${v.uploader?.first_name} ${v.uploader?.last_name}`.toLowerCase().includes(q)
      );
    }

    return filtered;
  }, [videos, userEducationLevel, selectedClass, selectedSubject, selectedTerm, selectedTopic, searchQuery]);

  const hasActiveFilters = selectedClass !== "all" || selectedSubject !== "all" || selectedTerm !== "all" || selectedTopic !== "all" || searchQuery.trim();

  const clearFilters = () => {
    setSelectedClass("all");
    setSelectedSubject("all");
    setSelectedTerm("all");
    setSelectedTopic("all");
    setSearchQuery("");
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-background min-h-0">
      {/* Search & Filters */}
      <div className="px-3 pt-3 pb-2 space-y-2 border-b bg-background sticky top-0 z-10">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search lessons, topics, teachers..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-9 text-sm"
          />
        </div>

        {/* Filter row - no level filter */}
        <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
          <Select value={selectedClass} onValueChange={handleClassChange}>
            <SelectTrigger className="h-8 text-xs min-w-[85px] w-auto flex-shrink-0">
              <SelectValue placeholder="Class" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Classes</SelectItem>
              {classOptions.map((cls) => (
                <SelectItem key={cls.id} value={cls.id}>{cls.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={selectedSubject} onValueChange={handleSubjectChange} disabled={selectedClass === "all"}>
            <SelectTrigger className="h-8 text-xs min-w-[85px] w-auto flex-shrink-0">
              <SelectValue placeholder="Subject" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Subjects</SelectItem>
              {subjectOptions.map((subj) => (
                <SelectItem key={subj} value={subj}>{subj}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={selectedTerm} onValueChange={handleTermChange}>
            <SelectTrigger className="h-8 text-xs min-w-[75px] w-auto flex-shrink-0">
              <SelectValue placeholder="Term" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Terms</SelectItem>
              {TERMS.map((t) => (
                <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Topic filter - driven by syllabus */}
          <Select
            value={selectedTopic}
            onValueChange={setSelectedTopic}
            disabled={selectedSubject === "all" || selectedTerm === "all" || syllabusTopics.length === 0}
          >
            <SelectTrigger className="h-8 text-xs min-w-[80px] w-auto flex-shrink-0">
              <SelectValue placeholder="Topic" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Topics</SelectItem>
              {syllabusTopics.map((t) => (
                <SelectItem key={t.id} value={t.name}>{t.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Active filter indicator */}
        {hasActiveFilters && (
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">{educVideos.length} lesson{educVideos.length !== 1 ? "s" : ""} found</span>
            <button onClick={clearFilters} className="text-xs text-primary flex items-center gap-1">
              <X className="h-3 w-3" /> Clear filters
            </button>
          </div>
        )}
      </div>

      {/* Video List */}
      <ScrollArea className="flex-1">
        <div className="p-3 space-y-3">
          {educVideos.length === 0 ? (
            <div className="text-center py-16">
              <p className="text-muted-foreground mb-2">No educational videos found</p>
              <p className="text-xs text-muted-foreground mb-4">Try adjusting your filters or search</p>
              <Button size="sm" onClick={onUpload}>Upload a Lesson</Button>
            </div>
          ) : (
            educVideos.map((video) => {
              const thumb = video.thumbnail_url || getYouTubeThumbnail(video.video_url);
              const classLabel = video.class?.replace(/_/g, " ") || "";
              const termLabel = TERMS.find(t => t.id === video.topic)?.name || video.topic;

              return (
                <div
                  key={video.id}
                  className="flex gap-3 bg-card border rounded-lg overflow-hidden cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() => onVideoClick(video)}
                >
                  {/* Thumbnail - 30% */}
                  <div className="w-[30%] flex-shrink-0 relative bg-muted aspect-video">
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={video.title}
                        className="w-full h-full object-cover"
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                        <Eye className="h-6 w-6" />
                      </div>
                    )}
                  </div>

                  {/* Content - 70% */}
                  <div className="flex-1 py-2 pr-2 flex flex-col justify-between min-w-0">
                    <h3 className="font-semibold text-sm line-clamp-1 text-foreground">{video.title}</h3>

                    <div className="flex flex-wrap gap-1 mt-0.5">
                      {classLabel && (
                        <Badge variant="secondary" className="text-[9px] px-1.5 py-0">{classLabel}</Badge>
                      )}
                      {video.subject && (
                        <Badge variant="outline" className="text-[9px] px-1.5 py-0">{video.subject}</Badge>
                      )}
                      {termLabel && (
                        <Badge variant="outline" className="text-[9px] px-1.5 py-0">{termLabel}</Badge>
                      )}
                    </div>

                    {video.description && (
                      <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{video.description}</p>
                    )}

                    <div className="flex items-center gap-1.5 mt-1">
                      <Avatar className="h-5 w-5">
                        <AvatarImage src={video.uploader?.avatar_url || ""} />
                        <AvatarFallback className="text-[8px] bg-primary/10">{video.uploader?.first_name?.[0] || "U"}</AvatarFallback>
                      </Avatar>
                      <span className="text-[10px] text-muted-foreground truncate">
                        {video.uploader?.first_name} {video.uploader?.last_name}
                      </span>
                      {video.uploader?.is_verified && <VerifiedBadge isVerified className="h-3 w-3" />}
                    </div>

                    <div className="flex items-center gap-3 mt-1">
                      <button
                        onClick={(e) => { e.stopPropagation(); onLike(video.id); }}
                        className={cn("flex items-center gap-0.5 text-[10px]", likedVideos.has(video.id) ? "text-red-500" : "text-muted-foreground")}
                      >
                        <Heart className={cn("h-3 w-3", likedVideos.has(video.id) && "fill-current")} />
                        {formatCount(video.likes_count || 0)}
                      </button>
                      <span className="flex items-center gap-0.5 text-[10px] text-muted-foreground">
                        <Eye className="h-3 w-3" />
                        {formatCount(video.views_count || 0)}
                      </span>
                      <button
                        onClick={(e) => { e.stopPropagation(); onSave(video.id); }}
                        className={cn("flex items-center gap-0.5 text-[10px]", savedVideos.has(video.id) ? "text-yellow-500" : "text-muted-foreground")}
                      >
                        <Bookmark className={cn("h-3 w-3", savedVideos.has(video.id) && "fill-current")} />
                        {formatCount(video.bookmarks_count || 0)}
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); onShare(video); }}
                        className="flex items-center gap-0.5 text-[10px] text-muted-foreground"
                      >
                        <Share2 className="h-3 w-3" />
                        {formatCount(video.shares_count || 0)}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </ScrollArea>
    </div>
  );
};

export default EducVideoFeed;
