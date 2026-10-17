import { createRoot } from "react-dom/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Camera, Edit, Share2, QrCode, Calendar, Globe, Users, FileText, UploadCloud, Download, Eye, Bookmark, Briefcase, GraduationCap, Zap, Upload, School, Check } from "lucide-react";
import "./index.css";

const Verified = () => (
  <span className="inline-flex items-center justify-center h-4 w-4 rounded-full bg-primary text-primary-foreground"><Check className="h-3 w-3" /></span>
);

const App = () => (
  <div className="min-h-screen bg-background">
    <main className="container mx-auto p-3 md:p-6 pb-24">
      <Card className="overflow-hidden mb-4">
        <div className="relative h-32 md:h-44 bg-gradient-to-r from-primary via-secondary to-accent">
          <div className="absolute top-2 right-2 md:top-3 md:right-3">
            <Button type="button" variant="secondary" size="sm" className="h-8 text-xs bg-background/90 hover:bg-background">
              <Camera className="h-3.5 w-3.5 mr-1.5" />Edit Cover
            </Button>
          </div>
        </div>
        <CardContent className="pt-0 px-4 md:px-6 pb-4">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
            <div className="flex flex-col sm:flex-row sm:items-end gap-3 min-w-0">
              <div className="relative -mt-12 md:-mt-14 flex-shrink-0 self-center sm:self-auto">
                <Avatar className="h-24 w-24 md:h-28 md:w-28 border-4 border-background shadow-lg">
                  <AvatarFallback className="text-2xl bg-muted">SM</AvatarFallback>
                </Avatar>
                <span className="cursor-pointer absolute bottom-0 right-0 flex items-center justify-center h-7 w-7 rounded-full bg-primary text-primary-foreground border-2 border-background shadow">
                  <Camera className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="text-center sm:text-left min-w-0 pb-1">
                <h2 className="text-lg md:text-xl font-bold inline-flex items-center gap-1">Servio Miles <Verified /></h2>
                <p className="text-xs text-muted-foreground">@serviomiles</p>
                <p className="text-sm font-medium mt-0.5">Managing Director</p>
                <p className="text-xs text-muted-foreground flex items-center justify-center sm:justify-start gap-1"><Briefcase className="h-3 w-3" />SOMA Konnect</p>
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1 mt-1 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1"><Calendar className="h-3 w-3" />Joined Jan 2024</span>
                  <span className="inline-flex items-center gap-1"><Globe className="h-3 w-3" />www.somakonnect.com</span>
                </div>
              </div>
            </div>
            <div className="flex flex-col items-center md:items-end gap-2.5 flex-shrink-0">
              <div className="flex gap-2 md:gap-3">
                <div className="flex items-center gap-2 rounded-lg border px-3 py-1.5"><FileText className="h-4 w-4 text-muted-foreground" /><div className="text-left"><p className="font-bold text-sm leading-none">195</p><p className="text-[10px] text-muted-foreground">Resources</p></div></div>
                <div className="flex items-center gap-2 rounded-lg border px-3 py-1.5"><Users className="h-4 w-4 text-muted-foreground" /><div className="text-left"><p className="font-bold text-sm leading-none">4</p><p className="text-[10px] text-muted-foreground">Followers</p></div></div>
                <div className="flex items-center gap-2 rounded-lg border px-3 py-1.5"><Users className="h-4 w-4 text-muted-foreground" /><div className="text-left"><p className="font-bold text-sm leading-none">6</p><p className="text-[10px] text-muted-foreground">Following</p></div></div>
              </div>
              <div className="flex gap-2">
                <Button size="sm" className="h-8 text-xs"><Edit className="h-3.5 w-3.5 mr-1.5" />Edit Profile</Button>
                <Button size="sm" variant="outline" className="h-8 text-xs"><Share2 className="h-3.5 w-3.5 mr-1.5" />Share Profile</Button>
                <Button size="sm" variant="outline" className="h-8 text-xs"><QrCode className="h-3.5 w-3.5 mr-1.5" />QR Code</Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs value="overview" className="w-full">
        <TabsList className="grid w-full grid-cols-6 mb-4 h-auto p-1">
          <TabsTrigger value="overview" className="text-[10px] md:text-sm flex-col md:flex-row gap-0.5 md:gap-1.5 py-1.5"><Users className="h-3.5 w-3.5" />Overview</TabsTrigger>
          <TabsTrigger value="resources" className="text-[10px] md:text-sm flex-col md:flex-row gap-0.5 md:gap-1.5 py-1.5"><FileText className="h-3.5 w-3.5" />Resources</TabsTrigger>
          <TabsTrigger value="downloads" className="text-[10px] md:text-sm flex-col md:flex-row gap-0.5 md:gap-1.5 py-1.5"><Download className="h-3.5 w-3.5" />Downloads</TabsTrigger>
          <TabsTrigger value="uploads" className="text-[10px] md:text-sm flex-col md:flex-row gap-0.5 md:gap-1.5 py-1.5"><UploadCloud className="h-3.5 w-3.5" />Uploads</TabsTrigger>
          <TabsTrigger value="videos" className="text-[10px] md:text-sm flex-col md:flex-row gap-0.5 md:gap-1.5 py-1.5"><Eye className="h-3.5 w-3.5" />Videos</TabsTrigger>
          <TabsTrigger value="saved" className="text-[10px] md:text-sm flex-col md:flex-row gap-0.5 md:gap-1.5 py-1.5"><Bookmark className="h-3.5 w-3.5" />Saved</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <div className="space-y-4">
          <Card><CardHeader className="pb-2"><CardTitle className="text-base">About</CardTitle></CardHeader><CardContent><p className="text-sm text-muted-foreground">I am a very important person in the government, just here to serve you all. I am passionate about education, technology and community development.</p></CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-base">Personal Information</CardTitle></CardHeader><CardContent><p className="text-sm text-muted-foreground">Email · Phone · Location rows</p></CardContent></Card>
        </div>
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2"><div className="flex items-center justify-between"><div className="flex items-center gap-2"><GraduationCap className="h-4 w-4 text-muted-foreground" /><CardTitle className="text-base">My Schools</CardTitle></div><Button variant="ghost" size="sm" className="text-primary">Manage All</Button></div></CardHeader>
            <CardContent className="space-y-2">
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0"><span className="text-sm font-bold text-primary">S</span></div>
                  <div className="min-w-0"><div className="flex items-center gap-1.5"><span className="font-medium text-sm truncate">Skavio Tech School</span><Badge className="text-[10px] flex-shrink-0">approved</Badge></div></div>
                </div>
                <Button variant="outline" size="sm" className="flex-shrink-0">Dashboard</Button>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><div className="flex items-center gap-2"><Zap className="h-4 w-4 text-muted-foreground" /><CardTitle className="text-base">Quick Actions</CardTitle></div></CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col items-center justify-center gap-1.5 rounded-lg bg-primary text-primary-foreground p-3"><FileText className="h-5 w-5" /><span className="text-[11px] font-medium text-center">Create Resource</span></div>
                <div className="flex flex-col items-center justify-center gap-1.5 rounded-lg bg-secondary text-secondary-foreground p-3"><Upload className="h-5 w-5" /><span className="text-[11px] font-medium text-center">Upload Content</span></div>
                <div className="flex flex-col items-center justify-center gap-1.5 rounded-lg bg-accent text-accent-foreground p-3"><School className="h-5 w-5" /><span className="text-[11px] font-medium text-center">Manage Schools</span></div>
                <div className="flex flex-col items-center justify-center gap-1.5 rounded-lg bg-primary/80 text-primary-foreground p-3"><Briefcase className="h-5 w-5" /><span className="text-[11px] font-medium text-center">Manage Services</span></div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  </div>
);

createRoot(document.getElementById("root")!).render(<App />);
