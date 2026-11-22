import { useCallback, useEffect, useMemo, useState } from "react";
import { invitationUrl } from "@/lib/site-url";
import { sendInvitationEmail } from "@/lib/invitation-email";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useSchoolClassOptions } from "@/hooks/useSchoolClassOptions";
import { useLivePeopleSearch } from "@/hooks/useLivePeopleSearch";
import { useInvitationEligibility } from "@/hooks/useInvitationEligibility";
import { LIVE_SEARCH_MIN_CHARS } from "@/lib/live-people-search";
import { Copy, Loader2, Mail, MessageCircle, Search, UserPlus, Check, X } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { modeLabel, type LearningMode } from "@/lib/learner-enrollment";
import { toast } from "sonner";

interface Props {
  schoolId: string;
  schoolName?: string;
  onChanged?: () => void;
  /** Increment to open the invite dialog from outside (e.g. a page header button). */
  openInviteSignal?: number;
}

type JoinRequest = {
  enrollment_id: string;
  user_id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  class_name: string | null;
  request_note: string | null;
  requested_at: string | null;
  status?: string;
  learning_mode?: string | null;
  requested_mode?: string | null;
  request_kind?: string | null;
  stream?: string | null;
};

const REQUEST_KIND_LABEL: Record<string, string> = {
  join: "Join request",
  continue_online: "Left physically · continue online",
  change_to_physical: "Online → Physical",
  change_to_online: "Physical → Online",
};

const ModeSelect = ({ value, onChange, id }: { value: LearningMode; onChange: (m: LearningMode) => void; id: string }) => (
  <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Enrollment type" id={id}>
    {(["physical", "online"] as LearningMode[]).map((m) => (
      <button
        key={m}
        type="button"
        role="radio"
        aria-checked={value === m}
        onClick={() => onChange(m)}
        className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
          value === m ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:bg-accent"
        }`}
      >
        <span className="block text-sm font-semibold text-foreground">{modeLabel(m)}</span>
        {m === "physical" ? "Attends the school in person" : "Studies online with the school"}
      </button>
    ))}
  </div>
);

type FoundLearner = {
  user_id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  account_type: string | null;
  already_enrolled: boolean;
  learner_uid: string | null;
};

const initials = (a?: string | null, b?: string | null) =>
  `${(a || "").charAt(0)}${(b || "").charAt(0)}`.toUpperCase() || "L";

/**
 * School-side learner intake:
 *  - pending "Request to Join" approvals (existing school_learners enrollment rows)
 *  - inviting learners (existing accounts are reused; new learners set their own password)
 */
export const LearnerRequestsAndInvites = ({ schoolId, schoolName = "this school", onChanged, openInviteSignal }: Props) => {
  const [requests, setRequests] = useState<JoinRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<string | null>(null);

  // Approve dialog
  const [approving, setApproving] = useState<JoinRequest | null>(null);
  const [approveClass, setApproveClass] = useState("");
  const [approveLevel, setApproveLevel] = useState("");
  const [approveStream, setApproveStream] = useState("");
  const [approveMode, setApproveMode] = useState<LearningMode>("physical");
  const [approveNote, setApproveNote] = useState("");

  // Invite dialog
  const [inviteOpen, setInviteOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<FoundLearner | null>(null);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [inviteClass, setInviteClass] = useState("");
  const [inviteLevel, setInviteLevel] = useState("");
  const [inviteStream, setInviteStream] = useState("");
  const [inviteMode, setInviteMode] = useState<LearningMode>("physical");
  const [inviteNote, setInviteNote] = useState("");
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [inviteToken, setInviteToken] = useState<string | null>(null);
  const [emailing, setEmailing] = useState(false);
  const [sending, setSending] = useState(false);

  const { classes, streamsFor } = useSchoolClassOptions(schoolId);
  const inviteStreams = useMemo(() => (inviteClass ? streamsFor([inviteClass]) : []), [inviteClass, classes]);
  const approveStreams = useMemo(() => (approveClass ? streamsFor([approveClass]) : []), [approveClass, classes]);

  const pickClass = (name: string, target: "invite" | "approve") => {
    const level = classes.find((c) => c.name === name)?.level ?? "";
    if (target === "invite") {
      setInviteClass(name);
      setInviteLevel(level);
      setInviteStream("");
    } else {
      setApproveClass(name);
      setApproveLevel(level);
      setApproveStream("");
    }
  };

  const loadRequests = useCallback(async () => {
    const { data, error } = await (supabase as any).rpc("school_join_requests", { _school_id: schoolId });
    if (error) toast.error(error.message);
    setRequests((data || []) as JoinRequest[]);
    setLoading(false);
  }, [schoolId]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  useEffect(() => {
    if (openInviteSignal) { resetInvite(); setInviteOpen(true); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openInviteSignal]);

  /** Physical admission must be verified when a learner becomes physical. */
  const needsVerification = (req: JoinRequest | null, mode: LearningMode) =>
    !!req && mode === "physical" && (req.status === "pending_request" || req.learning_mode !== "physical");

  const respond = async (req: JoinRequest, approve: boolean) => {
    setWorking(req.enrollment_id);
    const { error } = await (supabase as any).rpc("respond_to_join_request", {
      _enrollment_id: req.enrollment_id,
      _approve: approve,
      _class_id: null,
      _class_name: approve ? (approveClass.trim() || req.class_name) : null,
      _level: approve ? approveLevel.trim() || null : null,
      _stream: approve ? approveStream.trim() || null : null,
      _reason: null,
      _mode: approve ? approveMode : null,
      _verification_note: approve && approveMode === "physical" ? approveNote.trim() || null : null,
    });
    setWorking(null);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(approve ? `Approved as ${modeLabel(approveMode)}` : "Request declined");
    setApproving(null);
    setApproveNote("");
    setApproveClass("");
    setApproveLevel("");
    setApproveStream("");
    void loadRequests();
    onChanged?.();
  };

  const {
    results,
    searching,
    searchedFor,
    error: searchError,
    reset: resetSearch,
  } = useLivePeopleSearch<FoundLearner>({
    rpc: "search_soma_learners",
    schoolId,
    query,
    enabled: inviteOpen && !inviteLink,
  });
  const ineligible = useInvitationEligibility(schoolId, "learner", results.map((u) => u.user_id));
  const [inviteError, setInviteError] = useState<string | null>(null);

  const sendInvite = async () => {
    setInviteError(null);
    if (selected && ineligible[selected.user_id]) {
      setInviteError(ineligible[selected.user_id]);
      return;
    }
    setSending(true);
    if (!selected) {
      // A brand-new invite must not reuse an email that already has a SOMA account.
      const { data: check } = await supabase.functions.invoke("check-email", { body: { email: email.trim(), school_id: schoolId } });
      if ((check as any)?.exists) {
        setSending(false);
        toast.error("This email already has a SOMA account — search for it above and invite the existing user.");
        return;
      }
    }
    const { data, error } = await (supabase as any).rpc("invite_learner_to_school", {
      _school_id: schoolId,
      _user_id: selected?.user_id ?? null,
      _email: selected ? null : email.trim() || null,
      _phone: phone.trim() || null,
      _first_name: firstName.trim() || null,
      _last_name: lastName.trim() || null,
      _class_id: null,
      _class_name: inviteClass.trim() || null,
      _level: inviteLevel.trim() || null,
      _stream: inviteStream.trim() || null,
      _mode: inviteMode,
      _verification_note: inviteMode === "physical" ? inviteNote.trim() || null : null,
    });
    setSending(false);
    if (error) {
      setInviteError(error.message);
      toast.error(error.message);
      return;
    }
    const token = (data as any[])?.[0]?.token;
    const link = invitationUrl(token);
    setInviteToken(token);
    setInviteLink(link);
    toast.success("Invitation created");
    onChanged?.();
  };

  const resetInvite = () => {
    setSelected(null);
    setInviteError(null);
    resetSearch();
    setQuery("");
    setEmail("");
    setInviteToken(null);
    setPhone("");
    setFirstName("");
    setLastName("");
    setInviteClass("");
    setInviteLevel("");
    setInviteStream("");
    setInviteMode("physical");
    setInviteNote("");
    setInviteLink(null);
  };

  const inviteReady = useMemo(
    () => (!!selected || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      && (classes.length === 0 || !!inviteClass)
      && (inviteStreams.length === 0 || !!inviteStream),
    [selected, email, classes, inviteClass, inviteStreams, inviteStream],
  );

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
        <CardTitle className="text-base">
          Learner requests & invitations
          {requests.length > 0 && (
            <Badge variant="destructive" className="ml-2 text-[10px]">{requests.length}</Badge>
          )}
        </CardTitle>
        <Button size="sm" onClick={() => { resetInvite(); setInviteOpen(true); }}>
          <UserPlus className="h-4 w-4 mr-1.5" />
          Invite learner
        </Button>
      </CardHeader>

      <CardContent className="space-y-3">
        {loading ? (
          <Skeleton className="h-20 w-full" />
        ) : requests.length === 0 ? (
          <p className="text-sm text-muted-foreground">No pending join requests.</p>
        ) : (
          requests.map((r) => (
            <div key={r.enrollment_id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-3">
              <Avatar className="h-10 w-10">
                <AvatarImage src={r.avatar_url || undefined} alt={r.full_name || "Learner"} />
                <AvatarFallback>{initials(r.full_name?.split(" ")[0], r.full_name?.split(" ")[1])}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                  <p className="truncate text-sm font-semibold">{r.full_name || "Learner"}</p>
                  <Badge variant="outline" className="text-[10px]">
                    {REQUEST_KIND_LABEL[r.request_kind || "join"] || "Join request"}
                  </Badge>
                  <Badge variant="secondary" className="text-[10px]">
                    Wants: {modeLabel(r.requested_mode || r.learning_mode)}
                  </Badge>
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  {[r.email, r.phone, r.class_name].filter(Boolean).join(" · ") || "No contact details"}
                </p>
                {r.request_note && (
                  <p className="mt-0.5 truncate text-xs italic text-muted-foreground">"{r.request_note}"</p>
                )}
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  disabled={working === r.enrollment_id}
                  onClick={() => {
                    setApproving(r);
                    setApproveClass(r.class_name || "");
                    setApproveLevel("");
                    setApproveStream(r.stream || "");
                    setApproveMode(((r.requested_mode || r.learning_mode) === "online" ? "online" : "physical"));
                    setApproveNote("");
                  }}
                >
                  <Check className="h-4 w-4 mr-1" /> Approve
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={working === r.enrollment_id}
                  onClick={() => respond(r, false)}
                >
                  <X className="h-4 w-4 mr-1" /> Reject
                </Button>
              </div>
            </div>
          ))
        )}
      </CardContent>

      {/* Approve dialog — capture school-specific academic details */}
      <Dialog open={!!approving} onOpenChange={(o) => !o && setApproving(null)}>
        <DialogContent className="max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-1.5rem)] max-w-md gap-3 overflow-y-auto rounded-lg p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle>Enroll {approving?.full_name || "learner"}</DialogTitle>
            <DialogDescription>
              These details apply to {schoolName} only. A student ID is generated on approval.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="approve-mode">Enrollment type</Label>
            <ModeSelect id="approve-mode" value={approveMode} onChange={setApproveMode} />
          </div>
          {needsVerification(approving, approveMode) && (
            <div className="space-y-1.5">
              <Label htmlFor="approve-note">How was the physical admission verified?</Label>
              <Textarea
                id="approve-note"
                rows={2}
                value={approveNote}
                onChange={(e) => setApproveNote(e.target.value)}
                placeholder="e.g. Admission no. 2026/014, report form checked"
              />
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Class</Label>
              <Select value={approveClass} onValueChange={(v) => pickClass(v, "approve")}>
                <SelectTrigger><SelectValue placeholder={classes.length ? "Select class" : "No classes yet"} /></SelectTrigger>
                <SelectContent>
                  {classes.map((c) => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Level</Label>
              <Input value={approveLevel} readOnly placeholder="From class" />
            </div>
            <div className="space-y-1.5">
              <Label>Stream</Label>
              <Select value={approveStream} onValueChange={setApproveStream} disabled={approveStreams.length === 0}>
                <SelectTrigger><SelectValue placeholder={approveStreams.length ? "Select stream" : "No streams"} /></SelectTrigger>
                <SelectContent>
                  {approveStreams.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setApproving(null)}>Cancel</Button>
            <Button
              onClick={() => approving && respond(approving, true)}
              disabled={!!working || (needsVerification(approving, approveMode) && !approveNote.trim())}
            >
              Approve as {approveMode === "online" ? "online" : "physical"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Invite dialog */}
      <Dialog open={inviteOpen} onOpenChange={(o) => { setInviteOpen(o); if (!o) resetInvite(); }}>
        <DialogContent className="max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-1.5rem)] max-w-lg gap-3 overflow-y-auto overflow-x-hidden rounded-lg p-4 sm:gap-4 sm:p-6">
          <DialogHeader className="pr-6 text-left">
            <DialogTitle className="text-base sm:text-lg">Invite a learner</DialogTitle>
            <DialogDescription>
              Search SOMA first — existing accounts are always reused. The learner sets their own
              password; the school never sees it.
            </DialogDescription>
          </DialogHeader>

          {inviteLink ? (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">Share this secure invitation link:</p>
              <div className="flex min-w-0 gap-2">
                <Input readOnly value={inviteLink} className="min-w-0" />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => { navigator.clipboard.writeText(inviteLink); toast.success("Link copied"); }}
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    window.open(
                      `https://wa.me/${(phone || selected?.phone || "").replace(/\D/g, "")}?text=${encodeURIComponent(
                        `You have been invited to join ${schoolName} on SOMA KONNECT: ${inviteLink}`,
                      )}`,
                      "_blank",
                    )
                  }
                >
                  <MessageCircle className="h-4 w-4 mr-1.5" /> WhatsApp
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={emailing || !inviteToken}
                  onClick={async () => {
                    const target = (email || selected?.email || "").trim();
                    if (!target) return toast.error("No email address for this invitation");
                    setEmailing(true);
                    try {
                      await sendInvitationEmail(inviteToken as string, target);
                      toast.success(`Invitation emailed to ${target}`);
                    } catch (err: any) {
                      toast.error(err.message);
                    } finally {
                      setEmailing(false);
                    }
                  }}
                >
                  <Mail className="h-4 w-4 mr-1.5" /> Email
                </Button>
              </div>
              <DialogFooter className="gap-2 sm:gap-0">
                <Button variant="outline" onClick={resetInvite}>Invite another</Button>
                <Button onClick={() => { setInviteOpen(false); resetInvite(); }}>Done</Button>
              </DialogFooter>
            </div>
          ) : (
            <div className="min-w-0 space-y-3 sm:space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="learner-q">Search by name, email, phone or student ID</Label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="learner-q"
                    value={query}
                    onChange={(e) => { setQuery(e.target.value); setSelected(null); }}
                    placeholder="Start typing: Jane, jane@mail.com, 0700…"
                    autoComplete="off"
                    className="pl-9 pr-9"
                  />
                  {searching && (
                    <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
                  )}
                </div>
                {query.trim().length > 0 && query.trim().length < LIVE_SEARCH_MIN_CHARS && (
                  <p className="text-xs text-muted-foreground">Keep typing…</p>
                )}
                {searchError && <p className="text-xs text-destructive">{searchError}</p>}
                {!searching && !searchError && searchedFor && results.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    No SOMA account matches “{searchedFor}” — invite them by email below.
                  </p>
                )}
              </div>

              {results.length > 0 && (
                <div className="max-h-56 space-y-2 overflow-y-auto">
                  {results.map((u) => {
                    const reason = ineligible[u.user_id];
                    const blocked = u.already_enrolled || !!reason;
                    return (
                    <button
                      key={u.user_id}
                      type="button"
                      disabled={blocked}
                      onClick={() => { setSelected(u); setInviteError(null); }}
                      className={`flex w-full items-center gap-3 rounded-lg border p-2 text-left transition-colors ${
                        selected?.user_id === u.user_id ? "border-primary bg-accent" : "border-border hover:bg-accent"
                      } ${blocked ? "opacity-60" : ""}`}
                    >
                      <Avatar className="h-8 w-8">
                        <AvatarImage src={u.avatar_url || undefined} alt={`${u.first_name ?? ""} ${u.last_name ?? ""}`} />
                        <AvatarFallback>{initials(u.first_name, u.last_name)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {[u.first_name, u.last_name].filter(Boolean).join(" ") || u.email}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {[u.email, u.learner_uid, u.account_type].filter(Boolean).join(" · ")}
                        </p>
                        {reason && !u.already_enrolled && (
                          <p className="whitespace-normal text-[11px] leading-snug text-destructive">{reason}</p>
                        )}
                      </div>
                      {u.already_enrolled ? (
                        <Badge variant="outline" className="text-[10px]">Enrolled</Badge>
                      ) : reason ? (
                        <Badge variant="outline" className="shrink-0 text-[10px]">Can't invite</Badge>
                      ) : null}
                    </button>
                    );
                  })}
                </div>
              )}

              {!selected && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="inv-email">Or invite by email (no account yet)</Label>
                    <Input id="inv-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="learner@example.com" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="inv-first">First name</Label>
                    <Input id="inv-first" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="inv-last">Last name</Label>
                    <Input id="inv-last" value={lastName} onChange={(e) => setLastName(e.target.value)} />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="inv-phone">Phone (for WhatsApp)</Label>
                    <Input id="inv-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+2567…" />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="invite-mode">Enrollment type</Label>
                <ModeSelect id="invite-mode" value={inviteMode} onChange={setInviteMode} />
              </div>
              {inviteMode === "physical" && (
                <div className="space-y-1.5">
                  <Label htmlFor="invite-note">Admission reference (optional)</Label>
                  <Input id="invite-note" value={inviteNote} onChange={(e) => setInviteNote(e.target.value)} placeholder="e.g. Admission no. 2026/014" />
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>Class</Label>
                  <Select value={inviteClass} onValueChange={(v) => pickClass(v, "invite")}>
                    <SelectTrigger><SelectValue placeholder={classes.length ? "Select class" : "No classes yet"} /></SelectTrigger>
                    <SelectContent>
                      {classes.map((c) => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Level</Label>
                  <Input value={inviteLevel} readOnly placeholder="From class" />
                </div>
                <div className="space-y-1.5">
                  <Label>Stream</Label>
                  <Select value={inviteStream} onValueChange={setInviteStream} disabled={inviteStreams.length === 0}>
                    <SelectTrigger><SelectValue placeholder={inviteStreams.length ? "Select stream" : "No streams"} /></SelectTrigger>
                    <SelectContent>
                      {inviteStreams.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>

              </div>

              {inviteError && (
                <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 p-2 text-xs text-destructive">
                  {inviteError}
                </p>
              )}

              <DialogFooter className="gap-2 sm:gap-0">
                <Button variant="outline" onClick={() => setInviteOpen(false)}>Cancel</Button>
                <Button onClick={sendInvite} disabled={!inviteReady || sending}>
                  {sending ? "Creating…" : "Create invitation"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
};

export default LearnerRequestsAndInvites;
