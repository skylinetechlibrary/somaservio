import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, Globe, BookOpen, GraduationCap, Layers, Pencil, Power, Star } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { AFRICA_COUNTRIES, findAfricaCountry } from "@/lib/africa-countries";
import {
  useCurricula,
  useCurriculumClasses,
  useCurriculumSubjects,
  useEducationLevels,
  type Country,
} from "@/hooks/useCurriculum";

const db = supabase as any;

const fail = (e: any) =>
  toast({ title: "Action failed", description: e?.message ?? "Unknown error", variant: "destructive" });

/** Archive-or-delete through the backend safety RPC. No data is ever hard-deleted while in use. */
const safeRemove = async (entity: string, id: string) => {
  const { data, error } = await db.rpc("admin_taxonomy_remove", { _entity: entity, _id: id });
  if (error) { fail(error); return false; }
  toast({
    title: data === "archived" ? "Item archived" : "Item deleted",
    description:
      data === "archived"
        ? "This item is in use by existing platform data, so it was safely archived (hidden from new selections) instead of deleted."
        : "No platform data referenced this item, so it was permanently deleted.",
  });
  return true;
};

const Step = ({ n, title, icon }: { n: number; title: string; icon: React.ReactNode }) => (
  <CardTitle className="flex items-center gap-2 text-base">
    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
      {n}
    </span>
    {icon} {title}
  </CardTitle>
);

/** SOMA Admin configuration flow: Country -> Curriculum -> Education Levels -> Classes -> Subjects */
const CurriculumManager = () => {
  const { levels: allLevels, loading: loadingLevels } = useEducationLevels();
  const [levelCatalogue, setLevelCatalogue] = useState<{ id: string; name: string; is_active: boolean }[]>([]);

  const [countries, setCountries] = useState<Country[]>([]);
  const [countryId, setCountryId] = useState<string | null>(null);
  const [curriculumId, setCurriculumId] = useState<string | null>(null);
  const [curriculumLevelIds, setCurriculumLevelIds] = useState<string[]>([]);
  const [educationLevel, setEducationLevel] = useState<string | null>(null);
  const [classId, setClassId] = useState<string | null>(null);

  // Step 2 lists every curriculum of the country (no level filter).
  const { curricula, refresh: refreshCurricula } = useCurricula(countryId, null);
  const { classes, refresh: refreshClasses } = useCurriculumClasses(curriculumId, educationLevel);
  const { subjects, refresh: refreshSubjects } = useCurriculumSubjects(classId);

  const [defaultCurriculumId, setDefaultCurriculumId] = useState<string | null>(null);

  const [newCountryCode, setNewCountryCode] = useState("");
  const [countryDialogOpen, setCountryDialogOpen] = useState(false);
  const [newCurriculum, setNewCurriculum] = useState({ code: "", name: "", description: "" });
  const [newClass, setNewClass] = useState({ code: "", name: "", short_name: "" });
  const [newSubject, setNewSubject] = useState("");
  const [levelDialogOpen, setLevelDialogOpen] = useState(false);
  const [newLevel, setNewLevel] = useState({ id: "", name: "" });
  const [editLevel, setEditLevel] = useState<{ id: string; name: string } | null>(null);
  const [editCurriculum, setEditCurriculum] = useState<{ id: string; code: string; name: string; description: string } | null>(null);
  const [editClass, setEditClass] = useState<{ id: string; code: string; name: string; short_name: string } | null>(null);
  const [editSubject, setEditSubject] = useState<{ id: string; name: string } | null>(null);

  const selectedCountry = countries.find((c) => c.id === countryId) ?? null;
  const selectedCurriculum = curricula.find((c) => c.id === curriculumId) ?? null;

  /* ---------------------------------------------------------------- loaders */

  const loadCountries = useCallback(async () => {
    const { data } = await db.from("countries").select("*").order("display_order").order("name");
    const rows = (data as Country[]) || [];
    setCountries(rows);
    setCountryId((prev) => (prev && rows.some((c) => c.id === prev) ? prev : rows[0]?.id ?? null));
  }, []);

  const loadLevelCatalogue = useCallback(async () => {
    const { data } = await db.from("education_levels").select("id, name, is_active").order("display_order");
    setLevelCatalogue((data as any[]) || []);
  }, []);

  /** Levels attached to the SELECTED CURRICULUM (step 3). */
  const loadCurriculumLevels = useCallback(async (id: string | null) => {
    if (!id) { setCurriculumLevelIds([]); return; }
    const { data } = await db
      .from("curriculum_education_levels")
      .select("education_level")
      .eq("curriculum_id", id);
    setCurriculumLevelIds(((data as any[]) || []).map((r) => r.education_level));
  }, []);

  const loadDefault = useCallback(async (country: string | null, level: string | null) => {
    if (!country || !level) { setDefaultCurriculumId(null); return; }
    const { data } = await db
      .from("curriculum_defaults")
      .select("curriculum_id")
      .eq("country_id", country)
      .eq("education_level", level)
      .maybeSingle();
    setDefaultCurriculumId((data as any)?.curriculum_id ?? null);
  }, []);

  useEffect(() => { void loadCountries(); void loadLevelCatalogue(); }, [loadCountries, loadLevelCatalogue]);
  useEffect(() => { if (!loadingLevels && !levelCatalogue.length) setLevelCatalogue(allLevels as any); }, [allLevels, loadingLevels, levelCatalogue.length]);

  // Country change resets the chain below it.
  useEffect(() => { setCurriculumId(null); setEducationLevel(null); setClassId(null); }, [countryId]);

  useEffect(() => {
    void loadCurriculumLevels(curriculumId);
    setEducationLevel(null);
    setClassId(null);
  }, [curriculumId, loadCurriculumLevels]);

  // Auto-select the first level of the curriculum.
  useEffect(() => {
    if (!curriculumLevelIds.length) { setEducationLevel(null); return; }
    setEducationLevel((prev) => (prev && curriculumLevelIds.includes(prev) ? prev : curriculumLevelIds[0]));
  }, [curriculumLevelIds]);

  useEffect(() => { setClassId(null); void loadDefault(countryId, educationLevel); }, [educationLevel, countryId, loadDefault]);

  useEffect(() => {
    if (curricula.length && !curricula.some((c) => c.id === curriculumId)) setCurriculumId(curricula[0].id);
    if (!curricula.length) setCurriculumId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [curricula.map((c) => c.id).join(",")]);

  /* --------------------------------------------------------------- mutation */

  const addCountry = async () => {
    const meta = findAfricaCountry(newCountryCode);
    if (!meta) return;
    const { error } = await db.from("countries").upsert(
      { code: meta.code, name: meta.name, flag_emoji: meta.flag, dial_code: meta.dial, is_active: true },
      { onConflict: "code" },
    );
    if (error) return fail(error);
    setNewCountryCode("");
    setCountryDialogOpen(false);
    toast({ title: `${meta.flag} ${meta.name} added` });
    await loadCountries();
  };

  const toggleCountryActive = async (country: Country, active: boolean) => {
    const { error } = await db.from("countries").update({ is_active: active }).eq("id", country.id);
    if (error) return fail(error);
    setCountries((prev) => prev.map((c) => (c.id === country.id ? { ...c, is_active: active } : c)));
    toast({
      title: active ? `${country.name} activated` : `${country.name} deactivated`,
      description: active
        ? "Users from this country can access SOMA KONNECT and it appears during signup."
        : "Users from this country are blocked and it no longer appears during signup. No data was deleted.",
    });
  };

  const removeCountry = async (country: Country) => {
    if (await safeRemove("country", country.id)) await loadCountries();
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
    setNewCurriculum({ code: "", name: "", description: "" });
    toast({ title: "Curriculum created", description: "Now attach the education levels it serves." });
    await refreshCurricula();
    setCurriculumId(data.id);
  };

  const saveCurriculum = async () => {
    if (!editCurriculum?.name.trim()) return;
    const { error } = await db
      .from("curricula")
      .update({
        code: editCurriculum.code.toUpperCase(),
        name: editCurriculum.name.trim(),
        description: editCurriculum.description || null,
      })
      .eq("id", editCurriculum.id);
    if (error) return fail(error);
    setEditCurriculum(null);
    await refreshCurricula();
    toast({ title: "Curriculum updated" });
  };

  /** Create a new education level in the global catalogue and attach it to the curriculum. */
  const addEducationLevel = async () => {
    if (!curriculumId || !newLevel.name.trim()) return;
    const id = (newLevel.id.trim() || newLevel.name.trim())
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");
    if (!id) return;
    const { error } = await db.from("education_levels").upsert(
      { id, name: newLevel.name.trim(), display_order: (levelCatalogue.length + 1) * 10, is_active: true },
      { onConflict: "id" },
    );
    if (error) return fail(error);
    await toggleCurriculumLevel(id, true);
    setNewLevel({ id: "", name: "" });
    setLevelDialogOpen(false);
    await loadLevelCatalogue();
    toast({ title: "Education level added" });
  };

  const saveLevelName = async () => {
    if (!editLevel?.name.trim()) return;
    const { error } = await db.from("education_levels").update({ name: editLevel.name.trim() }).eq("id", editLevel.id);
    if (error) return fail(error);
    setEditLevel(null);
    await loadLevelCatalogue();
    toast({ title: "Education level updated" });
  };

  /**
   * Attach / detach an education level from the selected curriculum.
   * Attaching also enables the level for the country so signup stays in sync.
   */
  const toggleCurriculumLevel = async (levelId: string, enabled: boolean) => {
    if (!curriculumId || !countryId) return;
    if (enabled) {
      const order = Math.max(levelCatalogue.findIndex((l) => l.id === levelId) * 10, 0);
      const [{ error: e1 }, { error: e2 }] = await Promise.all([
        db.from("curriculum_education_levels").upsert(
          { curriculum_id: curriculumId, education_level: levelId },
          { onConflict: "curriculum_id,education_level" },
        ),
        db.from("country_education_levels").upsert(
          { country_id: countryId, education_level: levelId, display_order: order, is_active: true },
          { onConflict: "country_id,education_level" },
        ),
      ]);
      if (e1 || e2) return fail(e1 || e2);
      setCurriculumLevelIds((prev) => Array.from(new Set([...prev, levelId])));
    } else {
      const { error } = await db
        .from("curriculum_education_levels")
        .delete()
        .eq("curriculum_id", curriculumId)
        .eq("education_level", levelId);
      if (error) return fail(error);
      setCurriculumLevelIds((prev) => prev.filter((id) => id !== levelId));
    }
  };

  const removeLevel = async (levelId: string) => {
    if (await safeRemove("education_level", levelId)) {
      await loadLevelCatalogue();
      await loadCurriculumLevels(curriculumId);
    }
  };

  const makeDefault = async () => {
    if (!countryId || !educationLevel || !curriculumId) return;
    const { error } = await db
      .from("curriculum_defaults")
      .upsert(
        { country_id: countryId, education_level: educationLevel, curriculum_id: curriculumId },
        { onConflict: "country_id,education_level" },
      );
    if (error) return fail(error);
    setDefaultCurriculumId(curriculumId);
    toast({ title: "Default curriculum saved for this level" });
  };

  const addClass = async () => {
    if (!curriculumId || !educationLevel || !newClass.code || !newClass.name) return;
    const { error } = await db.from("curriculum_classes").insert({
      curriculum_id: curriculumId,
      education_level: educationLevel,
      code: newClass.code.toLowerCase().replace(/\s+/g, "_"),
      name: newClass.name,
      short_name: newClass.short_name.trim() || null,
      display_order: classes.length + 1,
    });
    if (error) return fail(error);
    setNewClass({ code: "", name: "", short_name: "" });
    await refreshClasses();
  };

  const saveClass = async () => {
    if (!editClass?.name.trim()) return;
    const { error } = await db
      .from("curriculum_classes")
      .update({ name: editClass.name.trim(), short_name: editClass.short_name?.trim() || null, code: editClass.code.toLowerCase().replace(/\s+/g, "_") })
      .eq("id", editClass.id);
    if (error) return fail(error);
    setEditClass(null);
    await refreshClasses();
    toast({ title: "Class updated" });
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

  const saveSubject = async () => {
    if (!editSubject?.name.trim()) return;
    const { error } = await db.from("curriculum_subjects").update({ name: editSubject.name.trim() }).eq("id", editSubject.id);
    if (error) return fail(error);
    setEditSubject(null);
    await refreshSubjects();
    toast({ title: "Subject updated" });
  };

  /* ------------------------------------------------------------------- view */

  const availableToAdd = AFRICA_COUNTRIES.filter((a) => !countries.some((c) => c.code === a.code));

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">
        Configure in order: <strong>Country → Curriculum → Education Levels → Classes → Subjects</strong>.
        Each step unlocks the next. Nothing existing is deleted — items still in use are archived.
      </p>

      {/* STEP 1 — Country */}
      <Card>
        <CardHeader className="pb-3">
          <Step n={1} title="Country" icon={<Globe className="h-4 w-4" />} />
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Select country</Label>
            <Select value={countryId ?? ""} onValueChange={setCountryId}>
              <SelectTrigger className="h-9 w-[240px] text-sm"><SelectValue placeholder="Country" /></SelectTrigger>
              <SelectContent className="bg-popover z-[60]">
                {countries.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.flag_emoji} {c.name} {c.is_active ? "" : "(inactive)"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedCountry && (
            <div className="flex items-center gap-2 rounded-md border px-3 py-2">
              <Power className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs">{selectedCountry.is_active ? "Active" : "Inactive"}</span>
              <Switch
                checked={selectedCountry.is_active}
                onCheckedChange={(v) => void toggleCountryActive(selectedCountry, v)}
              />
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => void removeCountry(selectedCountry)}>
                <Trash2 className="h-3.5 w-3.5 text-destructive" />
              </Button>
            </div>
          )}

          <Dialog open={countryDialogOpen} onOpenChange={setCountryDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm"><Plus className="mr-1 h-4 w-4" /> Add Country</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Add Country</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label className="text-xs">Select an African country</Label>
                  <Select value={newCountryCode} onValueChange={setNewCountryCode}>
                    <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Choose a country" /></SelectTrigger>
                    <SelectContent className="bg-popover z-[80] max-h-[320px]">
                      {availableToAdd.map((c) => (
                        <SelectItem key={c.code} value={c.code}>
                          {c.flag} {c.name} · {c.code} · {c.dial}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {newCountryCode && (
                  <div className="rounded-md border bg-muted/40 p-3 text-xs space-y-1">
                    <p><strong>Name:</strong> {findAfricaCountry(newCountryCode)?.name}</p>
                    <p><strong>Flag:</strong> {findAfricaCountry(newCountryCode)?.flag}</p>
                    <p><strong>ISO code:</strong> {findAfricaCountry(newCountryCode)?.code}</p>
                    <p><strong>Dialing code:</strong> {findAfricaCountry(newCountryCode)?.dial}</p>
                  </div>
                )}
                <Button onClick={addCountry} className="w-full" disabled={!newCountryCode}>Save Country</Button>
              </div>
            </DialogContent>
          </Dialog>

          <p className="w-full text-[11px] text-muted-foreground">
            Only active countries appear in signup, Google signup and school registration. Deactivating a country
            blocks its users immediately without deleting any data.
          </p>
        </CardContent>
      </Card>

      {/* STEP 2 — Curricula of the country */}
      <Card>
        <CardHeader className="pb-3">
          <Step n={2} title={`Curricula${selectedCountry ? ` in ${selectedCountry.name}` : ""}`} icon={<BookOpen className="h-4 w-4" />} />
        </CardHeader>
        <CardContent className="space-y-3">
          {!countryId && <p className="text-xs text-muted-foreground">Select a country first.</p>}

          {countryId && (
            <>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {curricula.map((c) => (
                  <div
                    key={c.id}
                    className={`flex items-center justify-between gap-1 rounded-md border p-2 cursor-pointer ${curriculumId === c.id ? "border-primary bg-primary/5" : "border-border"}`}
                    onClick={() => setCurriculumId(c.id)}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{c.name}</p>
                      <p className="text-[11px] text-muted-foreground">{c.code}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7"
                        onClick={(e) => { e.stopPropagation(); setEditCurriculum({ id: c.id, code: c.code, name: c.name, description: c.description ?? "" }); }}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7"
                        onClick={async (e) => { e.stopPropagation(); if (await safeRemove("curriculum", c.id)) await refreshCurricula(); }}>
                        <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      </Button>
                    </div>
                  </div>
                ))}
                {curricula.length === 0 && <p className="text-xs text-muted-foreground">No curricula for this country yet.</p>}
              </div>

              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm"><Plus className="mr-1 h-4 w-4" /> New Curriculum</Button>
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
                    <p className="text-[11px] text-muted-foreground">
                      After saving, attach the education levels it serves in step 3.
                    </p>
                    <Button onClick={addCurriculum} className="w-full">Create Curriculum</Button>
                  </div>
                </DialogContent>
              </Dialog>

              <Dialog open={!!editCurriculum} onOpenChange={(o) => !o && setEditCurriculum(null)}>
                <DialogContent>
                  <DialogHeader><DialogTitle>Edit Curriculum</DialogTitle></DialogHeader>
                  <div className="space-y-3">
                    <Input value={editCurriculum?.code ?? ""} onChange={(e) => setEditCurriculum({ ...(editCurriculum as any), code: e.target.value })} placeholder="Code" />
                    <Input value={editCurriculum?.name ?? ""} onChange={(e) => setEditCurriculum({ ...(editCurriculum as any), name: e.target.value })} placeholder="Name" />
                  <Input value={editClass?.short_name ?? ""} onChange={(e) => setEditClass({ ...(editClass as any), short_name: e.target.value })} placeholder="Short form shown on phones (e.g. P.1)" aria-label="Short form" />
                    <Input value={editCurriculum?.description ?? ""} onChange={(e) => setEditCurriculum({ ...(editCurriculum as any), description: e.target.value })} placeholder="Description" />
                    <Button onClick={saveCurriculum} className="w-full">Save</Button>
                  </div>
                </DialogContent>
              </Dialog>
            </>
          )}
        </CardContent>
      </Card>

      {/* STEP 3 — Education levels of the curriculum */}
      <Card>
        <CardHeader className="pb-3">
          <Step n={3} title={`Education Levels${selectedCurriculum ? ` in ${selectedCurriculum.name}` : ""}`} icon={<GraduationCap className="h-4 w-4" />} />
        </CardHeader>
        <CardContent className="space-y-3">
          {!curriculumId && <p className="text-xs text-muted-foreground">Select a curriculum first.</p>}

          {curriculumId && (
            <>
              <div className="flex flex-wrap gap-2">
                {levelCatalogue.map((l) => {
                  const attached = curriculumLevelIds.includes(l.id);
                  return (
                    <div key={l.id} className="flex items-center gap-1 rounded-md border p-1">
                      <Button
                        type="button"
                        size="sm"
                        variant={attached ? "default" : "ghost"}
                        onClick={() => void toggleCurriculumLevel(l.id, !attached)}
                      >
                        {l.name}
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditLevel({ id: l.id, name: l.name })}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => void removeLevel(l.id)}>
                        <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      </Button>
                    </div>
                  );
                })}

                <Dialog open={levelDialogOpen} onOpenChange={setLevelDialogOpen}>
                  <DialogTrigger asChild>
                    <Button type="button" size="sm" variant="secondary">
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
                        Save &amp; attach to this curriculum
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>

                <Dialog open={!!editLevel} onOpenChange={(o) => !o && setEditLevel(null)}>
                  <DialogContent>
                    <DialogHeader><DialogTitle>Edit Education Level</DialogTitle></DialogHeader>
                    <div className="space-y-3">
                      <Input value={editLevel?.name ?? ""} onChange={(e) => setEditLevel({ ...(editLevel as any), name: e.target.value })} />
                      <Button onClick={saveLevelName} className="w-full">Save</Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>

              <div className="flex flex-wrap items-end gap-3 rounded-md border border-dashed p-2">
                <div className="space-y-1">
                  <Label className="text-xs">Working level (for classes &amp; subjects below)</Label>
                  <Select value={educationLevel ?? ""} onValueChange={setEducationLevel}>
                    <SelectTrigger className="h-8 w-[220px] text-xs"><SelectValue placeholder="Select level" /></SelectTrigger>
                    <SelectContent className="bg-popover z-[60]">
                      {levelCatalogue
                        .filter((l) => curriculumLevelIds.includes(l.id))
                        .map((l) => <SelectItem key={l.id} value={l.id} className="text-xs">{l.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <Button size="sm" variant="outline" onClick={makeDefault} disabled={!educationLevel}>
                  <Star className="mr-1 h-3.5 w-3.5" /> Make default for this level
                </Button>
                {defaultCurriculumId === curriculumId && educationLevel && (
                  <Badge variant="secondary" className="text-[10px]">Default for this level</Badge>
                )}
              </div>

              <p className="text-[11px] text-muted-foreground">
                Attaching a level here also enables it for {selectedCountry?.name ?? "this country"} during signup.
              </p>
            </>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* STEP 4 — Classes */}
        <Card>
          <CardHeader className="pb-3">
            <Step n={4} title="Classes" icon={<GraduationCap className="h-4 w-4" />} />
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
                    <p className="text-[11px] text-muted-foreground">{c.code}{c.short_name ? ` · Short: ${c.short_name}` : ""}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" className="h-7 w-7"
                      onClick={(e) => { e.stopPropagation(); setEditClass({ id: c.id, code: c.code, name: c.name, short_name: c.short_name ?? "" }); }}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7"
                      onClick={async (e) => { e.stopPropagation(); if (await safeRemove("class", c.id)) await refreshClasses(); }}>
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))}
              {curriculumId && educationLevel && classes.length === 0 && <p className="text-xs text-muted-foreground">No classes yet.</p>}
              {!curriculumId && <p className="text-xs text-muted-foreground">Select a curriculum first.</p>}
              {curriculumId && !educationLevel && <p className="text-xs text-muted-foreground">Attach and pick an education level first.</p>}
            </div>

            {curriculumId && educationLevel && (
              <div className="space-y-2 rounded-md border border-dashed p-2">
                <Input className="h-8 text-xs" placeholder="Class name (e.g. Year 10)" value={newClass.name}
                  onChange={(e) => setNewClass({ ...newClass, name: e.target.value, code: newClass.code || e.target.value })} />
                <Input className="h-8 text-xs" placeholder="Short form shown on phones (e.g. P.1)" value={newClass.short_name}
                  onChange={(e) => setNewClass({ ...newClass, short_name: e.target.value })} />
                <Input className="h-8 text-xs" placeholder="Code (e.g. year_10)" value={newClass.code}
                  onChange={(e) => setNewClass({ ...newClass, code: e.target.value })} />
                <Button size="sm" className="w-full" onClick={addClass}><Plus className="mr-1 h-4 w-4" /> Add Class</Button>
              </div>
            )}

            <Dialog open={!!editClass} onOpenChange={(o) => !o && setEditClass(null)}>
              <DialogContent>
                <DialogHeader><DialogTitle>Edit Class</DialogTitle></DialogHeader>
                <div className="space-y-3">
                  <Input value={editClass?.name ?? ""} onChange={(e) => setEditClass({ ...(editClass as any), name: e.target.value })} placeholder="Name" />
                  <Input value={editClass?.code ?? ""} onChange={(e) => setEditClass({ ...(editClass as any), code: e.target.value })} placeholder="Code" />
                  <Button onClick={saveClass} className="w-full">Save</Button>
                </div>
              </DialogContent>
            </Dialog>
          </CardContent>
        </Card>

        {/* STEP 5 — Subjects */}
        <Card>
          <CardHeader className="pb-3">
            <Step n={5} title="Subjects" icon={<Layers className="h-4 w-4" />} />
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-2">
              {subjects.map((s) => (
                <div key={s.id} className="flex items-center justify-between rounded-md border p-2">
                  <p className="truncate text-sm">{s.name}</p>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditSubject({ id: s.id, name: s.name })}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7"
                      onClick={async () => { if (await safeRemove("subject", s.id)) await refreshSubjects(); }}>
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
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

            <Dialog open={!!editSubject} onOpenChange={(o) => !o && setEditSubject(null)}>
              <DialogContent>
                <DialogHeader><DialogTitle>Edit Subject</DialogTitle></DialogHeader>
                <div className="space-y-3">
                  <Input value={editSubject?.name ?? ""} onChange={(e) => setEditSubject({ ...(editSubject as any), name: e.target.value })} />
                  <Button onClick={saveSubject} className="w-full">Save</Button>
                </div>
              </DialogContent>
            </Dialog>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default CurriculumManager;
