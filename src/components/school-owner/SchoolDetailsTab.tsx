import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import type { School } from '@/components/schools/types';
import { BOARDING_TYPES, GENDER_TYPES } from '@/components/schools/types';
import { deriveSchoolLevelFields } from '@/lib/school-level';
import { AcademicManagement } from './AcademicManagement';
import { uploadToR2, deleteFromR2 } from '@/lib/r2';
import { Upload, Trash2, Video as VideoIcon, Loader2, ImageIcon } from 'lucide-react';

interface SchoolDetailsTabProps {
  school: School;
  onUpdate: () => void;
}

export const SchoolDetailsTab = ({ school, onUpdate }: SchoolDetailsTabProps) => {
  const [saving, setSaving] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [logoUrl, setLogoUrl] = useState<string | null>(school.logo_url ?? null);
  const [coverUrl, setCoverUrl] = useState<string | null>(school.cover_image_url ?? null);
  const [uploadingImage, setUploadingImage] = useState<'logo' | 'cover' | null>(null);
  const [introVideoUrl, setIntroVideoUrl] = useState<string | null>(school.intro_video_url ?? null);
  const [introVideoPath, setIntroVideoPath] = useState<string | null>(school.intro_video_path ?? null);
  const [introThumbUrl, setIntroThumbUrl] = useState<string | null>((school as any).intro_video_thumbnail_url ?? null);
  const [introThumbPath, setIntroThumbPath] = useState<string | null>((school as any).intro_video_thumbnail_path ?? null);
  const [uploadingThumb, setUploadingThumb] = useState(false);

  const [formData, setFormData] = useState({
    name: school.name || '',
    motto: school.motto || '',
    description: school.description || '',
    about: school.about || '',
    mission: school.mission || '',
    vision: school.vision || '',
    category: school.category || 'primary' as 'nursery' | 'primary' | 'secondary' | 'mixed',
    curriculum: school.curriculum || 'local' as 'local' | 'cambridge' | 'international' | 'mixed',
    district: school.district || '',
    address: school.address || '',
    phone: school.phone || '',
    email: school.email || '',
    website: school.website || '',
    whatsapp: school.whatsapp || '',
    facebook: school.facebook || '',
    twitter: school.twitter || '',
    instagram: school.instagram || '',
    youtube: school.youtube || '',
    location_lat: school.location_lat != null ? String(school.location_lat) : '',
    location_lng: school.location_lng != null ? String(school.location_lng) : '',
    boarding_type: school.boarding_type || '',
    gender_type: school.gender_type || '',
  });

  const parseLatLng = (text: string): { lat: number; lng: number } | null => {
    // Accepts "lat,lng" or a Google Maps URL containing @lat,lng or !3dlat!4dlng or q=lat,lng
    const trimmed = text.trim();
    const pair = trimmed.match(/(-?\d+(?:\.\d+)?)[ ,]+(-?\d+(?:\.\d+)?)/);
    const atMatch = trimmed.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
    const qMatch = trimmed.match(/[?&]q=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
    const m = atMatch || qMatch || pair;
    if (!m) return null;
    const lat = parseFloat(m[1]);
    const lng = parseFloat(m[2]);
    if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
    return { lat, lng };
  };

  const handleMapsPaste = (text: string) => {
    const c = parseLatLng(text);
    if (c) {
      setFormData(prev => ({ ...prev, location_lat: String(c.lat), location_lng: String(c.lng) }));
      toast.success('Coordinates extracted');
    } else {
      toast.error('Could not detect coordinates in that link');
    }
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) return toast.error('Geolocation not supported');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setFormData(prev => ({
          ...prev,
          location_lat: String(pos.coords.latitude),
          location_lng: String(pos.coords.longitude),
        }));
        toast.success('Location captured');
      },
      () => toast.error('Could not get your location')
    );
  };

  const handleIntroVideoUpload = async (file: File) => {
    if (!file.type.startsWith('video/')) {
      toast.error('Please choose a video file');
      return;
    }
    if (file.size > 500 * 1024 * 1024) {
      toast.error('Video must be under 500MB');
      return;
    }
    setUploadingVideo(true);
    const oldPath = introVideoPath;
    try {
      const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const path = `${school.id}/intro-${Date.now()}-${safe}`;
      const { publicUrl } = await uploadToR2('school-media', path, file, file.type);
      const { error } = await supabase
        .from('schools')
        .update({ intro_video_url: publicUrl, intro_video_path: path } as any)
        .eq('id', school.id);
      if (error) throw error;
      setIntroVideoUrl(publicUrl);
      setIntroVideoPath(path);
      if (oldPath && oldPath !== path) {
        deleteFromR2('school-media', oldPath).catch(() => {});
      }
      toast.success('Introduction video updated');
      onUpdate();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to upload video');
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleIntroThumbUpload = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error('Please choose an image file');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Thumbnail must be under 10MB');
      return;
    }
    setUploadingThumb(true);
    const oldPath = introThumbPath;
    try {
      const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const path = `${school.id}/intro-thumb-${Date.now()}-${safe}`;
      const { publicUrl } = await uploadToR2('school-media', path, file, file.type);
      const { error } = await supabase
        .from('schools')
        .update({ intro_video_thumbnail_url: publicUrl, intro_video_thumbnail_path: path } as any)
        .eq('id', school.id);
      if (error) throw error;
      setIntroThumbUrl(publicUrl);
      setIntroThumbPath(path);
      if (oldPath && oldPath !== path) deleteFromR2('school-media', oldPath).catch(() => {});
      toast.success('Video thumbnail updated');
      onUpdate();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to upload thumbnail');
    } finally {
      setUploadingThumb(false);
    }
  };

  const handleRemoveIntroThumb = async () => {
    if (!introThumbUrl) return;
    if (!confirm('Remove the video thumbnail?')) return;
    const oldPath = introThumbPath;
    try {
      const { error } = await supabase
        .from('schools')
        .update({ intro_video_thumbnail_url: null, intro_video_thumbnail_path: null } as any)
        .eq('id', school.id);
      if (error) throw error;
      setIntroThumbUrl(null);
      setIntroThumbPath(null);
      if (oldPath) deleteFromR2('school-media', oldPath).catch(() => {});
      toast.success('Thumbnail removed');
      onUpdate();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to remove thumbnail');
    }
  };


  const handleRemoveIntroVideo = async () => {
    if (!introVideoUrl) return;
    if (!confirm('Remove the introduction video?')) return;
    const oldPath = introVideoPath;
    try {
      const { error } = await supabase
        .from('schools')
        .update({ intro_video_url: null, intro_video_path: null } as any)
        .eq('id', school.id);
      if (error) throw error;
      setIntroVideoUrl(null);
      setIntroVideoPath(null);
      if (oldPath) deleteFromR2('school-media', oldPath).catch(() => {});
      toast.success('Introduction video removed');
      onUpdate();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to remove video');
    }
  };



  const handleImageUpload = async (kind: 'logo' | 'cover', file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error('Please choose an image file');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Image must be under 10MB');
      return;
    }
    setUploadingImage(kind);
    try {
      const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const path = `${school.id}/${kind}-${Date.now()}-${safe}`;
      const { publicUrl } = await uploadToR2('school-media', path, file, file.type);
      const patch = kind === 'logo' ? { logo_url: publicUrl } : { cover_image_url: publicUrl };
      const { error } = await supabase.from('schools').update(patch as any).eq('id', school.id);
      if (error) throw error;
      if (kind === 'logo') setLogoUrl(publicUrl); else setCoverUrl(publicUrl);
      toast.success(kind === 'logo' ? 'Logo updated' : 'Cover image updated');
      onUpdate();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to upload image');
    } finally {
      setUploadingImage(null);
    }
  };

  const handleRemoveImage = async (kind: 'logo' | 'cover') => {
    if (!confirm(kind === 'logo' ? 'Remove the school logo?' : 'Remove the cover image?')) return;
    try {
      const patch = kind === 'logo' ? { logo_url: null } : { cover_image_url: null };
      const { error } = await supabase.from('schools').update(patch as any).eq('id', school.id);
      if (error) throw error;
      if (kind === 'logo') setLogoUrl(null); else setCoverUrl(null);
      toast.success('Image removed');
      onUpdate();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to remove image');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const { location_lat, location_lng, ...rest } = formData;
      const lat = location_lat ? parseFloat(location_lat) : null;
      const lng = location_lng ? parseFloat(location_lng) : null;
      const levelFields = deriveSchoolLevelFields(rest.category);
      const { error } = await supabase
        .from('schools')
        .update({
          ...rest,
          category: rest.category as 'nursery' | 'primary' | 'secondary' | 'mixed',
          curriculum: rest.curriculum as 'local' | 'cambridge' | 'international' | 'mixed',
          boarding_type: rest.boarding_type || null,
          gender_type: rest.gender_type || null,
          education_level: levelFields.education_level,
          education_levels: levelFields.education_levels,
          location_lat: lat,
          location_lng: lng,
        })
        .eq('id', school.id);

      if (error) throw error;
      toast.success('School details updated');
      onUpdate();
    } catch (err) {
      toast.error('Failed to update school');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="container mx-auto px-4 py-6">
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Branding: Logo & Cover */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Logo & Cover Image</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Logo */}
              <div className="space-y-2">
                <Label>School Logo</Label>
                <div className="flex items-center gap-3">
                  {logoUrl ? (
                    <img src={logoUrl} alt="School logo" className="h-20 w-20 rounded-lg object-cover border" />
                  ) : (
                    <div className="h-20 w-20 rounded-lg border border-dashed flex items-center justify-center bg-muted/40">
                      <ImageIcon className="h-6 w-6 text-muted-foreground" />
                    </div>
                  )}
                  <div className="flex flex-col gap-2">
                    <input
                      id="school-logo-input"
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => { const f = e.target.files?.[0]; if (f) handleImageUpload('logo', f); e.currentTarget.value = ''; }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={uploadingImage === 'logo'}
                      onClick={() => document.getElementById('school-logo-input')?.click()}
                    >
                      {uploadingImage === 'logo'
                        ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Uploading...</>
                        : <><Upload className="h-4 w-4 mr-2" />{logoUrl ? 'Change logo' : 'Upload logo'}</>}
                    </Button>
                    {logoUrl && (
                      <Button type="button" variant="ghost" size="sm" onClick={() => handleRemoveImage('logo')}>
                        <Trash2 className="h-4 w-4 mr-2" />Remove
                      </Button>
                    )}
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">Square image recommended. Max 10MB.</p>
              </div>

              {/* Cover */}
              <div className="space-y-2">
                <Label>Cover / Banner Image</Label>
                {coverUrl ? (
                  <img src={coverUrl} alt="School cover" className="w-full h-28 rounded-lg object-cover border" />
                ) : (
                  <div className="w-full h-28 rounded-lg border border-dashed flex items-center justify-center bg-muted/40">
                    <ImageIcon className="h-6 w-6 text-muted-foreground" />
                  </div>
                )}
                <div className="flex gap-2">
                  <input
                    id="school-cover-input"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) handleImageUpload('cover', f); e.currentTarget.value = ''; }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={uploadingImage === 'cover'}
                    onClick={() => document.getElementById('school-cover-input')?.click()}
                  >
                    {uploadingImage === 'cover'
                      ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Uploading...</>
                      : <><Upload className="h-4 w-4 mr-2" />{coverUrl ? 'Change cover' : 'Upload cover'}</>}
                  </Button>
                  {coverUrl && (
                    <Button type="button" variant="ghost" size="sm" onClick={() => handleRemoveImage('cover')}>
                      <Trash2 className="h-4 w-4 mr-2" />Remove
                    </Button>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">Wide image (16:6) recommended. Max 10MB.</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Basic Information */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Basic Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">School Name *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="motto">Motto</Label>
                <Input
                  id="motto"
                  value={formData.motto}
                  onChange={(e) => setFormData(prev => ({ ...prev, motto: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="category">Category *</Label>
                <Select 
                  value={formData.category} 
                  onValueChange={(value: 'nursery' | 'primary' | 'secondary' | 'mixed') => setFormData(prev => ({ ...prev, category: value }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="nursery">Nursery</SelectItem>
                    <SelectItem value="primary">Primary</SelectItem>
                    <SelectItem value="secondary">Secondary</SelectItem>
                    <SelectItem value="mixed">Mixed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="curriculum">Curriculum *</Label>
                <Select 
                  value={formData.curriculum}
                  onValueChange={(value: 'local' | 'cambridge' | 'international' | 'mixed') => setFormData(prev => ({ ...prev, curriculum: value }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="local">Local</SelectItem>
                    <SelectItem value="cambridge">Cambridge</SelectItem>
                    <SelectItem value="international">International</SelectItem>
                    <SelectItem value="mixed">Mixed</SelectItem>
                  </SelectContent>
                </Select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="boarding_type">School Type</Label>
                <Select
                  value={formData.boarding_type || 'none'}
                  onValueChange={(value) => setFormData(prev => ({ ...prev, boarding_type: value === 'none' ? '' : value }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Not specified</SelectItem>
                    {BOARDING_TYPES.map(t => (
                      <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="gender_type">Gender</Label>
                <Select
                  value={formData.gender_type || 'none'}
                  onValueChange={(value) => setFormData(prev => ({ ...prev, gender_type: value === 'none' ? '' : value }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select gender" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Not specified</SelectItem>
                    {GENDER_TYPES.map(t => (
                      <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Short Description</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                rows={2}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="about">About (Full Description)</Label>
              <Textarea
                id="about"
                value={formData.about}
                onChange={(e) => setFormData(prev => ({ ...prev, about: e.target.value }))}
                rows={4}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="mission">Mission</Label>
                <Textarea
                  id="mission"
                  value={formData.mission}
                  onChange={(e) => setFormData(prev => ({ ...prev, mission: e.target.value }))}
                  rows={3}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="vision">Vision</Label>
                <Textarea
                  id="vision"
                  value={formData.vision}
                  onChange={(e) => setFormData(prev => ({ ...prev, vision: e.target.value }))}
                  rows={3}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Contact Information */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Contact Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="district">District *</Label>
                <Input
                  id="district"
                  value={formData.district}
                  onChange={(e) => setFormData(prev => ({ ...prev, district: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="address">Full Address</Label>
                <Input
                  id="address"
                  value={formData.address}
                  onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  value={formData.phone}
                  onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="website">Website</Label>
                <Input
                  id="website"
                  value={formData.website}
                  onChange={(e) => setFormData(prev => ({ ...prev, website: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="whatsapp">WhatsApp</Label>
                <Input
                  id="whatsapp"
                  value={formData.whatsapp}
                  onChange={(e) => setFormData(prev => ({ ...prev, whatsapp: e.target.value }))}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Map Location */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Map Location</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="maps_link">Paste Google Maps link</Label>
              <Input
                id="maps_link"
                placeholder="https://www.google.com/maps/...@0.3476,32.5825,17z"
                onBlur={(e) => e.target.value && handleMapsPaste(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                We'll auto-extract coordinates on blur. Or paste "lat,lng" directly.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="location_lat">Latitude</Label>
                <Input
                  id="location_lat"
                  inputMode="decimal"
                  value={formData.location_lat}
                  onChange={(e) => setFormData(prev => ({ ...prev, location_lat: e.target.value }))}
                  placeholder="0.3476"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="location_lng">Longitude</Label>
                <Input
                  id="location_lng"
                  inputMode="decimal"
                  value={formData.location_lng}
                  onChange={(e) => setFormData(prev => ({ ...prev, location_lng: e.target.value }))}
                  placeholder="32.5825"
                />
              </div>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={useMyLocation}>
              Use my current location
            </Button>
          </CardContent>
        </Card>

        {/* School Introduction Video */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <VideoIcon className="h-4 w-4" /> School Introduction Video
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Upload one short introduction video for your school. Uploading a new video replaces the previous one. Shown on the public school home page.
            </p>
            {introVideoUrl ? (
              <div className="space-y-3">
                <video
                  src={introVideoUrl}
                  controls
                  playsInline
                  controlsList="nodownload"
                  className="w-full max-h-[360px] rounded-lg bg-black"
                />
                <div className="flex flex-wrap gap-2">
                  <Label
                    htmlFor="intro-video-replace"
                    className={`inline-flex items-center gap-2 h-9 px-3 rounded-md border cursor-pointer text-sm hover:bg-muted ${uploadingVideo ? 'opacity-60 pointer-events-none' : ''}`}
                  >
                    {uploadingVideo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                    {uploadingVideo ? 'Uploading…' : 'Replace video'}
                  </Label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleRemoveIntroVideo}
                    disabled={uploadingVideo}
                    className="text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4 mr-1" /> Remove
                  </Button>
                </div>
              </div>
            ) : (
              <Label
                htmlFor="intro-video-replace"
                className={`flex flex-col items-center justify-center gap-2 h-40 rounded-lg border-2 border-dashed cursor-pointer hover:bg-muted/40 ${uploadingVideo ? 'opacity-60 pointer-events-none' : ''}`}
              >
                {uploadingVideo ? <Loader2 className="h-6 w-6 animate-spin" /> : <Upload className="h-6 w-6 text-muted-foreground" />}
                <span className="text-sm font-medium">{uploadingVideo ? 'Uploading…' : 'Click to upload introduction video'}</span>
                <span className="text-xs text-muted-foreground">MP4, WebM, MOV · up to 500MB</span>
              </Label>
            )}

            {/* Video Thumbnail */}
            <div className="pt-2 border-t space-y-2">
              <Label>Video Thumbnail</Label>
              <p className="text-xs text-muted-foreground">
                Shown as the cover image before the introduction video plays. Landscape (16:9) works best.
              </p>
              <div className="flex items-center gap-3 flex-wrap">
                {introThumbUrl ? (
                  <img src={introThumbUrl} alt="Intro video thumbnail" className="h-24 w-40 rounded-lg object-cover border" />
                ) : (
                  <div className="h-24 w-40 rounded-lg border-2 border-dashed flex items-center justify-center text-muted-foreground">
                    <ImageIcon className="h-6 w-6" />
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  <Label
                    htmlFor="intro-thumb-upload"
                    className={`inline-flex items-center gap-2 h-9 px-3 rounded-md border cursor-pointer text-sm hover:bg-muted ${uploadingThumb ? 'opacity-60 pointer-events-none' : ''}`}
                  >
                    {uploadingThumb ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                    {uploadingThumb ? 'Uploading…' : introThumbUrl ? 'Replace thumbnail' : 'Upload thumbnail'}
                  </Label>
                  {introThumbUrl && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleRemoveIntroThumb}
                      disabled={uploadingThumb}
                      className="text-destructive hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4 mr-1" /> Remove
                    </Button>
                  )}
                </div>
              </div>
              <input
                id="intro-thumb-upload"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleIntroThumbUpload(f);
                  e.target.value = '';
                }}
              />
            </div>

            <input
              id="intro-video-replace"
              type="file"
              accept="video/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleIntroVideoUpload(f);
                e.target.value = '';
              }}
            />
          </CardContent>
        </Card>

        {/* Social Media */}

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Social Media</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="facebook">Facebook</Label>
                <Input
                  id="facebook"
                  value={formData.facebook}
                  onChange={(e) => setFormData(prev => ({ ...prev, facebook: e.target.value }))}
                  placeholder="https://facebook.com/..."
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="twitter">Twitter</Label>
                <Input
                  id="twitter"
                  value={formData.twitter}
                  onChange={(e) => setFormData(prev => ({ ...prev, twitter: e.target.value }))}
                  placeholder="https://twitter.com/..."
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="instagram">Instagram</Label>
                <Input
                  id="instagram"
                  value={formData.instagram}
                  onChange={(e) => setFormData(prev => ({ ...prev, instagram: e.target.value }))}
                  placeholder="https://instagram.com/..."
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="youtube">YouTube</Label>
                <Input
                  id="youtube"
                  value={formData.youtube}
                  onChange={(e) => setFormData(prev => ({ ...prev, youtube: e.target.value }))}
                  placeholder="https://youtube.com/..."
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Button type="submit" disabled={saving} className="w-full">
          {saving ? 'Saving...' : 'Save Changes'}
        </Button>
      </form>

      <AcademicManagement schoolId={school.id} />
    </div>
  );
};
