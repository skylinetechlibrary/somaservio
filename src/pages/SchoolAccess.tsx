import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { ArrowLeft, GraduationCap, KeyRound, School, User } from "lucide-react";

const SchoolAccess = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const [schoolCode, setSchoolCode] = useState("");
  const [learnerUid, setLearnerUid] = useState("");
  const [secretCode, setSecretCode] = useState("");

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
        localStorage.removeItem("teacher_active_school");
        localStorage.removeItem("teacher_session_context");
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
          <GraduationCap className="h-6 w-6 text-primary" />
          <h1 className="font-bold text-foreground text-lg">Learner Access</h1>
        </div>
      </header>

      <main className="container mx-auto p-4 flex items-center justify-center min-h-[calc(100vh-80px)]">
        <Card className="w-full max-w-md shadow-lg">
          <CardHeader className="text-center pb-4">
            <div className="mx-auto bg-primary/10 w-16 h-16 rounded-full flex items-center justify-center mb-3">
              <GraduationCap className="h-8 w-8 text-primary" />
            </div>
            <CardTitle className="text-xl">Learner Portal</CardTitle>
            <CardDescription>
              Sign in with the credentials your school gave you
            </CardDescription>
          </CardHeader>
          <CardContent>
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

              <div className="rounded-md border bg-muted/40 p-3 text-xs text-muted-foreground text-center">
                Teacher? Teachers now use their own SOMA Konnect account.{" "}
                <Link to="/auth" className="text-primary underline">Sign in here</Link>.
              </div>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default SchoolAccess;
