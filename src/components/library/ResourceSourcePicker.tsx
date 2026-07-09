import { useEffect, useState } from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";

export type ResourceSource = {
  source_type: string | null;
  source_name: string | null;
  source_ref_id: string | null;
};

const SOURCE_TYPES = [
  { id: "exam_board", label: "Examination Board" },
  { id: "school", label: "School" },
  { id: "author_publisher", label: "Author / Publisher" },
  { id: "individual_teacher", label: "Individual Teacher" },
  { id: "organization", label: "Organization" },
  { id: "other", label: "Other" },
];

interface Props {
  value: ResourceSource;
  onChange: (v: ResourceSource) => void;
}

const ResourceSourcePicker = ({ value, onChange }: Props) => {
  const [boards, setBoards] = useState<{ id: string; board_name: string }[]>([]);
  const [schools, setSchools] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    if (value.source_type === "exam_board" && boards.length === 0) {
      (supabase.from("exam_boards") as any).select("id, board_name").eq("status", "approved").order("board_name")
        .then((res: any) => setBoards(res.data || []));
    }
    if (value.source_type === "school" && schools.length === 0) {
      (supabase.from("schools") as any).select("id, name").eq("status", "approved").order("name")
        .then((res: any) => setSchools(res.data || []));
    }
  }, [value.source_type]);

  const setType = (t: string) => onChange({ source_type: t, source_name: null, source_ref_id: null });

  return (
    <div className="space-y-2 p-3 rounded-lg border bg-muted/20">
      <Label className="text-sm font-semibold">Source (optional)</Label>
      <div className="grid sm:grid-cols-2 gap-2">
        <Select value={value.source_type || ""} onValueChange={setType}>
          <SelectTrigger><SelectValue placeholder="Source type" /></SelectTrigger>
          <SelectContent>
            {SOURCE_TYPES.map(t => <SelectItem key={t.id} value={t.id}>{t.label}</SelectItem>)}
          </SelectContent>
        </Select>

        {value.source_type === "exam_board" ? (
          <Select
            value={value.source_ref_id || ""}
            onValueChange={(id) => {
              const b = boards.find(x => x.id === id);
              onChange({ source_type: "exam_board", source_ref_id: id, source_name: b?.board_name || null });
            }}
          >
            <SelectTrigger><SelectValue placeholder="Select exam board" /></SelectTrigger>
            <SelectContent>
              {boards.map(b => <SelectItem key={b.id} value={b.id}>{b.board_name}</SelectItem>)}
            </SelectContent>
          </Select>
        ) : value.source_type === "school" ? (
          <Select
            value={value.source_ref_id || ""}
            onValueChange={(id) => {
              const s = schools.find(x => x.id === id);
              onChange({ source_type: "school", source_ref_id: id, source_name: s?.name || null });
            }}
          >
            <SelectTrigger><SelectValue placeholder="Select school" /></SelectTrigger>
            <SelectContent>
              {schools.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
            </SelectContent>
          </Select>
        ) : value.source_type ? (
          <Input
            placeholder="Source name (e.g. UNEB, John Doe)"
            value={value.source_name || ""}
            onChange={(e) => onChange({ ...value, source_ref_id: null, source_name: e.target.value })}
          />
        ) : null}
      </div>
    </div>
  );
};

export default ResourceSourcePicker;
