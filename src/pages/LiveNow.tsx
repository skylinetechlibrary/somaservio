import { useNavigationState } from '@/hooks/useNavigationState';
import Seo from "@/components/seo/Seo";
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
import { Badge } from "@/components/ui/badge";
import { Video, Youtube, Radio, ArrowLeft } from "lucide-react";

const LiveNow = () => {
  const navigate = useNavigate();
  const { liveSessions, scheduledSessions, loading } = useLiveSessions();
  const { role } = useUserRole();
  const [selectedClass, setSelectedClass] = useNavigationState("pages/LiveNow.tsx.selectedClass", "all");
  const [selectedSubject, setSelectedSubject] = useNavigationState("pages/LiveNow.tsx.selectedSubject", "all");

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
    <div className="min-h-screen bg-background pb-20">
      <Seo title="Live Lessons Happening Now" description="Join live classes and lessons streamed by teachers and schools on SOMA KONNECT." path="/live-now" />
      <Navigation />
      
      <div className="container mx-auto px-4 py-4 max-w-6xl">
        <Button
          variant="ghost"
          size="sm"
          className="mb-2 -ml-2 gap-1 text-muted-foreground"
          onClick={() => navigate("/")}
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </Button>
        <div className="mb-4">
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-xl font-bold">Live Classes</h1>
            <Badge variant="secondary" className="text-xs">
              {liveSessions.length} live
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            Watch live lessons from teachers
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
            <div className="flex gap-3 overflow-x-auto pb-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-28 w-56 flex-shrink-0 rounded-lg" />
              ))}
            </div>
          </div>
        ) : (
          <>
            {primarySessions.length > 0 && (
              <div className="mb-6">
                <h2 className="text-sm font-semibold mb-3">Primary & Early Years</h2>
                <div className="grid gap-3">
                  {primarySessions.map((session: any) => (
                    <div key={session.id}>
                      <LiveProfileCard
                        teacherName={`${session.teacher?.first_name} ${session.teacher?.last_name}`}
                        avatarUrl={session.teacher?.avatar_url}
                        classLevel={session.class_level.replace("_", " ").toUpperCase()}
                        subject={session.subject}
                        title={session.title}
                        viewerCount={session.viewer_count}
                        onClick={() => navigate(`/join-live/${session.id}`)}
                      />
                      {session.streaming_platform === 'youtube' && (
                        <div className="flex items-center gap-1 mt-1 ml-3">
                          <Youtube className="h-3 w-3 text-red-500" />
                          <span className="text-[10px] text-muted-foreground">YouTube</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {secondarySessions.length > 0 && (
              <div className="mb-6">
                <h2 className="text-sm font-semibold mb-3">Secondary</h2>
                <div className="grid gap-3">
                  {secondarySessions.map((session: any) => (
                    <div key={session.id}>
                      <LiveProfileCard
                        teacherName={`${session.teacher?.first_name} ${session.teacher?.last_name}`}
                        avatarUrl={session.teacher?.avatar_url}
                        classLevel={session.class_level.replace("_", " ").toUpperCase()}
                        subject={session.subject}
                        title={session.title}
                        viewerCount={session.viewer_count}
                        onClick={() => navigate(`/join-live/${session.id}`)}
                      />
                      {session.streaming_platform === 'youtube' && (
                        <div className="flex items-center gap-1 mt-1 ml-3">
                          <Youtube className="h-3 w-3 text-red-500" />
                          <span className="text-[10px] text-muted-foreground">YouTube</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {filteredSessions.length === 0 && (
              <div className="text-center py-12">
                <div className="max-w-sm mx-auto">
                  <div className="bg-muted/50 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
                    <Video className="h-8 w-8 text-muted-foreground" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">No live classes right now</h3>
                  <p className="text-sm text-muted-foreground mb-6">
                    Be the first to start teaching!
                  </p>
                  {role !== "admin" && (
                    <Button
                      onClick={() => navigate("/go-live")}
                      className="bg-red-500 hover:bg-red-600"
                    >
                      <Video className="h-4 w-4 mr-2" />
                      Start Live Class
                    </Button>
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {scheduledSessions.length > 0 && (
          <div className="mt-8">
            <h2 className="text-sm font-semibold mb-3">Upcoming Classes</h2>
            <div className="grid gap-2 md:grid-cols-2">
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
