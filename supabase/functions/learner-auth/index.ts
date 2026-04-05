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

    } else if (action === "teacher_login") {
      const { school_code: t_school_code, teacher_uid, secret_code: t_secret_code } = await req.json().catch(() => ({}));
      const sc = t_school_code || school_code;
      const tu = teacher_uid || learner_uid;
      const tc = t_secret_code || secret_code;

      if (!sc || !tu || !tc) {
        return new Response(JSON.stringify({ error: "All fields are required" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Find school
      const { data: tSchool } = await supabase
        .from("schools")
        .select("id, school_code")
        .eq("school_code", sc.toUpperCase().trim())
        .single();

      if (!tSchool) {
        return new Response(JSON.stringify({ error: "School not found." }), {
          status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Find teacher
      const { data: teacher } = await supabase
        .from("school_teachers")
        .select("*")
        .eq("school_id", tSchool.id)
        .eq("teacher_uid", tu.toUpperCase().trim())
        .single();

      if (!teacher) {
        return new Response(JSON.stringify({ error: "Teacher ID not found." }), {
          status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      if (teacher.secret_code !== tc.toUpperCase().trim()) {
        return new Response(JSON.stringify({ error: "Invalid secret code." }), {
          status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      if (teacher.status !== "active") {
        return new Response(JSON.stringify({ error: "Account suspended." }), {
          status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Build email
      const tEmail = teacher.email || `teacher_${teacher.teacher_uid.toLowerCase().replace(/[^a-z0-9]/g, '')}@school_${tSchool.school_code.toLowerCase()}.app`;
      const tPassword = tc.toUpperCase().trim();

      // Try to find existing auth user or create one
      if (!teacher.user_id) {
        const { data: authData, error: authErr } = await supabase.auth.admin.createUser({
          email: tEmail,
          password: tPassword,
          email_confirm: true,
          user_metadata: {
            first_name: teacher.full_name.split(" ")[0] || teacher.full_name,
            last_name: teacher.full_name.split(" ").slice(1).join(" ") || "",
            is_teacher: true,
            school_id: teacher.school_id,
          },
        });

        if (authErr) {
          // User may already exist, try sign in
          const anonKey2 = Deno.env.get("SUPABASE_ANON_KEY")!;
          const anonClient2 = createClient(supabaseUrl, anonKey2);
          const { data: sess2, error: sErr2 } = await anonClient2.auth.signInWithPassword({ email: tEmail, password: tPassword });
          if (sErr2) {
            return new Response(JSON.stringify({ error: "Login failed: " + sErr2.message }), {
              status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
            });
          }
          return new Response(JSON.stringify({ success: true, session: sess2.session }), {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }

        // Link
        await supabase.from("school_teachers").update({ user_id: authData.user.id }).eq("id", teacher.id);

        // Sign in
        const anonKey3 = Deno.env.get("SUPABASE_ANON_KEY")!;
        const anonClient3 = createClient(supabaseUrl, anonKey3);
        const { data: sess3, error: sErr3 } = await anonClient3.auth.signInWithPassword({ email: tEmail, password: tPassword });
        if (sErr3) {
          return new Response(JSON.stringify({ error: "Login failed: " + sErr3.message }), {
            status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }

        return new Response(JSON.stringify({ success: true, session: sess3.session }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Existing user_id - update password and sign in
      await supabase.auth.admin.updateUserById(teacher.user_id, { password: tPassword });
      const { data: authUser } = await supabase.auth.admin.getUserById(teacher.user_id);
      const signEmail = authUser?.user?.email || tEmail;

      const anonKey4 = Deno.env.get("SUPABASE_ANON_KEY")!;
      const anonClient4 = createClient(supabaseUrl, anonKey4);
      const { data: sess4, error: sErr4 } = await anonClient4.auth.signInWithPassword({ email: signEmail, password: tPassword });
      if (sErr4) {
        return new Response(JSON.stringify({ error: "Login failed." }), {
          status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ success: true, session: sess4.session }), {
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
