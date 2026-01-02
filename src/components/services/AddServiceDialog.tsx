import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "sonner";
import { Loader2, Upload, ChevronLeft, ChevronRight } from "lucide-react";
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

  const filteredSubcategories = subcategories.filter(
    s => s.category_id === formData.category_id
  );

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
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

  const handleSubmit = async () => {
    if (!formData.business_name || !formData.category_id || !formData.description || !formData.district) {
      toast.error("Please fill in all required fields");
      return;
    }

    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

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
          business_name: formData.business_name,
          slug,
          category_id: formData.category_id,
          subcategory_id: formData.subcategory_id || null,
          description: formData.description,
          district: formData.district,
          address: formData.address,
          phone: formData.phone,
          email: formData.email,
          whatsapp: formData.whatsapp,
          website: formData.website,
          years_experience: formData.years_experience ? parseInt(formData.years_experience) : 0,
          working_hours: formData.working_hours,
          serves_primary: formData.serves_primary,
          serves_secondary: formData.serves_secondary,
          logo_url,
          status: 'pending',
          is_active: false
        });

      if (error) throw error;

      onSuccess();
      onOpenChange(false);
      resetForm();
    } catch (error: any) {
      console.error('Error creating service:', error);
      toast.error(error.message || "Failed to submit service");
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setStep(1);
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
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Your Service</DialogTitle>
        </DialogHeader>

        {/* Progress indicator */}
        <div className="flex items-center justify-center gap-2 mb-4">
          {[1, 2, 3].map(i => (
            <div
              key={i}
              className={`h-2 w-8 rounded-full ${i <= step ? 'bg-primary' : 'bg-muted'}`}
            />
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-4">
            <h3 className="font-medium text-sm text-muted-foreground">Step 1: Basic Information</h3>
            
            {/* Logo upload */}
            <div className="flex flex-col items-center gap-3">
              <Avatar className="h-20 w-20 rounded-xl">
                <AvatarImage src={logoPreview} />
                <AvatarFallback className="rounded-xl bg-muted">
                  <Upload className="h-6 w-6 text-muted-foreground" />
                </AvatarFallback>
              </Avatar>
              <label className="cursor-pointer">
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleLogoChange}
                />
                <span className="text-sm text-primary hover:underline">
                  {logoPreview ? "Change logo" : "Upload logo"}
                </span>
              </label>
            </div>

            <div>
              <Label>Business Name *</Label>
              <Input
                value={formData.business_name}
                onChange={(e) => setFormData(prev => ({ ...prev, business_name: e.target.value }))}
                placeholder="Enter business name"
              />
            </div>

            <div>
              <Label>Category *</Label>
              <Select
                value={formData.category_id}
                onValueChange={(v) => setFormData(prev => ({ ...prev, category_id: v, subcategory_id: "" }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map(cat => (
                    <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {formData.category_id && (
              <div>
                <Label>Subcategory</Label>
                <Select
                  value={formData.subcategory_id}
                  onValueChange={(v) => setFormData(prev => ({ ...prev, subcategory_id: v }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select subcategory" />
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
              <Label>Description *</Label>
              <Textarea
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Describe your services..."
                rows={3}
              />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h3 className="font-medium text-sm text-muted-foreground">Step 2: Location & Details</h3>
            
            <div>
              <Label>District *</Label>
              <Select
                value={formData.district}
                onValueChange={(v) => setFormData(prev => ({ ...prev, district: v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select district" />
                </SelectTrigger>
                <SelectContent>
                  {UGANDA_DISTRICTS.map(d => (
                    <SelectItem key={d} value={d}>{d}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Address</Label>
              <Input
                value={formData.address}
                onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
                placeholder="Physical address"
              />
            </div>

            <div>
              <Label>Years of Experience</Label>
              <Input
                type="number"
                value={formData.years_experience}
                onChange={(e) => setFormData(prev => ({ ...prev, years_experience: e.target.value }))}
                placeholder="e.g. 5"
              />
            </div>

            <div>
              <Label>Working Hours</Label>
              <Input
                value={formData.working_hours}
                onChange={(e) => setFormData(prev => ({ ...prev, working_hours: e.target.value }))}
                placeholder="e.g. Mon-Fri 8am-5pm"
              />
            </div>

            <div className="space-y-2">
              <Label>Schools Served</Label>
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
            <h3 className="font-medium text-sm text-muted-foreground">Step 3: Contact Information</h3>
            
            <div>
              <Label>Phone *</Label>
              <Input
                value={formData.phone}
                onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                placeholder="+256..."
              />
            </div>

            <div>
              <Label>Email</Label>
              <Input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                placeholder="email@example.com"
              />
            </div>

            <div>
              <Label>WhatsApp</Label>
              <Input
                value={formData.whatsapp}
                onChange={(e) => setFormData(prev => ({ ...prev, whatsapp: e.target.value }))}
                placeholder="+256..."
              />
            </div>

            <div>
              <Label>Website</Label>
              <Input
                value={formData.website}
                onChange={(e) => setFormData(prev => ({ ...prev, website: e.target.value }))}
                placeholder="https://..."
              />
            </div>

            <p className="text-xs text-muted-foreground text-center">
              Your service will be reviewed by our team before going live.
            </p>
          </div>
        )}

        {/* Navigation buttons */}
        <div className="flex justify-between mt-4">
          <Button
            variant="outline"
            onClick={() => setStep(prev => prev - 1)}
            disabled={step === 1}
          >
            <ChevronLeft className="h-4 w-4 mr-1" />
            Back
          </Button>
          
          {step < 3 ? (
            <Button onClick={() => setStep(prev => prev + 1)}>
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
