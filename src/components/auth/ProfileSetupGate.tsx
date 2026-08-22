import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import CurriculumSelector from "@/components/curriculum/CurriculumSelector";
import { toast } from "sonner";

/**
 * One-time onboarding for accounts created before the
 * Country -> Education Level -> Curriculum architecture.
 *
 * Users whose profile already carries all three values NEVER see this.
 * Mounted globally so it also covers Google sign-in.
 */
const ProfileSetupGate = () => {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [value, setValue] = useState<{ countryId: string | null; educationLevel: string | null; curriculumId: string | null }>({
    countryId: null,
    educationLevel: null,
    curriculumId: null,
  });

  const check = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    const user = session?.user;
    if (!user) { setOpen(false); return; }
    if (!user.email_confirmed_at && !(user as any).confirmed_at) { setOpen(false); return; }

    const { data: profile } = await supabase
      .from("profiles")
      .select("country_id, curriculum_id, education_level")
      .eq("id", user.id)
      .maybeSingle();
    if (!profile) return;

    const p: any = profile;
    const complete = !!p.country_id && !!p.curriculum_id && !!p.education_level;
    if (complete) { setOpen(false); return; }

    setUserId(user.id);
    setValue({
      countryId: p.country_id ?? null,
      educationLevel: p.education_level ?? null,
      curriculumId: p.curriculum_id ?? null,
    });
    setOpen(true);
  }, []);

  useEffect(() => {
    void check();
    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      setTimeout(() => void check(), 0);
    });
    return () => subscription.unsubscribe();
  }, [check]);

  const handleSave = async () => {
    if (!userId) return;
    if (!value.countryId || !value.educationLevel || !value.curriculumId) {
      toast.error("Please select your country, education level and curriculum");
      return;
    }
    setSaving(true);
    try {
      // education_level is protected by a DB trigger — persist it via the RPC.
      await (supabase as any).rpc("claim_signup_identity", {
        _account_type: null,
        _education_level: value.educationLevel,
      });
      const { error } = await supabase
        .from("profiles")
        .update({ country_id: value.countryId, curriculum_id: value.curriculumId } as any)
        .eq("id", userId);
      if (error) throw error;
      try { localStorage.setItem("soma_education_level", value.educationLevel); } catch {}
      setOpen(false);
      toast.success("Setup complete");
      // No full-page reload: re-check quietly so the current page stays mounted.
      void check();

    } catch (e: any) {
      toast.error(e?.message || "Could not save your setup. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <Dialog open>
      <DialogContent
        className="max-w-md"
        onEscapeKeyDown={(e) => e.preventDefault()}
        onPointerDownOutside={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Complete your setup</DialogTitle>
          <DialogDescription>
            Choose your country, education level and curriculum. We only ask this once.
          </DialogDescription>
        </DialogHeader>

        <CurriculumSelector value={value} onChange={setValue} required />

        <Button className="w-full" onClick={handleSave} disabled={saving}>
          {saving ? "Saving…" : "Continue"}
        </Button>
      </DialogContent>
    </Dialog>
  );
};

export default ProfileSetupGate;
