import { Link } from "react-router-dom";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { jobApplicationState } from "@/lib/job-rules";

interface Props {
  posterId: string | null;
  userId: string | null;
  hasApplied: boolean;
  checking: boolean;
  closed: boolean;
  onApply: () => void;
  className?: string;
  variant?: "default" | "outline";
}

export default function JobApplyAction({ posterId, userId, hasApplied, checking, closed, onApply, className, variant = "outline" }: Props) {
  const state = jobApplicationState(posterId, userId, hasApplied);
  if (state === "owner") return null;
  if (state === "applied") return (
    <div className="flex min-w-0 flex-col items-center justify-center gap-0.5 text-center">
      <span className="text-xs font-semibold text-muted-foreground">Already Applied</span>
      <Button asChild variant="link" className="h-auto whitespace-normal p-0 text-[11px] leading-tight">
        <Link to="/my-applications" onClick={event => event.stopPropagation()}>View Your Applications</Link>
      </Button>
    </div>
  );
  return (
    <Button size="sm" variant={variant} disabled={checking || closed} className={className}
      onClick={event => { event.stopPropagation(); if (!checking && !closed) onApply(); }}>
      <Send className="mr-1.5 h-4 w-4" />{checking ? "Checking…" : closed ? "Closed" : "Apply Now"}
    </Button>
  );
}