import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { toast } from '@/hooks/use-toast';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Pencil, Trash2, ArrowLeft } from 'lucide-react';

interface ProfileData {
  id: string;
  email: string;
  first_name?: string;
  last_name?: string;
  school_or_workplace?: string;
  qualification?: string;
  teaching_experience?: string;
  subject?: string;
  title_at_work?: string;
  avatar_url?: string;
}

export default function Profile() {
  const { userId } = useParams();
  const { user: currentUser } = useAuth();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState<Partial<ProfileData>>({});
  const [uploads, setUploads] = useState<any[]>([]);
  const [downloads, setDownloads] = useState<any[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const [videos, setVideos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const isOwner = currentUser?.id === userId;
  const targetUserId = userId || currentUser?.id;

  useEffect(() => {
    loadProfile();
  }, [targetUserId]);

  const loadProfile = async () => {
    if (!targetUserId) return;

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', targetUserId)
        .single();

      if (error) throw error;
      setProfile(data);
      setEditData(data);

      if (isOwner) {
        await loadActivities();
      }
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const loadActivities = async () => {
    if (!targetUserId) return;

    const [uploadsRes, downloadsRes, jobsRes, videosRes] = await Promise.all([
      supabase.from('resources').select('*').eq('uploaded_by_user_id', targetUserId),
      supabase.from('downloads').select('*, resources(*)').eq('user_id', targetUserId),
      supabase.from('jobs').select('*').eq('user_id', targetUserId),
      supabase.from('videos').select('*').eq('user_id', targetUserId),
    ]);

    if (uploadsRes.data) setUploads(uploadsRes.data);
    if (downloadsRes.data) setDownloads(downloadsRes.data);
    if (jobsRes.data) setJobs(jobsRes.data);
    if (videosRes.data) setVideos(videosRes.data);
  };

  const handleUpdateProfile = async () => {
    if (!targetUserId) return;

    try {
      const { error } = await supabase
        .from('users')
        .update(editData)
        .eq('id', targetUserId);

      if (error) throw error;

      toast({ title: 'Success', description: 'Profile updated successfully' });
      setIsEditing(false);
      loadProfile();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    }
  };

  const handleDeleteResource = async (resourceId: string, filePath: string) => {
    if (!confirm('Are you sure you want to delete this resource?')) return;

    try {
      await supabase.storage.from('library-resources').remove([filePath]);
      const { error } = await supabase.from('resources').delete().eq('id', resourceId);

      if (error) throw error;

      toast({ title: 'Success', description: 'Resource deleted successfully' });
      loadActivities();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    }
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  }

  if (!profile) {
    return <div className="min-h-screen flex items-center justify-center">Profile not found</div>;
  }

  const initials = `${profile.first_name?.[0] || ''}${profile.last_name?.[0] || ''}`.toUpperCase();

  return (
    <div className="min-h-screen bg-gradient-to-br from-black via-primary/20 to-secondary/20 p-4">
      <div className="max-w-6xl mx-auto">
        <Button variant="ghost" asChild className="mb-4">
          <Link to="/library">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Library
          </Link>
        </Button>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-4">
              <Avatar className="h-20 w-20">
                <AvatarImage src={profile.avatar_url} />
                <AvatarFallback className="bg-secondary text-2xl">{initials}</AvatarFallback>
              </Avatar>
              <div className="flex-1">
                <CardTitle className="text-2xl">
                  {profile.first_name} {profile.last_name}
                </CardTitle>
                <p className="text-muted-foreground">{profile.email}</p>
              </div>
              {isOwner && !isEditing && (
                <Button onClick={() => setIsEditing(true)}>Edit Profile</Button>
              )}
            </div>
          </CardHeader>

          <CardContent>
            {isEditing ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>First Name</Label>
                    <Input
                      value={editData.first_name || ''}
                      onChange={(e) => setEditData({ ...editData, first_name: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label>Last Name</Label>
                    <Input
                      value={editData.last_name || ''}
                      onChange={(e) => setEditData({ ...editData, last_name: e.target.value })}
                    />
                  </div>
                </div>
                <div>
                  <Label>School/Workplace</Label>
                  <Input
                    value={editData.school_or_workplace || ''}
                    onChange={(e) => setEditData({ ...editData, school_or_workplace: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Qualification</Label>
                  <Input
                    value={editData.qualification || ''}
                    onChange={(e) => setEditData({ ...editData, qualification: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Teaching Experience</Label>
                  <Input
                    value={editData.teaching_experience || ''}
                    onChange={(e) => setEditData({ ...editData, teaching_experience: e.target.value })}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Subject</Label>
                    <Input
                      value={editData.subject || ''}
                      onChange={(e) => setEditData({ ...editData, subject: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label>Title at Work</Label>
                    <Input
                      value={editData.title_at_work || ''}
                      onChange={(e) => setEditData({ ...editData, title_at_work: e.target.value })}
                    />
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button onClick={handleUpdateProfile}>Save Changes</Button>
                  <Button variant="outline" onClick={() => setIsEditing(false)}>Cancel</Button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {profile.school_or_workplace && (
                  <p><strong>School/Workplace:</strong> {profile.school_or_workplace}</p>
                )}
                {profile.qualification && (
                  <p><strong>Qualification:</strong> {profile.qualification}</p>
                )}
                {profile.teaching_experience && (
                  <p><strong>Teaching Experience:</strong> {profile.teaching_experience}</p>
                )}
                {profile.subject && (
                  <p><strong>Subject:</strong> {profile.subject}</p>
                )}
                {profile.title_at_work && (
                  <p><strong>Title:</strong> {profile.title_at_work}</p>
                )}
              </div>
            )}

            {isOwner && (
              <Tabs defaultValue="uploads" className="mt-6">
                <TabsList className="grid w-full grid-cols-4">
                  <TabsTrigger value="uploads">Uploads ({uploads.length})</TabsTrigger>
                  <TabsTrigger value="downloads">Downloads ({downloads.length})</TabsTrigger>
                  <TabsTrigger value="jobs">Jobs ({jobs.length})</TabsTrigger>
                  <TabsTrigger value="videos">Videos ({videos.length})</TabsTrigger>
                </TabsList>

                <TabsContent value="uploads" className="space-y-2">
                  {uploads.map((resource) => (
                    <div key={resource.id} className="flex items-center justify-between p-3 border rounded">
                      <div>
                        <p className="font-medium">{resource.title}</p>
                        <p className="text-sm text-muted-foreground">
                          {resource.class_level} • {resource.subject}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline">
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleDeleteResource(resource.id, resource.file_path)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </TabsContent>

                <TabsContent value="downloads" className="space-y-2">
                  {downloads.map((download: any) => (
                    <div key={download.id} className="p-3 border rounded">
                      <p className="font-medium">{download.resources?.title}</p>
                      <p className="text-sm text-muted-foreground">
                        Downloaded: {new Date(download.downloaded_at).toLocaleDateString()}
                      </p>
                    </div>
                  ))}
                </TabsContent>

                <TabsContent value="jobs" className="space-y-2">
                  {jobs.map((job) => (
                    <div key={job.id} className="p-3 border rounded">
                      <p className="font-medium">{job.job_title}</p>
                      <p className="text-sm text-muted-foreground">{job.location}</p>
                    </div>
                  ))}
                </TabsContent>

                <TabsContent value="videos" className="space-y-2">
                  {videos.map((video) => (
                    <div key={video.id} className="p-3 border rounded">
                      <p className="font-medium">{video.title}</p>
                      <p className="text-sm text-muted-foreground">
                        {video.views_count} views
                      </p>
                    </div>
                  ))}
                </TabsContent>
              </Tabs>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
