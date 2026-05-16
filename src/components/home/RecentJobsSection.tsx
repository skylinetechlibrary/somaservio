import { Link } from 'react-router-dom';
import { Briefcase, ChevronRight, MapPin, Clock, ArrowRight } from 'lucide-react';
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { formatDistanceToNow } from 'date-fns';
import { dedupeById, stablePrimitiveKey } from '@/lib/stability';
import { useStableAsync } from '@/hooks/useStableAsync';

const RecentJobsSection = () => {
  const [jobs, setJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { run } = useStableAsync();

  useEffect(() => {
    const fetch = async () => {
      await run(async (signal) => {
        const { data } = await supabase
          .from('jobs')
          .select('id, job_title, location, job_type, application_deadline, created_at, contact')
          .order('created_at', { ascending: false })
          .limit(6)
          .abortSignal(signal);
        setJobs(dedupeById(data || []));
      }, { key: 'home:jobs', cancelPrevious: true }).catch(() => {
        setJobs([]);
      }).finally(() => {
        setLoading(false);
      });
    };
    fetch();
  }, [run]);

  if (loading) {
    return (
      <section className="relative z-10 px-4 mb-8">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-bold">Recent Jobs</h2>
        </div>
        <div className="space-y-2">
          {[1, 2, 3].map(i => (
            <Skeleton key={stablePrimitiveKey('recent-job-skeleton', i)} className="h-20 rounded-2xl" />
          ))}
        </div>
      </section>
    );
  }

  if (jobs.length === 0) return null;

  const isDeadlineSoon = (deadline: string | null) => {
    if (!deadline) return false;
    const diff = new Date(deadline).getTime() - Date.now();
    return diff > 0 && diff < 7 * 24 * 60 * 60 * 1000; // within 7 days
  };

  const formatJobType = (type: string | null) => {
    if (!type) return null;
    return type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  return (
    <section className="relative z-10 px-4 mb-8 lg:mb-12">
      <div className="flex items-center justify-between mb-3 lg:mb-5">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-amber-500/15 flex items-center justify-center">
            <Briefcase className="h-4 w-4 text-amber-700" />
          </div>
          <div>
            <h2 className="text-base lg:text-xl font-bold leading-tight">Recent Jobs</h2>
            <p className="text-[10px] lg:text-xs text-muted-foreground">Apply now before deadline</p>
          </div>
        </div>
        <Link to="/jobs" className="flex items-center gap-0.5 text-xs lg:text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
          View All <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      <div className="space-y-2 lg:space-y-0 lg:grid lg:grid-cols-3 lg:gap-4">
        {dedupeById(jobs).slice(0, 3).map(job => (
          <Link key={job.id} to="/jobs">
            <div className="rounded-2xl border border-border/50 bg-card shadow-sm hover:shadow-md transition-all duration-200 active:scale-[0.99] card-interactive p-3 lg:p-4 flex items-center gap-3 h-full">
              <div className="w-10 h-10 lg:w-11 lg:h-11 rounded-xl bg-amber-500/10 flex items-center justify-center shrink-0">
                <Briefcase className="h-5 w-5 text-amber-700" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[12px] lg:text-sm font-semibold leading-snug line-clamp-1">{job.job_title}</p>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  {job.location && (
                    <span className="text-[10px] lg:text-[11px] text-muted-foreground flex items-center gap-0.5">
                      <MapPin className="h-2.5 w-2.5" />{job.location}
                    </span>
                  )}
                  {job.job_type && (
                    <Badge variant="secondary" className="text-[8px] lg:text-[10px] px-1.5 py-0 h-4 font-medium">
                      {formatJobType(job.job_type)}
                    </Badge>
                  )}
                </div>
                {job.application_deadline && (
                  <div className="flex items-center gap-1 mt-1">
                    <Clock className="h-2.5 w-2.5 text-muted-foreground" />
                    <span className={`text-[9px] lg:text-[11px] font-medium ${isDeadlineSoon(job.application_deadline) ? 'text-destructive' : 'text-muted-foreground'}`}>
                      {isDeadlineSoon(job.application_deadline) ? '⚠️ ' : ''}
                      Deadline: {formatDistanceToNow(new Date(job.application_deadline), { addSuffix: true })}
                    </span>
                  </div>
                )}
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />
            </div>
          </Link>
        ))}
        {jobs.length > 3 && (
          <Link
            to="/jobs"
            className="block text-center text-xs lg:text-sm font-semibold text-primary hover:underline py-2 lg:col-span-3"
          >
            View More ({jobs.length - 3} more)
          </Link>
        )}
      </div>
    </section>
  );
};

export default RecentJobsSection;
