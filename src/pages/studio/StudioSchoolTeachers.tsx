import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useStudioChannel } from "@/hooks/useStudioChannel";
import { SchoolTeachersTab } from "@/components/school-owner/SchoolTeachersTab";
import { Card } from "@/components/ui/card";

export default function StudioSchoolTeachers() {
  const { channel, scopeSchoolId } = useStudioChannel();

  const { data: school } = useQuery({
    queryKey: ["studio-school-meta", scopeSchoolId],
    enabled: !!scopeSchoolId,
    queryFn: async () => {
      const { data } = await supabase.from("schools").select("category").eq("id", scopeSchoolId!).maybeSingle();
      return data;
    },
  });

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
      <SchoolTeachersTab schoolId={scopeSchoolId} schoolCategory={(school?.category as string) ?? "mixed"} />
    </div>
  );
}
