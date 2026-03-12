import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import type { School, SchoolAdministration, SchoolUpdate, SchoolMedia, SchoolAcademics } from '@/components/schools/types';

export const useMySchools = () => {
  const [schools, setSchools] = useState<School[]>([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    checkUserAndFetch();
  }, []);

  const checkUserAndFetch = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      setUserId(user.id);
      await fetchMySchools(user.id);
    } else {
      setLoading(false);
    }
  };

  const fetchMySchools = async (ownerId: string) => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('schools')
        .select('*')
        .eq('owner_id', ownerId)
        .eq('status', 'approved')
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Fetch additional data for each school
      const schoolsWithData = await Promise.all(
        (data || []).map(async (school) => {
          const { data: ratings } = await supabase
            .from('school_ratings')
            .select('rating')
            .eq('school_id', school.id);

          const { count: followersCount } = await supabase
            .from('school_followers')
            .select('*', { count: 'exact', head: true })
            .eq('school_id', school.id);

          const avgRating = ratings?.length 
            ? ratings.reduce((acc, r) => acc + r.rating, 0) / ratings.length 
            : 0;

          return {
            ...school,
            average_rating: Math.round(avgRating * 10) / 10,
            ratings_count: ratings?.length || 0,
            followers_count: followersCount || 0,
          };
        })
      );

      setSchools(schoolsWithData as School[]);
    } catch (err: any) {
      toast.error('Failed to load your schools');
    } finally {
      setLoading(false);
    }
  };

  const updateSchool = async (schoolId: string, updates: Partial<School>) => {
    try {
      const { error } = await supabase
        .from('schools')
        .update(updates)
        .eq('id', schoolId);

      if (error) throw error;
      toast.success('School updated successfully');
      if (userId) await fetchMySchools(userId);
    } catch (err) {
      toast.error('Failed to update school');
      throw err;
    }
  };

  const deleteSchool = async (schoolId: string) => {
    try {
      const { error } = await supabase
        .from('schools')
        .delete()
        .eq('id', schoolId);

      if (error) throw error;
      toast.success('School deleted successfully');
      if (userId) await fetchMySchools(userId);
    } catch (err) {
      toast.error('Failed to delete school');
      throw err;
    }
  };

  // Administration management
  const addAdministrator = async (schoolId: string, admin: Omit<SchoolAdministration, 'id' | 'school_id' | 'created_at'>) => {
    try {
      const { error } = await supabase
        .from('school_administration')
        .insert({ ...admin, school_id: schoolId });

      if (error) throw error;
      toast.success('Administrator added');
    } catch (err) {
      toast.error('Failed to add administrator');
      throw err;
    }
  };

  const deleteAdministrator = async (adminId: string) => {
    try {
      const { error } = await supabase
        .from('school_administration')
        .delete()
        .eq('id', adminId);

      if (error) throw error;
      toast.success('Administrator removed');
    } catch (err) {
      toast.error('Failed to remove administrator');
      throw err;
    }
  };

  // Updates management
  const addUpdate = async (schoolId: string, update: Omit<SchoolUpdate, 'id' | 'school_id' | 'created_at' | 'updated_at'>) => {
    try {
      const { error } = await supabase
        .from('school_updates')
        .insert({ ...update, school_id: schoolId });

      if (error) throw error;
      toast.success('Update posted');
    } catch (err) {
      toast.error('Failed to post update');
      throw err;
    }
  };

  const deleteUpdate = async (updateId: string) => {
    try {
      const { error } = await supabase
        .from('school_updates')
        .delete()
        .eq('id', updateId);

      if (error) throw error;
      toast.success('Update deleted');
    } catch (err) {
      toast.error('Failed to delete update');
      throw err;
    }
  };

  // Media management
  const addMedia = async (schoolId: string, media: Omit<SchoolMedia, 'id' | 'school_id' | 'created_at'>) => {
    try {
      const { error } = await supabase
        .from('school_media')
        .insert({ ...media, school_id: schoolId });

      if (error) throw error;
      toast.success('Media added');
    } catch (err) {
      toast.error('Failed to add media');
      throw err;
    }
  };

  const deleteMedia = async (mediaId: string) => {
    try {
      const { error } = await supabase
        .from('school_media')
        .delete()
        .eq('id', mediaId);

      if (error) throw error;
      toast.success('Media deleted');
    } catch (err) {
      toast.error('Failed to delete media');
      throw err;
    }
  };

  // Academics management
  const updateAcademics = async (schoolId: string, academics: Partial<SchoolAcademics>) => {
    try {
      const { data: existing } = await supabase
        .from('school_academics')
        .select('id')
        .eq('school_id', schoolId)
        .single();

      if (existing) {
        const { error } = await supabase
          .from('school_academics')
          .update(academics)
          .eq('school_id', schoolId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('school_academics')
          .insert({ ...academics, school_id: schoolId });
        if (error) throw error;
      }

      toast.success('Academics updated');
    } catch (err) {
      toast.error('Failed to update academics');
      throw err;
    }
  };

  return {
    schools,
    loading,
    userId,
    updateSchool,
    deleteSchool,
    addAdministrator,
    deleteAdministrator,
    addUpdate,
    deleteUpdate,
    addMedia,
    deleteMedia,
    updateAcademics,
    refetch: () => userId && fetchMySchools(userId),
  };
};
