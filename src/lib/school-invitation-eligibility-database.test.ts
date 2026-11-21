import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { A, B, ownerA, ownerB, john, mary, teacherA, setup, as, rejects } from "./__fixtures__/school-db";

/**
 * Invitation eligibility rules, exercised across four schools (two Primary,
 * two Secondary) against the real migration SQL with signed-in roles and RLS:
 * 1. teacher accounts can't be invited as learners;
 * 2. learner accounts can't be invited as teachers;
 * 3. school administrator / owner accounts can't be invited as either;
 * 4. Primary learners can't join Secondary schools and vice versa;
 * 5. teachers can join schools at any level, and several schools.
 * Checked when inviting, when accepting, and on direct table writes.
 */
const eligibilityMigration = (() => {
  const found = readdirSync("supabase/migrations")
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .reverse()
    .map((f) => readFileSync(`supabase/migrations/${f}`, "utf8"))
    .find((sql) => sql.includes("FUNCTION private.school_invitation_block_reason"));
  if (found) return found;
  const draft = "/tmp/elig/migration.sql";
  if (existsSync(draft)) return readFileSync(draft, "utf8");
  throw new Error("invitation eligibility migration not found");
})();

const C = "00000000-0000-0000-0000-00000000000c"; // second Secondary school
const D = "00000000-0000-0000-0000-00000000000d"; // second Primary school
const ownerC = "00000000-0000-0000-0000-0000000000c0";
const ownerD = "00000000-0000-0000-0000-0000000000d0";
const tina = "00000000-0000-0000-0000-000000000011"; // registered teacher
const sam = "00000000-0000-0000-0000-000000000012"; // secondary learner
const ola = "00000000-0000-0000-0000-000000000013"; // "other" account, no level yet
const admin2 = "00000000-0000-0000-0000-000000000014"; // school_admin role, owns no school

async function setupEligibility() {
  const db = await setup();
  await db.exec(`
    ALTER TABLE public.schools ADD COLUMN education_level text, ADD COLUMN district text;
    ALTER TABLE public.profiles ADD COLUMN education_level text, ADD COLUMN updated_at timestamptz;
    UPDATE public.schools SET education_level = 'primary' WHERE id = '${A}';
    UPDATE public.schools SET education_level = 'secondary' WHERE id = '${B}';
    INSERT INTO public.schools (id, name, slug, school_code, owner_id, education_level) VALUES
      ('${C}', 'Mbarara Senior School', 'mbarara-ss', 'MSS', '${ownerC}', 'cambridge_lower_secondary'),
      ('${D}', 'Gulu Primary School', 'gulu-ps', 'GPS', '${ownerD}', 'primary');
    INSERT INTO public.school_members (user_id, school_id, role, status) VALUES
      ('${ownerC}', '${C}', 'owner', 'active'), ('${ownerD}', '${D}', 'owner', 'active');
    UPDATE public.profiles SET education_level = 'primary' WHERE id IN ('${john}');
    UPDATE public.profiles SET education_level = 'secondary' WHERE id IN ('${mary}');
    INSERT INTO public.profiles (id, first_name, last_name, email, account_type, education_level) VALUES
      ('${tina}', 'Tina', 'Akello', 'tina@x.test', 'teacher', 'primary'),
      ('${sam}', 'Sam', 'Ouma', 'sam@x.test', 'learner', 'cambridge_upper_secondary_igcse'),
      ('${ola}', 'Ola', 'Kato', 'ola@x.test', 'other', NULL),
      ('${admin2}', 'Ann', 'Admin', 'ann@x.test', NULL, NULL),
      ('${ownerA}', 'Owen', 'Owner', 'owner-a@x.test', 'school_owner', 'primary');
    INSERT INTO auth.users VALUES ('${tina}', 'tina@x.test'), ('${sam}', 'sam@x.test'), ('${ola}', 'ola@x.test'),
      ('${admin2}', 'ann@x.test'), ('${ownerA}', 'owner-a@x.test');
    INSERT INTO public.user_roles VALUES ('${admin2}', 'school_admin'), ('${ownerA}', 'school_admin');

    -- Production helpers the rules build on.
    CREATE FUNCTION public.school_admin_owns_school(_user_id uuid, _school_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO public AS $$
      SELECT EXISTS (SELECT 1 FROM public.schools s WHERE s.id = _school_id AND s.owner_id = _user_id) $$;
    CREATE FUNCTION public.is_school_admin_account(_user_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO public AS $$
      SELECT _user_id IS NOT NULL AND (
        EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = _user_id AND ur.role = 'school_admin'::app_role)
        OR EXISTS (SELECT 1 FROM public.schools s WHERE s.owner_id = _user_id)) $$;
    CREATE FUNCTION public.is_learner_account(_user_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO public AS $$
      SELECT COALESCE((SELECT account_type = 'learner' FROM public.profiles WHERE id = _user_id), false)
        OR EXISTS (SELECT 1 FROM public.school_learners l WHERE COALESCE(l.auth_user_id, l.user_id) = _user_id AND l.status IN ('active','suspended')) $$;
    GRANT SELECT, INSERT, UPDATE ON public.school_teacher_employments TO authenticated;
    ALTER TABLE public.school_teacher_employments ENABLE ROW LEVEL SECURITY;
    CREATE POLICY ste_owner_write ON public.school_teacher_employments FOR ALL TO authenticated
      USING (public.can_manage_school(school_id)) WITH CHECK (public.can_manage_school(school_id));
  `);
  await db.exec(eligibilityMigration);
  return db;
}

const inviteLearner = (db: any, owner: string, school: string, user: string | null, email: string | null = null) =>
  as<any>(db, owner, `SELECT * FROM invite_learner_to_school($1, $2, $3, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'online')`, [school, user, email]);
const inviteTeacher = (db: any, owner: string, school: string, user: string | null, email: string | null = null) =>
  as<any>(db, owner, `SELECT * FROM invite_teacher_to_school($1, $2, $3, NULL, NULL, NULL, 'Teacher', NULL, NULL, NULL, NULL, '[]'::jsonb)`, [school, user, email]);
const accept = (db: any, uid: string, token: string) => as(db, uid, `SELECT respond_to_invitation($1, true) AS r`, [token]);
const reasonFor = async (db: any, owner: string, school: string, role: string, user: string) =>
  (await as<any>(db, owner, `SELECT reason FROM school_invitation_eligibility($1, $2, ARRAY[$3]::uuid[])`, [school, role, user]))[0]?.reason ?? null;

test("rule 1: a teacher account cannot be invited as a learner at any school", async () => {
  const db = await setupEligibility();
  for (const [owner, school] of [[ownerA, A], [ownerB, B], [ownerD, D]]) {
    await rejects(inviteLearner(db, owner, school, tina), /registered as a teacher and cannot be invited as a learner/);
    assert.match(await reasonFor(db, owner, school, "learner", tina), /registered as a teacher/);
  }
  // Working as a teacher counts even without the "teacher" sign-up type.
  await rejects(inviteLearner(db, ownerB, B, teacherA), /registered as a teacher/);
  // Direct writes are refused too.
  await rejects(db.query(`INSERT INTO organization_invitations (org_id, role, email, metadata) VALUES ($1, 'learner', 'tina@x.test', '{}')`, [B]), /registered as a teacher/);
  await rejects(as(db, ownerD, `INSERT INTO school_learners (school_id, auth_user_id, user_id, full_name, status) VALUES ($1, $2, $2, 'Tina', 'active')`, [D, tina]), /registered as a teacher/);
});

test("rule 2: a learner account cannot be invited as a teacher at any school", async () => {
  const db = await setupEligibility();
  for (const [owner, school] of [[ownerA, A], [ownerB, B], [ownerC, C]]) {
    await rejects(inviteTeacher(db, owner, school, john), /registered as a learner and cannot be invited as a teacher/);
  }
  // A non-learner account that is actively enrolled as a learner is a learner too.
  const [{ token }] = await inviteLearner(db, ownerD, D, ola);
  await accept(db, ola, token);
  await rejects(inviteTeacher(db, ownerB, B, ola), /registered as a learner/);
  await rejects(as(db, ownerB, `INSERT INTO school_teacher_employments (school_id, user_id, status) VALUES ($1, $2, 'active')`, [B, john]), /registered as a learner/);
});

test("rule 3: school owner / administrator accounts cannot be invited as a teacher or learner", async () => {
  const db = await setupEligibility();
  await rejects(inviteTeacher(db, ownerB, B, ownerA), /school administrator account/);
  await rejects(inviteLearner(db, ownerD, D, ownerA), /school administrator account/);
  await rejects(inviteTeacher(db, ownerC, C, admin2), /school administrator account/);
  await rejects(inviteLearner(db, ownerB, B, admin2), /school administrator account/);
  assert.match(await reasonFor(db, ownerB, B, "teacher", ownerA), /school administrator/);
  await rejects(db.query(`INSERT INTO school_members (user_id, school_id, role, status) VALUES ($1, $2, 'teacher', 'active')`, [ownerA, B]), /school administrator/);
});

test("rule 4: Primary learners stay out of Secondary schools and Secondary learners out of Primary schools", async () => {
  const db = await setupEligibility();
  await rejects(inviteLearner(db, ownerB, B, john), /registered at Primary level and cannot be invited into a Secondary school/);
  await rejects(inviteLearner(db, ownerC, C, john), /Primary level.*Secondary school/);
  await rejects(inviteLearner(db, ownerA, A, mary), /registered at Secondary level and cannot be invited into a Primary school/);
  await rejects(inviteLearner(db, ownerD, D, sam), /Secondary level.*Primary school/);
  // A learner without a profile level is judged by their live enrollment.
  const [{ token }] = await inviteLearner(db, ownerD, D, ola);
  await accept(db, ola, token);
  await db.query(`UPDATE profiles SET education_level = NULL WHERE id = $1`, [ola]);
  await rejects(inviteLearner(db, ownerB, B, ola), /enrolled in a Primary school and cannot be invited into a Secondary school/);
  // Same-level schools still work.
  const [{ token: t2 }] = await inviteLearner(db, ownerA, A, john);
  assert.equal((await accept(db, john, t2))[0].r, "accepted");
  const [{ token: t3 }] = await inviteLearner(db, ownerC, C, mary);
  assert.equal((await accept(db, mary, t3))[0].r, "accepted");
});

test("rule 5: a teacher can be invited by Primary and Secondary schools and belong to several", async () => {
  const db = await setupEligibility();
  for (const [owner, school] of [[ownerA, A], [ownerB, B], [ownerC, C], [ownerD, D]]) {
    assert.equal(await reasonFor(db, owner, school, "teacher", tina), null);
    const [{ token }] = await inviteTeacher(db, owner, school, tina);
    assert.equal((await accept(db, tina, token))[0].r, "accepted");
  }
  const rows = await db.query<any>(`SELECT count(*)::int AS n FROM school_teacher_employments WHERE user_id = $1 AND status = 'active'`, [tina]);
  assert.equal(rows.rows[0].n, 4);
});

test("acceptance re-checks the rules for newly registered invitees and keeps the invitation and role intact", async () => {
  const db = await setupEligibility();
  const newbie = "00000000-0000-0000-0000-000000000021";
  // Invited by email before an account existed…
  const [{ token }] = await inviteLearner(db, ownerB, B, null, "newbie@x.test");
  // …then they registered themselves as a teacher.
  await db.query(`INSERT INTO auth.users VALUES ($1, 'newbie@x.test')`, [newbie]);
  await db.query(`INSERT INTO profiles (id, first_name, email, account_type) VALUES ($1, 'New', 'newbie@x.test', 'teacher')`, [newbie]);
  const reason = (await as<any>(db, newbie, `SELECT my_invitation_eligibility($1) AS r`, [token]))[0].r;
  assert.match(reason, /registered as a teacher/);
  await rejects(as(db, newbie, `SELECT apply_invitation_identity($1)`, [token]), /registered as a teacher/);
  await rejects(accept(db, newbie, token), /registered as a teacher/);
  const profile = (await db.query<any>(`SELECT account_type FROM profiles WHERE id = $1`, [newbie])).rows[0];
  assert.equal(profile.account_type, "teacher", "original role unchanged");
  const inv = (await db.query<any>(`SELECT status FROM organization_invitations WHERE token = $1`, [token])).rows[0];
  assert.equal(inv.status, "pending", "invitation history kept");
  assert.equal((await db.query<any>(`SELECT count(*)::int n FROM school_learners WHERE auth_user_id = $1`, [newbie])).rows[0].n, 0);
  // Declining still works.
  assert.equal((await as<any>(db, newbie, `SELECT respond_to_invitation($1, false) AS r`, [token]))[0].r, "declined");

  // A brand-new learner invitee with no conflicts is accepted normally.
  const fresh = "00000000-0000-0000-0000-000000000022";
  const [{ token: t2 }] = await inviteLearner(db, ownerD, D, null, "fresh@x.test");
  await db.query(`INSERT INTO auth.users VALUES ($1, 'fresh@x.test')`, [fresh]);
  await db.query(`INSERT INTO profiles (id, first_name, email) VALUES ($1, 'Fresh', 'fresh@x.test')`, [fresh]);
  await as(db, fresh, `SELECT apply_invitation_identity($1)`, [t2]);
  assert.equal((await accept(db, fresh, t2))[0].r, "accepted");
});

test("existing relationships are preserved and can still be managed", async () => {
  const db = await setupEligibility();
  // Legacy data written before these rules: a teacher already enrolled as a learner.
  await db.exec(`SET session_replication_role = replica;
    INSERT INTO school_learners (school_id, auth_user_id, user_id, full_name, status) VALUES ('${D}', '${tina}', '${tina}', 'Tina', 'active');
    SET session_replication_role = DEFAULT;`);
  await as(db, ownerD, `UPDATE school_learners SET stream = 'East' WHERE auth_user_id = $1`, [tina]);
  await as(db, ownerD, `UPDATE school_learners SET status = 'suspended' WHERE auth_user_id = $1`, [tina]);
  const row = (await db.query<any>(`SELECT status, stream FROM school_learners WHERE auth_user_id = $1`, [tina])).rows[0];
  assert.deepEqual({ status: row.status, stream: row.stream }, { status: "suspended", stream: "East" });
  // …but ending it and re-opening it later is a new relationship and is checked.
  await as(db, ownerD, `UPDATE school_learners SET status = 'ended' WHERE auth_user_id = $1`, [tina]);
  await rejects(as(db, ownerD, `UPDATE school_learners SET status = 'active' WHERE auth_user_id = $1`, [tina]), /registered as a teacher/);
});

test("only school managers can check other people's eligibility", async () => {
  const db = await setupEligibility();
  await rejects(as(db, john, `SELECT * FROM school_invitation_eligibility($1, 'learner', ARRAY[$2]::uuid[])`, [B, tina]), /Not authorized/);
});
