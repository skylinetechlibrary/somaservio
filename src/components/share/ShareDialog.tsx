import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Copy, Check, Search, Send, Share2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import ShareCard from "./ShareCard";
import {
  copyShareLink,
  externalChannels,
  nativeShare,
  recordShare,
  shareToSomaUser,
} from "@/lib/share/shareContent";
import type { ShareMetadata } from "@/lib/share/types";

interface ShareDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  meta: ShareMetadata | null;
  /** Original row, used for share counters that need extra fields. */
  row?: any;
  onShared?: () => void;
}

interface PersonRow {
  id: string;
  first_name: string | null;
  last_name: string | null;
  avatar_url: string | null;
}

const ShareDialog = ({ open, onOpenChange, meta, row, onShared }: ShareDialogProps) => {
  const [copied, setCopied] = useState(false);
  const [query, setQuery] = useState("");
  const [people, setPeople] = useState<PersonRow[]>([]);
  const [sending, setSending] = useState<string | null>(null);

  const channels = useMemo(() => (meta ? externalChannels(meta) : []), [meta]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setPeople([]);
      setCopied(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const term = query.trim();
    if (term.length < 2) {
      setPeople([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      const { data } = await supabase
        .from("profiles")
        .select("id, first_name, last_name, avatar_url")
        .or(`first_name.ilike.%${term}%,last_name.ilike.%${term}%`)
        .limit(8);
      if (!cancelled) setPeople((data as PersonRow[]) ?? []);
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, open]);

  if (!meta) return null;

  const afterShare = () => {
    void recordShare(meta, row);
    onShared?.();
  };

  const handleCopy = async () => {
    const ok = await copyShareLink(meta);
    if (!ok) return toast.error("Could not copy link");
    setCopied(true);
    afterShare();
    toast.success("Link copied");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleNative = async () => {
    const handled = await nativeShare(meta);
    if (handled) afterShare();
    else toast.info("Sharing is not supported on this device");
  };

  const handleSendTo = async (person: PersonRow) => {
    setSending(person.id);
    try {
      await shareToSomaUser(meta, person.id);
      afterShare();
      toast.success(`Sent to ${person.first_name ?? "member"}`);
    } catch (err: any) {
      toast.error(err?.message ?? "Could not send");
    } finally {
      setSending(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md mx-auto max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-base">Share {meta.typeLabel.toLowerCase()}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <ShareCard meta={meta} />

          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Send to someone on SOMA KONNECT</p>
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search members…"
                className="pl-8 h-9"
              />
            </div>
            {people.map((p) => (
              <button
                key={p.id}
                onClick={() => handleSendTo(p)}
                disabled={sending === p.id}
                className="flex w-full items-center gap-2 rounded-md p-2 text-left hover:bg-accent disabled:opacity-60"
              >
                <Avatar className="h-8 w-8">
                  <AvatarImage src={p.avatar_url ?? undefined} />
                  <AvatarFallback>{(p.first_name?.[0] ?? "") + (p.last_name?.[0] ?? "")}</AvatarFallback>
                </Avatar>
                <span className="flex-1 truncate text-sm">
                  {`${p.first_name ?? ""} ${p.last_name ?? ""}`.trim() || "SOMA KONNECT member"}
                </span>
                <Send className="h-4 w-4 text-muted-foreground" />
              </button>
            ))}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Share elsewhere</p>
            <div className="grid grid-cols-2 gap-2">
              {channels.map((c) => (
                <Button
                  key={c.key}
                  variant="outline"
                  size="sm"
                  className="justify-start text-xs h-9"
                  onClick={() => {
                    window.open(c.href, "_blank", "noopener,noreferrer");
                    afterShare();
                  }}
                >
                  {c.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex-1 truncate rounded-lg bg-muted px-3 py-2 text-xs">{meta.previewUrl}</div>
            <Button variant="outline" size="sm" onClick={handleCopy}>
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            </Button>
            {typeof navigator !== "undefined" && !!navigator.share && (
              <Button variant="outline" size="sm" onClick={handleNative}>
                <Share2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ShareDialog;
