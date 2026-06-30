import { useStudioChannel } from "@/hooks/useStudioChannel";
import { SchoolUpdatesTab } from "@/components/school-owner/SchoolUpdatesTab";
import { Card } from "@/components/ui/card";

export default function StudioAnnouncements() {
  const { channel, scopeSchoolId } = useStudioChannel();

  if (!scopeSchoolId) {
    return (
      <Card className="p-8 text-center text-sm text-muted-foreground">
        Announcements are scoped to a school. Switch to a school or teacher channel.
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Announcements</h1>
        <p className="text-sm text-muted-foreground">Publish news, events and academic updates for {channel?.name}.</p>
      </div>
      <SchoolUpdatesTab schoolId={scopeSchoolId} />
    </div>
  );
}
