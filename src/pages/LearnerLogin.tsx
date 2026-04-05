import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { ArrowLeft, GraduationCap, KeyRound, School, User } from "lucide-react";
import { Link } from "react-router-dom";

const LearnerLogin = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [schoolCode, setSchoolCode] = useState("");
  const [learnerUid, setLearnerUid] = useState("");
  const [secretCode, setSecretCode] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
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
        // Set the session in Supabase client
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
          <h1 className="font-bold text-foreground text-lg">Learner Login</h1>
        </div>
      </header>

      <main className="container mx-auto p-6 flex items-center justify-center min-h-[calc(100vh-80px)]">
        <Card className="w-full max-w-md shadow-lg">
          <CardHeader className="text-center">
            <div className="mx-auto bg-primary/10 w-16 h-16 rounded-full flex items-center justify-center mb-3">
              <GraduationCap className="h-8 w-8 text-primary" />
            </div>
            <CardTitle className="text-xl">Learner Portal</CardTitle>
            <CardDescription>
              Enter your school code, learner ID, and secret code to access your learning portal
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="school-code" className="flex items-center gap-1.5">
                  <School className="h-3.5 w-3.5" /> School Code
                </Label>
                <Input
                  id="school-code"
                  placeholder="e.g. SCH001"
                  value={schoolCode}
                  onChange={(e) => setSchoolCode(e.target.value.toUpperCase())}
                  className="font-mono uppercase"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="learner-id" className="flex items-center gap-1.5">
                  <User className="h-3.5 w-3.5" /> Learner ID
                </Label>
                <Input
                  id="learner-id"
                  placeholder="e.g. SCH001-0001"
                  value={learnerUid}
                  onChange={(e) => setLearnerUid(e.target.value.toUpperCase())}
                  className="font-mono uppercase"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="secret-code" className="flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5" /> Secret Code
                </Label>
                <Input
                  id="secret-code"
                  type="password"
                  placeholder="Enter your secret code"
                  value={secretCode}
                  onChange={(e) => setSecretCode(e.target.value.toUpperCase())}
                  className="font-mono uppercase"
                  required
                />
              </div>

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Signing in..." : "Login to Portal"}
              </Button>
            </form>

            <p className="text-xs text-muted-foreground text-center mt-4">
              Your credentials are provided by your school administrator. Contact your school if you need help.
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default LearnerLogin;
