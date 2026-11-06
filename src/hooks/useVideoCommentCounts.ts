import { useSyncExternalStore } from "react";

let counts: Record<string, number> = {};
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const publishVideoCommentCount = (videoId: string, count: number) => {
  if (counts[videoId] === count) return;
  counts = { ...counts, [videoId]: count };
  listeners.forEach(listener => listener());
};
export const useVideoCommentCounts = () => useSyncExternalStore(subscribe, () => counts);
export const openVideoComments = (videoId: string) => window.dispatchEvent(new CustomEvent("soma-open-video-comments", { detail: videoId }));