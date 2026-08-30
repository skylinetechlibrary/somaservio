import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { uploadToR2 } from '@/lib/r2';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, Upload, FileText } from 'lucide-react';

interface Props { schoolId: string; }

/** Sanitize filename → safe R2 object key segment */
const safeName = (n: string) => n.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 120);

// ============ Extended Academic Info ============
const AcademicInfoSection = ({ schoolId }: Props) => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    academic_year: '',
    levels_offered: '',
    promotion_rate: '',
    academic_calendar_url: '',
    academic_calendar_link: '',
    learning_approach_summary: '',
    office_hours: '',
    office_days: '',
    google_maps_link: '',
  });

  useEffect(() => {
    (async () => {
      const { data } = await (supabase as any).from("school_academics")
        .select('*').eq('school_id', schoolId).maybeSingle();
      if (data) setForm(f => ({ ...f, ...Object.fromEntries(Object.entries(f).map(([k]) => [k, data[k] ?? ''])) }));
      setLoading(false);
    })();
  }, [schoolId]);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    try {
      const path = `academics/${schoolId}/calendar-${Date.now()}-${safeName(file.name)}`;
      const { publicUrl } = await uploadToR2('school-media', path, file, file.type);
      setForm(f => ({ ...f, academic_calendar_url: publicUrl }));
      toast.success('Calendar uploaded');
    } catch (err: any) {
      console.error('[calendar upload]', err);
      toast.error(err?.message || 'Upload failed');
    }
  };

  const save = async () => {
    setSaving(true);
    const payload: any = { school_id: schoolId, ...form };
    const { data: existing } = await (supabase as any).from("school_academics")
      .select('id').eq('school_id', schoolId).maybeSingle();
    const { error } = existing
      ? await (supabase as any).from("school_academics").update(payload).eq('school_id', schoolId)
      : await (supabase as any).from("school_academics").insert(payload);
    setSaving(false);
    error ? toast.error('Failed to save') : toast.success('Academic info saved');
  };

  if (loading) return <div className="h-24 bg-muted animate-pulse rounded-md" />;

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Academic Information</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Academic Year</Label>
            <Input value={form.academic_year} onChange={e => setForm(f => ({ ...f, academic_year: e.target.value }))} placeholder="2025 – 2026" />
          </div>
          <div className="space-y-2">
            <Label>Levels Offered</Label>
            <Input value={form.levels_offered} onChange={e => setForm(f => ({ ...f, levels_offered: e.target.value }))} placeholder="P.1 – P.7" />
          </div>
          <div className="space-y-2">
            <Label>Promotion Rate (optional)</Label>
            <Input value={form.promotion_rate} onChange={e => setForm(f => ({ ...f, promotion_rate: e.target.value }))} placeholder="96%" />
          </div>
          <div className="space-y-2">
            <Label>Academic Calendar Link</Label>
            <Input value={form.academic_calendar_link} onChange={e => setForm(f => ({ ...f, academic_calendar_link: e.target.value }))} placeholder="https://..." />
          </div>
        </div>
        <div className="space-y-2">
          <Label>Academic Calendar Upload</Label>
          <div className="flex items-center gap-2">
            <Input type="file" accept=".pdf,.doc,.docx,image/*" onChange={handleFile} />
            {form.academic_calendar_url && <a href={form.academic_calendar_url} target="_blank" rel="noreferrer" className="text-xs text-primary underline">View</a>}
          </div>
        </div>
        <div className="space-y-2">
          <Label>Learning Approach Summary</Label>
          <Textarea rows={3} value={form.learning_approach_summary} onChange={e => setForm(f => ({ ...f, learning_approach_summary: e.target.value }))} />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Office Hours</Label>
            <Input value={form.office_hours} onChange={e => setForm(f => ({ ...f, office_hours: e.target.value }))} placeholder="8:00 AM – 5:00 PM" />
          </div>
          <div className="space-y-2">
            <Label>Office Days</Label>
            <Input value={form.office_days} onChange={e => setForm(f => ({ ...f, office_days: e.target.value }))} placeholder="Mon – Fri" />
          </div>
        </div>
        <div className="space-y-2">
          <Label>Google Maps Link</Label>
          <Input value={form.google_maps_link} onChange={e => setForm(f => ({ ...f, google_maps_link: e.target.value }))} placeholder="https://maps.google.com/..." />
        </div>
        <Button onClick={save} disabled={saving}>{saving ? 'Saving...' : 'Save Academic Info'}</Button>
      </CardContent>
    </Card>
  );
};

// ============ Generic list manager helpers ============
function useListManager<T extends { id: string }>(table: string, schoolId: string, orderBy = 'display_order') {
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const load = async () => {
    setLoading(true);
    const { data } = await (supabase as any).from(table).select('*').eq('school_id', schoolId).order(orderBy, { ascending: true });
    setItems((data as T[]) || []);
    setLoading(false);
  };
  useEffect(() => { load(); }, [schoolId]);
  const save = async (item: any) => {
    const payload = { ...item, school_id: schoolId };
    const { error } = item.id
      ? await (supabase as any).from(table).update(payload).eq('id', item.id)
      : await (supabase as any).from(table).insert(payload);
    if (error) toast.error('Save failed'); else { toast.success('Saved'); load(); }
    return !error;
  };
  const remove = async (id: string) => {
    const { error } = await (supabase as any).from(table).delete().eq('id', id);
    if (error) toast.error('Delete failed'); else { toast.success('Deleted'); load(); }
  };
  return { items, loading, save, remove, reload: load };
}

// ============ Subjects ============
const SubjectsSection = ({ schoolId }: Props) => {
  const { items, save, remove } = useListManager<any>('school_subjects', schoolId);
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<any>({});
  const openNew = () => { setEdit({ name: '', icon: '', display_order: items.length, is_active: true }); setOpen(true); };
  const openEdit = (it: any) => { setEdit(it); setOpen(true); };
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">Subjects Offered</CardTitle>
        <Button size="sm" onClick={openNew}><Plus className="h-4 w-4 mr-1" />Add Subject</Button>
      </CardHeader>
      <CardContent className="space-y-2">
        {items.length === 0 && <p className="text-sm text-muted-foreground">No subjects yet.</p>}
        {items.map(s => (
          <div key={s.id} className="flex items-center justify-between p-2 border rounded-md">
            <div>
              <div className="text-sm font-medium">{s.name}</div>
              <div className="text-xs text-muted-foreground">Order: {s.display_order} · {s.is_active ? 'Active' : 'Inactive'}</div>
            </div>
            <div className="flex gap-1">
              <Button size="icon" variant="ghost" onClick={() => openEdit(s)}><Pencil className="h-4 w-4" /></Button>
              <Button size="icon" variant="ghost" onClick={() => remove(s.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
            </div>
          </div>
        ))}
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>{edit.id ? 'Edit' : 'Add'} Subject</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Name</Label><Input value={edit.name || ''} onChange={e => setEdit({ ...edit, name: e.target.value })} /></div>
              <div><Label>Icon (name, optional)</Label><Input value={edit.icon || ''} onChange={e => setEdit({ ...edit, icon: e.target.value })} placeholder="e.g. book-open" /></div>
              <div><Label>Display Order</Label><Input type="number" value={edit.display_order ?? 0} onChange={e => setEdit({ ...edit, display_order: parseInt(e.target.value) || 0 })} /></div>
              <div className="flex items-center gap-2"><Switch checked={!!edit.is_active} onCheckedChange={v => setEdit({ ...edit, is_active: v })} /><Label>Active</Label></div>
            </div>
            <DialogFooter><Button onClick={async () => { if (await save(edit)) setOpen(false); }}>Save</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
};

// ============ UNEB Results ============
const DIV_FIELDS = [
  { key: 'div1', label: 'Div I' },
  { key: 'div2', label: 'Div II' },
  { key: 'div3', label: 'Div III' },
  { key: 'div4', label: 'Div IV' },
  { key: 'div_u', label: 'U' },
] as const;

const GRADE_FIELDS = [
  { key: 'grade_a', label: 'A' },
  { key: 'grade_b', label: 'B' },
  { key: 'grade_c', label: 'C' },
  { key: 'grade_d', label: 'D' },
  { key: 'grade_e', label: 'E' },
  { key: 'grade_f', label: 'F' },
] as const;

export const isSecondaryLevel = (level?: string | null) => String(level || '').toUpperCase().startsWith('S');

const UnebSection = ({ schoolId }: Props) => {
  const { items, save, remove } = useListManager<any>('school_uneb_results', schoolId, 'year');
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<any>({});
  const openNew = () => { setEdit({ level: 'P.7', year: new Date().getFullYear(), candidates: 0, div1: 0, div2: 0, div3: 0, div4: 0, div_u: 0, grade_a: 0, grade_b: 0, grade_c: 0, grade_d: 0, grade_e: 0, grade_f: 0, pass_rate: 0, remarks: '' }); setOpen(true); };
  const fields = isSecondaryLevel(edit.level) ? GRADE_FIELDS : DIV_FIELDS;
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">UNEB Results</CardTitle>
        <Button size="sm" onClick={openNew}><Plus className="h-4 w-4 mr-1" />Add Record</Button>
      </CardHeader>
      <CardContent className="space-y-2">
        {items.length === 0 && <p className="text-sm text-muted-foreground">No UNEB records yet.</p>}
        {items.map(r => (
          <div key={r.id} className="flex items-center justify-between p-2 border rounded-md text-sm">
            <div>
              <div className="font-medium">{r.level} · {r.year} · {r.candidates} candidates</div>
              <div className="text-xs text-muted-foreground">
                {isSecondaryLevel(r.level)
                  ? GRADE_FIELDS.map(f => `${f.label}:${r[f.key] ?? 0}`).join(' ')
                  : DIV_FIELDS.map(f => `${f.label}:${r[f.key] ?? 0}`).join(' ')}
                {' '}· Pass {r.pass_rate}%
              </div>
            </div>
            <div className="flex gap-1">
              <Button size="icon" variant="ghost" onClick={() => { setEdit(r); setOpen(true); }}><Pencil className="h-4 w-4" /></Button>
              <Button size="icon" variant="ghost" onClick={() => remove(r.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
            </div>
          </div>
        ))}
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>{edit.id ? 'Edit' : 'Add'} UNEB Record</DialogTitle></DialogHeader>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Level</Label>
                <Select value={edit.level} onValueChange={v => setEdit({ ...edit, level: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="P.7">P.7</SelectItem>
                    <SelectItem value="S.4">S.4</SelectItem>
                    <SelectItem value="S.6">S.6</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div><Label>Year</Label><Input type="number" value={edit.year ?? ''} onChange={e => setEdit({ ...edit, year: parseInt(e.target.value) || 0 })} /></div>
              <div><Label>Candidates</Label><Input type="number" value={edit.candidates ?? 0} onChange={e => setEdit({ ...edit, candidates: parseInt(e.target.value) || 0 })} /></div>
              <div><Label>Pass Rate (%)</Label><Input type="number" step="0.01" value={edit.pass_rate ?? 0} onChange={e => setEdit({ ...edit, pass_rate: parseFloat(e.target.value) || 0 })} /></div>
              <div className="col-span-2 text-xs text-muted-foreground -mb-1">
                {isSecondaryLevel(edit.level) ? 'Secondary grades (%)' : 'Primary divisions (%)'}
              </div>
              {fields.map(f => (
                <div key={f.key}><Label>{f.label}</Label>
                  <Input type="number" value={edit[f.key] ?? 0} onChange={e => setEdit({ ...edit, [f.key]: parseInt(e.target.value) || 0 })} />
                </div>
              ))}
              <div className="col-span-2"><Label>Remarks</Label><Textarea rows={2} value={edit.remarks || ''} onChange={e => setEdit({ ...edit, remarks: e.target.value })} /></div>
            </div>
            <DialogFooter><Button onClick={async () => { if (await save(edit)) setOpen(false); }}>Save</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
};

// ============ Admission Requirements ============
const RequirementsSection = ({ schoolId }: Props) => {
  const { items, save, remove } = useListManager<any>('school_admission_requirements', schoolId);
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<any>({});
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">Admission Requirements</CardTitle>
        <Button size="sm" onClick={() => { setEdit({ name: '', is_required: true, display_order: items.length }); setOpen(true); }}><Plus className="h-4 w-4 mr-1" />Add</Button>
      </CardHeader>
      <CardContent className="space-y-2">
        {items.length === 0 && <p className="text-sm text-muted-foreground">No requirements yet.</p>}
        {items.map(r => (
          <div key={r.id} className="flex items-center justify-between p-2 border rounded-md text-sm">
            <div><div className="font-medium">{r.name}</div><div className="text-xs text-muted-foreground">{r.is_required ? 'Required' : 'Optional'} · Order {r.display_order}</div></div>
            <div className="flex gap-1">
              <Button size="icon" variant="ghost" onClick={() => { setEdit(r); setOpen(true); }}><Pencil className="h-4 w-4" /></Button>
              <Button size="icon" variant="ghost" onClick={() => remove(r.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
            </div>
          </div>
        ))}
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>{edit.id ? 'Edit' : 'Add'} Requirement</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Name</Label><Input value={edit.name || ''} onChange={e => setEdit({ ...edit, name: e.target.value })} /></div>
              <div><Label>Display Order</Label><Input type="number" value={edit.display_order ?? 0} onChange={e => setEdit({ ...edit, display_order: parseInt(e.target.value) || 0 })} /></div>
              <div className="flex items-center gap-2"><Switch checked={!!edit.is_required} onCheckedChange={v => setEdit({ ...edit, is_required: v })} /><Label>Required</Label></div>
            </div>
            <DialogFooter><Button onClick={async () => { if (await save(edit)) setOpen(false); }}>Save</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
};

// ============ Facilities ============
const FacilitiesSection = ({ schoolId }: Props) => {
  const { items, save, remove } = useListManager<any>('school_facilities', schoolId);
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<any>({});
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">School Facilities</CardTitle>
        <Button size="sm" onClick={() => { setEdit({ name: '', icon: '', description: '', display_order: items.length }); setOpen(true); }}><Plus className="h-4 w-4 mr-1" />Add</Button>
      </CardHeader>
      <CardContent className="space-y-2">
        {items.length === 0 && <p className="text-sm text-muted-foreground">No facilities yet.</p>}
        {items.map(f => (
          <div key={f.id} className="flex items-center justify-between p-2 border rounded-md text-sm">
            <div><div className="font-medium">{f.name}</div><div className="text-xs text-muted-foreground line-clamp-1">{f.description || '—'}</div></div>
            <div className="flex gap-1">
              <Button size="icon" variant="ghost" onClick={() => { setEdit(f); setOpen(true); }}><Pencil className="h-4 w-4" /></Button>
              <Button size="icon" variant="ghost" onClick={() => remove(f.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
            </div>
          </div>
        ))}
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>{edit.id ? 'Edit' : 'Add'} Facility</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Name</Label><Input value={edit.name || ''} onChange={e => setEdit({ ...edit, name: e.target.value })} /></div>
              <div><Label>Icon (optional)</Label><Input value={edit.icon || ''} onChange={e => setEdit({ ...edit, icon: e.target.value })} placeholder="e.g. library" /></div>
              <div><Label>Description</Label><Textarea rows={2} value={edit.description || ''} onChange={e => setEdit({ ...edit, description: e.target.value })} /></div>
              <div><Label>Display Order</Label><Input type="number" value={edit.display_order ?? 0} onChange={e => setEdit({ ...edit, display_order: parseInt(e.target.value) || 0 })} /></div>
            </div>
            <DialogFooter><Button onClick={async () => { if (await save(edit)) setOpen(false); }}>Save</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
};

// ============ Downloads ============
const DownloadsSection = ({ schoolId }: Props) => {
  const { items, save, remove } = useListManager<any>('school_downloads', schoolId);
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<any>({});
  const [uploading, setUploading] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    setUploading(true);
    try {
      const path = `downloads/${schoolId}/${Date.now()}-${safeName(file.name)}`;
      const { publicUrl } = await uploadToR2('school-media', path, file, file.type);
      setEdit((cur: any) => ({
        ...cur,
        file_url: publicUrl,
        file_path: path,
        file_name: file.name,
        file_size: file.size,
        mime_type: file.type || 'application/octet-stream',
        status: cur.status || 'active',
        title: cur.title || file.name.replace(/\.[^.]+$/, ''),
      }));
      toast.success('File uploaded');
    } catch (err: any) {
      console.error('[download upload]', err);
      toast.error(err?.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">Important Files</CardTitle>
        <Button size="sm" onClick={() => { setEdit({ title: '', category: '', file_url: '', display_order: items.length }); setOpen(true); }}><Plus className="h-4 w-4 mr-1" />Add</Button>
      </CardHeader>
      <CardContent className="space-y-2">
        {items.length === 0 && <p className="text-sm text-muted-foreground">No important files yet.</p>}
        {items.map(d => (
          <div key={d.id} className="flex items-center justify-between p-2 border rounded-md text-sm">
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="h-4 w-4 text-primary shrink-0" />
              <div className="min-w-0"><div className="font-medium truncate">{d.title}</div><div className="text-xs text-muted-foreground">{d.category || '—'}</div></div>
            </div>
            <div className="flex gap-1">
              <Button size="icon" variant="ghost" onClick={() => { setEdit(d); setOpen(true); }}><Pencil className="h-4 w-4" /></Button>
              <Button size="icon" variant="ghost" onClick={() => remove(d.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
            </div>
          </div>
        ))}
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>{edit.id ? 'Edit' : 'Add'} Important File</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Title</Label><Input value={edit.title || ''} onChange={e => setEdit({ ...edit, title: e.target.value })} /></div>
              <div><Label>Category</Label>
                <Select value={edit.category || ''} onValueChange={v => setEdit({ ...edit, category: v })}>
                  <SelectTrigger><SelectValue placeholder="Choose" /></SelectTrigger>
                  <SelectContent>
                    {['Academic Calendar','Prospectus','School Rules','Fee Structure','Admission Form','Uniform Guide','Other'].map(c =>
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div><Label>File</Label>
                <Input type="file" onChange={handleFile} disabled={uploading} />
                {edit.file_url && <p className="text-xs text-muted-foreground mt-1 truncate">Uploaded: {edit.file_name}</p>}
              </div>
              <div className="flex items-center justify-between rounded-md border p-3">
                <div>
                  <Label className="text-sm">Allow download</Label>
                  <p className="text-xs text-muted-foreground">If off, visitors can only preview this file.</p>
                </div>
                <Switch
                  checked={edit.is_downloadable !== false}
                  onCheckedChange={(v) => setEdit({ ...edit, is_downloadable: v })}
                />
              </div>
              <div><Label>Display Order</Label><Input type="number" value={edit.display_order ?? 0} onChange={e => setEdit({ ...edit, display_order: parseInt(e.target.value) || 0 })} /></div>
            </div>
            <DialogFooter><Button disabled={!edit.file_url || !edit.title} onClick={async () => { if (await save(edit)) setOpen(false); }}>Save</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
};

// ============ Academic Calendar (Terms + Events) ============
const EVENT_TYPES = ['Upcoming', 'Previous', 'Holiday', 'Examination', 'School Event', 'Meeting', 'Other'];
const CalendarSection = ({ schoolId }: Props) => {
  const { items, save, remove } = useListManager<any>('school_academic_calendar', schoolId, 'created_at');
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<any>({});
  const terms = items.filter((i: any) => (i.entry_type || 'term') === 'term');
  const events = items.filter((i: any) => i.entry_type === 'event')
    .sort((a: any, b: any) => (a.event_date || '').localeCompare(b.event_date || ''));

  const openNewTerm = () => { setEdit({ entry_type: 'term', academic_year: '', term_name: '', start_date: '', end_date: '', is_current: false, description: '' }); setOpen(true); };
  const openNewEvent = () => { setEdit({ entry_type: 'event', event_date: '', event_title: '', event_description: '', event_type: 'Upcoming', display_order: events.length }); setOpen(true); };

  const isEvent = (edit.entry_type || 'term') === 'event';

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">Academic Calendar</CardTitle>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={openNewEvent}><Plus className="h-4 w-4 mr-1" />Add Event</Button>
          <Button size="sm" onClick={openNewTerm}><Plus className="h-4 w-4 mr-1" />Add Term</Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div>
          <div className="text-xs font-semibold text-muted-foreground uppercase mb-2">Terms</div>
          {terms.length === 0 && <p className="text-sm text-muted-foreground">No terms yet.</p>}
          <div className="space-y-2">
            {terms.map(t => (
              <div key={t.id} className="flex items-center justify-between p-2 border rounded-md text-sm">
                <div><div className="font-medium">{t.academic_year} · {t.term_name} {t.is_current && <span className="text-xs text-emerald-600">(Current)</span>}</div><div className="text-xs text-muted-foreground">{t.start_date} → {t.end_date}</div></div>
                <div className="flex gap-1">
                  <Button size="icon" variant="ghost" onClick={() => { setEdit({ entry_type: 'term', ...t }); setOpen(true); }}><Pencil className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" onClick={() => remove(t.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div>
          <div className="text-xs font-semibold text-muted-foreground uppercase mb-2">Events</div>
          {events.length === 0 && <p className="text-sm text-muted-foreground">No events yet.</p>}
          <div className="space-y-2">
            {events.map(ev => (
              <div key={ev.id} className="flex items-center justify-between p-2 border rounded-md text-sm">
                <div><div className="font-medium">{ev.event_title} <span className="text-xs text-muted-foreground">· {ev.event_type}</span></div><div className="text-xs text-muted-foreground">{ev.event_date}{ev.event_description ? ` · ${ev.event_description}` : ''}</div></div>
                <div className="flex gap-1">
                  <Button size="icon" variant="ghost" onClick={() => { setEdit({ entry_type: 'event', ...ev }); setOpen(true); }}><Pencil className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" onClick={() => remove(ev.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                </div>
              </div>
            ))}
          </div>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>{edit.id ? 'Edit' : 'Add'} {isEvent ? 'Event' : 'Term'}</DialogTitle></DialogHeader>
            {isEvent ? (
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Event Date</Label><Input type="date" value={edit.event_date || ''} onChange={e => setEdit({ ...edit, event_date: e.target.value })} /></div>
                <div>
                  <Label>Event Type</Label>
                  <Select value={edit.event_type || 'Upcoming'} onValueChange={v => setEdit({ ...edit, event_type: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{EVENT_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="col-span-2"><Label>Event Title</Label><Input value={edit.event_title || ''} onChange={e => setEdit({ ...edit, event_title: e.target.value })} placeholder="Sports Day" /></div>
                <div className="col-span-2"><Label>Description (optional)</Label><Textarea rows={2} value={edit.event_description || ''} onChange={e => setEdit({ ...edit, event_description: e.target.value })} /></div>
                <div><Label>Display Order</Label><Input type="number" value={edit.display_order ?? 0} onChange={e => setEdit({ ...edit, display_order: parseInt(e.target.value) || 0 })} /></div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Academic Year</Label><Input value={edit.academic_year || ''} onChange={e => setEdit({ ...edit, academic_year: e.target.value })} placeholder="2025 – 2026" /></div>
                <div><Label>Term Name</Label><Input value={edit.term_name || ''} onChange={e => setEdit({ ...edit, term_name: e.target.value })} placeholder="Term 1" /></div>
                <div><Label>Start Date</Label><Input type="date" value={edit.start_date || ''} onChange={e => setEdit({ ...edit, start_date: e.target.value })} /></div>
                <div><Label>End Date</Label><Input type="date" value={edit.end_date || ''} onChange={e => setEdit({ ...edit, end_date: e.target.value })} /></div>
                <div className="col-span-2 flex items-center gap-2"><Switch checked={!!edit.is_current} onCheckedChange={v => setEdit({ ...edit, is_current: v })} /><Label>Current term</Label></div>
                <div className="col-span-2"><Label>Description</Label><Textarea rows={2} value={edit.description || ''} onChange={e => setEdit({ ...edit, description: e.target.value })} /></div>
              </div>
            )}
            <DialogFooter><Button onClick={async () => { if (await save(edit)) setOpen(false); }}>Save</Button></DialogFooter>
          </DialogContent>

        </Dialog>
      </CardContent>
    </Card>
  );
};

// ============ Learning Approaches ============
const LearningApproachSection = ({ schoolId }: Props) => {
  const { items, save, remove } = useListManager<any>('school_learning_approaches', schoolId);
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<any>({});
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">Learning Approach</CardTitle>
        <Button size="sm" onClick={() => { setEdit({ icon: '', title: '', description: '', display_order: items.length, is_active: true }); setOpen(true); }}><Plus className="h-4 w-4 mr-1" />Add</Button>
      </CardHeader>
      <CardContent className="space-y-2">
        {items.length === 0 && <p className="text-sm text-muted-foreground">No approach items yet.</p>}
        {items.map(a => (
          <div key={a.id} className="flex items-center justify-between p-2 border rounded-md text-sm">
            <div><div className="font-medium">{a.title}</div><div className="text-xs text-muted-foreground line-clamp-1">{a.description || '—'}</div></div>
            <div className="flex gap-1">
              <Button size="icon" variant="ghost" onClick={() => { setEdit(a); setOpen(true); }}><Pencil className="h-4 w-4" /></Button>
              <Button size="icon" variant="ghost" onClick={() => remove(a.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
            </div>
          </div>
        ))}
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>{edit.id ? 'Edit' : 'Add'} Approach</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Icon (optional)</Label><Input value={edit.icon || ''} onChange={e => setEdit({ ...edit, icon: e.target.value })} placeholder="e.g. lightbulb" /></div>
              <div><Label>Title</Label><Input value={edit.title || ''} onChange={e => setEdit({ ...edit, title: e.target.value })} /></div>
              <div><Label>Description</Label><Textarea rows={3} value={edit.description || ''} onChange={e => setEdit({ ...edit, description: e.target.value })} /></div>
              <div><Label>Display Order</Label><Input type="number" value={edit.display_order ?? 0} onChange={e => setEdit({ ...edit, display_order: parseInt(e.target.value) || 0 })} /></div>
              <div className="flex items-center gap-2"><Switch checked={!!edit.is_active} onCheckedChange={v => setEdit({ ...edit, is_active: v })} /><Label>Active</Label></div>
            </div>
            <DialogFooter><Button onClick={async () => { if (await save(edit)) setOpen(false); }}>Save</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
};

// ============ Public Component ============
export const AcademicManagement = ({ schoolId }: Props) => {
  return (
    <div className="space-y-6">
      <div className="pt-4 border-t">
        <h2 className="text-lg font-bold mb-1">Academic Page Management</h2>
        <p className="text-sm text-muted-foreground mb-4">Manage everything shown on your school's public Academics page.</p>
      </div>
      <AcademicInfoSection schoolId={schoolId} />
      <LearningApproachSection schoolId={schoolId} />
      <SubjectsSection schoolId={schoolId} />
      <UnebSection schoolId={schoolId} />
      <RequirementsSection schoolId={schoolId} />
      <FacilitiesSection schoolId={schoolId} />
      <DownloadsSection schoolId={schoolId} />
      <CalendarSection schoolId={schoolId} />
    </div>
  );
};
