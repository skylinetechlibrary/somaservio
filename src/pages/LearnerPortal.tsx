import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  GraduationCap, BookOpen, Video, FileText, LogOut, School,
  Users, Clock, Download
} from "lucide-react";

interface LearnerInfo {
  id: string;
  full_name: string;
  class_name: string | null;
  class_id: string | null;
  school_id: string;
  learner_uid: string;
}

interface SchoolInfo {
  id: string;
  name: string;
  school_code: string;
  logo_url: string | null;
}

interface SchoolResource {
  id: string;
  title: string;
  description: string | null;
  subject: string | null;
  class_name: string | null;
  resource_type: string;
  file_path: string | null;
  is_free: boolean;
  created_at: string;
}

interface LiveSession {
  id: string;
  title: string;
  subject: string;
  class_level: string;
  is_active: boolean;
  teacher_id: string;
  teacher?: { first_name: string; last_name: string };
}

const LearnerPortal = () => {
  const navigate = useNavigate();
  const [learner, setLearner] = useState<LearnerInfo | null>(null);
  const [school, setSchool] = useState<SchoolInfo | null>(null);
  const [resources, setResources] = useState<SchoolResource[]>([]);
  const [liveSessions, setLiveSessions] = useState<LiveSession[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPortalData();
  }, []);

  const loadPortalData = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      navigate("/learner-login");
      return;
    }

    // Get learner record
    const { data: learnerData } = await supabase
      .from("school_learners")
      .select("id, full_name, class_name, class_id, school_id, learner_uid")
      .eq("auth_user_id", user.id)
      .eq("status", "active")
      .single();

    if (!learnerData) {
      toast.error("No active learner account found");
      navigate("/");
      return;
    }

    setLearner(learnerData as LearnerInfo);

    // Fetch school info and resources in parallel
    const [schoolRes, resourcesRes, liveRes] = await Promise.all([
      supabase.from("schools").select("id, name, school_code, logo_url").eq("id", learnerData.school_id).single(),
      supabase
        .from("school_resources")
        .select("id, title, description, subject, class_name, resource_type, file_path, is_free, created_at")
        .eq("school_id", learnerData.school_id)
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("live_sessions")
        .select("id, title, subject, class_level, is_active, teacher_id")
        .eq("school_id", learnerData.school_id)
        .eq("is_active", true),
    ]);

    if (schoolRes.data) setSchool(schoolRes.data as SchoolInfo);
    if (resourcesRes.data) setResources(resourcesRes.data as SchoolResource[]);
    if (liveRes.data) setLiveSessions(liveRes.data as LiveSession[]);

    setLoading(false);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/learner-login");
  };

  const resourceTypeIcon = (type: string) => {
    switch (type) {
      case "homework": return "📝";
      case "notes": return "📒";
      case "exam": return "📋";
      case "quiz": return "❓";
      default: return "📄";
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-3">
          <GraduationCap className="h-10 w-10 mx-auto text-primary animate-pulse" />
          <p className="text-muted-foreground">Loading your portal...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Header */}
      <header className="bg-card border-b border-border p-4 shadow-sm sticky top-0 z-10">
        <div className="container mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            {school?.logo_url ? (
              <img src={school.logo_url} alt={school.name} className="h-8 w-8 rounded-full object-cover" />
            ) : (
              <School className="h-6 w-6 text-primary shrink-0" />
            )}
            <div className="min-w-0">
              <h1 className="font-bold text-foreground text-sm truncate">{school?.name || "My School"}</h1>
              <p className="text-xs text-muted-foreground truncate">{learner?.full_name} • {learner?.class_name || "No class"}</p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={handleLogout} title="Logout">
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-4">
        {/* Quick Stats */}
        <div className="grid grid-cols-3 gap-2 mb-4">
          <Card>
            <CardContent className="p-3 text-center">
              <BookOpen className="h-5 w-5 mx-auto text-primary mb-1" />
              <p className="text-lg font-bold">{resources.length}</p>
              <p className="text-[10px] text-muted-foreground">Resources</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 text-center">
              <Video className="h-5 w-5 mx-auto text-green-500 mb-1" />
              <p className="text-lg font-bold">{liveSessions.length}</p>
              <p className="text-[10px] text-muted-foreground">Live Now</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 text-center">
              <GraduationCap className="h-5 w-5 mx-auto text-amber-500 mb-1" />
              <p className="text-lg font-bold">{learner?.class_name || "—"}</p>
              <p className="text-[10px] text-muted-foreground">My Class</p>
            </CardContent>
          </Card>
        </div>

        {/* Live Classes Alert */}
        {liveSessions.length > 0 && (
          <Card className="mb-4 border-green-500/30 bg-green-500/5">
            <CardContent className="p-3">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                <span className="text-sm font-medium text-green-600 dark:text-green-400">Live Classes</span>
              </div>
              <div className="space-y-2">
                {liveSessions.map(session => (
                  <div key={session.id} className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">{session.title}</p>
                      <p className="text-xs text-muted-foreground">{session.subject} • {session.class_level}</p>
                    </div>
                    <Button size="sm" variant="default" onClick={() => navigate(`/join-live/${session.id}`)}>
                      Join
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Tabs */}
        <Tabs defaultValue="resources">
          <TabsList className="w-full grid grid-cols-3">
            <TabsTrigger value="resources" className="text-xs">Resources</TabsTrigger>
            <TabsTrigger value="classes" className="text-xs">Live Classes</TabsTrigger>
            <TabsTrigger value="info" className="text-xs">My Info</TabsTrigger>
          </TabsList>

          <TabsContent value="resources" className="mt-3 space-y-2">
            {resources.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center">
                  <FileText className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
                  <p className="text-muted-foreground text-sm">No resources available yet</p>
                </CardContent>
              </Card>
            ) : (
              resources.map(res => (
                <Card key={res.id}>
                  <CardContent className="p-3">
                    <div className="flex items-start gap-3">
                      <span className="text-xl">{resourceTypeIcon(res.resource_type)}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium truncate">{res.title}</p>
                          {!res.is_free && <Badge variant="secondary" className="text-[10px]">Paid</Badge>}
                        </div>
                        {res.description && (
                          <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{res.description}</p>
                        )}
                        <div className="flex items-center gap-2 mt-1 text-[10px] text-muted-foreground">
                          {res.subject && <span>{res.subject}</span>}
                          {res.class_name && <span>• {res.class_name}</span>}
                          <span>• {res.resource_type}</span>
                        </div>
                      </div>
                      {res.file_path && res.is_free && (
                        <Button variant="ghost" size="icon" className="shrink-0 h-8 w-8">
                          <Download className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </TabsContent>

          <TabsContent value="classes" className="mt-3 space-y-2">
            {liveSessions.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center">
                  <Video className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
                  <p className="text-muted-foreground text-sm">No live classes right now</p>
                  <p className="text-xs text-muted-foreground mt-1">Check back when your teacher starts a session</p>
                </CardContent>
              </Card>
            ) : (
              liveSessions.map(session => (
                <Card key={session.id} className="border-green-500/20">
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                          <p className="text-sm font-medium">{session.title}</p>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {session.subject} • {session.class_level}
                        </p>
                      </div>
                      <Button size="sm" onClick={() => navigate(`/join-live/${session.id}`)}>
                        Join Now
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </TabsContent>

          <TabsContent value="info" className="mt-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">My Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-muted-foreground text-xs">Full Name</p>
                    <p className="font-medium">{learner?.full_name}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground text-xs">Learner ID</p>
                    <p className="font-mono font-medium text-xs">{learner?.learner_uid}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground text-xs">Class</p>
                    <p className="font-medium">{learner?.class_name || "Not assigned"}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground text-xs">School</p>
                    <p className="font-medium">{school?.name}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default LearnerPortal;
