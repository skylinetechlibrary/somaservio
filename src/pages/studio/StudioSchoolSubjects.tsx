import { useStudioChannel } from "@/hooks/useStudioChannel";
import { SchoolSubjectsTab } from "@/components/school-owner/SchoolSubjectsTab";
import { Card } from "@/components/ui/card";

export default function StudioSchoolSubjects() {
  const { channel, scopeSchoolId } = useStudioChannel();

  if (channel?.type !== "school" || !scopeSchoolId) {
    return (
      <Card className="p-8 text-center text-sm text-muted-foreground">
        Switch to a school channel to manage subjects.
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Subjects</h1>
        <p className="text-sm text-muted-foreground">Manage the subjects offered by {channel.name}.</p>
      </div>
      <SchoolSubjectsTab schoolId={scopeSchoolId} />
    </div>
  );
}
