import { useState, useMemo } from 'react';
import { format } from 'date-fns';
import {
  Bell,
  Calendar,
  Trophy,
  Megaphone,
  AlertTriangle,
  Clock,
  MapPin,
  ChevronRight,
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { SchoolUpdate, School } from '../types';

interface SchoolUpdatesTabProps {
  updates: SchoolUpdate[];
  school?: School | null;
}

type Category = 'announcement' | 'event' | 'achievement' | 'notice';

const normalizeType = (t: string): Category => {
  if (t === 'event') return 'event';
  if (t === 'achievement') return 'achievement';
  if (t === 'notice' || t === 'academic') return 'notice';
  return 'announcement';
};

// Uniform card sizing tokens
const CARD_HEIGHT = 'h-[104px]';
const THUMB_SIZE = 'w-24 h-24';

const SchoolUpdatesTab = ({ updates, school }: SchoolUpdatesTabProps) => {
  const [selected, setSelected] = useState<SchoolUpdate | null>(null);
  const [viewAll, setViewAll] = useState<{ title: string; items: SchoolUpdate[]; render: (u: SchoolUpdate) => React.ReactNode } | null>(null);
  const [viewAllMobile, setViewAllMobile] = useState(false);

  const grouped = useMemo(() => {
    const by: Record<Category, SchoolUpdate[]> = {
      announcement: [],
      event: [],
      achievement: [],
      notice: [],
    };
    for (const u of updates) by[normalizeType(u.update_type)].push(u);
    return by;
  }, [updates]);

  const renderAnnouncement = (accent: string) => (u: SchoolUpdate) => (
    <AnnouncementRow key={u.id} u={u} accent={accent} onClick={() => setSelected(u)} />
  );
  const renderEvent = (u: SchoolUpdate) => <EventRow key={u.id} u={u} onClick={() => setSelected(u)} />;
  const renderNotice = (u: SchoolUpdate) => <NoticeRow key={u.id} u={u} onClick={() => setSelected(u)} />;

  const hasMoreOnMobile =
    grouped.announcement.length > 2 ||
    grouped.event.length > 2 ||
    grouped.achievement.length > 2 ||
    grouped.notice.length > 2;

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
              {(school as any)?.hero_updates_title || 'School Updates'}
            </h1>
            <p className="mt-2 sm:mt-3 text-sm sm:text-base text-white/85 max-w-xl leading-relaxed">
              {(school as any)?.hero_updates_message ||
                `Stay up to date with the latest announcements, events, achievements and important notices from ${school?.name || 'our school'}.`}
            </p>
          </div>
          <div className="relative h-40 sm:h-52 md:h-64 md:min-h-full">
            {((school as any)?.hero_updates_image_url || school?.cover_image_url) ? (
              <img
                src={(school as any)?.hero_updates_image_url || school?.cover_image_url}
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

      {/* Sections grid - independent, uniform heights */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5 items-start">
        <SectionCard
          title="Announcements"
          Icon={Megaphone}
          iconTint="text-blue-600"
          items={grouped.announcement}
          renderItem={renderAnnouncement('bg-blue-500')}
          emptyLabel="No announcements yet"
          onViewAll={() => setViewAll({ title: 'Announcements', items: grouped.announcement, render: renderAnnouncement('bg-blue-500') })}
        />
        <SectionCard
          title="Upcoming Events"
          Icon={Calendar}
          iconTint="text-emerald-600"
          items={grouped.event}
          renderItem={renderEvent}
          emptyLabel="No events scheduled"
          onViewAll={() => setViewAll({ title: 'Upcoming Events', items: grouped.event, render: renderEvent })}
        />
        <SectionCard
          title="Achievements"
          Icon={Trophy}
          iconTint="text-amber-500"
          items={grouped.achievement}
          renderItem={renderAnnouncement('bg-amber-500')}
          emptyLabel="No achievements posted yet"
          onViewAll={() => setViewAll({ title: 'Achievements', items: grouped.achievement, render: renderAnnouncement('bg-amber-500') })}
        />
        <SectionCard
          title="Notices"
          Icon={Bell}
          iconTint="text-rose-600"
          items={grouped.notice}
          renderItem={renderNotice}
          emptyLabel="No notices posted"
          onViewAll={() => setViewAll({ title: 'Notices', items: grouped.notice, render: renderNotice })}
        />
      </div>

      {/* Mobile-only global View More */}
      {hasMoreOnMobile && (
        <div className="lg:hidden">
          <button
            onClick={() => setViewAllMobile(true)}
            className="w-full rounded-xl border bg-card py-3 text-sm font-semibold text-primary hover:bg-muted/40 flex items-center justify-center gap-1"
          >
            View More <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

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

      <UpdateDetailDialog update={selected} onClose={() => setSelected(null)} />

      {/* View all (per-section, desktop) dialog */}
      <Dialog open={!!viewAll} onOpenChange={(o) => !o && setViewAll(null)}>
        <DialogContent className="max-w-2xl p-0 overflow-hidden max-h-[90vh] flex flex-col">
          <DialogHeader className="px-5 pt-5 pb-3 border-b shrink-0">
            <DialogTitle>{viewAll?.title}</DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto p-4 space-y-3">
            {viewAll?.items.map((u) => viewAll.render(u))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Mobile: all updates grouped */}
      <Dialog open={viewAllMobile} onOpenChange={setViewAllMobile}>
        <DialogContent className="max-w-2xl p-0 overflow-hidden max-h-[90vh] flex flex-col">
          <DialogHeader className="px-5 pt-5 pb-3 border-b shrink-0">
            <DialogTitle>All Updates</DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto p-4 space-y-6">
            {([
              { key: 'announcement' as const, title: 'Announcements', Icon: Megaphone, tint: 'text-blue-600', render: renderAnnouncement('bg-blue-500') },
              { key: 'event' as const, title: 'Upcoming Events', Icon: Calendar, tint: 'text-emerald-600', render: renderEvent },
              { key: 'achievement' as const, title: 'Achievements', Icon: Trophy, tint: 'text-amber-500', render: renderAnnouncement('bg-amber-500') },
              { key: 'notice' as const, title: 'Notices', Icon: Bell, tint: 'text-rose-600', render: renderNotice },
            ]).map((sec) => {
              const items = grouped[sec.key];
              if (items.length === 0) return null;
              return (
                <div key={sec.key} className="space-y-3">
                  <div className="flex items-center gap-2">
                    <sec.Icon className={`h-5 w-5 ${sec.tint}`} />
                    <h3 className="font-semibold text-sm">{sec.title}</h3>
                  </div>
                  <div className="space-y-3">
                    {items.map((u) => sec.render(u))}
                  </div>
                </div>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

const SectionCard = ({
  title,
  Icon,
  iconTint,
  items,
  renderItem,
  emptyLabel,
  onViewAll,
}: {
  title: string;
  Icon: React.ElementType;
  iconTint: string;
  items: SchoolUpdate[];
  renderItem: (u: SchoolUpdate) => React.ReactNode;
  emptyLabel: string;
  onViewAll: () => void;
}) => {
  const mobileList = items.slice(0, 2);
  const desktopExtra = items.slice(2, 3);
  return (
    <div className="rounded-2xl border bg-card flex flex-col self-start">
      <div className="flex items-center gap-2 px-4 pt-4 pb-3 border-b">
        <Icon className={`h-5 w-5 ${iconTint}`} />
        <h3 className="font-semibold text-sm sm:text-base">{title}</h3>
      </div>
      <div className="p-3 sm:p-4 space-y-3">
        {items.length === 0 ? (
          <p className="text-xs sm:text-sm text-muted-foreground text-center py-6">{emptyLabel}</p>
        ) : (
          <>
            {mobileList.map(renderItem)}
            {desktopExtra.length > 0 && (
              <div className="hidden lg:block space-y-3">
                {desktopExtra.map(renderItem)}
              </div>
            )}
          </>
        )}
      </div>
      {items.length > 3 && (
        <button
          onClick={onViewAll}
          className="hidden lg:flex items-center justify-center gap-1 border-t py-2.5 text-xs sm:text-sm font-medium text-primary hover:bg-muted/40"
        >
          View more <ChevronRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );
};

const CardWrap = ({
  children,
  onClick,
}: {
  children: React.ReactNode;
  onClick?: () => void;
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`w-full text-left rounded-xl border bg-background hover:bg-muted/40 transition p-2.5 flex gap-3 ${CARD_HEIGHT} overflow-hidden`}
  >
    {children}
  </button>
);

const AnnouncementRow = ({
  u,
  accent,
  onClick,
}: {
  u: SchoolUpdate;
  accent: string;
  onClick?: () => void;
}) => (
  <CardWrap onClick={onClick}>
    {u.image_url ? (
      <img
        src={u.image_url}
        alt=""
        loading="lazy"
        className={`${THUMB_SIZE} rounded-md object-cover object-center shrink-0`}
      />
    ) : (
      <div className={`${THUMB_SIZE} rounded-md ${accent}/10 grid place-items-center shrink-0 border`}>
        <Megaphone className="h-6 w-6 text-muted-foreground" />
      </div>
    )}
    <div className="min-w-0 flex-1 overflow-hidden">
      <div className="flex items-start gap-2">
        <span className={`h-2 w-2 rounded-full ${accent} mt-1.5 shrink-0`} />
        <h4 className="font-semibold text-sm leading-tight line-clamp-1">{u.title}</h4>
      </div>
      <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5 truncate">
        {format(new Date(u.event_date || u.created_at), 'MMMM d, yyyy')}
      </p>
      <p className="text-xs sm:text-[13px] text-muted-foreground mt-1 line-clamp-2 leading-snug">
        {u.content}
      </p>
    </div>
  </CardWrap>
);

const EventRow = ({ u, onClick }: { u: SchoolUpdate; onClick?: () => void }) => {
  const d = new Date(u.event_date || u.created_at);
  return (
    <CardWrap onClick={onClick}>
      <div className={`${THUMB_SIZE} rounded-md bg-emerald-50 border border-emerald-100 flex flex-col items-center justify-center shrink-0`}>
        <div className="text-[10px] font-bold uppercase text-emerald-700">{format(d, 'MMM')}</div>
        <div className="text-2xl font-bold text-emerald-800 leading-none">{format(d, 'd')}</div>
      </div>
      <div className="min-w-0 flex-1 overflow-hidden">
        <h4 className="font-semibold text-sm leading-tight line-clamp-1">{u.title}</h4>
        {u.event_time && (
          <p className="text-[11px] sm:text-xs text-muted-foreground mt-1 flex items-center gap-1 truncate">
            <Clock className="h-3 w-3 shrink-0" /> <span className="truncate">{u.event_time}</span>
          </p>
        )}
        {u.event_location && (
          <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5 flex items-center gap-1 truncate">
            <MapPin className="h-3 w-3 shrink-0" /> <span className="truncate">{u.event_location}</span>
          </p>
        )}
        {!u.event_time && !u.event_location && (
          <p className="text-xs sm:text-[13px] text-muted-foreground mt-1 line-clamp-2 leading-snug">
            {u.content}
          </p>
        )}
      </div>
    </CardWrap>
  );
};

const NoticeRow = ({ u, onClick }: { u: SchoolUpdate; onClick?: () => void }) => (
  <button
    type="button"
    onClick={onClick}
    className={`w-full text-left rounded-xl border bg-rose-50/60 border-rose-100 hover:bg-rose-50 transition p-2.5 flex gap-3 ${CARD_HEIGHT} overflow-hidden`}
  >
    <div className={`${THUMB_SIZE} rounded-md bg-white border grid place-items-center shrink-0`}>
      <AlertTriangle className="h-6 w-6 text-rose-500" />
    </div>
    <div className="min-w-0 flex-1 overflow-hidden">
      <h4 className="font-semibold text-sm leading-tight line-clamp-1">{u.title}</h4>
      <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5 truncate">
        {format(new Date(u.event_date || u.created_at), 'MMMM d, yyyy')}
      </p>
      <p className="text-xs sm:text-[13px] text-muted-foreground mt-1 line-clamp-2 leading-snug">
        {u.content}
      </p>
    </div>
  </button>
);

const UpdateDetailDialog = ({
  update,
  onClose,
}: {
  update: SchoolUpdate | null;
  onClose: () => void;
}) => (
  <Dialog open={!!update} onOpenChange={(o) => !o && onClose()}>
    <DialogContent className="max-w-2xl p-0 overflow-hidden max-h-[90vh]">
      {update && (
        <div className="flex flex-col max-h-[90vh]">
          {update.image_url && (
            <img
              src={update.image_url}
              alt={update.title}
              className="w-full max-h-80 object-cover"
            />
          )}
          <div className="p-5 sm:p-6 overflow-y-auto">
            <h2 className="text-xl sm:text-2xl font-bold leading-tight">{update.title}</h2>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                {format(new Date(update.event_date || update.created_at), 'MMMM d, yyyy')}
              </span>
              {update.event_time && (
                <span className="flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" /> {update.event_time}
                </span>
              )}
              {update.event_location && (
                <span className="flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" /> {update.event_location}
                </span>
              )}
            </div>
            <p className="mt-4 text-sm sm:text-base text-slate-700 whitespace-pre-wrap leading-relaxed">
              {update.content}
            </p>
          </div>
        </div>
      )}
    </DialogContent>
  </Dialog>
);

export default SchoolUpdatesTab;
