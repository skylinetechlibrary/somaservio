import { useEffect, useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { ImageIcon, Loader2, Trash2, Upload } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { startR2Upload } from '@/lib/r2-upload';
import { deleteFromR2 } from '@/lib/r2';

export type HeroPage = 'home' | 'academics' | 'administration' | 'updates';

const MAX_MESSAGE = 115;
const R2_PROXY_PREFIX = '/functions/v1/r2-public/school-media/';

const extractR2Path = (url?: string | null): string | null => {
  if (!url) return null;
  const idx = url.indexOf(R2_PROXY_PREFIX);
  if (idx === -1) return null;
  const rest = url.slice(idx + R2_PROXY_PREFIX.length).split('?')[0];
  try { return decodeURIComponent(rest); } catch { return rest; }
};

const readDimensions = (file: File) =>
  new Promise<{ width: number; height: number }>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve({ width: img.naturalWidth, height: img.naturalHeight }); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read image')); };
    img.src = url;
  });

interface Props {
  schoolId: string;
  page: HeroPage;
  pageLabel: string;
  onUpdated?: () => void;
}

export const HeroBannerEditor = ({ schoolId, page, pageLabel, onUpdated }: Props) => {
  const imageField = `hero_${page}_image_url`;
  const titleField = `hero_${page}_title`;
  const messageField = `hero_${page}_message`;

  const fileRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [percent, setPercent] = useState(0);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      const { data } = await supabase
        .from('schools')
        .select(`${imageField}, ${titleField}, ${messageField}`)
        .eq('id', schoolId)
        .maybeSingle();
      if (!active) return;
      const row = (data || {}) as any;
      setImageUrl(row[imageField] ?? null);
      setTitle(row[titleField] ?? '');
      setMessage(row[messageField] ?? '');
      setLoading(false);
    })();
    return () => { active = false; };
  }, [schoolId, imageField, titleField, messageField]);

  const handleFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error('Please choose an image file');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Image must be under 10MB');
      return;
    }
    let dims;
    try {
      dims = await readDimensions(file);
    } catch {
      toast.error('Could not read this image');
      return;
    }
    if (dims.height >= dims.width) {
      toast.error('Upload a landscape photo. Portrait images are not supported.');
      return;
    }

    const localPreview = URL.createObjectURL(file);
    setPreview(localPreview);
    setUploading(true);
    setPercent(0);
    try {
      const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const path = `${schoolId}/hero-${page}-${Date.now()}-${safe}`;
      const handle = startR2Upload({
        bucket: 'school-media',
        path,
        file,
        contentType: file.type,
        onProgress: (p) => setPercent(p.percent),
      });
      const { publicUrl } = await handle.promise;
      const { error } = await supabase
        .from('schools')
        .update({ [imageField]: publicUrl } as any)
        .eq('id', schoolId);
      if (error) throw error;
      const oldPath = extractR2Path(imageUrl);
      if (oldPath) deleteFromR2('school-media', oldPath).catch(() => {});
      setImageUrl(publicUrl);
      toast.success('Hero image updated');
      onUpdated?.();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to upload hero image');
    } finally {
      setUploading(false);
      setPreview(null);
      URL.revokeObjectURL(localPreview);
    }
  };

  const handleRemove = async () => {
    if (!confirm('Remove the hero image for this page?')) return;
    try {
      const { error } = await supabase
        .from('schools')
        .update({ [imageField]: null } as any)
        .eq('id', schoolId);
      if (error) throw error;
      const oldPath = extractR2Path(imageUrl);
      if (oldPath) deleteFromR2('school-media', oldPath).catch(() => {});
      setImageUrl(null);
      toast.success('Hero image removed');
      onUpdated?.();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to remove hero image');
    }
  };

  const handleSaveText = async () => {
    if (!title.trim()) {
      toast.error('Hero title is required');
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase
        .from('schools')
        .update({ [titleField]: title.trim(), [messageField]: message.trim() || null } as any)
        .eq('id', schoolId);
      if (error) throw error;
      toast.success('Hero content saved');
      onUpdated?.();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save hero content');
    } finally {
      setSaving(false);
    }
  };

  const shown = preview || imageUrl;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Hero Banner — {pageLabel}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading ? (
          <div className="h-40 w-full rounded-md bg-muted animate-pulse" />
        ) : (
          <>
            <div className="space-y-2">
              <Label>Hero Image</Label>
              <div className="relative w-full aspect-[16/9] max-h-56 rounded-lg border border-border overflow-hidden bg-muted flex items-center justify-center">
                {shown ? (
                  <img src={shown} alt="Hero preview" className="w-full h-full object-cover" />
                ) : (
                  <div className="text-center text-muted-foreground text-xs">
                    <ImageIcon className="h-7 w-7 mx-auto mb-1 opacity-60" />
                    No hero image yet
                  </div>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Landscape only (16:9 or wider). Recommended 1920×1080px, max 10MB.
              </p>
              {uploading && (
                <div className="space-y-1">
                  <Progress value={percent} className="h-2" />
                  <p className="text-xs text-muted-foreground tabular-nums">{percent.toFixed(0)}% uploaded</p>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); e.currentTarget.value = ''; }}
                />
                <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
                  {uploading ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Upload className="h-4 w-4 mr-1" />}
                  {imageUrl ? 'Replace Image' : 'Upload Image'}
                </Button>
                {imageUrl && !uploading && (
                  <Button type="button" variant="ghost" size="sm" className="text-destructive" onClick={handleRemove}>
                    <Trash2 className="h-4 w-4 mr-1" /> Remove
                  </Button>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor={`hero-title-${page}`}>Hero Title <span className="text-destructive">*</span></Label>
              <Input
                id={`hero-title-${page}`}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={pageLabel}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor={`hero-message-${page}`}>Hero Message (optional)</Label>
              <Textarea
                id={`hero-message-${page}`}
                value={message}
                maxLength={MAX_MESSAGE}
                rows={2}
                onChange={(e) => setMessage(e.target.value.slice(0, MAX_MESSAGE))}
                placeholder="A short line shown under the hero title"
              />
              <p className="text-xs text-muted-foreground text-right tabular-nums">
                {message.length}/{MAX_MESSAGE}
              </p>
            </div>

            <Button type="button" onClick={handleSaveText} disabled={saving} className="w-full sm:w-auto">
              {saving ? 'Saving...' : 'Save Hero Content'}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
};

export default HeroBannerEditor;
