import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { EDUCATION_LEVELS } from '@/lib/constants';
import { invitationUrl } from '@/lib/site-url';
import { sendVerificationCode, setPendingVerificationEmail } from '@/lib/email-verification';
import { setRedirectAfterLogin } from '@/hooks/useRoutepersistence';
import { toast } from 'sonner';
import { X, Check, UserRound, Building2, Mail, CalendarDays, ShieldCheck } from 'lucide-react';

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

const EXPIRED_MESSAGE =
  'This invitation has expired or has already been used. Please request a new invitation.';

export default function AcceptInvitation() {
  const { token: tokenParam = '' } = useParams();
  const [searchParams] = useSearchParams();
  const token = tokenParam || searchParams.get('token') || '';
  const navigate = useNavigate();
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [working, setWorking] = useState(false);
  /** Stage 1 = invitation modal, Stage 2 = complete registration / set password. */
  const [stage, setStage] = useState<'invitation' | 'register' | 'done'>('invitation');

  // Account-completion form (for invited people without a SOMA account yet)
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  /** Why the signed-in account may not accept (rules are re-checked server-side on accept). */
  const [blockedReason, setBlockedReason] = useState<string | null>(null);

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

  useEffect(() => {
    if (!signedIn || !token) {
      setBlockedReason(null);
      return;
    }
    let cancelled = false;
    void (supabase as any)
      .rpc('my_invitation_eligibility', { _token: token })
      .then(({ data }: { data: string | null }) => {
        if (!cancelled) setBlockedReason(data || null);
      });
    return () => {
      cancelled = true;
    };
  }, [signedIn, token]);

  const acceptNow = async () => {
    const { data, error } = await (supabase as any).rpc('respond_to_invitation', {
      _token: token,
      _accept: true,
    });
    if (error) throw new Error(error.message);
    return data as string;
  };

  /** Reject works for signed-in AND not-yet-registered invitees (validated server-side). */
  const reject = async () => {
    setWorking(true);
    const rpc = signedIn
      ? (supabase as any).rpc('respond_to_invitation', { _token: token, _accept: false })
      : (supabase as any).rpc('decline_invitation_by_token', { _token: token });
    const { error } = await rpc;
    setWorking(false);
    if (error) return toast.error(error.message);
    toast.success('Invitation rejected');
    setInvitation((prev) => (prev ? { ...prev, status: 'declined' } : prev));
    navigate('/login', { replace: true });
  };

  /** Signed-in user accepting: membership is created immediately, server-side. */
  const acceptAsSignedInUser = async () => {
    setWorking(true);
    try {
      await (supabase as any).rpc('apply_invitation_identity', { _token: token });
      await acceptNow();
      toast.success('Invitation accepted — you are now part of this school');
      navigate('/my-schools');
    } catch (e: any) {
      setBlockedReason(e.message);
      toast.error(e.message);
    } finally {
      setWorking(false);
    }
  };

  /** Invited person creates their OWN password, then the membership is created. */
  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invitation) return;
    if (password.length < 8) return toast.error('Password must be at least 8 characters');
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
        // Email confirmation required: the invitation stays pending (role +
        // education level are preserved server-side) while the invitee enters
        // the 6-digit code we email them. The password is never stored anywhere.
        setRedirectAfterLogin(`/invite/${token}`);
        const target = email.trim().toLowerCase();
        setPendingVerificationEmail(target);
        const res = await sendVerificationCode(target);
        setStage('done');
        if (res.ok) {
          toast.success('Registration complete! Enter the verification code we emailed you.');
          setTimeout(() => navigate(`/verify-email?email=${encodeURIComponent(target)}`, { replace: true }), 800);
        } else {
          toast.error(
            res.reason === 'rate_limited'
              ? 'Too many codes requested. Please wait a while and resend.'
              : 'Your account was created, but the verification email could not be sent. Please resend it.',
          );
          navigate(`/verify-email?email=${encodeURIComponent(target)}`, { replace: true });
        }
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
      if (/already registered|already exists|User already/i.test(msg)) {
        // An incomplete Auth account already exists for this invitation.
        // Continue THAT account instead of creating a duplicate: try the
        // password the user just typed, otherwise guide them to recovery.
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (!signInError) {
          try {
            await (supabase as any).rpc('apply_invitation_identity', { _token: token });
            await acceptNow();
          } catch (applyErr: any) {
            toast.error(applyErr.message);
            return;
          }
          toast.success(`Welcome back — you are now part of ${invitation.school_name}`);
          navigate('/my-schools');
          return;
        }

        if (/email not confirmed/i.test(signInError.message)) {
          setRedirectAfterLogin(`/invite/${token}`);
          const target = email.trim().toLowerCase();
          setPendingVerificationEmail(target);
          const res = await sendVerificationCode(target);
          setStage('done');
          if (res.ok) {
            toast.success('Your account already exists. We sent a new verification code to your email.');
          } else {
            toast.error('We could not send the verification code. Please resend it on the next screen.');
          }
          setTimeout(() => navigate(`/verify-email?email=${encodeURIComponent(target)}`, { replace: true }), 800);
          return;
        }


        setRedirectAfterLogin(`/invite/${token}`);
        toast.error('An account already exists for this email. Please sign in (or reset your password) to accept.');
        navigate(`/login?email=${encodeURIComponent(email.trim())}`);
      } else {
        toast.error(msg);
      }
    } finally {
      setWorking(false);
    }
  };

  const goToAuth = () => {
    setRedirectAfterLogin(`/invite/${token}`);
    navigate(`/login${invitation?.email ? `?email=${encodeURIComponent(invitation.email)}` : ''}`);
  };

  const roleLabel = invitation?.role === 'learner' ? 'Learner' : 'Teacher';
  const isUsable = invitation?.status === 'pending';
  const isRegistering = stage === 'register';

  const InfoRow = ({ icon: Icon, label, value }: { icon: any; label: string; value: string }) => (
    <p className="flex items-center gap-2 text-[13px]">
      <Icon className="h-3.5 w-3.5 shrink-0 text-primary" />
      <span className="text-muted-foreground">{label}:</span>
      <span className="font-semibold text-foreground break-all">{value}</span>
    </p>
  );

  return (
    // Focused modal workflow: the app stays visible behind a dimmed, blurred
    // overlay but nothing behind it can be clicked or focused.
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-background/70 backdrop-blur-sm">
      <div className="flex min-h-full items-center justify-center p-4">
        {loading ? (
          <Skeleton className="h-64 w-full max-w-lg rounded-2xl" />
        ) : !invitation ? (
          <Card className="w-full max-w-lg rounded-2xl shadow-2xl">
            <CardContent className="p-8 text-center text-sm text-muted-foreground">
              This invitation link is not valid.
            </CardContent>
          </Card>
        ) : (
          <Card className="relative w-full max-w-lg rounded-2xl border-border/60 shadow-2xl">
            <button
              type="button"
              aria-label="Close invitation"
              onClick={() => navigate('/', { replace: true })}
              className="absolute right-3 top-3 rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>

            <CardHeader className={isRegistering ? 'flex-row items-center gap-3 space-y-0 pb-3 text-left' : 'items-center pb-3 text-center'}>
              {invitation.school_logo_url && (
                <img
                  src={invitation.school_logo_url}
                  alt={`${invitation.school_name} logo`}
                  className={isRegistering ? 'h-12 w-12 rounded-full object-contain' : 'mx-auto h-16 w-16 rounded-full object-contain'}
                />
              )}
              <div className={isRegistering ? 'min-w-0' : ''}>
                <CardTitle className={isRegistering ? 'text-lg' : 'text-2xl'}>{invitation.school_name}</CardTitle>
                <p className="text-sm text-muted-foreground">
                  {invitation.school_district ? `${invitation.school_district} · ` : ''}invites you to join as a{' '}
                  {roleLabel.toLowerCase()}
                </p>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5 rounded-xl bg-muted/50 p-3">
                <InfoRow icon={UserRound} label="Proposed role" value={invitation.role_title || roleLabel} />
                {invitation.department && (
                  <InfoRow icon={Building2} label="Department" value={invitation.department} />
                )}
                {invitation.invited_by_name && (
                  <InfoRow icon={UserRound} label="Invited by" value={invitation.invited_by_name} />
                )}
                {invitation.email && <InfoRow icon={Mail} label="Sent to" value={invitation.email} />}
                <InfoRow
                  icon={CalendarDays}
                  label="Expires"
                  value={new Date(invitation.expires_at).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                />
              </div>

              {!isUsable ? (
                <div className="space-y-2">
                  <Badge variant="secondary" className="capitalize">{invitation.status}</Badge>
                  <p className="text-sm text-muted-foreground">{EXPIRED_MESSAGE}</p>
                </div>
              ) : stage === 'done' ? (
                <div className="rounded-lg border border-border bg-muted/40 p-4 text-sm">
                  Registration complete! A confirmation link has been sent to your email. Please confirm
                  your email, then log in.
                </div>
              ) : signedIn && blockedReason ? (
                <div className="space-y-3">
                  <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">
                    <p className="font-semibold text-destructive">This account can't accept this invitation</p>
                    <p className="mt-1 text-foreground">{blockedReason}</p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Your account and its role stay the same. You can reject the invitation, or ask the school to invite a different account.
                    </p>
                  </div>
                  <Button className="w-full" variant="outline" onClick={reject} disabled={working}>Reject invitation</Button>
                </div>
              ) : signedIn ? (
                <div className="flex gap-2">
                  <Button className="flex-1" onClick={acceptAsSignedInUser} disabled={working}>Accept</Button>
                  <Button className="flex-1" variant="outline" onClick={reject} disabled={working}>Reject</Button>
                </div>
              ) : stage === 'invitation' ? (
                <div className="space-y-3">
                  <div className="flex gap-3">
                    <Button className="flex-1" onClick={() => setStage('register')} disabled={working}>
                      <Check className="mr-1.5 h-4 w-4" /> Accept invitation
                    </Button>
                    <Button className="flex-1" variant="outline" onClick={reject} disabled={working}>
                      <X className="mr-1.5 h-4 w-4" /> Reject
                    </Button>
                  </div>
                  <p className="text-center text-xs text-muted-foreground">or</p>
                  <button type="button" onClick={goToAuth} className="w-full text-xs font-medium text-primary hover:underline">
                    Already have a SOMA account? Sign in to accept →
                  </button>
                </div>

              ) : (
                <form onSubmit={handleCreateAccount} className="space-y-3">
                  <div>
                    <h3 className="text-base font-semibold">Complete Registration</h3>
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
                        {invitation.account_role ?? roleLabel}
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
                    <PasswordInput id="inv-pass" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="inv-pass2">Confirm Password</Label>
                    <PasswordInput id="inv-pass2" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required minLength={8} />
                  </div>

                  <Button type="submit" className="w-full" disabled={working}>
                    {working ? 'Creating account…' : 'Create Account'}
                  </Button>
                  <button type="button" onClick={() => setStage('invitation')} className="w-full text-xs text-muted-foreground underline">
                    Back
                  </button>
                </form>
              )}

              <div className="flex items-start gap-2 rounded-xl bg-muted/50 p-3 text-[11px] text-muted-foreground">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                <span>Accepting only adds a school relationship. Your profile, followers and personal content stay yours.</span>
              </div>

            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
