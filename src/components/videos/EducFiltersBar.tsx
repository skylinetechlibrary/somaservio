import { useEffect, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CLASS_LEVELS_BY_EDUCATION, SUBJECTS_BY_CLASS, TERMS } from "@/lib/constants";
import type { ClassLevel, EducationLevel } from "@/lib/constants";
import { supabase } from "@/integrations/supabase/client";
import { useSyllabusTopics, useSyllabusSubjects } from "@/hooks/useSyllabus";

export interface EducFilters {
  search: string;
  level: EducationLevel | null;
  class: string;
  subject: string;
  term: string;
  topic: string;
}

interface Props {
  filters: EducFilters;
  onChange: (next: EducFilters) => void;
  count?: number;
}

const EducFiltersBar = ({ filters, onChange, count }: Props) => {
  const [userLevel, setUserLevel] = useState<EducationLevel | null>(filters.level);

  useEffect(() => {
    if (filters.level) return;
    (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("education_level")
            .eq("id", session.user.id)
            .single();
          const lvl = (profile?.education_level as EducationLevel) || ("primary" as EducationLevel);
          setUserLevel(lvl);
          onChange({ ...filters, level: lvl });
          return;
        }
      } catch {}
      const lvl = "primary" as EducationLevel;
      setUserLevel(lvl);
      onChange({ ...filters, level: lvl });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const classOptions = useMemo(() => userLevel ? (CLASS_LEVELS_BY_EDUCATION[userLevel] || []) : [], [userLevel]);
  const subjectOptions = useMemo(() => filters.class === "all" ? [] : (SUBJECTS_BY_CLASS[filters.class as ClassLevel] || []), [filters.class]);

  const { subjects: syllabusSubjects } = useSyllabusSubjects(filters.class !== "all" ? filters.class : undefined);
  const matchedSubjectId = useMemo(() => {
    if (filters.subject === "all") return undefined;
    return syllabusSubjects.find(s => s.name === filters.subject)?.id;
  }, [filters.subject, syllabusSubjects]);
  const { topics: syllabusTopics } = useSyllabusTopics(
    matchedSubjectId,
    filters.term !== "all" ? filters.term : undefined,
    undefined,
  );

  const set = (patch: Partial<EducFilters>) => onChange({ ...filters, ...patch });

  const hasActive = filters.class !== "all" || filters.subject !== "all" || filters.term !== "all" || filters.topic !== "all" || !!filters.search.trim();

  return (
    <div className="px-3 pt-2 pb-2 space-y-2 border-b bg-background/95 backdrop-blur-sm">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search lessons, topics, teachers..."
          value={filters.search}
          onChange={(e) => set({ search: e.target.value })}
          className="pl-9 h-8 text-sm"
        />
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-0.5 scrollbar-hide">
        <Select value={filters.class} onValueChange={(v) => set({ class: v, subject: "all", term: "all", topic: "all" })}>
          <SelectTrigger className="h-7 text-[11px] min-w-[80px] w-auto flex-shrink-0"><SelectValue placeholder="Class" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Classes</SelectItem>
            {classOptions.map((cls) => <SelectItem key={cls.id} value={cls.id}>{cls.name}</SelectItem>)}
          </SelectContent>
        </Select>

        <Select value={filters.subject} onValueChange={(v) => set({ subject: v, term: "all", topic: "all" })} disabled={filters.class === "all"}>
          <SelectTrigger className="h-7 text-[11px] min-w-[80px] w-auto flex-shrink-0"><SelectValue placeholder="Subject" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Subjects</SelectItem>
            {subjectOptions.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>

        <Select value={filters.term} onValueChange={(v) => set({ term: v, topic: "all" })}>
          <SelectTrigger className="h-7 text-[11px] min-w-[70px] w-auto flex-shrink-0"><SelectValue placeholder="Term" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Terms</SelectItem>
            {TERMS.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
          </SelectContent>
        </Select>

        <Select value={filters.topic} onValueChange={(v) => set({ topic: v })} disabled={filters.subject === "all" || filters.term === "all" || syllabusTopics.length === 0}>
          <SelectTrigger className="h-7 text-[11px] min-w-[75px] w-auto flex-shrink-0"><SelectValue placeholder="Topic" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Topics</SelectItem>
            {syllabusTopics.map((t) => <SelectItem key={t.id} value={t.name}>{t.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {hasActive && (
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-muted-foreground">{count ?? 0} lesson{(count ?? 0) !== 1 ? "s" : ""} found</span>
          <button
            onClick={() => set({ search: "", class: "all", subject: "all", term: "all", topic: "all" })}
            className="text-[10px] text-primary flex items-center gap-1"
          >
            <X className="h-3 w-3" /> Clear
          </button>
        </div>
      )}
    </div>
  );
};

export default EducFiltersBar;
