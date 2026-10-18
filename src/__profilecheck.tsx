import "./index.css";
import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { Camera, Users, FileText, Download, UploadCloud, Eye, Bookmark, Calendar, Globe, Briefcase, Edit, Share2, QrCode } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ProfileSortToggle from "@/components/profile/ProfileSortToggle";
import ProfileSearch from "@/components/profile/ProfileSearch";

function Harness() {
  const [showAvatarEdit, setShowAvatarEdit] = useState(false);
  const [showCoverEdit, setShowCoverEdit] = useState(false);
  const [tab, setTab] = useState("overview");
  const [sort, setSort] = useState<any>("latest");
  const [q, setQ] = useState("");

  return (
    <div className="min-h-screen bg-background p-3 md:p-6">
      <Card className="overflow-hidden mb-4">
        <div
          className="group relative h-32 md:h-44 bg-gradient-to-r from-primary via-secondary to-accent cursor-pointer"
          onClick={() => setShowCoverEdit((v) => !v)}
        >
          <div className={`absolute top-2 right-2 md:top-3 md:right-3 transition-opacity ${showCoverEdit ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}>
            <Button type="button" variant="secondary" size="icon" aria-label="Edit cover" className="h-8 w-8 rounded-full bg-background/90 hover:bg-background">
              <Camera className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <CardContent className="pt-0 px-4 md:px-6 pb-4">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
            <div className="flex flex-col sm:flex-row sm:items-end gap-3 min-w-0">
              <div className="group relative -mt-12 md:-mt-14 flex-shrink-0 self-center sm:self-auto">
                <Avatar
                  className="group h-24 w-24 md:h-28 md:w-28 border-4 border-background shadow-lg cursor-pointer"
                  onClick={() => setShowAvatarEdit((v) => !v)}
                >
                  <AvatarImage src="" />
                  <AvatarFallback className="text-2xl bg-muted">AN</AvatarFallback>
                </Avatar>
                <span
                  className={`cursor-pointer absolute bottom-1 right-1 transition-opacity ${showAvatarEdit ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <span className="flex items-center justify-center h-7 w-7 rounded-full bg-primary text-primary-foreground border-2 border-background shadow">
                    <Camera className="h-3.5 w-3.5" />
                  </span>
                </span>
              </div>
              <div className="text-center sm:text-left min-w-0 pb-1">
                <h2 className="text-lg md:text-xl font-bold inline-flex items-center gap-1">Amina Nakato</h2>
                <p className="text-xs text-muted-foreground">@amina.nakato</p>
                <p className="text-sm font-medium mt-0.5">Senior Mathematics Teacher</p>
                <p className="text-xs text-muted-foreground flex items-center justify-center sm:justify-start gap-1">
                  <Briefcase className="h-3 w-3" />Skyline Tech High School
                </p>
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1 mt-1 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1"><Calendar className="h-3 w-3" />Joined Mar 2024</span>
                  <span className="inline-flex items-center gap-1"><Globe className="h-3 w-3" />www.somakonnect.com</span>
                </div>
              </div>
            </div>
            <div className="flex flex-col items-center md:items-end gap-2.5 flex-shrink-0">
              <div className="flex gap-2 md:gap-3">
                <div className="flex items-center gap-2 rounded-lg border px-3 py-1.5">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <div className="text-left"><p className="font-bold text-sm leading-none">12</p><p className="text-[10px] text-muted-foreground">Resources</p></div>
                </div>
                <div className="flex items-center gap-2 rounded-lg border px-3 py-1.5">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  <div className="text-left"><p className="font-bold text-sm leading-none">48</p><p className="text-[10px] text-muted-foreground">Followers</p></div>
                </div>
                <div className="flex items-center gap-2 rounded-lg border px-3 py-1.5">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  <div className="text-left"><p className="font-bold text-sm leading-none">30</p><p className="text-[10px] text-muted-foreground">Following</p></div>
                </div>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" className="h-8 text-xs hover:bg-primary hover:text-primary-foreground hover:border-primary"><Edit className="h-3.5 w-3.5 mr-1.5" />Edit Profile</Button>
                <Button size="sm" variant="outline" className="h-8 text-xs hover:bg-primary hover:text-primary-foreground hover:border-primary"><Share2 className="h-3.5 w-3.5 mr-1.5" />Share Profile</Button>
                <Button size="sm" variant="outline" className="h-8 text-xs hover:bg-primary hover:text-primary-foreground hover:border-primary"><QrCode className="h-3.5 w-3.5 mr-1.5" />QR Code</Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs value={tab} onValueChange={setTab} className="w-full">
        <TabsList className="flex w-full flex-nowrap overflow-x-auto gap-1.5 md:gap-2 mb-4 h-auto p-0 bg-transparent">
          {[
            { value: "overview", label: "Overview", icon: Users },
            { value: "resources", label: "Resources", icon: FileText },
            { value: "downloads", label: "Downloads", icon: Download },
            { value: "uploads", label: "Uploads", icon: UploadCloud },
            { value: "videos", label: "Videos", icon: Eye },
            { value: "saved", label: "Saved", icon: Bookmark },
          ].map(({ value, label, icon: Icon }) => (
            <TabsTrigger
              key={value}
              value={value}
              className="flex-1 shrink-0 min-w-fit rounded-lg border border-border bg-card text-[10px] md:text-sm flex-col md:flex-row gap-0.5 md:gap-1.5 py-1.5 px-2 shadow-sm data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:border-primary"
            >
              <Icon className="h-3.5 w-3.5" />{label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-2">
            <ProfileSearch value={q} onChange={setQ} placeholder="Search resources by title, subject..." label="resources" />
            <ProfileSortToggle value={sort} onChange={setSort} label="resources" />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><Harness /></StrictMode>);
