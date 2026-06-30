import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { X, RotateCcw, Pause, Play } from "lucide-react";
import { formatBytes, formatEta, type UploadProgress } from "@/lib/r2-upload";

export type UploadStatus = "idle" | "uploading" | "paused" | "processing" | "completing" | "ready" | "failed" | "cancelled";

export function R2UploadProgress({ p, status, onCancel, onRetry, onPause, onResume, resumable }: {
  p: UploadProgress | null;
  status: UploadStatus;
  onCancel?: () => void;
  onRetry?: () => void;
  onPause?: () => void;
  onResume?: () => void;
  resumable?: boolean;
}) {
  if (!p && status === "idle") return null;
  const indeterminate = status === "completing" || status === "processing";
  return (
    <div className="rounded-lg border bg-card p-4 space-y-2">
      <div className="flex items-center justify-between text-sm">
        <div className="font-medium capitalize">{status}</div>
        <div className="flex items-center gap-2">
          {resumable && status === "uploading" && onPause && (
            <Button variant="ghost" size="sm" onClick={onPause}><Pause className="h-4 w-4 mr-1" />Pause</Button>
          )}
          {resumable && status === "paused" && onResume && (
            <Button variant="ghost" size="sm" onClick={onResume}><Play className="h-4 w-4 mr-1" />Resume</Button>
          )}
          {(status === "uploading" || status === "paused") && onCancel && (
            <Button variant="ghost" size="sm" onClick={onCancel}><X className="h-4 w-4 mr-1" />Cancel</Button>
          )}
          {(status === "failed" || status === "cancelled") && onRetry && (
            <Button variant="outline" size="sm" onClick={onRetry}><RotateCcw className="h-4 w-4 mr-1" />Retry</Button>
          )}
        </div>
      </div>
      <Progress value={p?.percent ?? (indeterminate ? 95 : status === "ready" ? 100 : 0)} className="h-2" />
      {p && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
          <span>{(p.percent).toFixed(1)}%</span>
          <span>{formatBytes(p.loaded)} / {formatBytes(p.total)}</span>
          {status === "uploading" && <><span>{formatBytes(p.speedBps)}/s</span><span>ETA {formatEta(p.etaSec)}</span></>}
          {status === "paused" && <span className="text-amber-500">Paused — progress saved, safe to close tab</span>}
        </div>
      )}
    </div>
  );
}
