import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Sparkles, Link2, Paperclip, Pencil, Plus, MoreHorizontal, Send, Loader2,
  FileText, FileSearch, HelpCircle, Search, Lightbulb, Languages, ChevronRight,
  Download, Eye, Bot, LayoutGrid, List,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import { getR2OrSignedUrl } from "@/lib/r2";
import { useAIRouter } from "@/hooks/useAIRouter";
import { toast } from "sonner";
import ResourceCard from "@/components/library/ResourceCard";
import type { ComponentProps } from "react";

export type PanelTab = "ai" | "related" | "attached" | "edit";

export interface PanelResource {
  id: string;
  title: string;
  class_level?: string | null;
  subject?: string | null;
  resource_type?: string | null;
  file_size?: number | null;
  file_type?: string | null;
  file_path?: string | null;
  source_name?: string | null;
  source_type?: string | null;
}

interface Props {
  resource: PanelResource;
  currentPage?: number;
  onSelectRelated?: (id: string) => void;
  onDownloadRelated?: (resource: PanelResource) => void;
  /** Paid parent resource: its attachments are view-only too. */
  attachmentsLocked?: boolean;
}

const formatSize = (bytes?: number | null) => {
  if (!bytes) return "";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
};

const extOf = (path?: string | null, type?: string | null) => {
  const fromPath = (path || "").split(".").pop() || "";
  if (fromPath && fromPath.length <= 5) return fromPath.toUpperCase();
  return ((type || "FILE").split("/").pop() || "FILE").toUpperCase();
};

const TABS: { id: PanelTab; label: string; icon: typeof Sparkles }[] = [
  { id: "ai", label: "AI Assistant", icon: Sparkles },
  { id: "related", label: "Related Resources", icon: Link2 },
  { id: "attached", label: "Attached Resources", icon: Paperclip },
  { id: "edit", label: "Edit", icon: Pencil },
];

/* ------------------------------- AI Assistant ------------------------------ */

type ChatMessage = { role: "user" | "assistant"; content: string };

const QUICK_ACTIONS: { icon: typeof FileText; label: string; prompt: string }[] = [
  { icon: FileText, label: "Explain this page", prompt: "Explain the content of the current page in simple terms." },
  { icon: FileSearch, label: "Summarize this document", prompt: "Summarize this document in clear bullet points." },
  { icon: HelpCircle, label: "Generate quiz questions", prompt: "Generate 5 quiz questions with answers from this document." },
  { icon: Search, label: "Ask a question", prompt: "" },
  { icon: Lightbulb, label: "Simplify this content", prompt: "Simplify this content so a learner can easily understand it." },
  { icon: Languages, label: "Translate this content", prompt: "Translate the key content of this document into simple English and Luganda." },
];

const AIAssistantPanel = ({ resource, currentPage }: { resource: PanelResource; currentPage?: number }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [history, setHistory] = useState<ChatMessage[][]>([]);
  const [input, setInput] = useState("");
  const { callAI, isLoading } = useAIRouter();
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, isLoading]);

  const send = useCallback(async (text: string) => {
    const question = text.trim();
    if (!question || isLoading) return;
    setInput("");
    const next = [...messages, { role: "user" as const, content: question }];
    setMessages(next);
    const reply = await callAI({
      task: "library_qa",
      messages: next,
      context: {
        title: resource.title,
        subject: resource.subject,
        classLevel: resource.class_level,
        resourceType: resource.resource_type,
        currentPage,
      },
    });
    if (reply) setMessages((m) => [...m, { role: "assistant", content: reply }]);
  }, [messages, isLoading, callAI, resource, currentPage]);

  const newChat = () => {
    if (messages.length) setHistory((h) => [messages, ...h]);
    setMessages([]);
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex items-center justify-between gap-2 px-3 py-2 shrink-0">
        <h3 className="text-sm font-semibold">AI Assistant</h3>
        <div className="flex items-center gap-1">
          <Button size="sm" variant="outline" className="h-7 gap-1 rounded-full text-xs" onClick={newChat}>
            <Plus className="h-3.5 w-3.5" /> New Chat
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon" variant="ghost" className="h-7 w-7"><MoreHorizontal className="h-4 w-4" /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="z-[80]">
              <DropdownMenuItem onClick={newChat}>New chat</DropdownMenuItem>
              <DropdownMenuItem disabled={!history.length} onClick={() => history[0] && setMessages(history[0])}>
                Restore last chat
              </DropdownMenuItem>
              <DropdownMenuItem disabled={!history.length} onClick={() => setHistory([])}>
                Clear history ({history.length})
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0 px-3">
        {messages.length === 0 ? (
          <div className="rounded-xl border bg-muted/30 p-4 animate-fade-in">
            <div className="flex flex-col items-center text-center gap-2">
              <div className="h-14 w-14 rounded-2xl bg-primary/10 flex items-center justify-center">
                <Bot className="h-7 w-7 text-primary" />
              </div>
              <p className="font-semibold text-sm">Welcome to Soma Ai Assistant</p>
              <p className="text-xs text-muted-foreground">
                I can help you understand and learn more about this resource.
              </p>
            </div>
            <div className="mt-4 flex flex-col gap-2">
              {QUICK_ACTIONS.map((a) => (
                <button
                  key={a.label}
                  type="button"
                  onClick={() => (a.prompt ? send(a.prompt) : inputRef.current?.focus())}
                  className="flex items-center gap-2 rounded-lg border bg-background px-3 py-2 text-left text-xs hover:bg-accent transition"
                >
                  <span className="h-6 w-6 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <a.icon className="h-3.5 w-3.5" />
                  </span>
                  {a.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3 py-2 animate-fade-in">
            {messages.map((m, i) => (
              <div key={i} className={m.role === "user" ? "self-end max-w-[85%]" : "max-w-full"}>
                <div className={
                  m.role === "user"
                    ? "rounded-2xl bg-primary text-primary-foreground px-3 py-2 text-xs"
                    : "text-xs whitespace-pre-wrap leading-relaxed"
                }>
                  {m.content}
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Thinking...
              </div>
            )}
            <div ref={endRef} />
          </div>
        )}
      </ScrollArea>

      <div className="p-3 border-t shrink-0">
        <form
          onSubmit={(e) => { e.preventDefault(); send(input); }}
          className="flex items-center gap-2"
        >
          <Input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type your question..."
            className="h-9 text-xs"
          />
          <Button type="submit" size="icon" className="h-9 w-9 shrink-0" disabled={isLoading || !input.trim()}>
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </Button>
        </form>
        <p className="mt-1.5 text-center text-[10px] italic text-muted-foreground">
          AI responses may not always be 100% accurate.
        </p>
      </div>
    </div>
  );
};

/* ------------------------------ Related panel ------------------------------ */

type RelatedResource = ComponentProps<typeof ResourceCard>["resource"] & PanelResource;
type UploaderProfile = NonNullable<ComponentProps<typeof ResourceCard>["uploaderProfile"]>;

const RelatedPanel = ({ resource, onSelectRelated, onDownloadRelated, cardView, onToggleView }: { resource: PanelResource; onSelectRelated?: (id: string) => void; onDownloadRelated?: (resource: PanelResource) => void; cardView: boolean; onToggleView: () => void }) => {
  const [items, setItems] = useState<RelatedResource[]>([]);
  const [profiles, setProfiles] = useState<Record<string, UploaderProfile>>({});
  const [currentUserId, setCurrentUserId] = useState<string>();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const select = "*";
      let results: RelatedResource[] = [];

      // Priority 1: explicit relations created at upload time
      const { data: rel } = await (supabase.from("resource_relations" as any) as any)
        .select(`target_resource_id, resources:target_resource_id(${select})`)
        .eq("source_resource_id", resource.id);
      results = ((rel as any[]) || []).map((r) => r.resources).filter(Boolean);

      // Priority 2: same class + title/subject keyword match
      if (results.length === 0) {
        const keyword = (resource.title || "").split(/\s+/).filter((w) => w.length > 3)[0];
        if (keyword) {
          const q = (supabase.from("resources") as any)
            .select(select)
            .neq("id", resource.id)
            .ilike("title", `%${keyword}%`)
            .limit(12);
          if (resource.class_level) q.eq("class_level", resource.class_level);
          const { data } = await q;
          results = (data as any[]) || [];
        }
      }

      // Priority 3: same class + subject
      if (results.length === 0) {
        const q = (supabase.from("resources") as any)
          .select(select)
          .neq("id", resource.id)
          .limit(12);
        if (resource.class_level) q.eq("class_level", resource.class_level);
        if (resource.subject) q.eq("subject", resource.subject);
        const { data } = await q;
        results = (data as any[]) || [];
      }

      const uploaderIds = [...new Set(results.map((item) => item.uploader_id || item.uploaded_by_user_id).filter((id): id is string => Boolean(id)))];
      const [profileResult, authResult] = await Promise.all([
        uploaderIds.length ? supabase.from("profiles").select("id, first_name, last_name, avatar_url, is_verified").in("id", uploaderIds) : Promise.resolve({ data: [] }),
        supabase.auth.getUser(),
      ]);
      if (!cancelled) {
        setProfiles(Object.fromEntries((profileResult.data || []).map((profile) => [profile.id, profile])));
        setCurrentUserId(authResult.data.user?.id);
        setItems(results);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [resource.id, resource.class_level, resource.subject, resource.title]);

  if (loading) {
    return <div className="p-6 flex justify-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>;
  }
  if (items.length === 0) {
    return <EmptyState text="No related resources found for this document." icon={Link2} />;
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
        <span className="text-xs text-muted-foreground">{items.length} related resources</span>
        <Button variant="outline" size="icon" className="h-7 w-7 shrink-0" onClick={onToggleView} aria-pressed={cardView} aria-label={cardView ? "Show related resources as a list" : "Show related resources as Library cards"} title={cardView ? "List view" : "Library card view"}>
          {cardView ? <List className="h-3.5 w-3.5" /> : <LayoutGrid className="h-3.5 w-3.5" />}
        </Button>
      </div>
      <ScrollArea className="flex-1 min-h-0">
      <div className={`p-3 gap-5 animate-fade-in ${cardView ? "grid grid-cols-1 w-full max-w-[344px] mx-auto" : "flex flex-col"}`}>
        {items.map((r) => cardView ? (
          <ResourceCard
            key={r.id}
            resource={r}
            uploaderProfile={profiles[r.uploader_id || r.uploaded_by_user_id || ""]}
            currentUserId={currentUserId}
            onPreview={() => onSelectRelated?.(r.id)}
            onDownload={() => onDownloadRelated ? onDownloadRelated(r) : onSelectRelated?.(r.id)}
          />
        ) : (
          <Button
            key={r.id}
            type="button"
            variant="outline"
            onClick={() => onSelectRelated?.(r.id)}
            className="h-auto w-full justify-start gap-3 px-3 py-2 text-left"
          >
            <span className="h-9 w-9 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <FileText className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-medium">{r.title}</span>
              <span className="block truncate text-[10px] text-muted-foreground">
                {[r.class_level?.replace(/_/g, " "), r.subject].filter(Boolean).join(" • ")}
                {r.file_size ? ` • ${formatSize(r.file_size)}` : ""}
              </span>
            </span>
            <Badge variant="outline" className="text-[9px] shrink-0">{extOf(r.file_path, r.file_type)}</Badge>
            <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
          </Button>
        ))}
      </div>
      </ScrollArea>
    </div>
  );
};

/* ------------------------------ Attached panel ----------------------------- */

type Attachment = {
  id: string; title: string; attachment_type: string;
  file_path: string; file_type: string | null; file_size: number | null;
};

const AttachedPanel = ({ resourceId, locked = false }: { resourceId: string; locked?: boolean }) => {
  const [items, setItems] = useState<Attachment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { data } = await (supabase.from("resource_attachments" as any) as any)
        .select("id, title, attachment_type, file_path, file_type, file_size")
        .eq("parent_resource_id", resourceId)
        .order("created_at", { ascending: true });
      if (!cancelled) { setItems((data as any) || []); setLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [resourceId]);

  const open = async (path: string, download = false) => {
    try {
      const url = await getR2OrSignedUrl("library-resources", path, 3600);
      if (!url) throw new Error("missing");
      if (download) {
        const a = document.createElement("a");
        a.href = url; a.download = path.split("/").pop() || "file"; a.rel = "noopener";
        document.body.appendChild(a); a.click(); a.remove();
      } else {
        window.open(url, "_blank", "noopener,noreferrer");
      }
    } catch {
      toast.error("This file is unavailable");
    }
  };

  if (loading) {
    return <div className="p-6 flex justify-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>;
  }
  if (items.length === 0) {
    return <EmptyState text="No attached resources available for this document." icon={Paperclip} />;
  }

  return (
    <ScrollArea className="h-full">
      <div className="p-3 flex flex-col gap-2 animate-fade-in">
        {items.map((a) => (
          <div key={a.id} className="rounded-lg border bg-background px-3 py-2">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-[9px] shrink-0">{extOf(a.file_path, a.file_type)}</Badge>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium">{a.title}</p>
                <p className="truncate text-[10px] text-muted-foreground capitalize">
                  {a.attachment_type?.replace(/_/g, " ")}{a.file_size ? ` • ${formatSize(a.file_size)}` : ""}
                </p>
              </div>
            </div>
            {locked ? (
              <p className="mt-2 text-[10px] text-muted-foreground">Included with this paid resource · view only</p>
            ) : (
            <div className="mt-2 flex items-center gap-2">
              <Button size="sm" variant="outline" className="h-7 flex-1 gap-1 text-[11px]" onClick={() => open(a.file_path)}>
                <Eye className="h-3 w-3" /> Preview
              </Button>
              <Button size="sm" variant="ghost" className="h-7 flex-1 gap-1 text-[11px]" onClick={() => open(a.file_path, true)}>
                <Download className="h-3 w-3" /> Download
              </Button>
            </div>
            )}
          </div>
        ))}
      </div>
    </ScrollArea>
  );
};

/* --------------------------------- shared --------------------------------- */

const EmptyState = ({ text, icon: Icon }: { text: string; icon: typeof Link2 }) => (
  <div className="h-full flex flex-col items-center justify-center gap-2 p-6 text-center animate-fade-in">
    <span className="h-12 w-12 rounded-2xl bg-muted flex items-center justify-center">
      <Icon className="h-5 w-5 text-muted-foreground" />
    </span>
    <p className="text-xs text-muted-foreground">{text}</p>
  </div>
);

const EditPanel = () => (
  <div className="p-3 animate-fade-in">
    <div className="rounded-xl border bg-muted/30 p-4 text-center">
      <span className="mx-auto mb-2 h-12 w-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
        <Pencil className="h-5 w-5" />
      </span>
      <p className="text-sm font-semibold">Edit Resource Information</p>
      <p className="mt-1 text-xs text-muted-foreground">Editing tools will be available in a future update.</p>
      <div className="mt-3 flex flex-col gap-2">
        <Button size="sm" variant="outline" disabled className="h-8 text-xs">Edit Details</Button>
        <Button size="sm" variant="outline" disabled className="h-8 text-xs">Replace File</Button>
      </div>
    </div>
  </div>
);

/* ------------------------------ main component ----------------------------- */

const ResourceSidePanel = ({ resource, currentPage, onSelectRelated, onDownloadRelated, attachmentsLocked = false }: Props) => {
  const [tab, setTab] = useState<PanelTab>("ai");
  const [relatedCardView, setRelatedCardView] = useState(false);

  const body = useMemo(() => {
    switch (tab) {
      case "related": return <RelatedPanel resource={resource} onSelectRelated={onSelectRelated} onDownloadRelated={onDownloadRelated} cardView={relatedCardView} onToggleView={() => setRelatedCardView((value) => !value)} />;
      case "attached": return <AttachedPanel resourceId={resource.id} locked={attachmentsLocked} />;
      case "edit": return <EditPanel />;
      default: return <AIAssistantPanel resource={resource} currentPage={currentPage} />;
    }
  }, [tab, resource, currentPage, onSelectRelated, onDownloadRelated, relatedCardView, attachmentsLocked]);

  return (
    <div className="flex flex-col h-full min-h-0 bg-card">
      <div className="grid grid-cols-4 border-b shrink-0">
        {TABS.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex flex-col items-center gap-1 px-1 py-2 text-[10px] font-medium border-b-2 transition ${
                active ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <t.icon className="h-4 w-4" />
              <span className="truncate w-full text-center">{t.label}</span>
            </button>
          );
        })}
      </div>
      <div key={tab} className="flex-1 min-h-0 animate-fade-in">{body}</div>
    </div>
  );
};

export default ResourceSidePanel;
