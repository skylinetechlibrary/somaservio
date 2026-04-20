import { cn } from "@/lib/utils";
import { ReactNode } from "react";

/**
 * PageContainer
 * ------------------------------------------------------------------
 * Global desktop layout primitive.
 *
 * - On mobile (< lg) it is a no-op pass-through wrapper, so existing
 *   mobile layouts are NEVER affected.
 * - On `lg` and above it centers content and applies a consistent
 *   max-width + horizontal padding so every page feels like part of
 *   one cohesive system instead of stretched edge-to-edge content.
 *
 * Use this at the root of every page (inside the existing
 * <div className="min-h-screen ...">) by wrapping the page body.
 */

type Size = "sm" | "md" | "lg" | "xl" | "full";

const sizeMap: Record<Size, string> = {
  sm: "lg:max-w-3xl",     // ~768px  – focused reading (AI Tutor chat, Profile)
  md: "lg:max-w-5xl",     // ~1024px – standard content pages
  lg: "lg:max-w-6xl",     // ~1152px – grids, listings (Library, Schools, Jobs)
  xl: "lg:max-w-7xl",     // ~1280px – dense dashboards, marketplaces
  full: "lg:max-w-[1440px]", // wide marketing / hero pages
};

interface PageContainerProps {
  children: ReactNode;
  className?: string;
  size?: Size;
  /** Disable horizontal padding on lg+ (rare — useful for full-bleed sections) */
  noPadding?: boolean;
}

const PageContainer = ({
  children,
  className,
  size = "lg",
  noPadding = false,
}: PageContainerProps) => {
  return (
    <div
      className={cn(
        // Mobile: pass-through, do not interfere.
        // Desktop: center + max-width + comfortable side gutters.
        "lg:mx-auto",
        sizeMap[size],
        !noPadding && "lg:px-8 xl:px-10",
        className,
      )}
    >
      {children}
    </div>
  );
};

export default PageContainer;
