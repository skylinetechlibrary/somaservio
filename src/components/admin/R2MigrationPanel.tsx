import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Play, RefreshCw, CheckCircle2, XCircle } from "lucide-react";

interface ReportRow { bucket: string; total: number; migrated: number; skipped: number; failed: number; }

export default function R2MigrationPanel() {
  const { toast } = useToast();
  const [running, setRunning] = useState(false);
  const [autoLoop, setAutoLoop] = useState(false);
  const [report, setReport] = useState<ReportRow[]>([]);
  const [counts, setCounts] = useState({ done: 0, failed: 0, pending: 0 });
  const [lastBatch, setLastBatch] = useState<{ processed: number; done: boolean } | null>(null);

  const refreshCounts = async () => {
    const [done, failed] = await Promise.all([
      supabase.from("r2_migration_log").select("id", { count: "exact", head: true }).eq("status", "done"),
      supabase.from("r2_migration_log").select("id", { count: "exact", head: true }).eq("status", "failed"),
    ]);
    setCounts((c) => ({ ...c, done: done.count ?? 0, failed: failed.count ?? 0 }));
  };

  useEffect(() => { refreshCounts(); }, []);

  const runBatch = async (dryRun = false) => {
    setRunning(true);
    try {
      const { data, error } = await supabase.functions.invoke("migrate-storage-to-r2", {
        body: { batchSize: 25, dryRun },
      });
      if (error) throw error;
      setReport(data.report ?? []);
      setLastBatch({ processed: data.processed ?? 0, done: data.done ?? false });
      await refreshCounts();
      if (!dryRun && !data.done && autoLoop) {
        setTimeout(() => runBatch(false), 500);
        return;
      }
      toast({ title: dryRun ? "Dry run complete" : "Batch complete", description: `Processed ${data.processed} files this run.` });
    } catch (e: any) {
      toast({ title: "Migration failed", description: e.message ?? String(e), variant: "destructive" });
      setAutoLoop(false);
    } finally {
      setRunning(false);
    }
  };

  const total = report.reduce((s, r) => s + r.total, 0);
  const migrated = report.reduce((s, r) => s + r.migrated, 0);
  const skipped = report.reduce((s, r) => s + r.skipped, 0);
  const failed = report.reduce((s, r) => s + r.failed, 0);
  const pct = total ? Math.round(((migrated + skipped) / total) * 100) : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Storage Migration — Supabase → Cloudflare R2</CardTitle>
        <CardDescription>
          One-time copy of every Supabase Storage object into the <code>somakonnectfiles</code> R2 bucket.
          Safe to run multiple times — already-migrated files are skipped. Original Supabase files are not deleted.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => runBatch(false)} disabled={running}>
            {running ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Play className="mr-2 h-4 w-4" />}
            Run batch (25)
          </Button>
          <Button variant="secondary" onClick={() => { setAutoLoop(true); runBatch(false); }} disabled={running || autoLoop}>
            {autoLoop ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Play className="mr-2 h-4 w-4" />}
            Run until done
          </Button>
          {autoLoop && <Button variant="outline" onClick={() => setAutoLoop(false)}>Stop auto-loop</Button>}
          <Button variant="ghost" onClick={() => runBatch(true)} disabled={running}>Dry run</Button>
          <Button variant="ghost" onClick={refreshCounts} disabled={running}><RefreshCw className="mr-2 h-4 w-4" />Refresh</Button>
          <Button
            variant="outline"
            onClick={async () => {
              try {
                const { data, error } = await supabase.functions.invoke("r2-set-cors", { body: {} });
                if (error) throw error;
                if ((data as any)?.error) throw new Error((data as any).error);
                toast({ title: "R2 CORS applied", description: "Browser uploads to R2 are now allowed." });
              } catch (e: any) {
                toast({ title: "Failed to apply R2 CORS", description: e.message ?? String(e), variant: "destructive" });
              }
            }}
          >
            Apply R2 bucket CORS
          </Button>
        </div>

        <div className="flex gap-3 flex-wrap text-sm">
          <Badge variant="default" className="gap-1"><CheckCircle2 className="h-3 w-3" />Done: {counts.done}</Badge>
          {counts.failed > 0 && <Badge variant="destructive" className="gap-1"><XCircle className="h-3 w-3" />Failed: {counts.failed}</Badge>}
          {lastBatch && (
            <Badge variant="secondary">Last batch: {lastBatch.processed} files {lastBatch.done ? "(finished)" : "(more remaining)"}</Badge>
          )}
        </div>

        {report.length > 0 && (
          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span>Latest batch progress</span><span>{pct}%</span>
              </div>
              <Progress value={pct} />
            </div>
            <div className="border rounded-md overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted">
                  <tr><th className="text-left p-2">Bucket</th><th className="text-right p-2">Total</th><th className="text-right p-2">Migrated</th><th className="text-right p-2">Skipped</th><th className="text-right p-2">Failed</th></tr>
                </thead>
                <tbody>
                  {report.map((r) => (
                    <tr key={r.bucket} className="border-t">
                      <td className="p-2 font-mono text-xs">{r.bucket}</td>
                      <td className="p-2 text-right">{r.total}</td>
                      <td className="p-2 text-right text-green-600">{r.migrated}</td>
                      <td className="p-2 text-right text-muted-foreground">{r.skipped}</td>
                      <td className="p-2 text-right text-destructive">{r.failed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
