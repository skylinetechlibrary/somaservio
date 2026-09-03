import { useEffect, useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import { isShareType } from "@/lib/share/registry";
import { resolveShareMetadata } from "@/lib/share/shareContent";
import Seo from "@/components/seo/Seo";

/** /s/:type/:id — resolves a universal share link to its canonical page. */
const ShareRedirect = () => {
  const { type = "", id = "" } = useParams();
  const [path, setPath] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!isShareType(type) || !id) {
        setMissing(true);
        return;
      }
      const meta = await resolveShareMetadata(type, id);
      if (cancelled) return;
      if (meta) setPath(meta.path);
      else setMissing(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [type, id]);

  if (path) return <Navigate to={path} replace />;

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-2 p-6 text-center">
      <Seo title="Shared content — SOMA KONNECT" description="Open shared content on SOMA KONNECT." />
      <p className="text-sm text-muted-foreground">
        {missing ? "This content is unavailable or private." : "Opening shared content…"}
      </p>
    </div>
  );
};

export default ShareRedirect;
