import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Activity, Upload, Download, Video, MessageSquare, Radio, Eye, FileQuestion, AlertCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';

interface ActivityLog {
  id: string;
  user_id: string;
  user_type: string;
  activity_type: string;
  description: string | null;
  created_at: string;
  metadata: any;
}

const ACTIVITY_ICONS: Record<string, any> = {
  upload_resource: Upload,
  download_resource: Download,
  upload_video: Video,
  comment: MessageSquare,
  live_session: Radio,
  view_resource: Eye,
  quiz_attempt: FileQuestion,
};

const ACTIVITY_LABELS: Record<string, string> = {
  upload_resource: 'Uploaded Resource',
  download_resource: 'Downloaded Resource',
  upload_video: 'Uploaded Video',
  comment: 'Commented',
  live_session: 'Live Session',
  view_resource: 'Viewed Resource',
  quiz_attempt: 'Quiz Attempt',
};

const ACTIVITY_COLORS: Record<string, string> = {
  upload_resource: 'bg-blue-500/10 text-blue-600',
  download_resource: 'bg-green-500/10 text-green-600',
  upload_video: 'bg-purple-500/10 text-purple-600',
  comment: 'bg-yellow-500/10 text-yellow-600',
  live_session: 'bg-red-500/10 text-red-600',
  view_resource: 'bg-gray-500/10 text-gray-600',
  quiz_attempt: 'bg-orange-500/10 text-orange-600',
};

interface SchoolActivityTabProps {
  schoolId: string;
  /** Optional: focus the timeline on a single learner/teacher account. */
  focusUserId?: string | null;
  focusName?: string | null;
  onClearFocus?: () => void;
}

export const SchoolActivityTab = ({ schoolId, focusUserId, focusName, onClearFocus }: SchoolActivityTabProps) => {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [userTypeFilter, setUserTypeFilter] = useState('all');
  const [activityFilter, setActivityFilter] = useState('all');
  const [profiles, setProfiles] = useState<Record<string, { first_name: string; last_name: string }>>({});

  useEffect(() => { fetchLogs(); }, [schoolId, userTypeFilter, activityFilter, focusUserId]);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      let query = (supabase as any)
        .from('school_activity_logs')
        .select('*')
        .eq('school_id', schoolId)
        .order('created_at', { ascending: false })
        .limit(100);

      if (focusUserId) query = query.eq('user_id', focusUserId);
      if (userTypeFilter !== 'all') query = query.eq('user_type', userTypeFilter);
      if (activityFilter !== 'all') query = query.eq('activity_type', activityFilter);

      const { data, error } = await query;
      if (error) throw error;

      const logData = (data || []) as ActivityLog[];
      setLogs(logData);

      // Fetch profile names
      const userIds = [...new Set(logData.map((l: ActivityLog) => l.user_id))];
      if (userIds.length > 0) {
        const { data: profileData } = await supabase
          .from('profiles')
          .select('id, first_name, last_name')
          .in('id', userIds);
        if (profileData) {
          const map: Record<string, { first_name: string; last_name: string }> = {};
          profileData.forEach(p => { map[p.id] = p; });
          setProfiles(map);
        }
      }
    } catch (err) {
      console.error('Error fetching activity logs:', err);
    } finally {
      setLoading(false);
    }
  };

  const getUserName = (userId: string) => {
    const p = profiles[userId];
    return p ? `${p.first_name} ${p.last_name}` : 'Unknown User';
  };

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      <div>
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Activity className="h-5 w-5" /> Activity Monitoring
        </h2>
        <p className="text-sm text-muted-foreground">Track in-app academic activity only. Private interests are never monitored.</p>
      </div>

      {/* Privacy Notice */}
      <Card className="border-blue-200 bg-blue-50/50 dark:bg-blue-950/20 dark:border-blue-800">
        <CardContent className="p-3 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-blue-600 mt-0.5 shrink-0" />
          <p className="text-xs text-blue-700 dark:text-blue-300">
            <strong>Privacy Protected:</strong> Only school-related academic activity is tracked (uploads, downloads, comments, live classes). 
            Personal browsing, job searches, and external school visits are never monitored.
          </p>
        </CardContent>
      </Card>

      {focusUserId && (
        <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted/40 px-3 py-2">
          <p className="text-sm">Showing activity for <span className="font-medium">{focusName || 'this member'}</span></p>
          {onClearFocus && (
            <Button variant="ghost" size="sm" onClick={onClearFocus}>Show all</Button>
          )}
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <Select value={userTypeFilter} onValueChange={setUserTypeFilter}>
          <SelectTrigger className="w-[140px]"><SelectValue placeholder="User Type" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Users</SelectItem>
            <SelectItem value="teacher">Teachers</SelectItem>
            <SelectItem value="learner">Learners</SelectItem>
            <SelectItem value="staff">Staff</SelectItem>
          </SelectContent>
        </Select>
        <Select value={activityFilter} onValueChange={setActivityFilter}>
          <SelectTrigger className="w-[180px]"><SelectValue placeholder="Activity Type" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Activities</SelectItem>
            <SelectItem value="upload_resource">Uploads</SelectItem>
            <SelectItem value="download_resource">Downloads</SelectItem>
            <SelectItem value="comment">Comments</SelectItem>
            <SelectItem value="live_session">Live Sessions</SelectItem>
            <SelectItem value="upload_video">Videos</SelectItem>
            <SelectItem value="view_resource">Views</SelectItem>
            <SelectItem value="quiz_attempt">Quizzes</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Activity Timeline */}
      {loading ? (
        <div className="text-center py-8 text-muted-foreground">Loading activity...</div>
      ) : logs.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            <Activity className="h-12 w-12 mx-auto mb-3 opacity-40" />
            <p className="font-medium">No activity recorded yet</p>
            <p className="text-sm mt-1">Activity will appear here as teachers and learners interact with school content.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {logs.map((log) => {
            const Icon = ACTIVITY_ICONS[log.activity_type] || Activity;
            const colorClass = ACTIVITY_COLORS[log.activity_type] || 'bg-muted text-muted-foreground';
            return (
              <Card key={log.id}>
                <CardContent className="p-3 flex items-center gap-3">
                  <div className={`h-9 w-9 rounded-full flex items-center justify-center shrink-0 ${colorClass}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm">
                      <span className="font-medium">{getUserName(log.user_id)}</span>
                      {' '}
                      <span className="text-muted-foreground">{ACTIVITY_LABELS[log.activity_type] || log.activity_type}</span>
                    </p>
                    {log.description && <p className="text-xs text-muted-foreground truncate">{log.description}</p>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant="outline" className="text-xs capitalize">{log.user_type}</Badge>
                    <span className="text-xs text-muted-foreground whitespace-nowrap">
                      {format(new Date(log.created_at), 'MMM d, HH:mm')}
                    </span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
