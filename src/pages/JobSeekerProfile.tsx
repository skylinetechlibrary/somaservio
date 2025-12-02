import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { ArrowLeft, Upload, FileText, Award } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import Navigation from "@/components/Navigation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { EDUCATION_LEVELS, SUBJECTS } from "@/lib/constants";

const JobSeekerProfile = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<any>(null);
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const [selectedLevels, setSelectedLevels] = useState<string[]>([]);
  const [selectedLocations, setSelectedLocations] = useState<string[]>([]);
  const [newLocation, setNewLocation] = useState("");

  useEffect(() => {
    checkUser();
  }, []);

  useEffect(() => {
    if (user) {
      fetchProfile();
    }
  }, [user]);

  const checkUser = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      navigate("/auth");
      return;
    }
    setUser(session.user);
  };

  const fetchProfile = async () => {
    try {
      const { data, error } = await supabase
        .from("job_seeker_profiles")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (error && error.code !== "PGRST116") throw error;

      if (data) {
        setProfile(data);
        setSelectedSubjects(data.teaching_subjects || []);
        setSelectedLevels(data.preferred_levels || []);
        setSelectedLocations(data.preferred_location || []);
      }
    } catch (error) {
      console.error("Error fetching profile:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleUploadCV = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const fileExt = file.name.split(".").pop();
    const filePath = `${user.id}/${Date.now()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from("message-files")
      .upload(filePath, file);

    if (uploadError) {
      toast.error("Failed to upload CV");
      return;
    }

    const { data } = supabase.storage.from("message-files").getPublicUrl(filePath);
    
    setProfile({ ...profile, cv_url: data.publicUrl });
    toast.success("CV uploaded successfully");
  };

  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      const profileData = {
        user_id: user.id,
        education_level: profile?.education_level,
        teaching_subjects: selectedSubjects,
        job_title: profile?.job_title,
        experience_years: profile?.experience_years,
        preferred_levels: selectedLevels,
        preferred_location: selectedLocations,
        salary_expectation_min: profile?.salary_expectation_min,
        salary_expectation_max: profile?.salary_expectation_max,
        cv_url: profile?.cv_url,
        bio: profile?.bio,
      };

      const { error } = await supabase
        .from("job_seeker_profiles")
        .upsert(profileData);

      if (error) throw error;

      toast.success("Profile saved successfully!");
    } catch (error: any) {
      toast.error(error.message || "Failed to save profile");
    } finally {
      setSaving(false);
    }
  };

  const toggleSubject = (subject: string) => {
    setSelectedSubjects(prev =>
      prev.includes(subject) ? prev.filter(s => s !== subject) : [...prev, subject]
    );
  };

  const toggleLevel = (level: string) => {
    setSelectedLevels(prev =>
      prev.includes(level) ? prev.filter(l => l !== level) : [...prev, level]
    );
  };

  const addLocation = () => {
    if (newLocation.trim() && !selectedLocations.includes(newLocation.trim())) {
      setSelectedLocations([...selectedLocations, newLocation.trim()]);
      setNewLocation("");
    }
  };

  const removeLocation = (location: string) => {
    setSelectedLocations(prev => prev.filter(l => l !== location));
  };

  if (loading) {
    return <div className="p-6">Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-background pb-24 md:pb-6">
      <header className="bg-gradient-to-r from-primary via-secondary to-accent text-white p-3 shadow-lg sticky top-0 z-50">
        <div className="container mx-auto flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => navigate("/jobs")} className="text-white hover:bg-white/10 h-8 px-2">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <h1 className="font-bold text-white text-base">Job Seeker Profile</h1>
        </div>
      </header>

      <main className="container mx-auto p-4 space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Your Professional Profile</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Basic Info */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="job_title">Job Title / Position</Label>
                <Input
                  id="job_title"
                  value={profile?.job_title || ""}
                  onChange={(e) => setProfile({ ...profile, job_title: e.target.value })}
                  placeholder="e.g., Mathematics Teacher"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="education_level">Education Level</Label>
                <Select 
                  value={profile?.education_level || ""} 
                  onValueChange={(val) => setProfile({ ...profile, education_level: val })}
                >
                  <SelectTrigger id="education_level">
                    <SelectValue placeholder="Select education level" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Certificate">Certificate</SelectItem>
                    <SelectItem value="Diploma">Diploma</SelectItem>
                    <SelectItem value="Bachelor's Degree">Bachelor's Degree</SelectItem>
                    <SelectItem value="Master's Degree">Master's Degree</SelectItem>
                    <SelectItem value="PhD">PhD</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="experience_years">Years of Experience</Label>
                <Input
                  id="experience_years"
                  type="number"
                  value={profile?.experience_years || ""}
                  onChange={(e) => setProfile({ ...profile, experience_years: parseInt(e.target.value) })}
                  placeholder="e.g., 5"
                />
              </div>
            </div>

            {/* Teaching Subjects */}
            <div className="space-y-2">
              <Label>Teaching Subjects / Skills</Label>
              <div className="flex flex-wrap gap-2 mb-2">
                {selectedSubjects.map(subject => (
                  <Badge key={subject} variant="secondary" className="cursor-pointer" onClick={() => toggleSubject(subject)}>
                    {subject} ×
                  </Badge>
                ))}
              </div>
              <Select onValueChange={toggleSubject}>
                <SelectTrigger>
                  <SelectValue placeholder="Add subjects..." />
                </SelectTrigger>
                <SelectContent>
                  {SUBJECTS.map(subject => (
                    <SelectItem key={subject} value={subject}>{subject}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Preferred Levels */}
            <div className="space-y-2">
              <Label>Preferred Education Levels</Label>
              <div className="flex flex-wrap gap-2">
                {EDUCATION_LEVELS.map(level => (
                  <Badge
                    key={level.id}
                    variant={selectedLevels.includes(level.name) ? "default" : "outline"}
                    className="cursor-pointer"
                    onClick={() => toggleLevel(level.name)}
                  >
                    {level.name}
                  </Badge>
                ))}
              </div>
            </div>

            {/* Preferred Locations */}
            <div className="space-y-2">
              <Label>Preferred Locations</Label>
              <div className="flex flex-wrap gap-2 mb-2">
                {selectedLocations.map(location => (
                  <Badge key={location} variant="secondary" className="cursor-pointer" onClick={() => removeLocation(location)}>
                    {location} ×
                  </Badge>
                ))}
              </div>
              <div className="flex gap-2">
                <Input
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  placeholder="Add location..."
                  onKeyPress={(e) => e.key === "Enter" && addLocation()}
                />
                <Button type="button" variant="outline" onClick={addLocation}>Add</Button>
              </div>
            </div>

            {/* Salary Expectations */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="salary_min">Min Salary (UGX)</Label>
                <Input
                  id="salary_min"
                  type="number"
                  value={profile?.salary_expectation_min || ""}
                  onChange={(e) => setProfile({ ...profile, salary_expectation_min: parseFloat(e.target.value) })}
                  placeholder="e.g., 500000"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="salary_max">Max Salary (UGX)</Label>
                <Input
                  id="salary_max"
                  type="number"
                  value={profile?.salary_expectation_max || ""}
                  onChange={(e) => setProfile({ ...profile, salary_expectation_max: parseFloat(e.target.value) })}
                  placeholder="e.g., 1000000"
                />
              </div>
            </div>

            {/* Bio */}
            <div className="space-y-2">
              <Label htmlFor="bio">Professional Bio</Label>
              <Textarea
                id="bio"
                value={profile?.bio || ""}
                onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                rows={4}
                placeholder="Tell employers about yourself..."
              />
            </div>

            {/* CV Upload */}
            <div className="space-y-2">
              <Label htmlFor="cv">Upload CV</Label>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" onClick={() => document.getElementById("cv")?.click()}>
                  <Upload className="h-4 w-4 mr-2" />
                  {profile?.cv_url ? "Change CV" : "Upload CV"}
                </Button>
                {profile?.cv_url && (
                  <a href={profile.cv_url} target="_blank" rel="noopener noreferrer" className="text-sm text-primary flex items-center gap-1">
                    <FileText className="h-4 w-4" />
                    View Current CV
                  </a>
                )}
                <input
                  id="cv"
                  type="file"
                  className="hidden"
                  accept=".pdf,.doc,.docx"
                  onChange={handleUploadCV}
                />
              </div>
            </div>

            <Button onClick={handleSaveProfile} disabled={saving} className="w-full">
              {saving ? "Saving..." : "Save Profile"}
            </Button>
          </CardContent>
        </Card>
      </main>

      <Navigation />
    </div>
  );
};

export default JobSeekerProfile;