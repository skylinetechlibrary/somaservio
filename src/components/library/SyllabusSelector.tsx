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

const ALL_SUBJECTS = "__all_subjects__";
const ALL_TERMS = "__all_terms__";

const SyllabusSelector = ({ classLevel, onSelectionChange, requireAll = false, showTopic = true }: SyllabusSelectorProps) => {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("");
  const [selectedTerm, setSelectedTerm] = useState<string>("");
  const [selectedThemeId, setSelectedThemeId] = useState<string>("");
  const [selectedTopicId, setSelectedTopicId] = useState<string>("");

  const isAllSubjects = selectedSubjectId === ALL_SUBJECTS;
  const isAllTerms = selectedTerm === ALL_TERMS;

  const { subjects } = useSyllabusSubjects(classLevel);
  const { themes, hasThemes } = useSyllabusThemes(
    !isAllSubjects && selectedSubjectId ? selectedSubjectId : undefined,
    !isAllTerms && selectedTerm ? selectedTerm : undefined,
  );
  const { topics } = useSyllabusTopics(
    !isAllSubjects && selectedSubjectId ? selectedSubjectId : undefined,
    !isAllTerms && selectedTerm ? selectedTerm : undefined,
    hasThemes ? (selectedThemeId || undefined) : null
  );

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

  useEffect(() => {
    const subject = subjects.find(s => s.id === selectedSubjectId);
    const theme = themes.find(t => t.id === selectedThemeId);
    const topic = topics.find(t => t.id === selectedTopicId);

    onSelectionChange({
      subject: isAllSubjects ? "all" : subject?.name,
      subjectId: isAllSubjects ? undefined : (selectedSubjectId || undefined),
      term: isAllTerms ? "all" : (selectedTerm || undefined),
      theme: theme?.name,
      themeId: selectedThemeId || undefined,
      topic: topic?.name,
      topicId: selectedTopicId || undefined,
    });
  }, [selectedSubjectId, selectedTerm, selectedThemeId, selectedTopicId, subjects, themes, topics, isAllSubjects, isAllTerms]);

  return (
    <div className="space-y-3">
      {/* Subject */}
      <div className="space-y-1">
        <Label className="text-xs">Subject {requireAll && <span className="text-destructive">*</span>}</Label>
        <Select value={selectedSubjectId} onValueChange={setSelectedSubjectId}>
          <SelectTrigger className="h-9 text-xs">
            <SelectValue placeholder="Select subject" />
          </SelectTrigger>
          <SelectContent>
            {subjects.map(s => (
              <SelectItem key={s.id} value={s.id} className="text-xs">{s.name}</SelectItem>
            ))}
            <SelectItem value={ALL_SUBJECTS} className="text-xs font-medium">All Subjects</SelectItem>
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
              <SelectItem value={ALL_TERMS} className="text-xs font-medium">All Terms</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Theme — only when a specific subject AND term are chosen */}
      {!isAllSubjects && !isAllTerms && selectedTerm && hasThemes && (
        <div className="space-y-1">
          <Label className="text-xs">Theme</Label>
          <Select value={selectedThemeId} onValueChange={setSelectedThemeId}>
            <SelectTrigger className="h-9 text-xs">
              <SelectValue placeholder="Select theme" />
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
      {showTopic && !isAllSubjects && !isAllTerms && selectedTerm && (!hasThemes || selectedThemeId) && topics.length > 0 && (
        <div className="space-y-1">
          <Label className="text-xs">Topic {requireAll && <span className="text-destructive">*</span>}</Label>
          <Select value={selectedTopicId} onValueChange={setSelectedTopicId}>
            <SelectTrigger className="h-9 text-xs">
              <SelectValue placeholder="Select topic" />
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
