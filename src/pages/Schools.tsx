import { useNavigationState } from '@/hooks/useNavigationState';
import Seo from "@/components/seo/Seo";
import { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Plus, GraduationCap } from 'lucide-react';
import Navigation from '@/components/Navigation';
import { UserMenu } from '@/components/UserMenu';
import SchoolFiltersComponent from '@/components/schools/SchoolFilters';
import TrendingSchools from '@/components/schools/TrendingSchools';
import SchoolsList from '@/components/schools/SchoolsList';
import { useSchools } from '@/hooks/useSchools';
import { supabase } from '@/integrations/supabase/client';
import type { SchoolFilters } from '@/components/schools/types';
import { useCountryCurriculumOptions } from '@/components/schools/curriculumOptions';

const Schools = () => {
  const navigate = useNavigate();
  const [leavingForRegistration, setLeavingForRegistration] = useState(false);

  // New schools are only created through the Register School flow with a
  // fresh school-owner account, so the current user is signed out first.
  const handleAddSchool = async () => {
    setLeavingForRegistration(true);
    try {
      ['teacher_active_school', 'teacher_session_context', 'soma_education_level', 'post_login_redirect']
        .forEach((key) => localStorage.removeItem(key));
    } catch {}
    try {
      await supabase.auth.signOut();
    } catch {
      await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
    }
    navigate('/register-school', { replace: true });
  };
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [hasSchool, setHasSchool] = useState(false);
  const [mySchoolIds, setMySchoolIds] = useState<string[]>([]);
  const [filters, setFilters] = useNavigationState<SchoolFilters>("pages/Schools.tsx.filters", {
    search: '',
    category: 'all',
    district: 'all',
    curriculum: 'all',
  });

  // Default the curriculum filter to the user's own curriculum (set at signup)
  const { defaultValue: myCurriculum } = useCountryCurriculumOptions();
  const [curriculumDefaulted, setCurriculumDefaulted] = useNavigationState("pages/Schools.tsx.curriculumDefaulted", false);
  useEffect(() => {
    if (curriculumDefaulted || !myCurriculum) return;
    setCurriculumDefaulted(true);
    setFilters((prev) => (prev.curriculum === 'all' ? { ...prev, curriculum: myCurriculum } : prev));
  }, [myCurriculum, curriculumDefaulted]);

  const { schools, loading } = useSchools(filters);

  // Own school(s) appear first for quick access
  const orderedSchools = useMemo(() => {
    if (mySchoolIds.length === 0) return schools;
    const mine = schools.filter((s) => mySchoolIds.includes(s.id));
    const others = schools.filter((s) => !mySchoolIds.includes(s.id));
    return [...mine, ...others];
  }, [schools, mySchoolIds]);

  useEffect(() => {
    const checkAuth = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setIsAuthenticated(!!user);
      if (user) {
        const { data } = await supabase
          .from('schools')
          .select('id')
          .eq('owner_id', user.id);
        setMySchoolIds((data || []).map((s: any) => s.id));
        setHasSchool((data?.length || 0) > 0);
      } else {
        setMySchoolIds([]);
        setHasSchool(false);
      }
    };
    checkAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      checkAuth();
    });

    return () => subscription.unsubscribe();
  }, []);


  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0">
      <Seo title="Schools Directory" description="Browse verified nursery, primary and secondary schools on SOMA KONNECT — profiles, academics, administration and updates." path="/schools" />
      {/* Header */}
      <header className="sticky top-0 z-20 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-border">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 shrink-0">
            <Link to="/">
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div className="flex items-center gap-2">
              <GraduationCap className="h-6 w-6 text-primary" />
              <h1 className="text-xl font-bold">Schools</h1>
            </div>
            {isAuthenticated && hasSchool && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/school-dashboard')}
                className="text-primary"
              >
                <GraduationCap className="h-4 w-4 mr-1" />
                My School
              </Button>
            )}
            {isAuthenticated && !hasSchool && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleAddSchool}
                disabled={leavingForRegistration}
                className="text-primary"
              >
                <Plus className="h-4 w-4 mr-1" />
                Add
              </Button>
            )}
          </div>

          {/* Desktop inline filters */}
          <div className="hidden lg:flex flex-1 items-center justify-end min-w-0">
            <SchoolFiltersComponent filters={filters} onFiltersChange={setFilters} inline />
          </div>

          <div className="lg:hidden">
            <UserMenu />
          </div>
        </div>
      </header>

      {/* Filters - mobile/tablet only */}
      <div className="lg:hidden">
        <SchoolFiltersComponent filters={filters} onFiltersChange={setFilters} />
      </div>

      {/* Trending Schools */}
      <TrendingSchools filters={filters} />

      {/* All Schools */}
      <section className="py-6">
        <div className="container mx-auto px-4">
          <h2 className="text-xl font-bold mb-4">All Schools</h2>
          <SchoolsList schools={orderedSchools} loading={loading} />
        </div>
      </section>

      <Navigation />
    </div>
  );
};

export default Schools;
