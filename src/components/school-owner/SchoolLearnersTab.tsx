import { useState, useEffect } from 'react';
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
  LayoutGrid, List, Activity, Download,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { useSchoolClassOptions } from '@/hooks/useSchoolClassOptions';
import { LearnerRequestsAndInvites } from '@/components/school-owner/LearnerRequestsAndInvites';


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
}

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
  const [search, setSearch] = useState('');
  const [filterClass, setFilterClass] = useState('all');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [revealedCodes, setRevealedCodes] = useState<Set<string>>(new Set());

  // Edit state
  const [editingLearner, setEditingLearner] = useState<Learner | null>(null);
  const [editClassId, setEditClassId] = useState('');
  const [editStream, setEditStream] = useState('none');

  const { classes: availableClasses, subjects: schoolSubjects } = useSchoolClassOptions(schoolId);
  const editStreams = (availableClasses.find(c => c.id === editClassId)?.streams || []).filter(Boolean);


  useEffect(() => { fetchData(); }, [schoolId]);

  const fetchData = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('school_learners')
      .select('*')
      .eq('school_id', schoolId)
      .order('created_at', { ascending: false });
    const rows = (data as Learner[]) || [];
    setLearners(rows);
    setLoading(false);

    const ids = Array.from(new Set(rows.map(l => l.auth_user_id || l.user_id).filter(Boolean))) as string[];
    if (ids.length > 0) {
      const { data: profs } = await supabase
        .from('profiles')
        .select('id, avatar_url')
        .in('id', ids);
      const map: Record<string, string> = {};
      ((profs as any[]) || []).forEach(p => { if (p.avatar_url) map[p.id] = p.avatar_url; });
      setAvatars(map);
    }
  };

  const avatarFor = (l: Learner) => avatars[(l.auth_user_id || l.user_id) as string] || undefined;

  const openEditDialog = (learner: Learner) => {
    setEditingLearner(learner);
    // Prefer the class_id if stored; otherwise match by name from the school's classes.
    const matchingClass = learner.class_id
      ? availableClasses.find(c => c.id === learner.class_id)
      : availableClasses.find(c => c.name === learner.class_name);
    setEditClassId(matchingClass?.id || '');
    setEditStream(learner.stream || 'none');
  };

  const saveEditLearner = async () => {
    if (!editingLearner) return;
    const selectedClass = availableClasses.find(c => c.id === editClassId);
    const streams = (selectedClass?.streams || []).filter(Boolean);
    const { error } = await supabase
      .from('school_learners')
      .update({
        class_id: selectedClass?.id || null,
        class_name: selectedClass?.name || editingLearner.class_name,
        stream: streams.length > 0 && editStream !== 'none' ? editStream : null,
      } as any)
      .eq('id', editingLearner.id);
    if (error) { toast.error('Failed to update learner'); return; }
    toast.success('Learner updated');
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

  const filtered = learners.filter(l => {
    const matchSearch = l.full_name.toLowerCase().includes(search.toLowerCase()) || l.learner_uid.toLowerCase().includes(search.toLowerCase());
    const matchClass = filterClass === 'all' || l.class_name === availableClasses.find(c => c.id === filterClass)?.name;
    return matchSearch && matchClass;
  });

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
        <div><b>No. of learners:</b> ${filtered.length}</div>
        <div><b>Generated:</b> ${escapeHtml(generatedAt)}</div>
        <div><b>Reference:</b> ${escapeHtml(ref)}</div>
      </div>
      <table>
        <thead><tr>
          <th>#</th><th>Learner Name</th><th>Learner ID</th><th>Class</th><th>Stream</th>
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

  const ActionButtons = ({ learner }: { learner: Learner }) => (
    <>
      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openActivity(learner)} title="View learner activity">
        <Activity className="h-3.5 w-3.5" />
      </Button>
      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditDialog(learner)} title="Edit class">
        <Pencil className="h-3.5 w-3.5" />
      </Button>
      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => copyCredentials(learner)} title="Copy credentials">
        <Copy className="h-3.5 w-3.5" />
      </Button>
      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => resetCode(learner.id)} title="Reset secret code">
        <RefreshCw className="h-3.5 w-3.5" />
      </Button>
      {!ENDED_STATUSES.includes(learner.status) && (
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
      {learner.gender && <p>Gender: {learner.gender}</p>}
      {learner.parent_contact && <p>Parent: {learner.parent_contact}</p>}
      <p>Joined: {format(new Date(learner.created_at), 'dd MMM yyyy, HH:mm')}</p>
      {learner.approved_at && <p>Approved: {format(new Date(learner.approved_at), 'dd MMM yyyy')}</p>}
      <p className="capitalize">Enrollment: {learner.enrollment_type?.replace('_', ' ') || 'invitation'}</p>
    </div>
  );

  return (
    <div className="container mx-auto px-4 py-6 space-y-4">
      <LearnerRequestsAndInvites schoolId={schoolId} onChanged={fetchData} />
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-lg font-bold">Learners ({learners.length})</h2>
        <div className="flex items-center gap-2">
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
        </div>
      </div>

      {/* Edit Learner Dialog */}
      <Dialog open={!!editingLearner} onOpenChange={(open) => { if (!open) setEditingLearner(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit {editingLearner?.full_name}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Class</Label>
              <Select value={editClassId} onValueChange={(v) => { setEditClassId(v); setEditStream('none'); }}>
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
            {editClassId && (
              <div>
                <Label className="text-xs text-muted-foreground">Subjects for {availableClasses.find(c => c.id === editClassId)?.name}</Label>
                <div className="flex flex-wrap gap-1 mt-1">
                  {schoolSubjects
                    .filter(s => availableClasses.find(c => c.id === editClassId)?.subject_ids?.includes(s.id))
                    .map(s => (
                      <Badge key={s.id} variant="outline" className="text-[10px]">{s.name}</Badge>
                    ))}
                </div>
              </div>
            )}
            <Button onClick={saveEditLearner} className="w-full">Save Changes</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search by name or ID..." className="pl-8" value={search} onChange={e => setSearch(e.target.value)} />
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
              {learners.length === 0 ? 'No learners registered yet.' : 'No learners match your search.'}
            </p>
          </CardContent>
        </Card>
      ) : view === 'grid' ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map(learner => (
            <Card key={learner.id}>
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <Avatar className="h-12 w-12 shrink-0">
                    <AvatarImage src={avatarFor(learner)} alt={learner.full_name} />
                    <AvatarFallback className="text-xs">{initials(learner.full_name)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm truncate">{learner.full_name}</span>
                      <Badge variant={statusColor(learner.status)} className="text-[10px]">{learner.status}</Badge>
                    </div>
                    <LearnerMeta learner={learner} />
                  </div>
                </div>
                <div className="flex items-center justify-end gap-0.5 mt-2 pt-2 border-t border-border/60">
                  <ActionButtons learner={learner} />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {filtered.map(learner => (
            <Card key={learner.id}>
              <CardContent className="py-3 px-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <Avatar className="h-10 w-10 shrink-0">
                      <AvatarImage src={avatarFor(learner)} alt={learner.full_name} />
                      <AvatarFallback className="text-xs">{initials(learner.full_name)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-sm">{learner.full_name}</span>
                        <Badge variant={statusColor(learner.status)} className="text-[10px]">{learner.status}</Badge>
                        {learner.enrollment_type === 'application' && (
                          <Badge variant="outline" className="text-[10px]">App</Badge>
                        )}
                      </div>
                      <LearnerMeta learner={learner} />
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    <ActionButtons learner={learner} />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
