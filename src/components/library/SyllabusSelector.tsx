import { useState, useEffect } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useSyllabusSubjects, useSyllabusThemes, useSyllabusTopics } from "@/hooks/useSyllabus";
import { TERMS } from "@/lib/constants";

interface SyllabusSelectorProps {
  classLevel: string;
  onSelectionChange: (selection: {
    subject?: string;
    subjectId?: string;
    term?: string;
    theme?: string;
    themeId?: string;
    topic?: string;
    topicId?: string;
  }) => void;
  requireAll?: boolean;
  showTopic?: boolean;
}

const SyllabusSelector = ({ classLevel, onSelectionChange, requireAll = false, showTopic = true }: SyllabusSelectorProps) => {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("");
  const [selectedTerm, setSelectedTerm] = useState<string>("");
  const [selectedThemeId, setSelectedThemeId] = useState<string>("");
  const [selectedTopicId, setSelectedTopicId] = useState<string>("");

  const { subjects, loading: loadingSubjects } = useSyllabusSubjects(classLevel);
  const { themes, loading: loadingThemes, hasThemes } = useSyllabusThemes(selectedSubjectId || undefined, selectedTerm || undefined);
  const { topics, loading: loadingTopics } = useSyllabusTopics(
    selectedSubjectId || undefined,
    selectedTerm || undefined,
    hasThemes ? (selectedThemeId || undefined) : null
  );

  // Reset downstream selections when upstream changes
  useEffect(() => {
    setSelectedSubjectId("");
    setSelectedTerm("");
    setSelectedThemeId("");
    setSelectedTopicId("");
  }, [classLevel]);

  useEffect(() => {
    setSelectedTerm("");
    setSelectedThemeId("");
    setSelectedTopicId("");
  }, [selectedSubjectId]);

  useEffect(() => {
    setSelectedThemeId("");
    setSelectedTopicId("");
  }, [selectedTerm]);

  useEffect(() => {
    setSelectedTopicId("");
  }, [selectedThemeId]);

  // Emit selection changes
  useEffect(() => {
    const subject = subjects.find(s => s.id === selectedSubjectId);
    const theme = themes.find(t => t.id === selectedThemeId);
    const topic = topics.find(t => t.id === selectedTopicId);

    onSelectionChange({
      subject: subject?.name,
      subjectId: selectedSubjectId || undefined,
      term: selectedTerm || undefined,
      theme: theme?.name,
      themeId: selectedThemeId || undefined,
      topic: topic?.name,
      topicId: selectedTopicId || undefined,
    });
  }, [selectedSubjectId, selectedTerm, selectedThemeId, selectedTopicId, subjects, themes, topics]);

  return (
    <div className="space-y-3">
      {/* Subject */}
      <div className="space-y-1">
        <Label className="text-xs">Subject {requireAll && <span className="text-destructive">*</span>}</Label>
        <Select value={selectedSubjectId} onValueChange={setSelectedSubjectId}>
          <SelectTrigger className="h-9 text-xs">
            <SelectValue placeholder={loadingSubjects ? "Loading..." : "Select subject"} />
          </SelectTrigger>
          <SelectContent>
            {subjects.map(s => (
              <SelectItem key={s.id} value={s.id} className="text-xs">{s.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Term */}
      {selectedSubjectId && (
        <div className="space-y-1">
          <Label className="text-xs">Term {requireAll && <span className="text-destructive">*</span>}</Label>
          <Select value={selectedTerm} onValueChange={setSelectedTerm}>
            <SelectTrigger className="h-9 text-xs">
              <SelectValue placeholder="Select term" />
            </SelectTrigger>
            <SelectContent>
              {TERMS.map(t => (
                <SelectItem key={t.id} value={t.id} className="text-xs">{t.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Theme (only if themes exist) */}
      {selectedTerm && hasThemes && (
        <div className="space-y-1">
          <Label className="text-xs">Theme</Label>
          <Select value={selectedThemeId} onValueChange={setSelectedThemeId}>
            <SelectTrigger className="h-9 text-xs">
              <SelectValue placeholder={loadingThemes ? "Loading..." : "Select theme"} />
            </SelectTrigger>
            <SelectContent>
              {themes.map(t => (
                <SelectItem key={t.id} value={t.id} className="text-xs">{t.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Topic */}
      {showTopic && selectedTerm && (!hasThemes || selectedThemeId) && topics.length > 0 && (
        <div className="space-y-1">
          <Label className="text-xs">Topic {requireAll && <span className="text-destructive">*</span>}</Label>
          <Select value={selectedTopicId} onValueChange={setSelectedTopicId}>
            <SelectTrigger className="h-9 text-xs">
              <SelectValue placeholder={loadingTopics ? "Loading..." : "Select topic"} />
            </SelectTrigger>
            <SelectContent>
              {topics.map(t => (
                <SelectItem key={t.id} value={t.id} className="text-xs">{t.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
    </div>
  );
};

export default SyllabusSelector;
