/**
 * Generates public/sitemap.xml before `vite dev` and `vite build`.
 *
 * Static public routes + one entry per approved, active school profile.
 * Private surfaces (dashboards, studio, admin, auth) are never listed.
 */
import { readFileSync, writeFileSync, existsSync } from "fs";
import { resolve } from "path";

const BASE_URL = "https://somakonnect.com";

interface SitemapEntry {
  path: string;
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

async function fetchSchoolPaths(): Promise<string[]> {
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return [];

  try {
    const response = await fetch(
      `${url}/rest/v1/schools?select=slug&status=eq.approved&is_active=eq.true&order=updated_at.desc`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` } },
    );
    if (!response.ok) return [];
    const rows = (await response.json()) as Array<{ slug: string | null }>;
    return rows
      .map((row) => row.slug?.trim())
      .filter((slug): slug is string => Boolean(slug))
      .map((slug) => `/schools/${slug}`);
  } catch {
    return [];
  }
}

function renderSitemap(entries: SitemapEntry[]) {
  const urls = entries.map((entry) =>
    [
      `  <url>`,
      `    <loc>${BASE_URL}${entry.path}</loc>`,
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
  const schoolEntries: SitemapEntry[] = (await fetchSchoolPaths()).map((path) => ({
    path,
    changefreq: "weekly",
    priority: "0.8",
  }));
  const entries = [...staticEntries, ...schoolEntries];
  writeFileSync(resolve("public/sitemap.xml"), renderSitemap(entries));
  console.log(`sitemap.xml written (${entries.length} entries)`);
}

main();
