import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { uploadToR2 } from "@/lib/r2";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ArrowLeft, User, FileText, Eye, EyeOff, Briefcase, Camera, Mail, Phone, MapPin, CheckCircle2, Pencil, Star, GraduationCap, Wallet, UploadCloud } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useNavigate } from "react-router-dom";
import Navigation from "@/components/Navigation";
import NotificationBell from "@/components/NotificationBell";
import JobsSubNav from "@/components/jobs/JobsSubNav";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";

const EDUCATION_LEVELS = ["Certificate", "Diploma", "Bachelor's Degree", "Master's Degree", "PhD", "Other"];
const CLASS_LEVELS = ["Nursery", "P1", "P2", "P3", "P4", "P5", "P6", "P7", "S1", "S2", "S3", "S4", "S5", "S6"];
const LOCATIONS = ["Kampala", "Wakiso", "Mukono", "Jinja", "Entebbe", "Mbarara", "Gulu", "Lira", "Mbale", "Other"];
const JOB_TYPES = [
  { value: "full_time", label: "Full-time" },
  { value: "part_time", label: "Part-time" },
  { value: "remote", label: "Remote" },
  { value: "contract", label: "Contract" }
];

const JobSeekerProfile = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingCV, setUploadingCV] = useState(false);
  const [profile, setProfile] = useState<any>(null);
  const [formData, setFormData] = useState({
    job_title: "", bio: "", education_level: "", experience_years: "",
    teaching_subjects: [] as string[], preferred_levels: [] as string[],
    preferred_location: [] as string[], salary_expectation_min: "",
    salary_expectation_max: "", cv_url: "", certificates_urls: [] as string[],
    is_visible: true, preferred_job_type: [] as string[], phone: "", skills: [] as string[]
  });
  const [newSubject, setNewSubject] = useState("");
  const [newSkill, setNewSkill] = useState("");
  const [account, setAccount] = useState<{ name: string; email: string; avatar: string }>({ name: "", email: "", avatar: "" });

  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      const { data } = await supabase.from("profiles").select("first_name, last_name, avatar_url").eq("id", session.user.id).maybeSingle();
      const p: any = data || {};
      setAccount({
        name: p.full_name || [p.first_name, p.last_name].filter(Boolean).join(" ") || "",
        email: session.user.email || "",
        avatar: p.avatar_url || "",
      });
    })();
  }, []);

  useEffect(() => { fetchProfile(); }, []);

  const fetchProfile = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { navigate("/auth"); return; }
    try {
      const { data, error } = await supabase.from("job_seeker_profiles").select("*").eq("user_id", session.user.id).maybeSingle();
      if (error && error.code !== "PGRST116") throw error;
      if (data) {
        setProfile(data);
        setFormData({
          job_title: data.job_title || "", bio: data.bio || "", education_level: data.education_level || "",
          experience_years: data.experience_years?.toString() || "", teaching_subjects: data.teaching_subjects || [],
          preferred_levels: data.preferred_levels || [], preferred_location: data.preferred_location || [],
          salary_expectation_min: data.salary_expectation_min?.toString() || "",
          salary_expectation_max: data.salary_expectation_max?.toString() || "",
          cv_url: data.cv_url || "", certificates_urls: data.certificates_urls || [],
          is_visible: data.is_visible ?? true, preferred_job_type: data.preferred_job_type || [],
          phone: data.phone || "", skills: data.skills || []
        });
      }
    } catch (error) { console.error("Error fetching profile:", error); }
    finally { setLoading(false); }
  };

  const handleSave = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    setSaving(true);
    try {
      const profileData = {
        user_id: session.user.id, job_title: formData.job_title || null, bio: formData.bio || null,
        education_level: formData.education_level || null,
        experience_years: formData.experience_years ? parseInt(formData.experience_years) : null,
        teaching_subjects: formData.teaching_subjects.length > 0 ? formData.teaching_subjects : null,
        preferred_levels: formData.preferred_levels.length > 0 ? formData.preferred_levels : null,
        preferred_location: formData.preferred_location.length > 0 ? formData.preferred_location : null,
        salary_expectation_min: formData.salary_expectation_min ? parseFloat(formData.salary_expectation_min) : null,
        salary_expectation_max: formData.salary_expectation_max ? parseFloat(formData.salary_expectation_max) : null,
        cv_url: formData.cv_url || null, certificates_urls: formData.certificates_urls.length > 0 ? formData.certificates_urls : null,
        is_visible: formData.is_visible,
        preferred_job_type: formData.preferred_job_type.length > 0 ? formData.preferred_job_type : null,
        phone: formData.phone || null,
        skills: formData.skills.length > 0 ? formData.skills : null
      };
      if (profile) {
        const { error } = await supabase.from("job_seeker_profiles").update(profileData).eq("id", profile.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("job_seeker_profiles").insert(profileData);
        if (error) throw error;
      }
      toast.success("Profile saved successfully!");
      fetchProfile();
    } catch (error: any) { toast.error(error.message || "Failed to save profile"); }
    finally { setSaving(false); }
  };

  const handleCVUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    setUploadingCV(true);
    try {
      const fileExt = file.name.split(".").pop();
      const fileName = `${session.user.id}/cv-${Date.now()}.${fileExt}`;
      const up = await uploadToR2("library-resources", fileName, file, file.type);
      setFormData(prev => ({ ...prev, cv_url: up.publicUrl }));
      toast.success("CV uploaded successfully!");
    } catch (error: any) { toast.error("Failed to upload CV"); }
    finally { setUploadingCV(false); }
  };

  const addSubject = () => {
    if (newSubject.trim() && !formData.teaching_subjects.includes(newSubject.trim())) {
      setFormData(prev => ({ ...prev, teaching_subjects: [...prev.teaching_subjects, newSubject.trim()] }));
      setNewSubject("");
    }
  };

  const addSkill = () => {
    if (newSkill.trim() && !formData.skills.includes(newSkill.trim())) {
      setFormData(prev => ({ ...prev, skills: [...prev.skills, newSkill.trim()] }));
      setNewSkill("");
    }
  };

  const toggleLevel = (level: string) => {
    setFormData(prev => ({
      ...prev,
      preferred_levels: prev.preferred_levels.includes(level)
        ? prev.preferred_levels.filter(l => l !== level)
        : [...prev.preferred_levels, level]
    }));
  };

  const toggleLocation = (location: string) => {
    setFormData(prev => ({
      ...prev,
      preferred_location: prev.preferred_location.includes(location)
        ? prev.preferred_location.filter(l => l !== location)
        : [...prev.preferred_location, location]
    }));
  };

  const toggleJobType = (type: string) => {
    setFormData(prev => ({
      ...prev,
      preferred_job_type: prev.preferred_job_type.includes(type)
        ? prev.preferred_job_type.filter(t => t !== type)
        : [...prev.preferred_job_type, type]
    }));
  };

  const complete = Boolean(formData.job_title && formData.bio && formData.skills.length && formData.cv_url);

  if (loading) return (
    <div className="min-h-screen bg-background p-4 space-y-3">
      <div className="h-32 w-full rounded-md bg-muted animate-pulse" />
      <div className="h-6 w-1/2 rounded bg-muted animate-pulse" />
      <div className="h-40 w-full rounded-md bg-muted animate-pulse" />
    </div>
  );

  const displayName = account.name || "Job Seeker";
  const initials = displayName.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const card = "rounded-2xl border border-border/60 bg-card shadow-sm";
  const sectionTitle = (Icon: any, text: string) => (
    <div className="flex items-center gap-2 mb-3">
      <Icon className="h-5 w-5 text-primary" />
      <h2 className="text-base font-bold text-foreground">{text}</h2>
    </div>
  );
  const field = "h-10 rounded-lg bg-muted/40 border-border/70";

  return (
    <div className="min-h-screen bg-muted/30 pb-24 md:pb-6">
      <main className="container mx-auto max-w-7xl p-3 sm:p-4 lg:p-6 space-y-4">
        {/* Banner */}
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-primary via-secondary to-accent p-4 sm:p-6 text-primary-foreground shadow-lg">
          <Briefcase className="pointer-events-none absolute -right-4 -bottom-6 h-32 w-32 opacity-15 hidden sm:block" />
          <div className="relative flex items-center gap-3 sm:gap-5">
            <Button variant="ghost" size="icon" onClick={() => navigate("/jobs")} className="h-8 w-8 shrink-0 text-primary-foreground hover:bg-primary-foreground/15 lg:hidden" aria-label="Back to jobs">
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div className="hidden sm:flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary-foreground/25">
              <User className="h-8 w-8" />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-lg sm:text-2xl font-bold leading-tight">My Job Seeker Profile</h1>
              <p className="text-xs sm:text-sm opacity-90">Manage your professional information to get better job matches</p>
            </div>
            <NotificationBell className="lg:hidden" />
          </div>
          <JobsSubNav className="relative mt-3" />
        </section>

        <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)] items-start">
          {/* Summary */}
          <aside className={`${card} p-5 lg:sticky lg:top-4`}>
            <div className="flex flex-col items-center text-center">
              <div className="relative">
                <Avatar className="h-28 w-28 sm:h-32 sm:w-32 ring-4 ring-primary/10">
                  <AvatarImage src={account.avatar || undefined} alt={displayName} className="object-cover" />
                  <AvatarFallback className="text-2xl font-bold bg-primary/10 text-primary">{initials}</AvatarFallback>
                </Avatar>
                <button type="button" onClick={() => navigate("/profile")} aria-label="Change photo" className="absolute bottom-1 right-1 flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground shadow ring-2 ring-card">
                  <Camera className="h-4 w-4" />
                </button>
              </div>
              <h2 className="mt-3 text-xl font-bold text-foreground truncate max-w-full">{displayName}</h2>
              <p className="text-sm font-medium text-primary">{formData.job_title || "Job Seeker"}</p>
            </div>
            <div className="my-4 h-px bg-border" />
            <ul className="space-y-2.5 text-sm text-foreground">
              {account.email && <li className="flex items-center gap-3 min-w-0"><Mail className="h-4 w-4 shrink-0 text-primary" /><span className="truncate">{account.email}</span></li>}
              {formData.phone && <li className="flex items-center gap-3 min-w-0"><Phone className="h-4 w-4 shrink-0 text-primary" /><span className="truncate">{formData.phone}</span></li>}
              {formData.preferred_location.length > 0 && <li className="flex items-center gap-3 min-w-0"><MapPin className="h-4 w-4 shrink-0 text-primary" /><span className="truncate">{formData.preferred_location.join(", ")}</span></li>}
            </ul>
            <div className={`mt-4 rounded-xl p-3 text-center ${complete ? "bg-accent/10" : "bg-muted"}`}>
              <p className="flex items-center justify-center gap-2 text-sm font-semibold text-foreground">
                <CheckCircle2 className={`h-5 w-5 ${complete ? "text-accent" : "text-muted-foreground"}`} />
                {complete ? "Profile is complete" : "Profile incomplete"}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">{complete ? "Keep your information up to date." : "Add title, bio, skills and CV."}</p>
            </div>
            <div className="mt-3 flex items-center justify-between rounded-xl border border-border/60 p-3">
              <div className="flex items-center gap-2 min-w-0">
                {formData.is_visible ? <Eye className="h-4 w-4 text-accent" /> : <EyeOff className="h-4 w-4 text-muted-foreground" />}
                <div className="min-w-0">
                  <p className="text-sm font-medium">Profile Visibility</p>
                  <p className="text-xs text-muted-foreground truncate">{formData.is_visible ? "Employers can find you" : "Hidden from job seekers list"}</p>
                </div>
              </div>
              <Switch checked={formData.is_visible} onCheckedChange={(checked) => setFormData(prev => ({ ...prev, is_visible: checked }))} />
            </div>
            <Button onClick={handleSave} disabled={saving} className="mt-4 w-full h-11 rounded-xl text-base font-semibold">
              <Pencil className="h-4 w-4 mr-2" />{saving ? "Saving..." : "Save Profile"}
            </Button>
          </aside>

          <div className="space-y-4 min-w-0">
            <section className={`${card} p-4 sm:p-5`}>
              {sectionTitle(User, "Basic Information")}
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <Label className="text-sm font-semibold">Job Title / Professional Title</Label>
                    <Input value={formData.job_title} onChange={(e) => setFormData({ ...formData, job_title: e.target.value })} placeholder="e.g., Mathematics Teacher" className={field} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-sm font-semibold">Phone Number (for employers to contact you)</Label>
                    <Input value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} placeholder="e.g., +256 700 000 000" className={field} />
                  </div>
                </div>
                <div className="space-y-1.5 flex flex-col">
                  <Label className="text-sm font-semibold">Bio / About Me</Label>
                  <Textarea value={formData.bio} onChange={(e) => setFormData({ ...formData, bio: e.target.value })} placeholder="Tell employers about yourself..." className="flex-1 min-h-[104px] rounded-lg bg-muted/40 border-border/70" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-sm font-semibold">Education Level</Label>
                  <Select value={formData.education_level} onValueChange={(v) => setFormData({ ...formData, education_level: v })}>
                    <SelectTrigger className={field}><SelectValue placeholder="Select" /></SelectTrigger>
                    <SelectContent>{EDUCATION_LEVELS.map(level => <SelectItem key={level} value={level}>{level}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-sm font-semibold">Years of Experience</Label>
                  <Input type="number" value={formData.experience_years} onChange={(e) => setFormData({ ...formData, experience_years: e.target.value })} placeholder="e.g., 5" className={field} />
                </div>
              </div>
            </section>

            <section className={`${card} p-4 sm:p-5`}>
              {sectionTitle(Star, "Skills")}
              <div className="flex gap-2">
                <Input value={newSkill} onChange={(e) => setNewSkill(e.target.value)} placeholder="Add a skill" className={field} onKeyDown={(e) => e.key === "Enter" && addSkill()} />
                <Button type="button" onClick={addSkill} className="h-10 px-5 rounded-lg">Add</Button>
              </div>
              {formData.skills.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-3">
                  {formData.skills.map(skill => (
                    <Badge key={skill} variant="secondary" className="cursor-pointer text-xs" onClick={() => setFormData(prev => ({ ...prev, skills: prev.skills.filter(s => s !== skill) }))}>{skill} ×</Badge>
                  ))}
                </div>
              )}
            </section>

            <section className={`${card} p-4 sm:p-5`}>
              {sectionTitle(GraduationCap, "Preferred Job Type")}
              <div className="flex flex-wrap gap-2">
                {JOB_TYPES.map(type => {
                  const on = formData.preferred_job_type.includes(type.value);
                  return (
                    <button key={type.value} type="button" onClick={() => toggleJobType(type.value)}
                      className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:border-primary/50"}`}>
                      {type.label}
                    </button>
                  );
                })}
              </div>
            </section>

            <section className={`${card} p-4 sm:p-5`}>
              {sectionTitle(MapPin, "Preferred Locations")}
              <div className="flex flex-wrap gap-2">
                {LOCATIONS.map(location => {
                  const on = formData.preferred_location.includes(location);
                  return (
                    <button key={location} type="button" onClick={() => toggleLocation(location)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:border-primary/50"}`}>
                      {location}
                    </button>
                  );
                })}
              </div>
            </section>

            <div className="grid gap-4 md:grid-cols-2">
              <section className={`${card} p-4 sm:p-5`}>
                {sectionTitle(Wallet, "Salary Expectations (UGX)")}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-sm font-semibold">Minimum</Label>
                    <Input type="number" value={formData.salary_expectation_min} onChange={(e) => setFormData({ ...formData, salary_expectation_min: e.target.value })} placeholder="e.g., 500000" className={field} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-sm font-semibold">Maximum</Label>
                    <Input type="number" value={formData.salary_expectation_max} onChange={(e) => setFormData({ ...formData, salary_expectation_max: e.target.value })} placeholder="e.g., 1000000" className={field} />
                  </div>
                </div>
              </section>

              <section className={`${card} p-4 sm:p-5`}>
                {sectionTitle(FileText, "Documents")}
                <label className="block cursor-pointer rounded-xl border border-dashed border-primary/40 bg-primary/5 p-3 hover:bg-primary/10">
                  <span className="text-sm font-medium text-foreground">CV / Resume</span>
                  <div className="mt-1 flex items-center justify-center gap-3">
                    <UploadCloud className="h-8 w-8 text-primary shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm"><span className="font-semibold text-primary">{uploadingCV ? "Uploading..." : "Choose File"}</span> or drag and drop</p>
                      <p className="text-xs text-muted-foreground">PDF, DOC or DOCX (Max 5MB)</p>
                    </div>
                  </div>
                  <input type="file" accept=".pdf,.doc,.docx" onChange={handleCVUpload} disabled={uploadingCV} className="sr-only" />
                </label>
                {formData.cv_url && <a href={formData.cv_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-xs text-primary hover:underline">View uploaded CV</a>}
              </section>
            </div>

            <Button onClick={handleSave} disabled={saving} className="w-full h-11 rounded-xl lg:hidden">{saving ? "Saving..." : "Save Profile"}</Button>
          </div>
        </div>
      </main>
      <Navigation />
    </div>
  );
};

export default JobSeekerProfile;