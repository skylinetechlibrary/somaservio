import { useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { MapPin, Clock, Upload, FileText, X, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { uploadToR2 } from "@/lib/r2";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { isJobClosed } from "@/lib/job-rules";

interface JobApplicationDialogProps {
  job: any;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const JobApplicationDialog = ({ job, isOpen, onClose, onSuccess }: JobApplicationDialogProps) => {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const submissionLock = useRef(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [coverLetterFile, setCoverLetterFile] = useState<File | null>(null);
  const [coverLetterType, setCoverLetterType] = useState<"text" | "file">("text");
  
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    phone: "",
    location: "",
    yearsExperience: "",
    skills: "",
    expectedSalary: "",
    coverLetter: "",
  });

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleCvFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const validTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
      if (!validTypes.includes(file.type)) {
        toast.error("Please upload a PDF or DOC/DOCX file");
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        toast.error("File size must be less than 10MB");
        return;
      }
      setCvFile(file);
    }
  };

  const handleCoverLetterFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const validTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
      if (!validTypes.includes(file.type)) {
        toast.error("Please upload a PDF or DOC/DOCX file");
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        toast.error("File size must be less than 10MB");
        return;
      }
      setCoverLetterFile(file);
    }
  };

  const isFormValid = () => {
    const hasValidCoverLetter = coverLetterType === "text" 
      ? formData.coverLetter.trim() 
      : coverLetterFile;
    
    return (
      formData.fullName.trim() &&
      formData.location.trim() &&
      formData.yearsExperience.trim() &&
      formData.skills.trim() &&
      hasValidCoverLetter &&
      cvFile
    );
  };

  const handleSubmit = async () => {
    if (submissionLock.current) return;
    submissionLock.current = true;
    setSubmitting(true);
    try {
    if (isJobClosed(job?.application_deadline)) {
      toast.error("Applications for this job are closed");
      return;
    }
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      toast.error("Please login to apply");
      navigate("/auth");
      return;
    }
    if (job.user_id === session.user.id) {
      toast.error("You cannot apply for your own job");
      return;
    }

    // Check for existing application
    const { data: existing, error: lookupError } = await supabase
      .from("job_applications")
      .select("id")
      .eq("job_id", job.id)
      .eq("user_id", session.user.id)
      .maybeSingle();
    if (lookupError) throw new Error("Could not check your applications. Please try again.");

    if (existing) {
      toast.error("You have already applied for this job");
      onSuccess?.();
      onClose();
      navigate("/my-applications");
      return;
    }

    if (!isFormValid()) {
      toast.error("Please fill in all required fields");
      return;
    }

    setSubmitting(true);
    setUploadProgress(0);

      let cvUrl = null;
      let coverLetterUrl = null;

      // Upload CV
      if (cvFile) {
        const fileExt = cvFile.name.split('.').pop();
        const fileName = `${session.user.id}/${job.id}_cv_${Date.now()}.${fileExt}`;
        
        const progressInterval = setInterval(() => {
          setUploadProgress(prev => Math.min(prev + 10, 45));
        }, 100);

        try {
          const up = await uploadToR2('applications-cv', fileName, cvFile, cvFile.type);
          cvUrl = up.path;
        } finally {
          clearInterval(progressInterval);
          setUploadProgress(50);
        }
      }

      // Upload Cover Letter if file type selected
      if (coverLetterType === "file" && coverLetterFile) {
        const fileExt = coverLetterFile.name.split('.').pop();
        const fileName = `${session.user.id}/${job.id}_cover_${Date.now()}.${fileExt}`;
        
        const progressInterval = setInterval(() => {
          setUploadProgress(prev => Math.min(prev + 10, 90));
        }, 100);

        try {
          const up = await uploadToR2('applications-cover-letters', fileName, coverLetterFile, coverLetterFile.type);
          coverLetterUrl = up.path;
        } finally {
          clearInterval(progressInterval);
          setUploadProgress(100);
        }
      }

      // Insert application
      if (isJobClosed(job?.application_deadline)) {
        throw new Error("Applications for this job are closed");
      }
      const { error } = await supabase.from("job_applications").insert({
        job_id: job.id,
        user_id: session.user.id,
        full_name: formData.fullName,
        email: formData.email || null,
        phone: formData.phone || null,
        location: formData.location,
        years_experience: formData.yearsExperience,
        skills: formData.skills,
        expected_salary: formData.expectedSalary || null,
        cover_letter: coverLetterType === "text" ? formData.coverLetter : null,
        cover_letter_url: coverLetterUrl,
        cv_url: cvUrl,
        status: "applied",
      });

      if (error?.code === "23505") {
        toast.info("You have already applied for this job");
        onSuccess?.();
        onClose();
        navigate("/my-applications");
        return;
      }
      if (error) throw error;

      toast.success("Application submitted successfully!");
      resetForm();
      onSuccess?.();
      onClose();
    } catch (error: any) {
      console.error("Application submission error:", error);
      toast.error(error.message || "Failed to submit application");
    } finally {
      submissionLock.current = false;
      setSubmitting(false);
      setUploadProgress(0);
    }
  };

  const resetForm = () => {
    setFormData({
      fullName: "",
      email: "",
      phone: "",
      location: "",
      yearsExperience: "",
      skills: "",
      expectedSalary: "",
      coverLetter: "",
    });
    setCvFile(null);
    setCoverLetterFile(null);
    setCoverLetterType("text");
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="w-[calc(100%-1rem)] max-w-lg mx-auto max-h-[95vh] overflow-y-auto p-4">
        <DialogHeader className="pb-2">
          <DialogTitle className="text-base pr-6 leading-tight">{job?.job_title}</DialogTitle>
          <p className="text-xs text-muted-foreground mt-1">
            {job?.profiles?.first_name} {job?.profiles?.last_name}
            {job?.profiles?.school_or_workplace && ` • ${job.profiles.school_or_workplace}`}
          </p>
        </DialogHeader>

        <div className="flex flex-wrap gap-1.5 mb-3">
          {job?.job_type && <Badge variant="outline" className="text-xs">{job.job_type.replace('_', '-')}</Badge>}
          {job?.location && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="h-3 w-3" />
              <span>{job.location}</span>
            </div>
          )}
          {job?.created_at && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="h-3 w-3" />
              <span>Posted {formatDistanceToNow(new Date(job.created_at), { addSuffix: true })}</span>
            </div>
          )}
        </div>

        {job?.job_description && (
          <div className="mb-4">
            <h4 className="font-medium text-xs mb-1">Description</h4>
            <p className="text-xs text-muted-foreground line-clamp-3">{job.job_description}</p>
          </div>
        )}

        <div className="space-y-3 border-t pt-4">
          <h3 className="font-semibold text-sm">Application Form</h3>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="fullName" className="text-xs">Full Name *</Label>
              <Input
                id="fullName"
                placeholder="Your full name"
                value={formData.fullName}
                onChange={(e) => handleInputChange("fullName", e.target.value)}
                className="h-9 text-sm"
              />
            </div>
            
            <div className="space-y-1">
              <Label htmlFor="email" className="text-xs">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="your@email.com"
                value={formData.email}
                onChange={(e) => handleInputChange("email", e.target.value)}
                className="h-9 text-sm"
              />
            </div>
            
            <div className="space-y-1">
              <Label htmlFor="phone" className="text-xs">Phone</Label>
              <Input
                id="phone"
                placeholder="+256..."
                value={formData.phone}
                onChange={(e) => handleInputChange("phone", e.target.value)}
                className="h-9 text-sm"
              />
            </div>
            
            <div className="space-y-1">
              <Label htmlFor="location" className="text-xs">Location *</Label>
              <Input
                id="location"
                placeholder="Your location"
                value={formData.location}
                onChange={(e) => handleInputChange("location", e.target.value)}
                className="h-9 text-sm"
              />
            </div>
            
            <div className="space-y-1">
              <Label htmlFor="experience" className="text-xs">Years of Experience *</Label>
              <Input
                id="experience"
                placeholder="e.g., 3 years"
                value={formData.yearsExperience}
                onChange={(e) => handleInputChange("yearsExperience", e.target.value)}
                className="h-9 text-sm"
              />
            </div>
            
            <div className="space-y-1">
              <Label htmlFor="salary" className="text-xs">Expected Salary (UGX)</Label>
              <Input
                id="salary"
                placeholder="e.g., 1,500,000"
                value={formData.expectedSalary}
                onChange={(e) => handleInputChange("expectedSalary", e.target.value)}
                className="h-9 text-sm"
              />
            </div>
          </div>
          
          <div className="space-y-1">
            <Label htmlFor="skills" className="text-xs">Skills *</Label>
            <Input
              id="skills"
              placeholder="e.g., Teaching, Communication, MS Office"
              value={formData.skills}
              onChange={(e) => handleInputChange("skills", e.target.value)}
              className="h-9 text-sm"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="cv" className="text-xs">Upload CV (PDF/DOC) *</Label>
            <div className="relative">
              <input
                id="cv"
                type="file"
                accept=".pdf,.doc,.docx"
                onChange={handleCvFileChange}
                className="hidden"
              />
              <label
                htmlFor="cv"
                className="flex items-center gap-2 p-3 border border-dashed rounded-md cursor-pointer hover:border-primary transition-colors"
              >
                {cvFile ? (
                  <div className="flex items-center justify-between w-full">
                    <div className="flex items-center gap-2 text-sm">
                      <FileText className="h-4 w-4 text-primary" />
                      <span className="truncate max-w-[200px]">{cvFile.name}</span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-6 w-6 p-0"
                      onClick={(e) => {
                        e.preventDefault();
                        setCvFile(null);
                      }}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Upload className="h-4 w-4" />
                    <span>Click to upload CV</span>
                  </div>
                )}
              </label>
            </div>
          </div>

          {/* Cover Letter Section */}
          <div className="space-y-2">
            <Label className="text-xs">Cover Letter / Motivation *</Label>
            <RadioGroup
              value={coverLetterType}
              onValueChange={(value: "text" | "file") => setCoverLetterType(value)}
              className="flex gap-4"
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="text" id="cl-text" />
                <Label htmlFor="cl-text" className="text-xs font-normal cursor-pointer">Type it</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="file" id="cl-file" />
                <Label htmlFor="cl-file" className="text-xs font-normal cursor-pointer">Upload file</Label>
              </div>
            </RadioGroup>

            {coverLetterType === "text" ? (
              <Textarea
                id="coverLetter"
                placeholder="Tell us why you're the right fit for this role..."
                value={formData.coverLetter}
                onChange={(e) => handleInputChange("coverLetter", e.target.value)}
                rows={4}
                className="text-sm resize-none"
              />
            ) : (
              <div className="relative">
                <input
                  id="coverLetterFile"
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={handleCoverLetterFileChange}
                  className="hidden"
                />
                <label
                  htmlFor="coverLetterFile"
                  className="flex items-center gap-2 p-3 border border-dashed rounded-md cursor-pointer hover:border-primary transition-colors"
                >
                  {coverLetterFile ? (
                    <div className="flex items-center justify-between w-full">
                      <div className="flex items-center gap-2 text-sm">
                        <FileText className="h-4 w-4 text-primary" />
                        <span className="truncate max-w-[200px]">{coverLetterFile.name}</span>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0"
                        onClick={(e) => {
                          e.preventDefault();
                          setCoverLetterFile(null);
                        }}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Upload className="h-4 w-4" />
                      <span>Click to upload cover letter</span>
                    </div>
                  )}
                </label>
              </div>
            )}
          </div>

          {uploadProgress > 0 && uploadProgress < 100 && (
            <Progress value={uploadProgress} className="h-1" />
          )}
        </div>

        <div className="flex flex-col gap-2 pt-4 border-t mt-4">
          <Button
            className="w-full h-10"
            onClick={handleSubmit}
            disabled={submitting || isJobClosed(job?.application_deadline) || !isFormValid()}
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Submitting...
              </>
            ) : (
              "Submit Application"
            )}
          </Button>
          <Button
            variant="outline"
            className="w-full h-10"
            onClick={handleClose}
            disabled={submitting}
          >
            Cancel
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default JobApplicationDialog;