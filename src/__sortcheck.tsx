import React, { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { Search } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import ProfileSortToggle from "@/components/profile/ProfileSortToggle";
import { useIsMobile } from "@/hooks/use-mobile";
import { sortProfileContent, type ProfileContentSort } from "@/lib/profile-content-sort";

const ROWS = [
  { id: 1, title: "Delta (old, few views)", created_at: "2024-01-05", download_count: 3 },
  { id: 2, title: "Alpha (new, few views)", created_at: "2026-09-01", download_count: 5 },
  { id: 3, title: "Bravo (older, most views)", created_at: "2025-03-11", download_count: 90 },
  { id: 4, title: "Charlie (newest, mid views)", created_at: "2026-10-10", download_count: 40 },
];

function App() {
  const isMobile = useIsMobile();
  const [sort, setSort] = useState<ProfileContentSort>("latest");
  const [search, setSearch] = useState("");

  const rows = useMemo(() => {
    const matches = ROWS.filter((r) => r.title.toLowerCase().includes(search.toLowerCase()));
    return sortProfileContent(matches, sort, (r) => r.created_at, (r) => r.download_count);
  }, [sort, search]);

  return (
    <div className="min-h-screen bg-background p-4 text-foreground">
      <Card>
        <CardHeader className="space-y-3">
          <CardTitle>Your Uploads</CardTitle>
          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder={isMobile ? "Search..." : "Search by title, subject, class, type..."}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <ProfileSortToggle value={sort} onChange={setSort} label="uploads" />
          </div>
        </CardHeader>
        <CardContent>
          <ol id="rows" className="space-y-2">
            {rows.map((r) => (
              <li key={r.id} className="rounded-lg border p-3 text-sm">
                {r.title}
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
