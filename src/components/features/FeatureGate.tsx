import { ReactNode } from "react";
import { Link } from "react-router-dom";
import { PackageOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import Seo from "@/components/seo/Seo";
import { useFeatureEnabled, useFeaturesEnabled } from "@/hooks/usePlatformFeatures";

interface FeatureGateProps {
  feature: string | string[];
  name?: string;
  children: ReactNode;
}

export const FeatureUnavailable = ({ name = "This feature" }: { name?: string }) => (
  <div className="flex min-h-screen items-center justify-center bg-background px-4">
    <Seo title={`${name} unavailable`} noindex />
    <div className="max-w-md rounded-2xl border border-dashed p-10 text-center">
      <PackageOpen className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
      <h1 className="mb-1 text-lg font-semibold">{name} is currently unavailable</h1>
      <p className="mb-5 text-sm text-muted-foreground">
        Please check back later. Your existing records have not been deleted.
      </p>
      <Button asChild size="sm"><Link to="/">Back to Home</Link></Button>
    </div>
  </div>
);

/** Blocks direct route access, including dependent parent features. */
const FeatureGate = ({ feature, name = "This feature", children }: FeatureGateProps) => {
  const keys = Array.isArray(feature) ? feature : [feature];
  const { enabled, loading } = useFeaturesEnabled(keys);

  if (loading) {
    return (
      <div className="min-h-screen space-y-4 bg-background p-6">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!enabled) return <FeatureUnavailable name={name} />;
  return <>{children}</>;
};

/** Removes a card, shortcut, recommendation or action without changing its layout logic. */
export const FeatureSection = ({ feature, children }: Omit<FeatureGateProps, "name">) => {
  const keys = Array.isArray(feature) ? feature : [feature];
  const { enabled } = useFeaturesEnabled(keys);
  return enabled ? <>{children}</> : null;
};

export const FeatureAction = ({ feature, children }: { feature: string; children: ReactNode }) => {
  const { enabled } = useFeatureEnabled(feature);
  return enabled ? <>{children}</> : null;
};

export default FeatureGate;
