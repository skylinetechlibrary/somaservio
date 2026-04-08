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
    <div className="relative rounded-lg border-2 border-primary/30 bg-card shadow-lg overflow-hidden">
      {/* Subtle geometric background */}
      <div className="absolute inset-0 opacity-[0.03] pointer-events-none">
        <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
          <pattern id={`geo-${seeker.id}`} x="0" y="0" width="60" height="60" patternUnits="userSpaceOnUse">
            <path d="M30 5 L55 30 L30 55 L5 30 Z" fill="none" stroke="currentColor" strokeWidth="1" />
          </pattern>
          <rect width="100%" height="100%" fill={`url(#geo-${seeker.id})`} />
        </svg>
      </div>

      {/* Always 3-column grid */}
      <div className="relative z-10 grid items-center gap-2 p-2.5 sm:gap-4 sm:p-4 md:gap-6 md:p-6"
        style={{ gridTemplateColumns: '1fr 1.5fr 1fr' }}>

        {/* COL 1: Profile */}
        <div className="flex flex-col items-center text-center min-w-0">
          <div className="relative shrink-0">
            <div className="absolute -inset-1 rounded-full border-2 border-primary" />
            <Avatar className="relative h-10 w-10 sm:h-16 sm:w-16 md:h-24 md:w-24">
              <AvatarImage src={seeker.profile?.avatar_url || undefined} />
              <AvatarFallback className="bg-muted text-muted-foreground text-[10px] sm:text-sm md:text-xl font-bold">
                {initials}
              </AvatarFallback>
            </Avatar>
          </div>
          <h3 className="font-bold text-[10px] sm:text-xs md:text-base text-foreground uppercase mt-1.5 sm:mt-2 leading-tight truncate w-full">
            {fullName}
          </h3>
          <p className="text-[8px] sm:text-[10px] md:text-xs uppercase tracking-wider text-primary font-semibold truncate w-full">
            {jobTitle}
          </p>
          {/* Social icons */}
          <div className="hidden sm:flex items-center gap-2 mt-2">
            {seeker.profile?.linkedin && (
              <a href={seeker.profile.linkedin} target="_blank" rel="noopener noreferrer"
                className="text-primary/50 hover:text-primary transition-colors">
                <Linkedin className="h-3 w-3 md:h-4 md:w-4" />
              </a>
            )}
            <button onClick={() => onViewProfile(seeker.user_id)}
              className="text-primary/50 hover:text-primary transition-colors">
              <Globe className="h-3 w-3 md:h-4 md:w-4" />
            </button>
            <button onClick={() => onContact(seeker)}
              className="text-primary/50 hover:text-primary transition-colors">
              <Mail className="h-3 w-3 md:h-4 md:w-4" />
            </button>
          </div>
        </div>

        {/* COL 2: About Me */}
        <div className="min-w-0 border-l border-r border-border/30 px-2 sm:px-3 md:px-5 self-center">
          <h4 className="text-[9px] sm:text-xs md:text-sm font-bold uppercase tracking-wider text-foreground mb-0.5">
            About Me
          </h4>
          <div className="w-8 sm:w-12 md:w-16 h-0.5 bg-primary/40 mb-1 sm:mb-2" />
          <p className="text-[9px] sm:text-xs md:text-sm text-muted-foreground leading-snug line-clamp-2 md:line-clamp-3">
            {seeker.bio || "Experienced professional seeking new opportunities in the education sector."}
          </p>
        </div>

        {/* COL 3: Skills + Actions */}
        <div className="min-w-0 flex flex-col gap-1.5 sm:gap-2">
          <h4 className="text-[9px] sm:text-xs md:text-sm font-bold uppercase tracking-wider text-foreground hidden sm:block">
            Core Competencies
          </h4>
          {/* Skills list - hidden on very small, compact on sm */}
          <ul className="hidden sm:block space-y-0.5 md:space-y-1">
            {(allCompetencies.length > 0 ? allCompetencies.slice(0, 3) : [{ label: "No skills listed", italic: true }]).map((comp, idx) => {
              const label = typeof comp === 'string' ? comp : (comp as any).label;
              const italic = typeof comp !== 'string';
              const Icon = COMPETENCY_ICONS[idx % COMPETENCY_ICONS.length];
              return (
                <li key={idx} className={`flex items-center gap-1 text-[10px] md:text-xs text-muted-foreground truncate ${italic ? 'italic' : ''}`}>
                  <Icon className="h-3 w-3 text-primary shrink-0" />
                  <span className="truncate">{label}</span>
                </li>
              );
            })}
          </ul>

          {/* Action buttons: icons-only on mobile, text on md+ */}
          <div className="flex sm:flex-col gap-1 sm:gap-1.5 mt-auto">
            <Button
              variant="outline"
              size="sm"
              className="h-7 sm:h-8 md:h-9 text-[10px] md:text-xs rounded-full border-primary/30 hover:border-primary hover:bg-primary/5 px-2 sm:px-3 md:px-4 flex-1 sm:flex-none"
              onClick={() => onViewProfile(seeker.user_id)}
            >
              <Eye className="h-3 w-3 shrink-0" />
              <span className="hidden sm:inline ml-1 truncate">View Portfolio</span>
            </Button>
            {seeker.cv_url && (
              <Button
                variant="outline"
                size="sm"
                className="h-7 sm:h-8 md:h-9 text-[10px] md:text-xs rounded-full border-primary/30 hover:border-primary hover:bg-primary/5 px-2 sm:px-3 md:px-4 flex-1 sm:flex-none"
                onClick={() => window.open(seeker.cv_url!, '_blank')}
              >
                <Download className="h-3 w-3 shrink-0" />
                <span className="hidden sm:inline ml-1 truncate">Resume</span>
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              className="h-7 sm:h-8 md:h-9 text-[10px] md:text-xs rounded-full border-primary/30 hover:border-primary hover:bg-primary/5 px-2 sm:px-3 md:px-4 flex-1 sm:flex-none"
              onClick={() => onContact(seeker)}
            >
              <Mail className="h-3 w-3 shrink-0" />
              <span className="hidden sm:inline ml-1 truncate">Contact</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default JobSeekerCard;
