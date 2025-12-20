import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ArrowLeft, Plus, GraduationCap } from 'lucide-react';
import Navigation from '@/components/Navigation';
import { UserMenu } from '@/components/UserMenu';
import SchoolFiltersComponent from '@/components/schools/SchoolFilters';
import TrendingSchools from '@/components/schools/TrendingSchools';
import SchoolsList from '@/components/schools/SchoolsList';
import AddSchoolForm from '@/components/schools/AddSchoolForm';
import { useSchools } from '@/hooks/useSchools';
import { supabase } from '@/integrations/supabase/client';
import type { SchoolFilters } from '@/components/schools/types';

const Schools = () => {
  const [activeTab, setActiveTab] = useState('discover');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [filters, setFilters] = useState<SchoolFilters>({
    search: '',
    category: 'all',
    district: 'all',
    curriculum: 'all',
  });

  const { schools, loading } = useSchools(filters);

  useEffect(() => {
    const checkAuth = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setIsAuthenticated(!!user);
    };
    checkAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      checkAuth();
    });

    return () => subscription.unsubscribe();
  }, []);

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-border">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/">
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div className="flex items-center gap-2">
              <GraduationCap className="h-6 w-6 text-primary" />
              <h1 className="text-xl font-bold">Schools</h1>
            </div>
          </div>
          <UserMenu />
        </div>
      </header>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <div className="container mx-auto px-4">
          <TabsList className="w-full justify-start mt-4 mb-2 bg-muted/50">
            <TabsTrigger value="discover" className="flex-1 sm:flex-none">
              Discover
            </TabsTrigger>
            {isAuthenticated && (
              <TabsTrigger value="add" className="flex-1 sm:flex-none">
                <Plus className="h-4 w-4 mr-1" />
                Add School
              </TabsTrigger>
            )}
          </TabsList>
        </div>

        <TabsContent value="discover" className="mt-0">
          {/* Filters */}
          <SchoolFiltersComponent filters={filters} onFiltersChange={setFilters} />

          {/* Trending Schools */}
          <TrendingSchools />

          {/* All Schools */}
          <section className="py-6">
            <div className="container mx-auto px-4">
              <h2 className="text-xl font-bold mb-4">All Schools</h2>
              <SchoolsList schools={schools} loading={loading} />
            </div>
          </section>
        </TabsContent>

        <TabsContent value="add" className="mt-0">
          <section className="py-6">
            <div className="container mx-auto px-4">
              <AddSchoolForm />
            </div>
          </section>
        </TabsContent>
      </Tabs>

      <Navigation />
    </div>
  );
};

export default Schools;
