import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Shield, Ban, AlertTriangle, Flag, Trash2, Plus } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { fetchPublicProfiles } from "@/lib/public-profiles";

interface Restriction {
  id: string;
  school_id: string;
  user_id: string;
  user_type: string;
  restriction_type: string;
  reason: string | null;
  restricted_by: string;
  expires_at: string | null;
  is_active: boolean;
  created_at: string;
}

interface Report {
  id: string;
  school_id: string;
  reported_user_id: string;
  reported_by: string;
  reason: string;
  evidence: string | null;
  status: string;
  created_at: string;
}

const RESTRICTION_TYPES = [
  { value: 'block_upload', label: 'Block Uploading Resources' },
  { value: 'block_live', label: 'Block Going Live' },
  { value: 'block_comment', label: 'Block Commenting' },
  { value: 'block_download', label: 'Block Downloads' },
  { value: 'block_video', label: 'Block Video Uploads' },
  { value: 'full_suspension', label: 'Full Suspension' },
];

const RESTRICTION_COLORS: Record<string, string> = {
  block_upload: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
  block_live: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  block_comment: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
  block_download: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  block_video: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
  full_suspension: 'bg-red-200 text-red-800 dark:bg-red-900/50 dark:text-red-300',
};

interface SchoolDisciplineTabProps {
  schoolId: string;
}

export const SchoolDisciplineTab = ({ schoolId }: SchoolDisciplineTabProps) => {
  const [restrictions, setRestrictions] = useState<Restriction[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [learners, setLearners] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddRestriction, setShowAddRestriction] = useState(false);
  const [showAddReport, setShowAddReport] = useState(false);
  const [saving, setSaving] = useState(false);
  const [profiles, setProfiles] = useState<Record<string, string>>({});

  const [restrictionForm, setRestrictionForm] = useState({
    user_id: '', user_type: 'teacher', restriction_type: 'block_upload', reason: '', expires_at: '',
  });
  const [reportForm, setReportForm] = useState({
    reported_user_id: '', reason: '', evidence: '',
  });

  useEffect(() => { fetchAll(); }, [schoolId]);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [restrictionsRes, reportsRes, teachersRes, learnersRes] = await Promise.all([
        (supabase as any).from('school_member_restrictions').select('*').eq('school_id', schoolId).eq('is_active', true).order('created_at', { ascending: false }),
        (supabase as any).from('school_admin_reports').select('*').eq('school_id', schoolId).order('created_at', { ascending: false }),
        supabase.from('school_teachers').select('id, full_name, user_id').eq('school_id', schoolId),
        supabase.from('school_learners').select('id, full_name, user_id').eq('school_id', schoolId),
      ]);

      setRestrictions((restrictionsRes.data || []) as Restriction[]);
      setReports((reportsRes.data || []) as Report[]);
      setTeachers(teachersRes.data || []);
      setLearners(learnersRes.data || []);

      // Build profiles map
      const allUserIds = new Set<string>();
      (restrictionsRes.data || []).forEach((r: Restriction) => { allUserIds.add(r.user_id); allUserIds.add(r.restricted_by); });
      (reportsRes.data || []).forEach((r: Report) => { allUserIds.add(r.reported_user_id); allUserIds.add(r.reported_by); });

      const ids = [...allUserIds].filter(Boolean);
      if (ids.length > 0) {
        const { data: profileData } = await fetchPublicProfiles(ids);
        const map: Record<string, string> = {};
        (profileData || []).forEach(p => { map[p.id] = `${p.first_name} ${p.last_name}`; });
        // Also map from school_teachers/learners
        (teachersRes.data || []).forEach((t: any) => { if (t.user_id) map[t.user_id] = t.full_name; });
        (learnersRes.data || []).forEach((l: any) => { if (l.user_id) map[l.user_id] = l.full_name; });
        setProfiles(map);
      }
    } catch (err) {
      console.error('Error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddRestriction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restrictionForm.user_id || !restrictionForm.restriction_type) {
      toast.error('Please select a user and restriction type');
      return;
    }
    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { error } = await (supabase as any).from('school_member_restrictions').insert({
        school_id: schoolId,
        user_id: restrictionForm.user_id,
        user_type: restrictionForm.user_type,
        restriction_type: restrictionForm.restriction_type,
        reason: restrictionForm.reason || null,
        restricted_by: user.id,
        expires_at: restrictionForm.expires_at || null,
      });
      if (error) throw error;
      toast.success('Restriction applied');
      setShowAddRestriction(false);
      setRestrictionForm({ user_id: '', user_type: 'teacher', restriction_type: 'block_upload', reason: '', expires_at: '' });
      fetchAll();
    } catch (err) {
      toast.error('Failed to apply restriction');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveRestriction = async (id: string) => {
    if (!confirm('Remove this restriction?')) return;
    try {
      const { error } = await (supabase as any).from('school_member_restrictions').update({ is_active: false }).eq('id', id);
      if (error) throw error;
      toast.success('Restriction removed');
      fetchAll();
    } catch (err) {
      toast.error('Failed to remove restriction');
    }
  };

  const handleAddReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportForm.reported_user_id || !reportForm.reason) {
      toast.error('Please select a user and provide a reason');
      return;
    }
    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { error } = await (supabase as any).from('school_admin_reports').insert({
        school_id: schoolId,
        reported_user_id: reportForm.reported_user_id,
        reported_by: user.id,
        reason: reportForm.reason,
        evidence: reportForm.evidence || null,
      });
      if (error) throw error;
      toast.success('Report submitted to platform admin');
      setShowAddReport(false);
      setReportForm({ reported_user_id: '', reason: '', evidence: '' });
      fetchAll();
    } catch (err) {
      toast.error('Failed to submit report');
    } finally {
      setSaving(false);
    }
  };

  const getName = (id: string) => profiles[id] || 'Unknown';
  const userOptions = restrictionForm.user_type === 'teacher'
    ? teachers.filter(t => t.user_id).map(t => ({ id: t.user_id, name: t.full_name }))
    : learners.filter(l => l.user_id).map(l => ({ id: l.user_id, name: l.full_name }));
  const allMembers = [
    ...teachers.filter(t => t.user_id).map(t => ({ id: t.user_id, name: `${t.full_name} (Teacher)` })),
    ...learners.filter(l => l.user_id).map(l => ({ id: l.user_id, name: `${l.full_name} (Learner)` })),
  ];

  if (loading) return (<div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => (<div key={i} className="h-20 w-full rounded-md bg-muted animate-pulse" />))}</div>);

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      <div>
        <h2 className="text-lg font-semibold flex items-center gap-2"><Shield className="h-5 w-5" /> Discipline & Control</h2>
        <p className="text-sm text-muted-foreground">Manage member behavior with feature restrictions and reports</p>
      </div>

      <Tabs defaultValue="restrictions" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="restrictions" className="gap-1"><Ban className="h-4 w-4" />Restrictions ({restrictions.length})</TabsTrigger>
          <TabsTrigger value="reports" className="gap-1"><Flag className="h-4 w-4" />Reports ({reports.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="restrictions" className="space-y-4 mt-4">
          <div className="flex justify-end">
            <Dialog open={showAddRestriction} onOpenChange={setShowAddRestriction}>
              <DialogTrigger asChild>
                <Button size="sm"><Plus className="h-4 w-4 mr-1" />Add Restriction</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Apply Restriction</DialogTitle></DialogHeader>
                <form onSubmit={handleAddRestriction} className="space-y-4">
                  <div className="space-y-2">
                    <Label>User Type</Label>
                    <Select value={restrictionForm.user_type} onValueChange={(v) => setRestrictionForm(p => ({ ...p, user_type: v, user_id: '' }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="teacher">Teacher</SelectItem>
                        <SelectItem value="learner">Learner</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Select User *</Label>
                    <Select value={restrictionForm.user_id} onValueChange={(v) => setRestrictionForm(p => ({ ...p, user_id: v }))}>
                      <SelectTrigger><SelectValue placeholder="Choose a user" /></SelectTrigger>
                      <SelectContent>
                        {userOptions.map(u => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Restriction Type *</Label>
                    <Select value={restrictionForm.restriction_type} onValueChange={(v) => setRestrictionForm(p => ({ ...p, restriction_type: v }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {RESTRICTION_TYPES.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Reason</Label>
                    <Textarea value={restrictionForm.reason} onChange={(e) => setRestrictionForm(p => ({ ...p, reason: e.target.value }))} rows={2} />
                  </div>
                  <div className="space-y-2">
                    <Label>Expires At (optional)</Label>
                    <Input type="datetime-local" value={restrictionForm.expires_at} onChange={(e) => setRestrictionForm(p => ({ ...p, expires_at: e.target.value }))} />
                  </div>
                  <Button type="submit" disabled={saving} className="w-full">{saving ? 'Applying...' : 'Apply Restriction'}</Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>

          {restrictions.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                <Shield className="h-12 w-12 mx-auto mb-3 opacity-40" />
                <p className="font-medium">No active restrictions</p>
                <p className="text-sm mt-1">All members have full access to school features.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {restrictions.map((r) => {
                const typeLabel = RESTRICTION_TYPES.find(t => t.value === r.restriction_type)?.label || r.restriction_type;
                const colorClass = RESTRICTION_COLORS[r.restriction_type] || '';
                return (
                  <Card key={r.id}>
                    <CardContent className="p-3 flex items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">{getName(r.user_id)}</p>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <Badge className={`text-xs ${colorClass}`}>{typeLabel}</Badge>
                          <Badge variant="outline" className="text-xs capitalize">{r.user_type}</Badge>
                          {r.expires_at && (
                            <span className="text-xs text-muted-foreground">Expires: {format(new Date(r.expires_at), 'MMM d, yyyy')}</span>
                          )}
                        </div>
                        {r.reason && <p className="text-xs text-muted-foreground mt-1">{r.reason}</p>}
                      </div>
                      <Button variant="ghost" size="icon" onClick={() => handleRemoveRestriction(r.id)} className="text-destructive hover:text-destructive shrink-0">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="reports" className="space-y-4 mt-4">
          <div className="flex justify-end">
            <Dialog open={showAddReport} onOpenChange={setShowAddReport}>
              <DialogTrigger asChild>
                <Button size="sm" variant="destructive"><Flag className="h-4 w-4 mr-1" />Report to Admin</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Report User to Platform Admin</DialogTitle></DialogHeader>
                <form onSubmit={handleAddReport} className="space-y-4">
                  <div className="space-y-2">
                    <Label>Select User *</Label>
                    <Select value={reportForm.reported_user_id} onValueChange={(v) => setReportForm(p => ({ ...p, reported_user_id: v }))}>
                      <SelectTrigger><SelectValue placeholder="Choose a user" /></SelectTrigger>
                      <SelectContent>
                        {allMembers.map(u => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Reason *</Label>
                    <Textarea value={reportForm.reason} onChange={(e) => setReportForm(p => ({ ...p, reason: e.target.value }))} rows={3} required />
                  </div>
                  <div className="space-y-2">
                    <Label>Evidence (activity logs, screenshots, etc.)</Label>
                    <Textarea value={reportForm.evidence} onChange={(e) => setReportForm(p => ({ ...p, evidence: e.target.value }))} rows={2} />
                  </div>
                  <Button type="submit" disabled={saving} variant="destructive" className="w-full">{saving ? 'Submitting...' : 'Submit Report'}</Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>

          {reports.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                <Flag className="h-12 w-12 mx-auto mb-3 opacity-40" />
                <p className="font-medium">No reports submitted</p>
                <p className="text-sm mt-1">Use reports for serious behavior issues that need platform admin attention.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {reports.map((r) => (
                <Card key={r.id}>
                  <CardContent className="p-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-sm font-medium">Report against {getName(r.reported_user_id)}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">By {getName(r.reported_by)} • {format(new Date(r.created_at), 'MMM d, yyyy')}</p>
                        <p className="text-sm mt-1">{r.reason}</p>
                      </div>
                      <Badge variant={r.status === 'pending' ? 'secondary' : r.status === 'actioned' ? 'destructive' : 'outline'} className="text-xs capitalize shrink-0">
                        {r.status}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};
