import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Download,
  Eye,
  Mail,
  MapPin,
  Clock,
  Briefcase,
  Search,
  FileText,
  MessageSquare,
  BarChart3,
  Linkedin,
  Globe,
  Link2,
} from "lucide-react";

interface JobSeekerCardProps {
  seeker: {
    id: string;
    user_id: string;
    job_title?: string | null;
    bio?: string | null;
    skills?: string[] | null;
    teaching_subjects?: string[] | null;
    preferred_location?: string[] | null;
    experience_years?: number | null;
    education_level?: string | null;
    cv_url?: string | null;
    preferred_job_type?: string[] | null;
    preferred_levels?: string[] | null;
    profile?: {
      first_name?: string;
      last_name?: string;
      avatar_url?: string | null;
      email?: string | null;
      linkedin?: string | null;
      twitter?: string | null;
    } | null;
  };
  onViewProfile: (userId: string) => void;
  onContact: (seeker: any) => void;
}

const COMPETENCY_ICONS = [Search, FileText, MessageSquare, BarChart3];

const JobSeekerCard = ({ seeker, onViewProfile, onContact }: JobSeekerCardProps) => {
  const firstName = seeker.profile?.first_name || "";
  const lastName = seeker.profile?.last_name || "";
  const fullName = `${firstName} ${lastName}`.trim() || "Job Seeker";
  const initials = `${firstName?.[0] ?? ""}${lastName?.[0] ?? ""}`;
  const jobTitle = seeker.job_title || "Job Seeker";

  const allCompetencies = [
    ...(seeker.teaching_subjects || []),
    ...(seeker.skills || []),
  ].slice(0, 4);

  return (
    <div className="group relative rounded-xl border border-secondary/30 bg-card shadow-md hover:shadow-lg hover:shadow-secondary/10 transition-all duration-300 overflow-hidden">
      {/* Subtle top accent line */}
      <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-primary via-secondary to-accent opacity-60" />

      {/* === DESKTOP LAYOUT (horizontal) === */}
      <div className="hidden md:flex p-5 gap-5">
        {/* LEFT: Avatar + Name */}
        <div className="flex flex-col items-center justify-center min-w-[140px] gap-2">
          <div className="relative">
            <div className="absolute -inset-1 rounded-full bg-gradient-to-br from-secondary to-primary opacity-40" />
            <Avatar className="relative h-20 w-20 ring-2 ring-secondary/50 ring-offset-2 ring-offset-card">
              <AvatarImage src={seeker.profile?.avatar_url || undefined} />
              <AvatarFallback className="bg-primary/10 text-primary text-lg font-semibold">
                {initials}
              </AvatarFallback>
            </Avatar>
          </div>
          <div className="text-center mt-1">
            <h3 className="font-bold text-sm text-foreground leading-tight">{fullName}</h3>
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-medium mt-0.5">
              {jobTitle}
            </p>
          </div>
          {/* Social icons row */}
          <div className="flex items-center gap-2 mt-1">
            {seeker.profile?.linkedin && (
              <a href={seeker.profile.linkedin} target="_blank" rel="noopener noreferrer"
                className="text-muted-foreground hover:text-secondary transition-colors">
                <Linkedin className="h-3.5 w-3.5" />
              </a>
            )}
            <button onClick={() => onViewProfile(seeker.user_id)}
              className="text-muted-foreground hover:text-secondary transition-colors">
              <Globe className="h-3.5 w-3.5" />
            </button>
            {seeker.cv_url && (
              <a href={seeker.cv_url} target="_blank" rel="noopener noreferrer"
                className="text-muted-foreground hover:text-secondary transition-colors">
                <Link2 className="h-3.5 w-3.5" />
              </a>
            )}
            <button onClick={() => onContact(seeker)}
              className="text-muted-foreground hover:text-secondary transition-colors">
              <Mail className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* MIDDLE: About + Meta */}
        <div className="flex-1 flex flex-col justify-center gap-2 border-l border-border/50 pl-5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">About Me</h4>
          <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
            {seeker.bio || "Experienced professional seeking new opportunities."}
          </p>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground mt-1">
            {seeker.preferred_location && seeker.preferred_location.length > 0 && (
              <span className="flex items-center gap-1">
                <MapPin className="h-3 w-3 text-secondary" />
                {seeker.preferred_location.slice(0, 2).join(", ")}
              </span>
            )}
            {seeker.experience_years != null && (
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3 text-secondary" />
                {seeker.experience_years} yrs exp
              </span>
            )}
            {seeker.education_level && (
              <span className="flex items-center gap-1">
                <Briefcase className="h-3 w-3 text-secondary" />
                {seeker.education_level}
              </span>
            )}
          </div>
        </div>

        {/* RIGHT: Competencies + Buttons */}
        <div className="flex flex-col justify-between min-w-[180px] border-l border-border/50 pl-5 gap-3">
          {allCompetencies.length > 0 && (
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-foreground mb-2">
                Core Competencies
              </h4>
              <ul className="space-y-1.5">
                {allCompetencies.map((comp, idx) => {
                  const Icon = COMPETENCY_ICONS[idx % COMPETENCY_ICONS.length];
                  return (
                    <li key={idx} className="flex items-center gap-2 text-[11px] text-muted-foreground">
                      <Icon className="h-3 w-3 text-accent shrink-0" />
                      <span className="truncate">{comp}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <Button variant="outline" size="sm" className="h-7 text-xs justify-between border-secondary/30 hover:border-secondary hover:bg-secondary/5"
              onClick={() => onViewProfile(seeker.user_id)}>
              View Profile <Eye className="h-3 w-3 ml-1" />
            </Button>
            {seeker.cv_url && (
              <Button variant="outline" size="sm" className="h-7 text-xs justify-between border-secondary/30 hover:border-secondary hover:bg-secondary/5"
                onClick={() => window.open(seeker.cv_url!, '_blank')}>
                Download CV <Download className="h-3 w-3 ml-1" />
              </Button>
            )}
            <Button size="sm" className="h-7 text-xs justify-between"
              onClick={() => onContact(seeker)}>
              Contact {firstName || "Seeker"} <Mail className="h-3 w-3 ml-1" />
            </Button>
          </div>
        </div>
      </div>

      {/* === MOBILE LAYOUT (stacked) === */}
      <div className="flex flex-col md:hidden p-4 gap-3">
        {/* Top: Avatar + Name */}
        <div className="flex items-center gap-3">
          <div className="relative shrink-0">
            <div className="absolute -inset-0.5 rounded-full bg-gradient-to-br from-secondary to-primary opacity-40" />
            <Avatar className="relative h-14 w-14 ring-2 ring-secondary/50 ring-offset-1 ring-offset-card">
              <AvatarImage src={seeker.profile?.avatar_url || undefined} />
              <AvatarFallback className="bg-primary/10 text-primary text-sm font-semibold">
                {initials}
              </AvatarFallback>
            </Avatar>
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-bold text-sm text-foreground leading-tight truncate">{fullName}</h3>
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-medium mt-0.5 truncate">
              {jobTitle}
            </p>
            <div className="flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground mt-1">
              {seeker.preferred_location && seeker.preferred_location.length > 0 && (
                <span className="flex items-center gap-0.5">
                  <MapPin className="h-2.5 w-2.5 text-secondary" />
                  {seeker.preferred_location[0]}
                </span>
              )}
              {seeker.experience_years != null && (
                <span className="flex items-center gap-0.5">
                  <Clock className="h-2.5 w-2.5 text-secondary" />
                  {seeker.experience_years} yrs
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Bio */}
        {seeker.bio && (
          <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">{seeker.bio}</p>
        )}

        {/* Competencies */}
        {allCompetencies.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {allCompetencies.map((comp, idx) => (
              <Badge key={idx} variant="secondary" className="text-[10px] font-normal gap-1 px-2 py-0.5">
                {comp}
              </Badge>
            ))}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-2 pt-1">
          <Button variant="outline" size="sm" className="h-7 text-xs flex-1 min-w-[80px] border-secondary/30"
            onClick={() => onViewProfile(seeker.user_id)}>
            <Eye className="h-3 w-3 mr-1" /> Profile
          </Button>
          {seeker.cv_url && (
            <Button variant="outline" size="sm" className="h-7 text-xs flex-1 min-w-[80px] border-secondary/30"
              onClick={() => window.open(seeker.cv_url!, '_blank')}>
              <Download className="h-3 w-3 mr-1" /> CV
            </Button>
          )}
          <Button size="sm" className="h-7 text-xs flex-1 min-w-[80px]"
            onClick={() => onContact(seeker)}>
            <Mail className="h-3 w-3 mr-1" /> Contact
          </Button>
        </div>

        {/* Social row */}
        <div className="flex items-center justify-center gap-3 pt-1 border-t border-border/40">
          {seeker.profile?.linkedin && (
            <a href={seeker.profile.linkedin} target="_blank" rel="noopener noreferrer"
              className="text-muted-foreground hover:text-secondary transition-colors">
              <Linkedin className="h-3.5 w-3.5" />
            </a>
          )}
          <button onClick={() => onViewProfile(seeker.user_id)}
            className="text-muted-foreground hover:text-secondary transition-colors">
            <Globe className="h-3.5 w-3.5" />
          </button>
          {seeker.cv_url && (
            <a href={seeker.cv_url} target="_blank" rel="noopener noreferrer"
              className="text-muted-foreground hover:text-secondary transition-colors">
              <Link2 className="h-3.5 w-3.5" />
            </a>
          )}
          <button onClick={() => onContact(seeker)}
            className="text-muted-foreground hover:text-secondary transition-colors">
            <Mail className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default JobSeekerCard;
