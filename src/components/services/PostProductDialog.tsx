import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { toast } from "sonner";
import { Loader2, Upload, X, Plus, ImageIcon } from "lucide-react";

interface PostProductDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  providerId: string;
  onSuccess: () => void;
}

export const PostProductDialog = ({
  open,
  onOpenChange,
  providerId,
  onSuccess
}: PostProductDialogProps) => {
  const [loading, setLoading] = useState(false);
  const [images, setImages] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  
  const [formData, setFormData] = useState({
    name: "",
    post_type: "service" as "product" | "service",
    description: "",
    price: "",
    price_type: "fixed" as "fixed" | "request",
    availability: "available" as "available" | "out_of_stock" | "on_request",
    delivery_option: "on_site" as "delivery" | "on_site" | "both"
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (images.length + files.length > 5) {
      toast.error("Maximum 5 images allowed");
      return;
    }

    const validFiles = files.filter(file => {
      if (file.size > 5 * 1024 * 1024) {
        toast.error(`${file.name} is too large (max 5MB)`);
        return false;
      }
      return true;
    });

    setImages(prev => [...prev, ...validFiles]);
    validFiles.forEach(file => {
      setImagePreviews(prev => [...prev, URL.createObjectURL(file)]);
    });
  };

  const removeImage = (index: number) => {
    setImages(prev => prev.filter((_, i) => i !== index));
    setImagePreviews(prev => prev.filter((_, i) => i !== index));
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.name.trim()) {
      newErrors.name = "Name is required";
    }
    if (!formData.description.trim()) {
      newErrors.description = "Description is required";
    } else if (formData.description.length < 10) {
      newErrors.description = "Description must be at least 10 characters";
    }
    if (formData.price_type === 'fixed' && !formData.price) {
      newErrors.price = "Price is required for fixed price";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;

    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error("Please login to post");
        return;
      }

      // Upload images
      const uploadedUrls: string[] = [];
      for (const file of images) {
        const fileExt = file.name.split('.').pop();
        const fileName = `${providerId}/${Date.now()}-${Math.random().toString(36).substr(2, 9)}.${fileExt}`;
        
        const { error: uploadError } = await supabase.storage
          .from('provider-gallery')
          .upload(fileName, file);

        if (uploadError) throw uploadError;

        const { data: { publicUrl } } = supabase.storage
          .from('provider-gallery')
          .getPublicUrl(fileName);

        uploadedUrls.push(publicUrl);
      }

      // Insert product/service
      const { error } = await supabase
        .from('provider_services')
        .insert({
          provider_id: providerId,
          name: formData.name.trim(),
          description: formData.description.trim(),
          price: formData.price_type === 'fixed' ? parseFloat(formData.price) : null,
          price_type: formData.price_type,
          post_type: formData.post_type,
          availability: formData.availability,
          delivery_option: formData.delivery_option,
          images: uploadedUrls.length > 0 ? uploadedUrls : null,
          is_active: true
        });

      if (error) throw error;

      toast.success(`${formData.post_type === 'product' ? 'Product' : 'Service'} posted successfully!`);
      onSuccess();
      onOpenChange(false);
      resetForm();
    } catch (error: any) {
      console.error('Error posting:', error);
      toast.error(error.message || "Failed to post");
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      name: "",
      post_type: "service",
      description: "",
      price: "",
      price_type: "fixed",
      availability: "available",
      delivery_option: "on_site"
    });
    setImages([]);
    setImagePreviews([]);
    setErrors({});
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Post Product / Service</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Type selection */}
          <div>
            <Label className="text-sm mb-2 block">Type *</Label>
            <RadioGroup
              value={formData.post_type}
              onValueChange={(v) => setFormData(prev => ({ ...prev, post_type: v as "product" | "service" }))}
              className="flex gap-4"
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="product" id="product" />
                <Label htmlFor="product" className="text-sm cursor-pointer">Product</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="service" id="service" />
                <Label htmlFor="service" className="text-sm cursor-pointer">Service</Label>
              </div>
            </RadioGroup>
          </div>

          {/* Name */}
          <div>
            <Label className="text-sm">Name *</Label>
            <Input
              value={formData.name}
              onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
              placeholder={formData.post_type === 'product' ? "Product name" : "Service name"}
              className={`mt-1 ${errors.name ? 'border-destructive' : ''}`}
            />
            {errors.name && <p className="text-xs text-destructive mt-1">{errors.name}</p>}
          </div>

          {/* Description */}
          <div>
            <Label className="text-sm">Description *</Label>
            <Textarea
              value={formData.description}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
              placeholder="Describe your product or service..."
              rows={3}
              className={`mt-1 ${errors.description ? 'border-destructive' : ''}`}
            />
            {errors.description && <p className="text-xs text-destructive mt-1">{errors.description}</p>}
          </div>

          {/* Price */}
          <div>
            <Label className="text-sm">Price</Label>
            <div className="flex gap-2 mt-1">
              <Select
                value={formData.price_type}
                onValueChange={(v) => setFormData(prev => ({ ...prev, price_type: v as "fixed" | "request" }))}
              >
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="fixed">Fixed (UGX)</SelectItem>
                  <SelectItem value="request">Request Price</SelectItem>
                </SelectContent>
              </Select>
              {formData.price_type === 'fixed' && (
                <Input
                  type="number"
                  value={formData.price}
                  onChange={(e) => setFormData(prev => ({ ...prev, price: e.target.value }))}
                  placeholder="Enter price"
                  className={`flex-1 ${errors.price ? 'border-destructive' : ''}`}
                />
              )}
            </div>
            {errors.price && <p className="text-xs text-destructive mt-1">{errors.price}</p>}
          </div>

          {/* Availability */}
          <div>
            <Label className="text-sm">Availability</Label>
            <Select
              value={formData.availability}
              onValueChange={(v) => setFormData(prev => ({ ...prev, availability: v as any }))}
            >
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="available">Available</SelectItem>
                <SelectItem value="out_of_stock">Out of Stock</SelectItem>
                <SelectItem value="on_request">On Request</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Delivery option */}
          <div>
            <Label className="text-sm">Delivery / Location</Label>
            <Select
              value={formData.delivery_option}
              onValueChange={(v) => setFormData(prev => ({ ...prev, delivery_option: v as any }))}
            >
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="on_site">On-site only</SelectItem>
                <SelectItem value="delivery">Delivery available</SelectItem>
                <SelectItem value="both">Both (on-site & delivery)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Images */}
          <div>
            <Label className="text-sm mb-2 block">Images (max 5)</Label>
            <div className="flex flex-wrap gap-2">
              {imagePreviews.map((preview, index) => (
                <div key={index} className="relative w-16 h-16 rounded-lg overflow-hidden border">
                  <img src={preview} alt="" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removeImage(index)}
                    className="absolute top-0.5 right-0.5 bg-destructive text-destructive-foreground rounded-full p-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
              {images.length < 5 && (
                <label className="w-16 h-16 rounded-lg border-2 border-dashed border-muted-foreground/30 flex items-center justify-center cursor-pointer hover:border-primary transition-colors">
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={handleImageChange}
                  />
                  <Plus className="h-5 w-5 text-muted-foreground" />
                </label>
              )}
            </div>
          </div>

          {/* Submit */}
          <div className="flex gap-2 pt-2">
            <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button className="flex-1" onClick={handleSubmit} disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Post {formData.post_type === 'product' ? 'Product' : 'Service'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
