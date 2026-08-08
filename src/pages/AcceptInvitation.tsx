import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import Navigation from '@/components/Navigation';

type Invitation = {
  invitation_id: string;
  status: string;
  expires_at: string;
  email: string | null;
  first_name: string | null;
  last_name: string | null;
  role: string;
  role_title: string | null;
  department: string | null;
  subjects: string[] | null;
  school_id: string;
  school_name: string;
  school_logo_url: string | null;
  school_district: string | null;
  invited_by_name: string | null;
};

export default function AcceptInvitation() {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [working, setWorking] = useState(false);

  useEffect(() => {
    const load = async () => {
      const [{ data }, session] = await Promise.all([
        (supabase as any).rpc('get_invitation_by_token', { _token: token }),
        supabase.auth.getSession(),
      ]);
      setInvitation((data?.[0] as Invitation) ?? null);
      setSignedIn(!!session.data.session?.user);
      setLoading(false);
    };
    void load();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => setSignedIn(!!s?.user));
    return () => subscription.unsubscribe();
  }, [token]);

  const respond = async (accept: boolean) => {
    setWorking(true);
    const { data, error } = await (supabase as any).rpc('respond_to_invitation', {
      _token: token,
      _accept: accept,
    });
    setWorking(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    if (data === 'accepted') {
      toast.success('Invitation accepted — you are now part of this school');
      navigate('/my-schools');
    } else {
      toast.success('Invitation rejected');
      setInvitation((prev) => (prev ? { ...prev, status: 'declined' } : prev));
    }
  };

  const goToAuth = () => {
    localStorage.setItem('post_login_redirect', `/invite/${token}`);
    navigate('/auth');
  };

  return (
    <div className="min-h-screen bg-background pb-24">
      <Navigation />
      <div className="container mx-auto max-w-lg px-4 py-8">
        {loading ? (
          <Skeleton className="h-64 w-full" />
        ) : !invitation ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-muted-foreground">
              This invitation link is not valid.
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader className="items-center text-center">
              {invitation.school_logo_url && (
                <img
                  src={invitation.school_logo_url}
                  alt={`${invitation.school_name} logo`}
                  className="mx-auto h-20 w-20 rounded-xl object-contain"
                />
              )}
              <CardTitle className="text-xl">{invitation.school_name}</CardTitle>
              <p className="text-sm text-muted-foreground">
                {invitation.school_district ? `${invitation.school_district} · ` : ''}invites you to join as a teacher
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1 rounded-lg border border-border p-3 text-sm">
                <p><span className="text-muted-foreground">Proposed role: </span>{invitation.role_title || 'Teacher'}</p>
                {invitation.department && (
                  <p><span className="text-muted-foreground">Department: </span>{invitation.department}</p>
                )}
                {invitation.invited_by_name && (
                  <p><span className="text-muted-foreground">Invited by: </span>{invitation.invited_by_name}</p>
                )}
                {invitation.email && (
                  <p><span className="text-muted-foreground">Sent to: </span>{invitation.email}</p>
                )}
                <p className="text-xs text-muted-foreground">
                  Expires {new Date(invitation.expires_at).toLocaleDateString()}
                </p>
              </div>

              {invitation.status !== 'pending' ? (
                <Badge variant="secondary" className="capitalize">{invitation.status}</Badge>
              ) : signedIn ? (
                <div className="flex gap-2">
                  <Button className="flex-1" onClick={() => respond(true)} disabled={working}>Accept</Button>
                  <Button className="flex-1" variant="outline" onClick={() => respond(false)} disabled={working}>Reject</Button>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    Sign in or create your own SOMA account to respond. You choose your own password — the school never sees it.
                  </p>
                  <Button className="w-full" onClick={goToAuth}>Sign in / Create account</Button>
                </div>
              )}

              <p className="text-[11px] text-muted-foreground">
                Accepting only adds an employment relationship. Your profile, followers and personal content stay yours.
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
