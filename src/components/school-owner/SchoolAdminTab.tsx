import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Plus, Trash2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import type { SchoolAdministration } from '@/components/schools/types';

interface SchoolAdminTabProps {
  schoolId: string;
}

export const SchoolAdminTab = ({ schoolId }: SchoolAdminTabProps) => {
  const [admins, setAdmins] = useState<SchoolAdministration[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    role: '',
    title: '',
    bio: '',
  });

  useEffect(() => {
    fetchAdmins();
  }, [schoolId]);

  const fetchAdmins = async () => {
    try {
      const { data, error } = await supabase
        .from('school_administration')
        .select('*')
        .eq('school_id', schoolId)
        .order('display_order', { ascending: true });

      if (error) throw error;
      setAdmins(data as SchoolAdministration[]);
    } catch (err) {
      console.error('Error fetching admins:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.role) {
      toast.error('Name and role are required');
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase
        .from('school_administration')
        .insert({
          school_id: schoolId,
          name: formData.name,
          role: formData.role,
          title: formData.title || null,
          bio: formData.bio || null,
          display_order: admins.length,
        });

      if (error) throw error;
      toast.success('Team member added');
      setShowAddDialog(false);
      setFormData({ name: '', role: '', title: '', bio: '' });
      fetchAdmins();
    } catch (err) {
      toast.error('Failed to add team member');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (adminId: string) => {
    if (!confirm('Remove this team member?')) return;

    try {
      const { error } = await supabase
        .from('school_administration')
        .delete()
        .eq('id', adminId);

      if (error) throw error;
      toast.success('Team member removed');
      fetchAdmins();
    } catch (err) {
      toast.error('Failed to remove team member');
    }
  };

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Administration Team</h2>
        <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="h-4 w-4 mr-1" />
              Add Member
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Team Member</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAdd} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Name *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="role">Role *</Label>
                <Input
                  id="role"
                  value={formData.role}
                  onChange={(e) => setFormData(prev => ({ ...prev, role: e.target.value }))}
                  placeholder="e.g., Head Teacher, Director"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="title">Title</Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="e.g., Mr., Mrs., Dr."
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="bio">Bio</Label>
                <Textarea
                  id="bio"
                  value={formData.bio}
                  onChange={(e) => setFormData(prev => ({ ...prev, bio: e.target.value }))}
                  rows={3}
                />
              </div>
              <Button type="submit" disabled={saving} className="w-full">
                {saving ? 'Adding...' : 'Add Member'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => (<div key={i} className="h-20 w-full rounded-md bg-muted animate-pulse" />))}</div>
      ) : admins.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            No team members added yet. Add your administration team to showcase on your school profile.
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
                    <AvatarFallback>
                      {admin.name.split(' ').map(n => n[0]).join('').toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium">{admin.name}</p>
                    <p className="text-sm text-muted-foreground">{admin.title || admin.role}</p>
                    {admin.bio && (
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{admin.bio}</p>
                    )}
                  </div>
                  <Button 
                    variant="ghost" 
                    size="icon"
                    onClick={() => handleDelete(admin.id)}
                    className="text-destructive hover:text-destructive"
                  >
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
