import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, BookOpen, GraduationCap, KeyRound, MapPin, School, UserRound } from "lucide-react";
import Navigation from "@/components/Navigation";
import { UserMenu } from "@/components/UserMenu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type TeacherSessionContext = {
  school: {
    id: string;
    name: string;
    slug?: string;
    school_code?: string;
    category?: string;
    district?: string;
    curriculum?: string;
    is_verified?: boolean;
    is_active?: boolean;
  };
  teacher: {
    id: string;
    full_name: string;
    school_id: string;
    teacher_uid?: string;
    subjects?: string[];
    class_names?: string[];
    user_id?: string | null;
  };
};

const TeacherSchoolDashboard = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [context, setContext] = useState<TeacherSessionContext | null>(null);

  useEffect(() => {
    const loadContext = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
          navigate('/school-access', { replace: true });
          return;
        }

        const storedContext = localStorage.getItem('teacher_session_context');
        if (!storedContext) {
          toast.error('Please sign in again to load your school dashboard.');
          navigate('/school-access', { replace: true });
          return;
        }

        const parsedContext = JSON.parse(storedContext) as TeacherSessionContext;

        if (
          !parsedContext?.school?.id ||
          !parsedContext?.teacher?.school_id ||
          parsedContext.teacher.school_id !== parsedContext.school.id
        ) {
          localStorage.removeItem('teacher_session_context');
          localStorage.removeItem('teacher_active_school');
          toast.error('This teacher is not assigned to a school. Contact your administrator.');
          navigate('/school-access', { replace: true });
          return;
        }

        if (parsedContext.teacher.user_id && parsedContext.teacher.user_id !== user.id) {
          localStorage.removeItem('teacher_session_context');
          localStorage.removeItem('teacher_active_school');
          navigate('/school-access', { replace: true });
          return;
        }

        setContext(parsedContext);
      } catch (error) {
        console.error('Failed to load teacher school context:', error);
        localStorage.removeItem('teacher_session_context');
        localStorage.removeItem('teacher_active_school');
        toast.error('Unable to load your school dashboard. Please sign in again.');
        navigate('/school-access', { replace: true });
      } finally {
        setLoading(false);
      }
    };

    void loadContext();
  }, [navigate]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background pb-20 md:pb-0">
        <header className="sticky top-0 z-20 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-border">
          <div className="container mx-auto px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <Skeleton className="h-6 w-40" />
            </div>
            <UserMenu />
          </div>
        </header>
        <div className="container mx-auto px-4 py-6 space-y-4">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
        <Navigation />
      </div>
    );
  }

  if (!context) {
    return null;
  }

  const { school, teacher } = context;
  const subjects = teacher.subjects?.filter(Boolean) || [];
  const classes = teacher.class_names?.filter(Boolean) || [];

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0">
      <header className="sticky top-0 z-20 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-border">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <h1 className="text-lg font-bold">School Dashboard</h1>
          </div>
          <UserMenu />
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 space-y-6">
        <Card className="border-primary/20">
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2">
              <Badge>Teacher Access</Badge>
              {school.is_verified ? <Badge variant="secondary">Verified School</Badge> : null}
              <Badge variant={school.is_active === false ? 'destructive' : 'outline'}>
                {school.is_active === false ? 'Inactive' : 'Active'}
              </Badge>
            </div>
            <CardTitle className="flex items-center gap-2 text-xl">
              <UserRound className="h-5 w-5 text-primary" />
              {teacher.full_name}
            </CardTitle>
            <CardDescription>
              {teacher.teacher_uid || 'Teacher account'} • Attached to {school.name}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-border bg-muted/30 p-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">School</p>
              <p className="mt-2 text-lg font-semibold">{school.name}</p>
              <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                <KeyRound className="h-4 w-4" />
                <span>{school.school_code || 'School code unavailable'}</span>
              </div>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 p-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Location & Curriculum</p>
              <div className="mt-2 space-y-2 text-sm">
                <p className="flex items-center gap-2 text-foreground">
                  <MapPin className="h-4 w-4 text-primary" />
                  {school.district || 'District unavailable'}
                </p>
                <p className="flex items-center gap-2 text-foreground">
                  <BookOpen className="h-4 w-4 text-primary" />
                  {school.curriculum || 'Curriculum unavailable'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <GraduationCap className="h-5 w-5 text-primary" />
                Assigned Classes
              </CardTitle>
              <CardDescription>Your teaching classes for this school.</CardDescription>
            </CardHeader>
            <CardContent>
              {classes.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {classes.map((className) => (
                    <Badge key={className} variant="outline">{className}</Badge>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No classes assigned yet.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <BookOpen className="h-5 w-5 text-primary" />
                Teaching Subjects
              </CardTitle>
              <CardDescription>Subjects linked to your teacher profile.</CardDescription>
            </CardHeader>
            <CardContent>
              {subjects.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {subjects.map((subject) => (
                    <Badge key={subject} variant="secondary">{subject}</Badge>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No subjects assigned yet.</p>
              )}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <School className="h-5 w-5 text-primary" />
              Quick Access
            </CardTitle>
            <CardDescription>Open the key areas connected to your school.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 sm:flex-row">
            {school.slug ? (
              <Link to={`/schools/${school.slug}`} className="w-full sm:w-auto">
                <Button variant="outline" className="w-full">View School Profile</Button>
              </Link>
            ) : null}
            <Link to="/library" className="w-full sm:w-auto">
              <Button className="w-full">Open Library</Button>
            </Link>
          </CardContent>
        </Card>
      </main>

      <Navigation />
    </div>
  );
};

export default TeacherSchoolDashboard;