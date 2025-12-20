import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import type { School, SchoolFilters, SchoolAdministration, SchoolReview, SchoolUpdate, SchoolMedia, SchoolAcademics } from '@/components/schools/types';

export const useSchools = (filters?: SchoolFilters) => {
  const [schools, setSchools] = useState<School[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchSchools();
  }, [filters?.search, filters?.category, filters?.district, filters?.curriculum]);

  const fetchSchools = async () => {
    try {
      setLoading(true);
      let query = supabase
        .from('schools')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (filters?.search) {
        query = query.or(`name.ilike.%${filters.search}%,district.ilike.%${filters.search}%`);
      }
      if (filters?.category && filters.category !== 'all') {
        query = query.eq('category', filters.category as 'nursery' | 'primary' | 'secondary' | 'mixed');
      }
      if (filters?.district && filters.district !== 'all') {
        query = query.eq('district', filters.district);
      }
      if (filters?.curriculum && filters.curriculum !== 'all') {
        query = query.eq('curriculum', filters.curriculum as 'local' | 'cambridge' | 'international' | 'mixed');
      }

      const { data, error } = await query;
      
      if (error) throw error;

      // Fetch ratings for each school
      const schoolsWithRatings = await Promise.all(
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

      setSchools(schoolsWithRatings as School[]);
    } catch (err: any) {
      setError(err.message);
      toast.error('Failed to load schools');
    } finally {
      setLoading(false);
    }
  };

  return { schools, loading, error, refetch: fetchSchools };
};

export const useTrendingSchools = () => {
  const [schools, setSchools] = useState<School[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTrending = async () => {
      try {
        const { data, error } = await supabase
          .from('schools')
          .select('*')
          .eq('is_active', true)
          .order('view_count', { ascending: false })
          .limit(10);

        if (error) throw error;

        const schoolsWithRatings = await Promise.all(
          (data || []).map(async (school) => {
            const { data: ratings } = await supabase
              .from('school_ratings')
              .select('rating')
              .eq('school_id', school.id);

            const avgRating = ratings?.length 
              ? ratings.reduce((acc, r) => acc + r.rating, 0) / ratings.length 
              : 0;

            return {
              ...school,
              average_rating: Math.round(avgRating * 10) / 10,
              ratings_count: ratings?.length || 0,
            };
          })
        );

        setSchools(schoolsWithRatings as School[]);
      } catch (err) {
        console.error('Error fetching trending schools:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchTrending();
  }, []);

  return { schools, loading };
};

export const useSchool = (slugOrId: string) => {
  const [school, setSchool] = useState<School | null>(null);
  const [administration, setAdministration] = useState<SchoolAdministration[]>([]);
  const [reviews, setReviews] = useState<SchoolReview[]>([]);
  const [updates, setUpdates] = useState<SchoolUpdate[]>([]);
  const [media, setMedia] = useState<SchoolMedia[]>([]);
  const [academics, setAcademics] = useState<SchoolAcademics | null>(null);
  const [loading, setLoading] = useState(true);
  const [isFollowing, setIsFollowing] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [userRating, setUserRating] = useState<number | null>(null);

  useEffect(() => {
    if (slugOrId) {
      fetchSchool();
    }
  }, [slugOrId]);

  const fetchSchool = async () => {
    try {
      setLoading(true);
      
      // Try to find by slug first, then by id
      let query = supabase.from('schools').select('*').eq('is_active', true);
      
      const { data: bySlug } = await query.eq('slug', slugOrId).single();
      const schoolData = bySlug || (await supabase.from('schools').select('*').eq('id', slugOrId).single()).data;

      if (!schoolData) {
        setSchool(null);
        return;
      }

      // Increment view count
      await supabase.from('schools').update({ view_count: (schoolData.view_count || 0) + 1 }).eq('id', schoolData.id);

      // Fetch ratings
      const { data: ratings } = await supabase
        .from('school_ratings')
        .select('rating')
        .eq('school_id', schoolData.id);

      const { count: followersCount } = await supabase
        .from('school_followers')
        .select('*', { count: 'exact', head: true })
        .eq('school_id', schoolData.id);

      const avgRating = ratings?.length 
        ? ratings.reduce((acc, r) => acc + r.rating, 0) / ratings.length 
        : 0;

      setSchool({
        ...schoolData,
        average_rating: Math.round(avgRating * 10) / 10,
        ratings_count: ratings?.length || 0,
        followers_count: followersCount || 0,
      } as School);

      // Fetch administration
      const { data: adminData } = await supabase
        .from('school_administration')
        .select('*')
        .eq('school_id', schoolData.id)
        .order('display_order', { ascending: true });
      setAdministration(adminData as SchoolAdministration[] || []);

      // Fetch reviews with user profiles
      const { data: reviewsData } = await supabase
        .from('school_reviews')
        .select('*')
        .eq('school_id', schoolData.id)
        .eq('is_approved', true)
        .order('created_at', { ascending: false });
      
      // Fetch user profiles for reviews
      const reviewsWithUsers = await Promise.all(
        (reviewsData || []).map(async (review) => {
          const { data: profile } = await supabase
            .from('profiles')
            .select('first_name, last_name, avatar_url')
            .eq('id', review.user_id)
            .single();
          return { ...review, user: profile };
        })
      );
      setReviews(reviewsWithUsers as SchoolReview[]);

      // Fetch updates
      const { data: updatesData } = await supabase
        .from('school_updates')
        .select('*')
        .eq('school_id', schoolData.id)
        .eq('is_published', true)
        .order('created_at', { ascending: false });
      setUpdates(updatesData as SchoolUpdate[] || []);

      // Fetch media
      const { data: mediaData } = await supabase
        .from('school_media')
        .select('*')
        .eq('school_id', schoolData.id)
        .order('created_at', { ascending: false });
      setMedia(mediaData as SchoolMedia[] || []);

      // Fetch academics
      const { data: academicsData } = await supabase
        .from('school_academics')
        .select('*')
        .eq('school_id', schoolData.id)
        .single();
      setAcademics(academicsData as SchoolAcademics);

      // Check if user follows/saved
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: followData } = await supabase
          .from('school_followers')
          .select('id')
          .eq('school_id', schoolData.id)
          .eq('user_id', user.id)
          .single();
        setIsFollowing(!!followData);

        const { data: savedData } = await supabase
          .from('saved_schools')
          .select('id')
          .eq('school_id', schoolData.id)
          .eq('user_id', user.id)
          .single();
        setIsSaved(!!savedData);

        const { data: ratingData } = await supabase
          .from('school_ratings')
          .select('rating')
          .eq('school_id', schoolData.id)
          .eq('user_id', user.id)
          .single();
        setUserRating(ratingData?.rating || null);
      }

    } catch (err) {
      console.error('Error fetching school:', err);
    } finally {
      setLoading(false);
    }
  };

  const toggleFollow = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !school) {
      toast.error('Please login to follow schools');
      return;
    }

    try {
      if (isFollowing) {
        await supabase
          .from('school_followers')
          .delete()
          .eq('school_id', school.id)
          .eq('user_id', user.id);
        setIsFollowing(false);
        toast.success('Unfollowed school');
      } else {
        await supabase
          .from('school_followers')
          .insert({ school_id: school.id, user_id: user.id });
        setIsFollowing(true);
        toast.success('Following school');
      }
      fetchSchool();
    } catch (err) {
      toast.error('Failed to update follow status');
    }
  };

  const toggleSave = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !school) {
      toast.error('Please login to save schools');
      return;
    }

    try {
      if (isSaved) {
        await supabase
          .from('saved_schools')
          .delete()
          .eq('school_id', school.id)
          .eq('user_id', user.id);
        setIsSaved(false);
        toast.success('Removed from saved');
      } else {
        await supabase
          .from('saved_schools')
          .insert({ school_id: school.id, user_id: user.id });
        setIsSaved(true);
        toast.success('Saved school');
      }
    } catch (err) {
      toast.error('Failed to update saved status');
    }
  };

  const rateSchool = async (rating: number) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !school) {
      toast.error('Please login to rate schools');
      return;
    }

    try {
      const { error } = await supabase
        .from('school_ratings')
        .upsert({ 
          school_id: school.id, 
          user_id: user.id, 
          rating 
        }, { 
          onConflict: 'school_id,user_id' 
        });

      if (error) throw error;

      setUserRating(rating);
      toast.success('Rating submitted');
      fetchSchool();
    } catch (err) {
      toast.error('Failed to submit rating');
    }
  };

  const addReview = async (content: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !school) {
      toast.error('Please login to add reviews');
      return;
    }

    try {
      const { error } = await supabase
        .from('school_reviews')
        .insert({ 
          school_id: school.id, 
          user_id: user.id, 
          content 
        });

      if (error) throw error;

      toast.success('Review submitted');
      fetchSchool();
    } catch (err) {
      toast.error('Failed to submit review');
    }
  };

  return {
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
    toggleFollow,
    toggleSave,
    rateSchool,
    addReview,
    refetch: fetchSchool,
  };
};
