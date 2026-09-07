import { SchoolHero } from '@/components/schools/SchoolHero';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useIsMobile } from '@/hooks/use-mobile';
import {
  MapPin, Phone, Mail, Globe, Clock, Building2,
  Award, Users, Heart, Shield, BookOpen, Sparkles, Target, Handshake,
  Home, ChevronRight, ChevronLeft, MessageCircle, ExternalLink, Briefcase, X, User2,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import type { School, SchoolAdministration } from '../types';

interface Department { id: string; name: string; description?: string; head_name?: string; email?: string; phone?: string; }
interface CoreValue { id: string; title: string; description?: string; icon?: string; }

const VALUE_ICONS: Record<string, any> = {
  excellence: Award, integrity: Shield, respect: Handshake, discipline: BookOpen,
  teamwork: Users, innovation: Sparkles, accountability: Target, compassion: Heart,
};

interface Props {
  school: School;
  administration: SchoolAdministration[];
}

const initials = (n: string) => (n || '?').split(' ').map(x => x[0]).join('').slice(0, 2).toUpperCase();

const SchoolAdministrationTab = ({ school, administration }: Props) => {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [coreValues, setCoreValues] = useState<CoreValue[]>([]);
  const [selected, setSelected] = useState<any | null>(null);
  const [showAllValues, setShowAllValues] = useState(false);
  const [showAllLeaders, setShowAllLeaders] = useState(false);
  const [showAllDepartments, setShowAllDepartments] = useState(false);
  const isMobile = useIsMobile();

  useEffect(() => {
    (async () => {
      const [{ data: d }, { data: v }] = await Promise.all([
        (supabase as any).from('school_departments').select('*').eq('school_id', school.id).order('display_order'),
        (supabase as any).from('school_core_values').select('*').eq('school_id', school.id).order('display_order'),
      ]);
      setDepartments(d || []);
      setCoreValues(v || []);
    })();
  }, [school.id]);

  const leadership = administration.filter((a: any) => (a.category || 'leadership') === 'leadership');
  const board = administration.filter((a: any) => a.category === 'board');
  const headTeacherPerson = leadership.find(l => /head\s*teacher|principal/i.test(l.role || l.title || '')) || leadership[0];
  const headTeacher = (school as any).head_teacher_message ? {
    message: (school as any).head_teacher_message as string,
    person: headTeacherPerson,
  } : null;

  const whatsappNumber = (school as any).whatsapp_number || (school as any).whatsapp || null;

  const leaderLimit = isMobile ? 4 : 6;
  const visibleLeaders = leadership.slice(0, leaderLimit);

  const contactCards = (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
      {school.phone && (
        <ContactCard icon={MessageCircle} title="Send Message" subtitle="We'll get back to you" href={`sms:${school.phone}`} accent="bg-blue-500/10 text-blue-600" />
      )}
      {school.phone && (
        <ContactCard icon={Phone} title="Call School" subtitle={school.phone} href={`tel:${school.phone}`} accent="bg-emerald-500/10 text-emerald-600" />
      )}
      {whatsappNumber && (
        <ContactCard icon={MessageCircle} title="WhatsApp" subtitle={whatsappNumber} href={`https://wa.me/${String(whatsappNumber).replace(/[^\d]/g, '')}`} external accent="bg-green-500/10 text-green-600" />
      )}
      {school.email && (
        <ContactCard icon={Mail} title="Email" subtitle={school.email} href={`mailto:${school.email}`} accent="bg-rose-500/10 text-rose-600" />
      )}
    </div>
  );

  return (
    <div className="bg-muted/30 min-h-screen">
      {/* HERO */}
      <div className="container mx-auto px-4 pt-4">
        <SchoolHero
          badge="Our Team"
          title={(school as any).hero_administration_title || 'Administration'}
          message={(school as any).hero_administration_message}
          defaultMessage="Meet the dedicated leaders and administrators who work tirelessly to ensure excellence in all we do."
          imageUrl={(school as any).hero_administration_image_url || school.cover_image_url}
        />
      </div>


      <div className="container mx-auto px-4 py-6 space-y-6">
        {/* LEADERSHIP */}
        {leadership.length > 0 && (
          <Card>
            <CardContent className="p-4 md:p-6">
              <SectionTitle>School Leadership</SectionTitle>
              <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-3 md:gap-4">
                {visibleLeaders.map((m: any) => (
                  <LeaderCard key={m.id} member={m} onOpen={() => setSelected(m)} />
                ))}
              </div>
              {leadership.length > leaderLimit && (
                <div className="mt-4 text-center">
                  <Button variant="outline" size="sm" onClick={() => setShowAllLeaders(true)}>
                    View More ({leadership.length - leaderLimit})
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* DEPARTMENTS + SCHOOL INFO + HEAD MESSAGE */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {departments.length > 0 && (
            <Card>
              <CardContent className="p-4 md:p-6 h-full">
                <SectionTitle>Departments</SectionTitle>
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(showAllDepartments ? departments : departments.slice(0, isMobile ? 5 : 4)).map(d => (
                    <div key={d.id} className="flex gap-3 items-start p-2 rounded-lg hover:bg-muted/50">
                      <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                        <Briefcase className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-primary">{d.name}</p>
                        {d.description && <p className="text-xs text-muted-foreground line-clamp-2">{d.description}</p>}
                        {d.head_name && <p className="text-[11px] mt-0.5">Head: <span className="font-medium">{d.head_name}</span></p>}
                      </div>
                    </div>
                  ))}
                </div>
                {departments.length > (isMobile ? 5 : 4) && (
                  <div className="mt-4 text-center">
                    <Button variant="outline" size="sm" onClick={() => setShowAllDepartments(true)}>
                      View More ({departments.length - (isMobile ? 5 : 4)})
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {(school.phone || school.email || school.website || school.address || (school as any).postal_address || (school as any).office_hours) && (
            <Card>
              <CardContent className="p-4 md:p-6 h-full">
                <SectionTitle>School Information</SectionTitle>
                <div className="mt-4 space-y-3 text-sm">
                  {school.phone && <InfoRow icon={Phone} label="Phone" value={school.phone} href={`tel:${school.phone}`} />}
                  {school.email && <InfoRow icon={Mail} label="Email" value={school.email} href={`mailto:${school.email}`} />}
                  {school.website && <InfoRow icon={Globe} label="Website" value={school.website} href={school.website} external />}
                  {school.address && <InfoRow icon={MapPin} label="Address" value={school.address} />}
                  {(school as any).postal_address && <InfoRow icon={Building2} label="P.O Box" value={(school as any).postal_address} />}
                  {(school as any).office_hours && <InfoRow icon={Clock} label="Office Hours" value={(school as any).office_hours} />}
                </div>
              </CardContent>
            </Card>
          )}

          {headTeacher && (
            <Card>
              <CardContent className="p-4 md:p-6 h-full flex flex-col">
                <SectionTitle>Head Teacher's Message</SectionTitle>
                <button
                  type="button"
                  onClick={() => headTeacher.person && setSelected({ ...headTeacher.person, bio: headTeacher.message })}
                  className="mt-4 flex flex-col sm:flex-row gap-4 w-full text-left rounded-lg p-2 -m-2 hover:bg-muted/50 transition group flex-1"
                >
                  <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-lg overflow-hidden bg-muted shrink-0 mx-auto sm:mx-0 group-hover:ring-2 group-hover:ring-primary/40 transition">
                    {headTeacher.person?.photo_url ? (
                      <img src={headTeacher.person.photo_url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-primary/10 text-primary font-bold text-center text-sm px-1">
                        {initials(headTeacher.person?.name || school.name)}
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-muted-foreground whitespace-pre-line break-words lg:line-clamp-5">{headTeacher.message}</p>
                    {headTeacher.person && (
                      <p className="mt-2 text-sm font-semibold group-hover:text-primary transition">
                        – {headTeacher.person.name}
                        <span className="block text-xs text-primary font-medium">{headTeacher.person.role || headTeacher.person.title}</span>
                      </p>
                    )}
                  </div>
                </button>
                {headTeacher.message.length > 160 && headTeacher.person && (
                  <div className="mt-3 text-center">
                    <Button variant="outline" size="sm" onClick={() => setSelected({ ...headTeacher.person, bio: headTeacher.message })}>
                      View More
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* CORE VALUES (25%) + BOARD (75%) */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
          {coreValues.length > 0 && (
            <Card className="lg:col-span-1">
              <CardContent className="p-4 md:p-6 h-full flex flex-col">
                <div className="flex items-center justify-between">
                  <SectionTitle>Core Values</SectionTitle>
                  {coreValues.length > 4 && (
                    <Button variant="ghost" size="sm" className="text-primary -mr-2" onClick={() => setShowAllValues(true)}>
                      View More
                    </Button>
                  )}
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 flex-1">
                  {coreValues.slice(0, 4).map(v => <CoreValueTile key={v.id} value={v} />)}
                </div>
              </CardContent>
            </Card>
          )}

          {board.length > 0 && (
            <Card className={coreValues.length > 0 ? 'lg:col-span-3' : 'lg:col-span-4'}>
              <CardContent className="p-4 md:p-6 h-full">
                <SectionTitle>School Board / Governance</SectionTitle>
                <BoardCarousel members={board} onOpen={(m) => setSelected(m)} />
                <div className="mt-4">{contactCards}</div>
              </CardContent>
            </Card>
          )}
        </div>

      </div>

      {/* FULL-SCREEN PROFILE OVERLAY */}
      <MemberProfileModal member={selected} onClose={() => setSelected(null)} />

      {/* ALL CORE VALUES DIALOG */}
      <Dialog open={showAllValues} onOpenChange={setShowAllValues}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-center">Our Core Values</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-2">
            {coreValues.map(v => <CoreValueTile key={v.id} value={v} />)}
          </div>
        </DialogContent>
      </Dialog>

      {/* ALL DEPARTMENTS DIALOG */}
      <Dialog open={showAllDepartments} onOpenChange={setShowAllDepartments}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-center">Departments</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
            {departments.map(d => (
              <div key={d.id} className="flex gap-3 items-start p-3 rounded-lg border bg-card">
                <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <Briefcase className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-primary">{d.name}</p>
                  {d.description && <p className="text-xs text-muted-foreground mt-0.5">{d.description}</p>}
                  {d.head_name && <p className="text-[11px] mt-1">Head: <span className="font-medium">{d.head_name}</span></p>}
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* ALL LEADERSHIP DIALOG */}
      <Dialog open={showAllLeaders} onOpenChange={setShowAllLeaders}>
        <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-center">School Leadership</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 mt-2">
            {leadership.map((m: any) => (
              <LeaderCard key={m.id} member={m} onOpen={() => { setShowAllLeaders(false); setSelected(m); }} />
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

const CoreValueTile = ({ value: v }: { value: CoreValue }) => {
  const Icon = VALUE_ICONS[(v.icon || v.title).toLowerCase()] || Sparkles;
  return (
    <div className="text-center p-3 rounded-xl hover:bg-muted/50 flex flex-col items-center h-full">
      <div className="w-12 h-12 rounded-full bg-amber-500/10 text-amber-600 flex items-center justify-center mb-2">
        <Icon className="h-5 w-5" />
      </div>
      <p className="font-semibold text-sm">{v.title}</p>
      {v.description && <p className="text-[11px] text-muted-foreground mt-1 line-clamp-3">{v.description}</p>}
    </div>
  );
};

const BoardCarousel = ({ members, onOpen }: { members: any[]; onOpen: (m: any) => void }) => {
  const [perView, setPerView] = useState(3);
  const [index, setIndex] = useState(0);
  const [animate, setAnimate] = useState(true);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const update = () => {
      const w = window.innerWidth;
      setPerView(w < 640 ? 1 : w < 1024 ? 2 : 3);
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const loop = members.length > perView;
  const track = useMemo(() => (loop ? [...members, ...members] : members), [members, loop]);

  useEffect(() => {
    if (!loop || paused) return;
    const id = window.setInterval(() => setIndex(i => i + 1), 4500);
    return () => window.clearInterval(id);
  }, [loop, paused, members.length]);

  // Seamless reset once we pass the first copy
  useEffect(() => {
    if (!loop) return;
    if (index >= members.length) {
      const t = window.setTimeout(() => { setAnimate(false); setIndex(index - members.length); }, 550);
      return () => window.clearTimeout(t);
    }
    if (index < 0) {
      const t = window.setTimeout(() => { setAnimate(false); setIndex(index + members.length); }, 550);
      return () => window.clearTimeout(t);
    }
  }, [index, loop, members.length]);

  useEffect(() => {
    if (!animate) {
      const raf = requestAnimationFrame(() => setAnimate(true));
      return () => cancelAnimationFrame(raf);
    }
  }, [animate]);

  return (
    <div
      className="mt-4 flex items-center gap-1 sm:gap-2"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {loop && (
        <button
          type="button"
          aria-label="Previous"
          onClick={() => setIndex(i => i - 1)}
          className="shrink-0 text-primary hover:opacity-70 transition"
        >
          <ChevronLeft className="h-8 w-8 sm:h-10 sm:w-10" strokeWidth={2.5} />
        </button>
      )}

      <div className="flex-1 overflow-hidden">
        <div
          className="flex"
          style={{
            transform: `translateX(-${index * (100 / perView)}%)`,
            transition: animate ? 'transform 500ms ease-in-out' : 'none',
          }}
        >
          {track.map((m: any, i) => (
            <div key={`${m.id}-${i}`} className="shrink-0 px-2" style={{ width: `${100 / perView}%` }}>
              <BoardCard member={m} onOpen={() => onOpen(m)} />
            </div>
          ))}
        </div>
      </div>

      {loop && (
        <button
          type="button"
          aria-label="Next"
          onClick={() => setIndex(i => i + 1)}
          className="shrink-0 text-primary hover:opacity-70 transition"
        >
          <ChevronRight className="h-8 w-8 sm:h-10 sm:w-10" strokeWidth={2.5} />
        </button>
      )}
    </div>
  );
};

const LeaderCard = ({ member: m, onOpen }: any) => (
  <button
    onClick={onOpen}
    className="group text-left rounded-xl border bg-card p-3 hover:shadow-lg hover:border-primary/40 transition flex flex-col h-full"
  >
    <div className="aspect-square rounded-lg overflow-hidden bg-muted mb-3">
      {m.photo_url ? (
        <img src={m.photo_url} alt={m.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-2xl font-bold text-primary bg-primary/10">
          {initials(m.name)}
        </div>
      )}
    </div>
    <div className="text-center flex-1 flex flex-col">
      <p className="font-semibold text-sm leading-tight line-clamp-1">{m.name}</p>
      <p className="text-xs text-primary font-medium mt-0.5 line-clamp-1">{m.role || m.title}</p>
      <div className="mt-1 min-h-[32px]">
        {m.qualifications && <p className="text-[11px] text-muted-foreground line-clamp-1">{m.qualifications}</p>}
        {m.years_experience && <p className="text-[11px] text-muted-foreground line-clamp-1">{m.years_experience}</p>}
      </div>
    </div>
    <div className="mt-2 flex items-center justify-center gap-1.5">
      {m.email && <span className="p-1.5 rounded-md border" title={m.email}><Mail className="h-3.5 w-3.5" /></span>}
      {m.phone && <span className="p-1.5 rounded-md border" title={m.phone}><Phone className="h-3.5 w-3.5" /></span>}
      <span className="p-1.5 rounded-md border" title="View profile"><User2 className="h-3.5 w-3.5" /></span>
    </div>
  </button>
);

const BoardCard = ({ member: m, onOpen }: any) => (
  <button
    onClick={onOpen}
    className="group text-left rounded-xl border bg-card p-4 flex flex-col items-center gap-3 h-full w-full hover:shadow-lg hover:border-primary/40 transition"
  >
    <Avatar className="h-24 w-24 md:h-28 md:w-28 ring-2 ring-border/60 group-hover:ring-primary/40 transition">
      <AvatarImage src={m.photo_url || undefined} className="object-cover" />
      <AvatarFallback className="text-lg font-bold">{initials(m.name)}</AvatarFallback>
    </Avatar>
    <div className="min-w-0 text-center flex-1 w-full">
      <p className="font-semibold text-base leading-tight break-words">{m.name}</p>
      <p className="text-xs text-primary font-medium break-words mt-0.5">{m.role || m.title}</p>
      {m.qualifications && (
        <p className="text-[11px] text-muted-foreground line-clamp-2 mt-1">{m.qualifications}</p>
      )}
    </div>
  </button>
);

const MemberProfileModal = ({ member, onClose }: { member: any | null; onClose: () => void }) => {
  return (
    <Dialog open={!!member} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-3xl p-0 overflow-hidden gap-0 max-h-[92vh] overflow-y-auto">
        {member && (
          <div>
            <div className="relative bg-gradient-to-br from-primary/90 to-primary p-6 text-primary-foreground">
              <button onClick={onClose} className="absolute right-3 top-3 rounded-full p-1.5 bg-white/20 hover:bg-white/30" aria-label="Close">
                <X className="h-4 w-4" />
              </button>
              <div className="flex flex-col sm:flex-row gap-5 items-center sm:items-start">
                <div className="w-32 h-32 rounded-2xl overflow-hidden bg-white/20 ring-4 ring-white/30 shrink-0">
                  {member.photo_url ? (
                    <img src={member.photo_url} alt={member.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-4xl font-bold">{initials(member.name)}</div>
                  )}
                </div>
                <div className="text-center sm:text-left flex-1">
                  <h2 className="text-2xl font-bold">{member.name}</h2>
                  <p className="mt-1 text-sm opacity-90">{member.role || member.title}</p>
                  {member.department && <p className="mt-1 text-xs opacity-80">{member.department}</p>}
                  <div className="mt-3 flex flex-wrap gap-2 justify-center sm:justify-start">
                    {member.email && (
                      <a href={`mailto:${member.email}`} className="inline-flex items-center gap-1.5 text-xs bg-white/20 hover:bg-white/30 px-3 py-1.5 rounded-md">
                        <Mail className="h-3.5 w-3.5" /> {member.email}
                      </a>
                    )}
                    {member.phone && (
                      <a href={`tel:${member.phone}`} className="inline-flex items-center gap-1.5 text-xs bg-white/20 hover:bg-white/30 px-3 py-1.5 rounded-md">
                        <Phone className="h-3.5 w-3.5" /> {member.phone}
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="p-6 space-y-5">
              {member.bio && (
                <ProfileSection title="Biography"><p className="text-sm text-muted-foreground whitespace-pre-line">{member.bio}</p></ProfileSection>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {member.qualifications && <ProfileSection title="Qualifications"><p className="text-sm">{member.qualifications}</p></ProfileSection>}
                {member.years_experience && <ProfileSection title="Experience"><p className="text-sm">{member.years_experience}</p></ProfileSection>}
                {member.office_location && (
                  <ProfileSection title="Office Location">
                    <p className="text-sm flex items-center gap-1.5"><MapPin className="h-4 w-4 text-primary" />{member.office_location}</p>
                  </ProfileSection>
                )}
                {member.office_hours && (
                  <ProfileSection title="Office Hours">
                    <p className="text-sm flex items-center gap-1.5"><Clock className="h-4 w-4 text-primary" />{member.office_hours}</p>
                  </ProfileSection>
                )}
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

const ProfileSection = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div>
    <h4 className="text-xs uppercase tracking-wide text-muted-foreground font-semibold mb-1.5">{title}</h4>
    {children}
  </div>
);

const SectionTitle = ({ children }: { children: React.ReactNode }) => (
  <div className="text-center">
    <h2 className="text-lg md:text-xl font-bold text-primary">{children}</h2>
  </div>
);

const InfoRow = ({ icon: Icon, label, value, href, external }: any) => {
  const content = (
    <div className="flex items-start gap-3">
      <Icon className="h-4 w-4 text-primary mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="text-[11px] text-muted-foreground">{label}</div>
        <div className="text-sm break-words">{value}</div>
      </div>
    </div>
  );
  return href ? <a href={href} target={external ? '_blank' : undefined} rel="noopener noreferrer" className="block hover:text-primary">{content}</a> : content;
};

const ContactCard = ({ icon: Icon, title, subtitle, href, external, accent = 'bg-primary/10 text-primary' }: any) => (
  <a
    href={href}
    target={external ? '_blank' : undefined}
    rel="noopener noreferrer"
    className="group flex items-center gap-2.5 sm:gap-3 p-3 sm:p-4 rounded-xl border bg-card shadow-sm hover:shadow-md hover:border-primary/40 hover:-translate-y-0.5 transition"
  >
    <div className={`w-9 h-9 sm:w-11 sm:h-11 rounded-full flex items-center justify-center shrink-0 ${accent}`}>
      <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
    </div>
    <div className="min-w-0 flex-1 text-left">
      <div className="text-sm font-semibold truncate group-hover:text-primary transition">{title}</div>
      <div className="text-[11px] text-muted-foreground truncate">{subtitle}</div>
    </div>
    {external && <ExternalLink className="h-3.5 w-3.5 text-muted-foreground opacity-60" />}
  </a>
);

export default SchoolAdministrationTab;
