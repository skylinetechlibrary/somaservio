import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Navigation from "@/components/Navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CLASS_LEVELS, SUBJECTS } from "@/lib/constants";
import { Video, Youtube, Radio, AlertCircle, Loader2, ArrowLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useSchoolApprovalGate } from "@/components/schools/SchoolApprovalGate";
import LoadingScreen from "@/components/LoadingScreen";

interface GoLiveProps {
  /** Render as a form only (inside a portal dialog), without page chrome. */
  embedded?: boolean;
  /** Called once the teacher starts or resumes a session from the embedded form. */
  onDone?: () => void;
  /** School the session is hosted for, when started from a school workspace. */
  schoolId?: string | null;
  /** Where the host studio lives; defaults to the public host page. */
  hostPath?: (sessionId: string) => string;
}

const GoLive = ({ embedded = false, onDone, schoolId = null, hostPath = (id) => `/host-live/${id}` }: GoLiveProps = {}) => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { isBlocked, requireApproval, dialog: approvalDialog } = useSchoolApprovalGate();
  const [classLevel, setClassLevel] = useState("");
  const [subject, setSubject] = useState("");
  const [title, setTitle] = useState("");
  const [platform, setPlatform] = useState<"youtube" | "agora">("youtube");
  const [youtubeVideoId, setYoutubeVideoId] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkingExisting, setCheckingExisting] = useState(true);
  const [existingSession, setExistingSession] = useState<any>(null);

  // Check for existing active session on mount
  useEffect(() => {
    const checkExistingSession = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          setCheckingExisting(false);
          return;
        }

        const { data: activeSession } = await supabase
          .from("live_sessions")
          .select("*")
          .eq("teacher_id", user.id)
          .eq("is_active", true)
          .is("ended_at", null)
          .maybeSingle();

        if (activeSession) {
          setExistingSession(activeSession);
        }
      } catch (error) {
        console.error("Error checking existing session:", error);
      } finally {
        setCheckingExisting(false);
      }
    };

    checkExistingSession();
  }, []);

  const extractYoutubeId = (input: string): string => {
    if (!input) return '';
    if (/^[a-zA-Z0-9_-]{11}$/.test(input)) return input;
    const patterns = [
      /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/live\/)([a-zA-Z0-9_-]{11})/,
      /youtube\.com\/watch\?.*v=([a-zA-Z0-9_-]{11})/,
    ];
    for (const pattern of patterns) {
      const match = input.match(pattern);
      if (match) return match[1];
    }
    return input;
  };

  const handleResumeSession = () => {
    if (existingSession) {
      navigate(hostPath(existingSession.id));
      onDone?.();
    }
  };

  const handleEndExistingSession = async () => {
    if (!existingSession) return;

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        throw new Error("Not authenticated");
      }

      const { error } = await supabase.functions.invoke("end-live-session", {
        body: { sessionId: existingSession.id },
      });

      if (error) throw error;

      setExistingSession(null);
      toast({
        title: "Session ended",
        description: "You can now start a new live session",
      });
    } catch (error) {
      console.error("Error ending session:", error);
      toast({
        title: "Error",
        description: "Failed to end the existing session",
        variant: "destructive",
      });
    }
  };

  const handleGoLive = async () => {
    if (!requireApproval()) return;


    if (!classLevel || !subject || !title) {
      toast({
        title: "Missing fields",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    if (platform === "youtube" && !youtubeVideoId) {
      toast({
        title: "Missing YouTube URL",
        description: "Please enter your YouTube Live URL or Video ID",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      // Double-check no active session exists
      const { data: activeCheck } = await supabase
        .from("live_sessions")
        .select("id")
        .eq("teacher_id", user.id)
        .eq("is_active", true)
        .is("ended_at", null)
        .maybeSingle();

      if (activeCheck) {
        toast({
          title: "Active session exists",
          description: "You already have an active live session. End it first.",
          variant: "destructive",
        });
        setExistingSession(activeCheck);
        setLoading(false);
        return;
      }

      // Ensure user has a profile
      const { data: existingProfile } = await supabase
        .from("profiles")
        .select("id")
        .eq("id", user.id)
        .single();

      if (!existingProfile) {
        await supabase.from("profiles").insert({
          id: user.id,
          first_name: user.user_metadata?.first_name || "User",
          last_name: user.user_metadata?.last_name || "",
          email: user.email,
        });
      }

      const shortId = user.id.substring(0, 8);
      const timestamp = Date.now().toString(36);
      const roomName = `s${shortId}${timestamp}`;

      const sessionData: any = {
        teacher_id: user.id,
        class_level: classLevel,
        subject: subject,
        title: title,
        room_name: roomName,
        streaming_platform: platform,
        is_active: true,
      };
      if (schoolId) sessionData.school_id = schoolId;

      if (platform === "youtube") {
        sessionData.youtube_video_id = extractYoutubeId(youtubeVideoId);
      }

      const { data, error } = await supabase
        .from("live_sessions")
        .insert(sessionData)
        .select()
        .single();

      if (error) throw error;

      toast({
        title: "Live session started!",
        description: "Students can now join your class",
      });

      navigate(hostPath(data.id));
      onDone?.();
    } catch (error) {
      console.error("Error starting live session:", error);
      toast({
        title: "Error",
        description: "Failed to start live session",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  if (checkingExisting) {
    return embedded ? (
      <div className="flex justify-center p-8 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /></div>
    ) : (
      <LoadingScreen />
    );
  }

  if (isBlocked) {
    return (
      <div className={embedded ? "flex justify-center p-2" : "min-h-screen bg-background flex items-center justify-center px-4"}>
        {approvalDialog}
        <Alert className="max-w-md border-amber-500/50 bg-amber-500/5">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription className="ml-2">
            <p className="font-medium mb-1">School Approval Required</p>
            <p className="text-sm text-muted-foreground mb-3">
              Live sessions unlock after your school is approved by an administrator.
            </p>
            <Button size="sm" onClick={() => navigate("/school-dashboard")}>View My School</Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className={embedded ? "" : "min-h-screen bg-background pb-20"}>
      {approvalDialog}
      {!embedded && <Navigation />}

      <div className={embedded ? "" : "container mx-auto px-4 py-6 max-w-lg"}>
        {!embedded && (
          <Button
            variant="ghost"
            size="sm"
            className="mb-3 -ml-2 gap-1 text-muted-foreground"
            onClick={() => navigate("/live-now")}
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
        )}

        {existingSession && (
          <Alert className="mb-4 border-destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription className="ml-2">
              <p className="font-medium mb-2">You have an active live session</p>
              <p className="text-sm text-muted-foreground mb-3">
                "{existingSession.title}" - {existingSession.subject}
              </p>
              <div className="flex gap-2">
                <Button size="sm" onClick={handleResumeSession}>
                  Resume Session
                </Button>
                <Button size="sm" variant="destructive" onClick={handleEndExistingSession}>
                  End Session
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        )}

        <Card className={`${existingSession ? "opacity-50 pointer-events-none" : ""} ${embedded ? "border-0 shadow-none" : ""}`}>
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Video className="h-5 w-5 text-red-500" />
              Start Live Class
            </CardTitle>
            <CardDescription className="text-sm">
              Set up your live teaching session
            </CardDescription>
          </CardHeader>
          
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label className="text-sm">Streaming Platform</Label>
              <RadioGroup 
                value={platform} 
                onValueChange={(v) => setPlatform(v as "youtube" | "agora")}
                className="flex gap-4"
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="youtube" id="youtube" />
                  <Label htmlFor="youtube" className="flex items-center gap-1 cursor-pointer text-sm">
                    <Youtube className="h-4 w-4 text-red-500" />
                    YouTube Live
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="agora" id="agora" />
                  <Label htmlFor="agora" className="flex items-center gap-1 cursor-pointer text-sm">
                    <Radio className="h-4 w-4 text-primary" />
                    In-App (Agora)
                  </Label>
                </div>
              </RadioGroup>
            </div>

            {platform === "youtube" && (
              <div className="space-y-2">
                <Label htmlFor="youtubeUrl" className="text-sm">YouTube Live URL</Label>
                <Input
                  id="youtubeUrl"
                  placeholder="e.g., https://youtube.com/live/abc123..."
                  value={youtubeVideoId}
                  onChange={(e) => setYoutubeVideoId(e.target.value)}
                  className="h-9"
                />
                <p className="text-xs text-muted-foreground">
                  Paste your YouTube Live URL or Video ID
                </p>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="class" className="text-sm">Class Level</Label>
              <Select value={classLevel} onValueChange={setClassLevel}>
                <SelectTrigger id="class" className="h-9">
                  <SelectValue placeholder="Select class" />
                </SelectTrigger>
                <SelectContent>
                  {CLASS_LEVELS.map((cls) => (
                    <SelectItem key={cls.id} value={cls.id}>
                      {cls.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="subject" className="text-sm">Subject</Label>
              <Select value={subject} onValueChange={setSubject}>
                <SelectTrigger id="subject" className="h-9">
                  <SelectValue placeholder="Select subject" />
                </SelectTrigger>
                <SelectContent>
                  {SUBJECTS.map((subj) => (
                    <SelectItem key={subj} value={subj}>
                      {subj}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="title" className="text-sm">Lesson Title</Label>
              <Input
                id="title"
                placeholder="e.g., Introduction to Fractions"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="h-9"
              />
            </div>

            <Button
              onClick={handleGoLive}
              disabled={!classLevel || !subject || !title || loading || (platform === "youtube" && !youtubeVideoId) || !!existingSession}
              className="w-full bg-red-500 hover:bg-red-600"
              size="lg"
            >
              {loading ? "Starting..." : "Go Live"}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default GoLive;
