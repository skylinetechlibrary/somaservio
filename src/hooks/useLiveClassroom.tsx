import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface AttendanceRecord {
  id: string;
  user_id: string;
  joined_at: string;
  left_at?: string;
  total_minutes: number;
  profile?: {
    first_name: string;
    last_name: string;
    avatar_url?: string;
  };
}

export interface RaisedHand {
  id: string;
  user_id: string;
  raised_at: string;
  status: 'raised' | 'answered' | 'dismissed';
  profile?: {
    first_name: string;
    last_name: string;
    avatar_url?: string;
  };
}

export interface Question {
  id: string;
  user_id: string;
  question: string;
  status: 'pending' | 'answered' | 'pinned' | 'dismissed';
  is_pinned: boolean;
  created_at: string;
  profile?: {
    first_name: string;
    last_name: string;
    avatar_url?: string;
  };
}

export interface Poll {
  id: string;
  question: string;
  poll_type: 'yes_no' | 'multiple_choice';
  options: string[];
  is_active: boolean;
  created_at: string;
  responses?: PollResponse[];
}

export interface PollResponse {
  id: string;
  user_id: string;
  response: string;
}

export interface Reaction {
  id: string;
  user_id: string;
  reaction: 'like' | 'love' | 'clap' | 'fire' | 'question';
  created_at: string;
}

export const useLiveClassroom = (sessionId: string, isTeacher: boolean = false) => {
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [raisedHands, setRaisedHands] = useState<RaisedHand[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [polls, setPolls] = useState<Poll[]>([]);
  const [recentReactions, setRecentReactions] = useState<Reaction[]>([]);
  const [myAttendanceId, setMyAttendanceId] = useState<string | null>(null);
  const [hasRaisedHand, setHasRaisedHand] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const { toast } = useToast();

  // Fetch all classroom data
  const fetchClassroomData = useCallback(async () => {
    if (!sessionId) return;

    try {
      // Fetch attendance
      const { data: attendanceData } = await supabase
        .from('live_attendance')
        .select('*')
        .eq('session_id', sessionId)
        .order('joined_at', { ascending: false });

      if (attendanceData) {
        const userIds = [...new Set(attendanceData.map(a => a.user_id))];
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, first_name, last_name, avatar_url')
          .in('id', userIds);

        const profileMap = new Map(profiles?.map(p => [p.id, p]));
        setAttendance(attendanceData.map(a => ({
          ...a,
          profile: profileMap.get(a.user_id),
        })));
      }

      // Fetch raised hands
      const { data: handsData } = await supabase
        .from('live_hands')
        .select('*')
        .eq('session_id', sessionId)
        .eq('status', 'raised')
        .order('raised_at', { ascending: true });

      if (handsData) {
        const userIds = [...new Set(handsData.map(h => h.user_id))];
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, first_name, last_name, avatar_url')
          .in('id', userIds);

        const profileMap = new Map(profiles?.map(p => [p.id, p]));
        setRaisedHands(handsData.map(h => ({
          ...h,
          status: h.status as 'raised' | 'answered' | 'dismissed',
          profile: profileMap.get(h.user_id),
        })));

        // Check if current user has hand raised
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          setHasRaisedHand(handsData.some(h => h.user_id === user.id));
        }
      }

      // Fetch questions
      const { data: questionsData } = await supabase
        .from('live_questions')
        .select('*')
        .eq('session_id', sessionId)
        .in('status', ['pending', 'pinned'])
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: true });

      if (questionsData) {
        const userIds = [...new Set(questionsData.map(q => q.user_id))];
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, first_name, last_name, avatar_url')
          .in('id', userIds);

        const profileMap = new Map(profiles?.map(p => [p.id, p]));
        setQuestions(questionsData.map(q => ({
          ...q,
          status: q.status as 'pending' | 'answered' | 'pinned' | 'dismissed',
          profile: profileMap.get(q.user_id),
        })));
      }

      // Fetch active polls with responses
      const { data: pollsData } = await supabase
        .from('live_polls')
        .select('*')
        .eq('session_id', sessionId)
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (pollsData) {
        const pollsWithResponses = await Promise.all(
          pollsData.map(async (poll) => {
            // Individual votes are private; expand aggregate totals for display.
            const { data: counts } = await (supabase.rpc as any)('get_poll_response_counts', { _poll_id: poll.id });
            const responses = ((counts || []) as { response: string; total: number }[]).flatMap((c) =>
              Array.from({ length: Number(c.total) }, () => ({ poll_id: poll.id, response: c.response } as any))
            );

            return {
              ...poll,
              poll_type: poll.poll_type as 'yes_no' | 'multiple_choice',
              options: (poll.options as string[]) || [],
              responses: responses || [],
            };
          })
        );
        setPolls(pollsWithResponses);
      }

      // Fetch recent reactions (last 30 seconds)
      const thirtySecondsAgo = new Date(Date.now() - 30000).toISOString();
      const { data: reactionsData } = await supabase
        .from('live_reactions')
        .select('*')
        .eq('session_id', sessionId)
        .gte('created_at', thirtySecondsAgo)
        .order('created_at', { ascending: false });

      if (reactionsData) {
        setRecentReactions(reactionsData.map(r => ({
          ...r,
          reaction: r.reaction as 'like' | 'love' | 'clap' | 'fire' | 'question',
        })));
      }
    } catch (error) {
      console.error('Error fetching classroom data:', error);
    }
  }, [sessionId]);

  // Join session (log attendance)
  const joinSession = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !sessionId) return;

    try {
      // Check if already joined
      const { data: existing } = await supabase
        .from('live_attendance')
        .select('id')
        .eq('session_id', sessionId)
        .eq('user_id', user.id)
        .single();

      if (existing) {
        setMyAttendanceId(existing.id);
        return;
      }

      const { data, error } = await supabase
        .from('live_attendance')
        .insert({
          session_id: sessionId,
          user_id: user.id,
        })
        .select()
        .single();

      if (error) throw error;
      setMyAttendanceId(data.id);
    } catch (error) {
      console.error('Error joining session:', error);
    }
  }, [sessionId]);

  // Leave session (update attendance)
  const leaveSession = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !sessionId || !myAttendanceId) return;

    try {
      const { data: attendance } = await supabase
        .from('live_attendance')
        .select('joined_at')
        .eq('id', myAttendanceId)
        .single();

      if (attendance) {
        const joinedAt = new Date(attendance.joined_at);
        const leftAt = new Date();
        const totalMinutes = Math.floor((leftAt.getTime() - joinedAt.getTime()) / 60000);

        await supabase
          .from('live_attendance')
          .update({
            left_at: leftAt.toISOString(),
            total_minutes: totalMinutes,
          })
          .eq('id', myAttendanceId);
      }
    } catch (error) {
      console.error('Error leaving session:', error);
    }
  }, [sessionId, myAttendanceId]);

  // Raise hand
  const raiseHand = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !sessionId) return;

    try {
      const { error } = await supabase
        .from('live_hands')
        .insert({
          session_id: sessionId,
          user_id: user.id,
        });

      if (error) throw error;
      setHasRaisedHand(true);
      toast({ title: 'Hand raised!', description: 'The teacher will see your hand' });
    } catch (error) {
      console.error('Error raising hand:', error);
      toast({ title: 'Error', description: 'Could not raise hand', variant: 'destructive' });
    }
  }, [sessionId, toast]);

  // Lower hand
  const lowerHand = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !sessionId) return;

    try {
      await supabase
        .from('live_hands')
        .delete()
        .eq('session_id', sessionId)
        .eq('user_id', user.id)
        .eq('status', 'raised');

      setHasRaisedHand(false);
    } catch (error) {
      console.error('Error lowering hand:', error);
    }
  }, [sessionId]);

  // Mark hand as answered (teacher)
  const answerHand = useCallback(async (handId: string) => {
    try {
      await supabase
        .from('live_hands')
        .update({ status: 'answered', answered_at: new Date().toISOString() })
        .eq('id', handId);
    } catch (error) {
      console.error('Error answering hand:', error);
    }
  }, []);

  // Dismiss hand (teacher)
  const dismissHand = useCallback(async (handId: string) => {
    try {
      await supabase
        .from('live_hands')
        .delete()
        .eq('id', handId);
    } catch (error) {
      console.error('Error dismissing hand:', error);
    }
  }, []);

  // Clear all hands (teacher)
  const clearAllHands = useCallback(async () => {
    try {
      await supabase
        .from('live_hands')
        .delete()
        .eq('session_id', sessionId);
      toast({ title: 'All hands cleared' });
    } catch (error) {
      console.error('Error clearing hands:', error);
    }
  }, [sessionId, toast]);

  // Ask question
  const askQuestion = useCallback(async (questionText: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !sessionId || !questionText.trim()) return;

    try {
      const { error } = await supabase
        .from('live_questions')
        .insert({
          session_id: sessionId,
          user_id: user.id,
          question: questionText.trim(),
        });

      if (error) throw error;
      toast({ title: 'Question submitted!', description: 'The teacher will see your question' });
    } catch (error) {
      console.error('Error asking question:', error);
      toast({ title: 'Error', description: 'Could not submit question', variant: 'destructive' });
    }
  }, [sessionId, toast]);

  // Mark question as answered (teacher)
  const answerQuestion = useCallback(async (questionId: string) => {
    try {
      await supabase
        .from('live_questions')
        .update({ status: 'answered', answered_at: new Date().toISOString() })
        .eq('id', questionId);
    } catch (error) {
      console.error('Error answering question:', error);
    }
  }, []);

  // Pin question (teacher)
  const pinQuestion = useCallback(async (questionId: string) => {
    try {
      await supabase
        .from('live_questions')
        .update({ is_pinned: true, status: 'pinned' })
        .eq('id', questionId);
    } catch (error) {
      console.error('Error pinning question:', error);
    }
  }, []);

  // Dismiss question (teacher)
  const dismissQuestion = useCallback(async (questionId: string) => {
    try {
      await supabase
        .from('live_questions')
        .update({ status: 'dismissed' })
        .eq('id', questionId);
    } catch (error) {
      console.error('Error dismissing question:', error);
    }
  }, []);

  // Clear all questions (teacher)
  const clearAllQuestions = useCallback(async () => {
    try {
      await supabase
        .from('live_questions')
        .delete()
        .eq('session_id', sessionId);
      toast({ title: 'All questions cleared' });
    } catch (error) {
      console.error('Error clearing questions:', error);
    }
  }, [sessionId, toast]);

  // Create poll (teacher)
  const createPoll = useCallback(async (
    question: string,
    pollType: 'yes_no' | 'multiple_choice',
    options: string[] = []
  ) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !sessionId) return;

    try {
      const pollOptions = pollType === 'yes_no' ? ['Yes', 'No'] : options;

      const { error } = await supabase
        .from('live_polls')
        .insert({
          session_id: sessionId,
          teacher_id: user.id,
          question,
          poll_type: pollType,
          options: pollOptions,
        });

      if (error) throw error;
      toast({ title: 'Poll created!' });
    } catch (error) {
      console.error('Error creating poll:', error);
      toast({ title: 'Error', description: 'Could not create poll', variant: 'destructive' });
    }
  }, [sessionId, toast]);

  // Respond to poll
  const respondToPoll = useCallback(async (pollId: string, response: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    try {
      const { error } = await supabase
        .from('live_poll_responses')
        .upsert({
          poll_id: pollId,
          user_id: user.id,
          response,
        });

      if (error) throw error;
      toast({ title: 'Vote recorded!' });
    } catch (error) {
      console.error('Error responding to poll:', error);
    }
  }, [toast]);

  // End poll (teacher)
  const endPoll = useCallback(async (pollId: string) => {
    try {
      await supabase
        .from('live_polls')
        .update({ is_active: false, ended_at: new Date().toISOString() })
        .eq('id', pollId);
    } catch (error) {
      console.error('Error ending poll:', error);
    }
  }, []);

  // Send reaction
  const sendReaction = useCallback(async (reaction: 'like' | 'love' | 'clap' | 'fire' | 'question') => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !sessionId) return;

    try {
      await supabase
        .from('live_reactions')
        .insert({
          session_id: sessionId,
          user_id: user.id,
          reaction,
        });
    } catch (error) {
      console.error('Error sending reaction:', error);
    }
  }, [sessionId]);

  // Block user (teacher)
  const blockUser = useCallback(async (userId: string, feature: 'all' | 'hand' | 'reactions' | 'questions', reason?: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !sessionId) return;

    try {
      await supabase
        .from('live_blocked_users')
        .insert({
          session_id: sessionId,
          user_id: userId,
          blocked_feature: feature,
          blocked_by: user.id,
          reason,
        });
      toast({ title: 'User blocked' });
    } catch (error) {
      console.error('Error blocking user:', error);
    }
  }, [sessionId, toast]);

  // Unblock user (teacher)
  const unblockUser = useCallback(async (userId: string) => {
    try {
      await supabase
        .from('live_blocked_users')
        .delete()
        .eq('session_id', sessionId)
        .eq('user_id', userId);
      toast({ title: 'User unblocked' });
    } catch (error) {
      console.error('Error unblocking user:', error);
    }
  }, [sessionId, toast]);

  // Subscribe to realtime updates
  useEffect(() => {
    if (!sessionId) return;

    const channel = supabase
      .channel(`classroom_${sessionId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'live_attendance', filter: `session_id=eq.${sessionId}` }, fetchClassroomData)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'live_hands', filter: `session_id=eq.${sessionId}` }, fetchClassroomData)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'live_questions', filter: `session_id=eq.${sessionId}` }, fetchClassroomData)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'live_polls', filter: `session_id=eq.${sessionId}` }, fetchClassroomData)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'live_reactions', filter: `session_id=eq.${sessionId}` }, (payload) => {
        const newReaction = payload.new as Reaction;
        setRecentReactions(prev => [{ ...newReaction, reaction: newReaction.reaction as any }, ...prev.slice(0, 19)]);
      })
      .subscribe();

    // Initial fetch
    fetchClassroomData();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [sessionId, fetchClassroomData]);

  return {
    // Data
    attendance,
    raisedHands,
    questions,
    polls,
    recentReactions,
    hasRaisedHand,
    isBlocked,
    
    // Student actions
    joinSession,
    leaveSession,
    raiseHand,
    lowerHand,
    askQuestion,
    respondToPoll,
    sendReaction,
    
    // Teacher actions
    answerHand,
    dismissHand,
    clearAllHands,
    answerQuestion,
    pinQuestion,
    dismissQuestion,
    clearAllQuestions,
    createPoll,
    endPoll,
    blockUser,
    unblockUser,
    
    // Utils
    refetch: fetchClassroomData,
  };
};
