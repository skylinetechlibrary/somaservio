import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Plus, Edit, Trash2, Eye, FileText, Upload } from "lucide-react";
import { EDUCATION_LEVELS, SUBJECTS } from "@/lib/constants";
import type { Database } from "@/integrations/supabase/types";

interface Exam {
  id: string;
  title: string;
  level: string;
  class: string;
  subject: string;
  description: string | null;
  price: number;
  exam_type: string;
  thumbnail_path: string | null;
  file_path: string | null;
  is_active: boolean;
  view_count: number;
  order_count: number;
}

interface MyExamsTabProps {
  examBoardId: string;
  exams: Exam[];
  onExamsChange: () => void;
  prices: any[];
}

export const MyExamsTab = ({ examBoardId, exams, onExamsChange, prices }: MyExamsTabProps) => {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    level: "",
    class: "",
    subject: "",
    description: "",
    price: "",
    exam_type: "softcopy",
  });
  const [examFile, setExamFile] = useState<File | null>(null);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => {
      const updated = { ...prev, [field]: value };
      
      // Auto-fill price if level, class, and subject are selected
      if (field === 'level' || field === 'class' || field === 'subject') {
        const { level, class: examClass, subject } = updated;
        if (level && examClass && subject) {
          const matchedPrice = prices.find(
            p => p.level === level && p.class === examClass && p.subject === subject
          );
          if (matchedPrice) {
            updated.price = matchedPrice.price.toString();
          }
        }
      }
      
      return updated;
    });
  };

  const handleEdit = (exam: Exam) => {
    setEditingExam(exam);
    setFormData({
      title: exam.title,
      level: exam.level,
      class: exam.class,
      subject: exam.subject,
      description: exam.description || "",
      price: exam.price.toString(),
      exam_type: exam.exam_type,
    });
    setOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      let filePath = editingExam?.file_path || null;
      let thumbnailPath = editingExam?.thumbnail_path || null;

      // Upload exam file if new file selected
      if (examFile) {
        const fileExt = examFile.name.split('.').pop();
        const fileName = `${examBoardId}/${Date.now()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage
          .from('exam-files')
          .upload(fileName, examFile);

        if (uploadError) throw uploadError;
        filePath = fileName;
      }

      // Upload thumbnail if new file selected
      if (thumbnailFile) {
        const fileExt = thumbnailFile.name.split('.').pop();
        const fileName = `${examBoardId}/${Date.now()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage
          .from('exam-thumbnails')
          .upload(fileName, thumbnailFile);

        if (uploadError) throw uploadError;
        thumbnailPath = fileName;
      }

      const examData = {
        exam_board_id: examBoardId,
        title: formData.title,
        level: formData.level,
        class: formData.class,
        subject: formData.subject,
        description: formData.description,
        price: parseFloat(formData.price),
        exam_type: formData.exam_type as Database['public']['Enums']['exam_type'],
        file_path: filePath,
        thumbnail_path: thumbnailPath,
      };

      if (editingExam) {
        // Update existing exam
        const { error } = await supabase
          .from('exams')
          .update(examData)
          .eq('id', editingExam.id);
        if (error) throw error;
      } else {
        // Insert new exam
        const { error } = await supabase.from('exams').insert(examData);
        if (error) throw error;
      }

      toast({
        title: "Success",
        description: editingExam ? "Exam updated successfully" : "Exam uploaded successfully",
      });

      setOpen(false);
      setEditingExam(null);
      setFormData({
        title: "",
        level: "",
        class: "",
        subject: "",
        description: "",
        price: "",
        exam_type: "softcopy",
      });
      setExamFile(null);
      setThumbnailFile(null);
      onExamsChange();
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

  const handleTogglePublish = async (examId: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('exams')
        .update({ is_active: !currentStatus })
        .eq('id', examId);

      if (error) throw error;

      toast({
        title: "Success",
        description: !currentStatus ? "Exam published successfully" : "Exam unpublished successfully",
      });
      onExamsChange();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (examId: string) => {
    if (!confirm("Are you sure you want to delete this exam?")) return;

    try {
      const { error } = await supabase.from('exams').delete().eq('id', examId);
      if (error) throw error;

      toast({
        title: "Success",
        description: "Exam deleted successfully",
      });
      onExamsChange();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold">My Exams</h2>
          <p className="text-muted-foreground">Upload and manage your exam papers</p>
        </div>
        <Dialog open={open} onOpenChange={(isOpen) => {
          setOpen(isOpen);
          if (!isOpen) {
            setEditingExam(null);
            setFormData({
              title: "",
              level: "",
              class: "",
              subject: "",
              description: "",
              price: "",
              exam_type: "softcopy",
            });
            setExamFile(null);
            setThumbnailFile(null);
          }
        }}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Upload Exam
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingExam ? "Edit Exam" : "Upload New Exam"}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="title">Exam Title *</Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(e) => handleInputChange('title', e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="level">Level *</Label>
                  <Select value={formData.level} onValueChange={(value) => handleInputChange('level', value)} required>
                    <SelectTrigger>
                      <SelectValue placeholder="Select level" />
                    </SelectTrigger>
                    <SelectContent>
                      {EDUCATION_LEVELS.map(level => (
                        <SelectItem key={level.id} value={level.id}>{level.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="class">Class *</Label>
                  <Input
                    id="class"
                    value={formData.class}
                    onChange={(e) => handleInputChange('class', e.target.value)}
                    placeholder="e.g., P.6, S.4"
                    required
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="subject">Subject *</Label>
                <Select value={formData.subject} onValueChange={(value) => handleInputChange('subject', value)} required>
                  <SelectTrigger>
                    <SelectValue placeholder="Select subject" />
                  </SelectTrigger>
                  <SelectContent>
                    {SUBJECTS.map(subject => (
                      <SelectItem key={subject} value={subject}>{subject}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => handleInputChange('description', e.target.value)}
                  rows={3}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="price">Price (UGX) *</Label>
                  <Input
                    id="price"
                    type="number"
                    value={formData.price}
                    onChange={(e) => handleInputChange('price', e.target.value)}
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="exam_type">Upload Type *</Label>
                  <Select value={formData.exam_type} onValueChange={(value) => handleInputChange('exam_type', value)} required>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="softcopy">Softcopy</SelectItem>
                      <SelectItem value="hardcopy">Hardcopy</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label htmlFor="exam_file">Upload File (PDF or ZIP) {!editingExam && "*"}</Label>
                <Input
                  id="exam_file"
                  type="file"
                  accept=".pdf,.zip"
                  onChange={(e) => setExamFile(e.target.files?.[0] || null)}
                  required={!editingExam}
                />
                {editingExam && !examFile && (
                  <p className="text-xs text-muted-foreground mt-1">Leave empty to keep current file</p>
                )}
              </div>

              <div>
                <Label htmlFor="thumbnail">Thumbnail Image</Label>
                <Input
                  id="thumbnail"
                  type="file"
                  accept="image/*"
                  onChange={(e) => setThumbnailFile(e.target.files?.[0] || null)}
                />
                {editingExam && !thumbnailFile && (
                  <p className="text-xs text-muted-foreground mt-1">Leave empty to keep current thumbnail</p>
                )}
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={loading}>
                  {loading ? (editingExam ? "Updating..." : "Uploading...") : (editingExam ? "Update Exam" : "Upload Exam")}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {exams.length === 0 ? (
          <Card className="col-span-full">
            <CardContent className="flex flex-col items-center justify-center py-12">
              <FileText className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Exams Yet</h3>
              <p className="text-muted-foreground mb-4">Upload your first exam to get started</p>
            </CardContent>
          </Card>
        ) : (
          exams.map((exam) => (
            <Card key={exam.id}>
              <CardHeader>
                {exam.thumbnail_path && (
                  <img
                    src={`https://ektkqvtsneldsgwuoapm.supabase.co/storage/v1/object/public/exam-thumbnails/${exam.thumbnail_path}`}
                    alt={exam.title}
                    className="w-full h-40 object-cover rounded-md mb-2"
                  />
                )}
                <CardTitle className="text-lg">{exam.title}</CardTitle>
                <CardDescription>
                  {exam.level} - {exam.class} - {exam.subject}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Price:</span>
                    <span className="font-medium">UGX {exam.price.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Type:</span>
                    <Badge variant="outline" className="capitalize">{exam.exam_type}</Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Views:</span>
                    <span>{exam.view_count}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Orders:</span>
                    <span>{exam.order_count}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Status:</span>
                    <Badge variant={exam.is_active ? "default" : "secondary"}>
                      {exam.is_active ? "Published" : "Draft"}
                    </Badge>
                  </div>
                </div>
                <div className="flex gap-2 mt-4">
                  <Button 
                    size="sm" 
                    variant="outline" 
                    onClick={() => handleEdit(exam)}
                    className="flex-1"
                  >
                    <Edit className="h-4 w-4 mr-1" />
                    Edit
                  </Button>
                  <Button 
                    size="sm" 
                    variant={exam.is_active ? "secondary" : "default"}
                    onClick={() => handleTogglePublish(exam.id, exam.is_active)}
                    className="flex-1"
                  >
                    <Eye className="h-4 w-4 mr-1" />
                    {exam.is_active ? "Unpublish" : "Publish"}
                  </Button>
                  <Button 
                    size="sm" 
                    variant="destructive" 
                    onClick={() => handleDelete(exam.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
};