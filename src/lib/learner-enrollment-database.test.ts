import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

/**
 * Physical / online learner enrollment, transfers, conversions and access rules,
 * exercised against the real migration SQL with signed-in roles and RLS.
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
const respondToInvitation = readFileSync("src/lib/__fixtures__/respond_to_invitation.sql", "utf8");

const A = "00000000-0000-0000-0000-00000000000a";
const B = "00000000-0000-0000-0000-00000000000b";
const ownerA = "00000000-0000-0000-0000-0000000000a0";
const ownerB = "00000000-0000-0000-0000-0000000000b0";
const john = "00000000-0000-0000-0000-000000000001";
const mary = "00000000-0000-0000-0000-000000000002";
const peter = "00000000-0000-0000-0000-000000000003";
const teacherA = "00000000-0000-0000-0000-0000000000c1";
const stranger = "00000000-0000-0000-0000-0000000000d1";
const classP5 = "00000000-0000-0000-0000-0000000000f5";

async function setup() {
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
    CREATE TABLE public.school_teachers (user_id uuid, school_id uuid, status text, class_names text[] DEFAULT '{}', class_ids text[] DEFAULT '{}');
    CREATE TABLE public.school_classes (id uuid PRIMARY KEY, school_id uuid, name text, level text);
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
    GRANT SELECT ON public.schools, public.school_classes TO authenticated;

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
  return db;
}

/** Run SQL as a signed-in user, with RLS applied. */
async function as<T = any>(db: PGlite, uid: string, sql: string, params: unknown[] = []) {
  await db.exec(`RESET ROLE; SELECT set_config('test.uid', '${uid}', false); SET ROLE authenticated;`);
  try {
    return (await db.query<T>(sql, params)).rows;
  } finally {
    await db.exec("RESET ROLE");
  }
}

async function rejects(p: Promise<unknown>, re: RegExp) {
  await assert.rejects(p, (e: any) => re.test(String(e?.message)));
}

const enrollmentAt = async (db: PGlite, uid: string, school: string) =>
  (await db.query<any>(
    `SELECT * FROM school_learners WHERE school_id = $1 AND coalesce(auth_user_id, user_id) = $2 ORDER BY created_at DESC LIMIT 1`,
    [school, uid],
  )).rows[0];

const stats = async (db: PGlite, owner: string, school: string) =>
  (await as(db, owner, `SELECT * FROM school_enrollment_stats($1)`, [school]))[0];

const join = (db: PGlite, uid: string, school: string, mode: string) =>
  as(db, uid, `SELECT request_to_join_school($1, NULL, NULL, $2) AS id`, [school, mode]);

const approve = (db: PGlite, owner: string, id: string, mode: string | null, note: string | null, cls: string | null = null) =>
  as(db, owner, `SELECT respond_to_join_request($1, true, NULL, $2, NULL, NULL, NULL, $3, $4) AS r`, [id, cls, mode, note]);

test("1-3: an independent learner joins as an Online Learner and is not counted as physical", async () => {
  const db = await setup();
  const [{ id }] = await join(db, john, A, "online");
  assert.equal((await stats(db, ownerA, A)).pending, 1);
  await approve(db, ownerA, id, null, null, "Primary Five");
  const row = await enrollmentAt(db, john, A);
  assert.equal(row.status, "active");
  assert.equal(row.learning_mode, "online");
  const s = await stats(db, ownerA, A);
  assert.equal(s.physical_active, 0);
  assert.equal(s.online_active, 1);
  assert.equal(s.unique_learners, 1);
});

test("4: a physical admission requires the school's verification and records the verifier", async () => {
  const db = await setup();
  const [{ id }] = await join(db, mary, A, "physical");
  await rejects(approve(db, ownerA, id, null, null), /verified/i);
  await approve(db, ownerA, id, null, "Admission no. GVA/2026/014");
  const row = await enrollmentAt(db, mary, A);
  assert.equal(row.learning_mode, "physical");
  assert.equal(row.verified_by, ownerA);
  assert.equal(row.verification_note, "Admission no. GVA/2026/014");
  assert.equal((await stats(db, ownerA, A)).physical_active, 1);
});

test("5: a physical learner who leaves stays at the same school as an Online Learner after approval, with history", async () => {
  const db = await setup();
  const [{ id }] = await join(db, mary, A, "physical");
  await approve(db, ownerA, id, null, "Admission verified");
  await as(db, mary, `SELECT request_enrollment_mode_change($1, 'online', 'Moving to Gulu')`, [id]);
  let row = await enrollmentAt(db, mary, A);
  assert.equal(row.status, "pending_request");
  assert.equal(row.requested_mode, "online");
  assert.equal((await stats(db, ownerA, A)).physical_active, 0, "physical enrollment ended");
  await approve(db, ownerA, id, null, null);
  row = await enrollmentAt(db, mary, A);
  assert.equal(row.status, "active");
  assert.equal(row.learning_mode, "online");
  assert.equal(row.id, id, "same enrollment record, same account");
  const history = await as<any>(db, mary, `SELECT event_type, from_mode, to_mode FROM school_learner_enrollment_events WHERE enrollment_id = $1 ORDER BY created_at, event_type`, [id]);
  const types = history.map((h) => h.event_type);
  assert.ok(types.includes("mode_change_requested"));
  assert.ok(history.some((h) => h.event_type === "mode_changed" && h.from_mode === "physical" && h.to_mode === "online"));
});

test("5b: if the school declines online continuation, the learner's access ends but history stays", async () => {
  const db = await setup();
  const [{ id }] = await join(db, mary, A, "physical");
  await approve(db, ownerA, id, null, "Admission verified");
  await as(db, mary, `SELECT request_enrollment_mode_change($1, 'online')`, [id]);
  await as(db, ownerA, `SELECT respond_to_join_request($1, false, NULL, NULL, NULL, NULL, 'Online places full')`, [id]);
  const row = await enrollmentAt(db, mary, A);
  assert.equal(row.status, "left");
  assert.equal((await stats(db, ownerA, A)).former, 1);
  const n = await db.query<any>(`SELECT count(*)::int c FROM school_learner_enrollment_events WHERE enrollment_id = $1`, [id]);
  assert.ok(n.rows[0].c >= 3);
});

test("6-7: transfer A physical -> B physical while staying online at A, one account", async () => {
  const db = await setup();
  const [{ id: atA }] = await join(db, peter, A, "physical");
  await approve(db, ownerA, atA, null, "Admission verified");
  const [{ id: atB }] = await join(db, peter, B, "physical");
  await rejects(approve(db, ownerB, atB, null, "KHS admission"), /still a physical learner at Green Valley Academy/);
  await as(db, peter, `SELECT request_enrollment_mode_change($1, 'online', 'Transferring to KHS')`, [atA]);
  await approve(db, ownerB, atB, null, "KHS admission 22/118");
  await approve(db, ownerA, atA, null, null);
  const a = await enrollmentAt(db, peter, A);
  const b = await enrollmentAt(db, peter, B);
  assert.equal(a.learning_mode, "online");
  assert.equal(a.status, "active");
  assert.equal(b.learning_mode, "physical");
  assert.equal(b.status, "active");
  const mine = await as<any>(db, peter, `SELECT school_name, learning_mode, status FROM my_school_enrollments() ORDER BY school_name`);
  assert.deepEqual(mine.map((m) => `${m.school_name}:${m.learning_mode}:${m.status}`), [
    "Green Valley Academy:online:active",
    "Kampala High School:physical:active",
  ]);
  assert.equal((await stats(db, ownerA, A)).physical_active, 0);
  assert.equal((await stats(db, ownerB, B)).physical_active, 1);
});

test("8: online -> physical at the same school is an authorized, verified admin action without a new record", async () => {
  const db = await setup();
  const [{ id }] = await join(db, john, A, "online");
  await approve(db, ownerA, id, null, null);
  await rejects(as(db, ownerA, `SELECT change_learner_enrollment_mode($1, 'physical')`, [id]), /verified/i);
  await rejects(as(db, ownerB, `SELECT change_learner_enrollment_mode($1, 'physical', NULL, 'x')`, [id]), /Not authorized/);
  await as(db, ownerA, `SELECT change_learner_enrollment_mode($1, 'physical', now() - interval '2 days', 'Admission no. 77')`, [id]);
  const rows = (await db.query<any>(`SELECT * FROM school_learners WHERE school_id = $1`, [A])).rows;
  assert.equal(rows.length, 1, "no duplicate enrollment");
  assert.equal(rows[0].learning_mode, "physical");
  assert.equal(rows[0].verified_by, ownerA);
  const ev = (await db.query<any>(`SELECT * FROM school_learner_enrollment_events WHERE enrollment_id = $1 AND event_type = 'mode_changed'`, [id])).rows[0];
  assert.equal(ev.actor_id, ownerA);
  assert.equal(ev.note, "Admission no. 77");
  assert.ok(new Date(ev.effective_at).getTime() < Date.now() - 86_400_000);
});

test("8b: a learner can ask to become physical and keeps online access while the school verifies", async () => {
  const db = await setup();
  const [{ id }] = await join(db, john, A, "online");
  await approve(db, ownerA, id, null, null, "Primary Five");
  await as(db, john, `SELECT request_enrollment_mode_change($1, 'physical')`, [id]);
  assert.equal((await enrollmentAt(db, john, A)).status, "active");
  assert.equal((await stats(db, ownerA, A)).pending, 1);
  await approve(db, ownerA, id, null, "Report form seen");
  const row = await enrollmentAt(db, john, A);
  assert.equal(row.learning_mode, "physical");
  assert.equal(row.requested_mode, null);
});

test("10/13: online learners only reach content for their class; ending one school leaves the other intact", async () => {
  const db = await setup();
  const [{ id: onlineA }] = await join(db, john, A, "online");
  await approve(db, ownerA, onlineA, null, null, "Primary Five");
  const [{ id: physB }] = await join(db, john, B, "physical");
  await approve(db, ownerB, physB, null, "Admission verified");
  await db.exec(`INSERT INTO school_resources (school_id, title) VALUES ('${B}', 'KHS school-wide file')`);

  const titles = async () => (await as<any>(db, john, `SELECT title FROM school_resources ORDER BY title`)).map((r) => r.title);
  assert.deepEqual(await titles(), ["KHS school-wide file", "P5 notes"]);
  assert.deepEqual((await as<any>(db, john, `SELECT title FROM school_quizzes`)).map((r) => r.title), ["P5 quiz"]);

  const [{ id: physA }] = await join(db, mary, A, "physical");
  await approve(db, ownerA, physA, null, "Admission verified");
  assert.equal((await as<any>(db, mary, `SELECT title FROM school_resources`)).length, 3, "physical learners keep whole-school access");

  await as(db, ownerA, `SELECT set_learner_enrollment_status($1, 'ended')`, [onlineA]);
  assert.deepEqual(await titles(), ["KHS school-wide file"]);
  assert.equal((await enrollmentAt(db, john, B)).status, "active");
  assert.equal((await db.query<any>(`SELECT count(*)::int c FROM profiles WHERE id = $1`, [john])).rows[0].c, 1, "account kept");
  assert.ok((await db.query<any>(`SELECT count(*)::int c FROM school_learner_enrollment_events WHERE enrollment_id = $1`, [onlineA])).rows[0].c >= 3);
});

test("11: teachers see the enrollment type of learners in their classes only", async () => {
  const db = await setup();
  const [{ id: j }] = await join(db, john, A, "online");
  await approve(db, ownerA, j, null, null, "Primary Five");
  const [{ id: m }] = await join(db, mary, A, "physical");
  await approve(db, ownerA, m, null, "verified", "P5");
  const [{ id: p }] = await join(db, peter, A, "physical");
  await approve(db, ownerA, p, null, "verified", "Primary One");
  const rows = await as<any>(db, teacherA, `SELECT full_name, learning_mode FROM get_teacher_learners($1) ORDER BY full_name`, [A]);
  assert.deepEqual(rows.map((r) => `${r.full_name}:${r.learning_mode}`), ["John Okello:online", "Mary Nambi:physical"]);
  assert.deepEqual(await as(db, stranger, `SELECT * FROM get_teacher_learners($1)`, [A]), []);
});

test("14: direct attempts to change enrollment type, school, account or history are rejected", async () => {
  const db = await setup();
  const [{ id }] = await join(db, john, A, "online");
  await approve(db, ownerA, id, null, null);

  // Learner cannot write their own enrollment at all.
  const learnerUpdate = await as<any>(db, john, `UPDATE school_learners SET learning_mode = 'physical', class_name = 'S6' WHERE id = $1 RETURNING id`, [id]);
  assert.equal(learnerUpdate.length, 0);
  await rejects(as(db, john, `INSERT INTO school_learners (school_id, auth_user_id, user_id, full_name, status) VALUES ($1, $2, $2, 'x', 'active')`, [B, john]), /row-level security/);
  await rejects(as(db, john, `SELECT change_learner_enrollment_mode($1, 'physical', NULL, 'self')`, [id]), /Not authorized/);
  await rejects(as(db, john, `SELECT respond_to_join_request($1, true)`, [id]), /Not authorized/);
  await rejects(as(db, john, `INSERT INTO school_learner_enrollment_events (school_id, event_type) VALUES ($1, 'mode_changed')`, [A]), /permission denied/);
  await rejects(as(db, john, `SELECT _enrollment_action_begin('x', now())`), /permission denied/);

  // Even the school owner must use the enrollment actions and cannot move rows.
  await rejects(as(db, ownerA, `UPDATE school_learners SET learning_mode = 'physical' WHERE id = $1`, [id]), /enrollment actions/);
  await rejects(as(db, ownerA, `UPDATE school_learners SET school_id = $2 WHERE id = $1`, [id, B]), /cannot be moved/);
  await rejects(as(db, ownerA, `UPDATE school_learners SET auth_user_id = $2 WHERE id = $1`, [id, mary]), /another SOMA account/);
  // Another school's owner cannot see or touch it.
  assert.equal((await as<any>(db, ownerB, `UPDATE school_learners SET class_name = 'X' WHERE id = $1 RETURNING id`, [id])).length, 0);
  assert.equal((await as<any>(db, ownerB, `SELECT * FROM school_enrollment_stats($1)`, [A])).length, 0);
  assert.equal((await as<any>(db, ownerB, `SELECT * FROM school_learner_enrollment_events WHERE school_id = $1`, [A])).length, 0);
  assert.equal((await enrollmentAt(db, john, A)).learning_mode, "online");
});

test("15: invitations keep working and can grant online or physical enrollment", async () => {
  const db = await setup();
  const [{ token: onlineToken }] = await as<any>(db, ownerA, `SELECT * FROM invite_learner_to_school($1, $2, NULL, NULL, NULL, NULL, NULL, 'Primary Five', NULL, NULL, 'online')`, [A, john]);
  await as(db, john, `SELECT respond_to_invitation($1, true)`, [onlineToken]);
  assert.equal((await enrollmentAt(db, john, A)).learning_mode, "online");

  const [{ token: legacyToken }] = await as<any>(db, ownerB, `SELECT * FROM invite_learner_to_school($1, $2)`, [B, john]);
  await as(db, john, `SELECT respond_to_invitation($1, true)`, [legacyToken]);
  const b = await enrollmentAt(db, john, B);
  assert.equal(b.learning_mode, "physical", "invitations without a type stay physical as before");
  assert.equal(b.verified_by, ownerB);

  // A second physical school cannot be accepted until the first physical enrollment ends.
  const [{ token: physA }] = await as<any>(db, ownerA, `SELECT * FROM invite_learner_to_school($1, $2, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'physical')`, [A, mary]);
  await as(db, mary, `SELECT respond_to_invitation($1, true)`, [physA]);
  const [{ token: physB }] = await as<any>(db, ownerB, `SELECT * FROM invite_learner_to_school($1, $2)`, [B, mary]);
  await rejects(as(db, mary, `SELECT respond_to_invitation($1, true)`, [physB]), /still a physical learner/);
});

test("9: removing an ended enrollment keeps its history and the learner's account", async () => {
  const db = await setup();
  const [{ id }] = await join(db, john, A, "online");
  await approve(db, ownerA, id, null, null);
  await as(db, ownerA, `SELECT set_learner_enrollment_status($1, 'ended')`, [id]);
  await as(db, ownerA, `DELETE FROM school_learners WHERE id = $1`, [id]);
  const ev = await as<any>(db, john, `SELECT event_type FROM school_learner_enrollment_events WHERE learner_user_id = $1 ORDER BY created_at`, [john]);
  assert.ok(ev.length >= 3);
  assert.ok(ev.some((e) => e.event_type === "removed"));
  assert.equal((await stats(db, ownerA, A)).former, 0);
});

test("teachers can target assessments at physical, online or both learner types", async () => {
  const db = await setup();
  await db.exec(`
    CREATE TABLE public.school_quiz_attempts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), quiz_id uuid, learner_id uuid);
    ALTER TABLE public.school_quiz_attempts ENABLE ROW LEVEL SECURITY;
    GRANT SELECT, INSERT ON public.school_quiz_attempts TO authenticated;
    CREATE POLICY "Learners can manage own attempts" ON public.school_quiz_attempts FOR ALL
      USING (EXISTS (SELECT 1 FROM public.school_learners WHERE id = school_quiz_attempts.learner_id AND auth_user_id = auth.uid()));
  `);
  for (const f of readdirSync("supabase/migrations").filter((f) => f.endsWith(".sql")).sort()) {
    const sql = readFileSync(`supabase/migrations/${f}`, "utf8");
    if (sql.includes("learner_can_access_school_assessment")) await db.exec(sql);
  }
  const [{ id: onlineReq }] = await join(db, john, A, "online");
  await approve(db, ownerA, onlineReq, null, null, "Primary Five");
  const [{ id: physReq }] = await join(db, mary, A, "physical");
  await approve(db, ownerA, physReq, null, "Admission verified", "Primary Five");
  await db.exec(`DELETE FROM school_quizzes; INSERT INTO school_quizzes (id, school_id, class_id, class_name, title, target_audience) VALUES
    ('00000000-0000-0000-0000-00000000aa01', '${A}', '${classP5}', 'Primary Five', 'Both quiz', 'all'),
    ('00000000-0000-0000-0000-00000000aa02', '${A}', '${classP5}', 'Primary Five', 'Physical quiz', 'physical'),
    ('00000000-0000-0000-0000-00000000aa03', '${A}', '${classP5}', 'Primary Five', 'Online quiz', 'online')`);

  const seen = async (uid: string) => (await as<any>(db, uid, `SELECT title FROM school_quizzes ORDER BY title`)).map((r) => r.title);
  assert.deepEqual(await seen(john), ["Both quiz", "Online quiz"]);
  assert.deepEqual(await seen(mary), ["Both quiz", "Physical quiz"]);

  const johnRow = await enrollmentAt(db, john, A);
  await rejects(
    as(db, john, `INSERT INTO school_quiz_attempts (quiz_id, learner_id) VALUES ('00000000-0000-0000-0000-00000000aa02', $1)`, [johnRow.id]),
    /row-level security/i,
  );
  await as(db, john, `INSERT INTO school_quiz_attempts (quiz_id, learner_id) VALUES ('00000000-0000-0000-0000-00000000aa03', $1)`, [johnRow.id]);
  await rejects(db.exec(`UPDATE school_quizzes SET target_audience = 'everyone'`), /target_audience_check/);
});
