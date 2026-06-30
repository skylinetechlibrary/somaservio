import { useStudioChannel } from "@/hooks/useStudioChannel";
import { SchoolTeachersTab } from "@/components/school-owner/SchoolTeachersTab";
import { Card } from "@/components/ui/card";

export default function StudioSchoolTeachers() {
  const { channel, scopeSchoolId } = useStudioChannel();

  if (channel?.type !== "school" || !scopeSchoolId) {
    return (
      <Card className="p-8 text-center text-sm text-muted-foreground">
        Switch to a school channel to manage teachers.
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Teachers</h1>
        <p className="text-sm text-muted-foreground">Manage teaching staff for {channel.name}.</p>
      </div>
      <SchoolTeachersTab schoolId={scopeSchoolId} />
    </div>
  );
}
