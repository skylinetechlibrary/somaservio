import { useState, useMemo } from 'react';
import { format } from 'date-fns';
import {
  Bell,
  Calendar,
  Trophy,
  Megaphone,
  LayoutGrid,
  AlertTriangle,
  Clock,
  MapPin,
  ChevronRight,
} from 'lucide-react';
import type { SchoolUpdate, School } from '../types';

interface SchoolUpdatesTabProps {
  updates: SchoolUpdate[];
  school?: School | null;
}

type Category = 'all' | 'announcement' | 'event' | 'achievement' | 'notice';

const normalizeType = (t: string): Category => {
  if (t === 'event') return 'event';
  if (t === 'achievement') return 'achievement';
  if (t === 'notice' || t === 'academic') return 'notice';
  return 'announcement';
};

const SchoolUpdatesTab = ({ updates, school }: SchoolUpdatesTabProps) => {
  const [active, setActive] = useState<Category>('all');

  const grouped = useMemo(() => {
    const by = { announcement: [], event: [], achievement: [], notice: [] } as Record<
      Exclude<Category, 'all'>,
      SchoolUpdate[]
    >;
    for (const u of updates) by[normalizeType(u.update_type)].push(u);
    return by;
  }, [updates]);

  const categoryCards = [
    { key: 'all' as const, label: 'All Updates', sub: 'View all updates', Icon: LayoutGrid, tint: 'bg-blue-50 text-blue-600' },
    { key: 'announcement' as const, label: 'Announcements', sub: 'Important information', Icon: Megaphone, tint: 'bg-blue-50 text-blue-600' },
    { key: 'event' as const, label: 'Events', sub: 'Upcoming & past events', Icon: Calendar, tint: 'bg-emerald-50 text-emerald-600' },
    { key: 'achievement' as const, label: 'Achievements', sub: 'Our proud moments', Icon: Trophy, tint: 'bg-amber-50 text-amber-600' },
    { key: 'notice' as const, label: 'Notices', sub: 'Important notices', Icon: Bell, tint: 'bg-rose-50 text-rose-600' },
  ];

  const showSection = (cat: Exclude<Category, 'all'>) => active === 'all' || active === cat;

  return (
    <div className="container mx-auto px-3 sm:px-4 py-4 sm:py-6 space-y-5 sm:space-y-6">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0b1f4a] via-[#0e2a63] to-[#123680] text-white">
        <div className="relative grid grid-cols-1 md:grid-cols-[1.3fr_1fr] items-center">
          <div className="p-5 sm:p-8 md:p-10 z-10">
            <span className="inline-block px-3 py-1 rounded-full bg-amber-400/95 text-[11px] sm:text-xs font-semibold text-slate-900">
              Stay Informed
            </span>
            <h1 className="mt-3 text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight">
              School Updates
            </h1>
            <p className="mt-2 sm:mt-3 text-sm sm:text-base text-white/85 max-w-xl leading-relaxed">
              Stay up to date with the latest announcements, events, achievements and important
              notices from {school?.name || 'our school'}.
            </p>
          </div>
          <div className="relative h-40 sm:h-52 md:h-64 md:min-h-full">
            {school?.cover_image_url ? (
              <img
                src={school.cover_image_url}
                alt=""
                className="absolute inset-0 h-full w-full object-cover [mask-image:radial-gradient(ellipse_at_right,black_60%,transparent_100%)]"
              />
            ) : (
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_right,#1e3a8a_0%,transparent_70%)]" />
            )}
            <div className="absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-[#0b1f4a] to-transparent md:block hidden" />
          </div>
        </div>
      </section>

      {/* Category overview */}
      <div className="rounded-2xl border bg-card p-3 sm:p-4">
        <div className="grid grid-cols-5 gap-2 sm:gap-3">
          {categoryCards.map(({ key, label, sub, Icon, tint }) => {
            const isActive = active === key;
            return (
              <button
                key={key}
                onClick={() => setActive(key)}
                className={`group flex flex-col items-center sm:items-start gap-1.5 sm:gap-2 rounded-xl px-1.5 py-2 sm:p-3 text-center sm:text-left transition ${
                  isActive ? 'bg-muted/60' : 'hover:bg-muted/40'
                }`}
              >
                <div className={`h-9 w-9 sm:h-10 sm:w-10 rounded-lg grid place-items-center ${tint}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className={`text-[11px] sm:text-sm font-semibold leading-tight truncate ${isActive ? 'text-primary' : ''}`}>
                    {label}
                  </div>
                  <div className="hidden sm:block text-xs text-muted-foreground truncate">{sub}</div>
                  <div className="sm:hidden text-[10px] text-muted-foreground truncate">{sub.split(' ')[0]}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sections grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
        {showSection('announcement') && (
          <SectionCard
            title="Announcements"
            Icon={Megaphone}
            iconTint="text-blue-600"
            items={grouped.announcement}
            renderItem={(u) => <AnnouncementRow key={u.id} u={u} accent="bg-blue-500" />}
            viewAllLabel="View all announcements"
            emptyLabel="No announcements yet"
          />
        )}
        {showSection('event') && (
          <SectionCard
            title="Upcoming Events"
            Icon={Calendar}
            iconTint="text-emerald-600"
            items={grouped.event}
            renderItem={(u) => <EventRow key={u.id} u={u} />}
            viewAllLabel="View all events"
            emptyLabel="No events scheduled"
          />
        )}
        {showSection('achievement') && (
          <SectionCard
            title="Achievements"
            Icon={Trophy}
            iconTint="text-amber-500"
            items={grouped.achievement}
            renderItem={(u) => <AnnouncementRow key={u.id} u={u} accent="bg-amber-500" showImage />}
            viewAllLabel="View all achievements"
            emptyLabel="No achievements posted yet"
          />
        )}
        {showSection('notice') && (
          <SectionCard
            title="Notices"
            Icon={Bell}
            iconTint="text-rose-600"
            items={grouped.notice}
            renderItem={(u) => <NoticeRow key={u.id} u={u} />}
            viewAllLabel="View all notices"
            emptyLabel="No notices posted"
          />
        )}
      </div>

      {/* Quote footer */}
      <section className="rounded-2xl bg-blue-50/70 border p-4 sm:p-6 flex items-start gap-3 sm:gap-4">
        <div className="text-4xl sm:text-5xl leading-none text-blue-400 font-serif select-none">“</div>
        <div>
          <p className="text-sm sm:text-base italic text-slate-700">
            Education is the most powerful weapon which you can use to change the world.
          </p>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">— Nelson Mandela</p>
        </div>
      </section>
    </div>
  );
};

const SectionCard = <T,>({
  title,
  Icon,
  iconTint,
  items,
  renderItem,
  viewAllLabel,
  emptyLabel,
}: {
  title: string;
  Icon: React.ElementType;
  iconTint: string;
  items: SchoolUpdate[];
  renderItem: (u: SchoolUpdate) => React.ReactNode;
  viewAllLabel: string;
  emptyLabel: string;
}) => {
  const [showAll, setShowAll] = useState(false);
  const list = showAll ? items : items.slice(0, 3);
  return (
    <div className="rounded-2xl border bg-card flex flex-col">
      <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b">
        <div className="flex items-center gap-2">
          <Icon className={`h-5 w-5 ${iconTint}`} />
          <h3 className="font-semibold text-sm sm:text-base">{title}</h3>
        </div>
        {items.length > 3 && (
          <button
            onClick={() => setShowAll((s) => !s)}
            className="text-xs sm:text-sm font-medium text-primary hover:underline"
          >
            {showAll ? 'Show less' : 'View all'}
          </button>
        )}
      </div>
      <div className="p-3 sm:p-4 flex-1 space-y-3">
        {list.length === 0 ? (
          <p className="text-xs sm:text-sm text-muted-foreground text-center py-6">{emptyLabel}</p>
        ) : (
          list.map(renderItem)
        )}
      </div>
      {items.length > 3 && (
        <button
          onClick={() => setShowAll((s) => !s)}
          className="flex items-center justify-center gap-1 border-t py-2.5 text-xs sm:text-sm font-medium text-primary hover:bg-muted/40"
        >
          {viewAllLabel} <ChevronRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );
};

const AnnouncementRow = ({
  u,
  accent,
  showImage,
}: {
  u: SchoolUpdate;
  accent: string;
  showImage?: boolean;
}) => (
  <div className="flex gap-3">
    {u.image_url ? (
      <img
        src={u.image_url}
        alt=""
        loading="lazy"
        className="h-16 w-20 sm:h-[68px] sm:w-[86px] rounded-md object-cover shrink-0"
      />
    ) : (
      <div className={`h-16 w-20 sm:h-[68px] sm:w-[86px] rounded-md ${accent}/10 grid place-items-center shrink-0 border`}>
        <Megaphone className="h-6 w-6 text-muted-foreground" />
      </div>
    )}
    <div className="min-w-0 flex-1">
      <div className="flex items-start gap-2">
        <span className={`h-2 w-2 rounded-full ${accent} mt-1.5 shrink-0`} />
        <h4 className="font-semibold text-sm leading-tight line-clamp-2">{u.title}</h4>
      </div>
      <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5">
        {format(new Date(u.event_date || u.created_at), 'MMMM d, yyyy')}
      </p>
      <p className="text-xs sm:text-[13px] text-muted-foreground mt-1 line-clamp-2 leading-snug">
        {u.content}
      </p>
    </div>
  </div>
);

const EventRow = ({ u }: { u: SchoolUpdate }) => {
  const d = new Date(u.event_date || u.created_at);
  return (
    <div className="flex gap-3">
      <div className="h-[68px] w-16 rounded-md bg-emerald-50 border border-emerald-100 grid place-items-center shrink-0">
        <div className="text-[10px] font-bold uppercase text-emerald-700">{format(d, 'MMM')}</div>
        <div className="text-lg font-bold text-emerald-800 leading-none -mt-0.5">{format(d, 'd')}</div>
      </div>
      <div className="min-w-0 flex-1">
        <h4 className="font-semibold text-sm leading-tight line-clamp-2">{u.title}</h4>
        {u.event_time && (
          <p className="text-[11px] sm:text-xs text-muted-foreground mt-1 flex items-center gap-1">
            <Clock className="h-3 w-3" /> {u.event_time}
          </p>
        )}
        {u.event_location && (
          <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
            <MapPin className="h-3 w-3" /> {u.event_location}
          </p>
        )}
        <p className="text-xs sm:text-[13px] text-muted-foreground mt-1 line-clamp-2 leading-snug">
          {u.content}
        </p>
      </div>
    </div>
  );
};

const NoticeRow = ({ u }: { u: SchoolUpdate }) => (
  <div className="rounded-lg bg-rose-50/60 border border-rose-100 p-3 flex gap-3">
    <div className="h-9 w-9 rounded-md bg-white border grid place-items-center shrink-0">
      <AlertTriangle className="h-5 w-5 text-rose-500" />
    </div>
    <div className="min-w-0 flex-1">
      <h4 className="font-semibold text-sm leading-tight">{u.title}</h4>
      <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5">
        {format(new Date(u.event_date || u.created_at), 'MMMM d, yyyy')}
      </p>
      <p className="text-xs sm:text-[13px] text-muted-foreground mt-1 line-clamp-2 leading-snug">
        {u.content}
      </p>
    </div>
  </div>
);

export default SchoolUpdatesTab;
