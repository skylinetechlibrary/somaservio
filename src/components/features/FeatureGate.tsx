import { ReactNode } from "react";
import { Link } from "react-router-dom";
import { PackageOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import Seo from "@/components/seo/Seo";
import { useFeatureEnabled } from "@/hooks/usePlatformFeatures";

interface FeatureGateProps {
  /** Platform feature key, e.g. "courses". */
  feature: string;
  /** Friendly module name used in the unavailable message. */
  name?: string;
  children: ReactNode;
}

export const FeatureUnavailable = ({ name = "This feature" }: { name?: string }) => (
  <div className="flex min-h-screen items-center justify-center bg-background px-4">
    <Seo title={`${name} unavailable`} noindex />
    <div className="max-w-md rounded-2xl border border-dashed p-10 text-center">
      <PackageOpen className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
      <h1 className="mb-1 text-lg font-semibold">{name} are currently unavailable</h1>
      <p className="mb-5 text-sm text-muted-foreground">
        {name} are currently unavailable. Please check back later.
      </p>
      <Button asChild size="sm"><Link to="/">Back to Home</Link></Button>
    </div>
  </div>
);

/** Blocks a whole route when the platform feature is switched off by SOMA Admin. */
const FeatureGate = ({ feature, name = "This feature", children }: FeatureGateProps) => {
  const { enabled, loading } = useFeatureEnabled(feature);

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

export default FeatureGate;
