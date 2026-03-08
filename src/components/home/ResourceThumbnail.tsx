import React, { useMemo } from "react";
import { BookOpen } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import PdfThumbnail from "@/components/library/PdfThumbnail";

interface ResourceThumbnailProps {
  filePath?: string;
  fileType?: string;
  thumbnailPath?: string;
  className?: string;
}

const ResourceThumbnail: React.FC<ResourceThumbnailProps> = ({
  filePath,
  fileType,
  thumbnailPath,
  className = "h-20",
}) => {
  const isPdf = (fileType || filePath || "").toLowerCase().includes("pdf");

  const thumbnailUrl = thumbnailPath
    ? supabase.storage.from("thumbnails").getPublicUrl(thumbnailPath).data.publicUrl
    : null;

  const pdfUrl = useMemo(() => {
    if (isPdf && filePath) {
      return supabase.storage.from("library-resources").getPublicUrl(filePath).data.publicUrl;
    }
    return null;
  }, [isPdf, filePath]);

  return (
    <div className={`${className} bg-muted flex items-center justify-center relative overflow-hidden`}>
      {thumbnailUrl ? (
        <img src={thumbnailUrl} alt="" className="w-full h-full object-cover object-top" loading="lazy" />
      ) : pdfUrl ? (
        <div className="w-full h-full overflow-hidden">
          <PdfThumbnail url={pdfUrl} className="w-full" />
        </div>
      ) : (
        <BookOpen className="h-7 w-7 text-muted-foreground/30" />
      )}
    </div>
  );
};

export default React.memo(ResourceThumbnail);
