import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { uploadToR2, type R2Bucket } from '@/lib/r2';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, Upload } from 'lucide-react';
import { CURRICULUM_TYPES, UGANDA_DISTRICTS } from './types';

/** Education levels supported by SOMA for schools (authoritative level). */
export const SCHOOL_EDUCATION_LEVELS = [
  { value: 'early_years', label: 'Early Years' },
  { value: 'primary', label: 'Primary' },
  { value: 'secondary', label: 'Secondary' },
  { value: 'university', label: 'University' },
] as const;

/** Operating category of the school — NOT the education level. */
export const SCHOOL_OPERATING_CATEGORIES = [
  { value: 'day', label: 'Day' },
  { value: 'boarding', label: 'Boarding' },
  { value: 'day_boarding', label: 'Day & Boarding' },
] as const;

/** Legacy `schools.category` enum kept in sync with the education level. */
export const legacyCategoryForLevel = (level: string): 'nursery' | 'primary' | 'secondary' | 'mixed' => {
  switch (level) {
    case 'early_years': return 'nursery';
    case 'primary': return 'primary';
    case 'secondary': return 'secondary';
    default: return 'mixed';
  }
};

import { useCountries, useCurricula } from '@/hooks/useCurriculum';

interface AddSchoolFormProps {
  onSuccess?: (schoolName: string) => void;
}

const AddSchoolForm = ({ onSuccess }: AddSchoolFormProps = {}) => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    education_level: '',
    operating_category: '',
    district: '',
    curriculum: '',
    motto: '',
    description: '',
    about: '',
    mission: '',
    vision: '',
    address: '',
    phone: '',
    email: '',
    website: '',
    facebook: '',
    twitter: '',
    instagram: '',
    youtube: '',
    whatsapp: '',
    intro_video_url: '',
  });
  // Country → Curriculum architecture (a school may run up to 3 curricula).
  const [countryId, setCountryId] = useState<string | null>(null);
  const [selectedCurricula, setSelectedCurricula] = useState<string[]>([]);
  const { countries } = useCountries();
  const { curricula: availableCurricula } = useCurricula(countryId, formData.education_level || null);

  const toggleCurriculum = (id: string) => {
    setSelectedCurricula((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) {
        toast.error('A school can be linked to a maximum of 3 curricula');
        return prev;
      }
      return [...prev, id];
    });
  };

  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);

  const generateSlug = (name: string) => {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') + '-' + Math.random().toString(36).substring(2, 7);
  };

  const uploadFile = async (file: File, bucket: string): Promise<string> => {
    const fileExt = file.name.split('.').pop();
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;
    const up = await uploadToR2(bucket as R2Bucket, fileName, file, file.type);
    return up.publicUrl;
  };


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      toast.error('Please login to add a school');
      navigate('/auth');
      return;
    }

    if (!formData.name || !formData.education_level || !formData.operating_category || !formData.district || !formData.curriculum) {
      toast.error('Please fill in all required fields');
      return;
    }

    if (!countryId || selectedCurricula.length === 0) {
      toast.error('Please select your country and at least one curriculum');
      return;
    }

    setLoading(true);

    try {
      let logoUrl: string | null = null;
      let coverUrl: string | null = null;

      // Upload media FIRST — if either fails we abort before creating the school
      // record, so we never end up with a school that has no logo/cover.
      try {
        if (logoFile) logoUrl = await uploadFile(logoFile, 'school-logos');
        if (coverFile) coverUrl = await uploadFile(coverFile, 'school-covers');
      } catch (uploadErr: any) {
        console.error('School media upload failed:', uploadErr);
        toast.error(uploadErr?.message || 'Failed to upload school media. Please try again.');
        setLoading(false);
        return;
      }

      const slug = generateSlug(formData.name);

      const { data: createdSchool, error } = await (supabase as any)
        .from('schools')
        .insert({
          owner_id: user.id,
          country_id: countryId,
          curriculum_id: selectedCurricula[0],
          slug,
          name: formData.name,
          // Legacy enum kept in sync so existing level-isolation logic keeps working
          category: legacyCategoryForLevel(formData.education_level) as any,
          operating_category: formData.operating_category,
          district: formData.district,
          curriculum: formData.curriculum as any,
          education_level: formData.education_level,
          education_levels: [formData.education_level],

          motto: formData.motto || null,
          description: formData.description || null,
          about: formData.about || null,
          mission: formData.mission || null,
          vision: formData.vision || null,
          address: formData.address || null,
          phone: formData.phone || null,
          email: formData.email || null,
          website: formData.website || null,
          facebook: formData.facebook || null,
          twitter: formData.twitter || null,
          instagram: formData.instagram || null,
          youtube: formData.youtube || null,
          whatsapp: formData.whatsapp || null,
          intro_video_url: formData.intro_video_url || null,
          logo_url: logoUrl,
          cover_image_url: coverUrl,
          status: 'pending',
          is_active: false,
        })
        .select('id')
        .single();

      if (error) throw error;

      // Link the school to every curriculum it offers (first one is primary).
      if (createdSchool?.id) {
        const { error: linkError } = await (supabase as any).from('school_curricula').insert(
          selectedCurricula.map((cid, idx) => ({
            school_id: createdSchool.id,
            curriculum_id: cid,
            is_primary: idx === 0,
          })),
        );
        if (linkError) console.warn('Could not link school curricula:', linkError);
      }

      // Auto-derive the user's browsing education level from the school
      // category so pending owners can browse level-appropriate content
      // before approval. Never override an existing level (they may have
      // been using SOMA at a different level already).
      try {
        const derivedLevel = formData.education_level || 'primary';
        const { data: existingProfile } = await supabase
          .from('profiles')
          .select('education_level')
          .eq('id', user.id)
          .maybeSingle();
        if (!existingProfile?.education_level) {
          await supabase
            .from('profiles')
            .update({ education_level: derivedLevel } as any)
            .eq('id', user.id);
          try { localStorage.setItem('soma_education_level', derivedLevel); } catch {}
        }
      } catch (levelErr) {
        console.warn('Could not sync education level from school category:', levelErr);
      }

      if (onSuccess) {
        onSuccess(formData.name);
      } else {
        toast.success('School submitted for review! You\'ll be notified once approved.');
        navigate('/profile');
      }
    } catch (err: any) {
      console.error('Error adding school:', err);
      toast.error(err.message || 'Failed to add school');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-2xl mx-auto">
      <Card>
        <CardHeader>
          <CardTitle>Basic Information</CardTitle>
          <CardDescription>Enter the school's basic details</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">School Name *</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => handleChange('name', e.target.value)}
              placeholder="e.g., St. Mary's Primary School"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Education Level *</Label>
              <Select value={formData.education_level} onValueChange={(v) => handleChange('education_level', v)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select education level" />
                </SelectTrigger>
                <SelectContent>
                  {SCHOOL_EDUCATION_LEVELS.map((lvl) => (
                    <SelectItem key={lvl.value} value={lvl.value}>
                      {lvl.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>School Category *</Label>
              <Select value={formData.operating_category} onValueChange={(v) => handleChange('operating_category', v)}>
                <SelectTrigger>
                  <SelectValue placeholder="Day / Boarding" />
                </SelectTrigger>
                <SelectContent>
                  {SCHOOL_OPERATING_CATEGORIES.map((cat) => (
                    <SelectItem key={cat.value} value={cat.value}>
                      {cat.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">


            <div className="space-y-2">
              <Label>District *</Label>
              <Select value={formData.district} onValueChange={(v) => handleChange('district', v)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select district" />
                </SelectTrigger>
                <SelectContent>
                  {UGANDA_DISTRICTS.map((district) => (
                    <SelectItem key={district} value={district}>
                      {district}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Curriculum *</Label>
              <Select value={formData.curriculum} onValueChange={(v) => handleChange('curriculum', v)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select curriculum" />
                </SelectTrigger>
                <SelectContent>
                  {CURRICULUM_TYPES.map((curr) => (
                    <SelectItem key={curr.value} value={curr.value}>
                      {curr.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Country *</Label>
              <Select value={countryId ?? ''} onValueChange={(v) => { setCountryId(v); setSelectedCurricula([]); }}>
                <SelectTrigger>
                  <SelectValue placeholder="Select country" />
                </SelectTrigger>
                <SelectContent>
                  {countries.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.flag_emoji ? `${c.flag_emoji} ` : ''}{c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Curricula Offered * <span className="text-xs font-normal text-muted-foreground">(max 3)</span></Label>
              <div className="flex flex-wrap gap-2 rounded-md border border-input p-2 min-h-10">
                {availableCurricula.length === 0 && (
                  <span className="text-xs text-muted-foreground">
                    {countryId ? 'No curricula configured for this level yet' : 'Select a country first'}
                  </span>
                )}
                {availableCurricula.map((c) => {
                  const on = selectedCurricula.includes(c.id);
                  return (
                    <button
                      type="button"
                      key={c.id}
                      onClick={() => toggleCurriculum(c.id)}
                      className={`rounded-full border px-3 py-1 text-xs transition-colors ${on ? 'border-primary bg-primary text-primary-foreground' : 'border-input hover:bg-muted'}`}
                    >
                      {c.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="motto">School Motto</Label>
            <Input
              id="motto"
              value={formData.motto}
              onChange={(e) => handleChange('motto', e.target.value)}
              placeholder="e.g., Knowledge is Power"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Short Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => handleChange('description', e.target.value)}
              placeholder="Brief description of the school"
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="intro_video_url">Introduction Video (link)</Label>
            <Input
              id="intro_video_url"
              value={formData.intro_video_url}
              onChange={(e) => handleChange('intro_video_url', e.target.value)}
              placeholder="https://youtube.com/watch?v=..."
            />
          </div>

        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Images</CardTitle>
          <CardDescription>Upload school logo and cover image</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>School Logo/Badge</Label>
              <div className="border-2 border-dashed rounded-lg p-4 text-center">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setLogoFile(e.target.files?.[0] || null)}
                  className="hidden"
                  id="logo-upload"
                />
                <label htmlFor="logo-upload" className="cursor-pointer">
                  <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                  <p className="text-sm text-muted-foreground">
                    {logoFile ? logoFile.name : 'Click to upload logo'}
                  </p>
                </label>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Cover Image</Label>
              <div className="border-2 border-dashed rounded-lg p-4 text-center">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
                  className="hidden"
                  id="cover-upload"
                />
                <label htmlFor="cover-upload" className="cursor-pointer">
                  <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                  <p className="text-sm text-muted-foreground">
                    {coverFile ? coverFile.name : 'Click to upload cover'}
                  </p>
                </label>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>About the School</CardTitle>
          <CardDescription>Tell parents more about your school</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="about">About</Label>
            <Textarea
              id="about"
              value={formData.about}
              onChange={(e) => handleChange('about', e.target.value)}
              placeholder="Detailed information about the school"
              rows={4}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="mission">Mission</Label>
              <Textarea
                id="mission"
                value={formData.mission}
                onChange={(e) => handleChange('mission', e.target.value)}
                placeholder="School's mission statement"
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="vision">Vision</Label>
              <Textarea
                id="vision"
                value={formData.vision}
                onChange={(e) => handleChange('vision', e.target.value)}
                placeholder="School's vision statement"
                rows={3}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Contact Information</CardTitle>
          <CardDescription>How can parents reach the school?</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="address">Address</Label>
            <Textarea
              id="address"
              value={formData.address}
              onChange={(e) => handleChange('address', e.target.value)}
              placeholder="Physical address of the school"
              rows={2}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                value={formData.phone}
                onChange={(e) => handleChange('phone', e.target.value)}
                placeholder="+256 700 000 000"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => handleChange('email', e.target.value)}
                placeholder="info@school.ac.ug"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="website">Website</Label>
            <Input
              id="website"
              value={formData.website}
              onChange={(e) => handleChange('website', e.target.value)}
              placeholder="https://www.school.ac.ug"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="whatsapp">WhatsApp</Label>
            <Input
              id="whatsapp"
              value={formData.whatsapp}
              onChange={(e) => handleChange('whatsapp', e.target.value)}
              placeholder="+256 700 000 000"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Social Media</CardTitle>
          <CardDescription>Connect your school's social media profiles</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="facebook">Facebook</Label>
              <Input
                id="facebook"
                value={formData.facebook}
                onChange={(e) => handleChange('facebook', e.target.value)}
                placeholder="https://facebook.com/..."
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="twitter">Twitter/X</Label>
              <Input
                id="twitter"
                value={formData.twitter}
                onChange={(e) => handleChange('twitter', e.target.value)}
                placeholder="https://twitter.com/..."
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="instagram">Instagram</Label>
              <Input
                id="instagram"
                value={formData.instagram}
                onChange={(e) => handleChange('instagram', e.target.value)}
                placeholder="https://instagram.com/..."
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="youtube">YouTube</Label>
              <Input
                id="youtube"
                value={formData.youtube}
                onChange={(e) => handleChange('youtube', e.target.value)}
                placeholder="https://youtube.com/..."
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Button type="submit" size="lg" className="w-full" disabled={loading}>
        {loading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Submitting…
          </>
        ) : (
          'Submit School for Review'
        )}
      </Button>
    </form>
  );
};

export default AddSchoolForm;
