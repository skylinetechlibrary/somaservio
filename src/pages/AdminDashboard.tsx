import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { Shield, CheckCircle, XCircle, Clock, ArrowLeft, FileText, Eye, TrendingUp } from "lucide-react";
import Navigation from "@/components/Navigation";
import ResourceAnalytics from "@/components/admin/ResourceAnalytics";

interface Resource {
  id: string;
  title: string;
  description: string | null;
  status: string;
  created_at: string;
  reviewed_at: string | null;
  reviewed_by: string | null;
  rejection_reason: string | null;
  class_level: string;
  resource_type: string;
  subject: string | null;
  term: string;
  file_path: string;
  exam_boards: {
    board_name: string;
    contact_email: string;
  } | null;
}

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [resources, setResources] = useState<Resource[]>([]);
  const [selectedResource, setSelectedResource] = useState<Resource | null>(null);
  const [selectedResources, setSelectedResources] = useState<Set<string>>(new Set());
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [processing, setProcessing] = useState(false);
  const [bulkMode, setBulkMode] = useState(false);

  useEffect(() => {
    checkAccess();
  }, []);

  const checkAccess = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) {
      toast({
        title: "Authentication Required",
        description: "Please login to access the admin dashboard.",
        variant: "destructive",
      });
      navigate("/auth");
      return;
    }

    // Check if user is an admin
    const { data: roles } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', session.user.id);

    const isAdmin = roles?.some(r => r.role === 'admin');
    
    if (!isAdmin) {
      toast({
        title: "Access Denied",
        description: "This page is only accessible to administrators.",
        variant: "destructive",
      });
      navigate("/");
      return;
    }

    loadResources();
  };

  const loadResources = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('resources')
      .select(`
        *,
        exam_boards (
          board_name,
          contact_email
        )
      `)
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

  const handleApprove = async (resource: Resource) => {
    setProcessing(true);
    const { data: { session } } = await supabase.auth.getSession();
    
    const { error } = await supabase
      .from('resources')
      .update({
        status: 'approved',
        reviewed_by: session?.user.id,
        reviewed_at: new Date().toISOString(),
        rejection_reason: null,
      })
      .eq('id', resource.id);

    if (error) {
      toast({
        title: "Error",
        description: "Failed to approve resource.",
        variant: "destructive",
      });
    } else {
      toast({
        title: "Resource Approved",
        description: `${resource.title} has been approved and is now visible to users.`,
      });
      loadResources();
    }
    setProcessing(false);
  };

  const handleReject = async () => {
    if (!selectedResource || !rejectionReason.trim()) {
      toast({
        title: "Missing Information",
        description: "Please provide a reason for rejection.",
        variant: "destructive",
      });
      return;
    }

    setProcessing(true);
    const { data: { session } } = await supabase.auth.getSession();
    
    const { error } = await supabase
      .from('resources')
      .update({
        status: 'rejected',
        reviewed_by: session?.user.id,
        reviewed_at: new Date().toISOString(),
        rejection_reason: rejectionReason,
      })
      .eq('id', selectedResource.id);

    if (error) {
      toast({
        title: "Error",
        description: "Failed to reject resource.",
        variant: "destructive",
      });
    } else {
      toast({
        title: "Resource Rejected",
        description: `${selectedResource.title} has been rejected.`,
      });
      loadResources();
      setShowRejectDialog(false);
      setSelectedResource(null);
      setRejectionReason("");
    }
    setProcessing(false);
  };

  const openRejectDialog = (resource: Resource) => {
    setSelectedResource(resource);
    setRejectionReason("");
    setShowRejectDialog(true);
  };

  const toggleResourceSelection = (resourceId: string) => {
    const newSelected = new Set(selectedResources);
    if (newSelected.has(resourceId)) {
      newSelected.delete(resourceId);
    } else {
      newSelected.add(resourceId);
    }
    setSelectedResources(newSelected);
  };

  const selectAllPending = (checked: boolean) => {
    if (checked) {
      const pendingIds = resources
        .filter(r => r.status === 'pending')
        .map(r => r.id);
      setSelectedResources(new Set(pendingIds));
    } else {
      setSelectedResources(new Set());
    }
  };

  const handleBulkApprove = async () => {
    if (selectedResources.size === 0) return;

    setProcessing(true);
    const { data: { session } } = await supabase.auth.getSession();
    
    const updates = Array.from(selectedResources).map(id =>
      supabase
        .from('resources')
        .update({
          status: 'approved',
          reviewed_by: session?.user.id,
          reviewed_at: new Date().toISOString(),
          rejection_reason: null,
        })
        .eq('id', id)
    );

    try {
      await Promise.all(updates);
      toast({
        title: "Bulk Approval Complete",
        description: `${selectedResources.size} resources have been approved.`,
      });
      setSelectedResources(new Set());
      setBulkMode(false);
      loadResources();
    } catch (error) {
      toast({
        title: "Error",
        description: "Some resources failed to approve.",
        variant: "destructive",
      });
    }
    setProcessing(false);
  };

  const handleBulkReject = async () => {
    if (selectedResources.size === 0 || !rejectionReason.trim()) {
      toast({
        title: "Missing Information",
        description: "Please provide a reason for rejection.",
        variant: "destructive",
      });
      return;
    }

    setProcessing(true);
    const { data: { session } } = await supabase.auth.getSession();
    
    const updates = Array.from(selectedResources).map(id =>
      supabase
        .from('resources')
        .update({
          status: 'rejected',
          reviewed_by: session?.user.id,
          reviewed_at: new Date().toISOString(),
          rejection_reason: rejectionReason,
        })
        .eq('id', id)
    );

    try {
      await Promise.all(updates);
      toast({
        title: "Bulk Rejection Complete",
        description: `${selectedResources.size} resources have been rejected.`,
      });
      setSelectedResources(new Set());
      setBulkMode(false);
      setShowRejectDialog(false);
      setRejectionReason("");
      loadResources();
    } catch (error) {
      toast({
        title: "Error",
        description: "Some resources failed to reject.",
        variant: "destructive",
      });
    }
    setProcessing(false);
  };

  const viewFile = async (filePath: string) => {
    const { data } = await supabase.storage
      .from('library-resources')
      .createSignedUrl(filePath, 3600);
    
    if (data?.signedUrl) {
      window.open(data.signedUrl, '_blank');
    }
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
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const renderResourceCard = (resource: Resource) => (
    <Card key={resource.id}>
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3 flex-1">
            {bulkMode && resource.status === 'pending' && (
              <Checkbox
                checked={selectedResources.has(resource.id)}
                onCheckedChange={() => toggleResourceSelection(resource.id)}
              />
            )}
            <div className="flex-1">
              <CardTitle className="text-lg mb-2">{resource.title}</CardTitle>
              <CardDescription>
                {resource.description || "No description provided"}
              </CardDescription>
              {resource.exam_boards && (
                <div className="mt-2 text-sm">
                  <span className="text-muted-foreground">Submitted by: </span>
                  <span className="font-medium">{resource.exam_boards.board_name}</span>
                  <span className="text-muted-foreground"> ({resource.exam_boards.contact_email})</span>
                </div>
              )}
            </div>
          </div>
          {getStatusBadge(resource.status)}
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm mb-4">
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
        
        <div className="mb-4 pb-4 border-b">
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

        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => viewFile(resource.file_path)}
          >
            <Eye className="h-4 w-4 mr-2" />
            View File
          </Button>
          
          {resource.status === 'pending' && (
            <>
              <Button
                variant="default"
                size="sm"
                onClick={() => handleApprove(resource)}
                disabled={processing}
                className="bg-green-600 hover:bg-green-700"
              >
                <CheckCircle className="h-4 w-4 mr-2" />
                Approve
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => openRejectDialog(resource)}
                disabled={processing}
              >
                <XCircle className="h-4 w-4 mr-2" />
                Reject
              </Button>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  const pendingResources = resources.filter(r => r.status === 'pending');
  const approvedResources = resources.filter(r => r.status === 'approved');
  const rejectedResources = resources.filter(r => r.status === 'rejected');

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
              <div className="flex items-center gap-2">
                <Shield className="h-6 w-6" />
                <h1 className="text-2xl font-bold">Admin Dashboard</h1>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto p-6 pb-24 md:pb-6">
        <Tabs defaultValue="analytics" className="w-full">
          <TabsList className="grid w-full grid-cols-4 mb-6">
            <TabsTrigger value="analytics">
              <TrendingUp className="h-4 w-4 mr-2" />
              Analytics
            </TabsTrigger>
            <TabsTrigger value="pending">
              Pending ({pendingResources.length})
            </TabsTrigger>
            <TabsTrigger value="approved">
              Approved ({approvedResources.length})
            </TabsTrigger>
            <TabsTrigger value="rejected">
              Rejected ({rejectedResources.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="analytics">
            <ResourceAnalytics />
          </TabsContent>

          <TabsContent value="pending">
            {pendingResources.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <Clock className="h-12 w-12 text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Pending Resources</h3>
                  <p className="text-muted-foreground text-center">
                    All submissions have been reviewed.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <Button
                      variant={bulkMode ? "default" : "outline"}
                      size="sm"
                      onClick={() => {
                        setBulkMode(!bulkMode);
                        setSelectedResources(new Set());
                      }}
                    >
                      {bulkMode ? "Exit Bulk Mode" : "Bulk Actions"}
                    </Button>
                    {bulkMode && (
                      <>
                        <div className="flex items-center gap-2">
                          <Checkbox
                            checked={selectedResources.size === pendingResources.length && pendingResources.length > 0}
                            onCheckedChange={selectAllPending}
                          />
                          <Label className="text-sm">Select All</Label>
                        </div>
                        {selectedResources.size > 0 && (
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              onClick={handleBulkApprove}
                              disabled={processing}
                              className="bg-green-600 hover:bg-green-700"
                            >
                              <CheckCircle className="h-4 w-4 mr-2" />
                              Approve {selectedResources.size}
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => {
                                setSelectedResource(null);
                                setShowRejectDialog(true);
                              }}
                              disabled={processing}
                            >
                              <XCircle className="h-4 w-4 mr-2" />
                              Reject {selectedResources.size}
                            </Button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
                <div className="grid gap-4">
                  {pendingResources.map(renderResourceCard)}
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="approved">
            {approvedResources.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <CheckCircle className="h-12 w-12 text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Approved Resources</h3>
                  <p className="text-muted-foreground text-center">
                    No resources have been approved yet.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4">
                {approvedResources.map(renderResourceCard)}
              </div>
            )}
          </TabsContent>

          <TabsContent value="rejected">
            {rejectedResources.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <XCircle className="h-12 w-12 text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Rejected Resources</h3>
                  <p className="text-muted-foreground text-center">
                    No resources have been rejected.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4">
                {rejectedResources.map(renderResourceCard)}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>

      <Dialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Resource{selectedResources.size > 0 ? 's' : ''}</DialogTitle>
            <DialogDescription>
              {selectedResources.size > 0 
                ? `Please provide a reason for rejecting ${selectedResources.size} resource(s). This will be shared with the exam board(s).`
                : "Please provide a reason for rejecting this resource. This will be shared with the exam board."
              }
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div>
              <Label htmlFor="rejection-reason">Rejection Reason *</Label>
              <Textarea
                id="rejection-reason"
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Explain why this resource cannot be approved..."
                rows={4}
                className="mt-2"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowRejectDialog(false);
                setSelectedResource(null);
                setRejectionReason("");
              }}
              disabled={processing}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={selectedResources.size > 0 ? handleBulkReject : handleReject}
              disabled={processing || !rejectionReason.trim()}
            >
              {processing 
                ? "Rejecting..." 
                : selectedResources.size > 0 
                  ? `Reject ${selectedResources.size} Resource${selectedResources.size > 1 ? 's' : ''}` 
                  : "Reject Resource"
              }
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Navigation />
    </div>
  );
};

export default AdminDashboard;
