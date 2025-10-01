import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import { ArrowLeft, Play, Eye } from 'lucide-react';
import { EDUCATION_LEVELS, CLASS_LEVELS_BY_EDUCATION, SUBJECTS_BY_CLASS } from '@/lib/constants';
import somaLogo from '@/assets/soma-logo-new.png';

// Video lessons component with filtering and embed support

interface Video {
  id: string;
  title: string;
  level?: string;
  class?: string;
  subject?: string;
  description?: string;
  topic?: string;
  subtopic?: string;
  contact?: string;
  video_url: string;
  views_count: number;
  created_at: string;
  user_id: string;
}

export default function Videos() {
  const { user, isAuthenticated } = useAuth();
  const [videos, setVideos] = useState<Video[]>([]);
  const [selectedVideo, setSelectedVideo] = useState<Video | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [filters, setFilters] = useState({ level: 'all', class: 'all', subject: 'all' });
  const [newVideo, setNewVideo] = useState({
    title: '',
    level: '',
    class: '',
    subject: '',
    description: '',
    topic: '',
    subtopic: '',
    contact: '',
    video_url: '',
  });

  useEffect(() => {
    loadVideos();
  }, [filters]);

  const loadVideos = async () => {
    let query = supabase.from('videos').select('*');

    if (filters.level && filters.level !== 'all') query = query.eq('level', filters.level);
    if (filters.class && filters.class !== 'all') query = query.eq('class', filters.class);
    if (filters.subject && filters.subject !== 'all') query = query.eq('subject', filters.subject);

    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      setVideos(data || []);
    }
  };

  const handleCreateVideo = async () => {
    if (!isAuthenticated || !user) {
      toast({ title: 'Error', description: 'Please login to add videos', variant: 'destructive' });
      return;
    }

    if (!newVideo.title || !newVideo.video_url) {
      toast({ title: 'Error', description: 'Title and video URL are required', variant: 'destructive' });
      return;
    }

    try {
      const { error } = await supabase.from('videos').insert({
        ...newVideo,
        user_id: user.id,
      });

      if (error) throw error;

      toast({ title: 'Success', description: 'Video added successfully' });
      setShowCreateDialog(false);
      setNewVideo({ title: '', level: '', class: '', subject: '', description: '', topic: '', subtopic: '', contact: '', video_url: '' });
      loadVideos();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    }
  };

  const handleVideoPlay = async (videoId: string) => {
    await supabase.functions.invoke('increment-video-views', {
      body: { videoId },
    });
    loadVideos();
  };

  const getEmbedUrl = (url: string) => {
    if (url.includes('youtube.com') || url.includes('youtu.be')) {
      const videoId = url.includes('youtu.be') 
        ? url.split('youtu.be/')[1]?.split('?')[0]
        : url.split('v=')[1]?.split('&')[0];
      return `https://www.youtube.com/embed/${videoId}`;
    }
    return url;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-black via-primary/20 to-secondary/20">
      <header className="bg-gradient-to-r from-black via-secondary to-accent p-4 shadow-lg sticky top-0 z-10">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" asChild className="text-white">
              <Link to="/library">
                <ArrowLeft className="h-5 w-5" />
              </Link>
            </Button>
            <div className="bg-white p-2 rounded-full shadow-md">
              <img src={somaLogo} alt="SOMA" className="h-10 w-10 object-contain" />
            </div>
            <h1 className="text-2xl font-bold text-white">Video Lessons</h1>
          </div>
          {isAuthenticated ? (
            <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
              <DialogTrigger asChild>
                <Button>Add Video</Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Add New Video Lesson</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label>Title *</Label>
                    <Input
                      value={newVideo.title}
                      onChange={(e) => setNewVideo({ ...newVideo, title: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <Label>Video URL * (YouTube, Vimeo, etc.)</Label>
                    <Input
                      value={newVideo.video_url}
                      onChange={(e) => setNewVideo({ ...newVideo, video_url: e.target.value })}
                      placeholder="https://youtube.com/watch?v=..."
                      required
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <Label>Education Level</Label>
                      <Select value={newVideo.level} onValueChange={(v) => setNewVideo({ ...newVideo, level: v, class: '', subject: '' })}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select level" />
                        </SelectTrigger>
                        <SelectContent>
                          {EDUCATION_LEVELS.map((level) => (
                            <SelectItem key={level.id} value={level.id}>{level.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Class</Label>
                      <Select value={newVideo.class} onValueChange={(v) => setNewVideo({ ...newVideo, class: v })}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select class" />
                        </SelectTrigger>
                        <SelectContent>
                          {(CLASS_LEVELS_BY_EDUCATION[newVideo.level as keyof typeof CLASS_LEVELS_BY_EDUCATION] || []).map((cls) => (
                            <SelectItem key={cls.id} value={cls.id}>{cls.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Subject</Label>
                      <Select value={newVideo.subject} onValueChange={(v) => setNewVideo({ ...newVideo, subject: v })}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select subject" />
                        </SelectTrigger>
                        <SelectContent>
                          {(SUBJECTS_BY_CLASS[newVideo.class as keyof typeof SUBJECTS_BY_CLASS] || []).map((subj) => (
                            <SelectItem key={subj} value={subj}>{subj}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div>
                    <Label>Description</Label>
                    <Textarea
                      value={newVideo.description}
                      onChange={(e) => setNewVideo({ ...newVideo, description: e.target.value })}
                      rows={3}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>Topic</Label>
                      <Input
                        value={newVideo.topic}
                        onChange={(e) => setNewVideo({ ...newVideo, topic: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label>Subtopic</Label>
                      <Input
                        value={newVideo.subtopic}
                        onChange={(e) => setNewVideo({ ...newVideo, subtopic: e.target.value })}
                      />
                    </div>
                  </div>
                  <div>
                    <Label>Contact</Label>
                    <Input
                      value={newVideo.contact}
                      onChange={(e) => setNewVideo({ ...newVideo, contact: e.target.value })}
                      placeholder="Your contact info"
                    />
                  </div>
                  <Button onClick={handleCreateVideo} className="w-full">Add Video</Button>
                </div>
              </DialogContent>
            </Dialog>
          ) : (
            <Button asChild>
              <Link to="/auth">Login to Add Videos</Link>
            </Button>
          )}
        </div>
      </header>

      <div className="max-w-7xl mx-auto p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <Select value={filters.level} onValueChange={(v) => setFilters({ ...filters, level: v, class: 'all', subject: 'all' })}>
            <SelectTrigger>
              <SelectValue placeholder="Filter by level" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Levels</SelectItem>
              {EDUCATION_LEVELS.map((level) => (
                <SelectItem key={level.id} value={level.id}>{level.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filters.class} onValueChange={(v) => setFilters({ ...filters, class: v })}>
            <SelectTrigger>
              <SelectValue placeholder="Filter by class" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Classes</SelectItem>
              {(CLASS_LEVELS_BY_EDUCATION[filters.level as keyof typeof CLASS_LEVELS_BY_EDUCATION] || []).map((cls) => (
                <SelectItem key={cls.id} value={cls.id}>{cls.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filters.subject} onValueChange={(v) => setFilters({ ...filters, subject: v })}>
            <SelectTrigger>
              <SelectValue placeholder="Filter by subject" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Subjects</SelectItem>
              {(SUBJECTS_BY_CLASS[filters.class as keyof typeof SUBJECTS_BY_CLASS] || []).map((subj) => (
                <SelectItem key={subj} value={subj}>{subj}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {videos.map((video) => (
            <Card key={video.id} className="hover:shadow-lg transition-shadow">
              <CardHeader>
                <CardTitle className="text-lg">{video.title}</CardTitle>
                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                  {video.class && <span>{video.class}</span>}
                  {video.subject && <span>• {video.subject}</span>}
                </div>
              </CardHeader>
              <CardContent>
                {video.description && (
                  <p className="text-sm mb-3 line-clamp-2">{video.description}</p>
                )}
                <div className="flex items-center justify-between text-sm text-muted-foreground mb-3">
                  <span className="flex items-center gap-1">
                    <Eye className="h-4 w-4" />
                    {video.views_count} views
                  </span>
                </div>
                <Button
                  onClick={() => {
                    setSelectedVideo(video);
                    handleVideoPlay(video.id);
                  }}
                  className="w-full"
                >
                  <Play className="h-4 w-4 mr-2" />
                  Watch Video
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        {videos.length === 0 && (
          <Card className="text-center p-8">
            <p className="text-muted-foreground">No videos found. Try adjusting your filters.</p>
          </Card>
        )}
      </div>

      {selectedVideo && (
        <Dialog open={!!selectedVideo} onOpenChange={() => setSelectedVideo(null)}>
          <DialogContent className="max-w-4xl">
            <DialogHeader>
              <DialogTitle>{selectedVideo.title}</DialogTitle>
            </DialogHeader>
            <div className="aspect-video">
              <iframe
                src={getEmbedUrl(selectedVideo.video_url)}
                className="w-full h-full rounded"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
            {selectedVideo.description && (
              <p className="text-sm">{selectedVideo.description}</p>
            )}
            <div className="text-sm space-y-1">
              {selectedVideo.topic && <p><strong>Topic:</strong> {selectedVideo.topic}</p>}
              {selectedVideo.subtopic && <p><strong>Subtopic:</strong> {selectedVideo.subtopic}</p>}
              {selectedVideo.contact && <p><strong>Contact:</strong> {selectedVideo.contact}</p>}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
