import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeft, LayoutDashboard, School, Users, FileText, ImageIcon, BookOpen, Plus, ClipboardList, GraduationCap, UserCog, Layers, FolderOpen, FileQuestion, Settings } from 'lucide-react';
import Navigation from '@/components/Navigation';
import { UserMenu } from '@/components/UserMenu';
import { useMySchools } from '@/hooks/useMySchools';
import { SchoolOverviewTab } from '@/components/school-owner/SchoolOverviewTab';
import { SchoolDetailsTab } from '@/components/school-owner/SchoolDetailsTab';
import { SchoolAdminTab } from '@/components/school-owner/SchoolAdminTab';
import { SchoolUpdatesTab } from '@/components/school-owner/SchoolUpdatesTab';
import { SchoolMediaTab } from '@/components/school-owner/SchoolMediaTab';
import { SchoolAcademicsTab } from '@/components/school-owner/SchoolAcademicsTab';
import { SchoolApplicationsTab } from '@/components/school-owner/SchoolApplicationsTab';
import { SchoolClassesTab } from '@/components/school-owner/SchoolClassesTab';
import { SchoolLearnersTab } from '@/components/school-owner/SchoolLearnersTab';
import { SchoolTeachersTab } from '@/components/school-owner/SchoolTeachersTab';
import { SchoolResourcesTab } from '@/components/school-owner/SchoolResourcesTab';
import { SchoolQuizzesTab } from '@/components/school-owner/SchoolQuizzesTab';
import { SchoolSettingsTab } from '@/components/school-owner/SchoolSettingsTab';
import AddSchoolForm from '@/components/schools/AddSchoolForm';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const SchoolOwnerDashboard = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedSchoolId, setSelectedSchoolId] = useState<string | null>(null);
  const [showAddSchool, setShowAddSchool] = useState(false);
  
  const { schools, loading, refetch } = useMySchools();
  
  const selectedSchool = selectedSchoolId 
    ? schools.find(s => s.id === selectedSchoolId) 
    : schools[0];

  if (loading) {
    return (
      <div className="min-h-screen bg-background pb-20 md:pb-0">
        <header className="sticky top-0 z-20 bg-background border-b border-border">
          <div className="container mx-auto px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <Skeleton className="h-6 w-40" />
            </div>
            <UserMenu />
          </div>
        </header>
        <div className="container mx-auto px-4 py-6">
          <Skeleton className="h-10 w-full mb-4" />
          <Skeleton className="h-64 w-full" />
        </div>
        <Navigation />
      </div>
    );
  }

  if (schools.length === 0) {
    return (
      <div className="min-h-screen bg-background pb-20 md:pb-0">
        <header className="sticky top-0 z-20 bg-background border-b border-border">
          <div className="container mx-auto px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <h1 className="text-lg font-bold">School Dashboard</h1>
            </div>
            <UserMenu />
          </div>
        </header>
        <div className="container mx-auto px-4 py-12 flex flex-col items-center justify-center text-center">
          <School className="h-16 w-16 text-muted-foreground mb-4" />
          <h2 className="text-xl font-semibold mb-2">No Schools Yet</h2>
          <p className="text-muted-foreground mb-6">
            You haven't added any schools. Add your first school to get started.
          </p>
          <Button onClick={() => setShowAddSchool(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Add Your School
          </Button>
        </div>
        
        <Dialog open={showAddSchool} onOpenChange={setShowAddSchool}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Add New School</DialogTitle>
            </DialogHeader>
            <AddSchoolForm onSuccess={() => { setShowAddSchool(false); refetch(); }} />
          </DialogContent>
        </Dialog>
        
        <Navigation />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-border">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <h1 className="text-lg font-bold">School Dashboard</h1>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={() => setShowAddSchool(true)}>
              <Plus className="h-4 w-4 mr-1" />
              Add School
            </Button>
            <UserMenu />
          </div>
        </div>
      </header>

      {/* School Selector if multiple schools */}
      {schools.length > 1 && (
        <div className="border-b border-border bg-muted/30">
          <div className="container mx-auto px-4 py-2">
            <select
              value={selectedSchool?.id || ''}
              onChange={(e) => setSelectedSchoolId(e.target.value)}
              className="bg-background border border-border rounded-md px-3 py-1.5 text-sm w-full max-w-xs"
            >
              {schools.map(school => (
                <option key={school.id} value={school.id}>{school.name}</option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <div className="sticky top-[57px] z-10 bg-background border-b border-border overflow-x-auto">
          <div className="container mx-auto px-4">
            <TabsList className="w-full justify-start bg-transparent h-auto py-0 gap-0">
              <TabsTrigger 
                value="overview" 
                className="data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none py-3 px-3 text-xs sm:text-sm"
              >
                <LayoutDashboard className="h-4 w-4 mr-1" />
                Overview
              </TabsTrigger>
              <TabsTrigger 
                value="details"
                className="data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none py-3 px-3 text-xs sm:text-sm"
              >
                <School className="h-4 w-4 mr-1" />
                Details
              </TabsTrigger>
              <TabsTrigger 
                value="admin"
                className="data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none py-3 px-3 text-xs sm:text-sm"
              >
                <Users className="h-4 w-4 mr-1" />
                Team
              </TabsTrigger>
              <TabsTrigger 
                value="classes"
                className="data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none py-3 px-3 text-xs sm:text-sm"
              >
                <Layers className="h-4 w-4 mr-1" />
                Classes
              </TabsTrigger>
              <TabsTrigger 
                value="learners"
                className="data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none py-3 px-3 text-xs sm:text-sm"
              >
                <GraduationCap className="h-4 w-4 mr-1" />
                Learners
              </TabsTrigger>
              <TabsTrigger 
                value="teachers"
                className="data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none py-3 px-3 text-xs sm:text-sm"
              >
                <UserCog className="h-4 w-4 mr-1" />
                Teachers
              </TabsTrigger>
              <TabsTrigger 
                value="updates"
                className="data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none py-3 px-3 text-xs sm:text-sm"
              >
                <FileText className="h-4 w-4 mr-1" />
                Updates
              </TabsTrigger>
              <TabsTrigger 
                value="media"
                className="data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none py-3 px-3 text-xs sm:text-sm"
              >
                <ImageIcon className="h-4 w-4 mr-1" />
                Media
              </TabsTrigger>
              <TabsTrigger 
                value="applications"
                className="data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none py-3 px-3 text-xs sm:text-sm"
              >
                <ClipboardList className="h-4 w-4 mr-1" />
                Applications
              </TabsTrigger>
              <TabsTrigger 
                value="resources"
                className="data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none py-3 px-3 text-xs sm:text-sm"
              >
                <FolderOpen className="h-4 w-4 mr-1" />
                Resources
              </TabsTrigger>
              <TabsTrigger 
                value="quizzes"
                className="data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none py-3 px-3 text-xs sm:text-sm"
              >
                <FileQuestion className="h-4 w-4 mr-1" />
                Exams
              </TabsTrigger>
              <TabsTrigger 
                value="academics"
                className="data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none py-3 px-3 text-xs sm:text-sm"
              >
                <BookOpen className="h-4 w-4 mr-1" />
                Academics
              </TabsTrigger>
              <TabsTrigger 
                value="settings"
                className="data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none py-3 px-3 text-xs sm:text-sm"
              >
                <Settings className="h-4 w-4 mr-1" />
                Settings
              </TabsTrigger>
            </TabsList>
          </div>
        </div>

        {selectedSchool && (
          <>
            <TabsContent value="overview" className="mt-0">
              <SchoolOverviewTab school={selectedSchool} />
            </TabsContent>

            <TabsContent value="details" className="mt-0">
              <SchoolDetailsTab school={selectedSchool} onUpdate={refetch} />
            </TabsContent>

            <TabsContent value="admin" className="mt-0">
              <SchoolAdminTab schoolId={selectedSchool.id} />
            </TabsContent>

            <TabsContent value="classes" className="mt-0">
              <SchoolClassesTab schoolId={selectedSchool.id} />
            </TabsContent>

            <TabsContent value="learners" className="mt-0">
              <SchoolLearnersTab schoolId={selectedSchool.id} schoolCode={selectedSchool.school_code || selectedSchool.slug?.toUpperCase().replace(/-/g, '').slice(0, 6) || 'SCH'} />
            </TabsContent>

            <TabsContent value="teachers" className="mt-0">
              <SchoolTeachersTab schoolId={selectedSchool.id} />
            </TabsContent>

            <TabsContent value="updates" className="mt-0">
              <SchoolUpdatesTab schoolId={selectedSchool.id} />
            </TabsContent>

            <TabsContent value="media" className="mt-0">
              <SchoolMediaTab schoolId={selectedSchool.id} />
            </TabsContent>

            <TabsContent value="applications" className="mt-0">
              <SchoolApplicationsTab schoolId={selectedSchool.id} />
            </TabsContent>

            <TabsContent value="resources" className="mt-0">
              <SchoolResourcesTab schoolId={selectedSchool.id} />
            </TabsContent>

            <TabsContent value="quizzes" className="mt-0">
              <SchoolQuizzesTab schoolId={selectedSchool.id} />
            </TabsContent>

            <TabsContent value="academics" className="mt-0">
              <SchoolAcademicsTab schoolId={selectedSchool.id} />
            </TabsContent>

            <TabsContent value="settings" className="mt-0">
              <SchoolSettingsTab school={selectedSchool} />
            </TabsContent>
          </>
        )}
      </Tabs>

      <Dialog open={showAddSchool} onOpenChange={setShowAddSchool}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add New School</DialogTitle>
          </DialogHeader>
          <AddSchoolForm onSuccess={() => { setShowAddSchool(false); refetch(); }} />
        </DialogContent>
      </Dialog>

      <Navigation />
    </div>
  );
};

export default SchoolOwnerDashboard;
