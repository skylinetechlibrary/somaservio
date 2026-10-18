import { useState } from "react";
import { createRoot } from "react-dom/client";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import ProfileSortToggle from "@/components/profile/ProfileSortToggle";
import ProfileSearch from "@/components/profile/ProfileSearch";
import { Users, FileText, Download, UploadCloud, Eye, Bookmark, Edit, Share2, QrCode, Camera } from "lucide-react";
import "@/index.css";

function Demo() {
  const [sort, setSort] = useState<any>("latest");
  const [q, setQ] = useState("");
  const [showCoverEdit, setShowCoverEdit] = useState(false);
  return (
    <div className="min-h-screen bg-background p-3 max-w-3xl mx-auto space-y-4">
      {/* Cover + avatar quarter overlap */}
      <div className="rounded-xl border overflow-hidden bg-card">
        <div className="group relative h-32 bg-gradient-to-r from-primary via-secondary to-accent cursor-pointer" onClick={() => setShowCoverEdit(v => !v)}>
          <div className={`absolute top-2 right-2 transition-opacity ${showCoverEdit ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}>
            <Button size="icon" variant="secondary" className="h-8 w-8 rounded-full bg-background/90"><Camera className="h-4 w-4" /></Button>
          </div>
        </div>
        <div className="px-4 pb-4">
          <div className="relative -mt-6 md:-mt-7 h-24 w-24 md:h-28 md:w-28 rounded-full border-4 border-background bg-muted shadow-lg" />
          <div className="flex gap-2 mt-3">
            <Button size="sm" variant="outline" className="h-8 text-xs hover:bg-primary hover:text-primary-foreground hover:border-primary"><Edit className="h-3.5 w-3.5 mr-1.5" />Edit Profile</Button>
            <Button size="sm" variant="outline" className="h-8 text-xs hover:bg-primary hover:text-primary-foreground hover:border-primary"><Share2 className="h-3.5 w-3.5 mr-1.5" />Share Profile</Button>
            <Button size="sm" variant="outline" className="h-8 text-xs hover:bg-primary hover:text-primary-foreground hover:border-primary"><QrCode className="h-3.5 w-3.5 mr-1.5" />QR Code</Button>
          </div>
        </div>
      </div>
      {/* Independent tabs */}
      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="flex w-full flex-wrap gap-1.5 md:gap-2 mb-4 h-auto p-0 bg-transparent">
          {[
            { value: "overview", label: "Overview", icon: Users },
            { value: "resources", label: "Resources", icon: FileText },
            { value: "downloads", label: "Downloads", icon: Download },
            { value: "uploads", label: "Uploads", icon: UploadCloud },
            { value: "videos", label: "Videos", icon: Eye },
            { value: "saved", label: "Saved", icon: Bookmark },
          ].map(({ value, label, icon: Icon }) => (
            <TabsTrigger key={value} value={value} className="flex-1 min-w-[30%] md:min-w-0 rounded-lg border border-border bg-card text-[10px] md:text-sm flex-col md:flex-row gap-0.5 md:gap-1.5 py-1.5 shadow-sm data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:border-primary">
              <Icon className="h-3.5 w-3.5" />{label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {/* Search + sort row */}
      <div className="flex items-center gap-2">
        <ProfileSearch value={q} onChange={setQ} placeholder="Search by title, subject, class, type..." label="resources" />
        <ProfileSortToggle value={sort} onChange={setSort} label="resources" />
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<Demo />);
