import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

/**
 * Shared in-memory school database for the enrollment and class-assignment tests:
 * minimal platform tables + the real migration SQL, with signed-in roles and RLS.
 */
const migration = (() => {
  const found = readdirSync("supabase/migrations")
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .reverse()
    .map((f) => readFileSync(`supabase/migrations/${f}`, "utf8"))
    .find((sql) => sql.includes("school_learner_enrollment_events") && sql.includes("FUNCTION public.change_learner_enrollment_mode"));
  if (found) return found;
  const draft = "/tmp/enroll/migration.sql";
  if (existsSync(draft)) return readFileSync(draft, "utf8");
  throw new Error("enrollment migration not found");
})();
/** Class duplicates, learner class/stream/subject assignments and teacher visibility. */
export const assignmentMigration = (() => {
  const found = readdirSync("supabase/migrations")
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .reverse()
    .map((f) => readFileSync(`supabase/migrations/${f}`, "utf8"))
    .find((sql) => sql.includes("FUNCTION public.update_learner_assignment"));
  if (found) return found;
  const draft = "/tmp/assign/migration.sql";
  if (existsSync(draft)) return readFileSync(draft, "utf8");
  throw new Error("class assignment migration not found");
})();
/** Per-class teacher assignments (streams + subjects), class-teacher uniqueness and learner subject limits. */
export const teacherAssignmentMigration = (() => {
  const found = readdirSync("supabase/migrations")
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .reverse()
    .map((f) => readFileSync(`supabase/migrations/${f}`, "utf8"))
    .find((sql) => sql.includes("FUNCTION public.teacher_class_assignments_sync"));
  if (found) return found;
  const draft = "/tmp/assign2/migration.sql";
  if (existsSync(draft)) return readFileSync(draft, "utf8");
  throw new Error("teacher class assignment migration not found");
})();
const respondToInvitation = readFileSync("src/lib/__fixtures__/respond_to_invitation.sql", "utf8");

export const A = "00000000-0000-0000-0000-00000000000a";
export const B = "00000000-0000-0000-0000-00000000000b";
export const ownerA = "00000000-0000-0000-0000-0000000000a0";
export const ownerB = "00000000-0000-0000-0000-0000000000b0";
export const john = "00000000-0000-0000-0000-000000000001";
export const mary = "00000000-0000-0000-0000-000000000002";
export const peter = "00000000-0000-0000-0000-000000000003";
export const teacherA = "00000000-0000-0000-0000-0000000000c1";
export const stranger = "00000000-0000-0000-0000-0000000000d1";
export const classP5 = "00000000-0000-0000-0000-0000000000f5";

export async function setup() {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    GRANT USAGE ON SCHEMA auth TO authenticated, anon;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
    CREATE TABLE auth.users (id uuid PRIMARY KEY, email text);
    CREATE TYPE public.app_role AS ENUM ('user','exam_board','admin','school_admin');
    CREATE TABLE public.user_roles (user_id uuid, role app_role);
    CREATE FUNCTION public.has_role(_user_id uuid, _role app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO public AS $$
      SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role) $$;
    CREATE TABLE public.schools (id uuid PRIMARY KEY, name text, slug text, logo_url text, school_code text,
      status text DEFAULT 'approved', is_active boolean DEFAULT true, owner_id uuid);
    CREATE TABLE public.profiles (id uuid PRIMARY KEY, first_name text, last_name text, email text, whatsapp text, avatar_url text, account_type text);
    CREATE TABLE public.school_members (id uuid DEFAULT gen_random_uuid(), user_id uuid, school_id uuid, role text, status text DEFAULT 'pending',
      created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now(), UNIQUE (user_id, school_id, role));
    CREATE TABLE public.notifications (id uuid DEFAULT gen_random_uuid(), user_id uuid, type text, related_id uuid, related_type text, message text);
    CREATE TABLE public.organization_invitations (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), org_type text DEFAULT 'school', org_id uuid,
      role text DEFAULT 'teacher', invited_by uuid, email text, phone text, first_name text, last_name text, metadata jsonb DEFAULT '{}',
      token text DEFAULT md5(random()::text), status text DEFAULT 'pending', expires_at timestamptz DEFAULT now() + interval '7 days',
      accepted_by_user_id uuid, accepted_at timestamptz, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
    CREATE TABLE public.school_teacher_employments (id uuid DEFAULT gen_random_uuid(), user_id uuid, school_id uuid, status text, role_title text,
      department text, subjects text[] DEFAULT '{}', class_names text[] DEFAULT '{}', streams text[] DEFAULT '{}', started_at timestamptz,
      ended_at timestamptz, invited_by uuid, invitation_id uuid, updated_at timestamptz);
    CREATE TABLE public.school_teachers (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), full_name text, user_id uuid, school_id uuid, status text, class_names text[] DEFAULT '{}', class_ids text[] DEFAULT '{}', subjects text[] DEFAULT '{}');
    CREATE TABLE public.school_classes (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid, name text NOT NULL, level text,
      streams text[] NOT NULL DEFAULT '{}', subject_ids uuid[] NOT NULL DEFAULT '{}');
    CREATE TABLE public.school_subjects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid, name text, display_order int DEFAULT 0);
    CREATE TABLE public.school_learners (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid REFERENCES public.schools(id), user_id uuid, learner_uid text UNIQUE,
      secret_code text, full_name text, class_id uuid, class_name text, gender text, parent_contact text, status text DEFAULT 'active',
      enrollment_type text DEFAULT 'internal', application_id uuid, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now(),
      auth_user_id uuid, stream text, level text, requested_at timestamptz, approved_at timestamptz, approved_by uuid, ended_at timestamptz,
      rejection_reason text, request_note text, invitation_id uuid, curriculum_id uuid,
      CHECK (enrollment_type IN ('internal','application','request','invite')),
      CHECK (status IN ('pending_request','pending_invite','active','suspended','graduated','rejected','ended','left')));
    CREATE UNIQUE INDEX uq_school_learner_live ON public.school_learners (school_id, coalesce(auth_user_id, user_id))
      WHERE status IN ('pending_request','pending_invite','active','suspended') AND coalesce(auth_user_id, user_id) IS NOT NULL;
    CREATE TABLE public.school_resources (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid, class_id uuid, class_name text,
      is_public boolean DEFAULT false, title text);
    CREATE TABLE public.school_quizzes (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid, class_id uuid, class_name text,
      is_active boolean DEFAULT true, title text);

    CREATE FUNCTION public.normalize_class_label(_label text) RETURNS text LANGUAGE plpgsql IMMUTABLE AS $f$
    DECLARE t text := lower(coalesce(_label, ''));
    BEGIN
      t := regexp_replace(t, '\\mprimary\\M', 'p', 'g'); t := regexp_replace(t, '\\msenior\\M', 's', 'g');
      t := regexp_replace(t, '\\mfive\\M', '5', 'g'); t := regexp_replace(t, '\\mone\\M', '1', 'g');
      RETURN regexp_replace(t, '[^a-z0-9]', '', 'g');
    END; $f$;
    CREATE FUNCTION public.can_manage_school(_school_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO public AS $$
      SELECT EXISTS (SELECT 1 FROM public.school_members m JOIN public.schools s ON s.id = m.school_id
        WHERE m.school_id = _school_id AND m.user_id = auth.uid() AND m.role IN ('owner','administrator')
          AND m.status = 'active' AND s.status = 'approved') OR public.has_role(auth.uid(), 'admin') $$;
    CREATE FUNCTION public.is_school_owner(_school_id uuid, _user_id uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
      SELECT EXISTS (SELECT 1 FROM public.schools WHERE id = _school_id AND owner_id = _user_id) $$;
    CREATE FUNCTION public.can_request_to_join_school(_school_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO public AS $$
      SELECT auth.uid() IS NOT NULL
        AND coalesce((SELECT account_type = 'learner' FROM public.profiles WHERE id = auth.uid()), false)
        AND EXISTS (SELECT 1 FROM public.schools s WHERE s.id = _school_id AND s.status = 'approved' AND coalesce(s.is_active, false))
        AND NOT EXISTS (SELECT 1 FROM public.school_learners l WHERE l.school_id = _school_id
          AND coalesce(l.auth_user_id, l.user_id) = auth.uid() AND l.status IN ('pending_request','pending_invite','active','suspended')) $$;
    CREATE FUNCTION public.generate_learner_uid(c text) RETURNS text LANGUAGE sql AS $$ SELECT c || '-' || substr(md5(random()::text), 1, 8) $$;
    CREATE FUNCTION public.generate_secret_code() RETURNS text LANGUAGE sql AS $$ SELECT substr(md5(random()::text), 1, 8) $$;
    CREATE FUNCTION public.is_school_teacher_any(_u uuid, _s uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
      SELECT EXISTS (SELECT 1 FROM public.school_teacher_employments WHERE user_id = _u AND school_id = _s AND status = 'active') $$;
    CREATE FUNCTION public.teacher_assigned_class_keys(_user_id uuid, _school_id uuid) RETURNS text[] LANGUAGE sql STABLE AS $$
      SELECT coalesce(array_agg(DISTINCT public.normalize_class_label(x)), '{}') FROM public.school_teacher_employments e, unnest(e.class_names) x
       WHERE e.user_id = _user_id AND e.school_id = _school_id AND e.status = 'active' $$;
    CREATE FUNCTION public.set_learner_enrollment_status(_enrollment_id uuid, _status text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public AS $$
    DECLARE v_school uuid; v_user uuid; v_self boolean;
    BEGIN
      SELECT school_id, coalesce(auth_user_id, user_id) INTO v_school, v_user FROM public.school_learners WHERE id = _enrollment_id;
      IF v_school IS NULL THEN RAISE EXCEPTION 'Enrollment not found'; END IF;
      v_self := (v_user = auth.uid());
      IF NOT (v_self OR public.can_manage_school(v_school)) THEN RAISE EXCEPTION 'Not authorized'; END IF;
      IF v_self AND _status NOT IN ('left') THEN RAISE EXCEPTION 'Learners can only leave a school'; END IF;
      UPDATE public.school_learners SET status = _status,
        ended_at = CASE WHEN _status IN ('ended','left','graduated') THEN now() ELSE NULL END, updated_at = now()
       WHERE id = _enrollment_id;
    END; $$;

    ALTER TABLE public.school_learners ENABLE ROW LEVEL SECURITY;
    CREATE POLICY "Approved owners manage learners" ON public.school_learners FOR ALL TO authenticated
      USING (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_learners.school_id AND s.owner_id = auth.uid()))
      WITH CHECK (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_learners.school_id AND s.owner_id = auth.uid()));
    CREATE POLICY "Learners read own record" ON public.school_learners FOR SELECT USING (auth_user_id = auth.uid());
    ALTER TABLE public.school_resources ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.school_quizzes ENABLE ROW LEVEL SECURITY;
    GRANT USAGE ON SCHEMA public TO authenticated, anon;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.school_learners, public.school_resources, public.school_quizzes TO authenticated;
    GRANT SELECT ON public.schools, public.school_subjects, public.profiles TO authenticated;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.school_classes TO authenticated;
    ALTER TABLE public.school_classes ENABLE ROW LEVEL SECURITY;
    CREATE POLICY "Anyone can view classes" ON public.school_classes FOR SELECT USING (true);
    CREATE POLICY "Approved owners manage classes" ON public.school_classes FOR ALL TO authenticated
      USING (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_classes.school_id AND s.owner_id = auth.uid()))
      WITH CHECK (EXISTS (SELECT 1 FROM public.schools s WHERE s.id = school_classes.school_id AND s.owner_id = auth.uid()));

    INSERT INTO public.schools (id, name, slug, school_code, owner_id) VALUES
      ('${A}', 'Green Valley Academy', 'green-valley', 'GVA', '${ownerA}'),
      ('${B}', 'Kampala High School', 'kampala-high', 'KHS', '${ownerB}');
    INSERT INTO public.school_members (user_id, school_id, role, status) VALUES
      ('${ownerA}', '${A}', 'owner', 'active'), ('${ownerB}', '${B}', 'owner', 'active');
    INSERT INTO public.profiles (id, first_name, last_name, email, account_type) VALUES
      ('${john}', 'John', 'Okello', 'john@x.test', 'learner'),
      ('${mary}', 'Mary', 'Nambi', 'mary@x.test', 'learner'),
      ('${peter}', 'Peter', 'Mugisha', 'peter@x.test', 'learner');
    INSERT INTO auth.users VALUES ('${john}', 'john@x.test'), ('${mary}', 'mary@x.test'), ('${peter}', 'peter@x.test');
    INSERT INTO public.school_classes VALUES ('${classP5}', '${A}', 'Primary Five', 'primary');
    INSERT INTO public.school_teacher_employments (user_id, school_id, status, class_names) VALUES ('${teacherA}', '${A}', 'active', '{"P5"}');
    INSERT INTO public.school_resources (school_id, class_id, class_name, title) VALUES
      ('${A}', '${classP5}', 'Primary Five', 'P5 notes'),
      ('${A}', NULL, 'Primary One', 'P1 notes'),
      ('${A}', NULL, NULL, 'Staff-only school file');
    INSERT INTO public.school_quizzes (school_id, class_name, title) VALUES ('${A}', 'P.5', 'P5 quiz'), ('${A}', 'P1', 'P1 quiz');
  `);
  await db.exec(migration);
  await db.exec(respondToInvitation);
  await db.exec(assignmentMigration);
  await db.exec(teacherAssignmentMigration);
  return db;
}

/** Run SQL as a signed-in user, with RLS applied. */
export async function as<T = any>(db: PGlite, uid: string, sql: string, params: unknown[] = []) {
  await db.exec(`RESET ROLE; SELECT set_config('test.uid', '${uid}', false); SET ROLE authenticated;`);
  try {
    return (await db.query<T>(sql, params)).rows;
  } finally {
    await db.exec("RESET ROLE");
  }
}

export async function rejects(p: Promise<unknown>, re: RegExp) {
  await assert.rejects(p, (e: any) => re.test(String(e?.message)));
}

export const enrollmentAt = async (db: PGlite, uid: string, school: string) =>
  (await db.query<any>(
    `SELECT * FROM school_learners WHERE school_id = $1 AND coalesce(auth_user_id, user_id) = $2 ORDER BY created_at DESC LIMIT 1`,
    [school, uid],
  )).rows[0];

export const stats = async (db: PGlite, owner: string, school: string) =>
  (await as(db, owner, `SELECT * FROM school_enrollment_stats($1)`, [school]))[0];

export const join = (db: PGlite, uid: string, school: string, mode: string) =>
  as(db, uid, `SELECT request_to_join_school($1, NULL, NULL, $2) AS id`, [school, mode]);

export const approve = (db: PGlite, owner: string, id: string, mode: string | null, note: string | null, cls: string | null = null) =>
  as(db, owner, `SELECT respond_to_join_request($1, true, NULL, $2, NULL, NULL, NULL, $3, $4) AS r`, [id, cls, mode, note]);
