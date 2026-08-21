/**
 * Centralised SEO helpers for SOMA KONNECT.
 *
 * The production canonical origin is the platform's own domain — never a
 * preview, staging, sandbox or localhost host. Every externally consumed URL
 * (canonical, og:url, og:image, twitter:image, JSON-LD, sitemap) must be an
 * absolute HTTPS URL built through `absoluteUrl`.
 */
import { getSiteUrl } from "@/lib/site-url";

export const SITE_NAME = "SOMA KONNECT";
export const SITE_LOCALE = "en_UG";
export const DEFAULT_OG_IMAGE = "/og-image.png";

/** Production canonical origin, e.g. https://somakonnect.com */
export const canonicalOrigin = (): string => getSiteUrl();

/** Turns a path or possibly-relative URL into an absolute HTTPS production URL. */
export const absoluteUrl = (pathOrUrl?: string | null): string | undefined => {
  if (!pathOrUrl) return undefined;
  const value = String(pathOrUrl).trim();
  if (!value) return undefined;
  if (/^https?:\/\//i.test(value)) return value.replace(/^http:\/\//i, "https://");
  if (value.startsWith("//")) return `https:${value}`;
  return `${canonicalOrigin()}/${value.replace(/^\/+/, "")}`;
};

/** `Page Title | SOMA KONNECT`, trimmed to a search-friendly length. */
export const buildTitle = (title?: string | null): string => {
  const base = (title ?? "").trim();
  if (!base) return `${SITE_NAME} — Educational Platform for Schools, Teachers & Learners`;
  if (base.toLowerCase().includes(SITE_NAME.toLowerCase())) return base;
  return `${base} | ${SITE_NAME}`;
};

/** Normalises a description: single line, no keyword stuffing, <= 160 chars. */
export const buildDescription = (description?: string | null, fallback?: string): string => {
  const raw = (description ?? "").replace(/\s+/g, " ").trim() || fallback || "";
  if (raw.length <= 160) return raw;
  return `${raw.slice(0, 157).trimEnd()}…`;
};

export const organizationJsonLd = () => ({
  "@context": "https://schema.org",
  "@type": "Organization",
  name: SITE_NAME,
  url: canonicalOrigin(),
  logo: absoluteUrl("/icon-512.png"),
  description:
    "SOMA KONNECT connects schools, teachers and learners with curriculum-aligned educational resources, video lessons and live classes.",
});

export const websiteJsonLd = () => ({
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: SITE_NAME,
  url: canonicalOrigin(),
  potentialAction: {
    "@type": "SearchAction",
    target: {
      "@type": "EntryPoint",
      urlTemplate: `${canonicalOrigin()}/library?search={search_term_string}`,
    },
    "query-input": "required name=search_term_string",
  },
});

export const breadcrumbJsonLd = (items: Array<{ name: string; path: string }>) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map((item, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: item.name,
    item: absoluteUrl(item.path),
  })),
});

/** Schema.org EducationalOrganization for an approved, public school. */
export const schoolJsonLd = (school: {
  name: string;
  slug: string;
  description?: string | null;
  about?: string | null;
  logo_url?: string | null;
  cover_image_url?: string | null;
  district?: string | null;
  address?: string | null;
  website?: string | null;
  countryName?: string | null;
}) => {
  const url = absoluteUrl(`/schools/${school.slug}`);
  const image = absoluteUrl(school.logo_url || school.cover_image_url);
  const sameAs = school.website ? [school.website] : undefined;

  return {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    name: school.name,
    url,
    ...(image ? { logo: image, image } : {}),
    ...(school.description || school.about
      ? { description: buildDescription(school.description || school.about) }
      : {}),
    ...(school.district || school.address || school.countryName
      ? {
          address: {
            "@type": "PostalAddress",
            ...(school.address ? { streetAddress: school.address } : {}),
            ...(school.district ? { addressLocality: school.district } : {}),
            ...(school.countryName ? { addressCountry: school.countryName } : {}),
          },
        }
      : {}),
    ...(sameAs ? { sameAs } : {}),
  };
};

/** Schema.org VideoObject for a public video. */
export const videoJsonLd = (video: {
  title: string;
  description?: string | null;
  thumbnail_url?: string | null;
  published_at?: string | null;
  created_at?: string | null;
  duration_seconds?: number | null;
  url: string;
  uploaderName?: string | null;
}) => ({
  "@context": "https://schema.org",
  "@type": "VideoObject",
  name: video.title,
  ...(video.description ? { description: buildDescription(video.description) } : {}),
  ...(video.thumbnail_url ? { thumbnailUrl: absoluteUrl(video.thumbnail_url) } : {}),
  uploadDate: video.published_at || video.created_at || undefined,
  ...(video.duration_seconds
    ? { duration: `PT${Math.round(video.duration_seconds)}S` }
    : {}),
  url: absoluteUrl(video.url),
  ...(video.uploaderName
    ? { author: { "@type": "Person", name: video.uploaderName } }
    : {}),
});
