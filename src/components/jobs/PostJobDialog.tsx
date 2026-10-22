import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Plus, X, ImagePlus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useSchoolApprovalGate } from "@/components/schools/SchoolApprovalGate";
import { uploadToR2 } from "@/lib/r2";
import { jobDeadlineForStorage } from "@/lib/job-rules";

const MAX_THUMBNAIL_BYTES = 5 * 1024 * 1024;
const THUMBNAIL_TYPES = ["image/jpeg", "image/png", "image/webp"];

const CLASS_LEVELS = ["P1", "P2", "P3", "P4", "P5", "P6", "P7", "S1", "S2", "S3", "S4", "S5", "S6"];

interface PostJobDialogProps {
  onJobPosted: () => void;
  /** When provided, the dialog edits this job instead of creating a new one. */
  editJob?: any | null;
  /** Controlled open state (used together with editJob, without the built-in trigger). */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

const PostJobDialog = ({ onJobPosted, editJob, open: controlledOpen, onOpenChange }: PostJobDialogProps) => {
  const navigate = useNavigate();
  const { isBlocked, requireApproval, dialog: approvalDialog } = useSchoolApprovalGate();
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;
  const setOpen = (v: boolean) => {
    if (isControlled) onOpenChange?.(v);
    else setInternalOpen(v);
  };
  const [loading, setLoading] = useState(false);
  const [categories, setCategories] = useState<any[]>([]);
  const [subcategories, setSubcategories] = useState<any[]>([]);
  const [formData, setFormData] = useState({
    job_title: "", category_id: "", subcategory_id: "", job_description: "", requirements: "",
    responsibilities: "", location: "", salary_min: "", salary_max: "", job_type: "full_time",
    subject: "", class_level: "", application_deadline: "",
    phone_numbers: [""], emails: [""], contact_instructions: ""
  });
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [thumbnailPreview, setThumbnailPreview] = useState<string | null>(null);
  const [thumbnailRemoved, setThumbnailRemoved] = useState(false);

  const handleThumbnailSelect = (file: File | null) => {
    if (!file) return;
    if (!THUMBNAIL_TYPES.includes(file.type)) {
      toast.error("Please choose a JPG, PNG or WebP image");
      return;
    }
    if (file.size > MAX_THUMBNAIL_BYTES) {
      toast.error("Image must be 5MB or smaller");
      return;
    }
    setThumbnailFile(file);
    setThumbnailPreview(URL.createObjectURL(file));
    setThumbnailRemoved(false);
  };

  const clearThumbnail = () => {
    setThumbnailFile(null);
    setThumbnailPreview(null);
    setThumbnailRemoved(true);
  };

  // Prefill the form when editing an existing job
  useEffect(() => {
    if (!editJob || !open) return;
    setFormData({
      job_title: editJob.job_title || "",
      category_id: editJob.category_id || "",
      subcategory_id: editJob.subcategory_id || "",
      job_description: editJob.job_description || "",
      requirements: editJob.requirements || "",
      responsibilities: editJob.responsibilities || "",
      location: editJob.location || "",
      salary_min: editJob.salary_min?.toString() || "",
      salary_max: editJob.salary_max?.toString() || "",
      job_type: editJob.job_type || "full_time",
      subject: editJob.subject || "",
      class_level: editJob.class_level || "",
      application_deadline: editJob.application_deadline?.slice(0, 10) || "",
      phone_numbers: editJob.phone_numbers?.length ? editJob.phone_numbers : [""],
      emails: editJob.emails?.length ? editJob.emails : [""],
      contact_instructions: editJob.contact_instructions || "",
    });
    setThumbnailFile(null);
    setThumbnailPreview(editJob.thumbnail_url || null);
    setThumbnailRemoved(false);
  }, [editJob, open]);

  useEffect(() => { fetchCategories(); }, []);
  useEffect(() => { if (formData.category_id) fetchSubcategories(formData.category_id); }, [formData.category_id]);

  const fetchCategories = async () => { const { data } = await supabase.from("job_categories").select("*").order("name"); setCategories(data || []); };
  const fetchSubcategories = async (categoryId: string) => { const { data } = await supabase.from("job_subcategories").select("*").eq("category_id", categoryId).order("name"); setSubcategories(data || []); };

  const addPhoneNumber = () => setFormData(prev => ({ ...prev, phone_numbers: [...prev.phone_numbers, ""] }));
  const removePhoneNumber = (index: number) => setFormData(prev => ({ ...prev, phone_numbers: prev.phone_numbers.filter((_, i) => i !== index) }));
  const updatePhoneNumber = (index: number, value: string) => setFormData(prev => ({ ...prev, phone_numbers: prev.phone_numbers.map((p, i) => i === index ? value : p) }));
  const addEmail = () => setFormData(prev => ({ ...prev, emails: [...prev.emails, ""] }));
  const removeEmail = (index: number) => setFormData(prev => ({ ...prev, emails: prev.emails.filter((_, i) => i !== index) }));
  const updateEmail = (index: number, value: string) => setFormData(prev => ({ ...prev, emails: prev.emails.map((e, i) => i === index ? value : e) }));

  const validateContactInfo = () => {
    const validPhones = formData.phone_numbers.filter(p => p.trim() !== "");
    const validEmails = formData.emails.filter(e => e.trim() !== "");
    return validPhones.length + validEmails.length >= 2 || formData.contact_instructions.trim() !== "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { toast.error("Please login to post a job"); navigate("/auth"); return; }
    if (!requireApproval()) return;
    if (!formData.job_title || !formData.job_description) { toast.error("Please fill in required fields"); return; }
    if (!validateContactInfo()) { toast.error("Please provide at least 2 contact methods (phone/email) OR contact instructions"); return; }

    setLoading(true);
    try {
      const validPhones = formData.phone_numbers.filter(p => p.trim() !== "");
      const validEmails = formData.emails.filter(e => e.trim() !== "");

      // undefined = leave the stored thumbnail untouched (edit mode, no change)
      let thumbnailUrl: string | null | undefined = undefined;
      if (thumbnailFile) {
        const ext = thumbnailFile.name.split(".").pop()?.toLowerCase() || "jpg";
        const uploaded = await uploadToR2(
          "thumbnails",
          `jobs/${session.user.id}/${crypto.randomUUID()}.${ext}`,
          thumbnailFile,
          thumbnailFile.type
        );
        thumbnailUrl = uploaded.publicUrl;
      } else if (editJob && thumbnailRemoved) {
        thumbnailUrl = null;
      }

      const jobData = {
        job_title: formData.job_title, job_description: formData.job_description,
        requirements: formData.requirements || null, responsibilities: formData.responsibilities || null,
        location: formData.location || null,
        salary_min: formData.salary_min ? parseFloat(formData.salary_min) : null,
        salary_max: formData.salary_max ? parseFloat(formData.salary_max) : null,
        job_type: formData.job_type as "full_time" | "part_time" | "remote" | "contract",
        category_id: formData.category_id || null, subcategory_id: formData.subcategory_id || null,
        subject: formData.subject || null, class_level: formData.class_level || null,
        application_deadline: jobDeadlineForStorage(formData.application_deadline),
        phone_numbers: validPhones.length > 0 ? validPhones : null,
        emails: validEmails.length > 0 ? validEmails : null,
        contact_instructions: formData.contact_instructions || null,
        ...(thumbnailUrl !== undefined ? { thumbnail_url: thumbnailUrl } : {}),
      };
      const { error } = editJob
        ? await supabase.from("jobs").update(jobData).eq("id", editJob.id)
        : await supabase.from("jobs").insert({ ...jobData, user_id: session.user.id });
      if (error) throw error;
      toast.success(editJob ? "Job updated successfully!" : "Job posted successfully!");
      setOpen(false);
      setFormData({ job_title: "", category_id: "", subcategory_id: "", job_description: "", requirements: "", responsibilities: "", location: "", salary_min: "", salary_max: "", job_type: "full_time", subject: "", class_level: "", application_deadline: "", phone_numbers: [""], emails: [""], contact_instructions: "" });
      clearThumbnail();
      onJobPosted();
    } catch (error: any) { toast.error(error.message || "Failed to post job"); }
    finally { setLoading(false); }
  };

  return (
    <>
      {approvalDialog}
      <Dialog open={open} onOpenChange={(v) => { if (v) { if (!requireApproval()) return; } setOpen(v); }}>
        {!isControlled && (
          <DialogTrigger asChild>
            <Button size="sm" className="h-8 text-xs">
              <Plus className="h-3 w-3 mr-1" />Post Job
            </Button>
          </DialogTrigger>
        )}
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{editJob ? "Edit Job" : "Post a Job"}</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="job_title">Job Title *</Label>
            <Input id="job_title" value={formData.job_title} onChange={(e) => setFormData({ ...formData, job_title: e.target.value })} placeholder="e.g., Mathematics Teacher" required />
          </div>

          <div className="space-y-2">
            <Label>Job Thumbnail (optional)</Label>
            {thumbnailPreview ? (
              <div className="relative aspect-video w-full overflow-hidden rounded-lg border">
                <img src={thumbnailPreview} alt="Job thumbnail preview" className="h-full w-full object-cover" />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="absolute right-2 top-2 h-7 w-7 rounded-full p-0 shadow"
                  onClick={clearThumbnail}
                  aria-label="Remove thumbnail"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <label className="flex aspect-video w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border bg-muted/40 text-muted-foreground transition-colors hover:border-primary/40 hover:bg-muted">
                <ImagePlus className="h-6 w-6" />
                <span className="text-xs">Add a cover image (JPG, PNG or WebP, max 5MB)</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handleThumbnailSelect(e.target.files?.[0] ?? null)}
                />
              </label>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={formData.category_id} onValueChange={(v) => setFormData({ ...formData, category_id: v })}>
                <SelectTrigger className="h-9"><SelectValue placeholder="Select" /></SelectTrigger>
                <SelectContent>{categories.map(cat => <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Sub-category</Label>
              <Select value={formData.subcategory_id} onValueChange={(v) => setFormData({ ...formData, subcategory_id: v })}>
                <SelectTrigger className="h-9"><SelectValue placeholder="Select" /></SelectTrigger>
                <SelectContent>{subcategories.map(sub => <SelectItem key={sub.id} value={sub.id}>{sub.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Job Type</Label>
              <Select value={formData.job_type} onValueChange={(v) => setFormData({ ...formData, job_type: v })}>
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="full_time">Full-time</SelectItem>
                  <SelectItem value="part_time">Part-time</SelectItem>
                  <SelectItem value="remote">Remote</SelectItem>
                  <SelectItem value="contract">Contract</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Location</Label>
              <Input value={formData.location} onChange={(e) => setFormData({ ...formData, location: e.target.value })} placeholder="e.g., Kampala" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Subject (for teaching)</Label>
              <Input value={formData.subject} onChange={(e) => setFormData({ ...formData, subject: e.target.value })} placeholder="e.g., Mathematics" />
            </div>
            <div className="space-y-2">
              <Label>Class Level</Label>
              <Select value={formData.class_level} onValueChange={(v) => setFormData({ ...formData, class_level: v })}>
                <SelectTrigger className="h-9"><SelectValue placeholder="Select" /></SelectTrigger>
                <SelectContent>{CLASS_LEVELS.map(level => <SelectItem key={level} value={level}>{level}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Min Salary (UGX)</Label>
              <Input type="number" value={formData.salary_min} onChange={(e) => setFormData({ ...formData, salary_min: e.target.value })} placeholder="e.g., 500000" />
            </div>
            <div className="space-y-2">
              <Label>Max Salary (UGX)</Label>
              <Input type="number" value={formData.salary_max} onChange={(e) => setFormData({ ...formData, salary_max: e.target.value })} placeholder="e.g., 1000000" />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Application Deadline</Label>
            <Input type="date" value={formData.application_deadline} onChange={(e) => setFormData({ ...formData, application_deadline: e.target.value })} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="job_description">Job Description *</Label>
            <Textarea id="job_description" value={formData.job_description} onChange={(e) => setFormData({ ...formData, job_description: e.target.value })} placeholder="Describe the job..." rows={3} required />
          </div>

          <div className="space-y-2">
            <Label>Requirements</Label>
            <Textarea value={formData.requirements} onChange={(e) => setFormData({ ...formData, requirements: e.target.value })} placeholder="List the requirements..." rows={2} />
          </div>

          <div className="space-y-2">
            <Label>Responsibilities</Label>
            <Textarea value={formData.responsibilities} onChange={(e) => setFormData({ ...formData, responsibilities: e.target.value })} placeholder="List the responsibilities..." rows={2} />
          </div>

          <div className="border-t pt-4">
            <p className="text-sm font-medium mb-2">Contact Information *</p>
            <p className="text-xs text-muted-foreground mb-3">Provide at least 2 contact methods (phone/email) OR contact instructions</p>

            <div className="space-y-2 mb-3">
              <Label className="text-xs">Phone Numbers</Label>
              {formData.phone_numbers.map((phone, idx) => (
                <div key={idx} className="flex gap-2">
                  <Input value={phone} onChange={(e) => updatePhoneNumber(idx, e.target.value)} placeholder="e.g., +256700000000" className="flex-1 h-9" />
                  {formData.phone_numbers.length > 1 && <Button type="button" variant="ghost" size="sm" onClick={() => removePhoneNumber(idx)}><X className="h-4 w-4" /></Button>}
                </div>
              ))}
              <Button type="button" variant="outline" size="sm" onClick={addPhoneNumber}><Plus className="h-3 w-3 mr-1" /> Add Phone</Button>
            </div>

            <div className="space-y-2 mb-3">
              <Label className="text-xs">Email Addresses</Label>
              {formData.emails.map((email, idx) => (
                <div key={idx} className="flex gap-2">
                  <Input type="email" value={email} onChange={(e) => updateEmail(idx, e.target.value)} placeholder="e.g., hr@school.com" className="flex-1 h-9" />
                  {formData.emails.length > 1 && <Button type="button" variant="ghost" size="sm" onClick={() => removeEmail(idx)}><X className="h-4 w-4" /></Button>}
                </div>
              ))}
              <Button type="button" variant="outline" size="sm" onClick={addEmail}><Plus className="h-3 w-3 mr-1" /> Add Email</Button>
            </div>

            <div className="space-y-2">
              <Label className="text-xs">Contact Instructions (if no phone/email)</Label>
              <Textarea value={formData.contact_instructions} onChange={(e) => setFormData({ ...formData, contact_instructions: e.target.value })} placeholder="e.g., Drop your application at the school secretary's office, Monday–Friday, 8AM–5PM." rows={2} />
            </div>
          </div>

          <Button type="submit" className="w-full" disabled={loading || isBlocked}>{loading ? (editJob ? "Saving..." : "Posting...") : (editJob ? "Save Changes" : "Post Job")}</Button>
        </form>
      </DialogContent>
    </Dialog>
    </>
  );
};

export default PostJobDialog;
