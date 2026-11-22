import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import Navigation from '@/components/Navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { BookOpen } from 'lucide-react';
import { canOpenSchool, relationshipLabel, statusLabel, modeLabel } from '@/lib/learner-enrollment';

type Invitation = {
  invitation_id: string;
  token: string;
  role_title: string | null;
  department: string | null;
  expires_at: string;
  school_id: string;
  school_name: string;
  school_logo_url: string | null;
  school_district: string | null;
};

type Employment = {
  employment_id: string;
  school_id: string;
  school_name: string;
  school_slug: string | null;
  school_logo_url: string | null;
  status: string;
  role_title: string | null;
  department: string | null;
  subjects: string[] | null;
  started_at: string | null;
  ended_at: string | null;
};

type Enrollment = {
  enrollment_id: string;
  school_id: string;
  school_name: string;
  school_slug: string | null;
  school_logo_url: string | null;
  status: string;
  learner_uid: string | null;
  class_name: string | null;
  level: string | null;
  stream: string | null;
  requested_at: string | null;
  approved_at: string | null;
  ended_at: string | null;
  rejection_reason: string | null;
  learning_mode?: string | null;
  requested_mode?: string | null;
  mode_started_at?: string | null;
};

const badgeVariant = (status: string) =>
  status === 'active' ? 'default' : status === 'suspended' ? 'secondary' : 'outline';

export default function MySchools() {
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [employments, setEmployments] = useState<Employment[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<string | null>(null);
  const [changing, setChanging] = useState<{ e: Enrollment; to: 'online' | 'physical' } | null>(null);
  const [leaveChoice, setLeaveChoice] = useState<'online' | 'leave'>('online');
  const [changeNote, setChangeNote] = useState('');
  /** token → why this account can't accept that invitation. */
  const [blocked, setBlocked] = useState<Record<string, string>>({});
  const navigate = useNavigate();

  const load = useCallback(async () => {
    const [inv, emp, enr] = await Promise.all([
      (supabase as any).rpc('my_school_invitations'),
      (supabase as any).rpc('my_school_employments'),
      (supabase as any).rpc('my_school_enrollments'),
    ]);
    const pending = (inv.data || []) as Invitation[];
    setInvitations(pending);
    const reasons = await Promise.all(
      pending.map((i) => (supabase as any).rpc('my_invitation_eligibility', { _token: i.token })),
    );
    const map: Record<string, string> = {};
    reasons.forEach((r: any, idx: number) => {
      if (r?.data) map[pending[idx].token] = r.data as string;
    });
    setBlocked(map);
    setEmployments((emp.data || []) as Employment[]);
    setEnrollments((enr.data || []) as Enrollment[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);


  const respond = async (token: string, accept: boolean) => {
    setWorking(token);
    const { error } = await (supabase as any).rpc('respond_to_invitation', { _token: token, _accept: accept });
    setWorking(null);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(accept ? 'Invitation accepted' : 'Invitation rejected');
    void load();
  };

  /** Open the dashboard matching this user's role in the selected school. */
  const openTeacherDashboard = (schoolId: string) => {
    navigate(`/teacher-dashboard?school_id=${encodeURIComponent(schoolId)}`);
  };

  const openLearnerDashboard = (schoolId: string) => {
    navigate(`/learner-portal?school_id=${encodeURIComponent(schoolId)}`);
  };

  const leaveSchool = async (enrollmentId: string) => {
    setWorking(enrollmentId);
    const { error } = await (supabase as any).rpc('set_learner_enrollment_status', {
      _enrollment_id: enrollmentId,
      _status: 'left',
    });
    setWorking(null);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success('You left the school. Your SOMA account is unchanged.');
    void load();
  };


  /** Learner-initiated: leave physical attendance (optionally continue online) or ask to become physical. */
  const submitChange = async () => {
    if (!changing) return;
    const { e, to } = changing;
    if (to === 'online' && leaveChoice === 'leave') {
      setChanging(null);
      await leaveSchool(e.enrollment_id);
      return;
    }
    setWorking(e.enrollment_id);
    const { error } = await (supabase as any).rpc('request_enrollment_mode_change', {
      _enrollment_id: e.enrollment_id,
      _mode: to,
      _note: changeNote.trim() || null,
    });
    setWorking(null);
    if (error) { toast.error(error.message); return; }
    toast.success(to === 'online'
      ? `Request sent. ${e.school_name} will confirm your online enrollment.`
      : `Request sent. ${e.school_name} will verify your physical admission.`);
    setChanging(null);
    setChangeNote('');
    void load();
  };

  const currentEnrollments = enrollments.filter((e) => ['active', 'suspended', 'pending_request', 'pending_invite'].includes(e.status));
  const pastEnrollments = enrollments.filter((e) => ['ended', 'left', 'graduated', 'rejected'].includes(e.status));

  const active = employments.filter((e) => ['active', 'suspended', 'pending', 'pending_invite'].includes(e.status));
  const history = employments.filter((e) => !['active', 'suspended', 'pending', 'pending_invite'].includes(e.status));

  return (
    <div className="min-h-screen bg-background pb-24">
      <Navigation />
      <div className="container mx-auto max-w-3xl space-y-6 px-4 py-6">
        <div>
          <h1 className="text-2xl font-bold">My Schools</h1>
          <p className="text-sm text-muted-foreground">
            Your school invitations and employments. Your profile, followers and personal content are always yours.
          </p>
        </div>

        {loading ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          <>
            <Card>
              <CardHeader><CardTitle className="text-base">Pending invitations</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {invitations.length === 0 && (
                  <p className="text-sm text-muted-foreground">No pending invitations.</p>
                )}
                {invitations.map((inv) => (
                  <div key={inv.invitation_id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-3">
                    {inv.school_logo_url ? (
                      <img src={inv.school_logo_url} alt={`${inv.school_name} logo`} className="h-10 w-10 rounded-md object-contain" />
                    ) : (
                      <div className="h-10 w-10 rounded-md bg-muted" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{inv.school_name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {[inv.role_title || 'Teacher', inv.department, inv.school_district].filter(Boolean).join(' · ')}
                      </p>
                      {blocked[inv.token] && (
                        <p role="alert" className="mt-1 text-xs text-destructive">{blocked[inv.token]}</p>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" disabled={working === inv.token || !!blocked[inv.token]} onClick={() => respond(inv.token, true)}>Accept</Button>
                      <Button size="sm" variant="outline" disabled={working === inv.token} onClick={() => respond(inv.token, false)}>Reject</Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {enrollments.length > 0 && (
              <Card>
                <CardHeader><CardTitle className="text-base">My Learning</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10">
                      <BookOpen className="h-5 w-5 text-primary" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">Personal Learning</p>
                      <p className="truncate text-xs text-muted-foreground">Your own library, videos, courses and AI Tutor</p>
                    </div>
                    <Button size="sm" onClick={() => navigate('/')}>Open</Button>
                  </div>
                  {currentEnrollments.map((e) => (
                    <div key={e.enrollment_id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-3">
                      {e.school_logo_url ? (
                        <img src={e.school_logo_url} alt="" className="h-10 w-10 shrink-0 rounded-md object-contain" />
                      ) : (
                        <div className="h-10 w-10 shrink-0 rounded-md bg-muted" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{e.school_name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {relationshipLabel(e)}{e.stream ? ` · ${e.stream}` : ''}
                        </p>
                        {e.status !== 'active' || e.requested_mode ? (
                          <p className="truncate text-xs text-muted-foreground">{statusLabel(e)}</p>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {e.status === 'active' && !e.requested_mode && (
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={working === e.enrollment_id}
                            onClick={() => {
                              setChanging({ e, to: e.learning_mode === 'online' ? 'physical' : 'online' });
                              setLeaveChoice('online');
                              setChangeNote('');
                            }}
                          >
                            {e.learning_mode === 'online' ? 'Join physically' : 'Leave physically'}
                          </Button>
                        )}
                        {e.learning_mode === 'online' && ['active', 'suspended'].includes(e.status) && (
                          <Button size="sm" variant="outline" disabled={working === e.enrollment_id} onClick={() => leaveSchool(e.enrollment_id)}>
                            Leave
                          </Button>
                        )}
                        {canOpenSchool(e) && (
                          <Button size="sm" onClick={() => openLearnerDashboard(e.school_id)}>Open</Button>
                        )}
                      </div>
                    </div>
                  ))}
                  {pastEnrollments.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Past schools</p>
                      {pastEnrollments.map((e) => (
                        <div key={e.enrollment_id} className="flex flex-wrap items-center gap-2 rounded-md border border-border p-2 text-sm">
                          <span className="min-w-0 flex-1 truncate">{e.school_name}</span>
                          <span className="text-xs text-muted-foreground">{modeLabel(e.learning_mode)}</span>
                          <Badge variant="outline" className="text-[10px]">{statusLabel(e)}</Badge>
                          {e.rejection_reason && <span className="w-full truncate text-xs text-destructive">{e.rejection_reason}</span>}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            <Dialog open={!!changing} onOpenChange={(o) => { if (!o) setChanging(null); }}>
              <DialogContent className="max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-1.5rem)] max-w-md overflow-y-auto rounded-lg p-4 sm:p-6">
                <DialogHeader className="pr-6 text-left">
                  <DialogTitle className="text-base">
                    {changing?.to === 'online' ? `Leaving ${changing?.e.school_name}` : `Become a Physical Learner`}
                  </DialogTitle>
                  <DialogDescription>
                    Your SOMA account and history stay the same whatever the school decides.
                  </DialogDescription>
                </DialogHeader>
                {changing?.to === 'online' ? (
                  <div className="grid gap-2" role="radiogroup" aria-label="What happens next">
                    {([
                      ['online', 'Continue as an Online Learner', 'Your physical enrollment ends now. The school confirms your online access.'],
                      ['leave', 'Leave this school completely', 'Your access to this school ends.'],
                    ] as const).map(([value, title, hint]) => (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={leaveChoice === value}
                        onClick={() => setLeaveChoice(value)}
                        className={`rounded-lg border p-3 text-left text-sm ${leaveChoice === value ? 'border-primary bg-primary/10' : 'border-border hover:bg-accent'}`}
                      >
                        <span className="block font-semibold">{title}</span>
                        <span className="block text-xs text-muted-foreground">{hint}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    You keep online access while {changing?.e.school_name} verifies your physical admission.
                  </p>
                )}
                {!(changing?.to === 'online' && leaveChoice === 'leave') && (
                  <Textarea
                    rows={2}
                    value={changeNote}
                    onChange={(ev) => setChangeNote(ev.target.value)}
                    placeholder={changing?.to === 'online' ? 'Message to the school (optional)' : 'e.g. Admission number or class you joined'}
                  />
                )}
                <DialogFooter className="gap-2 sm:gap-0">
                  <Button variant="outline" onClick={() => setChanging(null)}>Cancel</Button>
                  <Button
                    disabled={!!working}
                    variant={changing?.to === 'online' && leaveChoice === 'leave' ? 'destructive' : 'default'}
                    onClick={submitChange}
                  >
                    {changing?.to === 'online' && leaveChoice === 'leave' ? 'Leave school' : 'Send request'}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            <Card>
              <CardHeader><CardTitle className="text-base">Current schools</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {active.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    You are an independent teacher — you don't belong to any school yet.
                  </p>
                )}
                {active.map((e) => (
                  <div key={e.employment_id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{e.school_name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {[e.role_title || 'Teacher', e.department].filter(Boolean).join(' · ')}
                        {e.started_at ? ` · since ${new Date(e.started_at).toLocaleDateString()}` : ''}
                      </p>
                    </div>
                    <Badge variant={badgeVariant(e.status)} className="text-[10px] capitalize">{e.status.replace('_', ' ')}</Badge>
                    {e.school_slug && (
                      <Button asChild size="sm" variant="ghost">
                        <Link to={`/schools/${e.school_slug}`}>View</Link>
                      </Button>
                    )}
                    {e.status === 'active' && (
                      <Button size="sm" onClick={() => openTeacherDashboard(e.school_id)}>Open</Button>
                    )}
                  </div>
                ))}

              </CardContent>
            </Card>

            {history.length > 0 && (
              <Card>
                <CardHeader><CardTitle className="text-base">Employment history</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                  {history.map((e) => (
                    <div key={e.employment_id} className="flex flex-wrap items-center gap-2 rounded-md border border-border p-2 text-sm">
                      <span className="min-w-0 flex-1 truncate">{e.school_name}</span>
                      <span className="text-xs text-muted-foreground">
                        {e.started_at ? new Date(e.started_at).toLocaleDateString() : '—'} →{' '}
                        {e.ended_at ? new Date(e.ended_at).toLocaleDateString() : '—'}
                      </span>
                      <Badge variant="outline" className="text-[10px] capitalize">{e.status}</Badge>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    </div>
  );
}
