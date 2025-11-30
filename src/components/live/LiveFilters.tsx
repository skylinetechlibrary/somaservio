import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CLASS_OPTIONS, SUBJECTS } from "@/lib/constants";

interface LiveFiltersProps {
  selectedClass: string;
  selectedSubject: string;
  onClassChange: (value: string) => void;
  onSubjectChange: (value: string) => void;
}

export const LiveFilters = ({
  selectedClass,
  selectedSubject,
  onClassChange,
  onSubjectChange,
}: LiveFiltersProps) => {
  return (
    <div className="flex gap-3 mb-6 overflow-x-auto pb-2">
      <Select value={selectedClass} onValueChange={onClassChange}>
        <SelectTrigger className="w-40">
          <SelectValue placeholder="All Classes" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Classes</SelectItem>
          {CLASS_OPTIONS.map((cls) => (
            <SelectItem key={cls.value} value={cls.value}>
              {cls.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={selectedSubject} onValueChange={onSubjectChange}>
        <SelectTrigger className="w-40">
          <SelectValue placeholder="All Subjects" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Subjects</SelectItem>
          {SUBJECTS.map((subject) => (
            <SelectItem key={subject} value={subject}>
              {subject}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
};
