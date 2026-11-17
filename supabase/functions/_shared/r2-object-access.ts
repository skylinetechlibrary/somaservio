// @ts-nocheck
// Ownership-bound authorization for the generic R2 brokers (r2-presign and
// r2-multipart). Private message buckets have their own stricter rules in
// message-media.ts and never go through this module.
//
// Every non-message object key is bound to the account that first created it
// (public.r2_object_owners, server-only). Writes, multipart continuation and
// deletes require that binding — or control of the namespace the path lives
// in (the caller's own user id, a school they manage, their exam board,
// service listing, course or resource). Downloads from private buckets also
// accept any record the caller can already read under row-level security that
// points at the file.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { r2Head, type R2Config } from "./r2.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Buckets that hold files only some people may read. Other generic buckets
 * hold public display media (avatars, logos, covers, thumbnails, audio). */
const PRIVATE_READ_BUCKETS = new Set([
  "library-resources", "school-resources", "exam-files",
  "applications-cv", "applications-cover-letters",
]);

export interface AccessContext {
  admin: SupabaseClient; // service role — authorization lookups only
  user: SupabaseClient; // caller-scoped — subject to row-level security
  userId: string;
  bucket: string;
  path: string;
  cfg: R2Config;
  /** Project URL used to rebuild stored proxy URLs; defaults to SUPABASE_URL. */
  supabaseUrl?: string;
}

/** Reject traversal, empty segments, encoded or control characters. */
export function isSafeObjectPath(path: unknown): path is string {
  if (typeof path !== "string" || !path || path.length > 512) return false;
  if (/[%\\\x00-\x1f\x7f]/.test(path)) return false;
  return path.split("/").every((seg) => seg && seg !== "." && seg !== "..");
}

async function isPlatformAdmin(ctx: AccessContext): Promise<boolean> {
  const { data } = await ctx.admin.from("user_roles").select("role")
    .eq("user_id", ctx.userId).eq("role", "admin").limit(1);
  return (data ?? []).length > 0;
}

async function boundOwner(ctx: AccessContext): Promise<string | null> {
  const { data } = await ctx.admin.from("r2_object_owners").select("owner_id")
    .eq("bucket", ctx.bucket).eq("object_path", ctx.path).maybeSingle();
  return data?.owner_id ?? null;
}

function namespaceIds(path: string): string[] {
  return path.split("/").slice(0, 3)
    .map((seg) => seg.match(/^([0-9a-f-]{36})/i)?.[1] ?? "")
    .filter((id) => UUID.test(id));
}

/** Does the caller control the namespace this path lives in? */
async function controlsNamespace(ctx: AccessContext): Promise<boolean> {
  const segs = ctx.path.split("/");
  if (segs.slice(0, 3).includes(ctx.userId)) return true;
  for (const id of namespaceIds(ctx.path)) {
    if (id === ctx.userId) return true;
    const [school, board, provider, resource] = await Promise.all([
      ctx.admin.from("schools").select("owner_id").eq("id", id).maybeSingle(),
      ctx.admin.from("exam_boards").select("user_id").eq("id", id).maybeSingle(),
      ctx.admin.from("service_providers").select("user_id").eq("id", id).maybeSingle(),
      ctx.admin.from("resources").select("uploader_id, uploaded_by_user_id").eq("id", id).maybeSingle(),
    ]);
    if (school.data) {
      if (school.data.owner_id === ctx.userId) return true;
      const { data } = await ctx.user.rpc("can_manage_school", { _school_id: id });
      if (data === true) return true;
    }
    if (board.data?.user_id === ctx.userId) return true;
    if (provider.data?.user_id === ctx.userId) return true;
    if (resource.data && (resource.data.uploader_id === ctx.userId || resource.data.uploaded_by_user_id === ctx.userId)) return true;
    if (segs[0] === "courses") {
      const { data } = await ctx.user.rpc("can_manage_course", { _course_id: id });
      if (data === true) return true;
    }
  }
  // Legacy library files stored before ownership binding existed.
  if (ctx.bucket === "library-resources" || ctx.bucket === "thumbnails") {
    const col = ctx.bucket === "thumbnails" ? "thumbnail_path" : "file_path";
    const { data } = await ctx.admin.from("resources").select("id")
      .eq(col, ctx.path)
      .or(`uploader_id.eq.${ctx.userId},uploaded_by_user_id.eq.${ctx.userId}`)
      .limit(1);
    if ((data ?? []).length > 0) return true;
  }
  if (ctx.bucket === "library-resources") {
    const { data } = await ctx.admin.from("resource_attachments").select("id")
      .eq("file_path", ctx.path).eq("uploader_id", ctx.userId).limit(1);
    if ((data ?? []).length > 0) return true;
  }
  return false;
}

/** A path segment naming a *different* existing account is that account's space. */
async function targetsAnotherAccount(ctx: AccessContext): Promise<boolean> {
  const ids = namespaceIds(ctx.path).filter((id) => id !== ctx.userId);
  if (!ids.length) return false;
  const { data } = await ctx.admin.from("profiles").select("id").in("id", ids).limit(1);
  return (data ?? []).length > 0;
}

/** Create a new object (single PUT or multipart create). */
export async function authorizeObjectWrite(ctx: AccessContext): Promise<boolean> {
  if (await isPlatformAdmin(ctx)) return true;
  const owner = await boundOwner(ctx);
  if (owner) return owner === ctx.userId;
  if (await targetsAnotherAccount(ctx)) return false;
  // Never let someone take over an existing, unbound (legacy) file they do not control.
  const head = await r2Head(ctx.cfg, `${ctx.bucket}/${ctx.path}`).catch(() => ({ exists: false }));
  if (head.exists && !(await controlsNamespace(ctx))) return false;
  await ctx.admin.from("r2_object_owners")
    .upsert({ bucket: ctx.bucket, object_path: ctx.path, owner_id: ctx.userId }, { onConflict: "bucket,object_path", ignoreDuplicates: true });
  return (await boundOwner(ctx)) === ctx.userId;
}

/** Continue, inspect, complete or abort a multipart upload for this key. */
export async function authorizeUploadSession(ctx: AccessContext): Promise<boolean> {
  const owner = await boundOwner(ctx);
  if (owner) return owner === ctx.userId || (await isPlatformAdmin(ctx));
  if (await isPlatformAdmin(ctx)) return true;
  // Uploads started before ownership binding: only within the caller's own space.
  return await controlsNamespace(ctx);
}

/** Delete an object. */
export async function authorizeObjectDelete(ctx: AccessContext): Promise<boolean> {
  if (await isPlatformAdmin(ctx)) return true;
  const owner = await boundOwner(ctx);
  if (owner === ctx.userId) return true;
  return await controlsNamespace(ctx);
}

async function referencedByReadableRecord(ctx: AccessContext): Promise<boolean> {
  const checks: Array<[string, string]> = {
    "library-resources": [["resources", "file_path"], ["resource_attachments", "file_path"], ["course_lessons", "file_path"]],
    "school-resources": [["school_resources", "file_path"], ["school_quizzes", "attachment_path"]],
    "exam-files": [["exams", "file_path"]],
    "applications-cv": [["job_applications", "cv_url"]],
    "applications-cover-letters": [["job_applications", "cover_letter_url"]],
  }[ctx.bucket] ?? [];
  for (const [table, column] of checks) {
    // Caller-scoped: row-level security decides whether the record is visible.
    const { data, error } = await ctx.user.from(table).select("id").eq(column, ctx.path).limit(1);
    if (!error && (data ?? []).length > 0) return true;
  }
  // Uploaded videos live in library-resources but their rows store the full
  // r2-public proxy URL, not the bare path. Match that exact URL so a video
  // file is served only when its video row is visible to the caller.
  if (ctx.bucket === "library-resources") {
    const urls = videoProxyUrls(ctx.path, ctx.supabaseUrl);
    if (urls.length) {
      const { data, error } = await ctx.user.from("videos").select("id").in("video_url", urls).limit(1);
      if (!error && (data ?? []).length > 0) return true;
    }
  }
  return false;
}

/** Exact proxy URLs a video row may store for this library-resources path. */
export function videoProxyUrls(path: string, base = (globalThis as any).Deno?.env.get("SUPABASE_URL") ?? ""): string[] {
  const root = base.replace(/\/+$/, "");
  if (!root || !isSafeObjectPath(path)) return [];
  const prefix = `${root}/functions/v1/r2-public/library-resources/`;
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  return Array.from(new Set([prefix + encoded, prefix + path]));
}

/** Is this bucket's content restricted to particular readers? */
export function isPrivateReadBucket(bucket: string): boolean {
  return PRIVATE_READ_BUCKETS.has(bucket);
}

/** Read without a signed-in caller: only files referenced by a record that
 * signed-out visitors may read under row-level security (e.g. approved
 * public Library resources or free preview lessons). */
export async function authorizeAnonymousRead(
  anon: SupabaseClient,
  bucket: string,
  path: string,
): Promise<boolean> {
  if (!PRIVATE_READ_BUCKETS.has(bucket)) return true;
  return await referencedByReadableRecord({ user: anon, bucket, path } as AccessContext);
}

/** Read an object. */
export async function authorizeObjectRead(ctx: AccessContext): Promise<boolean> {
  if (!PRIVATE_READ_BUCKETS.has(ctx.bucket)) return true;
  if ((await boundOwner(ctx)) === ctx.userId) return true;
  if (await isPlatformAdmin(ctx)) return true;
  if (await referencedByReadableRecord(ctx)) return true;
  return await controlsNamespace(ctx);
}
