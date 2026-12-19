import { ToggleLeft } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/hooks/use-toast";
import { usePlatformFeatures, useSetPlatformFeature } from "@/hooks/usePlatformFeatures";
import { isFeatureEnabled } from "@/lib/platform-features";

/**
 * SOMA Admin → Platform Features.
 * Central ON/OFF switches for whole modules. Turning a module off only hides and
 * blocks it — no records are ever deleted.
 */
export const PlatformFeaturesManager = () => {
  const { data: features = [], isLoading } = usePlatformFeatures();
  const setFeature = useSetPlatformFeature();

  const toggle = (key: string, label: string, enabled: boolean) => {
    setFeature.mutate(
      { key, enabled },
      {
        onSuccess: () =>
          toast({
            title: `${label} ${enabled ? "activated" : "deactivated"}`,
            description: enabled
              ? "The module is now available across the platform."
              : "The module is hidden and blocked. All existing data remains stored safely.",
          }),
        onError: (e: any) => toast({ title: "Could not update", description: e.message, variant: "destructive" }),
      },
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <ToggleLeft className="h-5 w-5 text-primary" /> Platform Features
        </CardTitle>
        <CardDescription>
          Activate or deactivate entire modules platform-wide. Deactivating hides and blocks a module
          everywhere (navigation, pages, creation and purchases) without deleting any data.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <Skeleton className="h-16 w-full rounded-xl" />
        ) : features.length === 0 ? (
          <p className="text-sm text-muted-foreground">No platform features configured.</p>
        ) : (
          features.map((f) => {
            const effectivelyEnabled = isFeatureEnabled(features, f.key);
            const pausedBy = f.depends_on?.find((key) => !isFeatureEnabled(features, key));
            const parentLabel = features.find((feature) => feature.key === pausedBy)?.label || pausedBy;
            return (
            <div key={f.key} className="flex items-center justify-between gap-4 rounded-xl border p-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold">{f.label || f.key}</p>
                  <Badge variant={effectivelyEnabled ? "default" : "secondary"} className="text-[10px]">
                    {effectivelyEnabled ? "ON" : f.enabled ? "PAUSED" : "OFF"}
                  </Badge>
                </div>
                {f.description && <p className="mt-0.5 text-xs text-muted-foreground">{f.description}</p>}
                {pausedBy && <p className="mt-1 text-xs text-muted-foreground">Unavailable while {parentLabel} is off. Its own ON setting is preserved.</p>}
              </div>
              <Switch
                checked={f.enabled}
                disabled={setFeature.isPending}
                onCheckedChange={(v) => toggle(f.key, f.label || f.key, v)}
                aria-label={`Toggle ${f.label || f.key}`}
              />
            </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
};

export default PlatformFeaturesManager;
