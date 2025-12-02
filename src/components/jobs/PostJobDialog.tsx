import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { CLASS_LEVELS, SUBJECTS } from "@/lib/constants";

interface PostJobDialogProps {
  onJobPosted: () => void;
}

const PostJobDialog = ({ onJobPosted }: PostJobDialogProps) => {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [posting, setPosting] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [categories, setCategories] = useState<any[]>([]);
  const [subcategories, setSubcategories] = useState<any[]>([]);
  const [formData, setFormData] = useState({
    job_title: "",
    job_description: "",
    requirements: "",
    responsibilities: "",
    category_id: "",
    subcategory_id: "",
    subject: "",
    class_level: "",
    contact: "",
    location: "",
    salary_min: "",
    salary_max: "",
    job_type: "full_time",
    application_deadline: "",
  });

  useEffect(() => {
    checkUser();
    fetchCategories();
  }, []);

  useEffect(() => {
    if (formData.category_id) {
      fetchSubcategories(formData.category_id);
    }
  }, [formData.category_id]);

  const checkUser = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    setUser(session?.user || null);
  };

  const fetchCategories = async () => {
    const { data } = await supabase
      .from("job_categories")
      .select("*")
      .order("name");
    setCategories(data || []);
  };

  const fetchSubcategories = async (categoryId: string) => {
    const { data } = await supabase
      .from("job_subcategories")
      .select("*")
      .eq("category_id", categoryId)
      .order("name");
    setSubcategories(data || []);
  };

  const handlePostJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast.error("Please login to post a job");
      navigate("/auth");
      return;
    }

    setPosting(true);
    try {
      const { error } = await supabase.from("jobs").insert([{
        user_id: user.id,
        job_title: formData.job_title,
        job_description: formData.job_description,
        requirements: formData.requirements,
        responsibilities: formData.responsibilities,
        category_id: formData.category_id || null,
        subcategory_id: formData.subcategory_id || null,
        subject: formData.subject || null,
        class_level: formData.class_level || null,
        contact: formData.contact,
        location: formData.location,
        salary_min: formData.salary_min ? parseFloat(formData.salary_min) : null,
        salary_max: formData.salary_max ? parseFloat(formData.salary_max) : null,
        job_type: formData.job_type as "full_time" | "part_time" | "remote" | "contract",
        application_deadline: formData.application_deadline || null,
      }]);

      if (error) throw error;
      
      toast.success("Job posted successfully!");
      setOpen(false);
      setFormData({
        job_title: "",
        job_description: "",
        requirements: "",
        responsibilities: "",
        category_id: "",
        subcategory_id: "",
        subject: "",
        class_level: "",
        contact: "",
        location: "",
        salary_min: "",
        salary_max: "",
        job_type: "full_time",
        application_deadline: "",
      });
      onJobPosted();
    } catch (error: any) {
      toast.error(error.message || "Failed to post job");
    } finally {
      setPosting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary" size="sm" className="h-8">
          <Plus className="h-4 w-4 mr-1" />
          Post Job
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Post a New Job</DialogTitle>
          <DialogDescription>Fill in the job details to attract the right candidates</DialogDescription>
        </DialogHeader>
        <form onSubmit={handlePostJob} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 space-y-2">
              <Label htmlFor="job_title">Job Title *</Label>
              <Input
                id="job_title"
                value={formData.job_title}
                onChange={(e) => setFormData({ ...formData, job_title: e.target.value })}
                placeholder="e.g., Mathematics Teacher"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="category">Category *</Label>
              <Select value={formData.category_id} onValueChange={(val) => setFormData({ ...formData, category_id: val, subcategory_id: "" })}>
                <SelectTrigger id="category">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map(cat => (
                    <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="subcategory">Sub-category</Label>
              <Select 
                value={formData.subcategory_id} 
                onValueChange={(val) => setFormData({ ...formData, subcategory_id: val })}
                disabled={!formData.category_id}
              >
                <SelectTrigger id="subcategory">
                  <SelectValue placeholder="Select sub-category" />
                </SelectTrigger>
                <SelectContent>
                  {subcategories.map(sub => (
                    <SelectItem key={sub.id} value={sub.id}>{sub.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="subject">Subject (if teaching)</Label>
              <Select value={formData.subject} onValueChange={(val) => setFormData({ ...formData, subject: val })}>
                <SelectTrigger id="subject">
                  <SelectValue placeholder="Select subject" />
                </SelectTrigger>
                <SelectContent>
                  {SUBJECTS.map(sub => (
                    <SelectItem key={sub} value={sub}>{sub}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="class_level">Class Level (if teaching)</Label>
              <Select value={formData.class_level} onValueChange={(val) => setFormData({ ...formData, class_level: val })}>
                <SelectTrigger id="class_level">
                  <SelectValue placeholder="Select class" />
                </SelectTrigger>
                <SelectContent>
                  {CLASS_LEVELS.map(cls => (
                    <SelectItem key={cls.id} value={cls.name}>{cls.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="job_type">Job Type *</Label>
              <Select value={formData.job_type} onValueChange={(val) => setFormData({ ...formData, job_type: val })}>
                <SelectTrigger id="job_type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="full_time">Full-time</SelectItem>
                  <SelectItem value="part_time">Part-time</SelectItem>
                  <SelectItem value="remote">Remote</SelectItem>
                  <SelectItem value="contract">Contract</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="location">Location *</Label>
              <Input
                id="location"
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                placeholder="e.g., Kampala, Uganda"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="salary_min">Min Salary (UGX)</Label>
              <Input
                id="salary_min"
                type="number"
                value={formData.salary_min}
                onChange={(e) => setFormData({ ...formData, salary_min: e.target.value })}
                placeholder="e.g., 500000"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="salary_max">Max Salary (UGX)</Label>
              <Input
                id="salary_max"
                type="number"
                value={formData.salary_max}
                onChange={(e) => setFormData({ ...formData, salary_max: e.target.value })}
                placeholder="e.g., 1000000"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="application_deadline">Application Deadline</Label>
              <Input
                id="application_deadline"
                type="date"
                value={formData.application_deadline}
                onChange={(e) => setFormData({ ...formData, application_deadline: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="contact">Contact *</Label>
              <Input
                id="contact"
                value={formData.contact}
                onChange={(e) => setFormData({ ...formData, contact: e.target.value })}
                placeholder="Email or phone"
                required
              />
            </div>

            <div className="col-span-2 space-y-2">
              <Label htmlFor="job_description">Job Description *</Label>
              <Textarea
                id="job_description"
                value={formData.job_description}
                onChange={(e) => setFormData({ ...formData, job_description: e.target.value })}
                rows={4}
                placeholder="Describe the role..."
                required
              />
            </div>

            <div className="col-span-2 space-y-2">
              <Label htmlFor="requirements">Requirements</Label>
              <Textarea
                id="requirements"
                value={formData.requirements}
                onChange={(e) => setFormData({ ...formData, requirements: e.target.value })}
                rows={3}
                placeholder="List qualifications and requirements..."
              />
            </div>

            <div className="col-span-2 space-y-2">
              <Label htmlFor="responsibilities">Responsibilities</Label>
              <Textarea
                id="responsibilities"
                value={formData.responsibilities}
                onChange={(e) => setFormData({ ...formData, responsibilities: e.target.value })}
                rows={3}
                placeholder="List key responsibilities..."
              />
            </div>
          </div>

          <Button type="submit" disabled={posting} className="w-full">
            {posting ? "Posting..." : "Post Job"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default PostJobDialog;