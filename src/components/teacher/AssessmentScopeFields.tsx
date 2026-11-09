import { Check, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TERMS } from "@/lib/constants";
import { toggleAll, type NamedOption } from "@/lib/assessment-scope";
import { cn } from "@/lib/utils";

export interface ScopeValue {
  subject: string;
  /** "" = not chosen, "all" = All terms, otherwise term_1/term_2/term_3. */
  term: string;
  theme: string;
  topics: string[];
  customTopic: string;
}

export const emptyScope = (subject = ""): ScopeValue => ({ subject, term: "", theme: "", topics: [], customTopic: "" });

export const termName = (term: string) => TERMS.find((t) => t.id === term)?.name ?? null;

const ALL_TERMS = "all";
const ANY_THEME = "__any";

interface Props {
  value: ScopeValue;
  onChange: (next: ScopeValue) => void;
  subjects: NamedOption[];
  themes: NamedOption[];
  topics: NamedOption[];
  loadingSubjects: boolean;
  loadingTopics: boolean;
}

/**
 * Subject → Term → Theme → Topics fields shared by the assignment and exam
 * forms. Everything after Subject is optional; Topics allow several picks
 * with an All toggle.
 */
export default function AssessmentScopeFields({ value, onChange, subjects, themes, topics, loadingSubjects, loadingTopics }: Props) {
  const set = (patch: Partial<ScopeValue>) => onChange({ ...value, ...patch });
  const topicNames = topics.map((t) => t.name);
  const allSelected = topicNames.length > 0 && topicNames.every((n) => value.topics.includes(n));

  const toggleTopic = (name: string) =>
    set({ topics: value.topics.includes(name) ? value.topics.filter((n) => n !== name) : [...value.topics, name] });

  return (
    <>
      <div className="min-w-0 space-y-1.5 sm:col-span-2">
        <Label>Subject</Label>
        <Select value={value.subject} onValueChange={(v) => set({ subject: v, theme: "", topics: [], customTopic: "" })}>
          <SelectTrigger className="min-w-0" disabled={loadingSubjects && subjects.length === 0}>
            <SelectValue placeholder={loadingSubjects ? "Loading subjects…" : "Choose subject"} />
          </SelectTrigger>
          <SelectContent>
            {subjects.map((s) => <SelectItem key={s.name} value={s.name}>{s.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="min-w-0 space-y-1.5 sm:col-span-2">
        <Label>Term <span className="font-normal text-muted-foreground">(optional)</span></Label>
        <Select value={value.term} onValueChange={(v) => set({ term: v, theme: "", topics: [] })}>
          <SelectTrigger className="min-w-0"><SelectValue placeholder="Choose term" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_TERMS}>All terms</SelectItem>
            {TERMS.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {themes.length > 0 && (
        <div className="min-w-0 space-y-1.5 sm:col-span-6">
          <Label>Theme <span className="font-normal text-muted-foreground">(optional)</span></Label>
          <Select value={value.theme || ANY_THEME} onValueChange={(v) => set({ theme: v === ANY_THEME ? "" : v, topics: [] })}>
            <SelectTrigger className="min-w-0 [&>span]:truncate"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY_THEME}>All themes</SelectItem>
              {themes.map((t) => <SelectItem key={t.name} value={t.name}>{t.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="min-w-0 space-y-1.5 sm:col-span-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label>
            Topics <span className="font-normal text-muted-foreground">(optional{value.topics.length ? ` · ${value.topics.length} selected` : ""})</span>
          </Label>
          {topics.length > 0 && (
            <button
              type="button"
              onClick={() => set({ topics: toggleAll(value.topics, topicNames) })}
              aria-pressed={allSelected}
              className={cn(
                "rounded-full border px-3 py-0.5 text-xs font-medium transition-colors",
                allSelected ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:bg-muted",
              )}
            >
              All
            </button>
          )}
        </div>
        {!value.subject ? (
          <p className="rounded-xl border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">Choose a subject to see its topics.</p>
        ) : loadingTopics ? (
          <p className="flex items-center gap-2 rounded-xl border border-border/60 px-3 py-2 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading topics…
          </p>
        ) : topics.length > 0 ? (
          <div className="flex max-h-44 flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-border/60 p-2" role="group" aria-label="Topics">
            {topics.map((t) => {
              const on = value.topics.includes(t.name);
              return (
                <button
                  key={t.name}
                  type="button"
                  onClick={() => toggleTopic(t.name)}
                  aria-pressed={on}
                  className={cn(
                    "inline-flex max-w-full items-start gap-1 rounded-full border px-2.5 py-1 text-left text-xs leading-snug transition-colors",
                    on ? "border-primary bg-primary/10 text-primary" : "border-border bg-background hover:bg-muted",
                  )}
                >
                  {on && <Check className="mt-0.5 h-3 w-3 shrink-0" />}
                  <span className="min-w-0 break-words">{t.name}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <Input
            value={value.customTopic}
            onChange={(e) => set({ customTopic: e.target.value })}
            placeholder="No listed topics yet — type a topic (e.g. Fractions)"
          />
        )}
      </div>
    </>
  );
}
