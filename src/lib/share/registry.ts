import { r2PublicUrl, type R2Bucket } from "@/lib/r2";
import type { ShareContentType } from "./types";

/**
 * Central registry of every shareable content type on SOMA KONNECT.
 *
 * To make a new content type shareable, add one entry here — nothing else in
 * the sharing pipeline (dialog, buttons, crawler previews, analytics) changes.
 */
export interface ShareTypeConfig {
  label: string;
  /** Supabase table used when metadata isn't already loaded on the client. */
  table: string;
  select: string;
  /** Column used to look up the row (defaults to "id"). */
  idColumn?: string;
  path: (row: any) => string;
  title: (row: any) => string;
  description: (row: any) => string;
  subtitle?: (row: any) => string | undefined;
  image?: (row: any) => string | undefined;
  /** RPC used to increment a share counter, when the type has one. */
  shareCounter?: (row: any, id: string) => { fn: string; args: Record<string, unknown> } | null;
}

const publicMedia = (bucket: R2Bucket, path?: string | null, url?: string | null) => {
  if (url) return url;
  if (path) return r2PublicUrl(bucket, path);
  return undefined;
};

const clean = (v?: string | null) => (v ? String(v).replace(/\s+/g, " ").trim() : "");

const join = (...parts: (string | null | undefined)[]) =>
  parts.map((p) => clean(p)).filter(Boolean).join(" • ") || undefined;

export const SHARE_REGISTRY: Record<ShareContentType, ShareTypeConfig> = {
  video: {
    label: "Video",
    table: "videos",
    select: "id, title, description, thumbnail_url, subject, class, level",
    path: (r) => `/videos?v=${r.id}`,
    title: (r) => clean(r.title) || "Video on SOMA KONNECT",
    description: (r) => clean(r.description) || "Watch this lesson on SOMA KONNECT.",
    subtitle: (r) => join(r.class || r.level, r.subject),
    image: (r) => r.thumbnail_url || undefined,
  },
  resource: {
    label: "Resource",
    table: "resources",
    select: "id, title, description, thumbnail_path, subject, class_level, resource_type, term",
    path: (r) => `/library?resource=${r.id}`,
    title: (r) => clean(r.title) || "Learning resource",
    description: (r) => clean(r.description) || "Download this learning resource on SOMA KONNECT.",
    subtitle: (r) => join(r.class_level, r.subject, r.term),
    image: (r) => publicMedia("thumbnails", r.thumbnail_path),
    shareCounter: (_r, id) => ({ fn: "increment_resource_share", args: { _resource_id: id } }),
  },
  course: {
    label: "Course",
    table: "courses",
    select: "id, title, subtitle, description, cover_url, course_type, difficulty",
    path: (r) => `/courses/${r.id}`,
    title: (r) => clean(r.title) || "Course on SOMA KONNECT",
    description: (r) => clean(r.subtitle) || clean(r.description) || "Enrol in this course on SOMA KONNECT.",
    subtitle: (r) => join(r.course_type, r.difficulty),
    image: (r) => r.cover_url || undefined,
  },
  job: {
    label: "Job",
    table: "jobs",
    select: "id, job_title, job_description, location, job_type, subject, thumbnail_url",
    path: (r) => `/jobs?job=${r.id}`,
    title: (r) => clean(r.job_title) || "Job opportunity",
    description: (r) => clean(r.job_description) || "See this opportunity on SOMA KONNECT.",
    subtitle: (r) => join(r.location, r.job_type?.replace(/_/g, " ")),
    image: (r) => r.thumbnail_url || undefined,
  },
  school: {
    label: "School",
    table: "schools",
    select: "id, slug, name, motto, description, about, logo_url, cover_image_url, district, category",
    path: (r) => `/schools/${r.slug || r.id}`,
    title: (r) => clean(r.name) || "School on SOMA KONNECT",
    description: (r) => clean(r.motto) || clean(r.description) || clean(r.about) || "Discover this school on SOMA KONNECT.",
    subtitle: (r) => join(r.district, r.category),
    image: (r) => r.cover_image_url || r.logo_url || undefined,
    shareCounter: (_r, id) => ({ fn: "increment_school_share", args: { _school_id: id } }),
  },
  profile: {
    label: "Profile",
    table: "profiles",
    select: "id, first_name, last_name, bio, avatar_url, school_or_workplace, title_at_workplace",
    path: (r) => `/profile/${r.id}`,
    title: (r) => clean(`${r.first_name ?? ""} ${r.last_name ?? ""}`) || "SOMA KONNECT member",
    description: (r) => clean(r.bio) || "View this profile on SOMA KONNECT.",
    subtitle: (r) => join(r.title_at_workplace, r.school_or_workplace),
    image: (r) => r.avatar_url || undefined,
  },
  anthem: {
    label: "Anthem",
    table: "anthems",
    select: "id, title, cover_url, category, region, tribe_or_kingdom, language",
    path: (r) => `/anthems?id=${r.id}`,
    title: (r) => clean(r.title) || "Anthem on SOMA KONNECT",
    description: (r) => join(r.tribe_or_kingdom, r.region, r.language) || "Listen to this anthem on SOMA KONNECT.",
    subtitle: (r) => join(r.category, r.language),
    image: (r) => r.cover_url || undefined,
    shareCounter: (_r, id) => ({ fn: "increment_anthem_stat", args: { _anthem_id: id, _stat: "share" } }),
  },
  exam: {
    label: "Exam",
    table: "exams",
    select: "id, title, description, thumbnail_path, subject, class, level, exam_type",
    path: (r) => `/exams?exam=${r.id}`,
    title: (r) => clean(r.title) || "Exam on SOMA KONNECT",
    description: (r) => clean(r.description) || "Order this exam paper on SOMA KONNECT.",
    subtitle: (r) => join(r.class || r.level, r.subject),
    image: (r) => publicMedia("exam-thumbnails", r.thumbnail_path),
  },
  live: {
    label: "Live lesson",
    table: "live_sessions",
    select: "id, title, subject, class_level, is_active",
    path: (r) => `/join-live/${r.id}`,
    title: (r) => clean(r.title) || "Live lesson",
    description: (r) => (r.is_active ? "Join this live lesson now on SOMA KONNECT." : "Live lesson on SOMA KONNECT."),
    subtitle: (r) => join(r.class_level, r.subject),
  },
  service: {
    label: "Service",
    table: "provider_services",
    select: "id, name, description, images, category_label, pricing_label",
    path: (r) => `/services/product/${r.id}`,
    title: (r) => clean(r.name) || "Service on SOMA KONNECT",
    description: (r) => clean(r.description) || "See this listing on SOMA KONNECT.",
    subtitle: (r) => join(r.category_label, r.pricing_label),
    image: (r) => (Array.isArray(r.images) && r.images.length ? String(r.images[0]) : undefined),
  },
  provider: {
    label: "Service provider",
    table: "service_providers",
    select: "id, slug, business_name, description, logo_url, cover_image_url, district",
    path: (r) => `/services/${r.slug || r.id}`,
    title: (r) => clean(r.business_name) || "Service provider",
    description: (r) => clean(r.description) || "Discover this provider on SOMA KONNECT.",
    subtitle: (r) => join(r.district),
    image: (r) => r.cover_image_url || r.logo_url || undefined,
  },
  update: {
    label: "School update",
    table: "school_updates",
    select: "id, title, content, image_url, image_path, update_type, schools(slug)",
    path: (r) => `/schools/${r.schools?.slug ?? ""}?tab=updates&update=${r.id}`,
    title: (r) => clean(r.title) || "School update",
    description: (r) => clean(r.content) || "Read this update on SOMA KONNECT.",
    subtitle: (r) => join(r.update_type),
    image: (r) => publicMedia("school-media", r.image_path, r.image_url),
  },
  media: {
    label: "School media",
    table: "school_media",
    select: "id, title, description, url, image_path, cover_url, media_type, schools(slug)",
    path: (r) => `/schools/${r.schools?.slug ?? ""}?tab=media&item=${r.id}`,
    title: (r) => clean(r.title) || "School media",
    description: (r) => clean(r.description) || "View this media on SOMA KONNECT.",
    subtitle: (r) => join(r.media_type),
    image: (r) => r.cover_url || publicMedia("school-media", r.image_path, r.url),
    shareCounter: (_r, id) => ({ fn: "increment_school_media_stat", args: { _media_id: id, _stat: "share" } }),
  },
};

export const isShareType = (value: string): value is ShareContentType =>
  Object.prototype.hasOwnProperty.call(SHARE_REGISTRY, value);
