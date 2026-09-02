import { useState } from "react";
import { cn } from "@/lib/utils";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";

export type VideoTab = "live" | "educ" | "fy" | "schools" | "more";

interface VideoTabsProps {
  activeTab: VideoTab;
  onTabChange: (tab: VideoTab) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  selectedCategory: string | null;
  onCategorySelect: (category: string | null) => void;
  liveCounts?: number;
  overlay?: boolean;
}

const MORE_CATEGORIES = [
  { key: "wisdom", label: "Wisdom", subcategories: ["Proverbs", "Idioms", "Quotes"] },
  { key: "motivation", label: "Motivation", subcategories: ["Teacher Motivation", "Learner Motivation", "Daily Motivation"] },
  { key: "entertainment", label: "Entertainment", subcategories: ["Funny School Moments", "Speeches", "Sports Activities"] },
  { key: "events", label: "Events", subcategories: ["Aerobics", "Workshops", "Seminars"] }
];

const VideoTabs = ({
  activeTab,
  onTabChange,
  searchQuery,
  onSearchChange,
  selectedCategory,
  onCategorySelect,
  liveCounts = 0,
  overlay = false
}: VideoTabsProps) => {
  const [showSearch, setShowSearch] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const tabs = [
    { id: "live" as VideoTab, label: "Live", count: liveCounts },
    { id: "educ" as VideoTab, label: "Educ" },
    { id: "fy" as VideoTab, label: "FY" },
    { id: "schools" as VideoTab, label: "Schools" },
    { id: "more" as VideoTab, label: "More" }
  ];

  const handleTabClick = (tabId: VideoTab) => {
    if (tabId === "more") {
      setMoreOpen(true);
    } else {
      onTabChange(tabId);
      onCategorySelect(null);
    }
  };

  return (
    <div className={cn("z-30", overlay ? "bg-transparent" : "sticky top-0 bg-black/90 backdrop-blur-sm")}>
      {/* Search bar when active */}
      {showSearch ? (
        <div className="flex items-center gap-2 px-3 py-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search videos..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="pl-9 bg-white/10 border-white/20 text-white placeholder:text-white/50"
              autoFocus
            />
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => {
              setShowSearch(false);
              onSearchChange("");
            }}
            className="text-white"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>
      ) : (
        <div className="flex items-center justify-between px-2 py-2">
          {/* Tabs */}
          <div className="flex items-center flex-1">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id || (tab.id === "more" && selectedCategory);
              const isLive = tab.id === "live";

              return (
                <button
                  key={tab.id}
                  onClick={() => handleTabClick(tab.id)}
                  className={cn(
                    "flex flex-col items-center px-2 py-1 rounded-lg text-xs font-semibold transition-colors flex-1",
                    isLive
                      ? cn(
                          "bg-red-600 text-white shadow-[0_0_12px_rgba(239,68,68,0.6)] hover:bg-red-500",
                          isActive && "ring-2 ring-white"
                        )
                      : isActive
                        ? "bg-white text-black"
                        : "text-white/70 hover:text-white hover:bg-white/10"
                  )}
                >
                  {isLive && (
                    <span className="flex items-center gap-1 mb-0.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                      {liveCounts > 0 && (
                        <span className="bg-white text-red-600 text-[9px] px-1.5 py-0.5 rounded-full font-bold">
                          {liveCounts}
                        </span>
                      )}
                    </span>
                  )}
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Search button */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setShowSearch(true)}
            className="text-white ml-2 flex-shrink-0"
          >
            <Search className="h-5 w-5" />
          </Button>
        </div>
      )}

      {/* Selected category indicator */}
      {selectedCategory && (
        <div className="flex items-center gap-2 px-3 pb-2">
          <span className="text-white/70 text-xs">Showing:</span>
          <span className="bg-primary text-primary-foreground text-xs px-2 py-1 rounded-full">
            {selectedCategory}
          </span>
          <button
            onClick={() => onCategorySelect(null)}
            className="text-white/50 hover:text-white"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {/* More categories sheet */}
      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="h-[60vh] rounded-t-xl">
          <SheetHeader>
            <SheetTitle>Categories</SheetTitle>
          </SheetHeader>
          <ScrollArea className="h-full py-4">
            <div className="space-y-6">
              {MORE_CATEGORIES.map((category) => (
                <div key={category.key}>
                  <h3 className="font-semibold text-sm text-muted-foreground mb-2">
                    {category.label}
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {category.subcategories.map((sub) => (
                      <Button
                        key={sub}
                        variant={selectedCategory === sub ? "default" : "outline"}
                        size="sm"
                        onClick={() => {
                          onCategorySelect(sub);
                          onTabChange("more");
                          setMoreOpen(false);
                        }}
                      >
                        {sub}
                      </Button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default VideoTabs;
