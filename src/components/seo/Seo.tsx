import { Helmet } from "react-helmet-async";
import {
  DEFAULT_OG_IMAGE,
  SITE_LOCALE,
  SITE_NAME,
  absoluteUrl,
  buildDescription,
  buildTitle,
} from "@/lib/seo";

export interface SeoProps {
  /** Page title without the brand suffix (the suffix is added automatically). */
  title?: string;
  description?: string;
  /** Canonical path (e.g. "/schools/green-valley") or absolute production URL. */
  path?: string;
  /** Absolute or relative image; always emitted as an absolute HTTPS URL. */
  image?: string | null;
  type?: "website" | "article" | "profile" | "video.other";
  /** Private / non-indexable pages. */
  noindex?: boolean;
  publishedTime?: string | null;
  modifiedTime?: string | null;
  author?: string | null;
  /** One or more JSON-LD objects rendered as application/ld+json. */
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
  children?: React.ReactNode;
}

/**
 * Single entry point for per-page metadata across SOMA KONNECT.
 * Emits title, description, canonical, robots, Open Graph, Twitter and JSON-LD.
 */
const Seo = ({
  title,
  description,
  path,
  image,
  type = "website",
  noindex = false,
  publishedTime,
  modifiedTime,
  author,
  jsonLd,
  children,
}: SeoProps) => {
  const fullTitle = buildTitle(title);
  const desc = buildDescription(
    description,
    "SOMA KONNECT connects schools, teachers and learners with curriculum-aligned educational resources, video lessons and live classes.",
  );
  const canonical = absoluteUrl(path ?? (typeof window !== "undefined" ? window.location.pathname : "/"));
  const ogImage = absoluteUrl(image || DEFAULT_OG_IMAGE);
  const schemas = jsonLd ? (Array.isArray(jsonLd) ? jsonLd : [jsonLd]) : [];

  return (
    <Helmet prioritizeSeoTags>
      <title>{fullTitle}</title>
      <meta name="description" content={desc} />
      {author ? <meta name="author" content={author} /> : null}
      <meta
        name="robots"
        content={noindex ? "noindex, nofollow" : "index, follow, max-image-preview:large"}
      />
      {canonical ? <link rel="canonical" href={canonical} /> : null}

      <meta property="og:site_name" content={SITE_NAME} />
      <meta property="og:locale" content={SITE_LOCALE} />
      <meta property="og:type" content={type} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={desc} />
      {canonical ? <meta property="og:url" content={canonical} /> : null}
      {ogImage ? <meta property="og:image" content={ogImage} /> : null}
      {publishedTime ? <meta property="article:published_time" content={publishedTime} /> : null}
      {modifiedTime ? <meta property="article:modified_time" content={modifiedTime} /> : null}

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={desc} />
      {ogImage ? <meta name="twitter:image" content={ogImage} /> : null}
      {canonical ? <meta name="twitter:url" content={canonical} /> : null}

      {schemas.map((schema, index) => (
        <script type="application/ld+json" key={index}>
          {JSON.stringify(schema)}
        </script>
      ))}
      {children}
    </Helmet>
  );
};

export default Seo;
