import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { action, school_code, learner_uid, secret_code, learner_id } = await req.json();

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    if (action === "register") {
      // Called by school admin when registering a learner
      // Creates a Supabase Auth account for the learner
      if (!learner_id) {
        return new Response(JSON.stringify({ error: "learner_id required" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Get learner details
      const { data: learner, error: lErr } = await supabase
        .from("school_learners")
        .select("*, schools:school_id(school_code, name)")
        .eq("id", learner_id)
        .single();

      if (lErr || !learner) {
        return new Response(JSON.stringify({ error: "Learner not found" }), {
          status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      if (learner.auth_user_id) {
        return new Response(JSON.stringify({ success: true, message: "Already registered" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const schoolData = learner.schools as any;
      const email = `learner_${learner.learner_uid.toLowerCase().replace(/[^a-z0-9]/g, '')}@school_${(schoolData?.school_code || 'unknown').toLowerCase()}.app`;

      // Create auth user
      const { data: authData, error: authErr } = await supabase.auth.admin.createUser({
        email,
        password: learner.secret_code,
        email_confirm: true,
        user_metadata: {
          first_name: learner.full_name.split(" ")[0] || learner.full_name,
          last_name: learner.full_name.split(" ").slice(1).join(" ") || "",
          is_learner: true,
          school_id: learner.school_id,
        },
      });

      if (authErr) {
        return new Response(JSON.stringify({ error: authErr.message }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Link auth user to learner
      await supabase
        .from("school_learners")
        .update({ auth_user_id: authData.user.id })
        .eq("id", learner_id);

      // Add learner role
      await supabase
        .from("user_roles")
        .upsert({ user_id: authData.user.id, role: "user" }, { onConflict: "user_id,role" });

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });

    } else if (action === "login") {
      // Learner login with school_code + learner_uid + secret_code
      if (!school_code || !learner_uid || !secret_code) {
        return new Response(JSON.stringify({ error: "All fields are required" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Find the school
      const { data: school } = await supabase
        .from("schools")
        .select("id, school_code")
        .eq("school_code", school_code.toUpperCase().trim())
        .single();

      if (!school) {
        return new Response(JSON.stringify({ error: "School not found. Check your school code." }), {
          status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Find the learner
      const { data: learner } = await supabase
        .from("school_learners")
        .select("*")
        .eq("school_id", school.id)
        .eq("learner_uid", learner_uid.toUpperCase().trim())
        .single();

      if (!learner) {
        return new Response(JSON.stringify({ error: "Learner ID not found in this school." }), {
          status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      if (learner.status !== "active") {
        return new Response(JSON.stringify({ error: "Your account has been suspended. Contact your school." }), {
          status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      if (learner.secret_code !== secret_code.toUpperCase().trim()) {
        return new Response(JSON.stringify({ error: "Invalid secret code." }), {
          status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // If no auth account yet, create one
      if (!learner.auth_user_id) {
        const email = `learner_${learner.learner_uid.toLowerCase().replace(/[^a-z0-9]/g, '')}@school_${school.school_code.toLowerCase()}.app`;

        const { data: authData, error: authErr } = await supabase.auth.admin.createUser({
          email,
          password: secret_code,
          email_confirm: true,
          user_metadata: {
            first_name: learner.full_name.split(" ")[0] || learner.full_name,
            last_name: learner.full_name.split(" ").slice(1).join(" ") || "",
            is_learner: true,
            school_id: learner.school_id,
          },
        });

        if (authErr) {
          return new Response(JSON.stringify({ error: "Failed to create account: " + authErr.message }), {
            status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }

        await supabase
          .from("school_learners")
          .update({ auth_user_id: authData.user.id })
          .eq("id", learner.id);

        // Generate token for the new user
        const { data: tokenData, error: tokenErr } = await supabase.auth.admin.generateLink({
          type: "magiclink",
          email,
        });

        // Sign in with password
        // Use the anon client for sign-in
        const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
        const anonClient = createClient(supabaseUrl, anonKey);
        const { data: session, error: signErr } = await anonClient.auth.signInWithPassword({
          email,
          password: secret_code,
        });

        if (signErr) {
          return new Response(JSON.stringify({ error: "Login failed: " + signErr.message }), {
            status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }

        return new Response(JSON.stringify({
          success: true,
          session: session.session,
          learner: {
            id: learner.id,
            full_name: learner.full_name,
            class_name: learner.class_name,
            school_id: learner.school_id,
          },
        }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Get the auth user email
      const { data: authUser } = await supabase.auth.admin.getUserById(learner.auth_user_id);
      if (!authUser?.user?.email) {
        return new Response(JSON.stringify({ error: "Auth account not found. Contact your school." }), {
          status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // If code was reset, update the auth password too
      const { error: updateErr } = await supabase.auth.admin.updateUserById(learner.auth_user_id, {
        password: secret_code,
      });

      // Sign in
      const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
      const anonClient = createClient(supabaseUrl, anonKey);
      const { data: session, error: signErr } = await anonClient.auth.signInWithPassword({
        email: authUser.user.email,
        password: secret_code,
      });

      if (signErr) {
        return new Response(JSON.stringify({ error: "Login failed. Try again or contact your school." }), {
          status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({
        success: true,
        session: session.session,
        learner: {
          id: learner.id,
          full_name: learner.full_name,
          class_name: learner.class_name,
          school_id: learner.school_id,
        },
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });

    } else if (action === "reset_password") {
      // When school admin resets a learner's secret code, also update auth password
      if (!learner_id || !secret_code) {
        return new Response(JSON.stringify({ error: "learner_id and secret_code required" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: learner } = await supabase
        .from("school_learners")
        .select("auth_user_id")
        .eq("id", learner_id)
        .single();

      if (learner?.auth_user_id) {
        await supabase.auth.admin.updateUserById(learner.auth_user_id, {
          password: secret_code,
        });
      }

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Invalid action" }), {
      status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
