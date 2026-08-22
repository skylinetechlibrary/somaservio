import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Save, School } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { CLASS_LEVELS_BY_EDUCATION } from "@/lib/constants";
import { supabase } from "@/integrations/supabase/client";
import { useLearnerContext } from "@/hooks/useLearnerContext";
import { PageHeading, SectionCard } from "@/components/learner/shared";

const ALL_CLASSES = ["early_years", "primary", "secondary"].flatMap(
  (level) => (CLASS_LEVELS_BY_EDUCATION as any)[level] ?? [],
) as Array<{ id: string; name: string }>;

const LearnerSettings = () => {
  const navigate = useNavigate();
  const { enrollment, enrollments, activeSchoolId, setActiveSchoolId, preferences, savePreferences, subjects } = useLearnerContext();
  const [classIds, setClassIds] = useState<string[]>(preferences.additional_class_ids);
  const [subjectList, setSubjectList] = useState<string[]>(preferences.additional_subjects);
  const [newSubject, setNewSubject] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setClassIds(preferences.additional_class_ids);
    setSubjectList(preferences.additional_subjects);
  }, [preferences]);

  const toggleClass = (id: string) =>
    setClassIds((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]));

  const toggleSubject = (name: string) =>
    setSubjectList((prev) => (prev.includes(name) ? prev.filter((s) => s !== name) : [...prev, name]));

  const save = async () => {
    setSaving(true);
    try {
      await savePreferences({ additional_class_ids: classIds, additional_subjects: subjectList });
      toast.success("Preferences saved");
    } catch {
      toast.error("Could not save preferences");
    } finally {
      setSaving(false);
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    navigate("/auth", { replace: true });
  };

  return (
    <div className="space-y-4">
      <PageHeading
        title="Settings"
        subtitle="Personalise the content you see"
        action={<Button onClick={save} disabled={saving} className="rounded-full"><Save className="mr-1 h-4 w-4" />{saving ? "Saving…" : "Save"}</Button>}
      />

      <SectionCard title="My enrollment">
        <div className="space-y-2 text-sm">
          <p><span className="text-muted-foreground">Name:</span> {enrollment?.full_name || "—"}</p>
          <p><span className="text-muted-foreground">Learner ID:</span> {enrollment?.learner_uid || "—"}</p>
          <p><span className="text-muted-foreground">School:</span> {enrollment?.school?.name || "—"}</p>
          <p><span className="text-muted-foreground">Class:</span> {[enrollment?.class_name, enrollment?.stream].filter(Boolean).join(" • ") || "—"}</p>
        </div>
      </SectionCard>

      {enrollments.length > 1 && (
        <SectionCard title="Active school">
          <div className="grid gap-2 sm:grid-cols-2">
            {enrollments.map((e) => (
              <button
                key={e.id}
                onClick={() => setActiveSchoolId(e.school_id)}
                className={`flex items-center gap-2 rounded-xl border p-3 text-left transition-colors ${
                  e.school_id === activeSchoolId ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"
                }`}
              >
                <School className="h-4 w-4 shrink-0 text-primary" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{e.school?.name}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">{[e.class_name, e.stream].filter(Boolean).join(" • ")}</span>
                </span>
                {e.school_id === activeSchoolId && <Check className="h-4 w-4 text-primary" />}
              </button>
            ))}
          </div>
        </SectionCard>
      )}

      <SectionCard title="Additional classes" >
        <p className="mb-3 text-xs text-muted-foreground">
          Recommendations from the public library will also include these classes. This does not change your school enrollment.
        </p>
        <div className="flex flex-wrap gap-2">
          {ALL_CLASSES.map((c) => (
            <button key={c.id} onClick={() => toggleClass(c.id)}>
              <Badge variant={classIds.includes(c.id) ? "default" : "outline"} className="cursor-pointer text-xs">
                {c.name}
              </Badge>
            </button>
          ))}
        </div>
      </SectionCard>

      <SectionCard title="Additional subjects">
        <div className="mb-3 flex flex-wrap gap-2">
          {subjects.map((s) => (
            <button key={s.id} onClick={() => toggleSubject(s.name)}>
              <Badge variant={subjectList.includes(s.name) ? "default" : "outline"} className="cursor-pointer text-xs">{s.name}</Badge>
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <div className="flex-1">
            <Label htmlFor="new-subject" className="sr-only">Add subject</Label>
            <Input
              id="new-subject"
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              placeholder="Add another subject (e.g. Fine Art)"
              className="rounded-xl"
            />
          </div>
          <Button
            variant="outline"
            className="rounded-xl"
            onClick={() => {
              const v = newSubject.trim();
              if (!v) return;
              if (!subjectList.includes(v)) setSubjectList((prev) => [...prev, v]);
              setNewSubject("");
            }}
          >
            Add
          </Button>
        </div>
        {subjectList.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {subjectList.map((s) => (
              <Badge key={s} variant="secondary" className="cursor-pointer text-xs" onClick={() => toggleSubject(s)}>
                {s} ✕
              </Badge>
            ))}
          </div>
        )}
      </SectionCard>

      <SectionCard title="Account">
        <Button variant="outline" className="rounded-xl" onClick={signOut}>Sign out</Button>
      </SectionCard>
    </div>
  );
};

export default LearnerSettings;
