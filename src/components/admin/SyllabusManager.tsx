import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Edit2, Save, X, BookOpen, Layers, FileText } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { CLASS_LEVELS } from "@/lib/constants";
import type { SyllabusSubject, SyllabusTheme, SyllabusTopic } from "@/hooks/useSyllabus";

const TERMS = [
  { id: "term_1", name: "Term 1" },
  { id: "term_2", name: "Term 2" },
  { id: "term_3", name: "Term 3" },
];

const SyllabusManager = () => {
  const { toast } = useToast();
  const [classLevel, setClassLevel] = useState<string>("senior_one");
  const [subjects, setSubjects] = useState<SyllabusSubject[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<SyllabusSubject | null>(null);
  const [selectedTerm, setSelectedTerm] = useState<string>("term_1");
  const [themes, setThemes] = useState<SyllabusTheme[]>([]);
  const [topics, setTopics] = useState<SyllabusTopic[]>([]);
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [view, setView] = useState<"subjects" | "themes" | "topics">("subjects");
  const [selectedTheme, setSelectedTheme] = useState<SyllabusTheme | null>(null);

  const allClassLevels = [
    ...CLASS_LEVELS.map(c => ({ id: c.id, name: c.name })),
    { id: "certificate", name: "Certificate" },
    { id: "diploma", name: "Diploma" },
    { id: "year_one", name: "Year One" },
    { id: "year_two", name: "Year Two" },
    { id: "year_three", name: "Year Three" },
    { id: "year_four", name: "Year Four" },
    { id: "year_five", name: "Year Five" },
  ];

  useEffect(() => { loadSubjects(); }, [classLevel]);
  useEffect(() => {
    if (selectedSubject && selectedTerm) {
      loadThemes();
      loadTopics();
    }
  }, [selectedSubject, selectedTerm]);

  const loadSubjects = async () => {
    const { data } = await (supabase as any)
      .from("syllabus_subjects")
      .select("*")
      .eq("class_level", classLevel)
      .order("display_order");
    setSubjects((data as SyllabusSubject[]) || []);
  };

  const loadThemes = async () => {
    if (!selectedSubject) return;
    const { data } = await (supabase as any)
      .from("syllabus_themes")
      .select("*")
      .eq("subject_id", selectedSubject.id)
      .eq("term", selectedTerm)
      .order("display_order");
    setThemes((data as SyllabusTheme[]) || []);
  };

  const loadTopics = async () => {
    if (!selectedSubject) return;
    let query = (supabase as any)
      .from("syllabus_topics")
      .select("*")
      .eq("subject_id", selectedSubject.id)
      .eq("term", selectedTerm);
    if (selectedTheme) {
      query = query.eq("theme_id", selectedTheme.id);
    }
    const { data } = await query.order("display_order");
    setTopics((data as SyllabusTopic[]) || []);
  };

  useEffect(() => { if (selectedSubject) loadTopics(); }, [selectedTheme]);

  const addSubject = async () => {
    if (!newName.trim()) return;
    const { error } = await (supabase as any).from("syllabus_subjects").insert({
      class_level: classLevel,
      name: newName.trim(),
      display_order: subjects.length + 1,
    });
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      setNewName("");
      loadSubjects();
      toast({ title: "Subject added" });
    }
  };

  const addTheme = async () => {
    if (!newName.trim() || !selectedSubject) return;
    const { error } = await (supabase as any).from("syllabus_themes").insert({
      subject_id: selectedSubject.id,
      term: selectedTerm,
      name: newName.trim(),
      display_order: themes.length + 1,
    });
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      setNewName("");
      loadThemes();
      toast({ title: "Theme added" });
    }
  };

  const addTopic = async () => {
    if (!newName.trim() || !selectedSubject) return;
    const { error } = await (supabase as any).from("syllabus_topics").insert({
      subject_id: selectedSubject.id,
      term: selectedTerm,
      theme_id: selectedTheme?.id || null,
      name: newName.trim(),
      display_order: topics.length + 1,
    });
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      setNewName("");
      loadTopics();
      toast({ title: "Topic added" });
    }
  };

  const deleteItem = async (table: string, id: string) => {
    const { error } = await (supabase as any).from(table).delete().eq("id", id);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      if (table === "syllabus_subjects") loadSubjects();
      else if (table === "syllabus_themes") loadThemes();
      else loadTopics();
      toast({ title: "Deleted" });
    }
  };

  const saveEdit = async (table: string, id: string) => {
    if (!editName.trim()) return;
    const { error } = await (supabase as any).from(table).update({ name: editName.trim() }).eq("id", id);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      setEditingId(null);
      if (table === "syllabus_subjects") loadSubjects();
      else if (table === "syllabus_themes") loadThemes();
      else loadTopics();
      toast({ title: "Updated" });
    }
  };

  const renderEditableRow = (item: { id: string; name: string }, table: string) => (
    <TableRow key={item.id}>
      <TableCell>
        {editingId === item.id ? (
          <Input value={editName} onChange={e => setEditName(e.target.value)} className="h-8 text-xs" />
        ) : (
          <span className="text-xs">{item.name}</span>
        )}
      </TableCell>
      <TableCell className="text-right">
        {editingId === item.id ? (
          <div className="flex gap-1 justify-end">
            <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => saveEdit(table, item.id)}>
              <Save className="h-3 w-3" />
            </Button>
            <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => setEditingId(null)}>
              <X className="h-3 w-3" />
            </Button>
          </div>
        ) : (
          <div className="flex gap-1 justify-end">
            <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => { setEditingId(item.id); setEditName(item.name); }}>
              <Edit2 className="h-3 w-3" />
            </Button>
            <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive" onClick={() => deleteItem(table, item.id)}>
              <Trash2 className="h-3 w-3" />
            </Button>
          </div>
        )}
      </TableCell>
    </TableRow>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 flex-wrap">
        <Select value={classLevel} onValueChange={v => { setClassLevel(v); setSelectedSubject(null); setView("subjects"); }}>
          <SelectTrigger className="w-40 h-9 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {allClassLevels.map(c => (
              <SelectItem key={c.id} value={c.id} className="text-xs">{c.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        {view !== "subjects" && (
          <>
            <Badge variant="secondary" className="text-xs cursor-pointer" onClick={() => { setView("subjects"); setSelectedSubject(null); }}>
              ← Subjects
            </Badge>
            {selectedSubject && (
              <Badge variant="outline" className="text-xs">{selectedSubject.name}</Badge>
            )}
            <Select value={selectedTerm} onValueChange={setSelectedTerm}>
              <SelectTrigger className="w-28 h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TERMS.map(t => (
                  <SelectItem key={t.id} value={t.id} className="text-xs">{t.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        )}
      </div>

      {/* Subjects View */}
      {view === "subjects" && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <BookOpen className="h-4 w-4" />
              Subjects ({subjects.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="New subject name" className="h-8 text-xs" onKeyDown={e => e.key === "Enter" && addSubject()} />
              <Button size="sm" className="h-8" onClick={addSubject}><Plus className="h-3 w-3 mr-1" />Add</Button>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">Subject</TableHead>
                  <TableHead className="text-xs text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {subjects.map(s => (
                  <TableRow key={s.id} className="cursor-pointer hover:bg-muted/50" onClick={() => { setSelectedSubject(s); setView("themes"); }}>
                    <TableCell>
                      {editingId === s.id ? (
                        <Input value={editName} onChange={e => setEditName(e.target.value)} className="h-8 text-xs" onClick={e => e.stopPropagation()} />
                      ) : (
                        <span className="text-xs font-medium">{s.name}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right" onClick={e => e.stopPropagation()}>
                      {editingId === s.id ? (
                        <div className="flex gap-1 justify-end">
                          <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => saveEdit("syllabus_subjects", s.id)}><Save className="h-3 w-3" /></Button>
                          <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => setEditingId(null)}><X className="h-3 w-3" /></Button>
                        </div>
                      ) : (
                        <div className="flex gap-1 justify-end">
                          <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => { setEditingId(s.id); setEditName(s.name); }}><Edit2 className="h-3 w-3" /></Button>
                          <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive" onClick={() => deleteItem("syllabus_subjects", s.id)}><Trash2 className="h-3 w-3" /></Button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Themes & Topics View */}
      {view === "themes" && selectedSubject && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Layers className="h-4 w-4" />
                Themes ({themes.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-2">
                <Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="New theme name" className="h-8 text-xs" onKeyDown={e => e.key === "Enter" && addTheme()} />
                <Button size="sm" className="h-8" onClick={addTheme}><Plus className="h-3 w-3 mr-1" />Add</Button>
              </div>
              <Table>
                <TableBody>
                  {themes.map(t => (
                    <TableRow key={t.id} className={`cursor-pointer ${selectedTheme?.id === t.id ? 'bg-primary/10' : ''}`} onClick={() => setSelectedTheme(t)}>
                      <TableCell>
                        {editingId === t.id ? (
                          <Input value={editName} onChange={e => setEditName(e.target.value)} className="h-8 text-xs" onClick={e => e.stopPropagation()} />
                        ) : (
                          <span className="text-xs">{t.name}</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right" onClick={e => e.stopPropagation()}>
                        {editingId === t.id ? (
                          <div className="flex gap-1 justify-end">
                            <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => saveEdit("syllabus_themes", t.id)}><Save className="h-3 w-3" /></Button>
                            <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => setEditingId(null)}><X className="h-3 w-3" /></Button>
                          </div>
                        ) : (
                          <div className="flex gap-1 justify-end">
                            <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => { setEditingId(t.id); setEditName(t.name); }}><Edit2 className="h-3 w-3" /></Button>
                            <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive" onClick={() => deleteItem("syllabus_themes", t.id)}><Trash2 className="h-3 w-3" /></Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                  {themes.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={2} className="text-center text-xs text-muted-foreground py-4">
                        No themes — topics are listed directly
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
              {themes.length === 0 && (
                <Button size="sm" variant="outline" className="w-full text-xs" onClick={() => setView("topics")}>
                  <FileText className="h-3 w-3 mr-1" /> Manage Topics Directly
                </Button>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <FileText className="h-4 w-4" />
                Topics ({topics.length})
                {selectedTheme && <Badge variant="secondary" className="text-[10px]">{selectedTheme.name}</Badge>}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-2">
                <Input
                  value={view === "themes" ? "" : newName}
                  onChange={e => setNewName(e.target.value)}
                  placeholder="New topic name"
                  className="h-8 text-xs"
                  onKeyDown={e => e.key === "Enter" && addTopic()}
                />
                <Button size="sm" className="h-8" onClick={addTopic}><Plus className="h-3 w-3 mr-1" />Add</Button>
              </div>
              <Table>
                <TableBody>
                  {topics.map(t => renderEditableRow(t, "syllabus_topics"))}
                  {topics.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={2} className="text-center text-xs text-muted-foreground py-4">
                        No topics yet
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Direct Topics View (no themes) */}
      {view === "topics" && selectedSubject && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Topics for {selectedSubject.name} — {TERMS.find(t => t.id === selectedTerm)?.name}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="New topic name" className="h-8 text-xs" onKeyDown={e => e.key === "Enter" && addTopic()} />
              <Button size="sm" className="h-8" onClick={addTopic}><Plus className="h-3 w-3 mr-1" />Add</Button>
            </div>
            <Table>
              <TableBody>
                {topics.map(t => renderEditableRow(t, "syllabus_topics"))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default SyllabusManager;
