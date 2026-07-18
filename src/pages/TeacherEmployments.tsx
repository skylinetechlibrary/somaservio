import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Briefcase, School as SchoolIcon } from "lucide-react";
import Navigation from "@/components/Navigation";
import { UserMenu } from "@/components/UserMenu";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";

interface EmploymentRow {
  id: string;
  school_id: string;
  status: "active" | "ended" | "suspended";
  role: string | null;
  subjects: string[] | null;
  started_at: string | null;
  ended_at: string | null;
  ended_reason: string | null;
  schools: { id: string; name: string; slug: string | null; logo_url: string | null } | null;
}

const StatusBadge = ({ status }: { status: EmploymentRow["status"] }) => {
  const map: Record<string, { label: string; cls: string }> = {
    active: { label: "Current", cls: "bg-emerald-500/10 text-emerald-700 border-emerald-500/30" },
    ended: { label: "Previous", cls: "bg-muted text-muted-foreground border-border" },
    suspended: { label: "Suspended", cls: "bg-amber-500/10 text-amber-700 border-amber-500/30" },
  };
  const c = map[status] ?? map.ended;
  return <Badge variant="outline" className={c.cls}>{c.label}</Badge>;
};

export default function TeacherEmployments() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<EmploymentRow[]>([]);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { navigate("/auth"); return; }
      const { data, error } = await supabase
        .from("school_teacher_employments")
        .select("id,school_id,status,role,subjects,started_at,ended_at,ended_reason,schools:schools!school_teacher_employments_school_id_fkey(id,name,slug,logo_url)")
        .eq("user_id", user.id)
        .order("status", { ascending: true })
        .order("started_at", { ascending: false });
      if (error) toast.error(error.message);
      setRows((data as any as EmploymentRow[]) || []);
      setLoading(false);
    })();
  }, [navigate]);

  const active = rows.filter((r) => r.status === "active");
  const past = rows.filter((r) => r.status !== "active");

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0">
      <header className="sticky top-0 z-20 bg-background/95 backdrop-blur border-b border-border">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <h1 className="text-lg font-bold">My Schools</h1>
          </div>
          <UserMenu />
        </div>
      </header>

      <div className="container mx-auto px-4 py-6 max-w-4xl space-y-8">
        <section>
          <div className="flex items-center gap-2 mb-3">
            <Briefcase className="h-4 w-4 text-primary" />
            <h2 className="text-base font-semibold">Currently teaching at</h2>
            <span className="text-sm text-muted-foreground">({active.length})</span>
          </div>
          {loading ? (
            <Skeleton className="h-24 w-full" />
          ) : active.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                You are not currently employed at any school. Accept a school invitation to start teaching.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3">
              {active.map((r) => <EmploymentCard key={r.id} row={r} />)}
            </div>
          )}
        </section>

        <section>
          <div className="flex items-center gap-2 mb-3">
            <SchoolIcon className="h-4 w-4 text-muted-foreground" />
            <h2 className="text-base font-semibold">Employment history</h2>
            <span className="text-sm text-muted-foreground">({past.length})</span>
          </div>
          {loading ? (
            <Skeleton className="h-24 w-full" />
          ) : past.length === 0 ? (
            <p className="text-sm text-muted-foreground">No past employments yet.</p>
          ) : (
            <div className="grid gap-3">
              {past.map((r) => <EmploymentCard key={r.id} row={r} />)}
            </div>
          )}
        </section>
      </div>

      <Navigation />
    </div>
  );
}

function EmploymentCard({ row }: { row: EmploymentRow }) {
  const school = row.schools;
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            {school?.logo_url ? (
              <img src={school.logo_url} alt={school.name} className="h-11 w-11 rounded-md object-cover border border-border" />
            ) : (
              <div className="h-11 w-11 rounded-md bg-muted flex items-center justify-center">
                <SchoolIcon className="h-5 w-5 text-muted-foreground" />
              </div>
            )}
            <div>
              <CardTitle className="text-base leading-tight">
                {school ? (
                  <Link to={`/schools/${school.slug ?? school.id}`} className="hover:underline">{school.name}</Link>
                ) : "Unknown school"}
              </CardTitle>
              <div className="text-xs text-muted-foreground mt-0.5">
                {row.role ?? "Teacher"}
                {row.started_at && ` · Joined ${formatDistanceToNow(new Date(row.started_at), { addSuffix: true })}`}
              </div>
            </div>
          </div>
          <StatusBadge status={row.status} />
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        {row.subjects && row.subjects.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {row.subjects.map((s) => (
              <Badge key={s} variant="secondary" className="text-xs">{s}</Badge>
            ))}
          </div>
        )}
        {row.status !== "active" && row.ended_reason && (
          <p className="mt-2 text-xs text-muted-foreground">Ended: {row.ended_reason}</p>
        )}
      </CardContent>
    </Card>
  );
}
