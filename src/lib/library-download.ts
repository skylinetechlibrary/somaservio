import { supabase } from "@/integrations/supabase/client";
import { getR2Url } from "@/lib/r2";
import { toast } from "sonner";

interface DownloadTarget {
  id: string;
  title: string;
  file_path?: string | null;
  file_type?: string | null;
}

const saveBlob = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const fileNameFor = (r: DownloadTarget) => {
  const pathName = (r.file_path || "").split("/").pop() || "";
  const ext = pathName.includes(".") ? (pathName.split(".").pop() || "").toLowerCase() : "";
  return /\.[A-Za-z0-9]+$/.test(r.title || "") ? r.title : ext ? `${r.title}.${ext}` : r.title;
};

/**
 * Library resources download through the server so paid-resource and
 * access rules are enforced there; school files use the school bucket.
 */
export async function downloadResourceFile(r: DownloadTarget, source: "resources" | "school_resources"): Promise<boolean> {
  try {
    if (source === "school_resources") {
      if (!r.file_path) { toast.error("File not available"); return false; }
      const url = await getR2Url("school-resources", r.file_path);
      if (!url) { toast.error("File not available"); return false; }
      const res = await fetch(url);
      if (!res.ok) throw new Error();
      saveBlob(await res.blob(), fileNameFor(r));
      void (supabase as any).rpc("increment_school_resource_stat", { _resource_id: r.id, _stat: "download" }).then(() => {}, () => {});
      toast.success("Downloaded");
      return true;
    }
    const { data: sess } = await supabase.auth.getSession();
    const accessToken = sess?.session?.access_token;
    const supabaseUrl = (supabase as any).supabaseUrl || (import.meta as any).env?.VITE_SUPABASE_URL;
    const anonKey = (supabase as any).supabaseKey || (import.meta as any).env?.VITE_SUPABASE_PUBLISHABLE_KEY;
    const res = await fetch(`${supabaseUrl}/functions/v1/download-resource`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: anonKey, Authorization: `Bearer ${accessToken || anonKey}` },
      body: JSON.stringify({ resourceId: r.id }),
    });
    if (!res.ok) {
      let msg = `Download failed (${res.status})`;
      try { const j = await res.json(); if (j?.error) msg = j.error; } catch { /* keep default */ }
      toast.error(msg);
      return false;
    }
    let fileName = fileNameFor(r);
    const m = /filename="?([^"]+)"?/i.exec(res.headers.get("Content-Disposition") || "");
    if (m?.[1]) fileName = m[1];
    const blob = new Blob([await res.arrayBuffer()], { type: res.headers.get("Content-Type") || r.file_type || "application/octet-stream" });
    saveBlob(blob, fileName);
    toast.success("Downloaded");
    return true;
  } catch {
    toast.error("Failed to download");
    return false;
  }
}
