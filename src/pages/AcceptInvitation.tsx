import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { EDUCATION_LEVELS } from '@/lib/constants';
import { invitationUrl } from '@/lib/site-url';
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
  /** SOMA KONNECT account role determined by the invitation (never user-chosen). */
  account_role: string | null;
  /** Education level inherited from the inviter (never user-chosen). */
  education_level: string | null;
};

export default function AcceptInvitation() {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [working, setWorking] = useState(false);

  // Account-completion form (for invited people without a SOMA account yet)
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    const load = async () => {
      const [{ data }, session] = await Promise.all([
        (supabase as any).rpc('get_invitation_by_token', { _token: token }),
        supabase.auth.getSession(),
      ]);
      const inv = (data?.[0] as Invitation) ?? null;
      setInvitation(inv);
      setFirstName(inv?.first_name ?? '');
      setLastName(inv?.last_name ?? '');
      setEmail(inv?.email ?? '');
      setSignedIn(!!session.data.session?.user);
      setLoading(false);
    };
    void load();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => setSignedIn(!!s?.user));
    return () => subscription.unsubscribe();
  }, [token]);

  const acceptNow = async () => {
    const { data, error } = await (supabase as any).rpc('respond_to_invitation', {
      _token: token,
      _accept: true,
    });
    if (error) throw new Error(error.message);
    return data as string;
  };

  const respond = async (accept: boolean) => {
    setWorking(true);
    if (!accept) {
      const { error } = await (supabase as any).rpc('respond_to_invitation', { _token: token, _accept: false });
      setWorking(false);
      if (error) return toast.error(error.message);
      toast.success('Invitation rejected');
      setInvitation((prev) => (prev ? { ...prev, status: 'declined' } : prev));
      return;
    }
    try {
      await (supabase as any).rpc('apply_invitation_identity', { _token: token });
      await acceptNow();
      toast.success('Invitation accepted — you are now part of this school');
      navigate('/my-schools');
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setWorking(false);
    }
  };

  /** Invited person creates their OWN password, then the membership is created. */
  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invitation) return;
    if (password.length < 6) return toast.error('Password must be at least 6 characters');
    if (password !== confirmPassword) return toast.error('Passwords do not match');

    setWorking(true);
    try {
      // Role + level come from the invitation record only.
      const accountType = invitation.account_role ?? (invitation.role === 'learner' ? 'learner' : 'teacher');
      const level = invitation.education_level ?? undefined;
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            first_name: firstName,
            last_name: lastName,
            education_level: level,
            account_type: accountType,
          },
          emailRedirectTo: invitationUrl(token),
        },
      });
      if (error) throw error;

      if (!data.session) {
        toast.success('Account created! Verify your email, then reopen this invitation link to join the school.');
        return;
      }

      // The backend derives role + level from the invitation itself.
      const { data: applied } = await (supabase as any).rpc('apply_invitation_identity', { _token: token });
      const resolvedLevel = (applied?.education_level as string | undefined) ?? level;
      if (resolvedLevel) {
        try { localStorage.setItem('soma_education_level', resolvedLevel); } catch {}
      }

      await acceptNow();
      toast.success(`Account created — welcome to ${invitation.school_name}`);
      navigate('/my-schools');
    } catch (err: any) {
      const msg = String(err?.message || 'Could not complete your account');
      if (/already registered|already exists/i.test(msg)) {
        toast.error('This email already has a SOMA account. Please sign in to accept the invitation.');
      } else {
        toast.error(msg);
      }
    } finally {
      setWorking(false);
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
                {invitation.school_district ? `${invitation.school_district} · ` : ''}invites you to join as a{' '}
                {invitation.role === 'learner' ? 'learner' : 'teacher'}
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1 rounded-lg border border-border p-3 text-sm">
                <p><span className="text-muted-foreground">Proposed role: </span>{invitation.role_title || (invitation.role === 'learner' ? 'Learner' : 'Teacher')}</p>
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
                <form onSubmit={handleCreateAccount} className="space-y-3">
                  <div>
                    <h3 className="text-base font-semibold">Complete Your SOMA Account</h3>
                    <p className="text-xs text-muted-foreground">
                      You choose your own password — the school never sees it.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="inv-first">First Name</Label>
                      <Input id="inv-first" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="inv-last">Last Name</Label>
                      <Input id="inv-last" value={lastName} onChange={(e) => setLastName(e.target.value)} />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="inv-email">Email</Label>
                    <Input
                      id="inv-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      readOnly={!!invitation.email}
                      className={invitation.email ? 'bg-muted' : undefined}
                    />
                  </div>

                  <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm">
                    <p>
                      <span className="text-muted-foreground">You have been invited as: </span>
                      <span className="font-medium capitalize">
                        {invitation.account_role ?? (invitation.role === 'learner' ? 'Learner' : 'Teacher')}
                      </span>
                    </p>
                    <p>
                      <span className="text-muted-foreground">Education level: </span>
                      <span className="font-medium">
                        {EDUCATION_LEVELS.find((l: any) => l.id === invitation.education_level)?.name
                          ?? invitation.education_level
                          ?? 'Set by your school'}
                      </span>
                    </p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      These are set by your invitation and cannot be changed here.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="inv-pass">Password</Label>
                    <Input id="inv-pass" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="inv-pass2">Confirm Password</Label>
                    <Input id="inv-pass2" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required minLength={6} />
                  </div>

                  <Button type="submit" className="w-full" disabled={working}>
                    {working ? 'Creating account…' : 'Create Account & Join School'}
                  </Button>
                  <button type="button" onClick={goToAuth} className="w-full text-xs text-muted-foreground underline">
                    Already have a SOMA account? Sign in to accept
                  </button>
                </form>
              )}

              <p className="text-[11px] text-muted-foreground">
                Accepting only adds a school relationship. Your profile, followers and personal content stay yours.
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
