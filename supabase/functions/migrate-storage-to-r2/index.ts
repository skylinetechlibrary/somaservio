// @ts-nocheck
// One-time migration: copy every object in every Supabase Storage bucket into Cloudflare R2,
// preserving folder structure as `<bucket>/<path>`. Admin-only, resumable, idempotent.
import { createClient } from "npm:@supabase/supabase-js@2.45.0";
import { r2Config, r2Head, r2Put } from "../_shared/r2.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface RunBody {
  buckets?: string[];      // optional subset; default = all buckets
  batchSize?: number;      // files per invocation (default 25)
  dryRun?: boolean;
}

interface ReportRow {
  bucket: string;
  total: number;
  migrated: number;
  skipped: number;
  failed: number;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);

    // Caller must be an admin (verified via service role + has_role).
    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: userData, error: userErr } = await userClient.auth.getUser(authHeader.replace("Bearer ", ""));
    if (userErr || !userData?.user?.id) return json({ error: "Unauthorized" }, 401);

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const { data: isAdmin } = await admin.rpc("has_role", { _user_id: userData.user.id, _role: "admin" });
    if (!isAdmin) return json({ error: "Forbidden — admin role required" }, 403);

    const body = (await req.json().catch(() => ({}))) as RunBody;
    const batchSize = Math.min(Math.max(body.batchSize ?? 25, 1), 100);
    const dryRun = !!body.dryRun;

    const cfg = r2Config();

    // List buckets to process
    const { data: bucketList, error: bErr } = await admin.storage.listBuckets();
    if (bErr) return json({ error: `Failed to list buckets: ${bErr.message}` }, 500);
    const buckets = (body.buckets && body.buckets.length > 0)
      ? bucketList.filter((b) => body.buckets!.includes(b.name))
      : bucketList;

    const report: ReportRow[] = [];
    let processedThisInvocation = 0;
    const stopAt = batchSize;

    for (const b of buckets) {
      const row: ReportRow = { bucket: b.name, total: 0, migrated: 0, skipped: 0, failed: 0 };
      report.push(row);
      if (processedThisInvocation >= stopAt) continue;

      // Walk the bucket recursively
      const queue: string[] = [""]; // start at root
      while (queue.length && processedThisInvocation < stopAt) {
        const prefix = queue.shift()!;
        const { data: entries, error: lErr } = await admin.storage.from(b.name).list(prefix, {
          limit: 1000,
          sortBy: { column: "name", order: "asc" },
        });
        if (lErr) {
          console.error(`list error ${b.name}/${prefix}:`, lErr.message);
          continue;
        }

        for (const entry of entries ?? []) {
          if (processedThisInvocation >= stopAt) break;
          // Folder entries have a null id in Supabase Storage's response.
          const isFolder = entry.id === null;
          const fullPath = prefix ? `${prefix}/${entry.name}` : entry.name;
          if (isFolder) {
            queue.push(fullPath);
            continue;
          }
          row.total += 1;
          const r2Key = `${b.name}/${fullPath}`;

          // Check log
          const { data: existing } = await admin
            .from("r2_migration_log")
            .select("status")
            .eq("source_bucket", b.name)
            .eq("source_path", fullPath)
            .maybeSingle();
          if (existing?.status === "done") {
            row.skipped += 1;
            continue;
          }

          if (dryRun) {
            row.migrated += 1;
            processedThisInvocation += 1;
            continue;
          }

          try {
            // Check R2 first (idempotency). HEAD may return 403 (not 404) when the
            // token lacks list permission — r2Head treats that as "not found" so we
            // proceed to PUT regardless. Never fail migration on a HEAD response alone.
            let head: { exists: boolean; size?: number; status?: number } = { exists: false };
            try {
              head = await r2Head(cfg, r2Key);
            } catch (headErr) {
              console.warn(`HEAD threw for ${r2Key} — continuing to PUT:`, headErr);
            }
            if (head.exists && head.size === (entry.metadata?.size ?? 0)) {
              await admin.from("r2_migration_log").upsert({
                source_bucket: b.name,
                source_path: fullPath,
                r2_key: r2Key,
                size_bytes: entry.metadata?.size ?? null,
                content_type: entry.metadata?.mimetype ?? null,
                status: "done",
                completed_at: new Date().toISOString(),
              }, { onConflict: "source_bucket,source_path" });
              row.skipped += 1;
              processedThisInvocation += 1;
              continue;
            }

            // Download from Supabase
            const { data: file, error: dErr } = await admin.storage.from(b.name).download(fullPath);
            if (dErr || !file) {
              console.error(`Supabase download failed for ${b.name}/${fullPath}:`, dErr);
              throw new Error(dErr?.message || "supabase download failed (object may not exist)");
            }
            const contentType = file.type || entry.metadata?.mimetype || "application/octet-stream";
            const bytes = new Uint8Array(await file.arrayBuffer());
            console.log(`Uploading to R2: bucket=${b.name} path="${fullPath}" key="${r2Key}" size=${bytes.byteLength} type=${contentType} headStatus=${head.status ?? "n/a"}`);

            await r2Put(cfg, r2Key, bytes, contentType);

            await admin.from("r2_migration_log").upsert({
              source_bucket: b.name,
              source_path: fullPath,
              r2_key: r2Key,
              size_bytes: bytes.byteLength,
              content_type: contentType,
              status: "done",
              attempts: 1,
              completed_at: new Date().toISOString(),
            }, { onConflict: "source_bucket,source_path" });
            row.migrated += 1;
          } catch (e) {
            console.error(`migrate ${r2Key}:`, e);
            row.failed += 1;
            await admin.from("r2_migration_log").upsert({
              source_bucket: b.name,
              source_path: fullPath,
              r2_key: r2Key,
              status: "failed",
              error: String(e?.message ?? e),
            }, { onConflict: "source_bucket,source_path" });
          }
          processedThisInvocation += 1;
        }
      }
    }

    return json({
      processed: processedThisInvocation,
      batchSize,
      done: processedThisInvocation < stopAt,
      report,
    });
  } catch (e) {
    console.error("migrate-storage-to-r2 error:", e);
    return json({ error: String(e?.message ?? e) }, 500);
  }
});

function json(obj: unknown, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
