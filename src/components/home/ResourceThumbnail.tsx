import React, { useMemo } from "react";
import { BookOpen } from "lucide-react";
import PdfThumbnail from "@/components/library/PdfThumbnail";
import OptimizedImage from "@/components/OptimizedImage";
import { getOptimizedImageUrl } from "@/lib/image-utils";
import { useR2Url } from "@/hooks/useR2Url";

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

  const thumbnailUrl = useR2Url("thumbnails", thumbnailPath || null);
  const pdfUrl = useR2Url("library-resources", isPdf ? (filePath || null) : null);

  const optimizedThumb = useMemo(
    () => (thumbnailUrl ? getOptimizedImageUrl(thumbnailUrl, { width: 320, quality: 70 }) : ""),
    [thumbnailUrl],
  );

  return (
    <div className={`${className} bg-muted flex items-center justify-center relative overflow-hidden`}>
      {thumbnailUrl ? (
        <OptimizedImage
          src={optimizedThumb}
          alt=""
          className="w-full h-full object-cover object-top"
        />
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
