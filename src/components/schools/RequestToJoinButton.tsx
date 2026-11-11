import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { GraduationCap, Clock, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { modeLabel, type LearningMode } from "@/lib/learner-enrollment";

interface Props {
  schoolId: string;
  schoolName: string;
  className?: string;
  size?: "sm" | "default";
}

type Enrollment = {
  enrollment_id: string;
  school_id: string;
  status: string;
  class_name: string | null;
  learner_uid: string | null;
  learning_mode?: string | null;
};

/**
 * "Request to Join This School" — rendered only for learner accounts on an
 * approved school the user is not already connected to.
 * Eligibility is decided by the backend (can_request_to_join_school).
 */
export const RequestToJoinButton = ({ schoolId, schoolName, className, size = "sm" }: Props) => {
  const navigate = useNavigate();
  const [eligible, setEligible] = useState(false);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [checked, setChecked] = useState(false);
  const [open, setOpen] = useState(false);
  const [classLabel, setClassLabel] = useState("");
  const [note, setNote] = useState("");
  const [mode, setMode] = useState<LearningMode>("physical");
  const [physicalElsewhere, setPhysicalElsewhere] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    const { data: session } = await supabase.auth.getSession();
    if (!session.session?.user) {
      setEligible(false);
      setEnrollment(null);
      setChecked(true);
      return;
    }

    const [eligRes, enrollRes] = await Promise.all([
      (supabase as any).rpc("can_request_to_join_school", { _school_id: schoolId }),
      (supabase as any).rpc("my_school_enrollments"),
    ]);

    const mine = ((enrollRes?.data || []) as Enrollment[]).find(
      (e) =>
        e.school_id === schoolId &&
        ["pending_request", "pending_invite", "active", "suspended"].includes(e.status),
    );
    setEnrollment(mine ?? null);
    const physical = ((enrollRes?.data || []) as (Enrollment & { school_name?: string })[]).find(
      (e) => e.school_id !== schoolId && e.status === "active" && e.learning_mode !== "online",
    );
    setPhysicalElsewhere(physical?.school_name ?? null);
    setEligible(!!eligRes?.data);
    setChecked(true);
  }, [schoolId]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async () => {
    setSubmitting(true);
    const { error } = await (supabase as any).rpc("request_to_join_school", {
      _school_id: schoolId,
      _class_name: classLabel.trim() || null,
      _note: note.trim() || null,
      _mode: mode,
    });
    setSubmitting(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Request sent to ${schoolName} as ${modeLabel(mode)}`);
    setOpen(false);
    setClassLabel("");
    setNote("");
    void load();
  };

  if (!checked) return null;

  if (enrollment?.status === "pending_request") {
    return (
      <Badge variant="secondary" className={`gap-1.5 py-1.5 px-3 ${className ?? ""}`}>
        <Clock className="h-3.5 w-3.5" />
        Join request pending
      </Badge>
    );
  }

  if (enrollment?.status === "active") {
    return (
      <Badge className={`gap-1.5 py-1.5 px-3 ${className ?? ""}`}>
        <CheckCircle2 className="h-3.5 w-3.5" />
        {modeLabel(enrollment.learning_mode)}{enrollment.class_name ? ` · ${enrollment.class_name}` : ""}
      </Badge>
    );
  }

  if (!eligible) return null;

  return (
    <>
      <Button size={size} variant="secondary" className={className} onClick={() => setOpen(true)}>
        <GraduationCap className="h-4 w-4 mr-1.5" />
        Request to Join This School
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-1.5rem)] max-w-md overflow-y-auto rounded-lg p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle>Request to join {schoolName}</DialogTitle>
            <DialogDescription>
              The school reviews your request. Your SOMA account, saved resources and follows stay
              yours whatever they decide.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>How will you study here?</Label>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Enrollment type">
                {(["physical", "online"] as LearningMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={mode === m}
                    onClick={() => setMode(m)}
                    className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                      mode === m ? "border-primary bg-primary/10" : "border-border text-muted-foreground hover:bg-accent"
                    }`}
                  >
                    <span className="block text-sm font-semibold text-foreground">{modeLabel(m)}</span>
                    {m === "physical" ? "I attend this school in person" : "I study online with this school"}
                  </button>
                ))}
              </div>
              {mode === "physical" && physicalElsewhere && (
                <p className="text-xs text-muted-foreground">
                  You are still a Physical Learner at {physicalElsewhere}. Leave physically there (in My Schools) before this school can approve you as physical.
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="join-class">Class / level you are joining (optional)</Label>
              <Input
                id="join-class"
                value={classLabel}
                onChange={(e) => setClassLabel(e.target.value)}
                placeholder="e.g. P5 or Senior 2"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="join-note">Message to the school (optional)</Label>
              <Textarea
                id="join-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Anything the school should know"
                rows={3}
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="ghost" onClick={() => navigate("/my-schools")}>
              My schools
            </Button>
            <Button onClick={submit} disabled={submitting}>
              {submitting ? "Sending…" : "Send request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default RequestToJoinButton;
