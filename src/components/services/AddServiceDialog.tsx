import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { uploadToR2 } from "@/lib/r2";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { toast } from "sonner";
import { Loader2, Upload, ChevronLeft, ChevronRight, AlertCircle, CheckCircle2 } from "lucide-react";
import { UGANDA_DISTRICTS } from "@/components/schools/types";

interface Category {
  id: string;
  name: string;
  slug: string;
}

interface Subcategory {
  id: string;
  category_id: string;
  name: string;
  slug: string;
}

interface AddServiceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: Category[];
  subcategories: Subcategory[];
  onSuccess: () => void;
}

export const AddServiceDialog = ({
  open,
  onOpenChange,
  categories,
  subcategories,
  onSuccess
}: AddServiceDialogProps) => {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string>("");
  const [submitted, setSubmitted] = useState(false);
  
  const [formData, setFormData] = useState({
    business_name: "",
    category_id: "",
    subcategory_id: "",
    description: "",
    district: "",
    address: "",
    phone: "",
    email: "",
    whatsapp: "",
    website: "",
    years_experience: "",
    working_hours: "",
    serves_primary: true,
    serves_secondary: true
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  const filteredSubcategories = subcategories.filter(
    s => s.category_id === formData.category_id
  );

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        toast.error("Logo must be less than 2MB");
        return;
      }
      setLogoFile(file);
      setLogoPreview(URL.createObjectURL(file));
    }
  };

  const generateSlug = (name: string) => {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') + 
      '-' + Date.now().toString(36);
  };

  const validateStep = (stepNum: number): boolean => {
    const newErrors: Record<string, string> = {};

    if (stepNum === 1) {
      if (!formData.business_name.trim()) {
        newErrors.business_name = "Business name is required";
      }
      if (!formData.category_id) {
        newErrors.category_id = "Category is required";
      }
      if (!formData.description.trim()) {
        newErrors.description = "Description is required";
      } else if (formData.description.length < 20) {
        newErrors.description = "Description must be at least 20 characters";
      }
    }

    if (stepNum === 2) {
      if (!formData.district) {
        newErrors.district = "District is required";
      }
    }

    if (stepNum === 3) {
      if (!formData.phone.trim() && !formData.email.trim() && !formData.whatsapp.trim()) {
        newErrors.phone = "At least one contact method is required";
      }
      if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
        newErrors.email = "Invalid email format";
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    if (validateStep(step)) {
      setStep(prev => prev + 1);
    }
  };

  const handleSubmit = async () => {
    if (!validateStep(3)) return;

    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error("Please login to add a service");
        return;
      }

      // Check if user already has a pending or approved provider
      const { data: existingProvider } = await supabase
        .from('service_providers')
        .select('id, status')
        .eq('user_id', user.id)
        .in('status', ['pending', 'approved'])
        .maybeSingle();

      if (existingProvider) {
        if (existingProvider.status === 'pending') {
          toast.error("You already have a service pending approval");
        } else {
          toast.error("You already have an approved service. Edit it from your profile.");
        }
        return;
      }

      let logo_url = "";

      // Upload logo if provided
      if (logoFile) {
        const fileExt = logoFile.name.split('.').pop();
        const fileName = `${user.id}/${Date.now()}.${fileExt}`;
        
        const { error: uploadError } = await supabase.storage
          .from('provider-logos')
          .upload(fileName, logoFile);

        if (uploadError) throw uploadError;

        const { data: { publicUrl } } = supabase.storage
          .from('provider-logos')
          .getPublicUrl(fileName);

        logo_url = publicUrl;
      }

      const slug = generateSlug(formData.business_name);

      const { error } = await supabase
        .from('service_providers')
        .insert({
          user_id: user.id,
          business_name: formData.business_name.trim(),
          slug,
          category_id: formData.category_id,
          subcategory_id: formData.subcategory_id || null,
          description: formData.description.trim(),
          district: formData.district,
          address: formData.address.trim() || null,
          phone: formData.phone.trim() || null,
          email: formData.email.trim() || null,
          whatsapp: formData.whatsapp.trim() || null,
          website: formData.website.trim() || null,
          years_experience: formData.years_experience ? parseInt(formData.years_experience) : null,
          working_hours: formData.working_hours.trim() || null,
          serves_primary: formData.serves_primary,
          serves_secondary: formData.serves_secondary,
          logo_url: logo_url || null,
          status: 'pending',
          is_active: false,
          is_verified: false
        });

      if (error) throw error;

      setSubmitted(true);
      onSuccess();
    } catch (error: any) {
      console.error('Error creating service:', error);
      toast.error(error.message || "Failed to submit service");
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setStep(1);
    setSubmitted(false);
    setFormData({
      business_name: "",
      category_id: "",
      subcategory_id: "",
      description: "",
      district: "",
      address: "",
      phone: "",
      email: "",
      whatsapp: "",
      website: "",
      years_experience: "",
      working_hours: "",
      serves_primary: true,
      serves_secondary: true
    });
    setLogoFile(null);
    setLogoPreview("");
    setErrors({});
  };

  const handleClose = () => {
    onOpenChange(false);
    if (submitted) {
      resetForm();
    }
  };

  if (submitted) {
    return (
      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="max-w-sm">
          <div className="text-center py-6">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="h-8 w-8 text-primary" />
            </div>
            <h3 className="text-lg font-semibold mb-2">Submitted Successfully!</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Your service has been submitted for review. You'll be notified once it's approved.
            </p>
            <Button onClick={handleClose} className="w-full">
              Done
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Your Service</DialogTitle>
        </DialogHeader>

        {/* Progress indicator */}
        <div className="flex items-center justify-center gap-2 mb-4">
          {[1, 2, 3].map(i => (
            <div
              key={i}
              className={`h-1.5 w-10 rounded-full transition-colors ${i <= step ? 'bg-primary' : 'bg-muted'}`}
            />
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-4">
            <p className="text-xs text-muted-foreground">Step 1 of 3: Basic Information</p>
            
            {/* Logo upload */}
            <div className="flex flex-col items-center gap-2">
              <Avatar className="h-16 w-16 rounded-xl">
                <AvatarImage src={logoPreview} />
                <AvatarFallback className="rounded-xl bg-muted">
                  <Upload className="h-5 w-5 text-muted-foreground" />
                </AvatarFallback>
              </Avatar>
              <label className="cursor-pointer">
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleLogoChange}
                />
                <span className="text-xs text-primary hover:underline">
                  {logoPreview ? "Change logo" : "Upload logo (optional)"}
                </span>
              </label>
            </div>

            <div>
              <Label className="text-sm">Business Name *</Label>
              <Input
                value={formData.business_name}
                onChange={(e) => setFormData(prev => ({ ...prev, business_name: e.target.value }))}
                placeholder="Enter business name"
                className={`mt-1 ${errors.business_name ? 'border-destructive' : ''}`}
              />
              {errors.business_name && (
                <p className="text-xs text-destructive mt-1">{errors.business_name}</p>
              )}
            </div>

            <div>
              <Label className="text-sm">Category *</Label>
              <Select
                value={formData.category_id}
                onValueChange={(v) => setFormData(prev => ({ ...prev, category_id: v, subcategory_id: "" }))}
              >
                <SelectTrigger className={`mt-1 ${errors.category_id ? 'border-destructive' : ''}`}>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map(cat => (
                    <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.category_id && (
                <p className="text-xs text-destructive mt-1">{errors.category_id}</p>
              )}
            </div>

            {formData.category_id && filteredSubcategories.length > 0 && (
              <div>
                <Label className="text-sm">Subcategory</Label>
                <Select
                  value={formData.subcategory_id}
                  onValueChange={(v) => setFormData(prev => ({ ...prev, subcategory_id: v }))}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select subcategory (optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    {filteredSubcategories.map(sub => (
                      <SelectItem key={sub.id} value={sub.id}>{sub.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div>
              <Label className="text-sm">Description *</Label>
              <Textarea
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Describe your services (min 20 characters)..."
                rows={3}
                className={`mt-1 ${errors.description ? 'border-destructive' : ''}`}
              />
              {errors.description && (
                <p className="text-xs text-destructive mt-1">{errors.description}</p>
              )}
              <p className="text-xs text-muted-foreground mt-1">{formData.description.length}/500</p>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <p className="text-xs text-muted-foreground">Step 2 of 3: Location & Details</p>
            
            <div>
              <Label className="text-sm">District *</Label>
              <Select
                value={formData.district}
                onValueChange={(v) => setFormData(prev => ({ ...prev, district: v }))}
              >
                <SelectTrigger className={`mt-1 ${errors.district ? 'border-destructive' : ''}`}>
                  <SelectValue placeholder="Select district" />
                </SelectTrigger>
                <SelectContent>
                  {UGANDA_DISTRICTS.map(d => (
                    <SelectItem key={d} value={d}>{d}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.district && (
                <p className="text-xs text-destructive mt-1">{errors.district}</p>
              )}
            </div>

            <div>
              <Label className="text-sm">Address</Label>
              <Input
                value={formData.address}
                onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
                placeholder="Physical address (optional)"
                className="mt-1"
              />
            </div>

            <div>
              <Label className="text-sm">Years of Experience</Label>
              <Input
                type="number"
                min="0"
                max="100"
                value={formData.years_experience}
                onChange={(e) => setFormData(prev => ({ ...prev, years_experience: e.target.value }))}
                placeholder="e.g. 5"
                className="mt-1"
              />
            </div>

            <div>
              <Label className="text-sm">Working Hours</Label>
              <Input
                value={formData.working_hours}
                onChange={(e) => setFormData(prev => ({ ...prev, working_hours: e.target.value }))}
                placeholder="e.g. Mon-Fri 8am-5pm"
                className="mt-1"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-sm">Schools Served</Label>
              <div className="flex gap-4">
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="primary"
                    checked={formData.serves_primary}
                    onCheckedChange={(checked) => setFormData(prev => ({ ...prev, serves_primary: checked === true }))}
                  />
                  <label htmlFor="primary" className="text-sm">Primary</label>
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="secondary"
                    checked={formData.serves_secondary}
                    onCheckedChange={(checked) => setFormData(prev => ({ ...prev, serves_secondary: checked === true }))}
                  />
                  <label htmlFor="secondary" className="text-sm">Secondary</label>
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <p className="text-xs text-muted-foreground">Step 3 of 3: Contact Information</p>
            
            <Alert variant="default" className="bg-muted">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription className="text-xs">
                At least one contact method is required
              </AlertDescription>
            </Alert>

            <div>
              <Label className="text-sm">Phone</Label>
              <Input
                value={formData.phone}
                onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                placeholder="+256..."
                className={`mt-1 ${errors.phone ? 'border-destructive' : ''}`}
              />
              {errors.phone && (
                <p className="text-xs text-destructive mt-1">{errors.phone}</p>
              )}
            </div>

            <div>
              <Label className="text-sm">Email</Label>
              <Input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                placeholder="email@example.com"
                className={`mt-1 ${errors.email ? 'border-destructive' : ''}`}
              />
              {errors.email && (
                <p className="text-xs text-destructive mt-1">{errors.email}</p>
              )}
            </div>

            <div>
              <Label className="text-sm">WhatsApp</Label>
              <Input
                value={formData.whatsapp}
                onChange={(e) => setFormData(prev => ({ ...prev, whatsapp: e.target.value }))}
                placeholder="+256..."
                className="mt-1"
              />
            </div>

            <div>
              <Label className="text-sm">Website</Label>
              <Input
                value={formData.website}
                onChange={(e) => setFormData(prev => ({ ...prev, website: e.target.value }))}
                placeholder="https://..."
                className="mt-1"
              />
            </div>

            <p className="text-xs text-muted-foreground text-center bg-muted p-2 rounded">
              Your service will be reviewed by our team before going live. This usually takes 1-2 business days.
            </p>
          </div>
        )}

        {/* Navigation buttons */}
        <div className="flex justify-between mt-4 pt-2 border-t">
          <Button
            variant="outline"
            onClick={() => step === 1 ? handleClose() : setStep(prev => prev - 1)}
            disabled={loading}
          >
            <ChevronLeft className="h-4 w-4 mr-1" />
            {step === 1 ? 'Cancel' : 'Back'}
          </Button>
          
          {step < 3 ? (
            <Button onClick={handleNext}>
              Next
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          ) : (
            <Button onClick={handleSubmit} disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Submit for Review
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};