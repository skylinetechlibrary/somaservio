import { SchoolHero } from '@/components/schools/SchoolHero';
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Calendar } from '@/components/ui/calendar';
import {
  BookOpen,
  GraduationCap,
  CalendarDays,
  Users,
  TrendingUp,
  School as SchoolIcon,
  Lightbulb,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronRight,
  Wrench,
  Download,
  FileText,
  BookMarked,
  Phone,
  Mail,
  MapPin,
  Clock,
  ArrowRight,
  Beaker,
  Monitor,
  Cross,
  PersonStanding,
  Music,
  Calculator,
  Globe2,
  Home,
  Utensils,
  Car,
  Trees,
  FlaskConical,
  MapPin as MapPinIcon,
  Star,
} from 'lucide-react';
import type { SchoolAcademics, School } from '../types';
import { Badge } from '@/components/ui/badge';
import { SchoolApplicationDialog } from '../SchoolApplicationDialog';

interface SchoolAcademicsTabProps {
  academics: SchoolAcademics | null;
  school: School;
}

const CURRICULUM_LABELS: Record<string, string> = {
  local: 'Local Curriculum (UNEB)',
  cambridge: 'Cambridge International',
  international: 'International Baccalaureate',
  mixed: 'Mixed Curriculum',
};

const SUBJECT_ICONS: Record<string, { icon: any; color: string; bg: string }> = {
  english: { icon: BookOpen, color: 'text-blue-500', bg: 'bg-blue-50' },
  mathematics: { icon: Calculator, color: 'text-green-500', bg: 'bg-green-50' },
  science: { icon: FlaskConical, color: 'text-purple-500', bg: 'bg-purple-50' },
  'social studies': { icon: Globe2, color: 'text-orange-500', bg: 'bg-orange-50' },
  ict: { icon: Monitor, color: 'text-sky-500', bg: 'bg-sky-50' },
  'religious education': { icon: Cross, color: 'text-rose-500', bg: 'bg-rose-50' },
  'physical education': { icon: PersonStanding, color: 'text-amber-500', bg: 'bg-amber-50' },
  'music & dance': { icon: Music, color: 'text-pink-500', bg: 'bg-pink-50' },
};

const FACILITY_ICONS: Record<string, any> = {
  'Spacious Classrooms': Home,
  Library: BookMarked,
  'Computer Lab': Monitor,
  'Science Laboratory': Beaker,
  Playground: Trees,
  'School Transport': Car,
  'Dining Hall': Utensils,
};

/** Primary levels (P.7) use UNEB divisions; secondary levels (S.4 / S.6) use letter grades. */
export const isSecondaryLevel = (level?: string | null) =>
  String(level || '').trim().toUpperCase().startsWith('S');

const DIVISION_COLUMNS = [
  { key: 'div1', label: 'Div I (%)', short: 'D1' },
  { key: 'div2', label: 'Div II (%)', short: 'D2' },
  { key: 'div3', label: 'Div III (%)', short: 'D3' },
  { key: 'div4', label: 'Div IV (%)', short: 'D4' },
  { key: 'div_u', label: 'U (%)', short: 'U' },
];

const GRADE_COLUMNS = [
  { key: 'grade_a', label: 'A (%)', short: 'A' },
  { key: 'grade_b', label: 'B (%)', short: 'B' },
  { key: 'grade_c', label: 'C (%)', short: 'C' },
  { key: 'grade_d', label: 'D (%)', short: 'D' },
  { key: 'grade_e', label: 'E (%)', short: 'E' },
  { key: 'grade_f', label: 'F (%)', short: 'F' },
];

const gradeColumnsFor = (level?: string | null) =>
  isSecondaryLevel(level) ? GRADE_COLUMNS : DIVISION_COLUMNS;


const SchoolAcademicsTab = ({ academics, school }: SchoolAcademicsTabProps) => {
  const [showApproach, setShowApproach] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const [showApplyDialog, setShowApplyDialog] = useState(false);
  const [unebLevel, setUnebLevel] = useState<string>(school.category === 'secondary' ? 'S.4' : 'P.7');
  const [calendarDate, setCalendarDate] = useState<Date | undefined>(new Date());

  const handleContact = () => {
    if ((school as any).whatsapp) {
      const digits = String((school as any).whatsapp).replace(/\D/g, '');
      const msg = encodeURIComponent(`Hello ${school.name}, I would like to make an inquiry.`);
      window.open(`https://wa.me/${digits}?text=${msg}`, '_blank', 'noopener,noreferrer');
    } else if (school.phone) {
      window.location.href = `tel:${school.phone}`;
    }
  };

  // View-all dialog toggles
  const [showAllSubjects, setShowAllSubjects] = useState(false);
  const [showAllFacilities, setShowAllFacilities] = useState(false);
  const [showAllRequirements, setShowAllRequirements] = useState(false);
  const [showAllDownloads, setShowAllDownloads] = useState(false);
  const [showAllUneb, setShowAllUneb] = useState(false);
  const [showAllMemos, setShowAllMemos] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<any>(null);


  // Live data from management tables
  const [dbSubjects, setDbSubjects] = useState<any[]>([]);
  const [dbUneb, setDbUneb] = useState<any[]>([]);
  const [dbRequirements, setDbRequirements] = useState<any[]>([]);
  const [dbFacilities, setDbFacilities] = useState<any[]>([]);
  const [dbDownloads, setDbDownloads] = useState<any[]>([]);
  const [dbTerms, setDbTerms] = useState<any[]>([]);
  const [dbApproaches, setDbApproaches] = useState<any[]>([]);
  const [dbAcademics, setDbAcademics] = useState<any>(academics || null);
  const [dbMemos, setDbMemos] = useState<any[]>([]);

  useEffect(() => {
    if (!school?.id) return;
    const sb: any = supabase;
    Promise.all([
      sb.from('school_subjects').select('*').eq('school_id', school.id).eq('is_active', true).order('display_order'),
      sb.from('school_uneb_results').select('*').eq('school_id', school.id).order('year', { ascending: false }),
      sb.from('school_admission_requirements').select('*').eq('school_id', school.id).order('display_order'),
      sb.from('school_facilities').select('*').eq('school_id', school.id).order('display_order'),
      sb.from('school_downloads').select('*').eq('school_id', school.id).eq('status', 'active').order('display_order'),
      sb.from('school_academic_calendar').select('*').eq('school_id', school.id),
      sb.from('school_learning_approaches').select('*').eq('school_id', school.id).eq('is_active', true).order('display_order'),
      sb.from('school_academics').select('*').eq('school_id', school.id).maybeSingle(),
      sb.from('school_updates').select('*').eq('school_id', school.id).eq('is_published', true).order('created_at', { ascending: false }).limit(20),
    ]).then(([subs, uneb, reqs, facs, dls, terms, appr, acad, memos]) => {
      setDbSubjects(subs.data || []);
      setDbUneb(uneb.data || []);
      setDbRequirements(reqs.data || []);
      setDbFacilities(facs.data || []);
      setDbDownloads(dls.data || []);
      setDbTerms(terms.data || []);
      setDbApproaches(appr.data || []);
      if (acad.data) setDbAcademics(acad.data);
      setDbMemos(memos.data || []);
    });
  }, [school?.id]);

  const curriculumLabel = CURRICULUM_LABELS[school.curriculum] || 'Local Curriculum (UNEB)';
  const academicYear = dbAcademics?.academic_year || '2025 – 2026';
  const levelsOffered = dbAcademics?.levels_offered
    || (school.category === 'primary' ? 'P.1 – P.7'
    : school.category === 'secondary' ? 'S.1 – S.6'
    : school.category === 'nursery' ? 'Baby – Top'
    : 'Baby – S.6');
  const schoolType = school.boarding_type || 'Day & Boarding';
  const promotionRate = dbAcademics?.promotion_rate || '96%';

  const subjects: string[] = dbSubjects.length
    ? dbSubjects.map((s: any) => s.name)
    : (academics?.subjects_offered?.length ? academics.subjects_offered : []);
  const unebLevels = school.category === 'primary' ? ['P.7']
    : school.category === 'secondary' ? ['S.4', 'S.6']
    : ['P.7', 'S.4', 'S.6'];

  // Default the Performance filter to a level that actually has records
  // (S.4 preferred over S.6 for secondary schools).
  useEffect(() => {
    if (!dbUneb.length) return;
    const available = unebLevels.filter(l => dbUneb.some((r: any) => r.level === l));
    if (!available.length) return;
    if (!available.includes(unebLevel)) setUnebLevel(available[0]);
  }, [dbUneb]);

  const activeCols = gradeColumnsFor(unebLevel);
  const unebRows = dbUneb.filter((r: any) => r.level === unebLevel);
  const requirements: string[] = dbRequirements.map((r: any) => r.name);
  const facilities: string[] = dbFacilities.map((f: any) => f.name);
  const downloads = dbDownloads;

  const overviewCards = [
    { icon: GraduationCap, label: 'Curriculum', value: curriculumLabel, color: 'text-blue-500' },
    { icon: CalendarDays, label: 'Academic Year', value: academicYear, color: 'text-purple-500' },
    { icon: Users, label: 'Levels Offered', value: levelsOffered, color: 'text-indigo-500' },
    { icon: TrendingUp, label: 'Promotion Rate', value: promotionRate, color: 'text-emerald-500' },
    { icon: SchoolIcon, label: 'School Type', value: schoolType, color: 'text-sky-500' },
  ];

  return (
    <div className="bg-muted/30 min-h-screen">
      {/* Hero Section */}
      <div className="relative">
        <div className="container mx-auto px-3 md:px-4 pt-4">
          <SchoolHero
            badge="Academics"
            title={(school as any).hero_academics_title}
            message={(school as any).hero_academics_message}
            defaultMessage={`Explore the academic programmes, subjects, performance and learning approach at ${school.name || 'our school'}.`}
            imageUrl={(school as any).hero_academics_image_url || school.cover_image_url}
          />
        </div>

        <div className="container mx-auto px-3 md:px-4">
          <div className="relative mt-4 md:mt-5 flex flex-col md:flex-row md:items-end md:gap-6">

            {/* Logo */}
            <div className="mx-auto md:mx-0 w-28 h-28 md:w-36 md:h-36 rounded-2xl bg-background shadow-lg border border-border/60 p-2 shrink-0 flex items-center justify-center overflow-hidden">
              {school.logo_url ? (
                <img
                  src={school.logo_url}
                  alt={`${school.name} logo`}
                  className="w-full h-full object-contain"
                />
              ) : (
                <GraduationCap className="w-12 h-12 text-primary" />
              )}
            </div>

            {/* Title + meta + CTAs */}
            <div className="flex-1 mt-3 md:mt-0 md:pb-2 flex flex-col md:flex-row md:items-end md:justify-between gap-3">
              <div className="text-center md:text-left min-w-0">
                <h1 className="text-xl md:text-2xl lg:text-3xl font-bold truncate">
                  {school.name}
                </h1>
                <div className="mt-1 flex items-center justify-center md:justify-start gap-1.5 text-sm text-muted-foreground">
                  <MapPinIcon className="h-4 w-4 text-rose-500" />
                  <span className="truncate">
                    {school.address || school.district || 'Uganda'}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center justify-center md:justify-start gap-2 flex-wrap">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Star
                        key={i}
                        className={`h-4 w-4 ${
                          i <= Math.round(school.average_rating || 0)
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-muted-foreground/40'
                        }`}
                      />
                    ))}
                    <span className="text-sm font-semibold ml-1">
                      {(school.average_rating || 0).toFixed(1)}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      ({school.ratings_count || 0} reviews)
                    </span>
                  </div>
                </div>
                <div className="mt-2 flex justify-center md:justify-start">
                  <Badge variant="secondary" className="bg-primary/10 text-primary border-0 font-medium">
                    {curriculumLabel}
                  </Badge>
                </div>
              </div>

              <div className="flex gap-2 md:gap-3 md:shrink-0 mt-2 md:mt-0">
                <Button className="flex-1 md:flex-none" onClick={() => setShowApplyDialog(true)}>
                  <SchoolIcon className="h-4 w-4 mr-2" />
                  Apply Now
                </Button>
                <Button variant="outline" className="flex-1 md:flex-none" onClick={handleContact}>
                  <Phone className="h-4 w-4 mr-2" />
                  Contact School
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-3 md:px-4 py-4 md:py-6 space-y-4 md:space-y-5">

        {/* Academic Overview */}
        <Card className="shadow-sm border-border/60">
          <CardContent className="p-4 md:p-5">
            <div className="flex items-center gap-2 mb-4">
              <GraduationCap className="h-5 w-5 text-primary" />
              <h2 className="text-base md:text-lg font-bold">Academic Overview</h2>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-7 gap-3">
              {overviewCards.map((card) => (
                <div key={card.label} className="flex items-start gap-2.5 p-2">
                  <div className={`shrink-0 w-9 h-9 rounded-lg bg-primary/5 flex items-center justify-center ${card.color}`}>
                    <card.icon className="h-[18px] w-[18px]" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] text-muted-foreground leading-tight">{card.label}</div>
                    <div className="text-sm font-semibold leading-tight mt-0.5 truncate">{card.value}</div>
                  </div>
                </div>
              ))}

              {/* Learning Approach button */}
              <button
                onClick={() => setShowApproach(true)}
                className="flex items-start gap-2.5 p-2 rounded-lg border-2 border-primary/60 hover:bg-primary/5 transition text-left"
              >
                <div className="shrink-0 w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                  <Lightbulb className="h-[18px] w-[18px]" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] text-muted-foreground leading-tight">Learning Approach</div>
                  <div className="text-sm font-semibold leading-tight mt-0.5 text-primary">Our Approach</div>
                </div>
                <ArrowRight className="h-4 w-4 text-primary shrink-0 mt-2" />
              </button>

              {/* Academic Calendar button */}
              <button
                onClick={() => setShowCalendar(true)}
                className="flex items-start gap-2.5 p-2 rounded-lg hover:bg-muted/60 transition text-left"
              >
                <div className="shrink-0 w-9 h-9 rounded-lg bg-primary/5 flex items-center justify-center text-rose-500">
                  <CalendarIcon className="h-[18px] w-[18px]" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] text-muted-foreground leading-tight">Academic Calendar</div>
                  <div className="text-sm font-semibold leading-tight mt-0.5 text-primary">View Term Dates</div>
                </div>
                <ArrowRight className="h-4 w-4 text-primary shrink-0 mt-2" />
              </button>
            </div>
          </CardContent>
        </Card>

        {/* Row: Subjects | UNEB | Admission Requirements */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-5">
          {/* Subjects Offered */}
          <Card className="lg:col-span-4 shadow-sm border-border/60">
            <CardContent className="p-4 md:p-5">
              <div className="flex items-center gap-2 mb-4">
                <BookOpen className="h-5 w-5 text-primary" />
                <h3 className="font-bold">Subjects Offered</h3>
              </div>
              <div className="grid grid-cols-4 gap-2.5">
                {subjects.slice(0, 12).map((subject, idx) => {
                  const key = subject.toLowerCase();
                  const meta = SUBJECT_ICONS[key] || { icon: BookOpen, color: 'text-slate-500', bg: 'bg-slate-50' };
                  const Icon = meta.icon;
                  return (
                    <div
                      key={subject}
                      className={`flex-col items-center text-center ${idx >= 8 ? 'hidden lg:flex' : 'flex'}`}
                    >
                      <div className={`w-12 h-12 rounded-lg ${meta.bg} flex items-center justify-center mb-1.5`}>
                        <Icon className={`h-5 w-5 ${meta.color}`} />
                      </div>
                      <div className="text-[10px] leading-tight font-medium">{subject}</div>
                    </div>
                  );
                })}
              </div>
              {subjects.length > 8 && (
                <button onClick={() => setShowAllSubjects(true)} className="mt-4 text-sm text-primary font-medium flex items-center gap-1 hover:underline">
                  View all subjects <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}

            </CardContent>
          </Card>

          {/* UNEB Performance */}
          <Card className="lg:col-span-5 shadow-sm border-border/60">
            <CardContent className="p-4 md:p-5">
              <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-primary" />
                  <h3 className="font-bold">
                    UNEB Performance <span className="text-muted-foreground font-normal text-sm">(Previous Years)</span>
                  </h3>
                </div>
                <Select value={unebLevel} onValueChange={setUnebLevel}>
                  <SelectTrigger className="h-8 w-auto min-w-[110px] text-xs">
                    <SelectValue placeholder="Level" />
                  </SelectTrigger>
                  <SelectContent>
                    {unebLevels.map((lvl) => (
                      <SelectItem key={lvl} value={lvl}>Level: {lvl}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="overflow-x-auto -mx-1">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-muted-foreground">
                      <th className="text-left font-medium py-2 px-1">Year</th>
                      <th className="text-left font-medium py-2 px-1">No. of Candidates</th>
                      <th colSpan={activeCols.length} className="text-center font-medium py-2 px-1 border-b">
                        {isSecondaryLevel(unebLevel) ? 'Grade Performance' : 'Division Performance'}
                      </th>
                      <th className="text-right font-medium py-2 px-1">Pass Rate (%)</th>
                    </tr>
                    <tr className="text-muted-foreground text-[10px]">
                      <th></th>
                      <th></th>
                      {activeCols.map(c => (
                        <th key={c.key} className="font-medium py-1 px-1">{c.label}</th>
                      ))}
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {unebRows.length === 0 && (
                      <tr><td colSpan={activeCols.length + 3} className="py-4 text-center text-muted-foreground">No records for this level yet.</td></tr>
                    )}
                    {unebRows.slice(0, 5).map((r: any) => (
                      <tr key={r.id || r.year} className="border-t border-border/50">
                        <td className="py-2 px-1 font-semibold">{r.year}</td>
                        <td className="py-2 px-1">{r.candidates}</td>
                        {activeCols.map(c => (
                          <td key={c.key} className="py-2 px-1 text-center">{r[c.key] ?? 0}%</td>
                        ))}
                        <td className="py-2 px-1 text-right font-semibold text-emerald-600">{Number(r.pass_rate) || 0}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {dbUneb.length > 0 && (
                <button onClick={() => setShowAllUneb(true)} className="mt-3 text-sm text-primary font-medium flex items-center gap-1 hover:underline">
                  View full UNEB results <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </CardContent>
          </Card>

          {/* Admission Requirements */}
          <Card className="lg:col-span-3 shadow-sm border-border/60">
            <CardContent className="p-4 md:p-5">
              <div className="flex items-center gap-2 mb-4">
                <FileText className="h-5 w-5 text-primary" />
                <h3 className="font-bold">Admission Requirements</h3>
              </div>
              <ul className="space-y-2.5">
                {requirements.length === 0 && <li className="text-sm text-muted-foreground">No requirements listed yet.</li>}
                {requirements.slice(0, 6).map((req) => (
                  <li key={req} className="flex items-start gap-2 text-sm">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
              {requirements.length > 6 && (
                <button onClick={() => setShowAllRequirements(true)} className="mt-4 text-sm text-primary font-medium flex items-center gap-1 hover:underline">
                  View full requirements <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Bottom row: Facilities | Downloads | Memo Board | Contact | Location */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 md:gap-5">
          {/* School Facilities */}
          <Card className="shadow-sm border-border/60">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-3">
                <Wrench className="h-[18px] w-[18px] text-primary" />
                <h3 className="font-bold text-sm">School Facilities</h3>
              </div>
              <ul className="space-y-2.5">
                {facilities.length === 0 && <li className="text-sm text-muted-foreground">No facilities yet.</li>}
                {facilities.slice(0, 6).map((f) => {
                  const Icon = FACILITY_ICONS[f] || Home;
                  return (
                    <li key={f} className="flex items-center gap-2 text-sm">
                      <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
                      <span>{f}</span>
                    </li>
                  );
                })}
              </ul>
              {facilities.length > 6 && (
                <button onClick={() => setShowAllFacilities(true)} className="mt-3 text-xs text-primary font-medium flex items-center gap-1 hover:underline">
                  View more <ArrowRight className="h-3 w-3" />
                </button>
              )}
            </CardContent>
          </Card>

          {/* Downloads */}
          <Card className="shadow-sm border-border/60">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-3">
                <Download className="h-[18px] w-[18px] text-primary" />
                <h3 className="font-bold text-sm">Downloads</h3>
              </div>
              <ul className="space-y-2.5">
                {downloads.length === 0 && <li className="text-sm text-muted-foreground">No documents yet.</li>}
                {downloads.slice(0, 8).map((d: any) => (
                  <li key={d.id}>
                    <button
                      onClick={() => setPreviewDoc(d)}
                      className="w-full flex items-center gap-2 text-sm text-left hover:underline"
                    >
                      <FileText className="h-4 w-4 text-red-500 shrink-0" />
                      <span className="truncate">{d.title}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {downloads.length > 8 && (
                <button onClick={() => setShowAllDownloads(true)} className="mt-3 text-xs text-primary font-medium flex items-center gap-1 hover:underline">
                  View more <ArrowRight className="h-3 w-3" />
                </button>
              )}
            </CardContent>
          </Card>

          {/* Memo Board */}
          <Card className="shadow-sm border-border/60">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-3">
                <BookMarked className="h-[18px] w-[18px] text-primary" />
                <h3 className="font-bold text-sm">Memo Board</h3>
              </div>
              <ul className="space-y-3">
                {dbMemos.length === 0 && <li className="text-xs text-muted-foreground">No memos yet.</li>}
                {dbMemos.slice(0, 4).map((m: any) => (
                  <li key={m.id} className="flex items-start gap-2 text-sm">
                    <FileText className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="font-medium leading-tight line-clamp-2">{m.title}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">{new Date(m.event_date || m.created_at).toLocaleDateString()}</div>
                    </div>
                  </li>
                ))}
              </ul>
              {dbMemos.length > 4 && (
                <button onClick={() => setShowAllMemos(true)} className="mt-3 text-xs text-primary font-medium flex items-center gap-1 hover:underline">
                  View more <ArrowRight className="h-3 w-3" />
                </button>
              )}
            </CardContent>
          </Card>

          {/* Contact Information */}
          <Card className="shadow-sm border-border/60">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-3">
                <Phone className="h-[18px] w-[18px] text-primary" />
                <h3 className="font-bold text-sm">Contact Information</h3>
              </div>
              <ul className="space-y-3 text-sm">
                <li className="flex items-start gap-2">
                  <MapPin className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs text-muted-foreground">Address</div>
                    <div>{school.address || `${school.district}, Uganda`}</div>
                  </div>
                </li>
                {school.phone && (
                  <li className="flex items-start gap-2">
                    <Phone className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs text-muted-foreground">Phone</div>
                      <a href={`tel:${school.phone}`} className="hover:underline">{school.phone}</a>
                    </div>
                  </li>
                )}
                {school.email && (
                  <li className="flex items-start gap-2">
                    <Mail className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-xs text-muted-foreground">Email</div>
                      <a href={`mailto:${school.email}`} className="hover:underline truncate block">{school.email}</a>
                    </div>
                  </li>
                )}
                <li className="flex items-start gap-2">
                  <Clock className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs text-muted-foreground">Hours</div>
                    <div>{dbAcademics?.office_days && dbAcademics?.office_hours ? `${dbAcademics.office_days}: ${dbAcademics.office_hours}` : (dbAcademics?.office_hours || dbAcademics?.office_days || 'Mon – Fri: 8:00 AM – 5:00 PM')}</div>
                  </div>
                </li>
              </ul>
              <button className="mt-3 text-xs text-primary font-medium flex items-center gap-1 hover:underline">
                View on map <ArrowRight className="h-3 w-3" />
              </button>
            </CardContent>
          </Card>

          {/* Location */}
          <Card className="shadow-sm border-border/60 overflow-hidden">
            <CardContent className="p-4 pb-3">
              <div className="flex items-center gap-2 mb-3">
                <MapPin className="h-[18px] w-[18px] text-primary" />
                <h3 className="font-bold text-sm">Location</h3>
              </div>
              <div className="relative aspect-square rounded-lg overflow-hidden bg-muted">
                {school.location_lat && school.location_lng ? (
                  <iframe
                    title="School location"
                    src={`https://www.google.com/maps?q=${school.location_lat},${school.location_lng}&z=14&output=embed`}
                    className="w-full h-full border-0"
                    loading="lazy"
                  />
                ) : (
                  <iframe
                    title="School location"
                    src={`https://www.google.com/maps?q=${encodeURIComponent(school.address || school.district || 'Kampala, Uganda')}&z=13&output=embed`}
                    className="w-full h-full border-0"
                    loading="lazy"
                  />
                )}
              </div>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(school.address || school.name)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 text-xs text-primary font-medium flex items-center gap-1 hover:underline"
              >
                Open in Google Maps <ArrowRight className="h-3 w-3" />
              </a>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Learning Approach Dialog */}
      <Dialog open={showApproach} onOpenChange={setShowApproach}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lightbulb className="h-5 w-5 text-primary" />
              Our Learning Approach
            </DialogTitle>
            <DialogDescription>
              How {school.name} nurtures each learner.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 text-sm text-muted-foreground">
            {dbAcademics?.learning_approach_summary ? (
              <p>{dbAcademics.learning_approach_summary}</p>
            ) : (
              <p>
                At {school.name}, we combine the rigor of the {curriculumLabel} with a
                learner-centered pedagogy that develops the whole child — academically, socially,
                emotionally, and spiritually.
              </p>
            )}
            <div className="grid gap-3">
              {(dbApproaches.length ? dbApproaches : [
                { id: '1', title: 'Inquiry-Based Learning', description: 'Learners are guided to ask questions, investigate, and build understanding through discovery.' },
                { id: '2', title: 'Continuous Assessment', description: 'Weekly assessments, projects, and remedial support ensure no learner is left behind.' },
                { id: '3', title: 'Character & Values', description: 'Daily assemblies, mentorship, and community service instill integrity and responsibility.' },
                { id: '4', title: 'Talents & Co-Curricular', description: 'Sports, music, drama, debate, and clubs help every child discover their unique strengths.' },
              ]).map((item: any) => (
                <div key={item.id || item.title} className="p-3 rounded-lg bg-muted/50">
                  <div className="font-semibold text-foreground text-sm mb-1">{item.title}</div>
                  <div className="text-xs">{item.description || item.desc}</div>
                </div>
              ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Academic Calendar Dialog */}
      <Dialog open={showCalendar} onOpenChange={setShowCalendar}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarIcon className="h-5 w-5 text-primary" />
              Academic Calendar
            </DialogTitle>
            <DialogDescription>Academic Year {academicYear}</DialogDescription>
          </DialogHeader>

          {(() => {
            const terms = dbTerms.filter((t: any) => (t.entry_type || 'term') === 'term')
              .sort((a: any, b: any) => (a.start_date || '').localeCompare(b.start_date || ''));
            const events = dbTerms.filter((t: any) => t.entry_type === 'event')
              .sort((a: any, b: any) => (a.event_date || '').localeCompare(b.event_date || ''));
            const todayISO = new Date().toISOString().slice(0, 10);
            const upcoming = events.filter((e: any) => (e.event_date || '') >= todayISO);
            const previous = events.filter((e: any) => (e.event_date || '') < todayISO);
            const groupBy = (arr: any[], key: string) => arr.reduce((m: any, x: any) => { (m[x[key] || 'Other'] ||= []).push(x); return m; }, {});
            const byType = groupBy(events, 'event_type');

            return (
              <div className="space-y-5 text-sm">
                {/* Terms */}
                <section>
                  <h4 className="font-semibold mb-2">Terms</h4>
                  {terms.length === 0 && <p className="text-xs text-muted-foreground">No terms set.</p>}
                  <div className="space-y-2">
                    {terms.map((t: any) => (
                      <div key={t.id} className="flex items-center justify-between p-2 rounded bg-muted/50">
                        <span className="font-semibold">
                          {t.term_name}
                          {t.is_current && <span className="ml-2 text-xs text-emerald-600">(Current)</span>}
                        </span>
                        <span className="text-muted-foreground text-xs">
                          {t.start_date && t.end_date ? `${t.start_date} → ${t.end_date}` : (t.description || '—')}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Upcoming events */}
                <section>
                  <h4 className="font-semibold mb-2">Upcoming Events</h4>
                  {upcoming.length === 0 && <p className="text-xs text-muted-foreground">No upcoming events.</p>}
                  <div className="space-y-2">
                    {upcoming.map((e: any) => (
                      <div key={e.id} className="flex items-start justify-between p-2 rounded border">
                        <div>
                          <div className="font-medium">{e.event_title} <span className="text-xs text-muted-foreground">· {e.event_type}</span></div>
                          {e.event_description && <div className="text-xs text-muted-foreground">{e.event_description}</div>}
                        </div>
                        <div className="text-xs text-muted-foreground shrink-0 ml-2">{e.event_date}</div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Grouped by type */}
                {['Holiday', 'Examination', 'School Event', 'Meeting'].map(type => byType[type]?.length ? (
                  <section key={type}>
                    <h4 className="font-semibold mb-2">{type}s</h4>
                    <div className="space-y-2">
                      {byType[type].map((e: any) => (
                        <div key={e.id} className="flex items-start justify-between p-2 rounded border">
                          <div>
                            <div className="font-medium">{e.event_title}</div>
                            {e.event_description && <div className="text-xs text-muted-foreground">{e.event_description}</div>}
                          </div>
                          <div className="text-xs text-muted-foreground shrink-0 ml-2">{e.event_date}</div>
                        </div>
                      ))}
                    </div>
                  </section>
                ) : null)}

                {/* Previous events */}
                {previous.length > 0 && (
                  <section>
                    <h4 className="font-semibold mb-2">Previous Events</h4>
                    <div className="space-y-2">
                      {previous.map((e: any) => (
                        <div key={e.id} className="flex items-start justify-between p-2 rounded bg-muted/30">
                          <div>
                            <div className="font-medium">{e.event_title} <span className="text-xs text-muted-foreground">· {e.event_type}</span></div>
                            {e.event_description && <div className="text-xs text-muted-foreground">{e.event_description}</div>}
                          </div>
                          <div className="text-xs text-muted-foreground shrink-0 ml-2">{e.event_date}</div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Download */}
                {(dbAcademics?.academic_calendar_url || dbAcademics?.academic_calendar_link) && (
                  <div className="pt-2 border-t">
                    <a
                      href={dbAcademics.academic_calendar_url || dbAcademics.academic_calendar_link}
                      target="_blank"
                      rel="noreferrer"
                      download
                    >
                      <Button className="w-full">
                        <Download className="h-4 w-4 mr-2" />
                        Download Calendar
                      </Button>
                    </a>
                  </div>
                )}
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* View All Subjects */}
      <Dialog open={showAllSubjects} onOpenChange={setShowAllSubjects}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>All Subjects</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {subjects.map((s) => {
              const meta = SUBJECT_ICONS[s.toLowerCase()] || { icon: BookOpen, color: 'text-slate-500', bg: 'bg-slate-50' };
              const Icon = meta.icon;
              return (
                <div key={s} className="flex flex-col items-center text-center p-2 rounded-lg border">
                  <div className={`w-10 h-10 rounded-lg ${meta.bg} flex items-center justify-center mb-1.5`}>
                    <Icon className={`h-5 w-5 ${meta.color}`} />
                  </div>
                  <div className="text-xs font-medium">{s}</div>
                </div>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>

      {/* View All Facilities */}
      <Dialog open={showAllFacilities} onOpenChange={setShowAllFacilities}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>All Facilities</DialogTitle></DialogHeader>
          <ul className="space-y-2">
            {dbFacilities.map((f: any) => {
              const Icon = FACILITY_ICONS[f.name] || Home;
              return (
                <li key={f.id} className="flex items-start gap-2 p-2 rounded border">
                  <Icon className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                  <div>
                    <div className="font-medium text-sm">{f.name}</div>
                    {f.description && <div className="text-xs text-muted-foreground">{f.description}</div>}
                  </div>
                </li>
              );
            })}
          </ul>
        </DialogContent>
      </Dialog>

      {/* View All Requirements */}
      <Dialog open={showAllRequirements} onOpenChange={setShowAllRequirements}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Full Admission Requirements</DialogTitle></DialogHeader>
          <ul className="space-y-2">
            {dbRequirements.map((r: any) => (
              <li key={r.id} className="flex items-start gap-2 text-sm">
                <CheckCircle2 className={`h-4 w-4 shrink-0 mt-0.5 ${r.is_required ? 'text-emerald-500' : 'text-muted-foreground'}`} />
                <span>{r.name} {!r.is_required && <span className="text-xs text-muted-foreground">(optional)</span>}</span>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>

      {/* View All UNEB */}
      <Dialog open={showAllUneb} onOpenChange={setShowAllUneb}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Full UNEB Results</DialogTitle></DialogHeader>
          {unebLevels.map(lvl => {
            const rows = dbUneb.filter((r: any) => r.level === lvl);
            if (!rows.length) return null;
            const cols = gradeColumnsFor(lvl);
            return (
              <div key={lvl} className="mb-4">
                <h4 className="font-semibold text-sm mb-2">Level: {lvl}</h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-muted-foreground border-b">
                        <th className="text-left py-1 px-1">Year</th>
                        <th className="text-left py-1 px-1">Candidates</th>
                        {cols.map(c => <th key={c.key} className="py-1 px-1">{c.short}</th>)}
                        <th className="text-right py-1 px-1">Pass %</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r: any) => (
                        <tr key={r.id} className="border-t border-border/50">
                          <td className="py-1 px-1 font-semibold">{r.year}</td>
                          <td className="py-1 px-1">{r.candidates}</td>
                          {cols.map(c => <td key={c.key} className="py-1 px-1 text-center">{r[c.key] ?? 0}%</td>)}
                          <td className="py-1 px-1 text-right font-semibold text-emerald-600">{Number(r.pass_rate).toFixed(0)}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </DialogContent>
      </Dialog>

      {/* View All Downloads */}
      <Dialog open={showAllDownloads} onOpenChange={setShowAllDownloads}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>All Downloads</DialogTitle></DialogHeader>
          <ul className="space-y-2">
            {downloads.map((d: any) => (
              <li key={d.id}>
                <button
                  onClick={() => { setPreviewDoc(d); setShowAllDownloads(false); }}
                  className="w-full flex items-center gap-3 p-2 rounded-md border hover:bg-muted/50 text-left"
                >
                  <FileText className="h-5 w-5 text-red-500 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-sm truncate">{d.title}</div>
                    <div className="text-xs text-muted-foreground truncate">
                      {[d.category, d.mime_type, d.file_size ? `${(d.file_size / 1024).toFixed(0)} KB` : null].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>

      {/* View All Memos */}
      <Dialog open={showAllMemos} onOpenChange={setShowAllMemos}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Memo Board</DialogTitle></DialogHeader>
          <ul className="space-y-2">
            {dbMemos.map((m: any) => (
              <li key={m.id} className="flex items-start gap-2 text-sm p-2 rounded border">
                <FileText className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="font-medium leading-tight">{m.title}</div>
                  {m.content && <div className="text-xs text-muted-foreground mt-0.5 line-clamp-3">{m.content}</div>}
                  <div className="text-xs text-muted-foreground mt-0.5">{new Date(m.event_date || m.created_at).toLocaleDateString()}</div>
                </div>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>

      {/* Download Preview */}
      <Dialog open={!!previewDoc} onOpenChange={(o) => !o && setPreviewDoc(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-red-500" />
              {previewDoc?.title}
            </DialogTitle>
            <DialogDescription>
              {[previewDoc?.category, previewDoc?.mime_type, previewDoc?.file_size ? `${(previewDoc.file_size / 1024).toFixed(0)} KB` : null].filter(Boolean).join(' · ')}
            </DialogDescription>
          </DialogHeader>
          {previewDoc?.file_url && (
            <div className="flex-1 min-h-[60vh] bg-muted rounded overflow-hidden">
              {previewDoc.mime_type?.startsWith('image/') ? (
                <img src={previewDoc.file_url} alt={previewDoc.title} className="w-full h-full object-contain" />
              ) : (
                <iframe src={previewDoc.file_url} title={previewDoc.title} className="w-full h-full border-0" />
              )}
            </div>
          )}
          <div className="pt-3 flex justify-end">
            <Button
              onClick={() => {
                if (!previewDoc?.file_url) return;
                const a = document.createElement('a');
                a.href = previewDoc.file_url;
                a.download = previewDoc.title || 'download';
                a.rel = 'noreferrer';
                document.body.appendChild(a);
                a.click();
                a.remove();
              }}
            >
              <Download className="h-4 w-4 mr-2" />Download
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <SchoolApplicationDialog
        school={school}
        open={showApplyDialog}
        onOpenChange={setShowApplyDialog}
      />
    </div>
  );
};

export default SchoolAcademicsTab;
