import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { Eye, Phone, Mail, MapPin, Calendar, User, GraduationCap, School } from 'lucide-react';

interface SchoolApplication {
  id: string;
  school_id: string;
  user_id: string;
  student_name: string;
  student_dob: string | null;
  student_gender: string | null;
  applying_for_class: string;
  parent_name: string;
  parent_phone: string;
  parent_email: string | null;
  parent_address: string | null;
  previous_school: string | null;
  reason_for_joining: string | null;
  status: string;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
}

interface SchoolApplicationsTabProps {
  schoolId: string;
}

export const SchoolApplicationsTab = ({ schoolId }: SchoolApplicationsTabProps) => {
  const [applications, setApplications] = useState<SchoolApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedApp, setSelectedApp] = useState<SchoolApplication | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [adminNotes, setAdminNotes] = useState('');
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    fetchApplications();
  }, [schoolId]);

  const fetchApplications = async () => {
    try {
      const { data, error } = await supabase
        .from('school_applications' as any)
        .select('*')
        .eq('school_id', schoolId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setApplications((data as unknown as SchoolApplication[]) || []);
    } catch (error) {
      console.error('Error fetching applications:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateApplicationStatus = async (appId: string, newStatus: string) => {
    setUpdating(true);
    try {
      const { error } = await supabase
        .from('school_applications' as any)
        .update({ 
          status: newStatus, 
          admin_notes: adminNotes || selectedApp?.admin_notes,
          updated_at: new Date().toISOString()
        })
        .eq('id', appId);

      if (error) throw error;

      // Auto-enroll learner when application is accepted
      if (newStatus === 'accepted' && selectedApp) {
        await autoEnrollLearner(selectedApp);
      }
      
      toast.success(`Application ${newStatus}`);
      fetchApplications();
      setSelectedApp(null);
      setAdminNotes('');
    } catch (error: any) {
      toast.error(error.message || 'Failed to update application');
    } finally {
      setUpdating(false);
    }
  };

  const autoEnrollLearner = async (app: SchoolApplication) => {
    try {
      // Get school code
      const { data: schoolData } = await supabase
        .from('schools')
        .select('school_code, slug')
        .eq('id', app.school_id)
        .single();
      
      const schoolCode = schoolData?.school_code || schoolData?.slug?.toUpperCase().replace(/-/g, '').slice(0, 6) || 'SCH';
      
      // Generate credentials
      const { data: uidData } = await supabase.rpc('generate_learner_uid', { school_code_param: schoolCode });
      const { data: codeData } = await supabase.rpc('generate_secret_code');

      // Create learner record
      const { error: insertError } = await supabase.from('school_learners').insert({
        school_id: app.school_id,
        full_name: app.student_name,
        learner_uid: uidData,
        secret_code: codeData,
        class_name: app.applying_for_class,
        gender: app.student_gender || null,
        parent_contact: app.parent_phone,
        enrollment_type: 'application',
      });

      if (insertError) {
        console.error('Auto-enroll error:', insertError);
        toast.error('Application accepted but learner enrollment failed');
        return;
      }

      // Create auth account
      const { data: newLearner } = await supabase
        .from('school_learners')
        .select('id')
        .eq('learner_uid', uidData)
        .single();
      
      if (newLearner) {
        await supabase.functions.invoke('learner-auth', {
          body: { action: 'register', learner_id: newLearner.id },
        });
      }

      toast.success(`Learner enrolled! ID: ${uidData}`);
    } catch (err) {
      console.error('Auto-enroll error:', err);
    }
  };

  const filteredApplications = filterStatus === 'all' 
    ? applications 
    : applications.filter(app => app.status === filterStatus);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="secondary">Pending</Badge>;
      case 'reviewed':
        return <Badge className="bg-blue-500">Reviewed</Badge>;
      case 'accepted':
        return <Badge className="bg-green-500">Accepted</Badge>;
      case 'rejected':
        return <Badge variant="destructive">Rejected</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const statusCounts = {
    all: applications.length,
    pending: applications.filter(a => a.status === 'pending').length,
    reviewed: applications.filter(a => a.status === 'reviewed').length,
    accepted: applications.filter(a => a.status === 'accepted').length,
    rejected: applications.filter(a => a.status === 'rejected').length,
  };

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-6">
        <p className="text-muted-foreground">Loading applications...</p>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: 'All', value: statusCounts.all, key: 'all' },
          { label: 'Pending', value: statusCounts.pending, key: 'pending' },
          { label: 'Reviewed', value: statusCounts.reviewed, key: 'reviewed' },
          { label: 'Accepted', value: statusCounts.accepted, key: 'accepted' },
          { label: 'Rejected', value: statusCounts.rejected, key: 'rejected' },
        ].map((stat) => (
          <Card 
            key={stat.key}
            className={`cursor-pointer transition-colors ${filterStatus === stat.key ? 'border-primary' : ''}`}
            onClick={() => setFilterStatus(stat.key)}
          >
            <CardContent className="pt-4 pb-3 text-center">
              <p className="text-2xl font-bold">{stat.value}</p>
              <p className="text-xs text-muted-foreground">{stat.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Applications List */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Applications</CardTitle>
              <CardDescription>Manage student applications</CardDescription>
            </div>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="Filter" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="reviewed">Reviewed</SelectItem>
                <SelectItem value="accepted">Accepted</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {filteredApplications.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              No applications found
            </p>
          ) : (
            <div className="space-y-3">
              {filteredApplications.map((app) => (
                <div
                  key={app.id}
                  className="flex items-center justify-between p-4 rounded-lg border hover:bg-muted/50 transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="font-medium">{app.student_name}</p>
                      {getStatusBadge(app.status)}
                    </div>
                    <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <GraduationCap className="h-3 w-3" />
                        {app.applying_for_class}
                      </span>
                      <span className="flex items-center gap-1">
                        <User className="h-3 w-3" />
                        {app.parent_name}
                      </span>
                      <span className="flex items-center gap-1">
                        <Phone className="h-3 w-3" />
                        {app.parent_phone}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {format(new Date(app.created_at), 'MMM d, yyyy')}
                      </span>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSelectedApp(app);
                      setAdminNotes(app.admin_notes || '');
                    }}
                  >
                    <Eye className="h-4 w-4 mr-1" />
                    View
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Application Detail Dialog */}
      <Dialog open={!!selectedApp} onOpenChange={() => setSelectedApp(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Application Details</DialogTitle>
          </DialogHeader>

          {selectedApp && (
            <div className="space-y-4">
              {/* Status */}
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                <span className="text-sm font-medium">Status</span>
                {getStatusBadge(selectedApp.status)}
              </div>

              {/* Student Info */}
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-muted-foreground">Student Information</h3>
                <div className="grid gap-2 text-sm">
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">Name:</span> {selectedApp.student_name}
                  </div>
                  {selectedApp.student_dob && (
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <span className="font-medium">DOB:</span> {format(new Date(selectedApp.student_dob), 'MMM d, yyyy')}
                    </div>
                  )}
                  {selectedApp.student_gender && (
                    <div className="flex items-center gap-2">
                      <User className="h-4 w-4 text-muted-foreground" />
                      <span className="font-medium">Gender:</span> {selectedApp.student_gender}
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <GraduationCap className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">Class:</span> {selectedApp.applying_for_class}
                  </div>
                  {selectedApp.previous_school && (
                    <div className="flex items-center gap-2">
                      <School className="h-4 w-4 text-muted-foreground" />
                      <span className="font-medium">Previous School:</span> {selectedApp.previous_school}
                    </div>
                  )}
                </div>
              </div>

              {/* Parent Info */}
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-muted-foreground">Parent/Guardian Information</h3>
                <div className="grid gap-2 text-sm">
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">Name:</span> {selectedApp.parent_name}
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">Phone:</span>
                    <a href={`tel:${selectedApp.parent_phone}`} className="text-primary hover:underline">
                      {selectedApp.parent_phone}
                    </a>
                  </div>
                  {selectedApp.parent_email && (
                    <div className="flex items-center gap-2">
                      <Mail className="h-4 w-4 text-muted-foreground" />
                      <span className="font-medium">Email:</span>
                      <a href={`mailto:${selectedApp.parent_email}`} className="text-primary hover:underline">
                        {selectedApp.parent_email}
                      </a>
                    </div>
                  )}
                  {selectedApp.parent_address && (
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-muted-foreground" />
                      <span className="font-medium">Address:</span> {selectedApp.parent_address}
                    </div>
                  )}
                </div>
              </div>

              {/* Reason */}
              {selectedApp.reason_for_joining && (
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-muted-foreground">Reason for Joining</h3>
                  <p className="text-sm">{selectedApp.reason_for_joining}</p>
                </div>
              )}

              {/* Admin Notes */}
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-muted-foreground">Admin Notes</h3>
                <Textarea
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder="Add notes about this application..."
                  rows={3}
                />
              </div>

              {/* Applied Date */}
              <p className="text-xs text-muted-foreground">
                Applied on {format(new Date(selectedApp.created_at), 'MMMM d, yyyy \'at\' h:mm a')}
              </p>

              {/* Action Buttons */}
              <div className="flex gap-2 pt-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => updateApplicationStatus(selectedApp.id, 'reviewed')}
                  disabled={updating || selectedApp.status === 'reviewed'}
                >
                  Mark Reviewed
                </Button>
                <Button
                  className="flex-1 bg-green-600 hover:bg-green-700"
                  onClick={() => updateApplicationStatus(selectedApp.id, 'accepted')}
                  disabled={updating}
                >
                  Accept
                </Button>
                <Button
                  variant="destructive"
                  className="flex-1"
                  onClick={() => updateApplicationStatus(selectedApp.id, 'rejected')}
                  disabled={updating}
                >
                  Reject
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
