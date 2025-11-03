import { useState, useEffect } from "react";
import { Upload, X, File } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { EDUCATION_LEVELS, CLASS_LEVELS_BY_EDUCATION, RESOURCE_TYPES, SUBJECTS_BY_CLASS, TERMS } from "@/lib/constants";
import type { EducationLevel, ClassLevel, ResourceType, Term } from "@/lib/constants";
import { useNavigate } from "react-router-dom";

interface UploadFormProps {
  onClose: () => void;
}

const UploadForm = ({ onClose }: UploadFormProps) => {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [examBoardId, setExamBoardId] = useState<string | null>(null);
  const [isExamBoard, setIsExamBoard] = useState(false);
  const [checking, setChecking] = useState(true);
  const [formData, setFormData] = useState({
    education_level: '' as EducationLevel | '',
    class_level: '' as ClassLevel | '',
    resource_type: '' as ResourceType | '',
    subject: '',
    term: '' as Term | '',
    source_name: '',
    title: '',
    description: '',
  });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    checkUser();
  }, []);

  const checkUser = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      toast({
        title: "Authentication Required",
        description: "Please login to upload resources.",
        variant: "destructive",
      });
      navigate("/auth");
      return;
    }
    
    // Get user's profile name
    const { data: profile } = await supabase
      .from('profiles')
      .select('first_name, last_name')
      .eq('id', session.user.id)
      .single();
    
    const fullName = profile ? `${profile.first_name} ${profile.last_name}`.trim() : '';
    
    // Set source_name to user's full name
    setFormData(prev => ({
      ...prev,
      source_name: fullName
    }));
    
    // Check if user is an exam board
    const { data: roles } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', session.user.id);
    
    const hasExamBoardRole = roles?.some(r => r.role === 'exam_board');
    setIsExamBoard(hasExamBoardRole || false);
    
    // Get exam board ID if user is an exam board
    if (hasExamBoardRole) {
      const { data: examBoard } = await supabase
        .from('exam_boards')
        .select('id')
        .eq('user_id', session.user.id)
        .single();
      
      setExamBoardId(examBoard?.id || null);
    }
    
    setUser(session.user);
    setChecking(false);
  };

  if (checking) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value,
      // Reset dependent fields when parent changes
      ...(field === 'education_level' && { class_level: '', subject: '' }),
      ...(field === 'class_level' && { subject: '' })
    }));
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Check file size (max 50MB)
      if (file.size > 50 * 1024 * 1024) {
        toast({
          title: "File too large",
          description: "Please select a file smaller than 50MB.",
          variant: "destructive",
        });
        return;
      }
      setSelectedFile(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedFile || !formData.education_level || !formData.class_level || !formData.resource_type || !formData.title || !formData.term) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields and select a file.",
        variant: "destructive",
      });
      return;
    }

    setUploading(true);

    try {
      // Create unique file path
      const fileExt = selectedFile.name.split('.').pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
      const filePath = `resources/${fileName}`;

      // Upload file to storage with correct content type
      const { error: uploadError } = await supabase.storage
        .from('library-resources')
        .upload(filePath, selectedFile, {
          contentType: selectedFile.type,
          cacheControl: '3600',
          upsert: false
        });

      if (uploadError) {
        throw uploadError;
      }

      // Create resource record
      const { error: dbError } = await supabase
        .from('resources')
        .insert({
          title: formData.title,
          description: formData.description || null,
          education_level: formData.education_level,
          class_level: formData.class_level,
          resource_type: formData.resource_type,
          subject: formData.subject || null,
          term: formData.term,
          source_name: formData.source_name || null,
          file_path: filePath,
          file_type: selectedFile.type,
          file_size: selectedFile.size,
          uploader_id: user.id,
          exam_board_id: examBoardId,
          status: 'approved',
        });

      if (dbError) {
        // If database insert fails, clean up uploaded file
        await supabase.storage
          .from('library-resources')
          .remove([filePath]);
        throw dbError;
      }

      toast({
        title: "Upload Successful",
        description: `${formData.title} has been uploaded successfully and is now available in the library.`,
      });

      onClose();
    } catch (error) {
      console.error('Upload error:', error);
      toast({
        title: "Upload Failed",
        description: "Failed to upload the resource. Please try again.",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  const availableClassLevels = formData.education_level ? CLASS_LEVELS_BY_EDUCATION[formData.education_level] || [] : [];
  const availableSubjects = formData.class_level ? SUBJECTS_BY_CLASS[formData.class_level] || [] : [];

  return (
    <div className="max-w-2xl mx-auto">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5" />
              Upload Educational Resource
            </CardTitle>
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Education Level */}
            <div className="space-y-2">
              <Label htmlFor="education_level">Education Level *</Label>
              <Select
                value={formData.education_level}
                onValueChange={(value) => handleInputChange('education_level', value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select education level" />
                </SelectTrigger>
                <SelectContent>
                  {EDUCATION_LEVELS.map((educationLevel) => (
                    <SelectItem key={educationLevel.id} value={educationLevel.id}>
                      {educationLevel.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Class Level */}
            {availableClassLevels.length > 0 && (
              <div className="space-y-2">
                <Label htmlFor="class_level">Class Level *</Label>
                <Select
                  value={formData.class_level}
                  onValueChange={(value) => handleInputChange('class_level', value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select class level" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableClassLevels.map((classLevel) => (
                      <SelectItem key={classLevel.id} value={classLevel.id}>
                        {classLevel.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Resource Type */}
            <div className="space-y-2">
              <Label htmlFor="resource_type">Resource Type *</Label>
              <Select
                value={formData.resource_type}
                onValueChange={(value) => handleInputChange('resource_type', value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select resource type" />
                </SelectTrigger>
                <SelectContent>
                  {RESOURCE_TYPES.map((resourceType) => (
                    <SelectItem key={resourceType.id} value={resourceType.id}>
                      {resourceType.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Subject */}
            {availableSubjects.length > 0 && (
              <div className="space-y-2">
                <Label htmlFor="subject">Subject</Label>
                <Select
                  value={formData.subject}
                  onValueChange={(value) => handleInputChange('subject', value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select subject (optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableSubjects.map((subject) => (
                      <SelectItem key={subject} value={subject}>
                        {subject}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Term */}
            <div className="space-y-2">
              <Label htmlFor="term">Term *</Label>
              <Select
                value={formData.term}
                onValueChange={(value) => handleInputChange('term', value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select term" />
                </SelectTrigger>
                <SelectContent>
                  {TERMS.map((term) => (
                    <SelectItem key={term.id} value={term.id}>
                      {term.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Source Name */}
            <div className="space-y-2">
              <Label htmlFor="source_name">Source/Author Name</Label>
              <Input
                id="source_name"
                value={formData.source_name}
                disabled
                className="bg-muted cursor-not-allowed"
              />
            </div>

            {/* Title */}
            <div className="space-y-2">
              <Label htmlFor="title">Resource Title *</Label>
              <Input
                id="title"
                value={formData.title}
                onChange={(e) => handleInputChange('title', e.target.value)}
                placeholder="Enter a descriptive title for the resource"
                required
              />
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => handleInputChange('description', e.target.value)}
                placeholder="Provide a brief description of the resource (optional)"
                rows={3}
              />
            </div>

            {/* File Upload */}
            <div className="space-y-2">
              <Label htmlFor="file">File *</Label>
              <div className="relative border-2 border-dashed border-muted-foreground/25 rounded-lg p-6">
                <div className="text-center">
                  {selectedFile ? (
                    <div className="flex items-center justify-center gap-2 text-sm">
                      <File className="h-4 w-4" />
                      <span>{selectedFile.name}</span>
                      <span className="text-muted-foreground">
                        ({(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedFile(null)}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <>
                      <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                      <p className="text-sm text-muted-foreground mb-2">
                        Click to select a file or drag and drop
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Supports PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, and image files (Max: 50MB)
                      </p>
                    </>
                  )}
                  <input
                    id="file"
                    type="file"
                    onChange={handleFileChange}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.jpg,.jpeg,.png,.gif"
                  />
                </div>
              </div>
            </div>

            {/* Submit Button */}
            <div className="flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={uploading}>
                {uploading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary-foreground mr-2"></div>
                    Uploading...
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4 mr-2" />
                    Upload Resource
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

export default UploadForm;