import ShareButton from "@/components/share/ShareButton";

interface Props {
  job: {
    id: string;
    job_title: string;
    job_description?: string | null;
    location?: string | null;
    job_type?: string | null;
    profiles?: { school_or_workplace?: string | null } | null;
  };
  className?: string;
}

/** Job sharing through the universal SOMA KONNECT share engine. */
const ShareJobMenu = ({ job, className }: Props) => (
  <ShareButton
    type="job"
    row={job}
    variant="outline"
    size="sm"
    className={`h-8 text-xs px-1 ${className ?? ""}`}
  />
);

export default ShareJobMenu;
