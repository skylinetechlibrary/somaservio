import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Upload, FileText, CheckCircle, XCircle, Clock, ArrowLeft } from "lucide-react";
import Navigation from "@/components/Navigation";

interface Resource {
  id: string;
  title: string;
  description: string | null;
  status: string;
  created_at: string;
  reviewed_at: string | null;
  rejection_reason: string | null;
  class_level: string;
  resource_type: string;
  subject: string | null;
  term: string;
}

const ExamBoardDashboard = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [resources, setResources] = useState<Resource[]>([]);
  const [examBoardInfo, setExamBoardInfo] = useState<any>(null);

  useEffect(() => {
    checkAccess();
  }, []);

  const checkAccess = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session) {
        toast({
          title: "Authentication Required",
          description: "Please login to access the dashboard.",
          variant: "destructive",
        });
        navigate("/auth");
        return;
      }

      // Check if user is an exam board
      const { data: roles } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', session.user.id);

      const isExamBoard = roles?.some(r => r.role === 'exam_board');
      
      if (!isExamBoard) {
        toast({
          title: "Access Denied",
          description: "This page is only accessible to exam boards.",
          variant: "destructive",
        });
        navigate("/");
        return;
      }

      // Get exam board info
      const { data: examBoard, error } = await supabase
        .from('exam_boards')
        .select('*')
        .eq('user_id', session.user.id)
        .maybeSingle();

      if (error) {
        console.error('Error fetching exam board:', error);
        toast({
          title: "Error",
          description: "Failed to load exam board information.",
          variant: "destructive",
        });
        setLoading(false);
        return;
      }

      setExamBoardInfo(examBoard);

      // Load resources
      if (examBoard) {
        await loadResources(examBoard.id);
      } else {
        setLoading(false);
      }
    } catch (error) {
      console.error('Error in checkAccess:', error);
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        variant: "destructive",
      });
      setLoading(false);
    }
  };

  const loadResources = async (examBoardId: string) => {
    setLoading(true);
    const { data, error } = await supabase
      .from('resources')
      .select('*')
      .eq('exam_board_id', examBoardId)
      .order('created_at', { ascending: false });

    if (error) {
      toast({
        title: "Error",
        description: "Failed to load resources.",
        variant: "destructive",
      });
    } else {
      setResources(data || []);
    }
    setLoading(false);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved':
        return <Badge className="bg-green-500"><CheckCircle className="h-3 w-3 mr-1" />Approved</Badge>;
      case 'rejected':
        return <Badge variant="destructive"><XCircle className="h-3 w-3 mr-1" />Rejected</Badge>;
      case 'pending':
      default:
        return <Badge variant="secondary"><Clock className="h-3 w-3 mr-1" />Pending Review</Badge>;
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-gradient-to-r from-primary via-secondary to-accent text-white p-6 shadow-lg">
        <div className="container mx-auto">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate("/")}
                className="text-white hover:bg-white/10"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Home
              </Button>
              <div>
                <h1 className="text-2xl font-bold">Exam Board Dashboard</h1>
                {examBoardInfo && (
                  <p className="text-sm text-white/90">{examBoardInfo.board_name}</p>
                )}
              </div>
            </div>
            {examBoardInfo && (
              <Button
                onClick={() => navigate("/library")}
                variant="secondary"
              >
                <Upload className="h-4 w-4 mr-2" />
                Upload Resource
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="container mx-auto p-6 pb-24 md:pb-6">
        {!examBoardInfo ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <FileText className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">Complete Your Exam Board Profile</h3>
              <p className="text-muted-foreground mb-4 text-center max-w-md">
                Before you can upload resources, please complete your exam board profile by registering your organization.
              </p>
              <Button onClick={() => navigate("/exam-board-register")}>
                Complete Profile
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="mb-6">
              <h2 className="text-xl font-semibold mb-2">Your Submitted Resources</h2>
              <p className="text-muted-foreground">
                Track the status of your submitted educational resources
              </p>
            </div>

            {resources.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <FileText className="h-12 w-12 text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Resources Yet</h3>
                  <p className="text-muted-foreground mb-4 text-center">
                    You haven't submitted any resources yet. Start by uploading your first resource.
                  </p>
                  <Button onClick={() => navigate("/library")}>
                    <Upload className="h-4 w-4 mr-2" />
                    Upload Resource
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4">
                {resources.map((resource) => (
                  <Card key={resource.id}>
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <CardTitle className="text-lg mb-2">{resource.title}</CardTitle>
                          <CardDescription>
                            {resource.description || "No description provided"}
                          </CardDescription>
                        </div>
                        {getStatusBadge(resource.status)}
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                        <div>
                          <p className="text-muted-foreground">Class Level</p>
                          <p className="font-medium">{resource.class_level.replace(/_/g, ' ').toUpperCase()}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Type</p>
                          <p className="font-medium">{resource.resource_type.replace(/_/g, ' ')}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Subject</p>
                          <p className="font-medium">{resource.subject || 'N/A'}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Term</p>
                          <p className="font-medium">{resource.term.replace(/_/g, ' ')}</p>
                        </div>
                      </div>
                      
                      <div className="mt-4 pt-4 border-t">
                        <div className="flex flex-wrap gap-4 text-sm">
                          <div>
                            <span className="text-muted-foreground">Submitted: </span>
                            <span className="font-medium">{formatDate(resource.created_at)}</span>
                          </div>
                          {resource.reviewed_at && (
                            <div>
                              <span className="text-muted-foreground">Reviewed: </span>
                              <span className="font-medium">{formatDate(resource.reviewed_at)}</span>
                            </div>
                          )}
                        </div>
                        
                        {resource.status === 'rejected' && resource.rejection_reason && (
                          <div className="mt-3 p-3 bg-destructive/10 rounded-md">
                            <p className="text-sm font-medium text-destructive mb-1">Rejection Reason:</p>
                            <p className="text-sm text-muted-foreground">{resource.rejection_reason}</p>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      <Navigation />
    </div>
  );
};

export default ExamBoardDashboard;
