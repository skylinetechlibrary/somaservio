import { useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import { orderProfileTabs, profileTabCapacity } from "@/lib/profile-content-tabs";

export default function ProfileContentTabs({ items: unorderedItems, activeTab, order }: { items: { value: string; label: string }[]; activeTab: string; order?: string[] }) {
  const items = orderProfileTabs(unorderedItems, order);
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [start, setStart] = useState(0);
  const capacity = profileTabCapacity(width);
  const hasOverflow = items.length > capacity;
  const visibleCount = hasOverflow ? capacity : items.length;
  const maxStart = Math.max(0, items.length - visibleCount);
  const offset = Math.min(start, maxStart);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new ResizeObserver(() => setWidth(node.clientWidth));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    const index = items.findIndex((item) => item.value === activeTab);
    if (index < 0) return;
    setStart((previous) => index < previous ? index : index >= previous + visibleCount ? Math.max(0, index - visibleCount + 1) : previous);
  }, [activeTab, visibleCount, items.map((item) => item.value).join(",")]);
  return <div ref={ref} className="mb-4 flex w-full min-w-0 items-center justify-center gap-1">
    {hasOverflow && <Button variant="ghost" size="icon" className="h-9 w-4 shrink-0 sm:w-7" aria-label="Previous profile tabs" disabled={offset === 0} onClick={() => setStart(Math.max(0, offset - visibleCount))}><ChevronLeft className="!h-3 !w-3 sm:!h-4 sm:!w-4" /></Button>}
    <TabsList className={`flex h-auto min-w-0 gap-0.5 bg-transparent p-0 sm:gap-1 ${hasOverflow ? "flex-1 justify-center sm:flex-none" : ""}`}>
      {items.slice(offset, offset + visibleCount).map((item) => <TabsTrigger key={item.value} value={item.value} className={`h-9 min-w-0 rounded-md border border-border bg-card px-0.5 text-[9px] sm:w-[92px] sm:shrink-0 sm:flex-none sm:px-1 sm:text-sm data-[state=active]:bg-primary data-[state=active]:text-primary-foreground ${hasOverflow ? "flex-1 basis-0" : "w-12 shrink-0"}`}>{item.label}</TabsTrigger>)}
    </TabsList>
    {hasOverflow && <Button variant="ghost" size="icon" className="h-9 w-4 shrink-0 sm:w-7" aria-label="Next profile tabs" disabled={offset >= maxStart} onClick={() => setStart(Math.min(maxStart, offset + visibleCount))}><ChevronRight className="!h-3 !w-3 sm:!h-4 sm:!w-4" /></Button>}
  </div>;
}