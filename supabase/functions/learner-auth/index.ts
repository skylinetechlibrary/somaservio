import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { getSecretKey, getPublishableKey } from "../_shared/supabase-keys.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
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
  return `${clean}@${code}.soma.education`;
}

function authFailure(message: string) {
  return jsonResponse({ success: false, error: message }, 200);
}

function normalizeCredential(value?: string): string {
  return (value || "").toString().trim().toUpperCase().replace(/\s+/g, "");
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
    const serviceRoleKey = getSecretKey();
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const getAnonClient = () => {
      const anonKey = getPublishableKey();
      return createClient(supabaseUrl, anonKey);
    };

    const getRequestAuthClient = () => {
      const anonKey = getPublishableKey();
      const authorization = req.headers.get("Authorization") || "";

      return createClient(supabaseUrl, anonKey, {
        global: {
          headers: {
            Authorization: authorization,
          },
        },
      });
    };

    async function findAuthUserByEmail(email: string) {
      const normalizedEmail = email.toLowerCase();
      let page = 1;

      while (page <= 20) {
        const { data, error } = await supabase.auth.admin.listUsers({
          page,
          perPage: 200,
        });

        if (error) {
          console.error("Failed to list auth users", { page, error: error.message });
          return null;
        }

        const matchedUser = data.users.find(
          (user) => user.email?.toLowerCase() === normalizedEmail,
        );

        if (matchedUser) {
          return matchedUser;
        }

        if (data.users.length < 200) {
          break;
        }

        page += 1;
      }

      return null;
    }

    async function ensureAuthAndSignIn(
      email: string,
      password: string,
      metadata: Record<string, unknown>,
    ) {
      // Try creating user
      const { data: authData, error: createErr } =
        await supabase.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: metadata,
        });

      let userId = authData?.user?.id;

      if (createErr) {
        console.log("Create user result:", createErr.message);
        // User likely exists - find them by email and update password
        const existingUser = await findAuthUserByEmail(email);
        if (existingUser) {
          userId = existingUser.id;
          await supabase.auth.admin.updateUserById(userId, {
            email,
            password,
            email_confirm: true,
            user_metadata: metadata,
          });
        }
      }

      if (userId) {
        await supabase
          .from("user_roles")
          .upsert(
            { user_id: userId, role: "user" },
            { onConflict: "user_id,role" },
          );
      }

      // Sign in
      const anonClient = getAnonClient();
      const { data: session, error: signErr } =
        await anonClient.auth.signInWithPassword({ email, password });

      if (signErr) {
        console.log("Sign-in failed:", signErr.message);
        return { session: null, userId, error: signErr.message };
      }

      return { session: session.session, userId, error: null };
    }

    // Verified caller identity from the request's own sign-in token.
    async function getVerifiedCallerId(): Promise<string | null> {
      const authHeader = req.headers.get("Authorization") || "";
      if (!authHeader.startsWith("Bearer ")) return null;
      const callerJwt = authHeader.replace("Bearer ", "").trim();
      if (!callerJwt) return null;
      // getUser verifies the token with the auth server (getClaims is not
      // available in this SDK version).
      const { data: userData, error: userError } =
        await getRequestAuthClient().auth.getUser(callerJwt);
      const sub = userData?.user?.id;
      return userError || !sub ? null : sub;
    }

    // Platform admins, the school's owner and the school's administrators may
    // manage a school's learner accounts. Decided from the database, never the request.
    async function callerManagesSchool(callerId: string, schoolId: string | null) {
      const { data: adminRole } = await supabase
        .from("user_roles").select("role")
        .eq("user_id", callerId).eq("role", "admin").maybeSingle();
      if (adminRole) return true;
      if (!schoolId) return false;
      const { data: school } = await supabase
        .from("schools").select("owner_id").eq("id", schoolId).maybeSingle();
      if (school?.owner_id === callerId) return true;
      const { data: schoolAdmin } = await supabase
        .from("school_administrators").select("id")
        .eq("school_id", schoolId).eq("user_id", callerId).maybeSingle();
      return !!schoolAdmin;
    }

    // ==================== REGISTER ====================
    if (action === "register") {
      if (!learner_id) {
        return jsonResponse({ error: "learner_id is required" }, 400);
      }

      // Only a signed-in manager of the learner's school may create the
      // learner's sign-in account.
      const registerCallerId = await getVerifiedCallerId();
      if (!registerCallerId) {
        return jsonResponse({ error: "Unauthorized" }, 401);
      }

      const { data: learner, error: lErr } = await supabase
        .from("school_learners")
        .select("*, schools:school_id(school_code, name)")
        .eq("id", learner_id)
        .maybeSingle();

      // Same response for missing and unauthorized records (no enumeration).
      if (lErr || !learner || !(await callerManagesSchool(registerCallerId, learner.school_id))) {
        return jsonResponse({ error: "Unauthorized" }, 401);
      }

      if (learner.auth_user_id) {
        return jsonResponse({ success: true, message: "Already registered" });
      }

      const schoolData = learner.schools as any;
      const email = buildEmail(
        learner.learner_uid,
        schoolData?.school_code || "unknown",
      );

      const result = await ensureAuthAndSignIn(email, learner.secret_code, {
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
          { error: "All fields are required: school_code, learner_uid, secret_code" },
          400,
        );
      }

      const sc = school_code.toUpperCase().trim();
      const uid = learner_uid.toUpperCase().trim();
      const code = secret_code.toUpperCase().trim();

      const { data: school } = await supabase
        .from("schools")
        .select("id, school_code")
        .eq("school_code", sc)
        .single();

      if (!school) {
        return jsonResponse({ error: "School not found. Check your school code." }, 404);
      }

      const { data: learner } = await supabase
        .from("school_learners")
        .select("*")
        .eq("school_id", school.id)
        .eq("learner_uid", uid)
        .single();

      if (!learner) {
        return jsonResponse({ error: "Learner ID not found in this school." }, 404);
      }

      if (learner.status !== "active") {
        return jsonResponse({ error: "Your account has been suspended. Contact your school." }, 403);
      }

      if (learner.secret_code !== code) {
        return jsonResponse({ error: "Invalid secret code." }, 401);
      }

      const email = buildEmail(uid, school.school_code);

      if (learner.auth_user_id) {
        await supabase.auth.admin.updateUserById(learner.auth_user_id, { password: code });

        const { data: authUser } = await supabase.auth.admin.getUserById(learner.auth_user_id);
        const signEmail = authUser?.user?.email || email;

        const anonClient = getAnonClient();
        const { data: session, error: signErr } =
          await anonClient.auth.signInWithPassword({ email: signEmail, password: code });

        if (signErr) {
          return jsonResponse({ error: "Login failed. Try again or contact your school." }, 401);
        }

        return jsonResponse({
          success: true,
          session: session.session,
          learner: { id: learner.id, full_name: learner.full_name, class_name: learner.class_name, school_id: learner.school_id },
        });
      }

      const result = await ensureAuthAndSignIn(email, code, {
        first_name: learner.full_name?.split(" ")[0] || learner.full_name,
        last_name: learner.full_name?.split(" ").slice(1).join(" ") || "",
        is_learner: true,
        school_id: learner.school_id,
      });

      if (result.userId) {
        await supabase.from("school_learners").update({ auth_user_id: result.userId }).eq("id", learner.id);
      }

      if (result.error) {
        return jsonResponse({ error: "Login failed: " + result.error }, 401);
      }

      return jsonResponse({
        success: true,
        session: result.session,
        learner: { id: learner.id, full_name: learner.full_name, class_name: learner.class_name, school_id: learner.school_id },
      });

      // ==================== RESET PASSWORD ====================
    } else if (action === "reset_password") {
      // Authorization: only the learner themselves OR a school admin
      // (owner/administrator of the learner's school) may reset the password.
      if (!learner_id || !secret_code) {
        return jsonResponse({ error: "learner_id and secret_code are required" }, 400);
      }

      // Require authenticated caller
      const authHeader = req.headers.get("Authorization") || "";
      if (!authHeader.startsWith("Bearer ")) {
        return jsonResponse({ error: "Unauthorized" }, 401);
      }
      const callerJwt = authHeader.replace("Bearer ", "").trim();
      const requestAuthClient = getRequestAuthClient();
      const { data: claimsData, error: claimsError } =
        await requestAuthClient.auth.getClaims(callerJwt);
      const callerId = claimsData?.claims?.sub as string | undefined;
      if (claimsError || !callerId) {
        return jsonResponse({ error: "Unauthorized" }, 401);
      }

      const { data: learner } = await supabase
        .from("school_learners")
        .select("auth_user_id, school_id")
        .eq("id", learner_id)
        .single();

      if (!learner) {
        // Generic response to avoid enumeration
        return jsonResponse({ error: "Unauthorized" }, 401);
      }

      // Check if caller is the learner themselves
      let authorized = learner.auth_user_id && learner.auth_user_id === callerId;

      // Or a global admin
      if (!authorized) {
        const { data: adminRole } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", callerId)
          .eq("role", "admin")
          .maybeSingle();
        if (adminRole) authorized = true;
      }

      // Or the owner of the learner's school
      if (!authorized && learner.school_id) {
        const { data: school } = await supabase
          .from("schools")
          .select("owner_id")
          .eq("id", learner.school_id)
          .maybeSingle();
        if (school?.owner_id === callerId) authorized = true;
      }

      // Or a school administrator for that school
      if (!authorized && learner.school_id) {
        const { data: schoolAdmin } = await supabase
          .from("school_administrators")
          .select("id")
          .eq("school_id", learner.school_id)
          .eq("user_id", callerId)
          .maybeSingle();
        if (schoolAdmin) authorized = true;
      }

      if (!authorized) {
        return jsonResponse({ error: "Unauthorized" }, 401);
      }

      if (learner.auth_user_id) {
        await supabase.auth.admin.updateUserById(learner.auth_user_id, { password: secret_code });
      }

      return jsonResponse({ success: true });

      // ==================== TEACHER LOGIN ====================
    } else if (action === "teacher_login") {
      const sc = normalizeCredential(school_code);
      const teacherIdentifier = (teacher_uid || learner_uid || "").toString().trim();
      const tu = normalizeCredential(teacherIdentifier);
      const tc = normalizeCredential(secret_code);

      if (!sc || !tu || !tc) {
        return authFailure("School Code, Teacher ID and Secret Code are required.");
      }

      const { data: tSchool, error: schoolErr } = await supabase
        .from("schools")
        .select("id, school_code, name, slug, category, district, curriculum, is_verified, is_active")
        .eq("school_code", sc)
        .maybeSingle();

      if (schoolErr) {
        console.error("Teacher login school lookup failed", {
          schoolCode: sc,
          error: schoolErr.message,
        });
        return authFailure("School not found. Check your school code.");
      }

      if (!tSchool) {
        return authFailure("School not found. Check your school code.");
      }

      let teacher: any = null;

      const { data: teacherExact, error: teacherExactErr } = await supabase
        .from("school_teachers")
        .select("*")
        .eq("school_id", tSchool.id)
        .eq("teacher_uid", tu)
        .maybeSingle();

      if (teacherExactErr) {
        console.error("Teacher exact lookup failed", {
          schoolId: tSchool.id,
          error: teacherExactErr.message,
        });
      }

      teacher = teacherExact;

      if (!teacher) {
        const { data: teacherCaseInsensitive, error: teacherCaseErr } = await supabase
          .from("school_teachers")
          .select("*")
          .eq("school_id", tSchool.id)
          .ilike("teacher_uid", tu)
          .maybeSingle();

        if (teacherCaseErr) {
          console.error("Teacher case-insensitive lookup failed", {
            schoolId: tSchool.id,
            error: teacherCaseErr.message,
          });
        }

        teacher = teacherCaseInsensitive;
      }

      if (!teacher) {
        return authFailure("Teacher not found.");
      }

      if (!teacher.school_id) {
        return authFailure("This teacher is not assigned to a school. Contact your administrator.");
      }

      if (teacher.school_id !== tSchool.id) {
        return authFailure("Teacher not found.");
      }

      if (!teacher.secret_code) {
        return authFailure("Your account has not been set up yet. Contact your school administrator.");
      }

      if (teacher.status !== "active") {
        return authFailure("Your account has been suspended. Contact your school.");
      }

      if (teacher.secret_code !== tc) {
        return authFailure("Invalid credentials");
      }

      const teacherMetadata = {
        first_name: teacher.full_name?.split(" ")[0] || teacher.full_name,
        last_name: teacher.full_name?.split(" ").slice(1).join(" ") || "",
        is_teacher: true,
        school_id: teacher.school_id,
        teacher_id: teacher.id,
      };
      const teacherAuthEmail = buildEmail(teacher.teacher_uid || teacher.id, tSchool.school_code);

      let teacherUserId = teacher.user_id || null;
      let teacherSession = null;

      if (teacher.user_id) {
        const { error: updateAuthErr } = await supabase.auth.admin.updateUserById(
          teacher.user_id,
          {
            email: teacherAuthEmail,
            email_confirm: true,
            password: tc,
            user_metadata: teacherMetadata,
          },
        );

        if (updateAuthErr) {
          console.error("Teacher auth sync failed", {
            teacherId: teacher.id,
            error: updateAuthErr.message,
          });
          teacherUserId = null;
        } else {
          const anonClient = getAnonClient();
          const { data: signInData, error: signErr } =
            await anonClient.auth.signInWithPassword({
              email: teacherAuthEmail,
              password: tc,
            });

          if (signErr) {
            console.error("Teacher sign-in failed", {
              teacherId: teacher.id,
              error: signErr.message,
            });
            return authFailure("Invalid credentials");
          }

          teacherSession = signInData.session;
        }
      }

      if (!teacherSession) {
        const result = await ensureAuthAndSignIn(
          teacherAuthEmail,
          tc,
          teacherMetadata,
        );

        if (result.error || !result.userId || !result.session) {
          console.error("Teacher auth creation/sign-in failed", {
            teacherId: teacher.id,
            error: result.error,
          });
          return authFailure(
            result.error === "Invalid login credentials"
              ? "Invalid credentials"
              : "Login failed. Contact your school administrator.",
          );
        }

        teacherUserId = result.userId;
        teacherSession = result.session;
      }

      if (teacherUserId) {
        const { error: teacherUpdateErr } = await supabase
          .from("school_teachers")
          .update({ user_id: teacherUserId, email: teacherAuthEmail })
          .eq("id", teacher.id);

        if (teacherUpdateErr) {
          console.error("Teacher record sync failed", {
            teacherId: teacher.id,
            error: teacherUpdateErr.message,
          });
        }

        await supabase
          .from("user_roles")
          .upsert(
            { user_id: teacherUserId, role: "user" },
            { onConflict: "user_id,role" },
          );
      }

      const schoolInfo = {
        id: tSchool.id,
        name: tSchool.name,
        school_code: tSchool.school_code,
        slug: tSchool.slug,
        category: tSchool.category,
        district: tSchool.district,
        curriculum: tSchool.curriculum,
        is_verified: tSchool.is_verified,
        is_active: tSchool.is_active,
      };
      const teacherInfo = {
        id: teacher.id,
        full_name: teacher.full_name,
        school_id: teacher.school_id,
        teacher_uid: teacher.teacher_uid,
        class_ids: teacher.class_ids || [],
        subjects: teacher.subjects || [],
        class_names: teacher.class_names || [],
        user_id: teacherUserId,
      };

      return jsonResponse({
        success: true,
        session: teacherSession,
        school: schoolInfo,
        teacher: teacherInfo,
      });
    } else if (action === "teacher_context") {
      const schoolId = (body.school_id || "").toString().trim();
      if (!schoolId) {
        return authFailure("school_id is required.");
      }

      const authClient = getRequestAuthClient();
      const { data: authData, error: authError } = await authClient.auth.getUser();

      if (authError || !authData.user) {
        console.error("Teacher context auth failed", { error: authError?.message });
        return authFailure("Please sign in again.");
      }

      const authUser = authData.user;
      const metadataTeacherId = typeof authUser.user_metadata?.teacher_id === "string"
        ? authUser.user_metadata.teacher_id
        : null;

      // An account that never completed email confirmation is NOT authenticated
      // enough for a protected dashboard.
      if (!authUser.email_confirmed_at && !authUser.confirmed_at) {
        return authFailure("Please confirm your email address to finish registering.");
      }

      // A school owner is never converted into an invited teacher account.
      const { data: ownedSchool } = await supabase
        .from("schools")
        .select("id")
        .eq("id", schoolId)
        .eq("owner_id", authUser.id)
        .maybeSingle();

      if (ownedSchool) {
        return jsonResponse({
          success: false,
          is_owner: true,
          error: "You own this school — use the School Dashboard.",
        });
      }

      let teacherQuery = supabase
        .from("school_teachers")
        .select("*")
        .eq("school_id", schoolId)
        .eq("user_id", authUser.id)
        .maybeSingle();

      let { data: teacher, error: teacherError } = await teacherQuery;

      if ((teacherError || !teacher) && metadataTeacherId) {
        const fallbackResult = await supabase
          .from("school_teachers")
          .select("*")
          .eq("id", metadataTeacherId)
          .eq("school_id", schoolId)
          .eq("user_id", authUser.id)
          .maybeSingle();

        teacher = fallbackResult.data;
        teacherError = fallbackResult.error;
      }

      if (teacherError) {
        console.error("Teacher context lookup failed", {
          userId: authUser.id,
          schoolId,
          error: teacherError.message,
        });
        return authFailure("Unable to load teacher information.");
      }

      // Invited teachers live in school_teacher_employments / school_members —
      // the same records the School → Teachers page reads. Use them as the
      // authoritative membership check instead of requiring a school_teachers row.
      if (!teacher) {
        const [{ data: employment }, { data: member }, { data: profile }] = await Promise.all([
          supabase
            .from("school_teacher_employments")
            .select("*")
            .eq("school_id", schoolId)
            .eq("user_id", authUser.id)
            .eq("status", "active")
            .maybeSingle(),
          supabase
            .from("school_members")
            .select("role, status")
            .eq("school_id", schoolId)
            .eq("user_id", authUser.id)
            .maybeSingle(),
          supabase
            .from("profiles")
            .select("first_name, last_name, email")
            .eq("id", authUser.id)
            .maybeSingle(),
        ]);

        const memberIsStaff = !!member &&
          (member.status ? member.status === "active" : true) &&
          ["teacher", "staff", "school_admin", "admin", "owner"].includes(
            (member.role || "").toLowerCase(),
          );

        if (employment || memberIsStaff) {
          const fullName = [profile?.first_name, profile?.last_name]
            .filter(Boolean)
            .join(" ")
            .trim();

          teacher = {
            id: employment?.id ?? `member:${authUser.id}`,
            full_name: fullName || profile?.email || authUser.email || "Teacher",
            school_id: schoolId,
            teacher_uid: null,
            class_ids: [],
            class_names: [],
            subjects: employment?.subjects ?? [],
            user_id: authUser.id,
          };
        }
      }

      if (!teacher) {
        return authFailure("This teacher is not assigned to a school. Contact your administrator.");
      }

      if (teacher.status && teacher.status !== "active") {
        return authFailure("Your teaching account at this school is not active.");
      }

      if (!teacher.user_id && !String(teacher.id).startsWith("member:")) {
        const { error: syncError } = await supabase
          .from("school_teachers")
          .update({ user_id: authUser.id })
          .eq("id", teacher.id);

        if (syncError) {
          console.error("Teacher context sync failed", {
            teacherId: teacher.id,
            userId: authUser.id,
            error: syncError.message,
          });
        } else {
          teacher.user_id = authUser.id;
        }
      }

      const { data: school, error: schoolLookupError } = await supabase
        .from("schools")
        .select("id, name, school_code, slug, category, district, curriculum, is_verified, is_active")
        .eq("id", teacher.school_id)
        .maybeSingle();

      if (schoolLookupError || !school) {
        console.error("Teacher context school lookup failed", {
          teacherId: teacher.id,
          schoolId: teacher.school_id,
          error: schoolLookupError?.message,
        });
        return authFailure("School not found.");
      }

      return jsonResponse({
        success: true,
        school: {
          id: school.id,
          name: school.name,
          school_code: school.school_code,
          slug: school.slug,
          category: school.category,
          district: school.district,
          curriculum: school.curriculum,
          is_verified: school.is_verified,
          is_active: school.is_active,
        },
        teacher: {
          id: teacher.id,
          full_name: teacher.full_name,
          school_id: teacher.school_id,
          teacher_uid: teacher.teacher_uid,
          class_ids: teacher.class_ids || [],
          class_names: teacher.class_names || [],
          subjects: teacher.subjects || [],
          user_id: teacher.user_id || authUser.id,
        },
      });
    }

    return jsonResponse({ error: "Invalid action" }, 400);
  } catch (err) {
    console.error("learner-auth error:", err);
    return jsonResponse(
      {
        success: false,
        error: "Unable to complete sign in right now. Please try again.",
      },
      200,
    );
  }
});
