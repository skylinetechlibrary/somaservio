import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import Navigation from "@/components/Navigation";
import ResourceAnalytics from "@/components/admin/ResourceAnalytics";
import { ExamOrdersAnalytics } from "@/components/admin/ExamOrdersAnalytics";
import SyllabusManager from "@/components/admin/SyllabusManager";
import PlatformCommunicationsManager from "@/components/admin/PlatformCommunicationsManager";
import AnthemsManager from "@/components/anthems/AnthemsManager";
import ResourceTypesManager from "@/components/admin/ResourceTypesManager";
import R2MigrationPanel from "@/components/admin/R2MigrationPanel";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Trash2, UserPlus, UserMinus, ArrowLeft, CheckCircle, XCircle, Pause, BadgeCheck, ShoppingBag, GraduationCap } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import PaginationControls from "@/components/ui/pagination-controls";
import { usePagination, ADMIN_PAGE_SIZE } from "@/hooks/usePagination";

interface User {
  id: string;
  email: string;
  is_verified: boolean;
  profiles: {
    first_name: string;
    last_name: string;
  };
  user_roles: Array<{ role: string }>;
}

interface Resource {
  id: string;
  title: string;
  created_at: string;
  exam_board_id: string | null;
  uploaded_by_user_id: string | null;
  exam_boards: {
    board_name: string;
  } | null;
  profiles: {
    first_name: string;
    last_name: string;
  } | null;
}

interface Video {
  id: string;
  title: string;
  created_at: string;
  user_id: string;
  profiles: {
    first_name: string;
    last_name: string;
  };
}

interface Job {
  id: string;
  job_title: string;
  created_at: string;
  user_id: string;
  profiles: {
    first_name: string;
    last_name: string;
  };
}

interface ExamBoard {
  id: string;
  board_name: string;
  contact_email: string;
  is_verified: boolean;
  created_at: string;
}

interface Exam {
  id: string;
  title: string;
  exam_type: string;
  price: number;
  created_at: string;
  exam_boards: {
    board_name: string;
  } | null;
}

interface ServiceProvider {
  id: string;
  business_name: string;
  district: string;
  status: string;
  is_verified: boolean;
  is_active: boolean;
  created_at: string;
  category: { name: string } | null;
}

interface SchoolItem {
  id: string;
  name: string;
  district: string;
  category: string;
  status: string;
  is_verified: boolean;
  is_active: boolean;
  created_at: string;
  owner_name?: string;
}

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<User[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [videos, setVideos] = useState<Video[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [examBoards, setExamBoards] = useState<ExamBoard[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [serviceProviders, setServiceProviders] = useState<ServiceProvider[]>([]);
  const [schoolItems, setSchoolItems] = useState<SchoolItem[]>([]);
  const [deleteDialog, setDeleteDialog] = useState<{
    open: boolean;
    type: "resource" | "video" | "job" | "examBoard" | "exam" | "provider" | "school" | null;
    id: string | null;
    title: string;
  }>({ open: false, type: null, id: null, title: "" });

  useEffect(() => {
    checkAccess();
  }, []);

  const checkAccess = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      navigate("/auth");
      return;
    }

    const { data: roleData } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .maybeSingle();

    if (!roleData) {
      toast({
        title: "Access Denied",
        description: "You don't have permission to access this page.",
        variant: "destructive",
      });
      navigate("/");
      return;
    }

    await loadData();
  };

  const loadData = async () => {
    setLoading(true);
    await Promise.all([
      loadUsers(), 
      loadResources(), 
      loadVideos(), 
      loadJobs(),
      loadExamBoards(),
      loadExams(),
      loadServiceProviders(),
      loadSchools()
    ]);
    setLoading(false);
  };

  const loadServiceProviders = async () => {
    const { data, error } = await supabase
      .from("service_providers")
      .select(`
        id,
        business_name,
        district,
        status,
        is_verified,
        is_active,
        created_at,
        category:service_categories(name)
      `)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error loading service providers:", error);
    }
    if (data) {
      setServiceProviders(data as any);
    }
  };

  const updateProviderStatus = async (providerId: string, status: string, isActive: boolean) => {
    const { error } = await supabase
      .from("service_providers")
      .update({ status, is_active: isActive })
      .eq("id", providerId);

    if (error) {
      toast({
        title: "Error",
        description: "Failed to update provider status.",
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Success",
      description: `Provider ${status === 'approved' ? 'approved' : status === 'rejected' ? 'rejected' : 'suspended'} successfully.`,
    });
    await loadServiceProviders();
  };

  const loadSchools = async () => {
    const { data, error } = await supabase
      .from("schools")
      .select("id, name, district, category, status, is_verified, is_active, created_at, owner_id")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error loading schools:", error);
      return;
    }

    if (data) {
      const ownerIds = [...new Set(data.map(s => s.owner_id).filter(Boolean))];
      let profilesMap: Record<string, string> = {};
      
      if (ownerIds.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, first_name, last_name")
          .in("id", ownerIds);
        
        if (profiles) {
          profiles.forEach(p => { profilesMap[p.id] = `${p.first_name} ${p.last_name}`; });
        }
      }

      setSchoolItems(data.map(s => ({
        ...s,
        owner_name: profilesMap[s.owner_id] || "Unknown",
      })) as any);
    }
  };

  const updateSchoolStatus = async (schoolId: string, status: string, isActive: boolean) => {
    const { error } = await supabase
      .from("schools")
      .update({ status, is_active: isActive })
      .eq("id", schoolId);

    if (error) {
      toast({
        title: "Error",
        description: "Failed to update school status.",
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Success",
      description: `School ${status === 'approved' ? 'approved' : status === 'rejected' ? 'rejected' : 'suspended'} successfully.`,
    });
    await loadSchools();
  };

  const toggleSchoolVerification = async (schoolId: string, currentStatus: boolean) => {
    const { error } = await supabase
      .from("schools")
      .update({ is_verified: !currentStatus })
      .eq("id", schoolId);

    if (error) {
      toast({
        title: "Error",
        description: "Failed to update school verification.",
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Success",
      description: `School ${!currentStatus ? 'verified' : 'unverified'} successfully.`,
    });
    await loadSchools();
  };

  const toggleProviderVerification = async (providerId: string, currentStatus: boolean) => {
    const { error } = await supabase
      .from("service_providers")
      .update({ is_verified: !currentStatus })
      .eq("id", providerId);

    if (error) {
      toast({
        title: "Error",
        description: "Failed to update verification status.",
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Success",
      description: `Provider ${!currentStatus ? 'verified' : 'unverified'} successfully.`,
    });
    await loadServiceProviders();
  };

  const loadUsers = async () => {
    // First get all profiles
    const { data: profiles, error: profileError } = await supabase
      .from("profiles")
      .select("id, first_name, last_name, email, is_verified")
      .order("first_name");

    if (profileError) {
      console.error("Error loading profiles:", profileError);
      toast({
        title: "Error",
        description: "Failed to load users.",
        variant: "destructive",
      });
      return;
    }

    // Then get all user roles
    const { data: roles, error: rolesError } = await supabase
      .from("user_roles")
      .select("user_id, role");

    if (rolesError) {
      console.error("Error loading roles:", rolesError);
    }

    // Combine profiles with their roles
    const usersWithRoles: User[] = (profiles || []).map((profile: any) => ({
      id: profile.id,
      email: profile.email || "N/A",
      is_verified: profile.is_verified || false,
      profiles: {
        first_name: profile.first_name,
        last_name: profile.last_name,
      },
      user_roles: (roles || [])
        .filter((r: any) => r.user_id === profile.id)
        .map((r: any) => ({ role: r.role })),
    }));

    setUsers(usersWithRoles);
  };

  const toggleUserVerification = async (userId: string, currentStatus: boolean) => {
    const { error } = await supabase
      .from("profiles")
      .update({ is_verified: !currentStatus })
      .eq("id", userId);

    if (error) {
      toast({
        title: "Error",
        description: "Failed to update verification status.",
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Success",
      description: `User ${!currentStatus ? 'verified' : 'unverified'} successfully.`,
    });
    await loadUsers();
  };

  const loadResources = async () => {
    const { data, error } = await supabase
      .from("resources")
      .select(`
        id,
        title,
        created_at,
        exam_board_id,
        uploaded_by_user_id,
        exam_boards (board_name)
      `)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error loading resources:", error);
      return;
    }

    if (data) {
      // Fetch uploader profiles separately
      const uploaderIds = [...new Set(data.map(r => r.uploaded_by_user_id).filter(Boolean))];
      let profilesMap: Record<string, { first_name: string; last_name: string }> = {};
      
      if (uploaderIds.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, first_name, last_name")
          .in("id", uploaderIds);
        
        if (profiles) {
          profiles.forEach(p => { profilesMap[p.id] = p; });
        }
      }

      setResources(data.map(r => ({
        ...r,
        profiles: r.uploaded_by_user_id ? profilesMap[r.uploaded_by_user_id] || null : null,
      })) as any);
    }
  };

  const loadVideos = async () => {
    const { data, error } = await supabase
      .from("videos")
      .select("id, title, created_at, user_id")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error loading videos:", error);
      return;
    }

    if (data) {
      const userIds = [...new Set(data.map(v => v.user_id).filter(Boolean))];
      let profilesMap: Record<string, { first_name: string; last_name: string }> = {};
      
      if (userIds.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, first_name, last_name")
          .in("id", userIds);
        
        if (profiles) {
          profiles.forEach(p => { profilesMap[p.id] = p; });
        }
      }

      setVideos(data.map(v => ({
        ...v,
        profiles: profilesMap[v.user_id] || { first_name: "Unknown", last_name: "" },
      })) as any);
    }
  };

  const loadJobs = async () => {
    const { data, error } = await supabase
      .from("jobs")
      .select("id, job_title, created_at, user_id")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error loading jobs:", error);
      return;
    }

    if (data) {
      const userIds = [...new Set(data.map(j => j.user_id).filter(Boolean))];
      let profilesMap: Record<string, { first_name: string; last_name: string }> = {};
      
      if (userIds.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, first_name, last_name")
          .in("id", userIds);
        
        if (profiles) {
          profiles.forEach(p => { profilesMap[p.id] = p; });
        }
      }

      setJobs(data.map(j => ({
        ...j,
        profiles: profilesMap[j.user_id] || { first_name: "Unknown", last_name: "" },
      })) as any);
    }
  };

  const loadExamBoards = async () => {
    const { data, error } = await supabase
      .from("exam_boards")
      .select("id, board_name, contact_email, is_verified, created_at")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error loading exam boards:", error);
    }
    if (data) {
      setExamBoards(data);
    }
  };

  const loadExams = async () => {
    const { data, error } = await supabase
      .from("exams")
      .select(`
        id,
        title,
        exam_type,
        price,
        created_at,
        exam_boards (board_name)
      `)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error loading exams:", error);
    }
    if (data) {
      setExams(data as any);
    }
  };

  const toggleExamBoardRole = async (userId: string, currentRoles: Array<{ role: string }>) => {
    const hasExamBoard = currentRoles.some((r) => r.role === "exam_board");

    if (hasExamBoard) {
      const { error } = await supabase
        .from("user_roles")
        .delete()
        .eq("user_id", userId)
        .eq("role", "exam_board");

      if (error) {
        toast({
          title: "Error",
          description: "Failed to revoke exam board role.",
          variant: "destructive",
        });
        return;
      }

      toast({ title: "Success", description: "Exam board role revoked." });
    } else {
      const { error } = await supabase
        .from("user_roles")
        .insert({ user_id: userId, role: "exam_board" });

      if (error) {
        toast({
          title: "Error",
          description: "Failed to assign exam board role.",
          variant: "destructive",
        });
        return;
      }

      toast({ title: "Success", description: "Exam board role assigned." });
    }

    await loadUsers();
  };

  const handleDelete = async () => {
    if (!deleteDialog.type || !deleteDialog.id) return;

    let error;
    if (deleteDialog.type === "resource") {
      ({ error } = await supabase.from("resources").delete().eq("id", deleteDialog.id));
    } else if (deleteDialog.type === "video") {
      ({ error } = await supabase.from("videos").delete().eq("id", deleteDialog.id));
    } else if (deleteDialog.type === "job") {
      ({ error } = await supabase.from("jobs").delete().eq("id", deleteDialog.id));
    } else if (deleteDialog.type === "examBoard") {
      ({ error } = await supabase.from("exam_boards").delete().eq("id", deleteDialog.id));
    } else if (deleteDialog.type === "exam") {
      ({ error } = await supabase.from("exams").delete().eq("id", deleteDialog.id));
    } else if (deleteDialog.type === "provider") {
      ({ error } = await supabase.from("service_providers").delete().eq("id", deleteDialog.id));
    } else if (deleteDialog.type === "school") {
      ({ error } = await supabase.from("schools").delete().eq("id", deleteDialog.id));
    }

    if (error) {
      toast({
        title: "Error",
        description: `Failed to delete ${deleteDialog.type}.`,
        variant: "destructive",
      });
      return;
    }

    toast({ title: "Success", description: `${deleteDialog.type} deleted successfully.` });
    setDeleteDialog({ open: false, type: null, id: null, title: "" });
    await loadData();
  };

  const toggleVerifyExamBoard = async (examBoardId: string, currentStatus: boolean) => {
    const { error } = await supabase
      .from("exam_boards")
      .update({ is_verified: !currentStatus })
      .eq("id", examBoardId);

    if (error) {
      toast({
        title: "Error",
        description: "Failed to update verification status.",
        variant: "destructive",
      });
      return;
    }

    toast({ 
      title: "Success", 
      description: `Exam board ${!currentStatus ? 'verified' : 'unverified'} successfully.` 
    });
    await loadExamBoards();
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  const getRoleBadges = (roles: Array<{ role: string }>) => {
    return roles.map((r) => (
      <Badge key={r.role} variant="secondary" className="mr-1">
        {r.role}
      </Badge>
    ));
  };

  const usersPg = usePagination(users, { pageSize: ADMIN_PAGE_SIZE, resetKey: users.length });
  const resourcesPg = usePagination(resources, { pageSize: ADMIN_PAGE_SIZE, resetKey: resources.length });
  const videosPg = usePagination(videos, { pageSize: ADMIN_PAGE_SIZE, resetKey: videos.length });
  const jobsPg = usePagination(jobs, { pageSize: ADMIN_PAGE_SIZE, resetKey: jobs.length });
  const examBoardsPg = usePagination(examBoards, { pageSize: ADMIN_PAGE_SIZE, resetKey: examBoards.length });
  const examsPg = usePagination(exams, { pageSize: ADMIN_PAGE_SIZE, resetKey: exams.length });
  const providersPg = usePagination(serviceProviders, { pageSize: ADMIN_PAGE_SIZE, resetKey: serviceProviders.length });
  const schoolsPg = usePagination(schoolItems, { pageSize: ADMIN_PAGE_SIZE, resetKey: schoolItems.length });

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="container mx-auto px-4 py-8 space-y-3">
          <div className="h-10 w-1/2 rounded bg-muted animate-pulse" />
          <div className="h-32 w-full rounded-md bg-muted animate-pulse" />
          <div className="h-32 w-full rounded-md bg-muted animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-16">
      <header className="bg-gradient-to-r from-primary via-secondary to-accent text-white p-4 shadow-lg mb-6">
        <div className="container mx-auto flex items-center gap-3">
          <Button 
            variant="ghost" 
            size="sm" 
            className="text-white hover:bg-white/10"
            onClick={() => navigate("/")}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Home
          </Button>
          <h1 className="font-bold text-white drop-shadow-sm text-xl">Admin Dashboard</h1>
        </div>
      </header>
      
      <Navigation />
      <div className="container mx-auto px-4">
        <Tabs defaultValue="analytics" className="w-full">
          <TabsList className="mb-6 flex-wrap h-auto">
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
            <TabsTrigger value="examOrders">Exam Orders</TabsTrigger>
            <TabsTrigger value="providers">
              <ShoppingBag className="h-3 w-3 mr-1" />
              Providers
            </TabsTrigger>
            <TabsTrigger value="schools">
              <GraduationCap className="h-3 w-3 mr-1" />
              Schools
            </TabsTrigger>
            <TabsTrigger value="users">Users</TabsTrigger>
            <TabsTrigger value="examBoards">Exam Boards</TabsTrigger>
            <TabsTrigger value="resources">Resources</TabsTrigger>
            <TabsTrigger value="exams">Exams</TabsTrigger>
            <TabsTrigger value="videos">Videos</TabsTrigger>
            <TabsTrigger value="jobs">Jobs</TabsTrigger>
            <TabsTrigger value="syllabus">Syllabus</TabsTrigger>
            <TabsTrigger value="communications">Communications</TabsTrigger>
            <TabsTrigger value="anthems">Anthems</TabsTrigger>
            <TabsTrigger value="resourceTypes">Resource Types</TabsTrigger>
            <TabsTrigger value="r2migration">R2 Migration</TabsTrigger>
          </TabsList>

          <TabsContent value="anthems">
            <AnthemsManager />
          </TabsContent>

          <TabsContent value="resourceTypes">
            <ResourceTypesManager />
          </TabsContent>

          <TabsContent value="r2migration">
            <R2MigrationPanel />
          </TabsContent>


          <TabsContent value="analytics">
            <ResourceAnalytics />
          </TabsContent>

          <TabsContent value="examOrders">
            <ExamOrdersAnalytics />
          </TabsContent>

          <TabsContent value="providers">
            <Card>
              <CardHeader>
                <CardTitle>Service Providers Management</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Business Name</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>District</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Verified</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {providersPg.pageItems.map((provider) => (
                      <TableRow key={provider.id}>
                        <TableCell className="font-medium">{provider.business_name}</TableCell>
                        <TableCell>{provider.category?.name || "N/A"}</TableCell>
                        <TableCell>{provider.district}</TableCell>
                        <TableCell>
                          <Badge 
                            variant={
                              provider.status === 'approved' ? 'default' : 
                              provider.status === 'pending' ? 'secondary' : 
                              'destructive'
                            }
                          >
                            {provider.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Button
                            size="sm"
                            variant={provider.is_verified ? "default" : "outline"}
                            onClick={() => toggleProviderVerification(provider.id, provider.is_verified)}
                            disabled={provider.status !== 'approved'}
                          >
                            {provider.is_verified ? (
                              <>
                                <BadgeCheck className="h-3 w-3 mr-1" />
                                Verified
                              </>
                            ) : "Verify"}
                          </Button>
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-1 flex-wrap">
                            {provider.status === 'pending' && (
                              <>
                                <Button
                                  size="sm"
                                  variant="default"
                                  onClick={() => updateProviderStatus(provider.id, 'approved', true)}
                                >
                                  <CheckCircle className="h-3 w-3 mr-1" />
                                  Approve
                                </Button>
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  onClick={() => updateProviderStatus(provider.id, 'rejected', false)}
                                >
                                  <XCircle className="h-3 w-3 mr-1" />
                                  Reject
                                </Button>
                              </>
                            )}
                            {provider.status === 'approved' && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => updateProviderStatus(provider.id, 'suspended', false)}
                              >
                                <Pause className="h-3 w-3 mr-1" />
                                Suspend
                              </Button>
                            )}
                            {(provider.status === 'rejected' || provider.status === 'suspended') && (
                              <Button
                                size="sm"
                                variant="default"
                                onClick={() => updateProviderStatus(provider.id, 'approved', true)}
                              >
                                <CheckCircle className="h-3 w-3 mr-1" />
                                Reactivate
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() =>
                                setDeleteDialog({
                                  open: true,
                                  type: "provider",
                                  id: provider.id,
                                  title: provider.business_name,
                                })
                              }
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                    {serviceProviders.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center text-muted-foreground">
                          No service providers yet
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
                <PaginationControls page={providersPg.page} totalPages={providersPg.totalPages} onPageChange={providersPg.setPage} totalItems={providersPg.total} pageSize={ADMIN_PAGE_SIZE} />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="schools">
            <Card>
              <CardHeader>
                <CardTitle>Schools Management</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>School Name</TableHead>
                      <TableHead>Owner</TableHead>
                      <TableHead>District</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Verified</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {schoolsPg.pageItems.map((school) => (
                      <TableRow key={school.id}>
                        <TableCell className="font-medium">{school.name}</TableCell>
                        <TableCell>{school.owner_name || "Unknown"}</TableCell>
                        <TableCell>{school.district}</TableCell>
                        <TableCell>
                          <Badge 
                            variant={
                              school.status === 'approved' ? 'default' : 
                              school.status === 'pending' ? 'secondary' : 
                              'destructive'
                            }
                          >
                            {school.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Button
                            size="sm"
                            variant={school.is_verified ? "default" : "outline"}
                            onClick={() => toggleSchoolVerification(school.id, school.is_verified)}
                            disabled={school.status !== 'approved'}
                          >
                            {school.is_verified ? (
                              <>
                                <BadgeCheck className="h-3 w-3 mr-1" />
                                Verified
                              </>
                            ) : "Verify"}
                          </Button>
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-1 flex-wrap">
                            {school.status === 'pending' && (
                              <>
                                <Button
                                  size="sm"
                                  variant="default"
                                  onClick={() => updateSchoolStatus(school.id, 'approved', true)}
                                >
                                  <CheckCircle className="h-3 w-3 mr-1" />
                                  Approve
                                </Button>
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  onClick={() => updateSchoolStatus(school.id, 'rejected', false)}
                                >
                                  <XCircle className="h-3 w-3 mr-1" />
                                  Reject
                                </Button>
                              </>
                            )}
                            {school.status === 'approved' && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => updateSchoolStatus(school.id, 'suspended', false)}
                              >
                                <Pause className="h-3 w-3 mr-1" />
                                Suspend
                              </Button>
                            )}
                            {(school.status === 'rejected' || school.status === 'suspended') && (
                              <Button
                                size="sm"
                                variant="default"
                                onClick={() => updateSchoolStatus(school.id, 'approved', true)}
                              >
                                <CheckCircle className="h-3 w-3 mr-1" />
                                Reactivate
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() =>
                                setDeleteDialog({
                                  open: true,
                                  type: "school",
                                  id: school.id,
                                  title: school.name,
                                })
                              }
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                    {schoolItems.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center text-muted-foreground">
                          No schools yet
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
                <PaginationControls page={schoolsPg.page} totalPages={schoolsPg.totalPages} onPageChange={schoolsPg.setPage} totalItems={schoolsPg.total} pageSize={ADMIN_PAGE_SIZE} />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="users">
            <Card>
              <CardHeader>
                <CardTitle>Registered Users</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Roles</TableHead>
                      <TableHead>Verified</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {usersPg.pageItems.map((user) => {
                      const hasExamBoard = user.user_roles.some((r) => r.role === "exam_board");
                      return (
                        <TableRow key={user.id}>
                          <TableCell>
                            {user.profiles.first_name} {user.profiles.last_name}
                          </TableCell>
                          <TableCell>{user.email}</TableCell>
                          <TableCell>{getRoleBadges(user.user_roles)}</TableCell>
                          <TableCell>
                            <Button
                              size="sm"
                              variant={user.is_verified ? "default" : "outline"}
                              onClick={() => toggleUserVerification(user.id, user.is_verified)}
                            >
                              {user.is_verified ? "Verified ✓" : "Not Verified"}
                            </Button>
                          </TableCell>
                          <TableCell>
                            <Button
                              size="sm"
                              variant={hasExamBoard ? "outline" : "default"}
                              onClick={() => toggleExamBoardRole(user.id, user.user_roles)}
                              className={hasExamBoard ? "bg-green-600 hover:bg-green-700 text-white border-green-600" : ""}
                            >
                              {hasExamBoard ? (
                                <>
                                  <BadgeCheck className="mr-2 h-4 w-4" />
                                  Assigned Exam Board
                                </>
                              ) : (
                                <>
                                  <UserPlus className="mr-2 h-4 w-4" />
                                  Assign Exam Board
                                </>
                              )}
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
                <PaginationControls page={usersPg.page} totalPages={usersPg.totalPages} onPageChange={usersPg.setPage} totalItems={usersPg.total} pageSize={ADMIN_PAGE_SIZE} />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="examBoards">
            <Card>
              <CardHeader>
                <CardTitle>Exam Boards Management</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Board Name</TableHead>
                      <TableHead>Contact Email</TableHead>
                      <TableHead>Verified</TableHead>
                      <TableHead>Registered Date</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {examBoardsPg.pageItems.map((board) => (
                      <TableRow key={board.id}>
                        <TableCell className="font-medium">{board.board_name}</TableCell>
                        <TableCell>{board.contact_email}</TableCell>
                        <TableCell>
                          <Badge variant={board.is_verified ? "default" : "secondary"}>
                            {board.is_verified ? "Verified" : "Unverified"}
                          </Badge>
                        </TableCell>
                        <TableCell>{formatDate(board.created_at)}</TableCell>
                        <TableCell>
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant={board.is_verified ? "outline" : "default"}
                              onClick={() => toggleVerifyExamBoard(board.id, board.is_verified)}
                            >
                              {board.is_verified ? "Unverify" : "Verify"}
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() =>
                                setDeleteDialog({
                                  open: true,
                                  type: "examBoard",
                                  id: board.id,
                                  title: board.board_name,
                                })
                              }
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              Delete
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <PaginationControls page={examBoardsPg.page} totalPages={examBoardsPg.totalPages} onPageChange={examBoardsPg.setPage} totalItems={examBoardsPg.total} pageSize={ADMIN_PAGE_SIZE} />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="exams">
            <Card>
              <CardHeader>
                <CardTitle>Exams Management</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Title</TableHead>
                      <TableHead>Exam Board</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Price</TableHead>
                      <TableHead>Date Added</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {examsPg.pageItems.map((exam) => (
                      <TableRow key={exam.id}>
                        <TableCell className="font-medium">{exam.title}</TableCell>
                        <TableCell>{exam.exam_boards?.board_name || "Unknown"}</TableCell>
                        <TableCell>
                          <Badge variant="secondary">{exam.exam_type.replace(/_/g, ' ')}</Badge>
                        </TableCell>
                        <TableCell>UGX {exam.price.toLocaleString()}</TableCell>
                        <TableCell>{formatDate(exam.created_at)}</TableCell>
                        <TableCell>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() =>
                              setDeleteDialog({
                                open: true,
                                type: "exam",
                                id: exam.id,
                                title: exam.title,
                              })
                            }
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <PaginationControls page={examsPg.page} totalPages={examsPg.totalPages} onPageChange={examsPg.setPage} totalItems={examsPg.total} pageSize={ADMIN_PAGE_SIZE} />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="resources">
            <Card>
              <CardHeader>
                <CardTitle>All Resources</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Title</TableHead>
                      <TableHead>Uploader</TableHead>
                      <TableHead>Date Uploaded</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {resourcesPg.pageItems.map((resource) => (
                      <TableRow key={resource.id}>
                        <TableCell>{resource.title}</TableCell>
                        <TableCell>
                          {resource.exam_boards?.board_name || 
                           (resource.profiles 
                             ? `${resource.profiles.first_name} ${resource.profiles.last_name}` 
                             : "Unknown")}
                        </TableCell>
                        <TableCell>{formatDate(resource.created_at)}</TableCell>
                        <TableCell>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() =>
                              setDeleteDialog({
                                open: true,
                                type: "resource",
                                id: resource.id,
                                title: resource.title,
                              })
                            }
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <PaginationControls page={resourcesPg.page} totalPages={resourcesPg.totalPages} onPageChange={resourcesPg.setPage} totalItems={resourcesPg.total} pageSize={ADMIN_PAGE_SIZE} />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="videos">
            <Card>
              <CardHeader>
                <CardTitle>All Videos</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Title</TableHead>
                      <TableHead>Uploader</TableHead>
                      <TableHead>Date Uploaded</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {videosPg.pageItems.map((video) => (
                      <TableRow key={video.id}>
                        <TableCell>{video.title}</TableCell>
                        <TableCell>
                          {video.profiles?.first_name} {video.profiles?.last_name}
                        </TableCell>
                        <TableCell>{formatDate(video.created_at)}</TableCell>
                        <TableCell>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() =>
                              setDeleteDialog({
                                open: true,
                                type: "video",
                                id: video.id,
                                title: video.title,
                              })
                            }
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <PaginationControls page={videosPg.page} totalPages={videosPg.totalPages} onPageChange={videosPg.setPage} totalItems={videosPg.total} pageSize={ADMIN_PAGE_SIZE} />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="jobs">
            <Card>
              <CardHeader>
                <CardTitle>All Jobs</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Job Title</TableHead>
                      <TableHead>Posted By</TableHead>
                      <TableHead>Date Posted</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {jobsPg.pageItems.map((job) => (
                      <TableRow key={job.id}>
                        <TableCell>{job.job_title}</TableCell>
                        <TableCell>
                          {job.profiles?.first_name} {job.profiles?.last_name}
                        </TableCell>
                        <TableCell>{formatDate(job.created_at)}</TableCell>
                        <TableCell>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() =>
                              setDeleteDialog({
                                open: true,
                                type: "job",
                                id: job.id,
                                title: job.job_title,
                              })
                            }
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <PaginationControls page={jobsPg.page} totalPages={jobsPg.totalPages} onPageChange={jobsPg.setPage} totalItems={jobsPg.total} pageSize={ADMIN_PAGE_SIZE} />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="syllabus">
            <Card>
              <CardHeader>
                <CardTitle>Syllabus Manager</CardTitle>
              </CardHeader>
              <CardContent>
                <SyllabusManager />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="communications">
            <Card>
              <CardHeader>
                <CardTitle>Platform Communications</CardTitle>
              </CardHeader>
              <CardContent>
                <PlatformCommunicationsManager />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <AlertDialog open={deleteDialog.open} onOpenChange={(open) => !open && setDeleteDialog({ open: false, type: null, id: null, title: "" })}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Are you sure?</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently delete "{deleteDialog.title}". This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
};

export default AdminDashboard;
