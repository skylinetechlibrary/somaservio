import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Download,
  Eye,
  Mail,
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
    <div className="relative rounded-lg border-2 border-[hsl(var(--primary))] bg-card shadow-lg overflow-hidden">
      {/* Subtle geometric background pattern */}
      <div className="absolute inset-0 opacity-[0.04] pointer-events-none">
        <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
          <pattern id={`geo-${seeker.id}`} x="0" y="0" width="60" height="60" patternUnits="userSpaceOnUse">
            <path d="M30 5 L55 30 L30 55 L5 30 Z" fill="none" stroke="currentColor" strokeWidth="1" />
            <path d="M30 15 L45 30 L30 45 L15 30 Z" fill="none" stroke="currentColor" strokeWidth="0.5" />
          </pattern>
          <rect width="100%" height="100%" fill={`url(#geo-${seeker.id})`} />
        </svg>
      </div>

      {/* === DESKTOP LAYOUT === */}
      <div className="hidden md:flex relative z-10 p-6 gap-6">
        {/* LEFT: Avatar + Name + Social */}
        <div className="flex flex-col items-center justify-between min-w-[160px]">
          <div className="flex flex-col items-center gap-3">
            {/* Avatar with teal ring */}
            <div className="relative">
              <div className="absolute -inset-1.5 rounded-full border-2 border-[hsl(var(--primary))]" />
              <Avatar className="relative h-28 w-28">
                <AvatarImage src={seeker.profile?.avatar_url || undefined} />
                <AvatarFallback className="bg-muted text-muted-foreground text-2xl font-bold">
                  {initials}
                </AvatarFallback>
              </Avatar>
            </div>
            {/* Name & Title */}
            <div className="text-center mt-2">
              <h3 className="font-bold text-lg text-foreground tracking-wide uppercase">
                {fullName}
              </h3>
              <p className="text-[11px] uppercase tracking-[0.2em] text-primary font-semibold mt-1">
                {jobTitle}
              </p>
            </div>
          </div>
          {/* Social icons */}
          <div className="flex items-center gap-4 mt-4">
            {seeker.profile?.linkedin && (
              <a href={seeker.profile.linkedin} target="_blank" rel="noopener noreferrer"
                className="text-primary/60 hover:text-primary transition-colors">
                <Linkedin className="h-4 w-4" />
              </a>
            )}
            <button onClick={() => onViewProfile(seeker.user_id)}
              className="text-primary/60 hover:text-primary transition-colors">
              <Globe className="h-4 w-4" />
            </button>
            {seeker.cv_url && (
              <a href={seeker.cv_url} target="_blank" rel="noopener noreferrer"
                className="text-primary/60 hover:text-primary transition-colors">
                <Link2 className="h-4 w-4" />
              </a>
            )}
            <button onClick={() => onContact(seeker)}
              className="text-primary/60 hover:text-primary transition-colors">
              <Mail className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* MIDDLE: About Me */}
        <div className="flex-1 flex flex-col justify-center border-l border-border/40 pl-6">
          <h4 className="text-base font-bold uppercase tracking-wider text-foreground mb-1">
            About Me
          </h4>
          <div className="w-16 h-0.5 bg-primary/40 mb-3" />
          <p className="text-sm text-muted-foreground leading-relaxed">
            {seeker.bio || "Experienced professional seeking new opportunities in the education sector. Passionate about making a difference."}
          </p>
        </div>

        {/* RIGHT: Competencies + Buttons */}
        <div className="flex flex-col justify-between min-w-[200px] border-l border-border/40 pl-6">
          {/* Competencies */}
          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-foreground mb-3">
              Core Competencies
            </h4>
            <ul className="space-y-2">
              {allCompetencies.length > 0 ? (
                allCompetencies.map((comp, idx) => {
                  const Icon = COMPETENCY_ICONS[idx % COMPETENCY_ICONS.length];
                  return (
                    <li key={idx} className="flex items-start gap-2 text-sm text-muted-foreground">
                      <Icon className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                      <span>{comp}</span>
                    </li>
                  );
                })
              ) : (
                <li className="text-sm text-muted-foreground italic">No skills listed</li>
              )}
            </ul>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col gap-2 mt-4">
            <Button
              variant="outline"
              size="sm"
              className="h-9 text-xs justify-between rounded-full border-primary/40 hover:border-primary hover:bg-primary/5 px-4"
              onClick={() => onViewProfile(seeker.user_id)}
            >
              View Portfolio
              <Eye className="h-3.5 w-3.5 ml-2" />
            </Button>
            {seeker.cv_url && (
              <Button
                variant="outline"
                size="sm"
                className="h-9 text-xs justify-between rounded-full border-primary/40 hover:border-primary hover:bg-primary/5 px-4"
                onClick={() => window.open(seeker.cv_url!, '_blank')}
              >
                Download Resume
                <Download className="h-3.5 w-3.5 ml-2" />
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              className="h-9 text-xs justify-between rounded-full border-primary/40 hover:border-primary hover:bg-primary/5 px-4"
              onClick={() => onContact(seeker)}
            >
              Contact {firstName || "Seeker"}
              <Mail className="h-3.5 w-3.5 ml-2" />
            </Button>
          </div>
        </div>
      </div>

      {/* === MOBILE LAYOUT === */}
      <div className="flex flex-col md:hidden relative z-10 p-4 gap-4">
        {/* Avatar + Name */}
        <div className="flex flex-col items-center gap-2">
          <div className="relative">
            <div className="absolute -inset-1.5 rounded-full border-2 border-[hsl(var(--primary))]" />
            <Avatar className="relative h-20 w-20">
              <AvatarImage src={seeker.profile?.avatar_url || undefined} />
              <AvatarFallback className="bg-muted text-muted-foreground text-lg font-bold">
                {initials}
              </AvatarFallback>
            </Avatar>
          </div>
          <h3 className="font-bold text-base text-foreground tracking-wide uppercase mt-1">
            {fullName}
          </h3>
          <p className="text-[10px] uppercase tracking-[0.2em] text-primary font-semibold">
            {jobTitle}
          </p>
        </div>

        {/* About Me */}
        <div>
          <h4 className="text-sm font-bold uppercase tracking-wider text-foreground mb-1">About Me</h4>
          <div className="w-12 h-0.5 bg-primary/40 mb-2" />
          <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
            {seeker.bio || "Experienced professional seeking new opportunities."}
          </p>
        </div>

        {/* Competencies */}
        {allCompetencies.length > 0 && (
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-foreground mb-2">Core Competencies</h4>
            <ul className="space-y-1.5">
              {allCompetencies.map((comp, idx) => {
                const Icon = COMPETENCY_ICONS[idx % COMPETENCY_ICONS.length];
                return (
                  <li key={idx} className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Icon className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span>{comp}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col gap-2">
          <Button
            variant="outline"
            size="sm"
            className="h-8 text-xs justify-between rounded-full border-primary/40 px-4"
            onClick={() => onViewProfile(seeker.user_id)}
          >
            View Portfolio <Eye className="h-3 w-3 ml-1" />
          </Button>
          {seeker.cv_url && (
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs justify-between rounded-full border-primary/40 px-4"
              onClick={() => window.open(seeker.cv_url!, '_blank')}
            >
              Download Resume <Download className="h-3 w-3 ml-1" />
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            className="h-8 text-xs justify-between rounded-full border-primary/40 px-4"
            onClick={() => onContact(seeker)}
          >
            Contact {firstName || "Seeker"} <Mail className="h-3 w-3 ml-1" />
          </Button>
        </div>

        {/* Social icons */}
        <div className="flex items-center justify-center gap-4 pt-2 border-t border-border/30">
          {seeker.profile?.linkedin && (
            <a href={seeker.profile.linkedin} target="_blank" rel="noopener noreferrer"
              className="text-primary/60 hover:text-primary transition-colors">
              <Linkedin className="h-4 w-4" />
            </a>
          )}
          <button onClick={() => onViewProfile(seeker.user_id)}
            className="text-primary/60 hover:text-primary transition-colors">
            <Globe className="h-4 w-4" />
          </button>
          {seeker.cv_url && (
            <a href={seeker.cv_url} target="_blank" rel="noopener noreferrer"
              className="text-primary/60 hover:text-primary transition-colors">
              <Link2 className="h-4 w-4" />
            </a>
          )}
          <button onClick={() => onContact(seeker)}
            className="text-primary/60 hover:text-primary transition-colors">
            <Mail className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default JobSeekerCard;
