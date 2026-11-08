import { useCallback, useEffect, useState } from 'react';
import { invitationUrl } from "@/lib/site-url";
import { sendInvitationEmail } from "@/lib/invitation-email";
import { Link2, Loader2, Mail, MessageCircle, Plus, Search, UserCheck } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useSchoolClassOptions } from '@/hooks/useSchoolClassOptions';
import { useLivePeopleSearch } from '@/hooks/useLivePeopleSearch';
import { LIVE_SEARCH_MIN_CHARS } from '@/lib/live-people-search';
import { toast } from 'sonner';

interface Props {
  schoolId: string;
}

type FoundUser = {
  user_id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  account_type: string | null;
  already_employed: boolean;
};

type Employment = {
  id: string;
  user_id: string;
  status: string;
  role_title: string | null;
  department: string | null;
  started_at: string | null;
  ended_at: string | null;
};

type Invitation = {
  id: string;
  email: string | null;
  first_name: string | null;
  last_name: string | null;
  status: string;
  token: string;
  created_at: string;
  metadata: Record<string, unknown> | null;
};

const STATUS_VARIANT: Record<string, 'default' | 'secondary' | 'outline' | 'destructive'> = {
  active: 'default',
  suspended: 'secondary',
  ended: 'outline',
  left: 'outline',
  retired: 'outline',
};

export const TeacherInvitations = ({ schoolId }: Props) => {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<FoundUser | null>(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [roleTitle, setRoleTitle] = useState('Teacher');
  const [department, setDepartment] = useState('');
  const [sending, setSending] = useState(false);
  const [open, setOpen] = useState(false);
  const [lastLink, setLastLink] = useState<string | null>(null);
  const [lastEmail, setLastEmail] = useState<string | null>(null);
  const [lastToken, setLastToken] = useState<string | null>(null);
  const [emailing, setEmailing] = useState(false);
  const [mode, setMode] = useState<'existing' | 'new'>('existing');
  const [assignedClasses, setAssignedClasses] = useState<string[]>([]);
  const [assignedStreams, setAssignedStreams] = useState<string[]>([]);
  const [assignedSubjects, setAssignedSubjects] = useState<string[]>([]);

  const { classes, streamsFor, subjectsFor } = useSchoolClassOptions(schoolId);
  const availableStreams = streamsFor(assignedClasses);
  const availableSubjects = subjectsFor(assignedClasses);

  const toggle = (value: string, list: string[], set: (v: string[]) => void) =>
    set(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

  const [employments, setEmployments] = useState<Employment[]>([]);
  const [profiles, setProfiles] = useState<Record<string, FoundUser>>({});
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [departments, setDepartments] = useState<string[]>([]);
  // Only pending invitations belong here — active teachers show in the teachers list.
  const pendingInvitations = invitations.filter((inv) => inv.status === 'pending');

  const load = useCallback(async () => {
    void supabase
      .from('school_departments')
      .select('name')
      .eq('school_id', schoolId)
      .order('name')
      .then(({ data }) => setDepartments(((data as any[]) || []).map((d) => d.name).filter(Boolean)));

    const [empRes, invRes] = await Promise.all([
      supabase
        .from('school_teacher_employments')
        .select('id, user_id, status, role_title, department, started_at, ended_at')
        .eq('school_id', schoolId)
        .order('created_at', { ascending: false }),
      supabase
        .from('organization_invitations')
        .select('id, email, first_name, last_name, status, token, created_at, metadata')
        .eq('org_type', 'school')
        .eq('org_id', schoolId)
        .order('created_at', { ascending: false })
        .limit(30),
    ]);

    const emps = (empRes.data || []) as Employment[];
    setEmployments(emps);
    setInvitations((invRes.data || []) as unknown as Invitation[]);

    const ids = Array.from(new Set(emps.map((e) => e.user_id).filter(Boolean)));
    if (ids.length) {
      const { data } = await supabase
        .from('profiles')
        .select('id, first_name, last_name, email, avatar_url')
        .in('id', ids);
      const map: Record<string, FoundUser> = {};
      (data || []).forEach((p: any) => {
        map[p.id] = {
          user_id: p.id,
          first_name: p.first_name,
          last_name: p.last_name,
          email: p.email,
          phone: null,
          avatar_url: p.avatar_url,
          account_type: null,
          already_employed: true,
        };
      });
      setProfiles(map);
    } else {
      setProfiles({});
    }
  }, [schoolId]);

  useEffect(() => {
    void load();
  }, [load]);

  const {
    results,
    searching,
    searchedFor,
    error: searchError,
  } = useLivePeopleSearch<FoundUser>({
    rpc: 'search_soma_users',
    schoolId,
    query,
    enabled: open && mode === 'existing',
  });

  const sendInvite = async () => {
    const useExisting = mode === 'existing';
    if (useExisting && !selected) {
      toast.error('Search and select an existing SOMA user first');
      return;
    }
    if (useExisting && selected?.account_type === 'learner') {
      toast.error('This account is registered as a learner and cannot be invited as a teacher');
      return;
    }
    const email = useExisting ? selected?.email ?? null : inviteEmail.trim() || null;
    if (!useExisting && !email) {
      toast.error('Enter an email address for the invitation');
      return;
    }
    setSending(true);
    if (!useExisting && email) {
      // Never create a "new user" invitation for an address that already has a SOMA account.
      const { data: check } = await supabase.functions.invoke('check-email', { body: { email } });
      if ((check as any)?.exists) {
        setSending(false);
        toast.error('This email already has a SOMA account — search for it and invite the existing user.');
        return;
      }
    }
    const { data, error } = await (supabase as any).rpc('invite_teacher_to_school', {
      _school_id: schoolId,
      _user_id: useExisting ? selected?.user_id ?? null : null,
      _email: email,
      _phone: (useExisting ? selected?.phone : phone) || null,
      _first_name: (useExisting ? selected?.first_name : firstName) || null,
      _last_name: (useExisting ? selected?.last_name : lastName) || null,
      _role_title: roleTitle || null,
      _department: department || null,
      _subjects: assignedSubjects.length ? assignedSubjects : null,
      _class_names: assignedClasses.length ? assignedClasses : null,
      _streams: assignedStreams.length ? assignedStreams : null,
    });
    setSending(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    const token = data?.[0]?.token;
    const link = invitationUrl(token);
    // Dialog stays open so the owner can share the single-use link right away.
    setLastLink(link);
    setLastToken(token);
    setLastEmail(email);
    toast.success('Invitation created');
    setSelected(null);
    setQuery('');
    setInviteEmail('');
    void load();
  };

  const changeStatus = async (employmentId: string, status: string) => {
    const { error } = await (supabase as any).rpc('set_teacher_employment_status', {
      _employment_id: employmentId,
      _status: status,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success('Employment updated');
    void load();
  };

  /** Sends the invitation email directly through SOMA KONNECT (Resend). */
  const emailInvitation = async (token: string, email: string | null) => {
    const target = (email ?? '').trim();
    if (!target) {
      toast.error('No email address for this invitation');
      return;
    }
    setEmailing(true);
    try {
      await sendInvitationEmail(token, target);
      toast.success(`Invitation emailed to ${target}`);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setEmailing(false);
    }
  };

  const shareLink = (token: string, channel: 'copy' | 'whatsapp' | 'email', email?: string | null) => {
    const link = invitationUrl(token);
    if (channel === 'copy') {
      void navigator.clipboard.writeText(link);
      toast.success('Invitation link copied');
    } else if (channel === 'whatsapp') {
      window.open(`https://wa.me/?text=${encodeURIComponent(`You have been invited to join our school on SOMA KONNECT: ${link}`)}`, '_blank');
    } else {
      void emailInvitation(token, email ?? null);
    }
  };

  const nameOf = (u?: FoundUser | null) =>
    [u?.first_name, u?.last_name].filter(Boolean).join(' ') || u?.email || 'Unknown user';

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
        <CardTitle className="text-base">SOMA Teacher Accounts</CardTitle>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" variant="secondary">
              <Plus className="mr-1 h-4 w-4" />Invite Teacher
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-1.5rem)] max-w-lg gap-3 overflow-y-auto overflow-x-hidden rounded-lg p-4 sm:gap-4 sm:p-6">
            <DialogHeader className="pr-6 text-left">
              <DialogTitle className="text-base sm:text-lg">Invite a teacher</DialogTitle>
            </DialogHeader>

            <Tabs value={mode} onValueChange={(v) => { setMode(v as 'existing' | 'new'); setSelected(null); setLastLink(null); }} className="min-w-0">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="existing" className="truncate px-2 text-xs sm:text-sm">Existing SOMA user</TabsTrigger>
                <TabsTrigger value="new" className="truncate px-2 text-xs sm:text-sm">New user</TabsTrigger>
              </TabsList>

              <TabsContent value="existing" className="space-y-3 pt-3">
                <div>
                  <Label htmlFor="teacher-q">Search existing SOMA users</Label>
                  <div className="relative mt-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="teacher-q"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Start typing a name, email or phone"
                      autoComplete="off"
                      className="pl-9 pr-9"
                    />
                    {searching && (
                      <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Existing accounts are reused — a teacher never gets a second account, and the school never sees their password.
                  </p>
                </div>

                {query.trim().length > 0 && query.trim().length < LIVE_SEARCH_MIN_CHARS && (
                  <p className="text-xs text-muted-foreground">Keep typing…</p>
                )}
                {searchError && <p className="text-xs text-destructive">{searchError}</p>}
                {!searching && !searchError && searchedFor && results.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    No existing SOMA account matches “{searchedFor}”. Use the New user tab to invite by email.
                  </p>
                )}

                {results.length > 0 && (
                  <div className="max-h-56 space-y-2 overflow-y-auto">
                    {results.map((u) => {
                      const isLearnerAccount = u.account_type === 'learner';
                      const blocked = u.already_employed || isLearnerAccount;
                      return (
                        <button
                          key={u.user_id}
                          type="button"
                          onClick={() => !blocked && setSelected(u)}
                          className={`flex w-full items-center gap-3 rounded-md border p-2 text-left ${
                            selected?.user_id === u.user_id ? 'border-primary bg-accent' : 'border-border'
                          } ${blocked ? 'opacity-60' : ''}`}
                        >
                          <Avatar className="h-8 w-8">
                            <AvatarImage src={u.avatar_url ?? undefined} />
                            <AvatarFallback>{(u.first_name ?? '?').charAt(0)}</AvatarFallback>
                          </Avatar>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">{nameOf(u)}</p>
                            <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                          </div>
                          {u.already_employed ? (
                            <Badge variant="secondary" className="text-[10px]">Already at school</Badge>
                          ) : isLearnerAccount ? (
                            <Badge variant="outline" className="text-[10px]">Learner account</Badge>
                          ) : (
                            <UserCheck className="h-4 w-4 text-primary" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="new" className="space-y-3 pt-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <Label>Invite by email (no account yet)</Label>
                    <Input value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="teacher@email.com" />
                  </div>
                  <div>
                    <Label>First name</Label>
                    <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} />
                  </div>
                  <div>
                    <Label>Last name</Label>
                    <Input value={lastName} onChange={(e) => setLastName(e.target.value)} />
                  </div>
                  <div className="sm:col-span-2">
                    <Label>Phone (for WhatsApp)</Label>
                    <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
                  </div>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  They create their own SOMA account when they open the invitation link — you never set their password.
                </p>
              </TabsContent>
            </Tabs>

            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label>Proposed role</Label>
                  <Select value={roleTitle} onValueChange={setRoleTitle}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Teacher">Teacher</SelectItem>
                      <SelectItem value="Head of Department">Head of Department</SelectItem>
                      <SelectItem value="Senior Teacher">Senior Teacher</SelectItem>
                      <SelectItem value="Assistant Teacher">Assistant Teacher</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Department</Label>
                  <Select value={department} onValueChange={setDepartment}>
                    <SelectTrigger>
                      <SelectValue placeholder={departments.length ? 'Choose department' : 'No departments yet'} />
                    </SelectTrigger>
                    <SelectContent>
                      {departments.map((d) => (
                        <SelectItem key={d} value={d}>{d}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <Label>Classes</Label>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {classes.length === 0 && <p className="text-xs text-muted-foreground">No classes created yet.</p>}
                    {classes.map((c) => (
                      <Badge
                        key={c.id}
                        role="button"
                        variant={assignedClasses.includes(c.name) ? 'default' : 'outline'}
                        className="cursor-pointer text-[11px]"
                        onClick={() => toggle(c.name, assignedClasses, (v) => { setAssignedClasses(v); setAssignedStreams([]); setAssignedSubjects([]); })}
                      >
                        {c.name}
                      </Badge>
                    ))}
                  </div>
                </div>

                {assignedClasses.length > 0 && (
                  <div>
                    <Label>Streams</Label>
                    {availableStreams.length === 0 ? (
                      <p className="mt-1 text-xs text-muted-foreground">The selected classes have no streams.</p>
                    ) : (
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {availableStreams.map((s) => (
                          <Badge
                            key={s}
                            role="button"
                            variant={assignedStreams.includes(s) ? 'default' : 'outline'}
                            className="cursor-pointer text-[11px]"
                            onClick={() => toggle(s, assignedStreams, setAssignedStreams)}
                          >
                            {s}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {assignedClasses.length > 0 && (
                  <div>
                    <Label>Subjects</Label>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {availableSubjects.length === 0 && <p className="text-xs text-muted-foreground">No subjects available for these classes.</p>}
                      {availableSubjects.map((s) => (
                        <Badge
                          key={s.id}
                          role="button"
                          variant={assignedSubjects.includes(s.name) ? 'default' : 'outline'}
                          className="cursor-pointer text-[11px]"
                          onClick={() => toggle(s.name, assignedSubjects, setAssignedSubjects)}
                        >
                          {s.name}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <Button className="w-full" onClick={sendInvite} disabled={sending}>
                {sending ? 'Creating…' : 'Create invitation'}
              </Button>

              {lastLink && (
                <div className="rounded-md border border-border p-3">
                  <p className="mb-1 text-xs font-semibold">Invitation ready — share it</p>
                  <p className="mb-2 text-xs text-muted-foreground break-all">{lastLink}</p>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => { void navigator.clipboard.writeText(lastLink); toast.success('Link copied'); }}>
                      <Link2 className="mr-1 h-3.5 w-3.5" />Copy link
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(lastLink)}`, '_blank')}>
                      <MessageCircle className="mr-1 h-3.5 w-3.5" />WhatsApp
                    </Button>
                    <Button size="sm" variant="outline" disabled={emailing || !lastToken} onClick={() => void emailInvitation(lastToken as string, lastEmail)}>
                      <Mail className="mr-1 h-3.5 w-3.5" />Email
                    </Button>
                  </div>
                  <p className="mt-2 text-[11px] text-muted-foreground">
                    This link works once — it expires as soon as it is accepted or declined.
                  </p>
                </div>
              )}
            </div>

          </DialogContent>
        </Dialog>
      </CardHeader>

      <CardContent className="space-y-4">
        {pendingInvitations.length === 0 ? (
          <p className="text-sm text-muted-foreground">No pending invitations. Active teachers appear in the teachers list below.</p>
        ) : (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Pending invitations</p>
            <div className="space-y-2">
              {pendingInvitations.map((inv) => (
                <div key={inv.id} className="flex flex-wrap items-center gap-2 rounded-md border border-border p-2 text-sm">
                  <span className="min-w-0 flex-1 truncate">
                    {[inv.first_name, inv.last_name].filter(Boolean).join(' ') || inv.email}
                  </span>
                  <Badge variant="outline" className="text-[10px] capitalize">{inv.status}</Badge>
                  {inv.status === 'pending' && (
                    <div className="flex gap-1">
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => shareLink(inv.token, 'copy')}>
                        <Link2 className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => shareLink(inv.token, 'whatsapp')}>
                        <MessageCircle className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => shareLink(inv.token, 'email', inv.email)}>
                        <Mail className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default TeacherInvitations;
