import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Eye, Users, Star, ExternalLink, TrendingUp, Upload } from 'lucide-react';
import type { School } from '@/components/schools/types';
import { AISchoolReports } from '@/components/school-owner/AISchoolReports';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

type EnrollmentStats = {
  physical_active: number; online_active: number; pending: number; former: number; suspended: number; unique_learners: number;
};

/** Physical and online learners are counted separately; each learner counts once. */
const LearnerEnrollmentStats = ({ schoolId }: { schoolId: string }) => {
  const { data } = useQuery({
    queryKey: ['school-enrollment-stats', schoolId],
    queryFn: async (): Promise<EnrollmentStats | null> => {
      const { data, error } = await (supabase as any).rpc('school_enrollment_stats', { _school_id: schoolId });
      if (error) throw error;
      return ((data as EnrollmentStats[]) || [])[0] ?? null;
    },
    staleTime: 60_000,
  });
  if (!data) return null;
  const items = [
    ['Active Physical Learners', data.physical_active],
    ['Active Online Learners', data.online_active],
    ['Pending Enrollments', data.pending],
    ['Former Learners', data.former],
  ] as const;
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Learners</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {items.map(([label, value]) => (
            <div key={label} className="min-w-0 rounded-lg bg-muted/50 p-3">
              <p className="text-xl font-bold leading-none">{value}</p>
              <p className="mt-1 truncate text-[11px] text-muted-foreground" title={label}>{label}</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          {data.unique_learners} unique learner{data.unique_learners === 1 ? '' : 's'} associated with the school.
        </p>
      </CardContent>
    </Card>
  );
};

interface SchoolOverviewTabProps {
  school: School;
  onUploadResource?: () => void;
}

export const SchoolOverviewTab = ({ school, onUploadResource }: SchoolOverviewTabProps) => {
  return (
    <div className="container mx-auto px-4 py-6 space-y-6">

      {onUploadResource && (
        <Button className="w-full sm:w-auto" onClick={onUploadResource}>
          <Upload className="h-4 w-4 mr-2" />
          Upload Resource
        </Button>
      )}



      {/* School Header */}
      <div className="flex items-center gap-4 p-4 bg-muted/50 rounded-lg">
        {school.logo_url ? (
          <img 
            src={school.logo_url} 
            alt={school.name}
            className="w-16 h-16 rounded-lg object-cover"
          />
        ) : (
          <div className="w-16 h-16 rounded-lg bg-primary/10 flex items-center justify-center">
            <span className="text-2xl font-bold text-primary">{school.name.charAt(0)}</span>
          </div>
        )}
        <div className="flex-1 min-w-0">
          <h2 className="text-base sm:text-lg lg:text-xl font-bold whitespace-nowrap truncate">
            {school.name}
          </h2>
          <p className="text-sm text-muted-foreground">{school.district}</p>
          <div className="flex items-center gap-2 mt-1">
            <Badge variant={school.is_active ? 'default' : 'secondary'}>
              {school.is_active ? 'Active' : 'Inactive'}
            </Badge>
            {school.is_verified && (
              <Badge className="bg-green-500 text-white">Verified</Badge>
            )}
          </div>
        </div>
        <Link to={`/schools/${school.slug}`} className="shrink-0">
          <Button variant="outline" size="sm">
            <ExternalLink className="h-4 w-4 mr-1" />
            View Profile
          </Button>
        </Link>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 dark:bg-blue-900 rounded-lg">
                <Eye className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <p className="text-2xl font-bold">{school.view_count || 0}</p>
                <p className="text-xs text-muted-foreground">Profile Views</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 dark:bg-green-900 rounded-lg">
                <Users className="h-5 w-5 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <p className="text-2xl font-bold">{school.followers_count || 0}</p>
                <p className="text-xs text-muted-foreground">Followers</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-yellow-100 dark:bg-yellow-900 rounded-lg">
                <Star className="h-5 w-5 text-yellow-600 dark:text-yellow-400" />
              </div>
              <div>
                <p className="text-2xl font-bold">{school.average_rating || 0}</p>
                <p className="text-xs text-muted-foreground">Rating</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-100 dark:bg-purple-900 rounded-lg">
                <TrendingUp className="h-5 w-5 text-purple-600 dark:text-purple-400" />
              </div>
              <div>
                <p className="text-2xl font-bold">{school.ratings_count || 0}</p>
                <p className="text-xs text-muted-foreground">Reviews</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <LearnerEnrollmentStats schoolId={school.id} />

      {/* Quick Info */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">School Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Category:</span>
              <span className="capitalize">{school.category}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Curriculum:</span>
              <span className="capitalize">{school.curriculum}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Location:</span>
              <span>{school.district}</span>
            </div>
            {school.phone && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Phone:</span>
                <span>{school.phone}</span>
              </div>
            )}
            {school.email && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Email:</span>
                <span className="truncate max-w-[200px]">{school.email}</span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Button variant="outline" className="w-full justify-start" asChild>
              <Link to={`/schools/${school.slug}`}>
                <ExternalLink className="h-4 w-4 mr-2" />
                View Public Profile
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* AI Reports & Insights */}
      <AISchoolReports schoolId={school.id} />
    </div>
  );
};
