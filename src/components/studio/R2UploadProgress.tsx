import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { X, RotateCcw } from "lucide-react";
import { formatBytes, formatEta, type UploadProgress } from "@/lib/r2-upload";

export function R2UploadProgress({ p, onCancel, onRetry, status }: {
  p: UploadProgress | null;
  status: "idle" | "uploading" | "processing" | "ready" | "failed";
  onCancel?: () => void;
  onRetry?: () => void;
}) {
  if (!p && status === "idle") return null;
  return (
    <div className="rounded-lg border bg-card p-4 space-y-2">
      <div className="flex items-center justify-between text-sm">
        <div className="font-medium capitalize">{status}</div>
        <div className="flex items-center gap-2">
          {status === "uploading" && onCancel && (
            <Button variant="ghost" size="sm" onClick={onCancel}><X className="h-4 w-4 mr-1" />Cancel</Button>
          )}
          {status === "failed" && onRetry && (
            <Button variant="outline" size="sm" onClick={onRetry}><RotateCcw className="h-4 w-4 mr-1" />Retry</Button>
          )}
        </div>
      </div>
      <Progress value={p?.percent ?? (status === "processing" ? 95 : status === "ready" ? 100 : 0)} className="h-2" />
      {p && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
          <span>{(p.percent).toFixed(1)}%</span>
          <span>{formatBytes(p.loaded)} / {formatBytes(p.total)}</span>
          <span>{formatBytes(p.speedBps)}/s</span>
          <span>ETA {formatEta(p.etaSec)}</span>
        </div>
      )}
    </div>
  );
}
