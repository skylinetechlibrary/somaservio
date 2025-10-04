import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import Navigation from "@/components/Navigation";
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
import { Trash2, UserPlus, UserMinus } from "lucide-react";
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

interface User {
  id: string;
  email: string;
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
  exam_boards: {
    board_name: string;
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

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<User[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [videos, setVideos] = useState<Video[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [deleteDialog, setDeleteDialog] = useState<{
    open: boolean;
    type: "resource" | "video" | "job" | null;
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
    await Promise.all([loadUsers(), loadResources(), loadVideos(), loadJobs()]);
    setLoading(false);
  };

  const loadUsers = async () => {
    // Get all profiles
    const { data: profiles, error } = await supabase
      .from("profiles")
      .select("id, first_name, last_name")
      .order("first_name");

    if (error) {
      console.error("Error loading profiles:", error);
      return;
    }

    const usersWithRolesAndEmails: User[] = [];
    
    for (const profile of profiles || []) {
      // Get user roles
      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", profile.id);
      
      // Get email from auth
      const { data: { user: authUser }, error: authError } = await supabase.auth.admin.getUserById(profile.id);
      
      if (!authError && authUser) {
        usersWithRolesAndEmails.push({
          id: profile.id,
          email: authUser.email || "N/A",
          profiles: {
            first_name: profile.first_name,
            last_name: profile.last_name,
          },
          user_roles: roles || [],
        });
      }
    }

    setUsers(usersWithRolesAndEmails);
  };

  const loadResources = async () => {
    const { data, error } = await supabase
      .from("resources")
      .select(`
        id,
        title,
        created_at,
        exam_board_id,
        exam_boards (board_name)
      `)
      .order("created_at", { ascending: false });

    if (!error && data) {
      setResources(data as any);
    }
  };

  const loadVideos = async () => {
    const { data, error } = await supabase
      .from("videos")
      .select(`
        id,
        title,
        created_at,
        user_id,
        profiles:user_id (first_name, last_name)
      `)
      .order("created_at", { ascending: false });

    if (!error && data) {
      setVideos(data as any);
    }
  };

  const loadJobs = async () => {
    const { data, error } = await supabase
      .from("jobs")
      .select(`
        id,
        job_title,
        created_at,
        user_id,
        profiles:user_id (first_name, last_name)
      `)
      .order("created_at", { ascending: false });

    if (!error && data) {
      setJobs(data as any);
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

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="container mx-auto px-4 py-8">
          <p>Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-4xl font-bold mb-8">Admin Dashboard</h1>

        <Tabs defaultValue="users" className="w-full">
          <TabsList className="mb-6">
            <TabsTrigger value="users">User Management</TabsTrigger>
            <TabsTrigger value="resources">Resources</TabsTrigger>
            <TabsTrigger value="videos">Videos</TabsTrigger>
            <TabsTrigger value="jobs">Jobs</TabsTrigger>
          </TabsList>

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
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((user) => {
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
                              variant={hasExamBoard ? "destructive" : "default"}
                              onClick={() => toggleExamBoardRole(user.id, user.user_roles)}
                            >
                              {hasExamBoard ? (
                                <>
                                  <UserMinus className="mr-2 h-4 w-4" />
                                  Revoke Exam Board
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
                    {resources.map((resource) => (
                      <TableRow key={resource.id}>
                        <TableCell>{resource.title}</TableCell>
                        <TableCell>
                          {resource.exam_boards?.board_name || "Unknown"}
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
                    {videos.map((video) => (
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
                    {jobs.map((job) => (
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
