import { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  MapPin, Phone, Mail, Globe, Clock, Building2, GraduationCap,
  Award, Users, Heart, Shield, BookOpen, Sparkles, Target, Handshake,
  Home, ChevronRight, MessageCircle, ExternalLink, Briefcase,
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

const SchoolAdministrationTab = ({ school, administration }: Props) => {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [coreValues, setCoreValues] = useState<CoreValue[]>([]);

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
  const headTeacher = (school as any).head_teacher_message ? {
    message: (school as any).head_teacher_message as string,
    photo: (school as any).head_teacher_photo_url as string | undefined,
    person: leadership.find(l => /head\s*teacher|principal/i.test(l.role || l.title || '')) || leadership[0],
  } : null;

  const initials = (n: string) => n.split(' ').map(x => x[0]).join('').slice(0, 2).toUpperCase();

  return (
    <div className="bg-muted/30 min-h-screen">
      {/* HERO */}
      <div className="relative h-56 md:h-72 overflow-hidden">
        {school.cover_image_url ? (
          <img src={school.cover_image_url} alt="" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-primary/40 to-secondary/40" />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/50 to-black/30" />
        <div className="absolute inset-0 flex items-center">
          <div className="container mx-auto px-4 text-white">
            <h1 className="text-3xl md:text-5xl font-bold">Administration</h1>
            <p className="mt-2 max-w-2xl text-sm md:text-base opacity-90">
              Meet the dedicated leaders and administrators who work tirelessly to ensure excellence in all we do.
            </p>
            <nav className="mt-3 flex items-center gap-1.5 text-xs md:text-sm opacity-90">
              <Home className="h-3.5 w-3.5" /> Home
              <ChevronRight className="h-3.5 w-3.5" /> About Us
              <ChevronRight className="h-3.5 w-3.5" />
              <span className="font-semibold">Administration</span>
            </nav>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-6 space-y-6">
        {/* LEADERSHIP */}
        {leadership.length > 0 && (
          <Card>
            <CardContent className="p-4 md:p-6">
              <SectionTitle>School Leadership</SectionTitle>
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 md:gap-4">
                {leadership.map((m: any) => (
                  <div key={m.id} className="rounded-xl border bg-card p-3 hover:shadow-md transition">
                    <div className="aspect-square rounded-lg overflow-hidden bg-muted mb-3">
                      {m.photo_url ? (
                        <img src={m.photo_url} alt={m.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-2xl font-bold text-primary bg-primary/10">
                          {initials(m.name)}
                        </div>
                      )}
                    </div>
                    <div className="text-center">
                      <p className="font-semibold text-sm leading-tight">{m.name}</p>
                      <p className="text-xs text-primary font-medium mt-0.5">{m.role || m.title}</p>
                      {m.qualifications && <p className="text-[11px] text-muted-foreground mt-1">{m.qualifications}</p>}
                      {m.years_experience && <p className="text-[11px] text-muted-foreground">{m.years_experience}</p>}
                    </div>
                    {(m.email || m.phone || m.department) && (
                      <div className="mt-2 flex items-center justify-center gap-1.5">
                        {m.email && (
                          <a href={`mailto:${m.email}`} className="p-1.5 rounded-md border hover:bg-muted" title={m.email}>
                            <Mail className="h-3.5 w-3.5" />
                          </a>
                        )}
                        {m.phone && (
                          <a href={`tel:${m.phone}`} className="p-1.5 rounded-md border hover:bg-muted" title={m.phone}>
                            <Phone className="h-3.5 w-3.5" />
                          </a>
                        )}
                        {m.department && (
                          <span className="p-1.5 rounded-md border" title={m.department}>
                            <Building2 className="h-3.5 w-3.5" />
                          </span>
                        )}
                      </div>
                    )}
                    {(m.office_location || m.office_hours) && (
                      <div className="mt-2 space-y-0.5 text-[11px] text-muted-foreground text-center">
                        {m.office_location && <div className="flex items-center justify-center gap-1"><MapPin className="h-3 w-3" />{m.office_location}</div>}
                        {m.office_hours && <div className="flex items-center justify-center gap-1"><Clock className="h-3 w-3" />{m.office_hours}</div>}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* DEPARTMENTS + SCHOOL INFO + HEAD MESSAGE */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {departments.length > 0 && (
            <Card>
              <CardContent className="p-4 md:p-6">
                <SectionTitle>Departments</SectionTitle>
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {departments.map(d => (
                    <div key={d.id} className="flex gap-3 items-start p-2 rounded-lg hover:bg-muted/50">
                      <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                        <Briefcase className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-primary">{d.name}</p>
                        {d.description && <p className="text-xs text-muted-foreground line-clamp-2">{d.description}</p>}
                        {d.head_name && <p className="text-[11px] mt-0.5">Head: <span className="font-medium">{d.head_name}</span></p>}
                        {d.email && <a href={`mailto:${d.email}`} className="text-[11px] text-primary hover:underline block">{d.email}</a>}
                        {d.phone && <a href={`tel:${d.phone}`} className="text-[11px] text-muted-foreground block">{d.phone}</a>}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {(school.phone || school.email || school.website || school.address || (school as any).postal_address || (school as any).office_hours) && (
            <Card>
              <CardContent className="p-4 md:p-6">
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
              <CardContent className="p-4 md:p-6">
                <SectionTitle>Head Teacher's Message</SectionTitle>
                <div className="mt-4 flex flex-col sm:flex-row gap-4">
                  <div className="w-24 h-24 rounded-lg overflow-hidden bg-muted shrink-0 mx-auto sm:mx-0">
                    {(headTeacher.photo || headTeacher.person?.photo_url) ? (
                      <img src={headTeacher.photo || headTeacher.person?.photo_url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-primary/10 text-primary font-bold">
                        {initials(headTeacher.person?.name || school.name)}
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-muted-foreground whitespace-pre-line">{headTeacher.message}</p>
                    {headTeacher.person && (
                      <p className="mt-2 text-sm font-semibold">
                        – {headTeacher.person.name}
                        <span className="block text-xs text-primary font-medium">{headTeacher.person.role || headTeacher.person.title}</span>
                      </p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* CORE VALUES */}
        {coreValues.length > 0 && (
          <Card>
            <CardContent className="p-4 md:p-6">
              <SectionTitle>Core Values</SectionTitle>
              <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                {coreValues.map(v => {
                  const Icon = VALUE_ICONS[(v.icon || v.title).toLowerCase()] || Sparkles;
                  return (
                    <div key={v.id} className="text-center p-3 rounded-xl hover:bg-muted/50">
                      <div className="w-14 h-14 mx-auto rounded-full bg-primary/10 text-primary flex items-center justify-center mb-2">
                        <Icon className="h-6 w-6" />
                      </div>
                      <p className="font-semibold text-sm">{v.title}</p>
                      {v.description && <p className="text-[11px] text-muted-foreground mt-1 line-clamp-3">{v.description}</p>}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* BOARD */}
        {board.length > 0 && (
          <Card>
            <CardContent className="p-4 md:p-6">
              <SectionTitle>School Board / Governance</SectionTitle>
              <div className="mt-4 flex md:grid gap-3 md:grid-cols-3 lg:grid-cols-5 overflow-x-auto md:overflow-visible -mx-2 md:mx-0 px-2 md:px-0 snap-x">
                {board.map((m: any) => (
                  <div key={m.id} className="shrink-0 w-40 md:w-auto snap-start rounded-xl border bg-card p-3 flex items-center gap-3">
                    <Avatar className="h-12 w-12">
                      <AvatarImage src={m.photo_url || undefined} />
                      <AvatarFallback>{initials(m.name)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="font-semibold text-sm leading-tight truncate">{m.name}</p>
                      <p className="text-xs text-primary font-medium truncate">{m.role || m.title}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* CONTACT ACTION BAR */}
        <Card className="bg-primary text-primary-foreground overflow-hidden">
          <CardContent className="p-4 md:p-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {school.phone && (
                <ActionButton icon={MessageCircle} title="Send Message" subtitle="We'll get back to you" href={`sms:${school.phone}`} />
              )}
              {school.phone && (
                <ActionButton icon={Phone} title="Call School" subtitle="Speak to our team" href={`tel:${school.phone}`} />
              )}
              {school.website && (
                <ActionButton icon={Globe} title="Visit Website" subtitle={school.website.replace(/^https?:\/\//, '')} href={school.website} external />
              )}
              {(school.location_lat && school.location_lng) || school.address ? (
                <ActionButton
                  icon={MapPin}
                  title="View Location"
                  subtitle="Find us on the map"
                  href={school.location_lat && school.location_lng
                    ? `https://maps.google.com/?q=${school.location_lat},${school.location_lng}`
                    : `https://maps.google.com/?q=${encodeURIComponent(school.address || school.district)}`}
                  external
                />
              ) : null}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

const SectionTitle = ({ children }: { children: React.ReactNode }) => (
  <div>
    <h2 className="text-lg md:text-xl font-bold text-primary">{children}</h2>
    <div className="mt-1 h-1 w-12 bg-amber-500 rounded-full" />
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

const ActionButton = ({ icon: Icon, title, subtitle, href, external }: any) => (
  <a
    href={href}
    target={external ? '_blank' : undefined}
    rel="noopener noreferrer"
    className="flex items-center gap-3 p-3 rounded-lg bg-white/10 hover:bg-white/20 transition"
  >
    <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center shrink-0">
      <Icon className="h-5 w-5" />
    </div>
    <div className="min-w-0 text-left">
      <div className="text-sm font-semibold truncate">{title}</div>
      <div className="text-[11px] opacity-80 truncate">{subtitle}</div>
    </div>
    {external && <ExternalLink className="h-3.5 w-3.5 opacity-60 ml-auto hidden md:block" />}
  </a>
);

export default SchoolAdministrationTab;
