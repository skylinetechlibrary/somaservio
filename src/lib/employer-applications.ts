import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export async function loadEmployerApplications(client: SupabaseClient<Database>, employerId: string) {
  if (!employerId) throw new Error("Please log in to view applications");
  const applications = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await client.from("job_applications")
      .select("*, jobs!inner(id, job_title, user_id)")
      .eq("jobs.user_id", employerId)
      .order("applied_at", { ascending: false }).order("id")
      .range(offset, offset + 999);
    if (error) throw error;
    applications.push(...(data ?? []));
    if (!data || data.length < 1000) return applications;
  }
}