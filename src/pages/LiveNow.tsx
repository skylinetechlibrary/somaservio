import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Navigation from "@/components/Navigation";
import { FloatingGoLiveButton } from "@/components/live/FloatingGoLiveButton";
import { LiveProfileCard } from "@/components/live/LiveProfileCard";
import { LiveFilters } from "@/components/live/LiveFilters";
import { ScheduledSessionCard } from "@/components/live/ScheduledSessionCard";
import { useLiveSessions } from "@/hooks/useLiveSessions";
import { Skeleton } from "@/components/ui/skeleton";
import { useUserRole } from "@/hooks/useUserRole";
import { Button } from "@/components/ui/button";
import { Video } from "lucide-react";

const LiveNow = () => {
  const navigate = useNavigate();
  const { liveSessions, scheduledSessions, loading } = useLiveSessions();
  const { role } = useUserRole();
  const [selectedClass, setSelectedClass] = useState("all");
  const [selectedSubject, setSelectedSubject] = useState("all");

  const filteredSessions = liveSessions.filter((session) => {
    if (selectedClass !== "all" && session.class_level !== selectedClass) return false;
    if (selectedSubject !== "all" && session.subject !== selectedSubject) return false;
    return true;
  });

  const primarySessions = filteredSessions.filter((s) => 
    s.class_level.includes("primary") || 
    s.class_level.includes("baby") || 
    s.class_level.includes("middle") || 
    s.class_level.includes("top")
  );
  
  const secondarySessions = filteredSessions.filter((s) => 
    s.class_level.includes("senior")
  );

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      
      <div className="container mx-auto px-4 py-6 max-w-6xl">
        <div className="mb-6">
          <h1 className="text-2xl font-bold mb-2">Live Classes</h1>
          <p className="text-sm text-muted-foreground">
            {liveSessions.length} teacher{liveSessions.length !== 1 ? "s" : ""} live now
          </p>
        </div>

        <LiveFilters
          selectedClass={selectedClass}
          selectedSubject={selectedSubject}
          onClassChange={setSelectedClass}
          onSubjectChange={setSelectedSubject}
        />

        {loading ? (
          <div className="space-y-6">
            <div className="flex gap-4 overflow-x-auto pb-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-32 w-64 flex-shrink-0" />
              ))}
            </div>
          </div>
        ) : (
          <>
            {primarySessions.length > 0 && (
              <div className="mb-8">
                <h2 className="text-lg font-semibold mb-4">Primary & Early Years</h2>
                <div className="flex gap-4 overflow-x-auto pb-4">
                  {primarySessions.map((session) => (
                    <LiveProfileCard
                      key={session.id}
                      teacherName={`${session.teacher?.first_name} ${session.teacher?.last_name}`}
                      avatarUrl={session.teacher?.avatar_url}
                      classLevel={session.class_level.replace("_", " ").toUpperCase()}
                      subject={session.subject}
                      title={session.title}
                      viewerCount={session.viewer_count}
                      onClick={() => navigate(`/join-live/${session.id}`)}
                    />
                  ))}
                </div>
              </div>
            )}

            {secondarySessions.length > 0 && (
              <div className="mb-8">
                <h2 className="text-lg font-semibold mb-4">Secondary</h2>
                <div className="flex gap-4 overflow-x-auto pb-4">
                  {secondarySessions.map((session) => (
                    <LiveProfileCard
                      key={session.id}
                      teacherName={`${session.teacher?.first_name} ${session.teacher?.last_name}`}
                      avatarUrl={session.teacher?.avatar_url}
                      classLevel={session.class_level.replace("_", " ").toUpperCase()}
                      subject={session.subject}
                      title={session.title}
                      viewerCount={session.viewer_count}
                      onClick={() => navigate(`/join-live/${session.id}`)}
                    />
                  ))}
                </div>
              </div>
            )}

            {filteredSessions.length === 0 && (
              <div className="text-center py-16">
                <div className="max-w-md mx-auto">
                  <div className="bg-muted/50 rounded-full w-20 h-20 flex items-center justify-center mx-auto mb-6">
                    <Video className="h-10 w-10 text-muted-foreground" />
                  </div>
                  <h3 className="text-xl font-semibold mb-2">No live classes right now</h3>
                  <p className="text-muted-foreground mb-8">
                    Be the first to start teaching! Share your knowledge with students.
                  </p>
                  {role !== "admin" && (
                    <Button
                      onClick={() => navigate("/go-live")}
                      size="lg"
                      className="bg-red-500 hover:bg-red-600"
                    >
                      <Video className="h-5 w-5 mr-2" />
                      Start Live Class
                    </Button>
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {scheduledSessions.length > 0 && (
          <div className="mt-12">
            <h2 className="text-lg font-semibold mb-4">Upcoming Classes</h2>
            <div className="grid gap-3 md:grid-cols-2">
              {scheduledSessions.map((session) => (
                <ScheduledSessionCard
                  key={session.id}
                  teacherName={`${session.teacher?.first_name} ${session.teacher?.last_name}`}
                  avatarUrl={session.teacher?.avatar_url}
                  classLevel={session.class_level.replace("_", " ").toUpperCase()}
                  subject={session.subject}
                  title={session.title}
                  description={session.description}
                  scheduledFor={session.scheduled_for}
                  duration={session.duration_minutes}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {role !== "admin" && <FloatingGoLiveButton />}
    </div>
  );
};

export default LiveNow;
