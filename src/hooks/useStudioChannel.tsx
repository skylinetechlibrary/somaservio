import { createContext, useContext, useMemo, useState, ReactNode } from "react";
import type { StudioChannel } from "./useStudioAccess";

interface Ctx {
  channel: StudioChannel | null;
  setChannel: (c: StudioChannel) => void;
  channels: StudioChannel[];
  /** Owner user_id for personal/teacher/exam_board/provider channels; school owner_id for school channels. */
  scopeOwnerId: string | null;
  /** When the active channel is bound to a school (school or teacher), the school id. */
  scopeSchoolId: string | null;
  /**
   * Apply standard ownership filters to a Supabase query builder.
   * - school channel  → eq('school_id', schoolId)
   * - teacher channel → eq('school_id', schoolId).eq('user_id', userId)
   * - personal/etc    → eq(userCol, refId)
   */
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

export function StudioChannelProvider({ channels, children }: { channels: StudioChannel[]; children: ReactNode }) {
  const [channel, setChannel] = useState<StudioChannel | null>(channels[0] ?? null);
  const value = useMemo<Ctx>(() => {
    const active = channel ?? channels[0] ?? null;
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
  }, [channel, channels]);
  return <StudioChannelCtx.Provider value={value}>{children}</StudioChannelCtx.Provider>;
}

export const useStudioChannel = () => useContext(StudioChannelCtx);
