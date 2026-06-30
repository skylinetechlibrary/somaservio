import { useStudioChannel } from "@/hooks/useStudioChannel";
import { SchoolClassesTab } from "@/components/school-owner/SchoolClassesTab";
import { Card } from "@/components/ui/card";

export default function StudioSchoolClasses() {
  const { channel, scopeSchoolId } = useStudioChannel();

  if (channel?.type !== "school" || !scopeSchoolId) {
    return (
      <Card className="p-8 text-center text-sm text-muted-foreground">
        Switch to a school channel to manage classes.
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Classes</h1>
        <p className="text-sm text-muted-foreground">Organise classes and streams for {channel.name}.</p>
      </div>
      <SchoolClassesTab schoolId={scopeSchoolId} />
    </div>
  );
}
