import { useMemo, useState } from 'react';
import { Pencil, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { classStreams } from '@/lib/school-assignments';
import {
  assignmentLabel,
  removeAssignment,
  subjectTakenBy,
  upsertAssignment,
  type OtherTeacherAssignments,
  type TeacherClassAssignment,
} from '@/lib/teacher-class-assignments';
import type { SchoolClassRow, SchoolSubjectRow } from '@/hooks/useSchoolClassOptions';

interface Props {
  classes: SchoolClassRow[];
  subjects: SchoolSubjectRow[];
  /** Other teachers' assignments (already excluding this teacher). */
  others: OtherTeacherAssignments[];
  value: TeacherClassAssignment[];
  onChange: (next: TeacherClassAssignment[]) => void;
}

/**
 * Assigns a teacher one class at a time: pick a class, then the streams and subjects taught there,
 * and save that class before adding another. Subjects another teacher already covers are greyed out.
 */
export const TeacherClassAssignmentsEditor = ({ classes, subjects, others, value, onChange }: Props) => {
  const [classId, setClassId] = useState('');
  const [streams, setStreams] = useState<string[]>([]);
  const [subjectIds, setSubjectIds] = useState<string[]>([]);
  const [editing, setEditing] = useState(false);

  const cls = classes.find((c) => c.id === classId);
  const clsStreams = classStreams(cls);
  const clsSubjects = useMemo(() => {
    const ids = cls?.subject_ids ?? [];
    return subjects.filter((s) => ids.includes(s.id));
  }, [cls, subjects]);

  const className = (id: string, fallback?: string) => classes.find((c) => c.id === id)?.name ?? fallback ?? 'Class';
  const subjectName = (id: string) => subjects.find((s) => s.id === id)?.name;

  const reset = () => { setClassId(''); setStreams([]); setSubjectIds([]); setEditing(false); };

  const pickClass = (id: string) => {
    const existing = value.find((a) => a.class_id === id);
    setClassId(id);
    setStreams(existing?.streams ?? []);
    setSubjectIds(existing?.subject_ids ?? []);
    setEditing(!!existing);
  };

  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const saveClass = () => {
    if (!cls) return;
    if (clsSubjects.length > 0 && subjectIds.length === 0) {
      toast.error(`Choose at least one subject for ${cls.name}`);
      return;
    }
    const clash = subjectIds
      .map((sid) => ({ sid, who: subjectTakenBy(cls.id, sid, streams, others) }))
      .find((x) => x.who);
    if (clash) {
      toast.error(`${subjectName(clash.sid) ?? 'That subject'} in ${cls.name} is already taught by ${clash.who}. Choose another subject or stream.`);
      return;
    }
    onChange(upsertAssignment(value, {
      class_id: cls.id,
      class_name: cls.name,
      streams: clsStreams.filter((s) => streams.includes(s)),
      subject_ids: subjectIds,
      subjects: subjectIds.map((id) => subjectName(id)).filter((n): n is string => !!n),
    }));
    reset();
  };

  return (
    <div className="space-y-3">
      <div>
        <Label>Classes taught</Label>
        {value.length === 0 ? (
          <p className="mt-1 text-xs text-muted-foreground">No classes assigned yet. Add one class at a time below.</p>
        ) : (
          <div className="mt-1 space-y-1.5">
            {value.map((a) => (
              <div key={a.class_id} className="flex items-start gap-2 rounded-md border border-border p-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{assignmentLabel(a, className(a.class_id, a.class_name))}</p>
                  <p className="text-xs text-muted-foreground">
                    {a.streams.length === 0 && classStreams(classes.find((c) => c.id === a.class_id)).length > 0 ? 'All streams • ' : ''}
                    {a.subject_ids.map((id) => subjectName(id)).filter(Boolean).join(', ') || (a.subjects ?? []).join(', ') || 'No subjects'}
                  </p>
                </div>
                <Button type="button" size="icon" variant="ghost" className="h-7 w-7" title="Edit this class" onClick={() => pickClass(a.class_id)}>
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button" size="icon" variant="ghost" className="h-7 w-7 text-destructive" title="Remove this class"
                  onClick={() => { onChange(removeAssignment(value, a.class_id)); if (classId === a.class_id) reset(); }}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-3 rounded-md border border-dashed border-border p-3">
        <div>
          <Label>{editing ? `Edit ${cls?.name ?? 'class'}` : 'Add a class'}</Label>
          <Select value={classId} onValueChange={pickClass}>
            <SelectTrigger className="mt-1">
              <SelectValue placeholder={classes.length ? 'Choose a class' : 'No classes created yet'} />
            </SelectTrigger>
            <SelectContent>
              {classes.map((c) => {
                const added = value.some((a) => a.class_id === c.id) && c.id !== classId;
                return (
                  <SelectItem key={c.id} value={c.id} disabled={added}>
                    <span className="flex items-center gap-2">
                      {c.name}
                      {added && <span className="text-[11px] text-muted-foreground">Already added</span>}
                    </span>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </div>

        {cls && (
          <>
            <div>
              <Label>Streams</Label>
              {clsStreams.length === 0 ? (
                <p className="mt-1 text-xs text-muted-foreground">{cls.name} has no streams — the teacher teaches the whole class.</p>
              ) : (
                <>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {clsStreams.map((s) => (
                      <Badge
                        key={s}
                        role="button"
                        variant={streams.includes(s) ? 'default' : 'outline'}
                        className="cursor-pointer text-[11px]"
                        onClick={() => setStreams((p) => toggle(p, s))}
                      >
                        {s}
                      </Badge>
                    ))}
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {streams.length === 0 ? 'No stream selected means all streams of this class.' : `${streams.length} of ${clsStreams.length} streams selected.`}
                  </p>
                </>
              )}
            </div>

            <div>
              <Label>Subjects</Label>
              {clsSubjects.length === 0 ? (
                <p className="mt-1 text-xs text-muted-foreground">{cls.name} has no subjects yet. Add them by editing the class under Classes.</p>
              ) : (
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {clsSubjects.map((s) => {
                    const takenBy = subjectTakenBy(cls.id, s.id, streams, others);
                    const chosen = subjectIds.includes(s.id);
                    return (
                      <Badge
                        key={s.id}
                        role="button"
                        aria-disabled={!!takenBy && !chosen}
                        variant={chosen ? 'default' : 'outline'}
                        className={takenBy && !chosen ? 'cursor-not-allowed text-[11px] opacity-50' : 'cursor-pointer text-[11px]'}
                        title={takenBy ? `Already taught by ${takenBy}` : undefined}
                        onClick={() => { if (!takenBy || chosen) setSubjectIds((p) => toggle(p, s.id)); }}
                      >
                        {s.name}{takenBy ? ` · ${takenBy}` : ''}
                      </Badge>
                    );
                  })}
                </div>
              )}
              <p className="mt-1 text-[11px] text-muted-foreground">
                Faded subjects are already taught in these streams by another teacher.
              </p>
            </div>

            <div className="flex gap-2">
              <Button type="button" size="sm" onClick={saveClass}>
                <Plus className="mr-1 h-3.5 w-3.5" />{editing ? 'Update class assignment' : 'Save class assignment'}
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={reset}>Cancel</Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default TeacherClassAssignmentsEditor;
