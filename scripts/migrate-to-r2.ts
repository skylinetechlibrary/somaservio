/**
 * Local Cloudflare R2 migration runner.
 *
 * Usage:
 *   1. Make sure your project root .env has SUPABASE_URL (public value only).
 *   2. Add the Supabase secret key and R2 vars to a local-only, git-ignored
 *      file `.env.r2` on your own computer (NEVER commit, NEVER put the
 *      secret key in .env). Use the new secret key (Supabase Dashboard →
 *      Settings → API Keys → Secret keys, starts with "sb_secret_"):
 *        SUPABASE_SECRET_KEY=sb_secret_...
 *        R2_ACCOUNT_ID=...
 *        R2_BUCKET_NAME=somakonnectfiles
 *        R2_ACCESS_KEY_ID=...
 *        R2_SECRET_ACCESS_KEY=...
 *   3. Run:  bun run scripts/migrate-to-r2.ts
 *      Optional flags:
 *        --buckets=library-resources,videos    only these buckets
 *        --dry-run                              don't upload, just report
 *        --concurrency=4                        parallel files (default 4)
 *
 * Safe to interrupt and re-run — already-uploaded files (recorded in
 * public.r2_migration_log) are skipped.
 */
import { createClient } from "@supabase/supabase-js";
import { S3Client, HeadObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

function loadEnvFile(p: string) {
  if (!existsSync(p)) return;
  for (const line of readFileSync(p, "utf-8").split("\n")) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*"?([^"\n]*)"?\s*$/i);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
// Load the local-only secrets file first so its values win, then the public
// project .env. The secret key must never come from the committed .env.
loadEnvFile(resolve(process.cwd(), ".env.r2"));
const secretKeyFromSecretsFile = process.env.SUPABASE_SECRET_KEY;
loadEnvFile(resolve(process.cwd(), ".env"));
if (process.env.SUPABASE_SECRET_KEY && process.env.SUPABASE_SECRET_KEY !== secretKeyFromSecretsFile) {
  console.error("Refusing to use SUPABASE_SECRET_KEY from the committed .env. Move it to .env.r2 or the shell environment.");
  process.exit(1);
}
if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
  console.error("SUPABASE_SERVICE_ROLE_KEY is the retired legacy key. Remove it and set SUPABASE_SECRET_KEY (sb_secret_...) in .env.r2 instead.");
  process.exit(1);
}

const SUPABASE_URL = process.env.SUPABASE_URL!;
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY!;
if (SUPABASE_SECRET_KEY && !SUPABASE_SECRET_KEY.startsWith("sb_secret_")) {
  console.error("SUPABASE_SECRET_KEY must be a new Supabase secret key (starts with sb_secret_).");
  process.exit(1);
}
const R2_ACCOUNT_ID = process.env.R2_ACCOUNT_ID!;
const R2_BUCKET = process.env.R2_BUCKET_NAME!;
const R2_ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID!;
const R2_SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY!;

for (const [k, v] of Object.entries({ SUPABASE_URL, SUPABASE_SECRET_KEY, R2_ACCOUNT_ID, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY })) {
  if (!v) {
    console.error(`Missing env var: ${k}`);
    process.exit(1);
  }
}

const args = process.argv.slice(2);
const bucketsArg = args.find((a) => a.startsWith("--buckets="))?.split("=")[1];
const onlyBuckets = bucketsArg ? bucketsArg.split(",").map((s) => s.trim()).filter(Boolean) : null;
const dryRun = args.includes("--dry-run");
const concurrency = Math.max(1, Number(args.find((a) => a.startsWith("--concurrency="))?.split("=")[1] ?? 4));

const supabase = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const s3 = new S3Client({
  region: "auto",
  endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
});

interface Entry { bucket: string; path: string; size: number; mime: string; }

async function listBucketRecursive(bucket: string): Promise<Entry[]> {
  const out: Entry[] = [];
  const queue: string[] = [""];
  while (queue.length) {
    const prefix = queue.shift()!;
    let offset = 0;
    // paginate
    while (true) {
      const { data, error } = await supabase.storage.from(bucket).list(prefix, {
        limit: 1000, offset, sortBy: { column: "name", order: "asc" },
      });
      if (error) throw new Error(`list ${bucket}/${prefix}: ${error.message}`);
      if (!data?.length) break;
      for (const e of data) {
        const full = prefix ? `${prefix}/${e.name}` : e.name;
        if (e.id === null) queue.push(full);
        else out.push({ bucket, path: full, size: e.metadata?.size ?? 0, mime: e.metadata?.mimetype ?? "application/octet-stream" });
      }
      if (data.length < 1000) break;
      offset += 1000;
    }
  }
  return out;
}

async function existsInR2(key: string, expectedSize: number): Promise<boolean> {
  try {
    const h = await s3.send(new HeadObjectCommand({ Bucket: R2_BUCKET, Key: key }));
    return (h.ContentLength ?? 0) === expectedSize;
  } catch (e: any) {
    if (e?.$metadata?.httpStatusCode === 404 || e?.name === "NotFound") return false;
    throw e;
  }
}

async function migrate(entry: Entry): Promise<"migrated" | "skipped" | "failed"> {
  const key = `${entry.bucket}/${entry.path}`;
  try {
    const { data: existing } = await supabase
      .from("r2_migration_log")
      .select("status")
      .eq("source_bucket", entry.bucket)
      .eq("source_path", entry.path)
      .maybeSingle();
    if (existing?.status === "done") return "skipped";

    if (await existsInR2(key, entry.size)) {
      await supabase.from("r2_migration_log").upsert({
        source_bucket: entry.bucket, source_path: entry.path, r2_key: key,
        size_bytes: entry.size, content_type: entry.mime,
        status: "done", completed_at: new Date().toISOString(),
      }, { onConflict: "source_bucket,source_path" });
      return "skipped";
    }

    if (dryRun) return "migrated";

    const { data: file, error } = await supabase.storage.from(entry.bucket).download(entry.path);
    if (error || !file) throw new Error(error?.message || "download failed");
    const buf = Buffer.from(await file.arrayBuffer());

    await s3.send(new PutObjectCommand({ Bucket: R2_BUCKET, Key: key, Body: buf, ContentType: entry.mime }));

    await supabase.from("r2_migration_log").upsert({
      source_bucket: entry.bucket, source_path: entry.path, r2_key: key,
      size_bytes: buf.byteLength, content_type: entry.mime,
      status: "done", attempts: 1, completed_at: new Date().toISOString(),
    }, { onConflict: "source_bucket,source_path" });
    return "migrated";
  } catch (e: any) {
    console.error(`  ✗ ${key}: ${e?.message ?? e}`);
    await supabase.from("r2_migration_log").upsert({
      source_bucket: entry.bucket, source_path: entry.path, r2_key: key,
      status: "failed", error: String(e?.message ?? e),
    }, { onConflict: "source_bucket,source_path" });
    return "failed";
  }
}

async function pool<T>(items: T[], n: number, worker: (t: T) => Promise<void>) {
  let i = 0;
  const runners = Array.from({ length: n }, async () => {
    while (i < items.length) { const idx = i++; await worker(items[idx]); }
  });
  await Promise.all(runners);
}

(async () => {
  console.log(`R2 migration ${dryRun ? "(DRY RUN) " : ""}→ bucket "${R2_BUCKET}", concurrency=${concurrency}`);
  const { data: buckets, error } = await supabase.storage.listBuckets();
  if (error) { console.error(error); process.exit(1); }
  const targets = (onlyBuckets ? buckets!.filter((b) => onlyBuckets.includes(b.name)) : buckets!);
  console.log(`Buckets: ${targets.map((b) => b.name).join(", ")}\n`);

  const totals = { total: 0, migrated: 0, skipped: 0, failed: 0 };
  for (const b of targets) {
    process.stdout.write(`• ${b.name}: listing… `);
    const entries = await listBucketRecursive(b.name);
    console.log(`${entries.length} files`);
    totals.total += entries.length;

    let done = 0;
    await pool(entries, concurrency, async (entry) => {
      const result = await migrate(entry);
      totals[result] += 1;
      done += 1;
      if (done % 10 === 0 || done === entries.length) {
        process.stdout.write(`\r  ${done}/${entries.length}`);
      }
    });
    console.log("");
  }

  console.log("\n──────── Report ────────");
  console.log(`  Total:    ${totals.total}`);
  console.log(`  Migrated: ${totals.migrated}`);
  console.log(`  Skipped:  ${totals.skipped}`);
  console.log(`  Failed:   ${totals.failed}`);
  console.log("────────────────────────");
  if (totals.failed > 0) process.exit(2);
})();
