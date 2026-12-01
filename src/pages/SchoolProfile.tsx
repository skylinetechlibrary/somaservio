import { useNavigationState } from '@/hooks/useNavigationState';
import { useParams, Link } from 'react-router-dom';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeft, GraduationCap } from 'lucide-react';
import Navigation from '@/components/Navigation';
import { UserMenu } from '@/components/UserMenu';
import { ShellHeaderActions } from '@/components/layout/ShellNavSlots';
import { useSchool } from '@/hooks/useSchools';
import SchoolHomeTab from '@/components/schools/tabs/SchoolHomeTab';
import SchoolAcademicsTab from '@/components/schools/tabs/SchoolAcademicsTab';
import SchoolUpdatesTab from '@/components/schools/tabs/SchoolUpdatesTab';
import SchoolMemoTab from '@/components/schools/tabs/SchoolMemoTab';
import SchoolResourcesPublicTab from '@/components/schools/tabs/SchoolResourcesPublicTab';
import SchoolAdministrationTab from '@/components/schools/tabs/SchoolAdministrationTab';
import Seo from '@/components/seo/Seo';
import { breadcrumbJsonLd, schoolJsonLd } from '@/lib/seo';

const SchoolProfile = () => {
  const { slug } = useParams<{ slug: string }>();
  const [activeTab, setActiveTab] = useNavigationState("pages/SchoolProfile.tsx.activeTab", 'home');
  
  const {
    school,
    administration,
    reviews,
    updates,
    media,
    academics,
    loading,
    isFollowing,
    isSaved,
    userRating,
    currentUserId,

    toggleFollow,
    toggleSave,
    rateSchool,
    addReview,
  } = useSchool(slug || '');

  if (loading) {
    return (
      <div className="min-h-screen bg-background pb-20 md:pb-0">
        <header className="sticky top-0 z-20 bg-background border-b border-border">
          <div className="container mx-auto px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Link to="/schools">
                <Button variant="ghost" size="icon">
                  <ArrowLeft className="h-5 w-5" />
                </Button>
              </Link>
              <Skeleton className="h-6 w-40" />
            </div>
            <UserMenu />
          </div>
        </header>
        <div className="container mx-auto px-4 py-6">
          <Skeleton className="h-64 w-full rounded-lg mb-6" />
          <Skeleton className="h-8 w-48 mb-4" />
          <Skeleton className="h-4 w-full mb-2" />
          <Skeleton className="h-4 w-3/4" />
        </div>
        <Navigation />
      </div>
    );
  }

  if (!school) {
    return (
      <div className="min-h-screen bg-background pb-20 md:pb-0 flex items-center justify-center">
        <div className="text-center">
          <GraduationCap className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
          <h2 className="text-xl font-semibold mb-2">School not found</h2>
          <p className="text-muted-foreground mb-4">
            The school you're looking for doesn't exist or has been removed.
          </p>
          <Link to="/schools">
            <Button>Back to Schools</Button>
          </Link>
        </div>
        <Navigation />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0">
      <Seo
        title={`${school.name}${school.district ? ` — ${school.district}` : ""}`}
        description={
          school.description ||
          school.about ||
          `${school.name} on SOMA KONNECT — academics, administration, resources, updates and admissions.`
        }
        path={`/schools/${slug}`}
        image={school.cover_image_url || school.logo_url}
        jsonLd={[
          schoolJsonLd({
            name: school.name,
            slug: slug || "",
            description: school.description,
            about: school.about,
            logo_url: school.logo_url,
            cover_image_url: school.cover_image_url,
            district: school.district,
            address: school.address,
            website: school.website,
          }),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Schools", path: "/schools" },
            { name: school.name, path: `/schools/${slug}` },
          ]),
        ]}
      />
      {/* Header */}

      <header className="sticky top-0 z-20 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-border">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/schools">
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <h1 className="text-lg font-bold line-clamp-1">{school.name}</h1>
          </div>
          <ShellHeaderActions />
        </div>
      </header>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <div className="sticky top-[57px] z-10 bg-background border-b border-border">
          <div className="container mx-auto px-4">
            <TabsList className="w-full justify-start overflow-x-auto bg-transparent h-auto py-0">
              <TabsTrigger 
                value="home" 
                className="data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none py-3"
              >
                Home
              </TabsTrigger>
              <TabsTrigger 
                value="academics"
                className="data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none py-3"
              >
                Academics
              </TabsTrigger>
              <TabsTrigger 
                value="administration"
                className="data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none py-3"
              >
                Administration
              </TabsTrigger>
              <TabsTrigger 
                value="resources"
                className="data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none py-3"
              >
                Resources
              </TabsTrigger>
              <TabsTrigger 
                value="updates"
                className="data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none py-3"
              >
                Updates
              </TabsTrigger>
              <TabsTrigger 
                value="memo"
                className="data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none py-3"
              >
                Memo
              </TabsTrigger>
            </TabsList>
          </div>
        </div>

        <TabsContent value="home" className="mt-0">
          <SchoolHomeTab
            school={school}
            administration={administration}
            reviews={reviews}
            updates={updates}
            isFollowing={isFollowing}
            isSaved={isSaved}
            userRating={userRating}
            currentUserId={currentUserId}

            onToggleFollow={toggleFollow}
            onToggleSave={toggleSave}
            onRate={rateSchool}
            onAddReview={addReview}
          />
        </TabsContent>

        <TabsContent value="academics" className="mt-0">
          <SchoolAcademicsTab academics={academics} school={school} />
        </TabsContent>

        <TabsContent value="administration" className="mt-0">
          <SchoolAdministrationTab school={school} administration={administration} />
        </TabsContent>

        <TabsContent value="updates" className="mt-0">
          <SchoolUpdatesTab updates={updates} school={school} />
        </TabsContent>

        <TabsContent value="resources" className="mt-0">
          {school && <SchoolResourcesPublicTab schoolId={school.id} />}
        </TabsContent>

        <TabsContent value="memo" className="mt-0">
          <SchoolMemoTab media={media} />
        </TabsContent>
      </Tabs>

      <Navigation />
    </div>
  );
};

export default SchoolProfile;
