import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { uploadToR2 } from "@/lib/r2";
import { useToast } from "@/hooks/use-toast";
import { Upload } from "lucide-react";

interface ExamBoard {
  id: string;
  board_name: string;
  contact_email: string;
  contact_phone: string | null;
  description: string | null;
  logo_url: string | null;
}

interface ProfileTabProps {
  examBoard: ExamBoard;
  onProfileChange: () => void;
}

export const ProfileTab = ({ examBoard, onProfileChange }: ProfileTabProps) => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    board_name: examBoard.board_name,
    contact_email: examBoard.contact_email,
    contact_phone: examBoard.contact_phone || "",
    description: examBoard.description || "",
  });
  const [logoFile, setLogoFile] = useState<File | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      let logoUrl = examBoard.logo_url;

      // Upload logo if selected
      if (logoFile) {
        const fileExt = logoFile.name.split('.').pop();
        const fileName = `${examBoard.id}/${Date.now()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage
          .from('exam-board-logos')
          .upload(fileName, logoFile);

        if (uploadError) throw uploadError;
        logoUrl = supabase.storage.from('exam-board-logos').getPublicUrl(fileName).data.publicUrl;
      }

      const { error } = await supabase
        .from('exam_boards')
        .update({
          board_name: formData.board_name,
          contact_email: formData.contact_email,
          contact_phone: formData.contact_phone,
          description: formData.description,
          logo_url: logoUrl,
        })
        .eq('id', examBoard.id);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Profile updated successfully",
      });

      onProfileChange();
      setLogoFile(null);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Profile</h2>
        <p className="text-muted-foreground">Manage your exam board profile</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Exam Board Information</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {examBoard.logo_url && (
              <div className="mb-4">
                <Label>Current Logo</Label>
                <img
                  src={examBoard.logo_url.startsWith('http') ? examBoard.logo_url : `https://ektkqvtsneldsgwuoapm.supabase.co/storage/v1/object/public/exam-board-logos/${examBoard.logo_url}`}
                  alt="Exam Board Logo"
                  className="w-32 h-32 object-cover rounded-md mt-2"
                />
              </div>
            )}

            <div>
              <Label htmlFor="logo">Upload Logo</Label>
              <Input
                id="logo"
                type="file"
                accept="image/*"
                onChange={(e) => setLogoFile(e.target.files?.[0] || null)}
              />
            </div>

            <div>
              <Label htmlFor="board_name">Board Name *</Label>
              <Input
                id="board_name"
                value={formData.board_name}
                onChange={(e) => setFormData(prev => ({ ...prev, board_name: e.target.value }))}
                required
              />
            </div>

            <div>
              <Label htmlFor="contact_email">Contact Email *</Label>
              <Input
                id="contact_email"
                type="email"
                value={formData.contact_email}
                onChange={(e) => setFormData(prev => ({ ...prev, contact_email: e.target.value }))}
                required
              />
            </div>

            <div>
              <Label htmlFor="contact_phone">Contact Phone</Label>
              <Input
                id="contact_phone"
                type="tel"
                value={formData.contact_phone}
                onChange={(e) => setFormData(prev => ({ ...prev, contact_phone: e.target.value }))}
              />
            </div>

            <div>
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                rows={4}
              />
            </div>

            <Button type="submit" disabled={loading}>
              {loading ? "Saving..." : "Save Changes"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};