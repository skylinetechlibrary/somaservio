import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import type { SchoolAcademics } from '@/components/schools/types';
import { HeroBannerEditor } from '@/components/school-owner/HeroBannerEditor';

interface SchoolAcademicsTabProps {
  schoolId: string;
}

export const SchoolAcademicsTab = ({ schoolId }: SchoolAcademicsTabProps) => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    academic_year: '',
    subjects_offered: '',
    admission_requirements: '',
    performance_summary: '',
    fees_structure_url: '',
  });

  useEffect(() => {
    fetchAcademics();
  }, [schoolId]);

  const fetchAcademics = async () => {
    try {
      const { data, error } = await supabase
        .from('school_academics')
        .select('*')
        .eq('school_id', schoolId)
        .single();

      if (error && error.code !== 'PGRST116') throw error;
      
      if (data) {
        setFormData({
          academic_year: data.academic_year || '',
          subjects_offered: (data.subjects_offered || []).join(', '),
          admission_requirements: data.admission_requirements || '',
          performance_summary: data.performance_summary || '',
          fees_structure_url: data.fees_structure_url || '',
        });
      }
    } catch (err) {
      console.error('Error fetching academics:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const subjectsArray = formData.subjects_offered
        .split(',')
        .map(s => s.trim())
        .filter(s => s.length > 0);

      // Check if record exists
      const { data: existing } = await supabase
        .from('school_academics')
        .select('id')
        .eq('school_id', schoolId)
        .single();

      const academicsData = {
        academic_year: formData.academic_year || null,
        subjects_offered: subjectsArray.length > 0 ? subjectsArray : null,
        admission_requirements: formData.admission_requirements || null,
        performance_summary: formData.performance_summary || null,
        fees_structure_url: formData.fees_structure_url || null,
      };

      if (existing) {
        const { error } = await supabase
          .from('school_academics')
          .update(academicsData)
          .eq('school_id', schoolId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('school_academics')
          .insert({ ...academicsData, school_id: schoolId });
        if (error) throw error;
      }

      toast.success('Academics updated');
    } catch (err) {
      toast.error('Failed to update academics');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-6">
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => (<div key={i} className="h-20 w-full rounded-md bg-muted animate-pulse" />))}</div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-6">
      <form onSubmit={handleSubmit} className="space-y-6">
        <HeroBannerEditor schoolId={schoolId} page="academics" pageLabel="Academics" />
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Academic Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="academic_year">Current Academic Year</Label>
                <Input
                  id="academic_year"
                  value={formData.academic_year}
                  onChange={(e) => setFormData(prev => ({ ...prev, academic_year: e.target.value }))}
                  placeholder="e.g., 2024-2025"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="fees_structure_url">Fees Structure URL</Label>
                <Input
                  id="fees_structure_url"
                  value={formData.fees_structure_url}
                  onChange={(e) => setFormData(prev => ({ ...prev, fees_structure_url: e.target.value }))}
                  placeholder="https://..."
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="subjects_offered">Subjects Offered</Label>
              <Textarea
                id="subjects_offered"
                value={formData.subjects_offered}
                onChange={(e) => setFormData(prev => ({ ...prev, subjects_offered: e.target.value }))}
                placeholder="Enter subjects separated by commas (e.g., Mathematics, English, Science)"
                rows={2}
              />
              <p className="text-xs text-muted-foreground">Separate subjects with commas</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="admission_requirements">Admission Requirements</Label>
              <Textarea
                id="admission_requirements"
                value={formData.admission_requirements}
                onChange={(e) => setFormData(prev => ({ ...prev, admission_requirements: e.target.value }))}
                rows={4}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="performance_summary">Performance Summary</Label>
              <Textarea
                id="performance_summary"
                value={formData.performance_summary}
                onChange={(e) => setFormData(prev => ({ ...prev, performance_summary: e.target.value }))}
                placeholder="Share your school's academic achievements and performance highlights"
                rows={4}
              />
            </div>
          </CardContent>
        </Card>

        <Button type="submit" disabled={saving} className="w-full">
          {saving ? 'Saving...' : 'Save Changes'}
        </Button>
      </form>
    </div>
  );
};
