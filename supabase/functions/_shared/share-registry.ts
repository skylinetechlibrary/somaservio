// SOMA KONNECT — server-side mirror of the universal share registry.
// Adding a content type here keeps crawler previews in sync with the app.

export const SITE_URL = "https://somakonnect.com";
export const SITE_NAME = "SOMA KONNECT";

export interface ShareTypeConfig {
  label: string;
  table: string;
  select: string;
  path: (row: any) => string;
  title: (row: any) => string;
  description: (row: any) => string;
  image?: (row: any, publicMedia: (bucket: string, path: string) => string) => string | undefined;
}

const clean = (v?: string | null) => (v ? String(v).replace(/\s+/g, " ").trim() : "");
const join = (...p: (string | null | undefined)[]) =>
  p.map(clean).filter(Boolean).join(" • ");

export const SHARE_REGISTRY: Record<string, ShareTypeConfig> = {
  video: {
    label: "Video",
    table: "videos",
    select: "id,title,description,thumbnail_url,subject,class,level",
    path: (r) => `/videos?v=${r.id}`,
    title: (r) => clean(r.title) || "Video",
    description: (r) => clean(r.description) || join(r.class || r.level, r.subject) || "Watch on SOMA KONNECT.",
    image: (r) => r.thumbnail_url || undefined,
  },
  resource: {
    label: "Resource",
    table: "resources",
    select: "id,title,description,thumbnail_path,subject,class_level,term",
    path: (r) => `/library?resource=${r.id}`,
    title: (r) => clean(r.title) || "Learning resource",
    description: (r) =>
      clean(r.description) || join(r.class_level, r.subject, r.term) || "Download on SOMA KONNECT.",
    image: (r, pub) => (r.thumbnail_path ? pub("thumbnails", r.thumbnail_path) : undefined),
  },
  course: {
    label: "Course",
    table: "courses",
    select: "id,title,subtitle,description,cover_url",
    path: (r) => `/courses/${r.id}`,
    title: (r) => clean(r.title) || "Course",
    description: (r) => clean(r.subtitle) || clean(r.description) || "Enrol on SOMA KONNECT.",
    image: (r) => r.cover_url || undefined,
  },
  job: {
    label: "Job",
    table: "jobs",
    select: "id,job_title,job_description,location,job_type,thumbnail_url,application_deadline",
    path: (r) => `/jobs?job=${r.id}`,
    title: (r) => clean(r.job_title) || "Job opportunity",
    description: (r) => {
      const d = clean(r.job_description);
      const short = d.length > 120 ? d.slice(0, 119).trimEnd() + "…" : d;
      const dl = r.application_deadline
        ? `Deadline: ${new Date(r.application_deadline).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
        : "";
      return [clean(r.location) && `📍 ${clean(r.location)}`, dl && `📅 ${dl}`, short].filter(Boolean).join(" · ") || "See this opportunity on SOMA KONNECT.";
    },
    image: (r) =>
      r.thumbnail_url && /^https?:\/\//i.test(r.thumbnail_url) ? r.thumbnail_url : undefined,
  },
  school: {
    label: "School",
    table: "schools",
    select: "id,slug,name,motto,description,about,logo_url,cover_image_url,district,status",
    path: (r) => `/schools/${r.slug || r.id}`,
    title: (r) => clean(r.name) || "School",
    description: (r) => clean(r.motto) || clean(r.description) || clean(r.about) || "Discover this school.",
    image: (r) => r.cover_image_url || r.logo_url || undefined,
  },
  profile: {
    label: "Profile",
    table: "profiles",
    select: "id,first_name,last_name,bio,avatar_url,school_or_workplace",
    path: (r) => `/profile/${r.id}`,
    title: (r) => clean(`${r.first_name ?? ""} ${r.last_name ?? ""}`) || "SOMA KONNECT member",
    description: (r) => clean(r.bio) || clean(r.school_or_workplace) || "View this profile.",
    image: (r) => r.avatar_url || undefined,
  },
  anthem: {
    label: "Anthem",
    table: "anthems",
    select: "id,title,cover_url,region,tribe_or_kingdom,language",
    path: (r) => `/anthems?id=${r.id}`,
    title: (r) => clean(r.title) || "Anthem",
    description: (r) => join(r.tribe_or_kingdom, r.region, r.language) || "Listen on SOMA KONNECT.",
    image: (r) => r.cover_url || undefined,
  },
  exam: {
    label: "Exam",
    table: "exams",
    select: "id,title,description,thumbnail_path,subject,class,level",
    path: (r) => `/exams?exam=${r.id}`,
    title: (r) => clean(r.title) || "Exam",
    description: (r) => clean(r.description) || join(r.class || r.level, r.subject) || "Exam on SOMA KONNECT.",
    image: (r, pub) => (r.thumbnail_path ? pub("exam-thumbnails", r.thumbnail_path) : undefined),
  },
  live: {
    label: "Live lesson",
    table: "live_sessions",
    select: "id,title,subject,class_level",
    path: (r) => `/join-live/${r.id}`,
    title: (r) => clean(r.title) || "Live lesson",
    description: (r) => join(r.class_level, r.subject) || "Join this live lesson on SOMA KONNECT.",
  },
  service: {
    label: "Service",
    table: "provider_services",
    select: "id,name,description,images,category_label",
    path: (r) => `/services/product/${r.id}`,
    title: (r) => clean(r.name) || "Service",
    description: (r) => clean(r.description) || "See this listing on SOMA KONNECT.",
    image: (r) => (Array.isArray(r.images) && r.images.length ? String(r.images[0]) : undefined),
  },
  provider: {
    label: "Service provider",
    table: "service_providers",
    select: "id,slug,business_name,description,logo_url,cover_image_url",
    path: (r) => `/services/${r.slug || r.id}`,
    title: (r) => clean(r.business_name) || "Service provider",
    description: (r) => clean(r.description) || "Discover this provider on SOMA KONNECT.",
    image: (r) => r.cover_image_url || r.logo_url || undefined,
  },
  update: {
    label: "School update",
    table: "school_updates",
    select: "id,title,content,image_url,image_path,schools(slug)",
    path: (r) => `/schools/${r.schools?.slug ?? ""}?tab=updates&update=${r.id}`,
    title: (r) => clean(r.title) || "School update",
    description: (r) => clean(r.content) || "Read this update on SOMA KONNECT.",
    image: (r, pub) => r.image_url || (r.image_path ? pub("school-media", r.image_path) : undefined),
  },
  media: {
    label: "School media",
    table: "school_media",
    select: "id,title,description,url,image_path,cover_url,schools(slug)",
    path: (r) => `/schools/${r.schools?.slug ?? ""}?tab=media&item=${r.id}`,
    title: (r) => clean(r.title) || "School media",
    description: (r) => clean(r.description) || "View this media on SOMA KONNECT.",
    image: (r, pub) => r.cover_url || r.url || (r.image_path ? pub("school-media", r.image_path) : undefined),
  },
};
