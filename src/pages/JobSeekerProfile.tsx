import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, User, FileText, Award } from "lucide-react";
import { useNavigate } from "react-router-dom";
import Navigation from "@/components/Navigation";
import NotificationBell from "@/components/NotificationBell";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";

const EDUCATION_LEVELS = ["Certificate", "Diploma", "Bachelor's Degree", "Master's Degree", "PhD", "Other"];
const CLASS_LEVELS = ["Nursery", "P1", "P2", "P3", "P4", "P5", "P6", "P7", "S1", "S2", "S3", "S4", "S5", "S6"];
const LOCATIONS = ["Kampala", "Wakiso", "Mukono", "Jinja", "Entebbe", "Mbarara", "Gulu", "Lira", "Mbale", "Other"];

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
    salary_expectation_max: "", cv_url: "", certificates_urls: [] as string[]
  });
  const [newSubject, setNewSubject] = useState("");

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
          cv_url: data.cv_url || "", certificates_urls: data.certificates_urls || []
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
        cv_url: formData.cv_url || null, certificates_urls: formData.certificates_urls.length > 0 ? formData.certificates_urls : null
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
      const fileName = `${session.user.id}/cv.${fileExt}`;
      const { error: uploadError } = await supabase.storage.from("library-resources").upload(fileName, file, { upsert: true });
      if (uploadError) throw uploadError;
      const { data: { publicUrl } } = supabase.storage.from("library-resources").getPublicUrl(fileName);
      setFormData(prev => ({ ...prev, cv_url: publicUrl }));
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

  if (loading) return <div className="min-h-screen bg-background flex items-center justify-center"><p>Loading...</p></div>;

  return (
    <div className="min-h-screen bg-background pb-24 md:pb-6">
      <header className="bg-gradient-to-r from-primary via-secondary to-accent text-white p-3 shadow-lg sticky top-0 z-50">
        <div className="container mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => navigate("/jobs")} className="text-white hover:bg-white/10 h-8 px-2"><ArrowLeft className="h-4 w-4" /></Button>
            <h1 className="font-bold text-white text-base">Job Seeker Profile</h1>
          </div>
          <NotificationBell />
        </div>
      </header>

      <main className="container mx-auto p-4 space-y-4">
        <Card>
          <CardHeader className="p-4 pb-2"><CardTitle className="text-sm flex items-center gap-2"><User className="h-4 w-4" />Basic Information</CardTitle></CardHeader>
          <CardContent className="p-4 pt-0 space-y-3">
            <div className="space-y-2">
              <Label className="text-xs">Job Title / Professional Title</Label>
              <Input value={formData.job_title} onChange={(e) => setFormData({ ...formData, job_title: e.target.value })} placeholder="e.g., Mathematics Teacher" className="h-9" />
            </div>
            <div className="space-y-2">
              <Label className="text-xs">Bio / Summary</Label>
              <Textarea value={formData.bio} onChange={(e) => setFormData({ ...formData, bio: e.target.value })} placeholder="Tell employers about yourself..." rows={3} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label className="text-xs">Education Level</Label>
                <Select value={formData.education_level} onValueChange={(v) => setFormData({ ...formData, education_level: v })}>
                  <SelectTrigger className="h-9"><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>{EDUCATION_LEVELS.map(level => <SelectItem key={level} value={level}>{level}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Years of Experience</Label>
                <Input type="number" value={formData.experience_years} onChange={(e) => setFormData({ ...formData, experience_years: e.target.value })} placeholder="e.g., 5" className="h-9" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-4 pb-2"><CardTitle className="text-sm">Teaching Subjects</CardTitle></CardHeader>
          <CardContent className="p-4 pt-0 space-y-3">
            <div className="flex gap-2">
              <Input value={newSubject} onChange={(e) => setNewSubject(e.target.value)} placeholder="Add a subject" className="h-9" onKeyDown={(e) => e.key === "Enter" && addSubject()} />
              <Button type="button" size="sm" onClick={addSubject} className="h-9">Add</Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {formData.teaching_subjects.map(subject => (
                <Badge key={subject} variant="secondary" className="cursor-pointer" onClick={() => setFormData(prev => ({ ...prev, teaching_subjects: prev.teaching_subjects.filter(s => s !== subject) }))}>{subject} ×</Badge>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-4 pb-2"><CardTitle className="text-sm">Preferred Class Levels</CardTitle></CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="flex flex-wrap gap-2">
              {CLASS_LEVELS.map(level => (
                <Badge key={level} variant={formData.preferred_levels.includes(level) ? "default" : "outline"} className="cursor-pointer" onClick={() => toggleLevel(level)}>{level}</Badge>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-4 pb-2"><CardTitle className="text-sm">Preferred Locations</CardTitle></CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="flex flex-wrap gap-2">
              {LOCATIONS.map(location => (
                <Badge key={location} variant={formData.preferred_location.includes(location) ? "default" : "outline"} className="cursor-pointer" onClick={() => toggleLocation(location)}>{location}</Badge>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-4 pb-2"><CardTitle className="text-sm">Salary Expectations (UGX)</CardTitle></CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label className="text-xs">Minimum</Label>
                <Input type="number" value={formData.salary_expectation_min} onChange={(e) => setFormData({ ...formData, salary_expectation_min: e.target.value })} placeholder="e.g., 500000" className="h-9" />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Maximum</Label>
                <Input type="number" value={formData.salary_expectation_max} onChange={(e) => setFormData({ ...formData, salary_expectation_max: e.target.value })} placeholder="e.g., 1000000" className="h-9" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-4 pb-2"><CardTitle className="text-sm flex items-center gap-2"><FileText className="h-4 w-4" />Documents</CardTitle></CardHeader>
          <CardContent className="p-4 pt-0 space-y-4">
            <div className="space-y-2">
              <Label className="text-xs">CV / Resume</Label>
              <Input type="file" accept=".pdf,.doc,.docx" onChange={handleCVUpload} disabled={uploadingCV} className="h-9" />
              {formData.cv_url && <a href={formData.cv_url} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline">View uploaded CV</a>}
            </div>
          </CardContent>
        </Card>

        <Button onClick={handleSave} disabled={saving} className="w-full">{saving ? "Saving..." : "Save Profile"}</Button>
      </main>
      <Navigation />
    </div>
  );
};

export default JobSeekerProfile;
