/**
 * Generates public/sitemap.xml before `vite dev` and `vite build`.
 *
 * Contents = the real public route surface of SOMA KONNECT:
 *   - static public pages that exist in src/App.tsx
 *   - approved + active schools            -> /schools/:slug
 *   - approved + active service providers  -> /services/:slug
 *   - active listings of those providers   -> /services/product/:id
 *   - visible job seeker profiles          -> /job-seeker/:userId
 *
 * Deliberately NOT included (no such public route exists today):
 *   - country / education level / curriculum / class / subject landing pages
 *     (the taxonomy only drives filters inside /library and /videos)
 *   - individual resource or video detail pages (no /resources/:id or
 *     /videos/:id route exists — they render inside list pages)
 *   - anything behind ProtectedRoute (dashboards, studio, messages, admin)
 *
 * Reads only with the anon key, so Supabase RLS decides what is visible.
 */
import { readFileSync, writeFileSync, existsSync } from "fs";
import { resolve } from "path";

const BASE_URL = "https://somakonnect.com";

interface SitemapEntry {
  path: string;
  lastmod?: string;
  changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: string;
}

const staticEntries: SitemapEntry[] = [
  { path: "/", changefreq: "daily", priority: "1.0" },
  { path: "/library", changefreq: "daily", priority: "0.9" },
  { path: "/videos", changefreq: "daily", priority: "0.9" },
  { path: "/schools", changefreq: "daily", priority: "0.9" },
  { path: "/exams", changefreq: "weekly", priority: "0.8" },
  { path: "/jobs", changefreq: "daily", priority: "0.8" },
  { path: "/job-seekers", changefreq: "weekly", priority: "0.7" },
  { path: "/services", changefreq: "weekly", priority: "0.7" },
  { path: "/live-now", changefreq: "hourly", priority: "0.6" },
  { path: "/anthems", changefreq: "monthly", priority: "0.5" },
  { path: "/register-school", changefreq: "monthly", priority: "0.5" },
  { path: "/exam-board-register", changefreq: "monthly", priority: "0.4" },
];

function loadEnv() {
  const file = resolve(".env");
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (match && !process.env[match[1]]) {
      process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
    }
  }
}

const SUPABASE_URL = () => process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || "";
const SUPABASE_KEY = () =>
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || "";

async function restSelect<T>(query: string): Promise<T[]> {
  const url = SUPABASE_URL();
  const key = SUPABASE_KEY();
  if (!url || !key) return [];
  try {
    const response = await fetch(`${url}/rest/v1/${query}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    });
    if (!response.ok) return [];
    return (await response.json()) as T[];
  } catch {
    return [];
  }
}

/** ISO date (YYYY-MM-DD) from a Postgres timestamp; undefined when absent/invalid. */
function toLastmod(value?: string | null): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toISOString().slice(0, 10);
}

async function schoolEntries(): Promise<SitemapEntry[]> {
  const rows = await restSelect<{ slug: string | null; updated_at: string | null }>(
    "schools?select=slug,updated_at&status=eq.approved&is_active=eq.true&order=updated_at.desc",
  );
  return rows
    .filter((row) => row.slug?.trim())
    .map((row) => ({
      path: `/schools/${row.slug!.trim()}`,
      lastmod: toLastmod(row.updated_at),
      changefreq: "weekly" as const,
      priority: "0.8",
    }));
}

async function providerEntries(): Promise<SitemapEntry[]> {
  const rows = await restSelect<{ slug: string | null; updated_at: string | null }>(
    "service_providers?select=slug,updated_at&status=eq.approved&is_active=eq.true&order=updated_at.desc",
  );
  return rows
    .filter((row) => row.slug?.trim())
    .map((row) => ({
      path: `/services/${row.slug!.trim()}`,
      lastmod: toLastmod(row.updated_at),
      changefreq: "weekly" as const,
      priority: "0.6",
    }));
}

async function providerListingEntries(): Promise<SitemapEntry[]> {
  const rows = await restSelect<{
    id: string;
    updated_at: string | null;
    created_at: string | null;
    provider: { status: string | null; is_active: boolean | null } | null;
  }>(
    "provider_services?select=id,updated_at,created_at,provider:service_providers!inner(status,is_active)&is_active=eq.true&provider.status=eq.approved&provider.is_active=eq.true&order=created_at.desc",
  );
  return rows.map((row) => ({
    path: `/services/product/${row.id}`,
    lastmod: toLastmod(row.updated_at || row.created_at),
    changefreq: "weekly" as const,
    priority: "0.5",
  }));
}

async function jobSeekerEntries(): Promise<SitemapEntry[]> {
  const rows = await restSelect<{ user_id: string; updated_at: string | null }>(
    "job_seeker_profiles?select=user_id,updated_at&is_visible=eq.true&order=updated_at.desc",
  );
  return rows
    .filter((row) => row.user_id)
    .map((row) => ({
      path: `/job-seeker/${row.user_id}`,
      lastmod: toLastmod(row.updated_at),
      changefreq: "weekly" as const,
      priority: "0.5",
    }));
}

function renderSitemap(entries: SitemapEntry[]) {
  const urls = entries.map((entry) =>
    [
      `  <url>`,
      `    <loc>${BASE_URL}${entry.path}</loc>`,
      entry.lastmod ? `    <lastmod>${entry.lastmod}</lastmod>` : null,
      entry.changefreq ? `    <changefreq>${entry.changefreq}</changefreq>` : null,
      entry.priority ? `    <priority>${entry.priority}</priority>` : null,
      `  </url>`,
    ]
      .filter(Boolean)
      .join("\n"),
  );

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
    ...urls,
    `</urlset>`,
    ``,
  ].join("\n");
}

async function main() {
  loadEnv();

  const [schools, providers, listings, seekers] = await Promise.all([
    schoolEntries(),
    providerEntries(),
    providerListingEntries(),
    jobSeekerEntries(),
  ]);

  const all = [...staticEntries, ...schools, ...providers, ...listings, ...seekers];

  // De-duplicate on path; a URL must appear exactly once.
  const seen = new Set<string>();
  const entries = all.filter((entry) => {
    if (seen.has(entry.path)) return false;
    seen.add(entry.path);
    return true;
  });

  writeFileSync(resolve("public/sitemap.xml"), renderSitemap(entries));
  console.log(
    `sitemap.xml written (${entries.length} entries: ${staticEntries.length} static, ` +
      `${schools.length} schools, ${providers.length} providers, ${listings.length} listings, ` +
      `${seekers.length} job seekers)`,
  );
}

main();
