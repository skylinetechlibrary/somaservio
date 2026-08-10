import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import Navigation from '@/components/Navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';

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
};

const badgeVariant = (status: string) =>
  status === 'active' ? 'default' : status === 'suspended' ? 'secondary' : 'outline';

export default function MySchools() {
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [employments, setEmployments] = useState<Employment[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<string | null>(null);
  const navigate = useNavigate();

  const load = useCallback(async () => {
    const [inv, emp, enr] = await Promise.all([
      (supabase as any).rpc('my_school_invitations'),
      (supabase as any).rpc('my_school_employments'),
      (supabase as any).rpc('my_school_enrollments'),
    ]);
    setInvitations((inv.data || []) as Invitation[]);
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
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" disabled={working === inv.token} onClick={() => respond(inv.token, true)}>Accept</Button>
                      <Button size="sm" variant="outline" disabled={working === inv.token} onClick={() => respond(inv.token, false)}>Reject</Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {enrollments.length > 0 && (
              <Card>
                <CardHeader><CardTitle className="text-base">My enrollments</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {enrollments.map((e) => (
                    <div key={e.enrollment_id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{e.school_name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {[e.class_name, e.level, e.stream, e.learner_uid].filter(Boolean).join(' · ') ||
                            (e.status === 'pending_request' ? 'Awaiting school approval' : 'No class assigned yet')}
                        </p>
                        {e.rejection_reason && (
                          <p className="truncate text-xs text-destructive">{e.rejection_reason}</p>
                        )}
                      </div>
                      <Badge variant={badgeVariant(e.status)} className="text-[10px] capitalize">
                        {e.status.replace('_', ' ')}
                      </Badge>
                      {e.school_slug && (
                        <Button asChild size="sm" variant="ghost">
                          <Link to={`/schools/${e.school_slug}`}>View</Link>
                        </Button>
                      )}
                      {['active', 'suspended'].includes(e.status) && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={working === e.enrollment_id}
                          onClick={() => leaveSchool(e.enrollment_id)}
                        >
                          Leave
                        </Button>
                      )}
                      {e.status === 'active' && (
                        <Button size="sm" onClick={() => openLearnerDashboard(e.school_id)}>Open</Button>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}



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
