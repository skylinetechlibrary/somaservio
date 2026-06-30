import { createContext, useContext, useMemo, useState, ReactNode } from "react";
import type { StudioChannel } from "./useStudioAccess";

interface Ctx {
  channel: StudioChannel | null;
  setChannel: (c: StudioChannel) => void;
  channels: StudioChannel[];
  /** ownerId used to filter videos/resources/events for the active channel. */
  scopeOwnerId: string | null;
}

const StudioChannelCtx = createContext<Ctx>({ channel: null, setChannel: () => {}, channels: [], scopeOwnerId: null });

export function StudioChannelProvider({ channels, children }: { channels: StudioChannel[]; children: ReactNode }) {
  const [channel, setChannel] = useState<StudioChannel | null>(channels[0] ?? null);
  const value = useMemo(() => {
    const active = channel ?? channels[0] ?? null;
    return {
      channel: active,
      setChannel,
      channels,
      // For personal/school/provider/exam_board channels the owning user_id is what
      // ties content + events together. School/provider/exam-board channels also
      // expose the entity id via active.refId for entity-specific queries.
      scopeOwnerId: active?.refId ?? null,
    };
  }, [channel, channels]);
  return <StudioChannelCtx.Provider value={value}>{children}</StudioChannelCtx.Provider>;
}

export const useStudioChannel = () => useContext(StudioChannelCtx);
