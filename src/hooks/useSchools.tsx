import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { dedupeById } from '@/lib/stability';
import { useStableAsync } from '@/hooks/useStableAsync';
import type { School, SchoolFilters, SchoolAdministration, SchoolReview, SchoolUpdate, SchoolMedia, SchoolAcademics } from '@/components/schools/types';

export const useSchools = (filters?: SchoolFilters) => {
  const [schools, setSchools] = useState<School[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { run } = useStableAsync();

  const fetchSchools = useCallback(async () => {
    await run(async (signal) => {
      setLoading(true);
      let query = supabase
        .from('schools')
        .select('id, name, slug, district, category, curriculum, logo_url, cover_image_url, motto, view_count, share_count, is_active, created_at, address, location_lat, location_lng, boarding_type, gender_type')
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (filters?.search) {
        query = query.or(`name.ilike.%${filters.search}%,district.ilike.%${filters.search}%`);
      }
      if (filters?.category && filters.category !== 'all') {
        query = query.eq('category', filters.category as any);
      }
      if (filters?.district && filters.district !== 'all') {
        query = query.eq('district', filters.district);
      }
      if (filters?.curriculum && filters.curriculum !== 'all') {
        query = query.eq('curriculum', filters.curriculum as any);
      }

      const { data, error } = await query.abortSignal(signal);
      if (error) throw error;

      const uniqueSchools = dedupeById(data || []);
      if (uniqueSchools.length === 0) {
        setSchools([]);
        return;
      }

      // Batch fetch ratings & followers for all schools at once
      const schoolIds = uniqueSchools.map(s => s.id);

      const [{ data: allRatings }, { data: followerCounts }] = await Promise.all([
        supabase.from('school_ratings').select('school_id, rating').in('school_id', schoolIds).abortSignal(signal),
        supabase.from('school_followers').select('school_id').in('school_id', schoolIds).abortSignal(signal),
      ]);

      // Aggregate ratings
      const ratingMap = new Map<string, number[]>();
      (allRatings || []).forEach(r => {
        if (!ratingMap.has(r.school_id)) ratingMap.set(r.school_id, []);
        ratingMap.get(r.school_id)!.push(r.rating);
      });

      // Aggregate follower counts
      const followerMap = new Map<string, number>();
      (followerCounts || []).forEach(f => {
        followerMap.set(f.school_id, (followerMap.get(f.school_id) || 0) + 1);
      });

      const schoolsWithStats = uniqueSchools.map(school => {
        const ratings = ratingMap.get(school.id) || [];
        const avgRating = ratings.length
          ? ratings.reduce((a, b) => a + b, 0) / ratings.length
          : 0;
        return {
          ...school,
          average_rating: Math.round(avgRating * 10) / 10,
          ratings_count: ratings.length,
          followers_count: followerMap.get(school.id) || 0,
        };
      });

      setSchools(schoolsWithStats as School[]);
    }, { key: `schools:${JSON.stringify(filters || {})}`, cancelPrevious: true }).catch((err: any) => {
      setError(err.message);
      toast.error('Failed to load schools');
    }).finally(() => {
      setLoading(false);
    });
  }, [filters, run]);

  useEffect(() => {
    fetchSchools();
  }, [fetchSchools]);

  return { schools, loading, error, refetch: fetchSchools };
};

export const useTrendingSchools = (filters?: SchoolFilters) => {
  const [schools, setSchools] = useState<School[]>([]);
  const [loading, setLoading] = useState(true);
  const { run } = useStableAsync();
  const filterKey = JSON.stringify(filters || {});

  useEffect(() => {
    const fetchTrending = async () => {
      await run(async (signal) => {
        let query = supabase
          .from('schools')
          .select('id, name, slug, district, category, curriculum, logo_url, cover_image_url, motto, view_count, share_count, address, location_lat, location_lng, boarding_type, gender_type')
          .eq('is_active', true);

        if (filters?.search) {
          query = query.or(`name.ilike.%${filters.search}%,district.ilike.%${filters.search}%`);
        }
        if (filters?.category && filters.category !== 'all') {
          query = query.eq('category', filters.category as any);
        }
        if (filters?.district && filters.district !== 'all') {
          query = query.eq('district', filters.district);
        }
        if (filters?.curriculum && filters.curriculum !== 'all') {
          query = query.eq('curriculum', filters.curriculum as any);
        }

        const { data, error } = await query
          .order('view_count', { ascending: false })
          .limit(10)
          .abortSignal(signal);

        if (error) throw error;
        const uniqueSchools = dedupeById(data || []);
        if (uniqueSchools.length === 0) { setSchools([]); return; }

        const schoolIds = uniqueSchools.map(s => s.id);
        const { data: allRatings } = await supabase
          .from('school_ratings')
          .select('school_id, rating')
          .in('school_id', schoolIds)
          .abortSignal(signal);

        const ratingMap = new Map<string, number[]>();
        (allRatings || []).forEach(r => {
          if (!ratingMap.has(r.school_id)) ratingMap.set(r.school_id, []);
          ratingMap.get(r.school_id)!.push(r.rating);
        });

        const schoolsWithRatings = uniqueSchools.map(school => {
          const ratings = ratingMap.get(school.id) || [];
          const avgRating = ratings.length
            ? ratings.reduce((a, b) => a + b, 0) / ratings.length
            : 0;
          return {
            ...school,
            average_rating: Math.round(avgRating * 10) / 10,
            ratings_count: ratings.length,
          };
        });

        setSchools(schoolsWithRatings as School[]);
      }, { key: `schools:trending:${filterKey}`, cancelPrevious: true }).catch((err) => {
        console.error('Error fetching trending schools:', err);
      }).finally(() => {
        setLoading(false);
      });
    };

    fetchTrending();
  }, [run, filterKey]);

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
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);


  useEffect(() => {
    if (slugOrId) {
      fetchSchool();
    }
  }, [slugOrId]);

  const fetchSchool = async () => {
    try {
      setLoading(true);
      
      let query = supabase.from('schools').select('*').eq('is_active', true);
      
      const { data: bySlug } = await query.eq('slug', slugOrId).single();
      const schoolData = bySlug || (await supabase.from('schools').select('*').eq('id', slugOrId).single()).data;

      if (!schoolData) {
        setSchool(null);
        return;
      }

      // Increment view count
      await supabase.from('schools').update({ view_count: (schoolData.view_count || 0) + 1 }).eq('id', schoolData.id);

      // Batch fetch ratings, followers, and all related data in parallel
      const [
        { data: ratings },
        { count: followersCount },
        { data: adminData },
        { data: reviewsData },
        { data: updatesData },
        { data: mediaData },
        { data: academicsData },
      ] = await Promise.all([
        supabase.from('school_ratings').select('rating').eq('school_id', schoolData.id),
        supabase.from('school_followers').select('*', { count: 'exact', head: true }).eq('school_id', schoolData.id),
        supabase.from('school_administration').select('*').eq('school_id', schoolData.id).order('display_order', { ascending: true }),
        supabase.from('school_reviews').select('*').eq('school_id', schoolData.id).eq('is_approved', true).order('created_at', { ascending: false }),
        supabase.from('school_updates').select('*').eq('school_id', schoolData.id).eq('is_published', true).order('created_at', { ascending: false }),
        supabase.from('school_media').select('*').eq('school_id', schoolData.id).order('created_at', { ascending: false }),
        supabase.from('school_academics').select('*').eq('school_id', schoolData.id).single(),
      ]);

      const avgRating = ratings?.length 
        ? ratings.reduce((acc, r) => acc + r.rating, 0) / ratings.length 
        : 0;

      setSchool({
        ...schoolData,
        average_rating: Math.round(avgRating * 10) / 10,
        ratings_count: ratings?.length || 0,
        followers_count: followersCount || 0,
      } as School);

      setAdministration(adminData as SchoolAdministration[] || []);

      // Batch fetch user profiles for reviews
      if (reviewsData && reviewsData.length > 0) {
        const userIds = [...new Set(reviewsData.map(r => r.user_id))];
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, first_name, last_name, avatar_url')
          .in('id', userIds);
        
        const profileMap = new Map((profiles || []).map(p => [p.id, p]));
        const reviewsWithUsers = reviewsData.map(review => ({
          ...review,
          user: profileMap.get(review.user_id) || null,
        }));
        setReviews(reviewsWithUsers as SchoolReview[]);
      } else {
        setReviews([]);
      }

      setUpdates(updatesData as SchoolUpdate[] || []);
      setMedia(mediaData as SchoolMedia[] || []);
      setAcademics(academicsData as SchoolAcademics);

      // Check if user follows/saved
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUserId(user?.id ?? null);
      if (user) {

        const [{ data: followData }, { data: savedData }, { data: ratingData }] = await Promise.all([
          supabase.from('school_followers').select('id').eq('school_id', schoolData.id).eq('user_id', user.id).maybeSingle(),
          supabase.from('saved_schools').select('id').eq('school_id', schoolData.id).eq('user_id', user.id).maybeSingle(),
          supabase.from('school_ratings').select('rating').eq('school_id', schoolData.id).eq('user_id', user.id).maybeSingle(),
        ]);
        setIsFollowing(!!followData);
        setIsSaved(!!savedData);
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
        await supabase.from('school_followers').delete().eq('school_id', school.id).eq('user_id', user.id);
        setIsFollowing(false);
        toast.success('Unfollowed school');
      } else {
        await supabase.from('school_followers').insert({ school_id: school.id, user_id: user.id });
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
        await supabase.from('saved_schools').delete().eq('school_id', school.id).eq('user_id', user.id);
        setIsSaved(false);
        toast.success('Removed from saved');
      } else {
        await supabase.from('saved_schools').insert({ school_id: school.id, user_id: user.id });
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
        .upsert({ school_id: school.id, user_id: user.id, rating }, { onConflict: 'school_id,user_id' });
      if (error) throw error;
      setUserRating(rating);
      toast.success('Rating submitted');
      fetchSchool();
    } catch (err) {
      toast.error('Failed to submit rating');
    }
  };

  const addReview = async (content: string): Promise<boolean> => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !school) {
      toast.error('Please login to add reviews');
      return false;
    }

    // Frontend anti-spam: cannot post two consecutive reviews
    if (reviews.length > 0 && reviews[0].user_id === user.id) {
      toast.error('You already submitted the latest review. Please wait until another community member posts a review before submitting another one.');
      return false;
    }

    try {
      const { data, error } = await supabase
        .from('school_reviews')
        .insert({ school_id: school.id, user_id: user.id, content })
        .select('*')
        .single();
      if (error) throw error;

      const { data: profile } = await supabase
        .from('profiles')
        .select('id, first_name, last_name, avatar_url')
        .eq('id', user.id)
        .maybeSingle();

      setReviews((prev) => [{ ...(data as any), user: profile || null } as SchoolReview, ...prev]);
      toast.success('Review submitted');
      return true;
    } catch (err: any) {
      const msg = String(err?.message || '');
      if (msg.includes('already submitted the latest review')) {
        toast.error('You already submitted the latest review. Please wait until another community member posts a review before submitting another one.');
      } else {
        toast.error('Failed to submit review');
      }
      return false;
    }
  };


  return {
    school, administration, reviews, updates, media, academics, loading,
    isFollowing, isSaved, userRating, currentUserId,
    toggleFollow, toggleSave, rateSchool, addReview, refetch: fetchSchool,
  };

};
