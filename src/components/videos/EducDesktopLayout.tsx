import { useNavigationReset } from '@/hooks/useNavigationReset';
import { useNavigationState } from '@/hooks/useNavigationState';
import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ArrowLeft,
  Search,
  X,
  Heart,
  MessageCircle,
  Bookmark,
  Forward as Share2,
  Plus,
  ChevronUp,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronDown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import VerifiedBadge from "@/components/VerifiedBadge";
import {
  CLASS_LEVELS_BY_EDUCATION,
  SUBJECTS_BY_CLASS,
  TERMS,
} from "@/lib/constants";
import type { ClassLevel, EducationLevel } from "@/lib/constants";
import { useSyllabusTopics, useSyllabusSubjects } from "@/hooks/useSyllabus";
import {
  Player,
  RightPanel,
  VerticalActions,
  useOrientation,
  fmt,
} from "./VideoDesktopLayout";
import type { VideoTab } from "./VideoTabs";
import { useVideoSound } from "@/hooks/useVideoSound";
import { openVideoComments, useVideoCommentCounts } from "@/hooks/useVideoCommentCounts";
import { ShellHeaderActions } from "@/components/layout/ShellNavSlots";

interface Props {
  videos: any[];
  currentUser: any;
  likedVideos: Set<string>;
  savedVideos: Set<string>;
  followingUsers: Set<string>;
  onLike: (id: string) => void;
  onSave: (id: string) => void;
  onShare: (v: any) => void;
  onFollow: (uid: string) => void;
  onUpload: () => void;
  onTabChange: (t: VideoTab) => void;
}

const EducDesktopLayout = ({
  videos,
  currentUser,
  likedVideos,
  savedVideos,
  followingUsers,
  onLike,
  onSave,
  onShare,
  onFollow,
  onUpload,
  onTabChange,
}: Props) => {
  const navigate = useNavigate();
  const [search, setSearch] = useNavigationState("components/videos/EducDesktopLayout.tsx.search", "");
  const [userLevel, setUserLevel] = useState<EducationLevel | null>(null);
  const [selectedClass, setSelectedClass] = useNavigationState("components/videos/EducDesktopLayout.tsx.selectedClass", "all");
  const [selectedSubject, setSelectedSubject] = useNavigationState("components/videos/EducDesktopLayout.tsx.selectedSubject", "all");
  const [selectedTerm, setSelectedTerm] = useNavigationState("components/videos/EducDesktopLayout.tsx.selectedTerm", "all");
  const [selectedTopic, setSelectedTopic] = useNavigationState("components/videos/EducDesktopLayout.tsx.selectedTopic", "all");
  const [index, setIndex] = useNavigationState("components/videos/EducDesktopLayout.tsx.index", 0);
  const { isMuted, setIsMuted } = useVideoSound();

  // Load user education level
  useEffect(() => {
    (async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (session?.user) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("education_level")
            .eq("id", session.user.id)
            .single();
          if (profile?.education_level) {
            setUserLevel(profile.education_level as EducationLevel);
            return;
          }
        }
      } catch {}
      setUserLevel("primary" as EducationLevel);
    })();
  }, []);

  const classOptions = useMemo(
    () => (userLevel ? CLASS_LEVELS_BY_EDUCATION[userLevel] || [] : []),
    [userLevel]
  );
  const subjectOptions = useMemo(
    () =>
      selectedClass === "all"
        ? []
        : SUBJECTS_BY_CLASS[selectedClass as ClassLevel] || [],
    [selectedClass]
  );
  const { subjects: syllabusSubjects } = useSyllabusSubjects(
    selectedClass !== "all" ? selectedClass : undefined
  );
  const matchedSubjectId = useMemo(() => {
    if (selectedSubject === "all") return undefined;
    return syllabusSubjects.find((s) => s.name === selectedSubject)?.id;
  }, [selectedSubject, syllabusSubjects]);
  const { topics: syllabusTopics } = useSyllabusTopics(
    matchedSubjectId,
    selectedTerm !== "all" ? selectedTerm : undefined,
    undefined
  );

  // Filter videos
  const filtered = useMemo(() => {
    let list = videos.filter((v) => v.level && v.subject);
    if (userLevel) list = list.filter((v) => v.level === userLevel);
    if (selectedClass !== "all")
      list = list.filter((v) => v.class === selectedClass);
    if (selectedSubject !== "all")
      list = list.filter((v) => v.subject === selectedSubject);
    if (selectedTerm !== "all") list = list.filter((v) => v.topic === selectedTerm);
    if (selectedTopic !== "all")
      list = list.filter((v) => v.subtopic === selectedTopic);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (v) =>
          v.title?.toLowerCase().includes(q) ||
          v.description?.toLowerCase().includes(q) ||
          v.subject?.toLowerCase().includes(q) ||
          v.topic?.toLowerCase().includes(q) ||
          v.subtopic?.toLowerCase().includes(q)
      );
    }
    return list;
  }, [
    videos,
    userLevel,
    selectedClass,
    selectedSubject,
    selectedTerm,
    selectedTopic,
    search,
  ]);

  useNavigationReset(() => {
    setIndex(0);
  }, [
    selectedClass,
    selectedSubject,
    selectedTerm,
    selectedTopic,
    search,
  ]);

  const commentCounts = useVideoCommentCounts();
  const selectedVideo = filtered[index];
  const current = selectedVideo ? { ...selectedVideo, comments_count: commentCounts[selectedVideo.id] ?? selectedVideo.comments_count } : undefined;
  const orientation = useOrientation(
    current?.video_url || "",
    current?.thumbnail_url
  );

  // Track view
  useEffect(() => {
    if (!current) return;
    supabase
      .from("video_views")
      .insert({ video_id: current.id, user_id: currentUser?.id || null })
      .then(() => {});
  }, [current?.id, currentUser?.id]);

  // Related "More videos" - same class+subject+topic+subtopic, fallback to same subject
  const relatedVideos = useMemo(() => {
    if (!current) return [];
    const strict = videos.filter(
      (v) =>
        v.id !== current.id &&
        v.class === current.class &&
        v.subject === current.subject &&
        v.topic === current.topic &&
        (current.subtopic ? v.subtopic === current.subtopic : true)
    );
    if (strict.length > 0) return strict;
    return videos.filter(
      (v) =>
        v.id !== current.id &&
        v.subject === current.subject &&
        v.class === current.class
    );
  }, [videos, current]);

  const hasActiveFilters =
    selectedClass !== "all" ||
    selectedSubject !== "all" ||
    selectedTerm !== "all" ||
    selectedTopic !== "all" ||
    !!search.trim();

  const clearFilters = () => {
    setSelectedClass("all");
    setSelectedSubject("all");
    setSelectedTerm("all");
    setSelectedTopic("all");
    setSearch("");
  };

  const onPrev = () => setIndex((i) => Math.max(0, i - 1));
  const onNext = () =>
    setIndex((i) => Math.min(filtered.length - 1, i + 1));
  const hasPrev = index > 0;
  const hasNext = index < filtered.length - 1;

  const isLiked = current ? likedVideos.has(current.id) : false;
  const isSaved = current ? savedVideos.has(current.id) : false;
  const isFollowing = current?.user_id
    ? followingUsers.has(current.user_id)
    : false;

  // ---- Top bar (back + search + filters) ----
  const TopBar = (
    <div className="shrink-0 border-b border-white/10 bg-zinc-950">
      <div className="flex items-center gap-2 px-3 py-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onTabChange("fy")}
          className="text-white hover:bg-white/10"
        >
          <ArrowLeft className="h-4 w-4 mr-1" />
          For You
        </Button>
        <div className="relative flex-1 max-w-xl">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/50" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search lessons, topics, teachers..."
            className="pl-9 h-9 text-sm bg-white/5 border-white/10 text-white placeholder:text-white/40"
          />
        </div>
        <Button
          size="sm"
          onClick={onUpload}
          className="ml-auto"
        >
          <Plus className="h-4 w-4 mr-1" />
          Upload
        </Button>
        {currentUser && (
          <div className="video-surface-theme text-foreground">
            <ShellHeaderActions />
          </div>
        )}
      </div>
      <div className="flex items-center gap-2 px-3 pb-2 overflow-x-auto">
        <Select value={selectedClass} onValueChange={(v) => {
          setSelectedClass(v);
          setSelectedSubject("all");
          setSelectedTerm("all");
          setSelectedTopic("all");
        }}>
          <SelectTrigger className="h-8 text-xs min-w-[110px] w-auto bg-white/5 border-white/10 text-white">
            <SelectValue placeholder="Class" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Classes</SelectItem>
            {classOptions.map((c) => (
              <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={selectedSubject}
          onValueChange={(v) => {
            setSelectedSubject(v);
            setSelectedTerm("all");
            setSelectedTopic("all");
          }}
          disabled={selectedClass === "all"}
        >
          <SelectTrigger className="h-8 text-xs min-w-[110px] w-auto bg-white/5 border-white/10 text-white">
            <SelectValue placeholder="Subject" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Subjects</SelectItem>
            {subjectOptions.map((s) => (
              <SelectItem key={s} value={s}>{s}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={selectedTerm}
          onValueChange={(v) => {
            setSelectedTerm(v);
            setSelectedTopic("all");
          }}
        >
          <SelectTrigger className="h-8 text-xs min-w-[100px] w-auto bg-white/5 border-white/10 text-white">
            <SelectValue placeholder="Term" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Terms</SelectItem>
            {TERMS.map((t) => (
              <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={selectedTopic}
          onValueChange={setSelectedTopic}
          disabled={
            selectedSubject === "all" ||
            selectedTerm === "all" ||
            syllabusTopics.length === 0
          }
        >
          <SelectTrigger className="h-8 text-xs min-w-[110px] w-auto bg-white/5 border-white/10 text-white">
            <SelectValue placeholder="Topic" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Topics</SelectItem>
            {syllabusTopics.map((t) => (
              <SelectItem key={t.id} value={t.name}>{t.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {hasActiveFilters && (
          <button
            onClick={clearFilters}
            className="text-xs text-primary flex items-center gap-1 ml-1"
          >
            <X className="h-3 w-3" /> Clear
          </button>
        )}
        <span className="text-xs text-white/50 ml-auto whitespace-nowrap">
          {filtered.length} lesson{filtered.length !== 1 ? "s" : ""}
        </span>
      </div>
    </div>
  );

  // ---- Left rail: More videos (related) ----
  const [railOpen, setRailOpen] = useState(true);
  const MoreVideosRail = (
    <aside className={cn("w-72 shrink-0 hidden flex-col border-r border-white/10 bg-zinc-950", railOpen && "md:flex")}>
      <div className="p-3 border-b border-white/10 relative pr-10">
        <button
          onClick={() => setRailOpen(false)}
          title="Hide panel"
          aria-label="Hide more videos panel"
          className="absolute right-2 top-2.5 p-1.5 rounded-md text-white/70 hover:text-white hover:bg-white/10"
        >
          <PanelLeftClose className="h-4 w-4" />
        </button>
        <h3 className="text-sm font-bold text-white">More videos</h3>
        <p className="text-[10px] text-white/40 mt-0.5">
          Related lessons on this topic
        </p>
      </div>
      <ScrollArea className="flex-1 [&_[data-radix-scroll-area-viewport]>div]:!block">
        <div className="p-2 space-y-2">
          {relatedVideos.length === 0 ? (
            <div className="text-xs text-white/40 text-center py-8 px-2">
              No related lessons yet
            </div>
          ) : (
            relatedVideos.map((v) => (
              <button
                key={v.id}
                onClick={() => {
                  const i = filtered.findIndex((x) => x.id === v.id);
                  if (i >= 0) setIndex(i);
                  else {
                    // Not in filtered list - clear filters and select
                    clearFilters();
                    setTimeout(() => {
                      const j = videos.findIndex((x) => x.id === v.id);
                      if (j >= 0) setIndex(j);
                    }, 0);
                  }
                }}
                className={cn(
                  "w-full flex gap-2 group text-left rounded-lg p-1.5 transition",
                  current?.id === v.id
                    ? "bg-white/10"
                    : "hover:bg-white/5"
                )}
              >
                <div className="w-24 aspect-video bg-zinc-900 rounded-md overflow-hidden flex-shrink-0">
                  {v.thumbnail_url ? (
                    <img
                      src={v.thumbnail_url}
                      alt=""
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-white/20 text-[9px]">
                      No thumb
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold line-clamp-2 break-words [overflow-wrap:anywhere] text-white group-hover:text-primary" title={v.title}>
                    {v.title}
                  </div>
                  <div className="text-[10px] text-white/50 mt-0.5 truncate">
                    {v.uploader?.first_name} {v.uploader?.last_name}
                  </div>
                  <div className="text-[10px] text-white/40">
                    {fmt(v.views_count)} views
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </ScrollArea>
    </aside>
  );

  if (!current) {
    return (
      <div className="flex flex-col h-screen bg-black">
        {TopBar}
        <div className="flex-1 flex items-center justify-center text-white">
          <div className="text-center">
            <p className="mb-4">No educational videos found</p>
            {hasActiveFilters && (
              <Button variant="secondary" onClick={clearFilters}>
                Clear filters
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-black overflow-hidden">
      {TopBar}
      <div className="flex-1 flex min-h-0">
        {MoreVideosRail}
        {!railOpen && (
          <button
            onClick={() => setRailOpen(true)}
            title="Show more videos"
            aria-label="Show more videos panel"
            className="hidden md:flex shrink-0 w-10 items-start justify-center pt-3 border-r border-white/10 bg-zinc-950 text-white/70 hover:text-white hover:bg-white/5"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        )}

        {/* Center stage */}
        {orientation === "portrait" ? (
          <div className="flex-1 flex bg-black min-h-0">
            <div className="flex-1 relative flex items-center justify-center min-w-0 p-4">
              <div className="relative h-full max-h-[calc(100vh-200px)] aspect-[9/16] rounded-2xl overflow-hidden shadow-2xl ring-1 ring-white/10">
                <Player
                  key={current.id}
                  video={current}
                  isMuted={isMuted}
                  setIsMuted={setIsMuted}
                  className="w-full h-full"
                  controls
                />
                <div className="absolute bottom-12 left-0 right-0 p-4 bg-gradient-to-t from-black/80 to-transparent text-white pointer-events-none">
                  <button
                    onClick={() =>
                      current.uploader &&
                      navigate(`/profile/${current.uploader.id}`)
                    }
                    className="font-bold text-sm flex items-center gap-1 pointer-events-auto"
                  >
                    @{current.uploader?.first_name}
                    {current.uploader?.is_verified && (
                      <VerifiedBadge isVerified className="h-4 w-4" />
                    )}
                  </button>
                  <div className="text-sm font-semibold mt-1 line-clamp-1">
                    {current.title}
                  </div>
                  {current.description && (
                    <div className="text-xs text-white/80 mt-1 line-clamp-2">
                      {current.description}
                    </div>
                  )}
                </div>
              </div>
            </div>
              <div className="flex flex-col items-center justify-center gap-3 px-1 shrink-0">
                <button
                  disabled={!hasPrev}
                  onClick={onPrev}
                  title="Previous"
                  className="bg-white/10 hover:bg-white/20 disabled:opacity-30 backdrop-blur p-2.5 rounded-full transition"
                >
                  <ChevronUp className="h-5 w-5 text-white" />
                </button>
                <button
                  disabled={!hasNext}
                  onClick={onNext}
                  title="Next"
                  className="bg-white/10 hover:bg-white/20 disabled:opacity-30 backdrop-blur p-2.5 rounded-full transition"
                >
                  <ChevronDown className="h-5 w-5 text-white" />
                </button>
              </div>

            <div className="w-20 flex flex-col items-center justify-center gap-6 px-2 shrink-0">
              <VerticalActions
                video={current}
                isLiked={isLiked}
                isSaved={isSaved}
                isFollowing={isFollowing}
                currentUser={currentUser}
                onLike={onLike}
                onSave={onSave}
                onShare={onShare}
                onFollow={onFollow}
                onUpload={onUpload}
              />
            </div>
          </div>
        ) : (
          <div className="flex-1 flex bg-black min-h-0">
            <div className="flex-1 overflow-y-auto min-w-0">
              <div className="p-6 space-y-4 max-w-[1200px] mx-auto">
                {/* Creator + actions */}
                <div className="flex items-center gap-3 flex-wrap">
                  <button
                    onClick={() =>
                      current.uploader &&
                      navigate(`/profile/${current.uploader.id}`)
                    }
                    className="flex items-center gap-2"
                  >
                    <Avatar className="h-10 w-10">
                      <AvatarImage src={current.uploader?.avatar_url || ""} />
                      <AvatarFallback>
                        {current.uploader?.first_name?.[0] || "U"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="text-left">
                      <div className="font-semibold text-sm flex items-center gap-1 text-white">
                        {current.uploader?.first_name}{" "}
                        {current.uploader?.last_name}
                        {current.uploader?.is_verified && (
                          <VerifiedBadge isVerified className="h-4 w-4" />
                        )}
                      </div>
                      <div className="text-[11px] text-white/50">
                        @{current.uploader?.first_name?.toLowerCase()}
                      </div>
                    </div>
                  </button>
                  {current.user_id !== currentUser?.id && current.user_id && (
                    <Button
                      size="sm"
                      variant={isFollowing ? "secondary" : "default"}
                      onClick={() => onFollow(current.user_id)}
                    >
                      {isFollowing ? "Following" : "Follow"}
                    </Button>
                  )}
                  <div className="flex items-center gap-2 ml-auto flex-wrap">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onLike(current.id)}
                      className={cn(
                        "text-white hover:bg-white/10",
                        isLiked && "text-red-500"
                      )}
                    >
                      <Heart className={cn("h-4 w-4 mr-1.5", isLiked && "fill-current")} />
                      {fmt(current.likes_count)}
                    </Button>
                    <Button aria-label="Open video comments" onClick={() => openVideoComments(current.id)} variant="ghost" size="sm" className="text-white hover:bg-white/10">
                      <MessageCircle className="h-4 w-4 mr-1.5" />
                      {fmt(current.comments_count)}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onShare(current)}
                      className="text-white hover:bg-white/10"
                    >
                      <Share2 className="h-4 w-4 mr-1.5" />
                      {fmt(current.shares_count || 0)}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onSave(current.id)}
                      className={cn(
                        "text-white hover:bg-white/10",
                        isSaved && "text-yellow-400"
                      )}
                    >
                      <Bookmark className={cn("h-4 w-4 mr-1.5", isSaved && "fill-current")} />
                      {fmt(current.bookmarks_count || 0)}
                    </Button>
                  </div>
                </div>

                <div className="relative rounded-2xl overflow-hidden shadow-2xl ring-1 ring-white/5 group">
                  <Player
                    key={current.id}
                    video={current}
                    isMuted={isMuted}
                    setIsMuted={setIsMuted}
                    className="aspect-video w-full"
                    controls
                  />
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 flex flex-col gap-2 z-20 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      disabled={!hasPrev}
                      onClick={onPrev}
                      className="bg-white/10 hover:bg-white/25 disabled:opacity-20 backdrop-blur-md p-2.5 rounded-full transition"
                    >
                      <ChevronUp className="h-5 w-5 text-white" />
                    </button>
                    <button
                      disabled={!hasNext}
                      onClick={onNext}
                      className="bg-white/10 hover:bg-white/25 disabled:opacity-20 backdrop-blur-md p-2.5 rounded-full transition"
                    >
                      <ChevronDown className="h-5 w-5 text-white" />
                    </button>
                  </div>
                </div>

                <div className="text-white">
                  <h1 className="text-xl font-bold">{current.title}</h1>
                  <div className="text-xs text-white/50 mt-1">
                    {fmt(current.views_count)} views ·{" "}
                    {formatDistanceToNow(new Date(current.created_at), {
                      addSuffix: true,
                    })}
                  </div>
                  {current.description && (
                    <p className="text-sm mt-3 whitespace-pre-wrap text-white/80">
                      {current.description}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Right panel: comments + creator */}
        <aside className="w-[340px] shrink-0 hidden lg:block">
          <RightPanel
            videoId={current.id}
            videos={filtered}
            currentUser={currentUser}
            onSelectVideo={(v: any) => {
              const i = filtered.findIndex((x) => x.id === v.id);
              if (i >= 0) setIndex(i);
            }}
            commentsCount={current.comments_count || 0}
          />
        </aside>
      </div>
    </div>
  );
};

export default EducDesktopLayout;
