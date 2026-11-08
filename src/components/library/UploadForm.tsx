import { useState, useEffect } from "react";
import { Upload, X, File as FileIcon, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import {
  EDUCATION_LEVELS,
  CLASS_LEVELS_BY_EDUCATION,
  RESOURCE_TYPES,
  TERMS,
} from "@/lib/constants";
import type { EducationLevel, ClassLevel, ResourceType } from "@/lib/constants";
import { useNavigate } from "react-router-dom";
import { useResourceTypeFilters } from "@/hooks/useResourceTypeFilters";
import { fetchSubjectsForClasses } from "@/hooks/useSyllabus";

import { uploadToR2, deleteFromR2 } from "@/lib/r2";
import ResourceSourcePicker, { type ResourceSource } from "@/components/library/ResourceSourcePicker";
import ResourceAttachmentsEditor, { persistAttachments, type PendingAttachment } from "@/components/library/ResourceAttachmentsEditor";
import RelatedResourcesPicker, { persistRelations, type RelatedRef } from "@/components/library/RelatedResourcesPicker";
import PublishAsSelector from "@/components/publish/PublishAsSelector";
import { Switch } from "@/components/ui/switch";
import { parseDemoPrice } from "@/lib/resource-pricing";
import { matchClassLevelId } from "@/lib/school-taxonomy";
import { useMyCurriculumContext } from "@/hooks/useCurriculum";
import { useLevelClasses, ENUM_CLASS_IDS } from "@/hooks/useLevelClasses";

/** Documents only — the library never accepts audio/video/archive uploads. */
const ALLOWED_DOCUMENT_EXTENSIONS = ["pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx", "txt", "csv"];


import { useFieldsDraft } from "@/hooks/useFormDraft";
import DraftRecoveryBar from "@/components/forms/DraftRecoveryBar";



interface UploadFormProps {
  onClose: () => void;
  editingResource?: any | null;
  onSaved?: () => void;
  /** Pre-selects "Publish as" this school for new uploads (e.g. from the teacher portal). */
  defaultSchoolId?: string | null;
}

const UploadForm = ({ onClose, editingResource, onSaved, defaultSchoolId = null }: UploadFormProps) => {
  const { countryId: uploaderCountryId, curriculumId: uploaderCurriculumId } = useMyCurriculumContext();
  const navigate = useNavigate();
  const isEditing = !!editingResource;
  const [user, setUser] = useState<any>(null);
  const [examBoardId, setExamBoardId] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);

  const [educationLevel, setEducationLevel] = useState<EducationLevel | ''>('');
  const [sourceName, setSourceName] = useState('');
  const [publishSchoolId, setPublishSchoolId] = useState<string | null>(
    editingResource ? (editingResource.published_school_id ?? null) : defaultSchoolId
  );
  /** Extra schools the same resource is copied to (multi-school teachers). */
  const [extraSchoolIds, setExtraSchoolIds] = useState<string[]>([]);

  // --- School publishing (only used when a school is selected in "Publish As") ---
  type SchoolClassRow = { id: string; school_id: string; name: string; streams: string[] | null; subject_ids: string[] | null };
  const [schoolClasses, setSchoolClasses] = useState<SchoolClassRow[]>([]);
  const [schoolNames, setSchoolNames] = useState<Record<string, string>>({});
  const [schoolSubjects, setSchoolSubjects] = useState<{ id: string; name: string }[]>([]);
  const [schoolLevelName, setSchoolLevelName] = useState<string>('');
  const [selectedSchoolClassIds, setSelectedSchoolClassIds] = useState<string[]>(
    editingResource?.school_class_ids ?? []
  );
  const [selectedStreams, setSelectedStreams] = useState<string[]>(editingResource?.streams ?? []);

  const [publicLibrary, setPublicLibrary] = useState<boolean>(
    editingResource ? editingResource.public_library !== false : true
  );
  const [isFree, setIsFree] = useState<boolean>(editingResource?.is_free !== false);
  const [priceInput, setPriceInput] = useState<string>(
    editingResource?.is_free === false && Number(editingResource?.price) > 0 ? String(editingResource.price) : ''
  );
  const [isPublic, setIsPublic] = useState<boolean>(editingResource?.is_public !== false);

  const [title, setTitle] = useState(editingResource?.title || '');
  const [resourceType, setResourceType] = useState<ResourceType | ''>(editingResource?.resource_type || '');
  const [resourceTypeOptions, setResourceTypeOptions] = useState<{ id: string; name: string }[]>(
    RESOURCE_TYPES.map(rt => ({ id: rt.id, name: rt.name }))
  );
  const [term, setTerm] = useState<string>(editingResource?.term || '');
  const [selectedClasses, setSelectedClasses] = useState<string[]>(
    editingResource?.class_levels?.length ? editingResource.class_levels :
    editingResource?.class_level ? [editingResource.class_level] : []
  );
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(
    editingResource?.subjects?.length ? editingResource.subjects :
    editingResource?.subject && editingResource.subject !== 'all' ? [editingResource.subject] : []
  );
  const [allSubjects, setAllSubjects] = useState<boolean>(editingResource?.subject === 'all');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [paperCategory, setPaperCategory] = useState<string>(editingResource?.paper_category || '');
  const [source, setSource] = useState<ResourceSource>({
    source_type: editingResource?.source_type || null,
    source_name: editingResource?.source_name || null,
    source_ref_id: editingResource?.source_ref_id || null,
  });
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [related, setRelated] = useState<RelatedRef[]>([]);
  const { toast } = useToast();

  // Load admin-managed resource types (falls back to constants if fetch fails)
  useEffect(() => {
    (async () => {
      const { data, error } = await (supabase as any)
        .from('resource_types')
        .select('id, name, active, display_order')
        .eq('active', true)
        .order('display_order');
      if (!error && data && data.length > 0) {
        setResourceTypeOptions(data.map((r: any) => ({ id: r.id, name: r.name })));
      }
    })();
  }, []);

  // Past-paper sub-categories (BOT/MID/EOT for all; UNEB/MOCK for candidate classes)
  const { options: paperCategoryOptions } = useResourceTypeFilters(
    resourceType === 'past_papers' ? 'past_papers' : null,
    'paper_category',
    selectedClasses,
  );


  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast({ title: "Authentication Required", description: "Please login to upload resources.", variant: "destructive" });
        navigate("/auth");
        return;
      }
      const { data: profile } = await supabase
        .from('profiles').select('first_name, last_name, education_level').eq('id', session.user.id).single();
      const fullName = profile ? `${profile.first_name} ${profile.last_name}`.trim() : '';
      const profileLevel = (profile?.education_level as EducationLevel | null) || '';
      if (!profileLevel) {
        toast({ title: "Education level required", description: "Please set your education level on your profile.", variant: "destructive" });
        navigate("/auth");
        return;
      }
      setSourceName(fullName);
      setEducationLevel(profileLevel);
      const { data: roles } = await supabase.from('user_roles').select('role').eq('user_id', session.user.id);
      if (roles?.some(r => r.role === 'exam_board')) {
        const { data: eb } = await supabase.from('exam_boards').select('id').eq('user_id', session.user.id).single();
        setExamBoardId(eb?.id || null);
      }
      setUser(session.user);
      setChecking(false);
    })();
  }, []);

  const { classes: availableClasses } = useLevelClasses(uploaderCurriculumId, educationLevel || null);

  // Subjects come ONLY from the admin-managed syllabus_subjects table (library taxonomy)
  // for the effective classes. When publishing for a school, the school's classes are
  // mapped onto library class levels so the library subject list is used — never the
  // school's own subject list.
  const [availableSubjects, setAvailableSubjects] = useState<string[]>([]);
  const [loadingSubjects, setLoadingSubjects] = useState(false);
  const targetSchoolIds = publishSchoolId ? [publishSchoolId, ...extraSchoolIds.filter(id => id !== publishSchoolId)] : [];
  const subjectClasses = (() => {
    if (!publishSchoolId) return selectedClasses;
    // A library class explicitly picked wins: show only that class's library subjects.
    if (selectedClasses.length > 0) return selectedClasses;
    return Array.from(new Set(
      schoolClasses
        .filter(c => selectedSchoolClassIds.includes(c.id))
        .map(c => matchClassLevelId(c.name))
        .filter((v): v is string => Boolean(v)),
    ));
  })();
  useEffect(() => {
    let cancelled = false;
    if (subjectClasses.length === 0) { setAvailableSubjects([]); return; }
    setLoadingSubjects(true);
    (async () => {
      try {
        const rows = await fetchSubjectsForClasses(subjectClasses);
        if (cancelled) return;
        setAvailableSubjects(Array.from(new Set(rows.map(r => r.name))).sort());
      } catch (error) {
        if (cancelled) return;
        console.error('Failed to load subjects:', error);
        setAvailableSubjects([]);
      }
      if (!cancelled) setLoadingSubjects(false);
    })();
    return () => { cancelled = true; };
  }, [subjectClasses.join('|')]);


  // Load the authoritative academic configuration for every selected school
  useEffect(() => {
    let cancelled = false;
    if (!publishSchoolId) {
      setSchoolClasses([]); setSchoolSubjects([]); setSchoolLevelName(''); setSchoolNames({});
      setSelectedSchoolClassIds([]); setSelectedStreams([]); setExtraSchoolIds([]);
      setPublicLibrary(true);
      return;
    }
    const ids = [publishSchoolId, ...extraSchoolIds.filter(id => id !== publishSchoolId)];
    (async () => {
      const [{ data: schools }, { data: classes }, { data: subjects }] = await Promise.all([
        supabase.from('schools').select('id, name, education_level, category').in('id', ids),
        supabase.from('school_classes').select('id, school_id, name, streams, subject_ids').in('school_id', ids).order('name'),
        supabase.from('school_subjects').select('id, name').in('school_id', ids).eq('is_active', true).order('name'),
      ]);
      if (cancelled) return;
      const primary = ((schools as any[]) || []).find(s => s.id === publishSchoolId);
      const lvl = primary?.education_level as EducationLevel | null;
      if (lvl) setEducationLevel(lvl);
      setSchoolLevelName(
        EDUCATION_LEVELS.find(l => l.id === (lvl || educationLevel))?.name || 'All levels',
      );
      const nameMap: Record<string, string> = {};
      ((schools as any[]) || []).forEach(s => { nameMap[s.id] = s.name; });
      setSchoolNames(nameMap);
      const rows = ((classes as any[]) || []) as SchoolClassRow[];
      setSchoolClasses(rows);
      setSelectedSchoolClassIds(prev => prev.filter(id => rows.some(r => r.id === id)));
      setSchoolSubjects(((subjects as any[]) || []).map(s => ({ id: s.id, name: s.name })));
    })();
    return () => { cancelled = true; };
  }, [publishSchoolId, extraSchoolIds.join(',')]);

  const selectedSchoolClasses = schoolClasses.filter(c => selectedSchoolClassIds.includes(c.id));
  const availableStreams = Array.from(new Set(
    selectedSchoolClasses.flatMap(c => (c.streams || []).filter(Boolean)),
  ));
  const classesBySchool = targetSchoolIds.map(sid => ({
    schoolId: sid,
    name: schoolNames[sid] || 'School',
    classes: schoolClasses.filter(c => c.school_id === sid),
  }));


  const toggleSchoolClass = (id: string) => {
    setSelectedSchoolClassIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
    setSelectedStreams([]);
  };
  const toggleStream = (s: string) => {
    setSelectedStreams(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]);
  };

  const toggleClass = (id: string) => {
    setSelectedClasses(prev => prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]);
  };
  const toggleSubject = (s: string) => {
    setAllSubjects(false);
    setSelectedSubjects(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]);
  };
  const toggleAllClasses = () => {
    setSelectedClasses(selectedClasses.length === availableClasses.length ? [] : availableClasses.map(c => c.id));
  };
  const toggleAllSubjects = () => {
    if (allSubjects) { setAllSubjects(false); }
    else { setAllSubjects(true); setSelectedSubjects([]); }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // Library resources are documents only — no audio, video, archives, etc.
    const ext = (file.name.split(".").pop() || "").toLowerCase();
    if (!ALLOWED_DOCUMENT_EXTENSIONS.includes(ext)) {
      e.target.value = "";
      toast({
        title: "Unsupported file type",
        description: "Only document files are allowed: PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, TXT, CSV.",
        variant: "destructive",
      });
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      toast({ title: "File too large", description: "Max 50MB.", variant: "destructive" });
      return;
    }
    setSelectedFile(file);
  };


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const noSubjects = !allSubjects && selectedSubjects.length === 0;
    if (publishSchoolId) {
      if (!title || !resourceType || !term || selectedSchoolClassIds.length === 0 || noSubjects) {
        toast({ title: "Missing information", description: "Title, type, term, at least one school class and one subject (or All Subjects) are required.", variant: "destructive" });
        return;
      }
      const missing = classesBySchool.find(
        g => !selectedSchoolClassIds.some(id => g.classes.some(c => c.id === id)),
      );
      if (missing) {
        toast({ title: "Select classes", description: `Choose at least one class for ${missing.name}.`, variant: "destructive" });
        return;
      }

    } else if (!title || !resourceType || !term || selectedClasses.length === 0 || noSubjects) {
      toast({ title: "Missing information", description: "Title, type, term, at least one class and one subject (or All Subjects) are required.", variant: "destructive" });
      return;
    }
    if (resourceType === 'past_papers' && !paperCategory) {
      toast({ title: "Paper category required", description: "Select a paper category (e.g. BOT, MID, EOT, UNEB, MOCK).", variant: "destructive" });
      return;
    }
    if (!isEditing && !selectedFile) {
      toast({ title: "Missing file", description: "Please select a file to upload.", variant: "destructive" });
      return;
    }
    let demoPrice = 0;
    if (!isFree) {
      const parsed = parseDemoPrice(priceInput);
      if ("error" in parsed) {
        toast({ title: "Demo price required", description: parsed.error, variant: "destructive" });
        return;
      }
      demoPrice = parsed.price;
    }

    setUploading(true);
    try {
      let filePath = editingResource?.file_path as string | undefined;
      let fileType = editingResource?.file_type as string | undefined;
      let fileSize = editingResource?.file_size as number | undefined;

      if (selectedFile) {
        const ext = selectedFile.name.split('.').pop();
        const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${ext}`;
        const newPath = `resources/${fileName}`;
        await uploadToR2('library-resources', newPath, selectedFile, selectedFile.type);
        // If replacing, delete old file
        if (isEditing && editingResource?.file_path) {
          await deleteFromR2('library-resources', editingResource.file_path).catch(() => {});
        }
        filePath = newPath;
        fileType = selectedFile.type;
        fileSize = selectedFile.size;
      }

      // Library classification. For school publishing we derive it from the
      // school's own classes unless the uploader picked library classes explicitly.
      const derivedLibraryClasses = publishSchoolId
        ? (selectedClasses.length > 0
            ? selectedClasses
            : Array.from(new Set(
                selectedSchoolClasses
                  .map(c => matchClassLevelId(c.name))
                  .filter((v): v is string => Boolean(v)),
              )))
        : selectedClasses;
      const fallbackClass = (CLASS_LEVELS_BY_EDUCATION[educationLevel as EducationLevel] || [])[0]?.id;
      const libraryClasses = derivedLibraryClasses.length > 0
        ? derivedLibraryClasses
        : (fallbackClass ? [fallbackClass] : []);
      // `class_level` is a legacy Postgres enum: admin-created curriculum classes
      // (free-text codes) would be rejected, so only ever write an enum member.
      const legacyClassLevel =
        libraryClasses.find((c) => ENUM_CLASS_IDS.has(c)) ??
        (fallbackClass && ENUM_CLASS_IDS.has(fallbackClass) ? fallbackClass : null);

      const payload: any = {
        title,
        education_level: educationLevel,
        class_level: legacyClassLevel, // legacy single value for backward compat
        class_levels: libraryClasses,
        resource_type: resourceType,
        subject: allSubjects ? 'all' : selectedSubjects[0],
        subjects: allSubjects ? [] : selectedSubjects,
        term,
        source_name: source.source_name || sourceName || null,
        source_type: source.source_type,
        source_ref_id: source.source_ref_id,
        file_path: filePath,
        file_type: fileType,
        file_size: fileSize,
        exam_board_id: examBoardId,
        status: 'approved',
        paper_category: resourceType === 'past_papers' ? paperCategory : null,
        // Publish-As: where the content is published. Uploader identity is kept separate.
        published_school_id: publishSchoolId,
        published_as: publishSchoolId ? 'school' : 'user',
        // School distribution (ignored by the backend for personal content)
        school_class_ids: publishSchoolId ? selectedSchoolClassIds : [],
        streams: publishSchoolId ? selectedStreams : [],
        public_library: publishSchoolId ? publicLibrary : true,
        is_free: isFree,
        price: isFree ? 0 : demoPrice,
        is_public: isPublic,
      };

      // Never blank out an existing tag when the uploader profile is incomplete.
      if (uploaderCountryId) payload.country_id = uploaderCountryId;
      if (uploaderCurriculumId) payload.curriculum_id = uploaderCurriculumId;



      let savedId: string | undefined = editingResource?.id;
      if (isEditing) {
        const { data: updatedRows, error } = await supabase
          .from('resources')
          .update(payload)
          .eq('id', editingResource.id)
          .select('id');
        if (error) throw error;
        if (!updatedRows || updatedRows.length === 0) {
          throw new Error("You don't have permission to edit this resource, or it no longer exists.");
        }
        toast({ title: "Resource updated", description: `${title} has been updated.` });
      } else {
        payload.uploader_id = user.id;
        payload.owner_user_id = user.id;

        // One row per targeted school so the resource shows up on every school
        // page, dashboard and learner class that was selected.
        const rows = publishSchoolId
          ? targetSchoolIds.map(sid => ({
              ...payload,
              published_school_id: sid,
              school_class_ids: schoolClasses
                .filter(c => c.school_id === sid && selectedSchoolClassIds.includes(c.id))
                .map(c => c.id),
            }))
          : [payload];

        const { data: inserted, error } = await supabase.from('resources').insert(rows).select('id');
        if (error) {
          if (filePath) await deleteFromR2('library-resources', filePath);
          throw error;
        }
        savedId = (inserted as any[])?.[0]?.id;
        toast({
          title: "Upload successful",
          description: rows.length > 1
            ? `${title} was published to ${rows.length} schools.`
            : `${title} is now in the library.`,
        });
      }


      // Persist attachments & related resources (best-effort; failures don't block save)
      if (savedId) {
        try { await persistAttachments(savedId, user.id, attachments); } catch (e) { console.warn('attachments persist failed', e); }
        try { await persistRelations(savedId, related); } catch (e) { console.warn('relations persist failed', e); }
      }
      draft.clear();
      onSaved?.();
      onClose();
    } catch (error: any) {
      console.error('Upload error:', error);
      toast({ title: isEditing ? "Update failed" : "Upload failed", description: error?.message || "Please try again.", variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  // Unsaved-work protection: keep the typed metadata recoverable across
  // reloads / tab restores. Files are never persisted (see sanitizeDraft).
  const draft = useFieldsDraft(
    isEditing ? `resource-edit:${editingResource?.id}` : "resource-upload",
    {
      title: [title, setTitle],
      resourceType: [resourceType, setResourceType as any],
      term: [term, setTerm],
      paperCategory: [paperCategory, setPaperCategory],
      selectedClasses: [selectedClasses, setSelectedClasses],
      selectedSubjects: [selectedSubjects, setSelectedSubjects],
      allSubjects: [allSubjects, setAllSubjects],
      selectedSchoolClassIds: [selectedSchoolClassIds, setSelectedSchoolClassIds],
      selectedStreams: [selectedStreams, setSelectedStreams],
      publicLibrary: [publicLibrary, setPublicLibrary],
      isFree: [isFree, setIsFree],
      priceInput: [priceInput, setPriceInput],
      isPublic: [isPublic, setIsPublic],
      source: [source, setSource as any],
    },
    { enabled: !checking },
  );

  if (checking) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  const subjectsSection = (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label>Subjects *</Label>
        <Button type="button" variant="ghost" size="sm" onClick={toggleAllSubjects} className="h-7 text-xs">
          {allSubjects ? 'Unselect All' : 'Select All Subjects'}
        </Button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-3 rounded-lg border bg-muted/30 max-h-56 overflow-y-auto">
        {loadingSubjects ? (
          <p className="text-xs text-muted-foreground col-span-full">Loading subjects from syllabus…</p>
        ) : availableSubjects.length === 0 ? (
          <p className="text-xs text-muted-foreground col-span-full">
            No library subjects assigned to the selected class(es) yet. Ask an admin to add them under Syllabus Manager.
          </p>
        ) : (
          availableSubjects.map(s => (
            <label key={s} className="flex items-center gap-2 cursor-pointer text-sm">
              <Checkbox checked={allSubjects || selectedSubjects.includes(s)} disabled={allSubjects} onCheckedChange={() => toggleSubject(s)} />
              <span>{s}</span>
            </label>
          ))
        )}
      </div>
      {(allSubjects || selectedSubjects.length > 0) && (
        <div className="flex flex-wrap gap-1">
          {allSubjects ? (
            <Badge className="gap-1"><Check className="h-3 w-3" /> All Subjects</Badge>
          ) : (
            selectedSubjects.map(s => (
              <Badge key={s} variant="secondary" className="gap-1">
                {s}
                <button type="button" onClick={() => toggleSubject(s)} className="hover:text-destructive">
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ))
          )}
        </div>
      )}
    </div>
  );



  return (
    <div className="max-w-2xl mx-auto">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5" />
              {isEditing ? 'Edit Resource' : 'Upload Educational Resource'}
            </CardTitle>
            <Button variant="ghost" size="sm" onClick={onClose}><X className="h-4 w-4" /></Button>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            {draft.hasDraft && (
              <DraftRecoveryBar
                onRestore={draft.restoreInto}
                onDiscard={draft.discard}
                label="You have an unsaved resource draft. Restore it?"
              />
            )}
            <PublishAsSelector
              value={publishSchoolId}
              onChange={setPublishSchoolId}
              extraSchoolIds={extraSchoolIds}
              onExtraSchoolIdsChange={setExtraSchoolIds}
              disabled={uploading}
            />

            <div className="space-y-2">
              <Label>Education Level</Label>
              <Input value={EDUCATION_LEVELS.find(l => l.id === educationLevel)?.name || schoolLevelName || ''} disabled className="bg-muted cursor-not-allowed" />
              <p className="text-xs text-muted-foreground">
                {publishSchoolId ? "Set by the school and cannot be changed." : "Locked to your registered level."}
              </p>
            </div>

            {/* ---------------- School publishing ---------------- */}
            {publishSchoolId && (
              <>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>School Classes *</Label>
                    <Button type="button" variant="ghost" size="sm" className="h-7 text-xs"
                      onClick={() => {
                        setSelectedStreams([]);
                        setSelectedSchoolClassIds(
                          selectedSchoolClassIds.length === schoolClasses.length ? [] : schoolClasses.map(c => c.id),
                        );
                      }}>
                      {selectedSchoolClassIds.length === schoolClasses.length && schoolClasses.length > 0 ? 'Clear All' : 'Select All Classes'}
                    </Button>
                  </div>
                  {schoolClasses.length === 0 ? (
                    <p className="text-xs text-muted-foreground p-3 rounded-lg border bg-muted/30">This school has no classes yet. Add classes in the School Dashboard.</p>
                  ) : (
                    <div className="space-y-3">
                      {classesBySchool.map(group => (
                        <div key={group.schoolId} className="p-3 rounded-lg border bg-muted/30">
                          {classesBySchool.length > 1 && (
                            <div className="text-xs font-semibold mb-2">{group.name}</div>
                          )}
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {group.classes.length === 0 ? (
                              <p className="text-xs text-muted-foreground col-span-full">No classes configured for this school.</p>
                            ) : group.classes.map(cls => (
                              <label key={cls.id} className="flex items-center gap-2 cursor-pointer text-sm">
                                <Checkbox checked={selectedSchoolClassIds.includes(cls.id)} onCheckedChange={() => toggleSchoolClass(cls.id)} />
                                <span>{cls.name}</span>
                              </label>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>


                {availableStreams.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label>Streams</Label>
                      <Button type="button" variant="ghost" size="sm" className="h-7 text-xs"
                        onClick={() => setSelectedStreams(selectedStreams.length === availableStreams.length ? [] : [...availableStreams])}>
                        {selectedStreams.length === availableStreams.length ? 'Clear All' : 'All Streams'}
                      </Button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-3 rounded-lg border bg-muted/30">
                      {availableStreams.map(s => (
                        <label key={s} className="flex items-center gap-2 cursor-pointer text-sm">
                          <Checkbox checked={selectedStreams.includes(s)} onCheckedChange={() => toggleStream(s)} />
                          <span>{s}</span>
                        </label>
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground">Leave empty to share with every stream of the selected classes.</p>
                  </div>
                )}
              </>
            )}

            {/* Subjects come right after the school classes/streams when publishing for a school */}
            {publishSchoolId && selectedSchoolClassIds.length > 0 && subjectsSection}

            {/* Publish to the public Library (school uploads) — shown above resource type */}
            {publishSchoolId && (
              <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
                <div>
                  <Label>Also publish to the Public Library</Label>
                  <p className="text-xs text-muted-foreground">The school keeps ownership; the resource just becomes discoverable in the Library.</p>
                </div>
                <Switch checked={publicLibrary} onCheckedChange={setPublicLibrary} />
              </div>
            )}

            {/* Library classes multi-select (personal content, or school content also going to the Library) */}

            {(!publishSchoolId || publicLibrary) && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>{publishSchoolId ? 'Library Classes' : 'Classes *'}</Label>
                <Button type="button" variant="ghost" size="sm" onClick={toggleAllClasses} className="h-7 text-xs">
                  {selectedClasses.length === availableClasses.length ? 'Clear All' : 'Select All Classes'}
                </Button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-3 rounded-lg border bg-muted/30">
                {availableClasses.map(cls => (
                  <label key={cls.id} className="flex items-center gap-2 cursor-pointer text-sm">
                    <Checkbox checked={selectedClasses.includes(cls.id)} onCheckedChange={() => toggleClass(cls.id)} />
                    <span>{cls.name}</span>
                  </label>
                ))}
              </div>
              {publishSchoolId && (
                <p className="text-xs text-muted-foreground">Used for Library filtering. Left empty, we match your school classes automatically.</p>
              )}
              {selectedClasses.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {selectedClasses.map(id => {
                    const cls = availableClasses.find(c => c.id === id);
                    return (
                      <Badge key={id} variant="secondary" className="gap-1">
                        {cls?.name || id}
                        <button type="button" onClick={() => toggleClass(id)} className="hover:text-destructive">
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    );
                  })}
                </div>
              )}
            </div>
            )}

            {/* Subjects multi-select (personal uploads: after library classes) */}
            {!publishSchoolId && selectedClasses.length > 0 && subjectsSection}


            <div className="space-y-2">
              <Label>Resource Type *</Label>
              <Select value={resourceType} onValueChange={(v) => setResourceType(v as ResourceType)}>
                <SelectTrigger><SelectValue placeholder="Select resource type" /></SelectTrigger>
                <SelectContent>
                  {resourceTypeOptions.map(rt => <SelectItem key={rt.id} value={rt.id}>{rt.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            {resourceType === 'past_papers' && (
              <div className="space-y-2">
                <Label>Paper Category *</Label>
                <Select value={paperCategory} onValueChange={setPaperCategory}>
                  <SelectTrigger>
                    <SelectValue placeholder={paperCategoryOptions.length === 0 ? "No categories available" : "Select paper category"} />
                  </SelectTrigger>
                  <SelectContent>
                    {paperCategoryOptions.map(o => (
                      <SelectItem key={o.option_id} value={o.option_id}>{o.option_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  UNEB and Mock past papers are only available for candidate classes (P7, S4, S6).
                </p>
              </div>
            )}


            <div className="space-y-2">
              <Label>Term *</Label>
              <Select value={term} onValueChange={setTerm}>
                <SelectTrigger><SelectValue placeholder="Select term" /></SelectTrigger>
                <SelectContent>
                  {TERMS.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                  <SelectItem value="all">All Terms</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Source/Author Name</Label>
              <Input value={sourceName} disabled className="bg-muted cursor-not-allowed" />
            </div>

            <div className="space-y-2">
              <Label>Resource Title *</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Enter a descriptive title" required />
            </div>

            <div className="space-y-2">
              <Label>{isEditing ? 'Replace File (optional)' : 'File *'}</Label>
              <div className="relative border-2 border-dashed border-muted-foreground/25 rounded-lg p-6">
                <div className="text-center">
                  {selectedFile ? (
                    <div className="flex items-center justify-center gap-2 text-sm">
                      <FileIcon className="h-4 w-4" />
                      <span>{selectedFile.name}</span>
                      <span className="text-muted-foreground">({(selectedFile.size / 1024 / 1024).toFixed(2)} MB)</span>
                      <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedFile(null)}><X className="h-4 w-4" /></Button>
                    </div>
                  ) : isEditing && editingResource?.file_path ? (
                    <>
                      <FileIcon className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                      <p className="text-sm text-muted-foreground">Current file kept. Click to replace.</p>
                    </>
                  ) : (
                    <>
                      <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                      <p className="text-sm text-muted-foreground mb-2">Click to select a file or drag and drop</p>
                      <p className="text-xs text-muted-foreground">Documents only — PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, TXT, CSV (Max 50MB)</p>
                    </>
                  )}
                  <input type="file" onChange={handleFileChange}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv" />
                </div>
              </div>
            </div>

            <ResourceSourcePicker value={source} onChange={setSource} />
            <ResourceAttachmentsEditor parentResourceId={editingResource?.id} value={attachments} onChange={setAttachments} />
            <RelatedResourcesPicker currentResourceId={editingResource?.id} value={related} onChange={setRelated} />

            {/* Visibility */}
            <div className="space-y-3 rounded-lg border p-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <Label>Free Resource</Label>
                  <p className="text-xs text-muted-foreground">
                    {isFree ? "Learners can view and download it at no cost." : "Paid: view-only, no downloads, screenshots blocked."}
                  </p>
                </div>
                <Switch checked={isFree} onCheckedChange={setIsFree} />
              </div>
              {!isFree && (
                <div className="space-y-1.5 rounded-md bg-muted/50 p-2.5">
                  <Label htmlFor="resource-demo-price">Demo price (UGX)</Label>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-muted-foreground">UGX</span>
                    <Input
                      id="resource-demo-price"
                      inputMode="numeric"
                      placeholder="e.g. 1,000"
                      value={priceInput}
                      onChange={(e) => setPriceInput(e.target.value.replace(/[^\d,]/g, ''))}
                      className="h-9"
                    />
                    <span className="text-sm text-muted-foreground">/=</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">Demo only — payments aren't live yet, so no money is collected.</p>
                </div>
              )}
              <div className="flex items-center justify-between gap-3">
                <div>
                  <Label>Public — visible to all users</Label>
                  <p className="text-xs text-muted-foreground">If off, only authorised learners/members can see it.</p>
                </div>
                <Switch checked={isPublic} onCheckedChange={setIsPublic} />
              </div>
            </div>



            <div className="flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
              <Button type="submit" disabled={uploading}>
                {uploading ? (
                  <><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary-foreground mr-2"></div>{isEditing ? 'Saving...' : 'Uploading...'}</>
                ) : (
                  <><Upload className="h-4 w-4 mr-2" />{isEditing ? 'Save Changes' : 'Upload Resource'}</>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

export default UploadForm;
