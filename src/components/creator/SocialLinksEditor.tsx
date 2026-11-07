import { useState } from "react";
import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  detectSocialPlatform, makeSocialLink, normalizeSocialUrl, socialColumnsFromLinks,
  SOCIAL_PLATFORM_LABELS, type SocialLink,
} from "@/lib/social-platforms";
import { SocialPlatformIcon } from "./SocialPlatformIcon";

interface Props {
  userId: string | null;
  links: SocialLink[];
  onChange: (links: SocialLink[]) => void;
}

/** One URL field at a time; the platform is detected from the link and saved immediately. */
export function SocialLinksEditor({ userId, links, onChange }: Props) {
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const persist = async (next: SocialLink[]) => {
    if (!userId) return false;
    setBusy(true);
    const { error } = await supabase.from("profiles").update({
      social_links: next.map(({ id, url, platform }) => ({ id, url, platform })),
      ...socialColumnsFromLinks(next),
    } as any).eq("id", userId);
    setBusy(false);
    if (error) { toast.error(error.message); return false; }
    onChange(next);
    return true;
  };

  const reset = () => { setDraft(""); setAdding(false); setEditingId(null); };

  const submit = async () => {
    const url = normalizeSocialUrl(draft);
    if (!url) { toast.error("Enter a valid link, e.g. https://www.tiktok.com/@yourname"); return; }
    if (links.some((l) => l.url === url && l.id !== editingId)) { toast.error("You have already added this link"); return; }
    const next = editingId
      ? links.map((l) => (l.id === editingId ? makeSocialLink(url, l.id) : l))
      : [...links, makeSocialLink(url)];
    if (await persist(next)) {
      toast.success(editingId ? "Social link updated" : `${SOCIAL_PLATFORM_LABELS[detectSocialPlatform(url)]} link added`);
      reset();
    }
  };

  const remove = async (id: string) => {
    if (await persist(links.filter((l) => l.id !== id))) {
      toast.success("Social link removed");
      if (editingId === id) reset();
    }
  };

  const showField = adding || !!editingId;
  const detected = draft.trim() ? detectSocialPlatform(draft) : null;

  return (
    <div className="space-y-3">
      {links.length === 0 && !showField && (
        <p className="text-sm text-muted-foreground">No social media links yet.</p>
      )}

      {links.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {links.map((link) => (
            <li key={link.id} className="flex items-center gap-3 px-3 py-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted">
                <SocialPlatformIcon platform={link.platform} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium">{SOCIAL_PLATFORM_LABELS[link.platform]}</p>
                <p className="truncate text-xs text-muted-foreground">{link.url}</p>
              </div>
              <Button
                variant="ghost" size="icon" className="h-8 w-8" aria-label="Edit link" disabled={busy}
                onClick={() => { setAdding(false); setEditingId(link.id); setDraft(link.url); }}
              >
                <Pencil className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Remove link" disabled={busy} onClick={() => void remove(link.id)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      {showField ? (
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">
              <SocialPlatformIcon platform={detected ?? "website"} className={detected ? "" : "text-muted-foreground"} />
            </span>
            <Input
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void submit(); } if (e.key === "Escape") reset(); }}
              placeholder="Paste your profile link"
              className="pl-9"
              aria-label="Social media link"
            />
          </div>
          <Button size="icon" onClick={() => void submit()} disabled={busy || !draft.trim()} aria-label="Save link"><Check className="h-4 w-4" /></Button>
          <Button size="icon" variant="ghost" onClick={reset} disabled={busy} aria-label="Cancel"><X className="h-4 w-4" /></Button>
        </div>
      ) : (
        <Button variant="outline" onClick={() => { setEditingId(null); setDraft(""); setAdding(true); }} disabled={!userId}>
          <Plus className="mr-1 h-4 w-4" /> Add Social Media
        </Button>
      )}
    </div>
  );
}
