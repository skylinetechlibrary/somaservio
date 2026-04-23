import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Plus, Trash2, Eye, FileText, ShieldCheck } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface Administrator {
  id: string;
  school_id: string;
  user_id: string | null;
  name: string;
  role_title: string;
  email: string | null;
  phone: string | null;
  photo_url: string | null;
  can_view_activity: boolean;
  can_view_reports: boolean;
  is_active: boolean;
  created_at: string;
}

const ADMIN_ROLES = [
  'Director', 'Principal', 'Vice Principal', 'Board Member',
  'School Owner', 'Chairperson', 'Secretary', 'Treasurer', 'Other'
];

interface SchoolAdministratorsTabProps {
  schoolId: string;
}

export const SchoolAdministratorsTab = ({ schoolId }: SchoolAdministratorsTabProps) => {
  const [admins, setAdmins] = useState<Administrator[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    name: '', role_title: 'Director', email: '', phone: '',
    can_view_activity: true, can_view_reports: true,
  });

  useEffect(() => { fetchAdmins(); }, [schoolId]);

  const fetchAdmins = async () => {
    try {
      const { data, error } = await (supabase as any)
        .from('school_administrators')
        .select('*')
        .eq('school_id', schoolId)
        .eq('is_active', true)
        .order('created_at', { ascending: true });
      if (error) throw error;
      setAdmins(data || []);
    } catch (err) {
      console.error('Error fetching administrators:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.role_title) {
      toast.error('Name and role are required');
      return;
    }
    setSaving(true);
    try {
      const { error } = await (supabase as any)
        .from('school_administrators')
        .insert({
          school_id: schoolId,
          name: formData.name,
          role_title: formData.role_title,
          email: formData.email || null,
          phone: formData.phone || null,
          can_view_activity: formData.can_view_activity,
          can_view_reports: formData.can_view_reports,
        });
      if (error) throw error;
      toast.success('Administrator added');
      setShowAddDialog(false);
      setFormData({ name: '', role_title: 'Director', email: '', phone: '', can_view_activity: true, can_view_reports: true });
      fetchAdmins();
    } catch (err) {
      toast.error('Failed to add administrator');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Remove this administrator?')) return;
    try {
      const { error } = await (supabase as any)
        .from('school_administrators')
        .delete()
        .eq('id', id);
      if (error) throw error;
      toast.success('Administrator removed');
      fetchAdmins();
    } catch (err) {
      toast.error('Failed to remove administrator');
    }
  };

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">View-Only Administrators</h2>
          <p className="text-sm text-muted-foreground">Directors, principals, and board members with read-only access</p>
        </div>
        <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus className="h-4 w-4 mr-1" />Add Administrator</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Add Administrator</DialogTitle></DialogHeader>
            <form onSubmit={handleAdd} className="space-y-4">
              <div className="space-y-2">
                <Label>Name *</Label>
                <Input value={formData.name} onChange={(e) => setFormData(p => ({ ...p, name: e.target.value }))} required />
              </div>
              <div className="space-y-2">
                <Label>Role *</Label>
                <Select value={formData.role_title} onValueChange={(v) => setFormData(p => ({ ...p, role_title: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ADMIN_ROLES.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input type="email" value={formData.email} onChange={(e) => setFormData(p => ({ ...p, email: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Phone</Label>
                  <Input value={formData.phone} onChange={(e) => setFormData(p => ({ ...p, phone: e.target.value }))} />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium">Permissions</Label>
                <div className="flex flex-col gap-2">
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={formData.can_view_activity} onChange={(e) => setFormData(p => ({ ...p, can_view_activity: e.target.checked }))} className="rounded" />
                    Can view activity logs
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={formData.can_view_reports} onChange={(e) => setFormData(p => ({ ...p, can_view_reports: e.target.checked }))} className="rounded" />
                    Can view reports
                  </label>
                </div>
              </div>
              <Button type="submit" disabled={saving} className="w-full">{saving ? 'Adding...' : 'Add Administrator'}</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => (<div key={i} className="h-20 w-full rounded-md bg-muted animate-pulse" />))}</div>
      ) : admins.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            <ShieldCheck className="h-12 w-12 mx-auto mb-3 opacity-40" />
            <p className="font-medium">No administrators added yet</p>
            <p className="text-sm mt-1">Add directors, principals, or board members for view-only oversight.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {admins.map((admin) => (
            <Card key={admin.id}>
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <Avatar className="h-12 w-12">
                    <AvatarImage src={admin.photo_url || undefined} />
                    <AvatarFallback>{admin.name.split(' ').map(n => n[0]).join('').toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium">{admin.name}</p>
                    <p className="text-sm text-muted-foreground">{admin.role_title}</p>
                    {admin.email && <p className="text-xs text-muted-foreground mt-0.5">{admin.email}</p>}
                    <div className="flex gap-1.5 mt-2">
                      {admin.can_view_activity && (
                        <Badge variant="secondary" className="text-xs gap-1"><Eye className="h-3 w-3" />Activity</Badge>
                      )}
                      {admin.can_view_reports && (
                        <Badge variant="secondary" className="text-xs gap-1"><FileText className="h-3 w-3" />Reports</Badge>
                      )}
                    </div>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => handleDelete(admin.id)} className="text-destructive hover:text-destructive">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
