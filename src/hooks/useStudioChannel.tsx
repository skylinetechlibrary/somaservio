import { createContext, useContext, useEffect, useMemo, useState, ReactNode } from "react";
import type { StudioChannel } from "./useStudioAccess";

interface Ctx {
  channel: StudioChannel | null;
  setChannel: (c: StudioChannel) => void;
  channels: StudioChannel[];
  scopeOwnerId: string | null;
  scopeSchoolId: string | null;
  scopeFilter: <T>(q: T, opts?: { userCol?: string; schoolCol?: string }) => T;
}

const StudioChannelCtx = createContext<Ctx>({
  channel: null,
  setChannel: () => {},
  channels: [],
  scopeOwnerId: null,
  scopeSchoolId: null,
  scopeFilter: (q) => q,
});

const STORAGE_KEY = "soma_studio_active_channel_id";

function readStoredId(): string | null {
  if (typeof window === "undefined") return null;
  try { return window.localStorage.getItem(STORAGE_KEY); } catch { return null; }
}

export function StudioChannelProvider({ channels, children }: { channels: StudioChannel[]; children: ReactNode }) {
  const [channelId, setChannelId] = useState<string | null>(() => readStoredId());

  // When channels load/change, ensure we have a valid selection.
  useEffect(() => {
    if (!channels.length) return;
    const stored = readStoredId();
    const exists = stored && channels.some((c) => c.id === stored);
    if (!exists) {
      const fallback = channels[0].id;
      setChannelId(fallback);
      try { window.localStorage.setItem(STORAGE_KEY, fallback); } catch {}
    } else if (channelId !== stored) {
      setChannelId(stored);
    }
  }, [channels]);

  const setChannel = (c: StudioChannel) => {
    setChannelId(c.id);
    try { window.localStorage.setItem(STORAGE_KEY, c.id); } catch {}
  };

  const value = useMemo<Ctx>(() => {
    const active = channels.find((c) => c.id === channelId) ?? channels[0] ?? null;
    const schoolId = active?.type === "school" ? active.refId ?? null : active?.type === "teacher" ? active.schoolId ?? null : null;
    return {
      channel: active,
      setChannel,
      channels,
      scopeOwnerId: active?.refId ?? null,
      scopeSchoolId: schoolId,
      scopeFilter: <T,>(q: T, opts?: { userCol?: string; schoolCol?: string }) => {
        if (!active) return q;
        const userCol = opts?.userCol ?? "user_id";
        const schoolCol = opts?.schoolCol ?? "school_id";
        const builder: any = q;
        if (active.type === "school") return builder.eq(schoolCol, active.refId);
        if (active.type === "teacher") return builder.eq(schoolCol, active.schoolId).eq(userCol, active.refId);
        return builder.eq(userCol, active.refId);
      },
    };
  }, [channelId, channels]);

  return <StudioChannelCtx.Provider value={value}>{children}</StudioChannelCtx.Provider>;
}

export const useStudioChannel = () => useContext(StudioChannelCtx);
