import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { ArrowLeft, GraduationCap, KeyRound, School, User, BookOpen } from "lucide-react";

const SchoolAccess = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  // Learner fields
  const [schoolCode, setSchoolCode] = useState("");
  const [learnerUid, setLearnerUid] = useState("");
  const [secretCode, setSecretCode] = useState("");

  // Teacher fields
  const [teacherSchoolCode, setTeacherSchoolCode] = useState("");
  const [teacherUid, setTeacherUid] = useState("");
  const [teacherSecretCode, setTeacherSecretCode] = useState("");

  const handleLearnerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolCode.trim() || !learnerUid.trim() || !secretCode.trim()) {
      toast.error("All fields are required");
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("learner-auth", {
        body: {
          action: "login",
          school_code: schoolCode.trim(),
          learner_uid: learnerUid.trim(),
          secret_code: secretCode.trim(),
        },
      });

      if (error || data?.error) {
        throw new Error(data?.error || error?.message || "Login failed");
      }

      if (data?.session) {
        await supabase.auth.setSession({
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        });

        toast.success(`Welcome back, ${data.learner?.full_name || "Learner"}!`);
        navigate("/learner-portal");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to login");
    } finally {
      setLoading(false);
    }
  };

  const handleTeacherLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacherSchoolCode.trim() || !teacherUid.trim() || !teacherSecretCode.trim()) {
      toast.error("All fields are required");
      return;
    }

    setLoading(true);
    try {
      // Find the school
      const { data: school, error: schoolErr } = await supabase
        .from("schools")
        .select("id, school_code, name")
        .eq("school_code", teacherSchoolCode.toUpperCase().trim())
        .single();

      if (schoolErr || !school) {
        throw new Error("School not found. Check your school code.");
      }

      // Find the teacher by teacher_uid
      const { data: teacher, error: teacherErr } = await supabase
        .from("school_teachers")
        .select("*")
        .eq("school_id", school.id)
        .eq("teacher_uid", teacherUid.toUpperCase().trim())
        .single();

      if (teacherErr || !teacher) {
        throw new Error("Teacher ID not found in this school.");
      }

      // Verify secret code
      if ((teacher as any).secret_code !== teacherSecretCode.toUpperCase().trim()) {
        throw new Error("Invalid secret code.");
      }

      if (teacher.status !== "active") {
        throw new Error("Your account has been suspended. Contact your school.");
      }

      // If teacher has email (auto-generated), sign in or create auth account
      const teacherEmail = teacher.email || `teacher_${(teacher as any).teacher_uid?.toLowerCase().replace(/[^a-z0-9]/g, '')}@school_${school.school_code.toLowerCase()}.app`;
      const password = teacherSecretCode.toUpperCase().trim();

      // Try to sign in first
      let { data: signData, error: signErr } = await supabase.auth.signInWithPassword({
        email: teacherEmail,
        password,
      });

      // If sign-in fails, create the auth account via the edge function
      if (signErr) {
        const { data: authResult, error: authErr } = await supabase.functions.invoke("learner-auth", {
          body: {
            action: "teacher_login",
            school_code: teacherSchoolCode.trim(),
            teacher_uid: teacherUid.trim(),
            secret_code: teacherSecretCode.trim(),
          },
        });

        if (authErr || authResult?.error) {
          throw new Error(authResult?.error || authErr?.message || "Login failed");
        }

        if (authResult?.session) {
          await supabase.auth.setSession({
            access_token: authResult.session.access_token,
            refresh_token: authResult.session.refresh_token,
          });
        }
      }

      toast.success(`Welcome, ${teacher.full_name}! Connected to ${school.name}`);
      localStorage.setItem("teacher_active_school", JSON.stringify({
        id: school.id,
        name: school.name,
        school_code: school.school_code,
      }));
      navigate("/school-dashboard");
    } catch (err: any) {
      toast.error(err.message || "Failed to login");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border p-4 shadow-sm">
        <div className="container mx-auto flex items-center gap-3">
          <Link to="/auth">
            <button className="text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 text-sm">
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
          </Link>
          <School className="h-6 w-6 text-primary" />
          <h1 className="font-bold text-foreground text-lg">School Access</h1>
        </div>
      </header>

      <main className="container mx-auto p-4 flex items-center justify-center min-h-[calc(100vh-80px)]">
        <Card className="w-full max-w-md shadow-lg">
          <CardHeader className="text-center pb-4">
            <div className="mx-auto bg-primary/10 w-16 h-16 rounded-full flex items-center justify-center mb-3">
              <School className="h-8 w-8 text-primary" />
            </div>
            <CardTitle className="text-xl">School Portal</CardTitle>
            <CardDescription>
              Access your school as a learner or teacher
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="learner" className="w-full">
              <TabsList className="grid w-full grid-cols-2 mb-4">
                <TabsTrigger value="learner" className="gap-1.5 text-xs">
                  <GraduationCap className="h-3.5 w-3.5" />
                  Learner
                </TabsTrigger>
                <TabsTrigger value="teacher" className="gap-1.5 text-xs">
                  <BookOpen className="h-3.5 w-3.5" />
                  Teacher
                </TabsTrigger>
              </TabsList>

              {/* LEARNER TAB */}
              <TabsContent value="learner">
                <form onSubmit={handleLearnerLogin} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="l-school-code" className="flex items-center gap-1.5 text-sm">
                      <School className="h-3.5 w-3.5 text-muted-foreground" /> School Code
                    </Label>
                    <Input
                      id="l-school-code"
                      placeholder="e.g. SCH001"
                      value={schoolCode}
                      onChange={(e) => setSchoolCode(e.target.value.toUpperCase())}
                      className="font-mono uppercase"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="l-learner-id" className="flex items-center gap-1.5 text-sm">
                      <User className="h-3.5 w-3.5 text-muted-foreground" /> Learner ID
                    </Label>
                    <Input
                      id="l-learner-id"
                      placeholder="e.g. SCH001-0001"
                      value={learnerUid}
                      onChange={(e) => setLearnerUid(e.target.value.toUpperCase())}
                      className="font-mono uppercase"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="l-secret-code" className="flex items-center gap-1.5 text-sm">
                      <KeyRound className="h-3.5 w-3.5 text-muted-foreground" /> Secret Code
                    </Label>
                    <Input
                      id="l-secret-code"
                      type="password"
                      placeholder="Enter your secret code"
                      value={secretCode}
                      onChange={(e) => setSecretCode(e.target.value.toUpperCase())}
                      className="font-mono uppercase"
                      required
                    />
                  </div>

                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading ? "Signing in..." : "Enter as Learner"}
                  </Button>

                  <p className="text-xs text-muted-foreground text-center">
                    Your school admin provides your Learner ID and Secret Code.
                  </p>
                </form>
              </TabsContent>

              {/* TEACHER TAB */}
              <TabsContent value="teacher">
                <form onSubmit={handleTeacherLogin} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="t-school-code" className="flex items-center gap-1.5 text-sm">
                      <School className="h-3.5 w-3.5 text-muted-foreground" /> School Code
                    </Label>
                    <Input
                      id="t-school-code"
                      placeholder="e.g. SCH001"
                      value={teacherSchoolCode}
                      onChange={(e) => setTeacherSchoolCode(e.target.value.toUpperCase())}
                      className="font-mono uppercase"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="t-teacher-id" className="flex items-center gap-1.5 text-sm">
                      <User className="h-3.5 w-3.5 text-muted-foreground" /> Teacher ID
                    </Label>
                    <Input
                      id="t-teacher-id"
                      placeholder="e.g. TCH-SCH001-0001"
                      value={teacherUid}
                      onChange={(e) => setTeacherUid(e.target.value.toUpperCase())}
                      className="font-mono uppercase"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="t-secret-code" className="flex items-center gap-1.5 text-sm">
                      <KeyRound className="h-3.5 w-3.5 text-muted-foreground" /> Secret Code
                    </Label>
                    <Input
                      id="t-secret-code"
                      type="password"
                      placeholder="Enter your secret code"
                      value={teacherSecretCode}
                      onChange={(e) => setTeacherSecretCode(e.target.value.toUpperCase())}
                      className="font-mono uppercase"
                      required
                    />
                  </div>

                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading ? "Signing in..." : "Enter as Teacher"}
                  </Button>

                  <p className="text-xs text-muted-foreground text-center">
                    Your school admin provides your Teacher ID and Secret Code.
                  </p>
                </form>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default SchoolAccess;
