import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Navigation from "@/components/Navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLiveSessions } from "@/hooks/useLiveSessions";
import { CLASS_OPTIONS, SUBJECTS } from "@/lib/constants";
import { Video } from "lucide-react";

const GoLive = () => {
  const navigate = useNavigate();
  const { startLiveSession } = useLiveSessions();
  const [classLevel, setClassLevel] = useState("");
  const [subject, setSubject] = useState("");
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(false);

  const handleGoLive = async () => {
    if (!classLevel || !subject || !title) {
      return;
    }

    setLoading(true);
    const session = await startLiveSession(classLevel, subject, title);
    setLoading(false);

    if (session) {
      navigate(`/host-live/${session.id}`);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      
      <div className="container mx-auto px-4 py-8 max-w-2xl">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Video className="h-5 w-5 text-red-500" />
              Start Live Class
            </CardTitle>
            <CardDescription>
              Set up your live teaching session and start broadcasting to students
            </CardDescription>
          </CardHeader>
          
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="class">Class Level</Label>
              <Select value={classLevel} onValueChange={setClassLevel}>
                <SelectTrigger id="class">
                  <SelectValue placeholder="Select class" />
                </SelectTrigger>
                <SelectContent>
                  {CLASS_OPTIONS.map((cls) => (
                    <SelectItem key={cls.value} value={cls.value}>
                      {cls.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="subject">Subject</Label>
              <Select value={subject} onValueChange={setSubject}>
                <SelectTrigger id="subject">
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
              <Label htmlFor="title">Lesson Title</Label>
              <Input
                id="title"
                placeholder="e.g., Introduction to Fractions"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <Button
              onClick={handleGoLive}
              disabled={!classLevel || !subject || !title || loading}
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
