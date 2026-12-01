import { useNavigationState } from '@/hooks/useNavigationState';
import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import {
  enrollmentGroup, modeLabel, modeOf, statusLabel, eventLabel, hasPendingChange,
  type EnrollmentGroup, type LearningMode,
} from '@/lib/learner-enrollment';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Search, UserPlus, Copy, RefreshCw, Eye, EyeOff, Pencil, UserMinus, Trash2,
  LayoutGrid, List, Activity, Download, ArrowLeftRight, History, UserRound, WifiOff, MonitorSmartphone, School as SchoolIcon,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { useSchoolClassOptions } from '@/hooks/useSchoolClassOptions';
import { LearnerRequestsAndInvites } from '@/components/school-owner/LearnerRequestsAndInvites';
import { Checkbox } from '@/components/ui/checkbox';
import { sameClass } from '@/lib/class-labels';
import { classStreams, effectiveSubjectIds, sameIdSet } from '@/lib/school-assignments';
import { fetchPublicProfiles } from "@/lib/public-profiles";


interface Learner {
  id: string;
  learner_uid: string;
  secret_code: string;
  full_name: string;
  class_id: string | null;
  class_name: string | null;
  stream: string | null;
  gender: string | null;
  parent_contact: string | null;
  status: string;
  enrollment_type: string;
  created_at: string;
  approved_at?: string | null;
  user_id?: string | null;
  auth_user_id?: string | null;
  learning_mode?: string | null;
  requested_mode?: string | null;
  mode_started_at?: string | null;
  verification_note?: string | null;
  ended_at?: string | null;
  subject_ids?: string[] | null;
}

interface EnrollmentStats {
  physical_active: number;
  online_active: number;
  pending: number;
  former: number;
  suspended: number;
  unique_learners: number;
}

interface EnrollmentEvent {
  id: string;
  event_type: string;
  from_mode: string | null;
  to_mode: string | null;
  from_status: string | null;
  to_status: string | null;
  class_name: string | null;
  stream: string | null;
  effective_at: string;
  note: string | null;
}

type ListTab = Exclude<EnrollmentGroup, 'hidden'>;
const today = () => format(new Date(), 'yyyy-MM-dd');

interface SchoolInfo {
  name?: string | null;
  logo_url?: string | null;
  district?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
}

interface Props {
  schoolId: string;
  schoolCode: string;
  schoolCategory: string;
  school?: SchoolInfo;
  onViewActivity?: (userId: string, name: string) => void;
}
const ENDED_STATUSES = ['ended', 'left', 'graduated', 'rejected'];

const initials = (name: string) =>
  name.split(' ').filter(Boolean).slice(0, 2).map((n) => n[0]?.toUpperCase()).join('') || 'L';

const escapeHtml = (v: unknown) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string
  ));

export const SchoolLearnersTab = ({ schoolId, schoolCode, schoolCategory, school, onViewActivity }: Props) => {
  const [learners, setLearners] = useState<Learner[]>([]);
  const [avatars, setAvatars] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useNavigationState("components/school-owner/SchoolLearnersTab.tsx.search", '');
  const [filterClass, setFilterClass] = useNavigationState("components/school-owner/SchoolLearnersTab.tsx.filterClass", 'all');
  const [view, setView] = useNavigationState<'grid' | 'list'>("components/school-owner/SchoolLearnersTab.tsx.view", 'grid');
  const [revealedCodes, setRevealedCodes] = useState<Set<string>>(new Set());
  const [tab, setTab] = useNavigationState<ListTab>("components/school-owner/SchoolLearnersTab.tsx.tab", 'physical');
  const [stats, setStats] = useState<EnrollmentStats | null>(null);
  const [inviteSignal, setInviteSignal] = useState(0);

  // Enrollment type change / end physical enrollment
  const [modeTarget, setModeTarget] = useState<{ learner: Learner; mode: LearningMode; ending: boolean } | null>(null);
  const [modeDate, setModeDate] = useState(today());
  const [modeNote, setModeNote] = useState('');
  const [modeClassId, setModeClassId] = useState('');
  const [modeEndChoice, setModeEndChoice] = useState<'online' | 'end'>('online');
  const [modeSaving, setModeSaving] = useState(false);

  // History
  const [historyFor, setHistoryFor] = useState<Learner | null>(null);
  const [history, setHistory] = useState<EnrollmentEvent[]>([]);

  // Edit state
  const [editingLearner, setEditingLearner] = useState<Learner | null>(null);
  const [editClassId, setEditClassId] = useState('');
  const [editStream, setEditStream] = useState('none');
  const [editSubjects, setEditSubjects] = useState<string[]>([]);
  const [editSaving, setEditSaving] = useState(false);

  const { classes: availableClasses, subjects: schoolSubjects } = useSchoolClassOptions(schoolId);
  const editClass = availableClasses.find(c => c.id === editClassId);
  const editStreams = classStreams(editClass);
  const classForLearner = (l: Learner) =>
    (l.class_id ? availableClasses.find(c => c.id === l.class_id) : undefined)
    ?? availableClasses.find(c => sameClass(c.name, l.class_name));
  const learnerSubjectNames = (l: Learner) => {
    const ids = effectiveSubjectIds(l.subject_ids, classForLearner(l)?.subject_ids);
    return schoolSubjects.filter(s => ids.includes(s.id)).map(s => s.name);
  };

  useEffect(() => { fetchData(); }, [schoolId]);

  // Class, stream and subject changes made anywhere show up here without a manual refresh.
  useEffect(() => {
    if (!schoolId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const channel = supabase
      .channel(`school-learners-${schoolId}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'school_learners', filter: `school_id=eq.${schoolId}` }, () => {
        clearTimeout(timer);
        timer = setTimeout(() => { void fetchData(); }, 400);
      })
      .subscribe();
    return () => { clearTimeout(timer); supabase.removeChannel(channel); };
  }, [schoolId]);

  const fetchData = async () => {
    setLoading(true);
    const [{ data }, statsRes] = await Promise.all([
      supabase
        .from('school_learners')
        .select('*')
        .eq('school_id', schoolId)
        .order('created_at', { ascending: false }),
      (supabase as any).rpc('school_enrollment_stats', { _school_id: schoolId }),
    ]);
    const rows = (data as Learner[]) || [];
    setLearners(rows);
    setStats(((statsRes?.data as EnrollmentStats[]) || [])[0] ?? null);
    setLoading(false);

    const ids = Array.from(new Set(rows.map(l => l.auth_user_id || l.user_id).filter(Boolean))) as string[];
    if (ids.length > 0) {
      const { data: profs } = await fetchPublicProfiles(ids);
      const map: Record<string, string> = {};
      ((profs as any[]) || []).forEach(p => { if (p.avatar_url) map[p.id] = p.avatar_url; });
      setAvatars(map);
    }
  };

  const avatarFor = (l: Learner) => avatars[(l.auth_user_id || l.user_id) as string] || undefined;

  const openEditDialog = (learner: Learner) => {
    if (!['active', 'suspended'].includes(learner.status)) {
      toast.error('Only current learners can be reassigned. Earlier enrollments stay as history.');
      return;
    }
    setEditingLearner(learner);
    // Prefer the class_id if stored; otherwise match by name ("P5" = "Primary Five") from the school's classes.
    const matchingClass = classForLearner(learner);
    setEditClassId(matchingClass?.id || '');
    const stream = classStreams(matchingClass).find(s => s.toLowerCase() === (learner.stream || '').toLowerCase());
    setEditStream(stream || 'none');
    // Only the class's own subjects can be chosen for a learner.
    const classSubjectIds = matchingClass?.subject_ids ?? [];
    setEditSubjects(effectiveSubjectIds(learner.subject_ids, classSubjectIds).filter(id => classSubjectIds.includes(id)));
  };

  const changeEditClass = (classId: string) => {
    setEditClassId(classId);
    setEditStream('none');
    setEditSubjects(availableClasses.find(c => c.id === classId)?.subject_ids ?? []);
  };

  const toggleEditSubject = (id: string) =>
    setEditSubjects(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);

  const saveEditLearner = async () => {
    if (!editingLearner) return;
    if (!editClass) { toast.error('Choose a class'); return; }
    const classSubjects = editClass.subject_ids ?? [];
    if (editSubjects.length === 0 && classSubjects.length > 0) { toast.error('Choose at least one subject'); return; }
    setEditSaving(true);
    const { error } = await (supabase as any).rpc('update_learner_assignment', {
      _enrollment_id: editingLearner.id,
      _class_id: editClass.id,
      _stream: editStreams.length > 0 && editStream !== 'none' ? editStream : null,
      // Same as the class list: keep following the class so later class subject changes apply.
      _subject_ids: classSubjects.length === 0 || sameIdSet(editSubjects, classSubjects) ? null : editSubjects,
    });
    setEditSaving(false);
    if (error) { toast.error(error.message || 'Failed to update learner'); return; }
    const moved = (editingLearner.class_id ?? classForLearner(editingLearner)?.id) !== editClass.id;
    toast.success(moved ? `Moved to ${editClass.name}. The learner and class teachers have been notified.` : 'Learner updated');
    setEditingLearner(null);
    fetchData();
  };

  const resetCode = async (learnerId: string) => {
    const { data: codeData } = await supabase.rpc('generate_secret_code');
    const { error } = await supabase.from('school_learners').update({ secret_code: codeData }).eq('id', learnerId);
    if (error) { toast.error('Failed to reset code'); return; }
    await supabase.functions.invoke('learner-auth', {
      body: { action: 'reset_password', learner_id: learnerId, secret_code: codeData },
    });
    toast.success('Secret code reset');
    fetchData();
  };

  /** Ends the school relationship only — the SOMA account and personal content stay intact. */
  const endEnrollment = async (learner: Learner) => {
    const confirmed = window.confirm(
      `End ${learner.full_name}'s enrollment at this school? Their SOMA account, profile and personal content are not affected.`,
    );
    if (!confirmed) return;
    const { error } = await supabase.rpc('set_learner_enrollment_status', {
      _enrollment_id: learner.id,
      _status: 'ended',
    });
    if (error) { toast.error(error.message); return; }
    toast.success('Enrollment ended');
    fetchData();
  };

  const openModeChange = (learner: Learner, mode: LearningMode, ending = false) => {
    setModeTarget({ learner, mode, ending });
    setModeDate(today());
    setModeNote('');
    setModeEndChoice('online');
    const current = learner.class_id
      ? availableClasses.find(c => c.id === learner.class_id)
      : availableClasses.find(c => c.name === learner.class_name);
    setModeClassId(current?.id || '');
  };

  /** Physical <-> online through the school's authorized enrollment action (recorded in history). */
  const saveModeChange = async () => {
    if (!modeTarget) return;
    setModeSaving(true);
    const { learner, ending } = modeTarget;
    let error: { message: string } | null = null;
    if (ending && modeEndChoice === 'end') {
      ({ error } = await supabase.rpc('set_learner_enrollment_status', { _enrollment_id: learner.id, _status: 'ended' }));
    } else {
      const cls = availableClasses.find(c => c.id === modeClassId);
      ({ error } = await (supabase as any).rpc('change_learner_enrollment_mode', {
        _enrollment_id: learner.id,
        _mode: modeTarget.mode,
        _effective_at: new Date(`${modeDate}T12:00:00`).toISOString(),
        _note: modeNote.trim() || null,
        _class_id: cls?.id ?? null,
        _class_name: cls?.name ?? null,
        _stream: null,
      }));
    }
    setModeSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success(
      ending && modeEndChoice === 'end'
        ? 'Physical enrollment ended'
        : `${learner.full_name} is now an ${modeLabel(modeTarget.mode)}`,
    );
    setModeTarget(null);
    fetchData();
  };

  /** Ends an online learner's access to this school only. */
  const endOnlineAccess = async (learner: Learner) => {
    if (!window.confirm(`End ${learner.full_name}'s online access to this school? Their SOMA account, history and other schools are not affected.`)) return;
    const { error } = await supabase.rpc('set_learner_enrollment_status', { _enrollment_id: learner.id, _status: 'ended' });
    if (error) { toast.error(error.message); return; }
    toast.success('Online access ended');
    fetchData();
  };

  const openHistory = async (learner: Learner) => {
    setHistoryFor(learner);
    setHistory([]);
    const { data, error } = await (supabase as any)
      .from('school_learner_enrollment_events')
      .select('id, event_type, from_mode, to_mode, from_status, to_status, class_name, stream, effective_at, note')
      .eq('enrollment_id', learner.id)
      .order('effective_at', { ascending: false })
      .limit(50);
    if (error) { toast.error(error.message); return; }
    setHistory((data as EnrollmentEvent[]) || []);
  };

  /** Removes the learner from THIS school only. The SOMA account is never deleted. */
  const deleteLearner = async (learner: Learner) => {
    if (!ENDED_STATUSES.includes(learner.status)) {
      toast.error("End this learner's enrollment before removing them from the school");
      return;
    }
    const confirmed = window.confirm(
      `Remove ${learner.full_name} from this school? This only deletes the school relationship — their SOMA account, profile, content and other schools stay untouched.`,
    );
    if (!confirmed) return;
    const { error } = await supabase.rpc('remove_learner_from_school', { _enrollment_id: learner.id });
    if (error) { toast.error(error.message); return; }
    toast.success('Learner removed from this school');
    fetchData();
  };

  const toggleReveal = (id: string) => {
    setRevealedCodes(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const copyCredentials = (learner: Learner) => {
    const text = `School Code: ${schoolCode}\nLearner ID: ${learner.learner_uid}\nSecret Code: ${learner.secret_code}`;
    navigator.clipboard.writeText(text);
    toast.success('Credentials copied to clipboard');
  };

  const openActivity = (learner: Learner) => {
    const uid = learner.auth_user_id || learner.user_id;
    if (!uid) { toast.error('This learner has no linked SOMA account yet'); return; }
    if (!onViewActivity) { toast.error('Activity monitoring is unavailable here'); return; }
    onViewActivity(uid, learner.full_name);
  };

  const grouped = useMemo(() => {
    const g: Record<ListTab, Learner[]> = { physical: [], online: [], pending: [], former: [] };
    // Former: only learners with no current or pending relationship here (one card per learner).
    const liveKeys = new Set(
      learners.filter(l => !['ended', 'left', 'graduated', 'rejected'].includes(l.status)).map(l => l.auth_user_id || l.user_id || l.id),
    );
    const seenFormer = new Set<string>();
    for (const l of learners) {
      const group = enrollmentGroup(l);
      if (group === 'hidden') continue;
      if (group === 'former') {
        const key = l.auth_user_id || l.user_id || l.id;
        if (liveKeys.has(key) || seenFormer.has(key)) continue;
        seenFormer.add(key);
      }
      g[group].push(l);
    }
    return g;
  }, [learners]);

  const q = search.trim().toLowerCase();
  const filtered = (tab === 'pending' ? [] : grouped[tab]).filter(l => {
    const matchSearch = !q || l.full_name.toLowerCase().includes(q) || (l.learner_uid || '').toLowerCase().includes(q)
      || (l.class_name || '').toLowerCase().includes(q);
    const matchClass = filterClass === 'all' || l.class_id === filterClass || l.class_name === availableClasses.find(c => c.id === filterClass)?.name;
    return matchSearch && matchClass;
  });
  const changeRequests = learners.filter(hasPendingChange).length;
  const tabCount: Record<ListTab, number> = {
    physical: stats?.physical_active ?? grouped.physical.filter(l => l.status === 'active').length,
    online: stats?.online_active ?? grouped.online.filter(l => l.status === 'active').length,
    pending: stats?.pending ?? grouped.pending.length + changeRequests,
    former: stats?.former ?? grouped.former.length,
  };

  /** Printable / downloadable class list with school branding and SOMA KONNECT tracking footer. */
  const downloadClassList = () => {
    if (filtered.length === 0) { toast.error('No learners to include in the list'); return; }
    const className = filterClass === 'all'
      ? 'All Classes'
      : availableClasses.find(c => c.id === filterClass)?.name || 'Class';
    const generatedAt = format(new Date(), 'dd MMM yyyy, HH:mm');
    const ref = `SK-${schoolCode}-${Date.now().toString(36).toUpperCase()}`;

    const rows = filtered.map((l, i) => `
      <tr>
        <td>${i + 1}</td>
        <td>${escapeHtml(l.full_name)}</td>
        <td>${escapeHtml(l.learner_uid)}</td>
        <td>${escapeHtml(l.class_name || '—')}</td>
        <td>${escapeHtml(l.stream || '—')}</td>
        <td>${escapeHtml(modeLabel(l.learning_mode))}</td>
        <td>${escapeHtml(l.gender || '—')}</td>
        <td>${escapeHtml(l.parent_contact || '—')}</td>
        <td>${escapeHtml(l.status)}</td>
        <td>${escapeHtml(format(new Date(l.created_at), 'dd MMM yyyy'))}</td>
      </tr>`).join('');

    const html = `<!doctype html><html><head><meta charset="utf-8" />
      <title>${escapeHtml(school?.name || 'School')} — ${escapeHtml(className)} Class List</title>
      <style>
        *{box-sizing:border-box} body{font-family:Inter,Arial,sans-serif;color:#0f172a;margin:32px}
        header{display:flex;align-items:center;gap:16px;border-bottom:3px solid #2f45c5;padding-bottom:14px}
        header img{height:68px;width:68px;object-fit:contain;border-radius:8px}
        h1{font-size:20px;margin:0}
        .meta{font-size:12px;color:#475569;margin-top:2px}
        .bar{display:flex;flex-wrap:wrap;gap:18px;margin:18px 0;font-size:12px;color:#334155}
        .bar b{color:#0f172a}
        table{width:100%;border-collapse:collapse;font-size:12px}
        th,td{border:1px solid #cbd5e1;padding:6px 8px;text-align:left}
        th{background:#eef1fb;color:#1e293b}
        tr:nth-child(even) td{background:#f8fafc}
        footer{margin-top:26px;border-top:1px solid #cbd5e1;padding-top:10px;font-size:11px;color:#64748b;display:flex;justify-content:space-between;gap:12px}
        @media print{body{margin:12mm} button{display:none}}
      </style></head><body>
      <header>
        ${school?.logo_url ? `<img src="${escapeHtml(school.logo_url)}" alt="School logo" />` : ''}
        <div>
          <h1>${escapeHtml(school?.name || 'School')}</h1>
          <div class="meta">${escapeHtml(school?.district || '')}${school?.address ? ' · ' + escapeHtml(school.address) : ''}</div>
          <div class="meta">${school?.phone ? 'Tel: ' + escapeHtml(school.phone) : ''}${school?.email ? ' · ' + escapeHtml(school.email) : ''}</div>
          <div class="meta">School Code: <b>${escapeHtml(schoolCode)}</b> · Level: ${escapeHtml(schoolCategory)}</div>
        </div>
      </header>
      <div class="bar">
        <div><b>Class:</b> ${escapeHtml(className)}</div>
        <div><b>List:</b> ${escapeHtml(tab === 'online' ? 'Online learners' : tab === 'former' ? 'Former learners' : 'Physical learners')}</div>
        <div><b>No. of learners:</b> ${filtered.length}</div>
        <div><b>Generated:</b> ${escapeHtml(generatedAt)}</div>
        <div><b>Reference:</b> ${escapeHtml(ref)}</div>
      </div>
      <table>
        <thead><tr>
          <th>#</th><th>Learner Name</th><th>Learner ID</th><th>Class</th><th>Stream</th><th>Enrollment</th>
          <th>Gender</th><th>Parent Contact</th><th>Status</th><th>Joined</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <footer>
        <span>Generated by <b>SOMA KONNECT</b> · somakonnect.com · Verified school record</span>
        <span>Ref ${escapeHtml(ref)} · ${escapeHtml(generatedAt)}</span>
      </footer>
      <script>window.onload=()=>{setTimeout(()=>window.print(),350)}<\/script>
      </body></html>`;

    const w = window.open('', '_blank');
    if (!w) { toast.error('Allow pop-ups to download the class list'); return; }
    w.document.write(html);
    w.document.close();
  };

  const statusColor = (s: string) => s === 'active' ? 'default' : s === 'suspended' ? 'destructive' : 'secondary';

  const ActionButtons = ({ learner }: { learner: Learner }) => {
    const uid = learner.auth_user_id || learner.user_id;
    const current = ['active', 'suspended'].includes(learner.status);
    const mode = modeOf(learner);
    return (
    <>
      {uid && (
        <Button asChild variant="ghost" size="icon" className="h-7 w-7" title="Open learner profile">
          <Link to={`/profile/${uid}`} aria-label={`Open ${learner.full_name}'s profile`}><UserRound className="h-3.5 w-3.5" /></Link>
        </Button>
      )}
      {current && (
        <Button
          variant="ghost" size="icon" className="h-7 w-7"
          onClick={() => openModeChange(learner, mode === 'physical' ? 'online' : 'physical')}
          title={mode === 'physical' ? 'Change to Online Learner' : 'Convert to Physical Learner'}
        >
          <ArrowLeftRight className="h-3.5 w-3.5" />
        </Button>
      )}
      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openHistory(learner)} title="Enrollment history">
        <History className="h-3.5 w-3.5" />
      </Button>
      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openActivity(learner)} title="View learner activity">
        <Activity className="h-3.5 w-3.5" />
      </Button>
      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditDialog(learner)} title="Edit class, stream and subjects">
        <Pencil className="h-3.5 w-3.5" />
      </Button>
      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => copyCredentials(learner)} title="Copy credentials">
        <Copy className="h-3.5 w-3.5" />
      </Button>
      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => resetCode(learner.id)} title="Reset secret code">
        <RefreshCw className="h-3.5 w-3.5" />
      </Button>
      {current && mode === 'physical' && (
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openModeChange(learner, 'online', true)} title="Transfer / end physical enrollment">
          <UserMinus className="h-3.5 w-3.5" />
        </Button>
      )}
      {current && mode === 'online' && (
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => endOnlineAccess(learner)} title="End online access">
          <WifiOff className="h-3.5 w-3.5" />
        </Button>
      )}
      {!current && !ENDED_STATUSES.includes(learner.status) && (
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => endEnrollment(learner)} title="End enrollment at this school">
          <UserMinus className="h-3.5 w-3.5" />
        </Button>
      )}
      <Button
        variant="ghost"
        size="icon"
        className="h-7 w-7 text-destructive disabled:opacity-40"
        disabled={!ENDED_STATUSES.includes(learner.status)}
        onClick={() => deleteLearner(learner)}
        title={ENDED_STATUSES.includes(learner.status) ? 'Remove from this school' : 'End enrollment first'}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </Button>
    </>
    );
  };

  const LearnerMeta = ({ learner }: { learner: Learner }) => (
    <div className="text-xs text-muted-foreground mt-1 space-y-0.5">
      <p>ID: <span className="font-mono font-medium text-foreground">{learner.learner_uid}</span></p>
      <p className="flex items-center gap-1">
        Code:
        <span className="font-mono font-medium text-foreground">
          {revealedCodes.has(learner.id) ? learner.secret_code : '••••••••'}
        </span>
        <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => toggleReveal(learner.id)}>
          {revealedCodes.has(learner.id) ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
        </Button>
      </p>
      {learner.class_name && <p>Class: {learner.class_name}</p>}
      {learner.stream && <p>Stream: {learner.stream}</p>}
      {learner.class_name && (() => {
        const names = learnerSubjectNames(learner);
        return (
          <p className="line-clamp-2" title={names.join(', ')}>
            Subjects: {names.length > 0 ? names.join(', ') : 'None assigned'}
            {names.length > 0 && !(learner.subject_ids?.length) && <span className="text-muted-foreground/80"> (class subjects)</span>}
          </p>
        );
      })()}
      {learner.gender && <p>Gender: {learner.gender}</p>}
      {learner.parent_contact && <p>Parent: {learner.parent_contact}</p>}
      <p>Started: {format(new Date(learner.mode_started_at || learner.approved_at || learner.created_at), 'dd MMM yyyy')}</p>
      {learner.ended_at && ENDED_STATUSES.includes(learner.status) && <p>Ended: {format(new Date(learner.ended_at), 'dd MMM yyyy')}</p>}
      {learner.learning_mode !== 'online' && learner.verification_note && (
        <p className="truncate" title={learner.verification_note}>Verified: {learner.verification_note}</p>
      )}
      <p className="capitalize">Joined via: {learner.enrollment_type?.replace('_', ' ') || 'invitation'}</p>
    </div>
  );

  return (
    <div className="container mx-auto px-4 py-6 space-y-4">
      {/* Enrollment statistics — online learners never count as physical */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {([
          ['physical', 'Active Physical', tabCount.physical, SchoolIcon],
          ['online', 'Active Online', tabCount.online, MonitorSmartphone],
          ['pending', 'Pending Enrollments', tabCount.pending, UserPlus],
          ['former', 'Former Learners', tabCount.former, History],
        ] as const).map(([key, label, value, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`flex min-w-0 items-center gap-2 rounded-lg border p-3 text-left transition-colors ${
              tab === key ? 'border-primary bg-primary/5' : 'border-border bg-card hover:bg-accent'
            }`}
          >
            <Icon className="h-4 w-4 shrink-0 text-primary" />
            <span className="min-w-0">
              <span className="block text-lg font-bold leading-none">{value}</span>
              <span className="block truncate text-[11px] text-muted-foreground">{label}</span>
            </span>
          </button>
        ))}
      </div>
      {stats && (
        <p className="text-xs text-muted-foreground">
          {stats.unique_learners} unique learner{stats.unique_learners === 1 ? '' : 's'} currently associated with this school
          {stats.suspended ? ` (${stats.suspended} suspended)` : ''}. Online learners are not counted as physical learners.
        </p>
      )}

      <div className="flex items-center justify-between flex-wrap gap-2">
        <Tabs value={tab} onValueChange={(v) => setTab(v as ListTab)} className="min-w-0 max-w-full">
          <TabsList className="h-auto max-w-full flex-wrap justify-start">
            <TabsTrigger value="physical" className="text-xs sm:text-sm">Physical ({grouped.physical.length})</TabsTrigger>
            <TabsTrigger value="online" className="text-xs sm:text-sm">Online ({grouped.online.length})</TabsTrigger>
            <TabsTrigger value="pending" className="text-xs sm:text-sm">Pending ({tabCount.pending})</TabsTrigger>
            <TabsTrigger value="former" className="text-xs sm:text-sm">Former ({grouped.former.length})</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={() => { setTab('pending'); setInviteSignal((n) => n + 1); }}>
            <UserPlus className="h-4 w-4 mr-1" /> Invite
          </Button>
          {tab !== 'pending' && (
            <>
              <Button size="sm" variant="outline" onClick={downloadClassList}>
                <Download className="h-4 w-4 mr-1" /> Class List
              </Button>
              <div className="flex rounded-md border border-border overflow-hidden">
                <Button variant={view === 'grid' ? 'secondary' : 'ghost'} size="icon" className="h-8 w-8 rounded-none" onClick={() => setView('grid')} title="Grid view">
                  <LayoutGrid className="h-4 w-4" />
                </Button>
                <Button variant={view === 'list' ? 'secondary' : 'ghost'} size="icon" className="h-8 w-8 rounded-none" onClick={() => setView('list')} title="List view">
                  <List className="h-4 w-4" />
                </Button>
              </div>
            </>
          )}
        </div>
      </div>

      {tab === 'pending' && (
        <LearnerRequestsAndInvites
          schoolId={schoolId}
          schoolName={school?.name || undefined}
          onChanged={fetchData}
          openInviteSignal={inviteSignal}
        />
      )}

      {/* Edit Learner Dialog */}
      <Dialog open={!!editingLearner} onOpenChange={(open) => { if (!open) setEditingLearner(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit {editingLearner?.full_name}</DialogTitle></DialogHeader>
          <div className="space-y-3 max-h-[70vh] overflow-y-auto">
            <div>
              <Label>Class</Label>
              <Select value={editClassId} onValueChange={changeEditClass}>
                <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                <SelectContent>
                  {availableClasses.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {editClassId && (
              <div>
                <Label>Stream</Label>
                {editStreams.length > 0 ? (
                  <Select value={editStream} onValueChange={setEditStream}>
                    <SelectTrigger><SelectValue placeholder="Select stream" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No stream</SelectItem>
                      {editStreams.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                ) : (
                  <p className="text-xs text-muted-foreground mt-1">This class has no streams.</p>
                )}
              </div>
            )}
            {editClassId && (() => {
              const classSubjects = editClass?.subject_ids ?? [];
              // Learners only take subjects that belong to their class.
              const ordered = schoolSubjects.filter(s => classSubjects.includes(s.id));
              return (
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Label>Subjects</Label>
                    {classSubjects.length > 0 && !sameIdSet(editSubjects, classSubjects) && (
                      <Button type="button" variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => setEditSubjects(classSubjects)}>
                        Use class subjects
                      </Button>
                    )}
                  </div>
                  {ordered.length === 0 ? (
                    <p className="text-xs text-muted-foreground mt-1">{editClass?.name ?? 'This class'} has no subjects yet. Add them by editing the class under Classes.</p>
                  ) : (
                    <div className="mt-1 max-h-48 overflow-y-auto rounded-md border border-border p-2 grid grid-cols-2 gap-2">
                      {ordered.map(s => (
                        <label key={s.id} className="flex min-w-0 items-center gap-2 text-sm">
                          <Checkbox checked={editSubjects.includes(s.id)} onCheckedChange={() => toggleEditSubject(s.id)} />
                          <span className="truncate">{s.name}</span>
                        </label>
                      ))}
                    </div>
                  )}
                  {ordered.length > 0 && <p className="text-xs text-muted-foreground mt-1">
                    {sameIdSet(editSubjects, classSubjects)
                      ? `Follows ${editClass?.name ?? 'the class'} subjects, including future changes.`
                      : `${editSubjects.length} subject${editSubjects.length === 1 ? '' : 's'} chosen for this learner.`}
                  </p>}
                </div>
              );
            })()}
            <Button onClick={saveEditLearner} disabled={editSaving || !editClassId} className="w-full">
              {editSaving ? 'Saving…' : 'Save Changes'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Change enrollment type / transfer or end physical enrollment */}
      <Dialog open={!!modeTarget} onOpenChange={(o) => { if (!o) setModeTarget(null); }}>
        <DialogContent className="max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-1.5rem)] max-w-md gap-3 overflow-y-auto rounded-lg p-4 sm:p-6">
          <DialogHeader className="pr-6 text-left">
            <DialogTitle className="text-base sm:text-lg">
              {modeTarget?.ending
                ? `Transfer or end physical enrollment`
                : modeTarget?.mode === 'physical' ? 'Convert to Physical Learner' : 'Change to Online Learner'}
            </DialogTitle>
          </DialogHeader>
          {modeTarget && (
            <div className="space-y-3 text-sm">
              <p className="text-muted-foreground">
                {modeTarget.learner.full_name} keeps the same SOMA account. The change and its date are saved in the enrollment history.
              </p>
              {modeTarget.ending && (
                <div className="grid gap-2" role="radiogroup" aria-label="After physical attendance ends">
                  {([
                    ['online', 'Continue as Online Learner', 'Physical enrollment ends; online access for their class continues.'],
                    ['end', 'End relationship with this school', 'The learner leaves (e.g. transfers). Access to this school ends.'],
                  ] as const).map(([value, title, hint]) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={modeEndChoice === value}
                      onClick={() => setModeEndChoice(value)}
                      className={`rounded-lg border p-3 text-left ${modeEndChoice === value ? 'border-primary bg-primary/10' : 'border-border hover:bg-accent'}`}
                    >
                      <span className="block font-semibold">{title}</span>
                      <span className="block text-xs text-muted-foreground">{hint}</span>
                    </button>
                  ))}
                </div>
              )}
              {!(modeTarget.ending && modeEndChoice === 'end') && (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="mode-date">Effective date</Label>
                      <Input id="mode-date" type="date" max={today()} value={modeDate} onChange={(e) => setModeDate(e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>{modeTarget.mode === 'online' ? 'Online class' : 'Class'}</Label>
                      <Select value={modeClassId} onValueChange={setModeClassId}>
                        <SelectTrigger><SelectValue placeholder="Keep current" /></SelectTrigger>
                        <SelectContent>
                          {availableClasses.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  {modeTarget.mode === 'online' && (
                    <p className="text-xs text-muted-foreground">Online learners only see resources and work set for their class.</p>
                  )}
                  <div className="space-y-1.5">
                    <Label htmlFor="mode-note">
                      {modeTarget.mode === 'physical' ? 'How was the physical admission verified?' : 'Note (optional)'}
                    </Label>
                    <Textarea
                      id="mode-note"
                      rows={2}
                      value={modeNote}
                      onChange={(e) => setModeNote(e.target.value)}
                      placeholder={modeTarget.mode === 'physical' ? 'e.g. Admission no. 2026/014, fees receipt seen' : 'e.g. Moved away, continues online'}
                    />
                  </div>
                </>
              )}
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button variant="outline" onClick={() => setModeTarget(null)}>Cancel</Button>
                <Button
                  onClick={saveModeChange}
                  disabled={modeSaving || (modeTarget.mode === 'physical' && !modeNote.trim())}
                  variant={modeTarget.ending && modeEndChoice === 'end' ? 'destructive' : 'default'}
                >
                  {modeSaving ? 'Saving…' : modeTarget.ending && modeEndChoice === 'end' ? 'End enrollment' : 'Confirm change'}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Enrollment history */}
      <Dialog open={!!historyFor} onOpenChange={(o) => { if (!o) setHistoryFor(null); }}>
        <DialogContent className="max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-1.5rem)] max-w-md overflow-y-auto rounded-lg p-4 sm:p-6">
          <DialogHeader className="pr-6 text-left">
            <DialogTitle className="text-base">Enrollment history — {historyFor?.full_name}</DialogTitle>
          </DialogHeader>
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">No recorded changes yet.</p>
          ) : (
            <ol className="space-y-2">
              {history.map((e) => (
                <li key={e.id} className="rounded-lg border border-border p-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="font-semibold text-sm">{eventLabel(e.event_type)}</span>
                    <span className="text-muted-foreground">{format(new Date(e.effective_at), 'dd MMM yyyy')}</span>
                  </div>
                  <p className="text-muted-foreground">
                    {e.from_mode && e.to_mode && e.from_mode !== e.to_mode
                      ? `${modeLabel(e.from_mode)} → ${modeLabel(e.to_mode)}`
                      : modeLabel(e.to_mode || e.from_mode)}
                    {e.to_status ? ` · ${e.to_status.replace('_', ' ')}` : ''}
                    {e.class_name ? ` · ${e.class_name}` : ''}
                    {e.stream ? ` · ${e.stream}` : ''}
                  </p>
                  {e.note && <p className="mt-0.5 italic text-muted-foreground">“{e.note}”</p>}
                </li>
              ))}
            </ol>
          )}
        </DialogContent>
      </Dialog>

      {tab !== 'pending' && (
        <>
      <div className="flex gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search by name, ID or class..." className="pl-8" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Select value={filterClass} onValueChange={setFilterClass}>
          <SelectTrigger className="w-[140px]"><SelectValue placeholder="All Classes" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Classes</SelectItem>
            {availableClasses.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="text-center py-8 text-muted-foreground">Loading learners...</div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center">
            <UserPlus className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">
              {grouped[tab].length === 0
                ? tab === 'online' ? 'No online learners yet.' : tab === 'former' ? 'No former learners.' : 'No physical learners yet.'
                : 'No learners match your search.'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className={view === 'grid' ? 'grid gap-3 sm:grid-cols-2 xl:grid-cols-3' : 'grid gap-2 sm:grid-cols-2'}>
          {filtered.map(learner => (
            <Card key={learner.id} className="min-w-0">
              <CardContent className={view === 'grid' ? 'p-4' : 'py-3 px-4'}>
                <div className="flex items-start gap-3">
                  <Avatar className={view === 'grid' ? 'h-12 w-12 shrink-0' : 'h-10 w-10 shrink-0'}>
                    <AvatarImage src={avatarFor(learner)} alt={learner.full_name} />
                    <AvatarFallback className="text-xs">{initials(learner.full_name)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-medium text-sm truncate">{learner.full_name}</span>
                      <Badge variant="outline" className="text-[10px]">{modeLabel(learner.learning_mode)}</Badge>
                      <Badge variant={statusColor(learner.status)} className="text-[10px]">{statusLabel(learner)}</Badge>
                    </div>
                    {view === 'grid' ? <LearnerMeta learner={learner} /> : (
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {[learner.class_name, learner.stream].filter(Boolean).join(' · ') || 'No class'} · since{' '}
                        {format(new Date(learner.mode_started_at || learner.approved_at || learner.created_at), 'dd MMM yyyy')}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-0.5 mt-2 pt-2 border-t border-border/60">
                  <ActionButtons learner={learner} />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
        </>
      )}
    </div>
  );
};
