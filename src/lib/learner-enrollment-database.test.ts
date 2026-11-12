import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import {
  A, B, ownerA, ownerB, john, mary, peter, teacherA, stranger, classP5,
  setup, as, rejects, enrollmentAt, stats, join, approve,
} from "./__fixtures__/school-db";

/**
 * Physical / online learner enrollment, transfers, conversions and access rules,
 * exercised against the real migration SQL with signed-in roles and RLS
 * (the class-assignment rules are applied on top, so these also guard against regressions).
 */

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
