import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function buildEmail(identifier: string, schoolCode: string): string {
  const clean = identifier.toLowerCase().replace(/[^a-z0-9]/g, "");
  const code = schoolCode.toLowerCase().replace(/[^a-z0-9]/g, "");
  return `${clean}@${code}.soma`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return jsonResponse({ error: "Invalid JSON body" }, 400);
    }

    const {
      action,
      school_code,
      learner_uid,
      secret_code,
      learner_id,
      teacher_uid,
    } = body as Record<string, string | undefined>;

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Helper: create anon client for sign-in
    const getAnonClient = () => {
      const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
      return createClient(supabaseUrl, anonKey);
    };

    // Helper: create auth user + sign in, returns session or error response
    async function createAuthAndSignIn(
      email: string,
      password: string,
      metadata: Record<string, unknown>,
    ) {
      // Try to create user
      const { data: authData, error: createErr } =
        await supabase.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: metadata,
        });

      if (createErr) {
        // If user already exists, just update password and sign in
        console.log("Create user failed, trying existing:", createErr.message);
      }

      const userId = authData?.user?.id;

      if (userId) {
        // Assign default role
        await supabase
          .from("user_roles")
          .upsert(
            { user_id: userId, role: "user" },
            { onConflict: "user_id,role" },
          );
      }

      // Update password to ensure it matches current secret code
      if (userId) {
        await supabase.auth.admin.updateUserById(userId, { password });
      }

      // Sign in
      const anonClient = getAnonClient();
      const { data: session, error: signErr } =
        await anonClient.auth.signInWithPassword({ email, password });

      if (signErr) {
        return { session: null, userId, error: signErr.message };
      }

      return { session: session.session, userId, error: null };
    }

    // ==================== REGISTER ====================
    if (action === "register") {
      if (!learner_id) {
        return jsonResponse({ error: "learner_id is required" }, 400);
      }

      const { data: learner, error: lErr } = await supabase
        .from("school_learners")
        .select("*, schools:school_id(school_code, name)")
        .eq("id", learner_id)
        .single();

      if (lErr || !learner) {
        return jsonResponse({ error: "Learner not found" }, 404);
      }

      if (learner.auth_user_id) {
        return jsonResponse({ success: true, message: "Already registered" });
      }

      const schoolData = learner.schools as any;
      const email = buildEmail(
        learner.learner_uid,
        schoolData?.school_code || "unknown",
      );

      const result = await createAuthAndSignIn(email, learner.secret_code, {
        first_name: learner.full_name?.split(" ")[0] || learner.full_name,
        last_name: learner.full_name?.split(" ").slice(1).join(" ") || "",
        is_learner: true,
        school_id: learner.school_id,
      });

      if (result.userId) {
        await supabase
          .from("school_learners")
          .update({ auth_user_id: result.userId })
          .eq("id", learner_id);
      }

      if (result.error) {
        return jsonResponse(
          { error: "Account created but login failed: " + result.error },
          500,
        );
      }

      return jsonResponse({ success: true });

      // ==================== LOGIN ====================
    } else if (action === "login") {
      if (!school_code || !learner_uid || !secret_code) {
        return jsonResponse(
          {
            error:
              "All fields are required: school_code, learner_uid, secret_code",
          },
          400,
        );
      }

      const sc = school_code.toUpperCase().trim();
      const uid = learner_uid.toUpperCase().trim();
      const code = secret_code.toUpperCase().trim();

      // Find school
      const { data: school } = await supabase
        .from("schools")
        .select("id, school_code")
        .eq("school_code", sc)
        .single();

      if (!school) {
        return jsonResponse(
          { error: "School not found. Check your school code." },
          404,
        );
      }

      // Find learner
      const { data: learner } = await supabase
        .from("school_learners")
        .select("*")
        .eq("school_id", school.id)
        .eq("learner_uid", uid)
        .single();

      if (!learner) {
        return jsonResponse(
          { error: "Learner ID not found in this school." },
          404,
        );
      }

      if (learner.status !== "active") {
        return jsonResponse(
          { error: "Your account has been suspended. Contact your school." },
          403,
        );
      }

      if (learner.secret_code !== code) {
        return jsonResponse({ error: "Invalid secret code." }, 401);
      }

      const email = buildEmail(uid, school.school_code);

      // If auth account exists, update password and sign in
      if (learner.auth_user_id) {
        // Sync password in case code was reset
        await supabase.auth.admin.updateUserById(learner.auth_user_id, {
          password: code,
        });

        const { data: authUser } = await supabase.auth.admin.getUserById(
          learner.auth_user_id,
        );
        const signEmail = authUser?.user?.email || email;

        const anonClient = getAnonClient();
        const { data: session, error: signErr } =
          await anonClient.auth.signInWithPassword({
            email: signEmail,
            password: code,
          });

        if (signErr) {
          return jsonResponse(
            { error: "Login failed. Try again or contact your school." },
            401,
          );
        }

        return jsonResponse({
          success: true,
          session: session.session,
          learner: {
            id: learner.id,
            full_name: learner.full_name,
            class_name: learner.class_name,
            school_id: learner.school_id,
          },
        });
      }

      // No auth account — create one automatically
      const result = await createAuthAndSignIn(email, code, {
        first_name: learner.full_name?.split(" ")[0] || learner.full_name,
        last_name: learner.full_name?.split(" ").slice(1).join(" ") || "",
        is_learner: true,
        school_id: learner.school_id,
      });

      if (result.userId) {
        await supabase
          .from("school_learners")
          .update({ auth_user_id: result.userId })
          .eq("id", learner.id);
      }

      if (result.error) {
        return jsonResponse({ error: "Login failed: " + result.error }, 401);
      }

      return jsonResponse({
        success: true,
        session: result.session,
        learner: {
          id: learner.id,
          full_name: learner.full_name,
          class_name: learner.class_name,
          school_id: learner.school_id,
        },
      });

      // ==================== RESET PASSWORD ====================
    } else if (action === "reset_password") {
      if (!learner_id || !secret_code) {
        return jsonResponse(
          { error: "learner_id and secret_code are required" },
          400,
        );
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

      return jsonResponse({ success: true });

      // ==================== TEACHER LOGIN ====================
    } else if (action === "teacher_login") {
      // Use values from the already-parsed body
      const sc = (school_code || "").toString().toUpperCase().trim();
      const tu = (teacher_uid || learner_uid || "").toString().toUpperCase().trim();
      const tc = (secret_code || "").toString().toUpperCase().trim();

      if (!sc || !tu || !tc) {
        return jsonResponse(
          {
            error:
              "All fields are required: school_code, teacher_uid, secret_code",
          },
          400,
        );
      }

      // Find school
      const { data: tSchool } = await supabase
        .from("schools")
        .select("id, school_code, name")
        .eq("school_code", sc)
        .single();

      if (!tSchool) {
        return jsonResponse({ error: "School not found. Check your school code." }, 404);
      }

      // Find teacher - try teacher_uid first, then fall back to matching by name
      let teacher: any = null;
      const { data: teacherByUid } = await supabase
        .from("school_teachers")
        .select("*")
        .eq("school_id", tSchool.id)
        .eq("teacher_uid", tu)
        .single();

      if (teacherByUid) {
        teacher = teacherByUid;
      } else {
        // Try matching with case-insensitive search
        const { data: teacherByUidLower } = await supabase
          .from("school_teachers")
          .select("*")
          .eq("school_id", tSchool.id)
          .ilike("teacher_uid", tu)
          .single();

        if (teacherByUidLower) {
          teacher = teacherByUidLower;
        }
      }

      if (!teacher) {
        return jsonResponse({ error: "Teacher ID not found in this school. Please check your Teacher ID and try again." }, 404);
      }

      if (!teacher.secret_code) {
        return jsonResponse({ error: "Your account has not been set up yet. Please contact your school administrator." }, 400);
      }

      if (teacher.secret_code !== tc) {
        return jsonResponse({ error: "Invalid secret code." }, 401);
      }

      if (teacher.status !== "active") {
        return jsonResponse({ error: "Your account has been suspended. Contact your school." }, 403);
      }

      const tEmail =
        teacher.email ||
        buildEmail("teacher_" + teacher.teacher_uid, tSchool.school_code);

      const schoolInfo = {
        id: tSchool.id,
        name: tSchool.name,
        school_code: tSchool.school_code,
      };

      const teacherInfo = {
        id: teacher.id,
        full_name: teacher.full_name,
        school_id: teacher.school_id,
      };

      // If existing auth user, update password and sign in
      if (teacher.user_id) {
        await supabase.auth.admin.updateUserById(teacher.user_id, {
          password: tc,
        });

        const { data: authUser } = await supabase.auth.admin.getUserById(
          teacher.user_id,
        );
        const signEmail = authUser?.user?.email || tEmail;

        const anonClient = getAnonClient();
        const { data: sess, error: sErr } =
          await anonClient.auth.signInWithPassword({
            email: signEmail,
            password: tc,
          });

        if (sErr) {
          return jsonResponse({ error: "Login failed. Try again or contact your school." }, 401);
        }

        return jsonResponse({ success: true, session: sess.session, school: schoolInfo, teacher: teacherInfo });
      }

      // No auth account — create one
      const result = await createAuthAndSignIn(tEmail, tc, {
        first_name: teacher.full_name?.split(" ")[0] || teacher.full_name,
        last_name: teacher.full_name?.split(" ").slice(1).join(" ") || "",
        is_teacher: true,
        school_id: teacher.school_id,
      });

      if (result.userId) {
        await supabase
          .from("school_teachers")
          .update({ user_id: result.userId })
          .eq("id", teacher.id);
      }

      if (result.error) {
        return jsonResponse({ error: "Login failed: " + result.error }, 401);
      }

      return jsonResponse({ success: true, session: result.session, school: schoolInfo, teacher: teacherInfo });
    }

    return jsonResponse({ error: "Invalid action" }, 400);
  } catch (err) {
    console.error("learner-auth error:", err);
    return jsonResponse(
      { error: "An unexpected error occurred. Please try again." },
      500,
    );
  }
});
