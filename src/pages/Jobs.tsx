import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import { ArrowLeft, Briefcase, MapPin, DollarSign } from 'lucide-react';
import somaLogo from '@/assets/soma-logo-new.png';

interface Job {
  id: string;
  job_title: string;
  job_description: string;
  contact?: string;
  salary_scale?: string;
  location: string;
  created_at: string;
  user_id: string;
  users?: {
    first_name?: string;
    last_name?: string;
    school_or_workplace?: string;
  };
}

export default function Jobs() {
  const { user, isAuthenticated } = useAuth();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newJob, setNewJob] = useState({
    job_title: '',
    job_description: '',
    contact: '',
    salary_scale: '',
    location: '',
  });

  useEffect(() => {
    loadJobs();
  }, [searchQuery, locationFilter]);

  const loadJobs = async () => {
    let query = supabase.from('jobs').select('*, users(first_name, last_name, school_or_workplace)').eq('is_active', true);

    if (searchQuery) {
      query = query.ilike('job_title', `%${searchQuery}%`);
    }
    if (locationFilter) {
      query = query.ilike('location', `%${locationFilter}%`);
    }

    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      setJobs(data || []);
    }
  };

  const handleCreateJob = async () => {
    if (!isAuthenticated || !user) {
      toast({ title: 'Error', description: 'Please login to post a job', variant: 'destructive' });
      return;
    }

    try {
      const { error } = await supabase.from('jobs').insert({
        ...newJob,
        user_id: user.id,
      });

      if (error) throw error;

      toast({ title: 'Success', description: 'Job posted successfully' });
      setShowCreateDialog(false);
      setNewJob({ job_title: '', job_description: '', contact: '', salary_scale: '', location: '' });
      loadJobs();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    }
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
            <h1 className="text-2xl font-bold text-white">Jobs Board</h1>
          </div>
          {isAuthenticated ? (
            <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
              <DialogTrigger asChild>
                <Button>Post a Job</Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Post a New Job</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label>Job Title *</Label>
                    <Input
                      value={newJob.job_title}
                      onChange={(e) => setNewJob({ ...newJob, job_title: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <Label>Location *</Label>
                    <Input
                      value={newJob.location}
                      onChange={(e) => setNewJob({ ...newJob, location: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <Label>Job Description *</Label>
                    <Textarea
                      value={newJob.job_description}
                      onChange={(e) => setNewJob({ ...newJob, job_description: e.target.value })}
                      rows={6}
                      required
                    />
                  </div>
                  <div>
                    <Label>Contact</Label>
                    <Input
                      value={newJob.contact}
                      onChange={(e) => setNewJob({ ...newJob, contact: e.target.value })}
                      placeholder="Email or phone"
                    />
                  </div>
                  <div>
                    <Label>Salary Scale</Label>
                    <Input
                      value={newJob.salary_scale}
                      onChange={(e) => setNewJob({ ...newJob, salary_scale: e.target.value })}
                      placeholder="e.g., $50k-$70k"
                    />
                  </div>
                  <Button onClick={handleCreateJob} className="w-full">Post Job</Button>
                </div>
              </DialogContent>
            </Dialog>
          ) : (
            <Button asChild>
              <Link to="/auth">Login to Post Jobs</Link>
            </Button>
          )}
        </div>
      </header>

      <div className="max-w-7xl mx-auto p-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <div>
            <Label>Search Jobs</Label>
            <Input
              placeholder="Search by job title..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div>
            <Label>Filter by Location</Label>
            <Input
              placeholder="Enter location..."
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {jobs.map((job) => (
            <Card key={job.id} className="hover:shadow-lg transition-shadow">
              <CardHeader>
                <CardTitle className="flex items-start gap-2">
                  <Briefcase className="h-5 w-5 text-secondary mt-1" />
                  <div className="flex-1">
                    <p>{job.job_title}</p>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground mt-2">
                      <span className="flex items-center gap-1">
                        <MapPin className="h-4 w-4" />
                        {job.location}
                      </span>
                      {job.salary_scale && (
                        <span className="flex items-center gap-1">
                          <DollarSign className="h-4 w-4" />
                          {job.salary_scale}
                        </span>
                      )}
                    </div>
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm mb-3 line-clamp-3">{job.job_description}</p>
                <div className="flex items-center justify-between text-sm">
                  <div>
                    <p className="text-muted-foreground">Posted by:</p>
                    <Link to={`/profile/${job.user_id}`} className="text-secondary hover:underline font-medium">
                      {job.users?.first_name} {job.users?.last_name}
                    </Link>
                    {job.users?.school_or_workplace && (
                      <p className="text-xs text-muted-foreground">{job.users.school_or_workplace}</p>
                    )}
                  </div>
                  <p className="text-muted-foreground">{new Date(job.created_at).toLocaleDateString()}</p>
                </div>
                {job.contact && (
                  <div className="mt-3 pt-3 border-t">
                    <p className="text-sm"><strong>Contact:</strong> {job.contact}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>

        {jobs.length === 0 && (
          <Card className="text-center p-8">
            <p className="text-muted-foreground">No jobs found. Try adjusting your search criteria.</p>
          </Card>
        )}
      </div>
    </div>
  );
}
