import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import type { School } from './types';
import { useFormDraft } from '@/hooks/useFormDraft';
import DraftRecoveryBar from '@/components/forms/DraftRecoveryBar';

interface SchoolApplicationDialogProps {
  school: School;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const SchoolApplicationDialog = ({ school, open, onOpenChange }: SchoolApplicationDialogProps) => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    student_name: '',
    student_dob: '',
    student_gender: '',
    applying_for_class: '',
    parent_name: '',
    parent_phone: '',
    parent_email: '',
    parent_address: '',
    previous_school: '',
    reason_for_joining: '',
  });

  const draft = useFormDraft(`school-application:${school.id}`, formData, { enabled: open });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      toast.error('Please login to apply');
      navigate('/auth');
      return;
    }

    if (!formData.student_name || !formData.parent_name || !formData.parent_phone || !formData.applying_for_class) {
      toast.error('Please fill all required fields');
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase
        .from('school_applications' as any)
        .insert({
          school_id: school.id,
          user_id: session.user.id,
          student_name: formData.student_name,
          student_dob: formData.student_dob || null,
          student_gender: formData.student_gender || null,
          applying_for_class: formData.applying_for_class,
          parent_name: formData.parent_name,
          parent_phone: formData.parent_phone,
          parent_email: formData.parent_email || null,
          parent_address: formData.parent_address || null,
          previous_school: formData.previous_school || null,
          reason_for_joining: formData.reason_for_joining || null,
        });

      if (error) throw error;

      toast.success('Application submitted successfully!');
      draft.clear();
      onOpenChange(false);
      setFormData({
        student_name: '',
        student_dob: '',
        student_gender: '',
        applying_for_class: '',
        parent_name: '',
        parent_phone: '',
        parent_email: '',
        parent_address: '',
        previous_school: '',
        reason_for_joining: '',
      });
    } catch (error: any) {
      console.error('Error submitting application:', error);
      toast.error(error.message || 'Failed to submit application');
    } finally {
      setLoading(false);
    }
  };

  const classOptions = [
    'Baby Class', 'Middle Class', 'Top Class',
    'Primary 1', 'Primary 2', 'Primary 3', 'Primary 4', 'Primary 5', 'Primary 6', 'Primary 7',
    'Senior 1', 'Senior 2', 'Senior 3', 'Senior 4', 'Senior 5', 'Senior 6'
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Apply to {school.name}</DialogTitle>
          <DialogDescription>
            Fill in the details below to submit your application
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {draft.hasDraft && (
            <DraftRecoveryBar
              onRestore={() => {
                const d = draft.restore();
                if (d) setFormData((prev) => ({ ...prev, ...d }));
              }}
              onDiscard={draft.discard}
              label="You have an unfinished application. Restore it?"
            />
          )}
          {/* Student Information */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-muted-foreground">Student Information</h3>
            
            <div className="space-y-2">
              <Label htmlFor="student_name">Student Full Name *</Label>
              <Input
                id="student_name"
                value={formData.student_name}
                onChange={(e) => setFormData({ ...formData, student_name: e.target.value })}
                placeholder="Enter student's full name"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="student_dob">Date of Birth</Label>
                <Input
                  id="student_dob"
                  type="date"
                  value={formData.student_dob}
                  onChange={(e) => setFormData({ ...formData, student_dob: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="student_gender">Gender</Label>
                <Select
                  value={formData.student_gender}
                  onValueChange={(value) => setFormData({ ...formData, student_gender: value })}
                >
                  <SelectTrigger id="student_gender">
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="male">Male</SelectItem>
                    <SelectItem value="female">Female</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="applying_for_class">Applying for Class *</Label>
              <Select
                value={formData.applying_for_class}
                onValueChange={(value) => setFormData({ ...formData, applying_for_class: value })}
              >
                <SelectTrigger id="applying_for_class">
                  <SelectValue placeholder="Select class" />
                </SelectTrigger>
                <SelectContent>
                  {classOptions.map((cls) => (
                    <SelectItem key={cls} value={cls}>{cls}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="previous_school">Previous School</Label>
              <Input
                id="previous_school"
                value={formData.previous_school}
                onChange={(e) => setFormData({ ...formData, previous_school: e.target.value })}
                placeholder="Enter previous school name"
              />
            </div>
          </div>

          {/* Parent/Guardian Information */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-muted-foreground">Parent/Guardian Information</h3>
            
            <div className="space-y-2">
              <Label htmlFor="parent_name">Parent/Guardian Name *</Label>
              <Input
                id="parent_name"
                value={formData.parent_name}
                onChange={(e) => setFormData({ ...formData, parent_name: e.target.value })}
                placeholder="Enter parent/guardian name"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="parent_phone">Phone Number *</Label>
              <Input
                id="parent_phone"
                value={formData.parent_phone}
                onChange={(e) => setFormData({ ...formData, parent_phone: e.target.value })}
                placeholder="e.g., 0700123456"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="parent_email">Email Address</Label>
              <Input
                id="parent_email"
                type="email"
                value={formData.parent_email}
                onChange={(e) => setFormData({ ...formData, parent_email: e.target.value })}
                placeholder="Enter email address"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="parent_address">Address</Label>
              <Input
                id="parent_address"
                value={formData.parent_address}
                onChange={(e) => setFormData({ ...formData, parent_address: e.target.value })}
                placeholder="Enter your address"
              />
            </div>
          </div>

          {/* Additional Information */}
          <div className="space-y-2">
            <Label htmlFor="reason_for_joining">Reason for Joining</Label>
            <Textarea
              id="reason_for_joining"
              value={formData.reason_for_joining}
              onChange={(e) => setFormData({ ...formData, reason_for_joining: e.target.value })}
              placeholder="Why do you want to join this school?"
              rows={3}
            />
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? 'Submitting...' : 'Submit Application'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};
