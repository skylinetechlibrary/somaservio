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

const DEFAULT_SUBJECTS = [
  'English',
  'Mathematics',
  'Science',
  'Social Studies',
  'ICT',
  'Religious Education',
  'Physical Education',
  'Music & Dance',
];

const DEFAULT_FACILITIES = [
  'Spacious Classrooms',
  'Library',
  'Computer Lab',
  'Science Laboratory',
  'Playground',
  'School Transport',
  'Dining Hall',
];

const DEFAULT_REQUIREMENTS = [
  'Previous School Report Card',
  'Birth Certificate',
  'Passport Photo',
  'Admission Fee',
  'Parent/Guardian National ID',
  'Transfer Letter (if applicable)',
];

const DEFAULT_DOWNLOADS = [
  'Academic Calendar 2025',
  'School Prospectus',
  'Fee Structure 2025',
  'Uniform Guide',
  'Admission Form',
];

const DEFAULT_MEMOS = [
  { title: 'Holiday Notice – Term Break', date: 'May 10, 2025' },
  { title: 'PTA Meeting', date: 'May 6, 2025' },
  { title: 'Sports Day', date: 'April 28, 2025' },
];

// UNEB performance data by level
const UNEB_DATA: Record<string, Array<{ year: number; candidates: number; d1: number; d2: number; d3: number; d4: number; u: number; pass: number }>> = {
  'P.7': [
    { year: 2024, candidates: 120, d1: 72, d2: 20, d3: 7, d4: 1, u: 0, pass: 99 },
    { year: 2023, candidates: 115, d1: 68, d2: 22, d3: 8, d4: 2, u: 0, pass: 98 },
    { year: 2022, candidates: 110, d1: 65, d2: 25, d3: 8, d4: 2, u: 0, pass: 98 },
    { year: 2021, candidates: 105, d1: 60, d2: 27, d3: 10, d4: 3, u: 0, pass: 97 },
    { year: 2020, candidates: 98, d1: 55, d2: 28, d3: 12, d4: 4, u: 1, pass: 95 },
  ],
  'S.4': [
    { year: 2024, candidates: 95, d1: 45, d2: 30, d3: 18, d4: 5, u: 2, pass: 96 },
    { year: 2023, candidates: 90, d1: 42, d2: 32, d3: 19, d4: 5, u: 2, pass: 96 },
    { year: 2022, candidates: 88, d1: 40, d2: 33, d3: 20, d4: 5, u: 2, pass: 96 },
    { year: 2021, candidates: 85, d1: 38, d2: 34, d3: 21, d4: 5, u: 2, pass: 96 },
    { year: 2020, candidates: 82, d1: 35, d2: 35, d3: 22, d4: 6, u: 2, pass: 95 },
  ],
  'S.6': [
    { year: 2024, candidates: 60, d1: 35, d2: 30, d3: 25, d4: 8, u: 2, pass: 97 },
    { year: 2023, candidates: 58, d1: 33, d2: 32, d3: 25, d4: 8, u: 2, pass: 97 },
    { year: 2022, candidates: 55, d1: 30, d2: 33, d3: 27, d4: 8, u: 2, pass: 96 },
    { year: 2021, candidates: 52, d1: 28, d2: 34, d3: 28, d4: 8, u: 2, pass: 96 },
    { year: 2020, candidates: 50, d1: 25, d2: 35, d3: 28, d4: 10, u: 2, pass: 95 },
  ],
};

const SchoolAcademicsTab = ({ academics, school }: SchoolAcademicsTabProps) => {
  const [showApproach, setShowApproach] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const [unebLevel, setUnebLevel] = useState<string>('P.7');
  const [calendarDate, setCalendarDate] = useState<Date | undefined>(new Date());

  // Live data from management tables
  const [dbSubjects, setDbSubjects] = useState<any[]>([]);
  const [dbUneb, setDbUneb] = useState<any[]>([]);
  const [dbRequirements, setDbRequirements] = useState<any[]>([]);
  const [dbFacilities, setDbFacilities] = useState<any[]>([]);
  const [dbDownloads, setDbDownloads] = useState<any[]>([]);
  const [dbTerms, setDbTerms] = useState<any[]>([]);
  const [dbApproaches, setDbApproaches] = useState<any[]>([]);
  const [dbAcademics, setDbAcademics] = useState<any>(academics || null);

  useEffect(() => {
    if (!school?.id) return;
    const sb: any = supabase;
    Promise.all([
      sb.from('school_subjects').select('*').eq('school_id', school.id).eq('is_active', true).order('display_order'),
      sb.from('school_uneb_results').select('*').eq('school_id', school.id).order('year', { ascending: false }),
      sb.from('school_admission_requirements').select('*').eq('school_id', school.id).order('display_order'),
      sb.from('school_facilities').select('*').eq('school_id', school.id).order('display_order'),
      sb.from('school_downloads').select('*').eq('school_id', school.id).order('display_order'),
      sb.from('school_academic_calendar').select('*').eq('school_id', school.id).order('start_date'),
      sb.from('school_learning_approaches').select('*').eq('school_id', school.id).eq('is_active', true).order('display_order'),
      sb.from('school_academics').select('*').eq('school_id', school.id).maybeSingle(),
    ]).then(([subs, uneb, reqs, facs, dls, terms, appr, acad]) => {
      setDbSubjects(subs.data || []);
      setDbUneb(uneb.data || []);
      setDbRequirements(reqs.data || []);
      setDbFacilities(facs.data || []);
      setDbDownloads(dls.data || []);
      setDbTerms(terms.data || []);
      setDbApproaches(appr.data || []);
      if (acad.data) setDbAcademics(acad.data);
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

  const subjects = dbSubjects.length
    ? dbSubjects.map((s: any) => s.name)
    : (academics?.subjects_offered?.length ? academics.subjects_offered : DEFAULT_SUBJECTS);
  const unebLevels = school.category === 'primary' ? ['P.7']
    : school.category === 'secondary' ? ['S.4', 'S.6']
    : ['P.7', 'S.4', 'S.6'];
  const unebRowsDb = dbUneb.filter((r: any) => r.level === unebLevel).map((r: any) => ({
    year: r.year, candidates: r.candidates, d1: r.div1, d2: r.div2, d3: r.div3, d4: r.div4, u: r.div_u, pass: Number(r.pass_rate) || 0,
  }));
  const unebRows = unebRowsDb.length ? unebRowsDb : (UNEB_DATA[unebLevel] || UNEB_DATA['P.7']);
  const requirements = dbRequirements.length ? dbRequirements.map((r: any) => r.name) : DEFAULT_REQUIREMENTS;
  const facilities = dbFacilities.length ? dbFacilities.map((f: any) => f.name) : DEFAULT_FACILITIES;
  const downloads = dbDownloads.length ? dbDownloads : DEFAULT_DOWNLOADS.map((t) => ({ title: t, file_url: '' }));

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
        <div
          className="w-full h-40 sm:h-52 md:h-64 bg-cover bg-center bg-muted"
          style={{
            backgroundImage: school.cover_image_url
              ? `url(${school.cover_image_url})`
              : undefined,
          }}
        />
        <div className="container mx-auto px-3 md:px-4">
          <div className="relative -mt-12 md:-mt-16 flex flex-col md:flex-row md:items-end md:gap-6">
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
                <Button className="flex-1 md:flex-none">
                  <SchoolIcon className="h-4 w-4 mr-2" />
                  Apply Now
                </Button>
                <Button variant="outline" className="flex-1 md:flex-none">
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
                {subjects.slice(0, 8).map((subject) => {
                  const key = subject.toLowerCase();
                  const meta = SUBJECT_ICONS[key] || { icon: BookOpen, color: 'text-slate-500', bg: 'bg-slate-50' };
                  const Icon = meta.icon;
                  return (
                    <div key={subject} className="flex flex-col items-center text-center">
                      <div className={`w-12 h-12 rounded-lg ${meta.bg} flex items-center justify-center mb-1.5`}>
                        <Icon className={`h-5 w-5 ${meta.color}`} />
                      </div>
                      <div className="text-[10px] leading-tight font-medium">{subject}</div>
                    </div>
                  );
                })}
              </div>
              <button className="mt-4 text-sm text-primary font-medium flex items-center gap-1 hover:underline">
                View all subjects <ArrowRight className="h-3.5 w-3.5" />
              </button>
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
                      <th colSpan={5} className="text-center font-medium py-2 px-1 border-b">Division Performance</th>
                      <th className="text-right font-medium py-2 px-1">Pass Rate (%)</th>
                    </tr>
                    <tr className="text-muted-foreground text-[10px]">
                      <th></th>
                      <th></th>
                      <th className="font-medium py-1 px-1">Div I (%)</th>
                      <th className="font-medium py-1 px-1">Div II (%)</th>
                      <th className="font-medium py-1 px-1">Div III (%)</th>
                      <th className="font-medium py-1 px-1">Div IV (%)</th>
                      <th className="font-medium py-1 px-1">U (%)</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {unebRows.map((r) => (
                      <tr key={r.year} className="border-t border-border/50">
                        <td className="py-2 px-1 font-semibold">{r.year}</td>
                        <td className="py-2 px-1">{r.candidates}</td>
                        <td className="py-2 px-1 text-center">{r.d1}%</td>
                        <td className="py-2 px-1 text-center">{r.d2}%</td>
                        <td className="py-2 px-1 text-center">{r.d3}%</td>
                        <td className="py-2 px-1 text-center">{r.d4}%</td>
                        <td className="py-2 px-1 text-center">{r.u}%</td>
                        <td className="py-2 px-1 text-right font-semibold text-emerald-600">{r.pass}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <button className="mt-3 text-sm text-primary font-medium flex items-center gap-1 hover:underline">
                View full UNEB results <ArrowRight className="h-3.5 w-3.5" />
              </button>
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
                {requirements.map((req) => (
                  <li key={req} className="flex items-start gap-2 text-sm">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
              <button className="mt-4 text-sm text-primary font-medium flex items-center gap-1 hover:underline">
                View full requirements <ArrowRight className="h-3.5 w-3.5" />
              </button>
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
                {facilities.map((f) => {
                  const Icon = FACILITY_ICONS[f] || Home;
                  return (
                    <li key={f} className="flex items-center gap-2 text-sm">
                      <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
                      <span>{f}</span>
                    </li>
                  );
                })}
              </ul>
              <button className="mt-3 text-xs text-primary font-medium flex items-center gap-1 hover:underline">
                See all facilities <ArrowRight className="h-3 w-3" />
              </button>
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
                {downloads.map((d: any, i: number) => (
                  <li key={d.id || i} className="flex items-center gap-2 text-sm">
                    <FileText className="h-4 w-4 text-red-500 shrink-0" />
                    {d.file_url ? (
                      <a href={d.file_url} target="_blank" rel="noreferrer" className="truncate hover:underline">{d.title}</a>
                    ) : (
                      <span className="truncate">{d.title}</span>
                    )}
                  </li>
                ))}
              </ul>
              <button className="mt-3 text-xs text-primary font-medium flex items-center gap-1 hover:underline">
                View all downloads <ArrowRight className="h-3 w-3" />
              </button>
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
                {DEFAULT_MEMOS.map((m) => (
                  <li key={m.title} className="flex items-start gap-2 text-sm">
                    <FileText className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="font-medium leading-tight">{m.title}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">{m.date}</div>
                    </div>
                  </li>
                ))}
              </ul>
              <button className="mt-3 text-xs text-primary font-medium flex items-center gap-1 hover:underline">
                View all memos <ArrowRight className="h-3 w-3" />
              </button>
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
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarIcon className="h-5 w-5 text-primary" />
              Academic Calendar
            </DialogTitle>
            <DialogDescription>Term dates for {academicYear}</DialogDescription>
          </DialogHeader>
          <Calendar
            mode="single"
            selected={calendarDate}
            onSelect={setCalendarDate}
            className="rounded-md border mx-auto"
          />
          <div className="space-y-2 text-sm">
            {(dbTerms.length ? dbTerms.map((t: any) => ({
              term: `${t.term_name}${t.is_current ? ' (Current)' : ''}`,
              dates: t.start_date && t.end_date ? `${t.start_date} → ${t.end_date}` : (t.description || '—'),
              id: t.id,
            })) : [
              { id: '1', term: 'Term 1', dates: 'Feb 3 – May 2, 2025' },
              { id: '2', term: 'Term 2', dates: 'May 26 – Aug 22, 2025' },
              { id: '3', term: 'Term 3', dates: 'Sep 15 – Dec 5, 2025' },
            ]).map((t: any) => (
              <div key={t.id} className="flex items-center justify-between p-2 rounded bg-muted/50">
                <span className="font-semibold">{t.term}</span>
                <span className="text-muted-foreground text-xs">{t.dates}</span>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SchoolAcademicsTab;
