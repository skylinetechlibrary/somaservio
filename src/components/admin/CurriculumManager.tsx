import { useEffect, useState } from "react";
import { Plus, Trash2, Globe, BookOpen, GraduationCap, Layers } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import {
  useCountries,
  useCurricula,
  useCurriculumClasses,
  useCurriculumSubjects,
  useEducationLevels,
  useCountryEducationLevels,
} from "@/hooks/useCurriculum";

const db = supabase as any;

/** SOMA Admin configuration: Country -> Education Level -> Curriculum -> Class -> Subject */
const CurriculumManager = () => {
  const { countries } = useCountries();
  const { levels: allLevels } = useEducationLevels();

  const [countryId, setCountryId] = useState<string | null>(null);
  const { levels, loading: loadingCountryLevels } = useCountryEducationLevels(countryId);
  const [countryLevelIds, setCountryLevelIds] = useState<string[]>([]);
  const [educationLevel, setEducationLevel] = useState<string | null>(null);
  const [curriculumId, setCurriculumId] = useState<string | null>(null);
  const [classId, setClassId] = useState<string | null>(null);

  const { curricula, defaultCurriculumId, refresh: refreshCurricula } = useCurricula(countryId, educationLevel);
  const { classes, refresh: refreshClasses } = useCurriculumClasses(curriculumId, educationLevel);
  const { subjects, refresh: refreshSubjects } = useCurriculumSubjects(classId);

  const [newCountry, setNewCountry] = useState({ code: "", name: "", flag_emoji: "", dial_code: "" });
  const [newCurriculum, setNewCurriculum] = useState({ code: "", name: "", description: "" });
  const [curriculumLevels, setCurriculumLevels] = useState<string[]>([]);
  const [newClass, setNewClass] = useState({ code: "", name: "" });
  const [newSubject, setNewSubject] = useState("");
  const [defaultDirty, setDefaultDirty] = useState<string | null>(null);
  const [extraLevels, setExtraLevels] = useState<{ id: string; name: string }[]>([]);
  const [levelDialogOpen, setLevelDialogOpen] = useState(false);
  const [newLevel, setNewLevel] = useState({ id: "", name: "" });

  /** Create a brand-new education level and enable it for the selected country. */
  const addEducationLevel = async () => {
    if (!countryId || !newLevel.name.trim()) return;
    const id = (newLevel.id.trim() || newLevel.name.trim())
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");
    if (!id) return;
    const { error } = await db.from("education_levels").upsert(
      {
        id,
        name: newLevel.name.trim(),
        display_order: (allLevels.length + extraLevels.length + 1) * 10,
        is_active: true,
      },
      { onConflict: "id" },
    );
    if (error) return fail(error);
    setExtraLevels((prev) => [...prev.filter((l) => l.id !== id), { id, name: newLevel.name.trim() }]);
    await toggleCountryLevel(id, true);
    setNewLevel({ id: "", name: "" });
    setLevelDialogOpen(false);
    toast({ title: "Education level added" });
  };


  useEffect(() => { if (!countryId && countries[0]) setCountryId(countries[0].id); }, [countries, countryId]);
  useEffect(() => {
    if (!levels.length) return;
    if (!educationLevel || !levels.some((l) => l.id === educationLevel)) setEducationLevel(levels[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [levels.map((l) => l.id).join(","), educationLevel]);
  useEffect(() => { setClassId(null); }, [curriculumId]);
  useEffect(() => { setDefaultDirty(defaultCurriculumId); }, [defaultCurriculumId]);
  useEffect(() => {
    if (curricula.length && !curricula.some((c) => c.id === curriculumId)) setCurriculumId(curricula[0].id);
    if (!curricula.length) setCurriculumId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [curricula.map((c) => c.id).join(",")]);

  useEffect(() => {
    if (!countryId) { setCountryLevelIds([]); return; }
    void (async () => {
      const { data } = await db
        .from("country_education_levels")
        .select("education_level")
        .eq("country_id", countryId)
        .eq("is_active", true);
      setCountryLevelIds(((data as any[]) || []).map((r) => r.education_level));
    })();
  }, [countryId, loadingCountryLevels]);

  /** Enable / disable an education level for the selected country. */
  const toggleCountryLevel = async (levelId: string, enabled: boolean) => {
    if (!countryId) return;
    if (enabled) {
      const order = allLevels.find((l) => l.id === levelId)?.display_order ?? 0;
      const { error } = await db
        .from("country_education_levels")
        .upsert(
          { country_id: countryId, education_level: levelId, display_order: order, is_active: true },
          { onConflict: "country_id,education_level" },
        );
      if (error) return fail(error);
      setCountryLevelIds((prev) => Array.from(new Set([...prev, levelId])));
    } else {
      const { error } = await db
        .from("country_education_levels")
        .delete()
        .eq("country_id", countryId)
        .eq("education_level", levelId);
      if (error) return fail(error);
      setCountryLevelIds((prev) => prev.filter((id) => id !== levelId));
    }
  };

  const fail = (e: any) => toast({ title: "Action failed", description: e?.message ?? "Unknown error", variant: "destructive" });

  const addCountry = async () => {
    if (!newCountry.code || !newCountry.name) return;
    const { error } = await db.from("countries").insert({
      code: newCountry.code.toUpperCase(),
      name: newCountry.name,
      flag_emoji: newCountry.flag_emoji || null,
      dial_code: newCountry.dial_code || null,
    });
    if (error) return fail(error);
    setNewCountry({ code: "", name: "", flag_emoji: "", dial_code: "" });
    toast({ title: "Country added" });
    window.location.reload();
  };

  const addCurriculum = async () => {
    if (!countryId || !newCurriculum.code || !newCurriculum.name) return;
    const { data, error } = await db
      .from("curricula")
      .insert({
        country_id: countryId,
        code: newCurriculum.code.toUpperCase(),
        name: newCurriculum.name,
        description: newCurriculum.description || null,
      })
      .select("id")
      .single();
    if (error) return fail(error);

    const levelsToLink = curriculumLevels.length ? curriculumLevels : educationLevel ? [educationLevel] : [];
    if (levelsToLink.length) {
      await db.from("curriculum_education_levels").insert(
        levelsToLink.map((lvl) => ({ curriculum_id: data.id, education_level: lvl })),
      );
    }
    setNewCurriculum({ code: "", name: "", description: "" });
    setCurriculumLevels([]);
    toast({ title: "Curriculum created" });
    await refreshCurricula();
  };

  const saveDefault = async () => {
    if (!countryId || !educationLevel || !defaultDirty) return;
    const { error } = await db
      .from("curriculum_defaults")
      .upsert({ country_id: countryId, education_level: educationLevel, curriculum_id: defaultDirty }, { onConflict: "country_id,education_level" });
    if (error) return fail(error);
    toast({ title: "Default curriculum saved" });
    await refreshCurricula();
  };

  const addClass = async () => {
    if (!curriculumId || !educationLevel || !newClass.code || !newClass.name) return;
    const { error } = await db.from("curriculum_classes").insert({
      curriculum_id: curriculumId,
      education_level: educationLevel,
      code: newClass.code.toLowerCase().replace(/\s+/g, "_"),
      name: newClass.name,
      display_order: classes.length + 1,
    });
    if (error) return fail(error);
    setNewClass({ code: "", name: "" });
    await refreshClasses();
  };

  const addSubject = async () => {
    if (!classId || !curriculumId || !newSubject.trim()) return;
    const { error } = await db.from("curriculum_subjects").insert({
      curriculum_id: curriculumId,
      curriculum_class_id: classId,
      name: newSubject.trim(),
      display_order: subjects.length + 1,
    });
    if (error) return fail(error);
    setNewSubject("");
    await refreshSubjects();
  };

  const removeRow = async (table: string, id: string, after: () => Promise<void>) => {
    const { error } = await db.from(table).delete().eq("id", id);
    if (error) return fail(error);
    await after();
  };

  return (
    <div className="space-y-4">
      {/* Scope pickers */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Globe className="h-4 w-4" /> Country &amp; Education Level
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Country</Label>
            <Select value={countryId ?? ""} onValueChange={setCountryId}>
              <SelectTrigger className="h-9 w-[200px] text-sm"><SelectValue placeholder="Country" /></SelectTrigger>
              <SelectContent className="bg-popover z-[60]">
                {countries.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.flag_emoji} {c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label className="text-xs">Education Level</Label>
            <Select value={educationLevel ?? ""} onValueChange={setEducationLevel}>
              <SelectTrigger className="h-9 w-[200px] text-sm"><SelectValue placeholder="Level" /></SelectTrigger>
              <SelectContent className="bg-popover z-[60]">
                {levels.map((l) => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm"><Plus className="mr-1 h-4 w-4" /> Add Country</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Add Country</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label className="text-xs">Code (ISO)</Label>
                  <Input value={newCountry.code} onChange={(e) => setNewCountry({ ...newCountry, code: e.target.value })} placeholder="KE" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Name</Label>
                  <Input value={newCountry.name} onChange={(e) => setNewCountry({ ...newCountry, name: e.target.value })} placeholder="Kenya" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Flag emoji</Label>
                  <Input value={newCountry.flag_emoji} onChange={(e) => setNewCountry({ ...newCountry, flag_emoji: e.target.value })} placeholder="🇰🇪" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Dialing code</Label>
                  <Input value={newCountry.dial_code} onChange={(e) => setNewCountry({ ...newCountry, dial_code: e.target.value })} placeholder="+254" />
                </div>
                <Button onClick={addCountry} className="w-full">Save Country</Button>
              </div>
            </DialogContent>
          </Dialog>
        </CardContent>
      </Card>

      {/* Education levels available in the selected country */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <GraduationCap className="h-4 w-4" /> Education Levels for this Country
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {[...allLevels, ...extraLevels.filter((e) => !allLevels.some((l) => l.id === e.id))].map((l) => {
            const enabled = countryLevelIds.includes(l.id);
            return (
              <Button
                key={l.id}
                type="button"
                size="sm"
                variant={enabled ? "default" : "outline"}
                disabled={!countryId}
                onClick={() => toggleCountryLevel(l.id, !enabled)}
              >
                {l.name}
              </Button>
            );
          })}

          <Dialog open={levelDialogOpen} onOpenChange={setLevelDialogOpen}>
            <DialogTrigger asChild>
              <Button type="button" size="sm" variant="secondary" disabled={!countryId}>
                <Plus className="mr-1 h-4 w-4" /> Add Level
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Add Education Level</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label className="text-xs">Level name</Label>
                  <Input
                    value={newLevel.name}
                    onChange={(e) => setNewLevel({ ...newLevel, name: e.target.value })}
                    placeholder="e.g. Junior Secondary"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Key (optional)</Label>
                  <Input
                    value={newLevel.id}
                    onChange={(e) => setNewLevel({ ...newLevel, id: e.target.value })}
                    placeholder="junior_secondary"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Leave blank to generate it from the name. Existing keys are reused.
                  </p>
                </div>
                <Button onClick={addEducationLevel} className="w-full">
                  Save &amp; enable for this country
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          <p className="w-full text-[11px] text-muted-foreground">
            Only the levels enabled here appear during signup for this country.
          </p>
        </CardContent>
      </Card>


      <div className="grid gap-4 lg:grid-cols-3">
        {/* Curricula */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base"><BookOpen className="h-4 w-4" /> Curricula</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-2">
              {curricula.map((c) => (
                <div
                  key={c.id}
                  className={`flex items-center justify-between rounded-md border p-2 cursor-pointer ${curriculumId === c.id ? "border-primary bg-primary/5" : "border-border"}`}
                  onClick={() => setCurriculumId(c.id)}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{c.name}</p>
                    <p className="text-[11px] text-muted-foreground">{c.code}</p>
                  </div>
                  {defaultCurriculumId === c.id && <Badge variant="secondary" className="text-[10px]">Default</Badge>}
                </div>
              ))}
              {curricula.length === 0 && <p className="text-xs text-muted-foreground">No curricula for this country + level.</p>}
            </div>

            <div className="space-y-2 rounded-md border border-dashed p-2">
              <Label className="text-xs">Default curriculum for this Country + Level</Label>
              <div className="flex gap-2">
                <Select value={defaultDirty ?? ""} onValueChange={setDefaultDirty}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select default" /></SelectTrigger>
                  <SelectContent className="bg-popover z-[60]">
                    {curricula.map((c) => <SelectItem key={c.id} value={c.id} className="text-xs">{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Button size="sm" onClick={saveDefault} disabled={!defaultDirty}>Save</Button>
              </div>
            </div>

            <Dialog>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm" className="w-full"><Plus className="mr-1 h-4 w-4" /> New Curriculum</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>New Curriculum</DialogTitle></DialogHeader>
                <div className="space-y-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Code</Label>
                    <Input value={newCurriculum.code} onChange={(e) => setNewCurriculum({ ...newCurriculum, code: e.target.value })} placeholder="CAIE" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Name</Label>
                    <Input value={newCurriculum.name} onChange={(e) => setNewCurriculum({ ...newCurriculum, name: e.target.value })} placeholder="Cambridge International" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Description</Label>
                    <Input value={newCurriculum.description} onChange={(e) => setNewCurriculum({ ...newCurriculum, description: e.target.value })} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Available for education levels</Label>
                    <div className="flex flex-wrap gap-2">
                      {levels.map((l) => {
                        const on = curriculumLevels.includes(l.id);
                        return (
                          <Badge
                            key={l.id}
                            variant={on ? "default" : "outline"}
                            className="cursor-pointer"
                            onClick={() => setCurriculumLevels(on ? curriculumLevels.filter((x) => x !== l.id) : [...curriculumLevels, l.id])}
                          >
                            {l.name}
                          </Badge>
                        );
                      })}
                    </div>
                  </div>
                  <Button onClick={addCurriculum} className="w-full">Create Curriculum</Button>
                </div>
              </DialogContent>
            </Dialog>
          </CardContent>
        </Card>

        {/* Classes */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base"><GraduationCap className="h-4 w-4" /> Classes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-2">
              {classes.map((c) => (
                <div
                  key={c.id}
                  className={`flex items-center justify-between rounded-md border p-2 cursor-pointer ${classId === c.id ? "border-primary bg-primary/5" : "border-border"}`}
                  onClick={() => setClassId(c.id)}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{c.name}</p>
                    <p className="text-[11px] text-muted-foreground">{c.code}</p>
                  </div>
                  <Button variant="ghost" size="icon" className="h-7 w-7"
                    onClick={(e) => { e.stopPropagation(); void removeRow("curriculum_classes", c.id, refreshClasses); }}>
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </div>
              ))}
              {curriculumId && classes.length === 0 && <p className="text-xs text-muted-foreground">No classes yet.</p>}
              {!curriculumId && <p className="text-xs text-muted-foreground">Select a curriculum first.</p>}
            </div>

            {curriculumId && (
              <div className="space-y-2 rounded-md border border-dashed p-2">
                <Input className="h-8 text-xs" placeholder="Class name (e.g. Year 10)" value={newClass.name}
                  onChange={(e) => setNewClass({ name: e.target.value, code: newClass.code || e.target.value })} />
                <Input className="h-8 text-xs" placeholder="Code (e.g. year_10)" value={newClass.code}
                  onChange={(e) => setNewClass({ ...newClass, code: e.target.value })} />
                <Button size="sm" className="w-full" onClick={addClass}><Plus className="mr-1 h-4 w-4" /> Add Class</Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Subjects */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base"><Layers className="h-4 w-4" /> Subjects</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-2">
              {subjects.map((s) => (
                <div key={s.id} className="flex items-center justify-between rounded-md border p-2">
                  <p className="truncate text-sm">{s.name}</p>
                  <Button variant="ghost" size="icon" className="h-7 w-7"
                    onClick={() => void removeRow("curriculum_subjects", s.id, refreshSubjects)}>
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </div>
              ))}
              {classId && subjects.length === 0 && <p className="text-xs text-muted-foreground">No subjects yet.</p>}
              {!classId && <p className="text-xs text-muted-foreground">Select a class first.</p>}
            </div>

            {classId && (
              <div className="flex gap-2">
                <Input className="h-8 text-xs" placeholder="Subject name" value={newSubject} onChange={(e) => setNewSubject(e.target.value)} />
                <Button size="sm" onClick={addSubject}><Plus className="h-4 w-4" /></Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default CurriculumManager;
