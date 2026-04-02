import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { toast } from "sonner";
import { Loader2, X, Plus, Package, Wrench } from "lucide-react";
import {
  createProviderListing,
  getAuthenticatedSession,
  type ProviderListingRecord,
  updateProviderListing,
  uploadProviderListingImage,
} from "@/components/services/providerListingApi";

interface PostProductDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  providerId: string;
  onSuccess: () => void;
  initialData?: ProviderListingRecord | null;
}

const SERVICE_CATEGORIES = [
  "Academic & Learning", "ICT & Technology", "Consultancy", "Printing & Publishing",
  "Catering & Food", "Transport", "Cleaning & Sanitation", "Construction & Maintenance",
  "Internet & Networking", "Events & Entertainment", "Security", "Training & Workshops", "Other"
];

const PRODUCT_CATEGORIES = [
  "Books & Stationery", "Uniforms & Clothing", "Lab Equipment", "Sports Equipment",
  "Furniture", "Electronics", "Teaching Aids", "Art & Craft Supplies",
  "Cleaning Supplies", "Office Equipment", "Safety Equipment", "Other"
];

const TARGET_AUDIENCES = ["Schools", "Teachers", "Students", "Parents", "All"];

const getDefaultFormData = (postType: "" | "product" | "service" = "") => ({
  name: "",
  post_type: postType,
  description: "",
  price: "",
  price_type: "fixed" as "fixed" | "starting_from" | "negotiable" | "request",
  availability: "available" as "available" | "out_of_stock" | "on_request",
  delivery_option: "on_site" as "delivery" | "on_site" | "both" | "pickup",
  category_label: "",
  target_audience: "",
  location_coverage: "",
  stock_quantity: "",
  pricing_label: ""
});

export const PostProductDialog = ({
  open,
  onOpenChange,
  providerId,
  onSuccess,
  initialData = null,
}: PostProductDialogProps) => {
  const [loading, setLoading] = useState(false);
  const [images, setImages] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [existingImages, setExistingImages] = useState<string[]>([]);
  
  const [formData, setFormData] = useState(getDefaultFormData());

  const [errors, setErrors] = useState<Record<string, string>>({});
  const isEditing = Boolean(initialData?.id);

  useEffect(() => {
    if (!open) {
      return;
    }

    imagePreviews.forEach((preview) => URL.revokeObjectURL(preview));

    if (initialData) {
      setFormData({
        name: initialData.name ?? "",
        post_type: initialData.post_type,
        description: initialData.description ?? "",
        price: initialData.price?.toString() ?? "",
        price_type: (initialData.price_type as "fixed" | "starting_from" | "negotiable" | "request") || "fixed",
        availability: (initialData.availability as "available" | "out_of_stock" | "on_request") || "available",
        delivery_option: (initialData.delivery_option as "delivery" | "on_site" | "both" | "pickup") || "on_site",
        category_label: initialData.category_label ?? "",
        target_audience: initialData.target_audience ?? "",
        location_coverage: initialData.location_coverage ?? "",
        stock_quantity: initialData.stock_quantity?.toString() ?? "",
        pricing_label: initialData.pricing_label ?? "",
      });
      setExistingImages(initialData.images ?? []);
    } else {
      setFormData(getDefaultFormData());
      setExistingImages([]);
    }

    setImages([]);
    setImagePreviews([]);
    setErrors({});

    return () => {
      imagePreviews.forEach((preview) => URL.revokeObjectURL(preview));
    };
  }, [open, initialData]);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (existingImages.length + images.length + files.length > 5) {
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
    e.target.value = "";
  };

  const removeNewImage = (index: number) => {
    const previewToRemove = imagePreviews[index];
    if (previewToRemove) {
      URL.revokeObjectURL(previewToRemove);
    }
    setImages(prev => prev.filter((_, i) => i !== index));
    setImagePreviews(prev => prev.filter((_, i) => i !== index));
  };

  const removeExistingImage = (index: number) => {
    setExistingImages(prev => prev.filter((_, i) => i !== index));
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (!formData.post_type) newErrors.post_type = "Select product or service";
    if (!formData.name.trim()) newErrors.name = "Name is required";
    if (!formData.category_label) newErrors.category_label = "Category is required";
    if (!formData.description.trim()) newErrors.description = "Description is required";
    else if (formData.description.length < 10) newErrors.description = "Min 10 characters";
    if ((formData.price_type === 'fixed' || formData.price_type === 'starting_from') && !formData.price) {
      newErrors.price = "Price is required";
    }
    if (formData.post_type === 'product' && existingImages.length + images.length === 0) {
      newErrors.images = "At least one image is required for products";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;
    setLoading(true);
    try {
      const session = await getAuthenticatedSession();

      const uploadedUrls: string[] = [];
      for (const file of images) {
        const publicUrl = await uploadProviderListingImage({
          accessToken: session.access_token,
          file,
          providerId,
        });
        uploadedUrls.push(publicUrl);
      }

      const priceValue = (formData.price_type === 'fixed' || formData.price_type === 'starting_from') ? parseFloat(formData.price) : null;
      const pricingLabel = formData.price_type === 'starting_from' ? 'Starting from' : 
                           formData.price_type === 'negotiable' ? 'Negotiable' : 
                           formData.price_type === 'request' ? 'Request Price' : null;

      const payload = {
        provider_id: providerId,
        name: formData.name.trim(),
        description: formData.description.trim(),
        price: priceValue,
        price_type: formData.price_type === 'starting_from' ? 'fixed' : formData.price_type === 'negotiable' ? 'request' : formData.price_type,
        post_type: formData.post_type,
        availability: formData.availability,
        delivery_option: formData.delivery_option,
        images: [...existingImages, ...uploadedUrls].length > 0 ? [...existingImages, ...uploadedUrls] : null,
        is_active: true,
        category_label: formData.category_label,
        target_audience: formData.target_audience || null,
        location_coverage: formData.location_coverage || null,
        stock_quantity: formData.stock_quantity ? parseInt(formData.stock_quantity) : null,
        pricing_label: pricingLabel
      };

      if (initialData?.id) {
        await updateProviderListing({
          accessToken: session.access_token,
          itemId: initialData.id,
          payload,
          providerId,
        });
      } else {
        await createProviderListing({
          accessToken: session.access_token,
          payload,
        });
      }

      toast.success(`${formData.post_type === 'product' ? 'Product' : 'Service'} ${isEditing ? 'updated' : 'posted'}!`);
      onSuccess();
      onOpenChange(false);
      resetForm();
    } catch (error: any) {
      console.error('Error posting:', error);
      toast.error(error?.message || `Failed to ${isEditing ? 'update' : 'post'}`);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    imagePreviews.forEach((preview) => URL.revokeObjectURL(preview));
    setFormData(getDefaultFormData());
    setImages([]);
    setImagePreviews([]);
    setExistingImages([]);
    setErrors({});
  };

  const categories = formData.post_type === 'product' ? PRODUCT_CATEGORIES : SERVICE_CATEGORIES;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Edit' : 'Post'} Product / Service</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Type selection */}
          <div>
            <Label className="text-sm mb-2 block">What are you posting? *</Label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setFormData(prev => ({ ...prev, post_type: "service", category_label: "" }))}
                className={`p-4 rounded-xl border-2 flex flex-col items-center gap-2 transition-all ${
                  formData.post_type === 'service' ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'
                }`}
              >
                <Wrench className={`h-8 w-8 ${formData.post_type === 'service' ? 'text-primary' : 'text-muted-foreground'}`} />
                <span className="text-sm font-medium">Service</span>
              </button>
              <button
                type="button"
                onClick={() => setFormData(prev => ({ ...prev, post_type: "product", category_label: "" }))}
                className={`p-4 rounded-xl border-2 flex flex-col items-center gap-2 transition-all ${
                  formData.post_type === 'product' ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'
                }`}
              >
                <Package className={`h-8 w-8 ${formData.post_type === 'product' ? 'text-primary' : 'text-muted-foreground'}`} />
                <span className="text-sm font-medium">Product</span>
              </button>
            </div>
            {errors.post_type && <p className="text-xs text-destructive mt-1">{errors.post_type}</p>}
          </div>

          {formData.post_type && (
            <>
              {/* Name */}
              <div>
                <Label className="text-sm">{formData.post_type === 'product' ? 'Product' : 'Service'} Name *</Label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder={formData.post_type === 'product' ? "e.g. School Uniforms Set" : "e.g. ICT Training for Teachers"}
                  className={`mt-1 ${errors.name ? 'border-destructive' : ''}`}
                />
                {errors.name && <p className="text-xs text-destructive mt-1">{errors.name}</p>}
              </div>

              {/* Category */}
              <div>
                <Label className="text-sm">Category *</Label>
                <Select
                  value={formData.category_label}
                  onValueChange={(v) => setFormData(prev => ({ ...prev, category_label: v }))}
                >
                  <SelectTrigger className={`mt-1 ${errors.category_label ? 'border-destructive' : ''}`}>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map(cat => (
                      <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.category_label && <p className="text-xs text-destructive mt-1">{errors.category_label}</p>}
              </div>

              {/* Description */}
              <div>
                <Label className="text-sm">Description *</Label>
                <Textarea
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  placeholder={formData.post_type === 'product' ? "Describe the product details, quality, etc." : "Describe what this service includes..."}
                  rows={3}
                  className={`mt-1 ${errors.description ? 'border-destructive' : ''}`}
                />
                {errors.description && <p className="text-xs text-destructive mt-1">{errors.description}</p>}
              </div>

              {/* Target Audience (services) */}
              {formData.post_type === 'service' && (
                <div>
                  <Label className="text-sm">Target Audience</Label>
                  <Select
                    value={formData.target_audience}
                    onValueChange={(v) => setFormData(prev => ({ ...prev, target_audience: v }))}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Who is this for?" />
                    </SelectTrigger>
                    <SelectContent>
                      {TARGET_AUDIENCES.map(t => (
                        <SelectItem key={t} value={t}>{t}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Pricing */}
              <div>
                <Label className="text-sm">Pricing *</Label>
                <div className="space-y-2 mt-1">
                  <Select
                    value={formData.price_type}
                    onValueChange={(v) => setFormData(prev => ({ ...prev, price_type: v as any }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="fixed">Fixed Price (UGX)</SelectItem>
                      <SelectItem value="starting_from">Starting From (UGX)</SelectItem>
                      <SelectItem value="negotiable">Negotiable</SelectItem>
                      <SelectItem value="request">Request Price</SelectItem>
                    </SelectContent>
                  </Select>
                  {(formData.price_type === 'fixed' || formData.price_type === 'starting_from') && (
                    <Input
                      type="number"
                      value={formData.price}
                      onChange={(e) => setFormData(prev => ({ ...prev, price: e.target.value }))}
                      placeholder="Enter price in UGX"
                      className={errors.price ? 'border-destructive' : ''}
                    />
                  )}
                </div>
                {errors.price && <p className="text-xs text-destructive mt-1">{errors.price}</p>}
              </div>

              {/* Stock (products) */}
              {formData.post_type === 'product' && (
                <div>
                  <Label className="text-sm">Stock Quantity (optional)</Label>
                  <Input
                    type="number"
                    value={formData.stock_quantity}
                    onChange={(e) => setFormData(prev => ({ ...prev, stock_quantity: e.target.value }))}
                    placeholder="e.g. 100"
                    className="mt-1"
                  />
                </div>
              )}

              {/* Availability */}
              <div>
                <Label className="text-sm">Availability</Label>
                <Select
                  value={formData.availability}
                  onValueChange={(v) => setFormData(prev => ({ ...prev, availability: v as any }))}
                >
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="available">Available</SelectItem>
                    <SelectItem value="out_of_stock">Out of Stock</SelectItem>
                    <SelectItem value="on_request">On Request</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Delivery / Location */}
              <div>
                <Label className="text-sm">{formData.post_type === 'product' ? 'Delivery Option' : 'Location / Coverage'}</Label>
                {formData.post_type === 'product' ? (
                  <Select
                    value={formData.delivery_option}
                    onValueChange={(v) => setFormData(prev => ({ ...prev, delivery_option: v as any }))}
                  >
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pickup">Pickup Only</SelectItem>
                      <SelectItem value="delivery">Delivery Available</SelectItem>
                      <SelectItem value="both">Both (Pickup & Delivery)</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    value={formData.location_coverage}
                    onChange={(e) => setFormData(prev => ({ ...prev, location_coverage: e.target.value }))}
                    placeholder="e.g. Kampala, Nationwide, etc."
                    className="mt-1"
                  />
                )}
              </div>

              {/* Images */}
              <div>
                <Label className="text-sm mb-2 block">
                  Images {formData.post_type === 'product' ? '(required, max 5)' : '(optional, max 5)'}
                </Label>
                <div className="flex flex-wrap gap-2">
                  {imagePreviews.map((preview, index) => (
                    <div key={index} className="relative w-16 h-16 rounded-lg overflow-hidden border">
                      <img src={preview} alt="" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => removeExistingImage(index)}
                        className="absolute top-0.5 right-0.5 bg-destructive text-destructive-foreground rounded-full p-0.5"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                  {imagePreviews.map((preview, index) => (
                    <div key={preview} className="relative w-16 h-16 rounded-lg overflow-hidden border">
                      <img src={preview} alt="" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => removeNewImage(index)}
                        className="absolute top-0.5 right-0.5 bg-destructive text-destructive-foreground rounded-full p-0.5"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                  {existingImages.length + images.length < 5 && (
                    <label className="w-16 h-16 rounded-lg border-2 border-dashed border-muted-foreground/30 flex items-center justify-center cursor-pointer hover:border-primary transition-colors">
                      <input type="file" accept="image/*" multiple className="hidden" onChange={handleImageChange} />
                      <Plus className="h-5 w-5 text-muted-foreground" />
                    </label>
                  )}
                </div>
                {errors.images && <p className="text-xs text-destructive mt-1">{errors.images}</p>}
              </div>

              {/* Submit */}
              <div className="flex gap-2 pt-2">
                <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>Cancel</Button>
                <Button className="flex-1" onClick={handleSubmit} disabled={loading}>
                  {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  {isEditing ? 'Save' : 'Post'} {formData.post_type === 'product' ? 'Product' : 'Service'}
                </Button>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
