import { ShellSidebarToggle, ShellHeaderActions } from "@/components/layout/ShellNavSlots";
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
import CurriculumManager from "@/components/admin/CurriculumManager";
import PlatformFeaturesManager from "@/components/admin/PlatformFeaturesManager";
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
import { Trash2, UserPlus, UserMinus, ArrowLeft, CheckCircle, XCircle, Pause, BadgeCheck, ShoppingBag, GraduationCap, Eye, Mail, Phone, Globe, MapPin, CalendarDays, ExternalLink } from "lucide-react";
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
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

import PaginationControls from "@/components/ui/pagination-controls";
import { usePagination, ADMIN_PAGE_SIZE } from "@/hooks/usePagination";
import OptimizedImage from "@/components/OptimizedImage";

interface User {
  id: string;
  email: string;
  is_verified: boolean;
  is_suspended: boolean;
  /** invitation_pending | invitation_expired | registration_incomplete | email_confirmation_pending | active | suspended | rejected | orphaned_profile */
  account_state?: string;
  has_auth_user?: boolean;
  has_profile?: boolean;
  invitation_status?: string | null;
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
  owner_id?: string | null;
  name: string;
  district: string;
  category: string;
  curriculum?: string | null;
  school_code?: string | null;
  education_level?: string | null;
  education_levels?: string[] | null;
  status: string;
  is_verified: boolean;
  is_active: boolean;
  created_at: string;
  updated_at?: string | null;
  owner_name?: string;
  owner_email?: string;
  slug?: string | null;
  logo_url?: string | null;
  cover_image_url?: string | null;
  motto?: string | null;
  description?: string | null;
  about?: string | null;
  mission?: string | null;
  vision?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  facebook?: string | null;
  twitter?: string | null;
  instagram?: string | null;
  youtube?: string | null;
  whatsapp?: string | null;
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
  const [selectedSchoolReview, setSelectedSchoolReview] = useState<SchoolItem | null>(null);
  const [rejectDialog, setRejectDialog] = useState<{ id: string; name: string; reason: string } | null>(null);
  const [deleteDialog, setDeleteDialog] = useState<{
    open: boolean;
    type: "resource" | "video" | "job" | "examBoard" | "exam" | "provider" | "school" | "user" | null;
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
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error loading schools:", error);
      return;
    }

    if (data) {
      const ownerIds = [...new Set(data.map(s => s.owner_id).filter(Boolean))];
      let profilesMap: Record<string, { name: string; email?: string | null }> = {};
      
      if (ownerIds.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, first_name, last_name, email")
          .in("id", ownerIds);
        
        if (profiles) {
          profiles.forEach(p => { profilesMap[p.id] = { name: `${p.first_name} ${p.last_name}`.trim() || p.email || "Unknown", email: p.email }; });
        }
      }

      setSchoolItems(data.map(s => ({
        ...s,
        owner_name: profilesMap[s.owner_id]?.name || "Unknown",
        owner_email: profilesMap[s.owner_id]?.email || undefined,
      })) as any);
    }
  };

  const formatEducationLevel = (level?: string | null, levels?: string[] | null) => {
    const value = level || (levels && levels.length ? levels[0] : null);
    if (!value) return "—";
    return value.replace(/_/g, " ");
  };

  const formatOperatingCategory = (value?: string | null) => {
    if (!value) return "—";
    if (value === "day_boarding") return "Day & Boarding";
    return value.charAt(0).toUpperCase() + value.slice(1);
  };

  const updateSchoolStatus = async (schoolId: string, status: string, isActive: boolean, rejectionReason?: string) => {
    const payload: Record<string, any> = { status, is_active: isActive };
    if (status === "rejected") payload.rejection_reason = rejectionReason || null;
    if (status === "approved") payload.rejection_reason = null;

    const { error } = await supabase
      .from("schools")
      .update(payload)
      .eq("id", schoolId);

    if (error) {
      toast({
        title: "Error",
        description: "Failed to update school status.",
        variant: "destructive",
      });
      return;
    }

    // Membership state (school_members.status) is kept in sync by the
    // sync_owner_membership_on_school_status trigger; re-read to confirm.
    const { data: membership } = await supabase
      .from("school_members")
      .select("status")
      .eq("school_id", schoolId)
      .eq("role", "owner")
      .maybeSingle();

    toast({
      title: "Success",
      description: `School ${status === 'approved' ? 'approved' : status === 'rejected' ? 'rejected' : 'suspended'} successfully.${
        membership ? ` Owner membership is now ${membership.status}.` : ""
      }`,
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
    // Auth users are the source of truth: profiles alone hide invited accounts
    // and accounts stuck mid-registration.
    const { data: listed, error: listError } = await supabase.functions.invoke("admin-list-users");

    if (!listError && Array.isArray(listed?.users)) {
      setUsers(listed.users as User[]);
      return;
    }
    console.error("Falling back to profiles listing:", listError);

    const { data: profiles, error: profileError } = await supabase
      .from("profiles")
      .select("id, first_name, last_name, email, is_verified, is_suspended")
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
      is_suspended: profile.is_suspended || false,
      account_state: "active",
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

  const toggleUserSuspension = async (userId: string, currentStatus: boolean) => {
    const { error } = await supabase
      .from("profiles")
      .update({
        is_suspended: !currentStatus,
        suspended_at: !currentStatus ? new Date().toISOString() : null,
      } as any)
      .eq("id", userId);

    if (error) {
      toast({ title: "Error", description: "Failed to update suspension status.", variant: "destructive" });
      return;
    }

    toast({
      title: "Success",
      description: `User ${!currentStatus ? "suspended" : "reinstated"} successfully.`,
    });
    await loadUsers();
  };

  const handleDelete = async () => {
    if (!deleteDialog.type || !deleteDialog.id) return;

    let error;
    if (deleteDialog.type === "user") {
      const { data, error: fnError } = await supabase.functions.invoke("admin-delete-user", {
        body: { userId: deleteDialog.id },
      });
      error = fnError || ((data as any)?.error ? { message: (data as any).error } : null);
    } else if (deleteDialog.type === "resource") {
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
          <ShellSidebarToggle />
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
          <ShellHeaderActions className="ml-auto" />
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
            <TabsTrigger value="curriculum">Curriculum</TabsTrigger>
            <TabsTrigger value="communications">Communications</TabsTrigger>
            <TabsTrigger value="anthems">Anthems</TabsTrigger>
            <TabsTrigger value="resourceTypes">Resource Types</TabsTrigger>
            <TabsTrigger value="r2migration">R2 Migration</TabsTrigger>
            <TabsTrigger value="features">Platform Features</TabsTrigger>
          </TabsList>

          <TabsContent value="features">
            <PlatformFeaturesManager />
          </TabsContent>

          <TabsContent value="curriculum">
            <CurriculumManager />
          </TabsContent>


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
                      <TableHead>Owner Email</TableHead>
                      <TableHead>School Email</TableHead>
                      <TableHead>Education Level</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>District</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Submitted</TableHead>
                      <TableHead>Verified</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {schoolsPg.pageItems.map((school) => (
                      <TableRow key={school.id}>
                        <TableCell className="font-medium">{school.name}</TableCell>
                        <TableCell>{school.owner_name || "Unknown"}</TableCell>
                        <TableCell className="text-xs break-all">{(school as any).owner_email || "—"}</TableCell>
                        <TableCell className="text-xs break-all">{school.email || "—"}</TableCell>
                        <TableCell className="capitalize">{formatEducationLevel((school as any).education_level, (school as any).education_levels)}</TableCell>
                        <TableCell>{formatOperatingCategory((school as any).operating_category)}</TableCell>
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
                        <TableCell className="whitespace-nowrap text-xs">{formatDate(school.created_at)}</TableCell>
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
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setSelectedSchoolReview(school)}
                            >
                              <Eye className="h-3 w-3 mr-1" />
                              View
                            </Button>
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
                                  onClick={() => setRejectDialog({ id: school.id, name: school.name, reason: "" })}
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
                        <TableCell colSpan={11} className="text-center text-muted-foreground">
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
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {usersPg.pageItems.map((user) => {
                      const hasExamBoard = user.user_roles.some((r) => r.role === "exam_board");
                      const fullName = `${user.profiles.first_name || ""} ${user.profiles.last_name || ""}`.trim() || user.email;
                      const state = user.is_suspended ? "suspended" : (user.account_state || "active");
                      const isInviteOnly = user.id.startsWith("invite:");
                      const stateLabel: Record<string, string> = {
                        active: "Active",
                        suspended: "Suspended",
                        rejected: "Rejected",
                        invitation_pending: "Invitation pending",
                        invitation_expired: "Invitation expired",
                        registration_incomplete: "Registration incomplete",
                        email_confirmation_pending: "Email confirmation pending",
                        orphaned_profile: "Orphaned profile",
                      };
                      const stateVariant =
                        state === "active"
                          ? "secondary"
                          : state === "suspended" || state === "rejected" || state === "orphaned_profile"
                          ? "destructive"
                          : "outline";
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
                              disabled={isInviteOnly}
                              onClick={() => toggleUserVerification(user.id, user.is_verified)}
                            >
                              {user.is_verified ? "Verified ✓" : "Not Verified"}
                            </Button>
                          </TableCell>
                          <TableCell>
                            <Badge variant={stateVariant as any}>{stateLabel[state] || state}</Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap items-center gap-2">
                              <Button
                                size="sm"
                                variant={hasExamBoard ? "outline" : "default"}
                                disabled={isInviteOnly}
                                onClick={() => toggleExamBoardRole(user.id, user.user_roles)}
                                className={hasExamBoard ? "group bg-green-600 hover:bg-green-700 text-white border-green-600" : ""}
                              >
                                {hasExamBoard ? (
                                  <>
                                    <BadgeCheck className="mr-2 h-4 w-4" />
                                    <span className="group-hover:hidden">Assigned</span>
                                    <span className="hidden group-hover:inline">Unassign</span>
                                  </>
                                ) : (
                                  <>
                                    <UserPlus className="mr-2 h-4 w-4" />
                                    Assign Exam Board
                                  </>
                                )}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={isInviteOnly}
                                onClick={() => toggleUserSuspension(user.id, user.is_suspended)}
                              >
                                {user.is_suspended ? (
                                  <>
                                    <CheckCircle className="mr-2 h-4 w-4" />
                                    Unsuspend
                                  </>
                                ) : (
                                  <>
                                    <Pause className="mr-2 h-4 w-4" />
                                    Suspend
                                  </>
                                )}
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                disabled={isInviteOnly}
                                onClick={() =>
                                  setDeleteDialog({ open: true, type: "user", id: user.id, title: fullName })
                                }
                              >
                                <Trash2 className="mr-2 h-4 w-4" />
                                Delete
                              </Button>
                            </div>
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
                {deleteDialog.type === "user"
                  ? `This will permanently delete the account of "${deleteDialog.title}" and all their interactions (comments, likes, messages, follows). Their uploaded resources and videos will be kept. This action cannot be undone.`
                  : `This will permanently delete "${deleteDialog.title}". This action cannot be undone.`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <Dialog open={!!selectedSchoolReview} onOpenChange={(open) => !open && setSelectedSchoolReview(null)}>
          <DialogContent className="max-w-5xl h-[90vh] overflow-y-auto p-0">
            {selectedSchoolReview && (
              <div className="bg-background">
                <div className="relative h-56 bg-muted overflow-hidden">
                  {selectedSchoolReview.cover_image_url ? (
                    <OptimizedImage
                      src={selectedSchoolReview.cover_image_url}
                      alt={`${selectedSchoolReview.name} cover`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full bg-muted" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-foreground/80 via-foreground/25 to-transparent" />
                  <div className="absolute left-6 right-6 bottom-5 flex items-end gap-4">
                    <div className="h-24 w-24 rounded-xl border-4 border-background bg-background shadow-lg overflow-hidden shrink-0">
                      {selectedSchoolReview.logo_url ? (
                        <OptimizedImage
                          src={selectedSchoolReview.logo_url}
                          alt={`${selectedSchoolReview.name} logo`}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center text-3xl font-bold text-primary">
                          {selectedSchoolReview.name.charAt(0)}
                        </div>
                      )}
                    </div>
                    <DialogHeader className="text-left text-background pb-1">
                      <DialogTitle className="text-2xl md:text-3xl leading-tight">{selectedSchoolReview.name}</DialogTitle>
                      <DialogDescription className="text-background/85">
                        Submitted by {selectedSchoolReview.owner_name || "Unknown"} on {formatDate(selectedSchoolReview.created_at)}
                      </DialogDescription>
                    </DialogHeader>
                  </div>
                </div>

                <div className="p-6 space-y-6">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={selectedSchoolReview.status === "approved" ? "default" : selectedSchoolReview.status === "pending" ? "secondary" : "destructive"}>
                      {selectedSchoolReview.status}
                    </Badge>
                    <Badge variant={selectedSchoolReview.is_active ? "default" : "outline"}>{selectedSchoolReview.is_active ? "Active" : "Inactive"}</Badge>
                    <Badge variant={selectedSchoolReview.is_verified ? "default" : "outline"}>{selectedSchoolReview.is_verified ? "Verified" : "Unverified"}</Badge>
                    {selectedSchoolReview.school_code && <Badge variant="outline">Code: {selectedSchoolReview.school_code}</Badge>}
                  </div>

                  <div className="grid md:grid-cols-3 gap-4">
                    <Card className="p-4">
                      <p className="text-xs uppercase text-muted-foreground mb-1">Owner</p>
                      <p className="font-semibold">{selectedSchoolReview.owner_name || "Unknown"}</p>
                      {selectedSchoolReview.owner_email && <p className="text-sm text-muted-foreground break-all">{selectedSchoolReview.owner_email}</p>}
                    </Card>
                    <Card className="p-4">
                      <p className="text-xs uppercase text-muted-foreground mb-1">Category</p>
                      <p className="font-semibold capitalize">{selectedSchoolReview.category || "—"}</p>
                      <p className="text-sm text-muted-foreground capitalize">{selectedSchoolReview.curriculum || "No curriculum set"}</p>
                    </Card>
                    <Card className="p-4">
                      <p className="text-xs uppercase text-muted-foreground mb-1">Education Level</p>
                      <p className="font-semibold capitalize">{selectedSchoolReview.education_level || selectedSchoolReview.education_levels?.join(", ") || "—"}</p>
                      <p className="text-sm text-muted-foreground">Updated {formatDate(selectedSchoolReview.updated_at || selectedSchoolReview.created_at)}</p>
                    </Card>
                  </div>

                  <div className="grid md:grid-cols-2 gap-6">
                    <Card className="p-5 space-y-3">
                      <h3 className="font-semibold">Contact Information</h3>
                      <div className="space-y-2 text-sm">
                        <div className="flex gap-2"><MapPin className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" /><span>{selectedSchoolReview.district}{selectedSchoolReview.address ? `, ${selectedSchoolReview.address}` : ""}</span></div>
                        {selectedSchoolReview.phone && <div className="flex gap-2"><Phone className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" /><span>{selectedSchoolReview.phone}</span></div>}
                        {selectedSchoolReview.email && <div className="flex gap-2"><Mail className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" /><span className="break-all">{selectedSchoolReview.email}</span></div>}
                        {selectedSchoolReview.website && <div className="flex gap-2"><Globe className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" /><a className="text-primary break-all" href={selectedSchoolReview.website} target="_blank" rel="noreferrer">{selectedSchoolReview.website}</a></div>}
                        <div className="flex gap-2"><CalendarDays className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" /><span>Registered {formatDate(selectedSchoolReview.created_at)}</span></div>
                      </div>
                    </Card>

                    <Card className="p-5 space-y-3">
                      <h3 className="font-semibold">Online Presence</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                        {[
                          ["Facebook", selectedSchoolReview.facebook],
                          ["Twitter", selectedSchoolReview.twitter],
                          ["Instagram", selectedSchoolReview.instagram],
                          ["YouTube", selectedSchoolReview.youtube],
                          ["WhatsApp", selectedSchoolReview.whatsapp],
                        ].map(([label, value]) => value ? (
                          <a key={label} href={label === "WhatsApp" ? `https://wa.me/${String(value).replace(/\D/g, "")}` : String(value)} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-md border border-border p-2 text-primary hover:bg-muted">
                            <ExternalLink className="h-3.5 w-3.5" /> {label}
                          </a>
                        ) : null)}
                        {!selectedSchoolReview.facebook && !selectedSchoolReview.twitter && !selectedSchoolReview.instagram && !selectedSchoolReview.youtube && !selectedSchoolReview.whatsapp && (
                          <p className="text-muted-foreground">No social links submitted.</p>
                        )}
                      </div>
                    </Card>
                  </div>

                  <div className="grid md:grid-cols-2 gap-6">
                    <Card className="p-5 space-y-3">
                      <h3 className="font-semibold">School Profile</h3>
                      {selectedSchoolReview.motto && <p className="text-sm italic text-muted-foreground">“{selectedSchoolReview.motto}”</p>}
                      {selectedSchoolReview.description && <p className="text-sm leading-relaxed">{selectedSchoolReview.description}</p>}
                      {selectedSchoolReview.about && <p className="text-sm leading-relaxed text-muted-foreground">{selectedSchoolReview.about}</p>}
                      {!selectedSchoolReview.motto && !selectedSchoolReview.description && !selectedSchoolReview.about && <p className="text-sm text-muted-foreground">No profile description submitted.</p>}
                    </Card>

                    <Card className="p-5 space-y-4">
                      <div>
                        <h3 className="font-semibold mb-2">Vision</h3>
                        <p className="text-sm text-muted-foreground leading-relaxed">{selectedSchoolReview.vision || "No vision submitted."}</p>
                      </div>
                      <div>
                        <h3 className="font-semibold mb-2">Mission</h3>
                        <p className="text-sm text-muted-foreground leading-relaxed">{selectedSchoolReview.mission || "No mission submitted."}</p>
                      </div>
                    </Card>
                  </div>

                  <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
                    {selectedSchoolReview.status === "pending" && (
                      <>
                        <Button variant="destructive" onClick={() => { setRejectDialog({ id: selectedSchoolReview.id, name: selectedSchoolReview.name, reason: "" }); setSelectedSchoolReview(null); }}>
                          <XCircle className="h-4 w-4 mr-1" /> Reject
                        </Button>
                        <Button onClick={async () => { await updateSchoolStatus(selectedSchoolReview.id, "approved", true); setSelectedSchoolReview(null); }}>
                          <CheckCircle className="h-4 w-4 mr-1" /> Approve School
                        </Button>
                      </>
                    )}
                    {selectedSchoolReview.status === "approved" && (
                      <Button variant="outline" onClick={async () => { await updateSchoolStatus(selectedSchoolReview.id, "suspended", false); setSelectedSchoolReview(null); }}>
                        <Pause className="h-4 w-4 mr-1" /> Suspend
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Reject school with a reason */}
        <Dialog open={!!rejectDialog} onOpenChange={(open) => !open && setRejectDialog(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Reject {rejectDialog?.name}</DialogTitle>
              <DialogDescription>
                Share a short reason. The school owner will see it on their dashboard so they can fix and resubmit.
              </DialogDescription>
            </DialogHeader>
            <Textarea
              placeholder="e.g. Logo is unclear and the district does not match the address."
              value={rejectDialog?.reason || ""}
              onChange={(e) => setRejectDialog((prev) => (prev ? { ...prev, reason: e.target.value } : prev))}
              rows={4}
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setRejectDialog(null)}>Cancel</Button>
              <Button
                variant="destructive"
                disabled={!rejectDialog?.reason.trim()}
                onClick={async () => {
                  if (!rejectDialog) return;
                  await updateSchoolStatus(rejectDialog.id, "rejected", false, rejectDialog.reason.trim());
                  setRejectDialog(null);
                }}
              >
                Reject School
              </Button>
            </div>
          </DialogContent>
        </Dialog>

      </div>
    </div>
  );
};

export default AdminDashboard;
