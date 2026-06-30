import { createContext, useContext, useMemo, useState, ReactNode } from "react";
import type { StudioChannel } from "./useStudioAccess";

interface Ctx {
  channel: StudioChannel | null;
  setChannel: (c: StudioChannel) => void;
  channels: StudioChannel[];
}

const StudioChannelCtx = createContext<Ctx>({ channel: null, setChannel: () => {}, channels: [] });

export function StudioChannelProvider({ channels, children }: { channels: StudioChannel[]; children: ReactNode }) {
  const [channel, setChannel] = useState<StudioChannel | null>(channels[0] ?? null);
  const value = useMemo(() => ({ channel: channel ?? channels[0] ?? null, setChannel, channels }), [channel, channels]);
  return <StudioChannelCtx.Provider value={value}>{children}</StudioChannelCtx.Provider>;
}

export const useStudioChannel = () => useContext(StudioChannelCtx);
