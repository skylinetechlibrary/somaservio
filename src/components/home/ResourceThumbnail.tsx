import React from "react";
import { BookOpen, FileText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import OptimizedImage from "@/components/OptimizedImage";
import { getOptimizedImageUrl } from "@/lib/image-utils";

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

  return (
    <div className={`${className} bg-muted flex items-center justify-center relative overflow-hidden`}>
      {thumbnailUrl ? (
        <OptimizedImage
          src={getOptimizedImageUrl(thumbnailUrl, { width: 320, quality: 70 })}
          alt=""
          className="w-full h-full object-cover object-top"
        />
      ) : isPdf ? (
        <FileText className="h-7 w-7 text-muted-foreground/40" />
      ) : (
        <BookOpen className="h-7 w-7 text-muted-foreground/30" />
      )}
    </div>
  );
};

export default React.memo(ResourceThumbnail);
