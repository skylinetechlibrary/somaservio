import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Trash2, Upload, Loader2, Pencil } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { uploadToR2, deleteFromR2 } from '@/lib/r2';
import { HeroBannerEditor } from '@/components/school-owner/HeroBannerEditor';

const R2_PROXY_PREFIX = '/functions/v1/r2-public/school-admin-photos/';
const extractR2Path = (url?: string | null): string | null => {
  if (!url) return null;
  const idx = url.indexOf(R2_PROXY_PREFIX);
  if (idx === -1) return null;
  const rest = url.slice(idx + R2_PROXY_PREFIX.length).split('?')[0];
  try { return decodeURIComponent(rest); } catch { return rest; }
};

interface Props { schoolId: string; }

type Member = {
  id: string; school_id: string; name: string; role: string; title?: string | null;
  photo_url?: string | null; bio?: string | null; display_order: number;
  category?: string; qualifications?: string | null; years_experience?: string | null;
  department?: string | null; email?: string | null; phone?: string | null;
  office_location?: string | null; office_hours?: string | null;
};
type Department = { id: string; school_id: string; name: string; description?: string | null; head_name?: string | null; email?: string | null; phone?: string | null; display_order: number };
type CoreValue = { id: string; school_id: string; title: string; description?: string | null; icon?: string | null; display_order: number };

const LEADERSHIP_ROLES = [
  'Head Teacher / Principal', 'Deputy Head Teacher', 'Director of Studies', 'Academic Registrar',
  'Bursar', 'School Administrator', 'ICT Administrator', 'Dean of Students', 'Librarian',
  'Guidance & Counselling Officer', 'School Nurse', 'Discipline Master', 'Discipline Mistress',
  'Careers Master', 'Other',
];
const BOARD_ROLES = ['Board Chairperson', 'Board Member', 'PTA Chairperson', 'School Management Committee', 'Governor', 'Other'];
const VALUE_ICONS = ['excellence','integrity','respect','discipline','teamwork','innovation','accountability','compassion'];

export const SchoolAdminTab = ({ schoolId }: Props) => {
  const [members, setMembers] = useState<Member[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [values, setValues] = useState<CoreValue[]>([]);
  const [school, setSchool] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const fetchAll = async () => {
    setLoading(true);
    const [{ data: m }, { data: d }, { data: v }, { data: s }] = await Promise.all([
      supabase.from('school_administration').select('*').eq('school_id', schoolId).order('display_order'),
      (supabase as any).from('school_departments').select('*').eq('school_id', schoolId).order('display_order'),
      (supabase as any).from('school_core_values').select('*').eq('school_id', schoolId).order('display_order'),
      supabase.from('schools').select('head_teacher_message, head_teacher_photo_url, postal_address, office_hours').eq('id', schoolId).single(),
    ]);
    setMembers((m as any) || []);
    setDepartments((d as any) || []);
    setValues((v as any) || []);
    setSchool(s || {});
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, [schoolId]);

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="mb-4">
        <h2 className="text-lg font-semibold">Team & Administration</h2>
        <p className="text-sm text-muted-foreground">Manage everything that appears on your public Administration page.</p>
      </div>
      <Tabs defaultValue="leadership" className="w-full">
        <TabsList className="w-full flex-wrap h-auto justify-start">
          <TabsTrigger value="leadership">Leadership</TabsTrigger>
          <TabsTrigger value="board">Board</TabsTrigger>
          <TabsTrigger value="departments">Departments</TabsTrigger>
          <TabsTrigger value="values">Core Values</TabsTrigger>
          <TabsTrigger value="message">Head Teacher Message</TabsTrigger>
          <TabsTrigger value="hero">Hero Banner</TabsTrigger>
        </TabsList>

        <TabsContent value="hero" className="mt-4">
          <HeroBannerEditor schoolId={schoolId} page="administration" pageLabel="Administration" />
        </TabsContent>


        <TabsContent value="leadership" className="mt-4">
          <MembersManager
            title="Leadership Members" category="leadership" roles={LEADERSHIP_ROLES}
            schoolId={schoolId} members={members.filter(m => (m.category || 'leadership') === 'leadership')}
            departments={departments}
            onChanged={fetchAll} loading={loading} showLeadershipFields
          />
        </TabsContent>
        <TabsContent value="board" className="mt-4">
          <MembersManager
            title="Board / Governance" category="board" roles={BOARD_ROLES}
            schoolId={schoolId} members={members.filter(m => m.category === 'board')}
            onChanged={fetchAll} loading={loading}
          />
        </TabsContent>
        <TabsContent value="departments" className="mt-4">
          <DepartmentsManager schoolId={schoolId} departments={departments} onChanged={fetchAll} loading={loading} />
        </TabsContent>
        <TabsContent value="values" className="mt-4">
          <ValuesManager schoolId={schoolId} values={values} onChanged={fetchAll} loading={loading} />
        </TabsContent>
        <TabsContent value="message" className="mt-4">
          <HeadTeacherMessageEditor
            schoolId={schoolId}
            initial={school}
            headTeacher={members.find(m => (m.category || 'leadership') === 'leadership' && /head\s*teacher|principal/i.test(m.role || m.title || ''))}
            onSaved={fetchAll}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
};

// ---------- Photo upload helper (Cloudflare R2) ----------
const uploadPhoto = async (file: File, schoolId: string, folder: string): Promise<string> => {
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
  const path = `${schoolId}/${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { publicUrl } = await uploadToR2('school-admin-photos', path, file, file.type || 'image/jpeg');
  return publicUrl;
};

// ---------- Members Manager ----------
const MembersManager = ({ title, category, roles, schoolId, members, departments = [], onChanged, loading, showLeadershipFields }: any) => {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Member | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const emptyForm = { name: '', role: roles[0], title: '', qualifications: '', years_experience: '', department: '', email: '', phone: '', office_location: '', office_hours: '', bio: '', photo_url: '' };
  const [form, setForm] = useState<any>(emptyForm);

  const openNew = () => { setEditing(null); setForm(emptyForm); setOpen(true); };
  const openEdit = (m: Member) => {
    setEditing(m);
    setForm({ ...emptyForm, ...m });
    setOpen(true);
  };

  const handleFile = async (f: File) => {
    setUploading(true);
    try {
      const url = await uploadPhoto(f, schoolId, category);
      setForm((p: any) => ({ ...p, photo_url: url }));
    } catch { toast.error('Photo upload failed'); } finally { setUploading(false); }
  };

  const save = async () => {
    if (!form.name || !form.role) { toast.error('Name and role are required'); return; }
    setSaving(true);
    const payload = { ...form, category, school_id: schoolId };
    Object.keys(payload).forEach(k => { if (payload[k] === '') payload[k] = null; });
    const oldPhotoUrl = editing?.photo_url || null;
    const { error } = editing
      ? await supabase.from('school_administration').update(payload).eq('id', editing.id)
      : await supabase.from('school_administration').insert({ ...payload, display_order: members.length });
    setSaving(false);
    if (error) return toast.error('Save failed');
    // Clean up old R2 photo if replaced
    if (oldPhotoUrl && oldPhotoUrl !== form.photo_url) {
      const oldPath = extractR2Path(oldPhotoUrl);
      if (oldPath) deleteFromR2('school-admin-photos', oldPath).catch(() => {});
    }
    toast.success('Saved');
    setOpen(false); onChanged();
  };

  const remove = async (id: string) => {
    if (!confirm('Remove this member?')) return;
    const { error } = await supabase.from('school_administration').delete().eq('id', id);
    if (error) return toast.error('Failed to remove');
    toast.success('Removed'); onChanged();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">{title}</h3>
        <Button size="sm" onClick={openNew}><Plus className="h-4 w-4 mr-1" />Add</Button>
      </div>
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-20 rounded bg-muted animate-pulse" />)}</div>
      ) : members.length === 0 ? (
        <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">No entries yet.</CardContent></Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {members.map((m: Member) => (
            <Card key={m.id}>
              <CardContent className="p-4 flex items-start gap-3">
                <Avatar className="h-12 w-12"><AvatarImage src={m.photo_url || undefined} /><AvatarFallback>{m.name.split(' ').map(n => n[0]).join('').toUpperCase()}</AvatarFallback></Avatar>
                <div className="flex-1 min-w-0">
                  <p className="font-medium">{m.name}</p>
                  <p className="text-xs text-primary">{m.role}</p>
                  {m.department && <Badge variant="secondary" className="text-[10px] mt-1">{m.department}</Badge>}
                </div>
                <Button variant="ghost" size="icon" onClick={() => openEdit(m)}><Pencil className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" onClick={() => remove(m.id)} className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? 'Edit Member' : 'Add Member'}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <Avatar className="h-16 w-16"><AvatarImage src={form.photo_url || undefined} /><AvatarFallback>{form.name ? form.name.split(' ').map((n:string)=>n[0]).join('').toUpperCase() : '?'}</AvatarFallback></Avatar>
              <label className="cursor-pointer">
                <input type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} />
                <span className="inline-flex items-center gap-1.5 text-sm px-3 py-1.5 border rounded-md hover:bg-muted">
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  {form.photo_url ? 'Change photo' : 'Upload photo'}
                </span>
              </label>
            </div>
            <Field label="Name *"><Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Role *">
              <Select value={form.role} onValueChange={v => setForm({ ...form, role: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{roles.map((r:string) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            {form.role === 'Other' && <Field label="Custom Role Title"><Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></Field>}
            {showLeadershipFields && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Qualifications"><Input value={form.qualifications} onChange={e => setForm({ ...form, qualifications: e.target.value })} placeholder="M.Ed, B.Ed" /></Field>
                  <Field label="Years Experience"><Input value={form.years_experience} onChange={e => setForm({ ...form, years_experience: e.target.value })} placeholder="10+ Years" /></Field>
                </div>
                <Field label="Department">
                  <Select value={form.department} onValueChange={v => setForm({ ...form, department: v })}>
                    <SelectTrigger><SelectValue placeholder={departments.length ? 'Choose department' : 'No departments yet'} /></SelectTrigger>
                    <SelectContent>
                      {departments.map((d: Department) => (
                        <SelectItem key={d.id} value={d.name}>{d.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Email"><Input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></Field>
                  <Field label="Phone"><Input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></Field>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Office Location"><Input value={form.office_location} onChange={e => setForm({ ...form, office_location: e.target.value })} /></Field>
                  <Field label="Office Hours"><Input value={form.office_hours} onChange={e => setForm({ ...form, office_hours: e.target.value })} placeholder="Mon-Fri 8-4" /></Field>
                </div>
              </>
            )}
            <Button onClick={save} disabled={saving} className="w-full">{saving ? 'Saving...' : 'Save'}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

const DepartmentsManager = ({ schoolId, departments, onChanged, loading }: any) => {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const empty = { name: '', description: '', head_name: '', email: '', phone: '' };
  const [f, setF] = useState<any>(empty);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!f.name) return toast.error('Name is required');
    setSaving(true);
    const payload = { ...f, school_id: schoolId };
    Object.keys(payload).forEach(k => { if (payload[k] === '') payload[k] = null; });
    const { error } = editing
      ? await (supabase as any).from('school_departments').update(payload).eq('id', editing.id)
      : await (supabase as any).from('school_departments').insert({ ...payload, display_order: departments.length });
    setSaving(false);
    if (error) return toast.error('Save failed');
    toast.success('Saved'); setOpen(false); onChanged();
  };
  const remove = async (id: string) => {
    if (!confirm('Delete this department?')) return;
    await (supabase as any).from('school_departments').delete().eq('id', id);
    toast.success('Removed'); onChanged();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Departments</h3>
        <Button size="sm" onClick={() => { setEditing(null); setF(empty); setOpen(true); }}><Plus className="h-4 w-4 mr-1" />Add</Button>
      </div>
      {loading ? null : departments.length === 0 ? (
        <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">No departments yet.</CardContent></Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {departments.map((d: Department) => (
            <Card key={d.id}>
              <CardContent className="p-4 flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <p className="font-medium">{d.name}</p>
                  {d.description && <p className="text-xs text-muted-foreground line-clamp-2">{d.description}</p>}
                  {d.head_name && <p className="text-xs mt-1">Head: <b>{d.head_name}</b></p>}
                </div>
                <Button variant="ghost" size="icon" onClick={() => { setEditing(d); setF({ ...empty, ...d }); setOpen(true); }}><Pencil className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" onClick={() => remove(d.id)} className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? 'Edit Department' : 'Add Department'}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Field label="Name *"><Input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
            <Field label="Description"><Textarea rows={2} value={f.description} onChange={e => setF({ ...f, description: e.target.value })} /></Field>
            <Field label="Department Head"><Input value={f.head_name} onChange={e => setF({ ...f, head_name: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Email"><Input type="email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} /></Field>
              <Field label="Phone"><Input value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} /></Field>
            </div>
            <Button onClick={save} disabled={saving} className="w-full">{saving ? 'Saving...' : 'Save'}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

const ValuesManager = ({ schoolId, values, onChanged, loading }: any) => {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<CoreValue | null>(null);
  const empty = { title: '', description: '', icon: 'excellence' };
  const [f, setF] = useState<any>(empty);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!f.title) return toast.error('Title required');
    setSaving(true);
    const payload = { ...f, school_id: schoolId };
    const { error } = editing
      ? await (supabase as any).from('school_core_values').update(payload).eq('id', editing.id)
      : await (supabase as any).from('school_core_values').insert({ ...payload, display_order: values.length });
    setSaving(false);
    if (error) return toast.error('Save failed');
    toast.success('Saved'); setOpen(false); onChanged();
  };
  const remove = async (id: string) => {
    if (!confirm('Delete?')) return;
    await (supabase as any).from('school_core_values').delete().eq('id', id);
    toast.success('Removed'); onChanged();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Core Values</h3>
        <Button size="sm" onClick={() => { setEditing(null); setF(empty); setOpen(true); }}><Plus className="h-4 w-4 mr-1" />Add</Button>
      </div>
      {loading ? null : values.length === 0 ? (
        <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">No core values yet.</CardContent></Card>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {values.map((v: CoreValue) => (
            <Card key={v.id}>
              <CardContent className="p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-sm">{v.title}</p>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setEditing(v); setF({ ...empty, ...v }); setOpen(true); }}><Pencil className="h-3.5 w-3.5" /></Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => remove(v.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                  </div>
                </div>
                {v.description && <p className="text-xs text-muted-foreground mt-1 line-clamp-3">{v.description}</p>}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? 'Edit Core Value' : 'Add Core Value'}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Field label="Title *"><Input value={f.title} onChange={e => setF({ ...f, title: e.target.value })} /></Field>
            <Field label="Icon">
              <Select value={f.icon} onValueChange={v => setF({ ...f, icon: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{VALUE_ICONS.map(i => <SelectItem key={i} value={i}>{i}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Description"><Textarea rows={3} value={f.description} onChange={e => setF({ ...f, description: e.target.value })} /></Field>
            <Button onClick={save} disabled={saving} className="w-full">{saving ? 'Saving...' : 'Save'}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

const HeadTeacherMessageEditor = ({ schoolId, initial, headTeacher, onSaved }: any) => {
  const [message, setMessage] = useState('');
  const [postal, setPostal] = useState('');
  const [hours, setHours] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!initial) return;
    setMessage(initial.head_teacher_message || '');
    setPostal(initial.postal_address || '');
    setHours(initial.office_hours || '');
  }, [initial]);

  const save = async () => {
    setSaving(true);
    const { error } = await supabase.from('schools').update({
      head_teacher_message: message || null,
      // Mirror the auto-detected head teacher's photo for backward compatibility
      head_teacher_photo_url: headTeacher?.photo_url || null,
      postal_address: postal || null,
      office_hours: hours || null,
    } as any).eq('id', schoolId);
    setSaving(false);
    if (error) return toast.error('Save failed');
    toast.success('Saved'); onSaved();
  };

  return (
    <Card><CardContent className="p-5 space-y-4">
      <div>
        <h3 className="font-semibold">Head Teacher Message & School Info</h3>
        <p className="text-xs text-muted-foreground">Shown at the top of your public Administration page. The Head Teacher is auto-detected from your Leadership list.</p>
      </div>

      {headTeacher ? (
        <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/40 border">
          <Avatar className="h-14 w-14">
            <AvatarImage src={headTeacher.photo_url || undefined} />
            <AvatarFallback>{headTeacher.name?.split(' ').map((n:string)=>n[0]).join('').slice(0,2).toUpperCase() || 'HT'}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="font-semibold text-sm">{headTeacher.name}</p>
            <p className="text-xs text-primary">{headTeacher.role || headTeacher.title}</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Auto-detected from Leadership</p>
          </div>
        </div>
      ) : (
        <div className="p-3 rounded-lg border border-dashed text-xs text-muted-foreground">
          No Head Teacher / Principal found in the Leadership list. Add one in the <b>Leadership</b> tab to auto-populate this section.
        </div>
      )}

      <Field label="Welcome / Leadership Message"><Textarea rows={6} value={message} onChange={e => setMessage(e.target.value)} placeholder="At [School], we are committed to..." /></Field>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Field label="P.O Box / Postal Address"><Input value={postal} onChange={e => setPostal(e.target.value)} /></Field>
        <Field label="Office Hours"><Input value={hours} onChange={e => setHours(e.target.value)} placeholder="Mon-Fri 8:00 AM - 5:00 PM" /></Field>
      </div>
      <Button onClick={save} disabled={saving}>{saving ? 'Saving...' : 'Save Changes'}</Button>
    </CardContent></Card>
  );
};

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="space-y-1.5"><Label className="text-xs">{label}</Label>{children}</div>
);
