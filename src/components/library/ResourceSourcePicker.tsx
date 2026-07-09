import { useEffect, useState } from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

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
  const [schoolOpen, setSchoolOpen] = useState(false);
  const [schoolQuery, setSchoolQuery] = useState("");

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

  const filteredSchools = schoolQuery.trim()
    ? schools.filter(s => s.name.toLowerCase().includes(schoolQuery.toLowerCase()))
    : schools;
  const exactMatch = schools.find(s => s.name.toLowerCase() === schoolQuery.trim().toLowerCase());

  const commitCustomSchool = () => {
    const name = schoolQuery.trim();
    if (!name) return;
    onChange({ source_type: "school", source_ref_id: null, source_name: name });
    setSchoolOpen(false);
  };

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
          <Popover open={schoolOpen} onOpenChange={setSchoolOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                role="combobox"
                className="justify-between font-normal"
              >
                <span className={cn("truncate", !value.source_name && "text-muted-foreground")}>
                  {value.source_name || "Search or type school name…"}
                </span>
                <ChevronsUpDown className="h-4 w-4 opacity-50 shrink-0 ml-2" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="p-0 w-[--radix-popover-trigger-width] min-w-[260px]" align="start">
              <Command shouldFilter={false}>
                <CommandInput
                  placeholder="Search schools…"
                  value={schoolQuery}
                  onValueChange={setSchoolQuery}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !exactMatch && schoolQuery.trim()) {
                      e.preventDefault();
                      commitCustomSchool();
                    }
                  }}
                />
                <CommandList>
                  <CommandEmpty>
                    {schoolQuery.trim() ? (
                      <button
                        type="button"
                        onClick={commitCustomSchool}
                        className="w-full flex items-center gap-2 px-2 py-1.5 text-sm hover:bg-accent rounded"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Use "{schoolQuery.trim()}"
                      </button>
                    ) : (
                      <span className="text-xs text-muted-foreground">No schools found.</span>
                    )}
                  </CommandEmpty>
                  {filteredSchools.length > 0 && (
                    <CommandGroup heading="Registered schools">
                      {filteredSchools.slice(0, 50).map(s => (
                        <CommandItem
                          key={s.id}
                          value={s.id}
                          onSelect={() => {
                            onChange({ source_type: "school", source_ref_id: s.id, source_name: s.name });
                            setSchoolOpen(false);
                          }}
                        >
                          <Check className={cn("mr-2 h-4 w-4", value.source_ref_id === s.id ? "opacity-100" : "opacity-0")} />
                          <span className="truncate">{s.name}</span>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  )}
                  {schoolQuery.trim() && !exactMatch && (
                    <CommandGroup heading="Custom">
                      <CommandItem value="__custom__" onSelect={commitCustomSchool}>
                        <Plus className="mr-2 h-4 w-4" />
                        Use "{schoolQuery.trim()}"
                      </CommandItem>
                    </CommandGroup>
                  )}
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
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
