import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import {
  A, B, ownerA, ownerB, john, mary, peter, teacherA, stranger, classP5,
  setup, as, rejects, enrollmentAt, join, approve,
} from "./__fixtures__/school-db";

/**
 * Class duplicates, learner class/stream/subject assignments, class-move notifications
 * and teacher learner visibility, against the real migration SQL with RLS.
 */
const classP6 = "00000000-0000-0000-0000-0000000000f6";
const classB5 = "00000000-0000-0000-0000-0000000000b5";
const maths = "00000000-0000-0000-0000-00000000e001";
const english = "00000000-0000-0000-0000-00000000e002";
const science = "00000000-0000-0000-0000-00000000e003";
const mathsB = "00000000-0000-0000-0000-00000000e0b1";
const classTeacher5 = "00000000-0000-0000-0000-0000000000c5";
const classTeacher6 = "00000000-0000-0000-0000-0000000000c6";
const mathsTeacher = "00000000-0000-0000-0000-0000000000c7";
const teacherB = "00000000-0000-0000-0000-0000000000cb";

async function school(): Promise<PGlite> {
  const db = await setup();
  await db.exec(`
    INSERT INTO school_subjects (id, school_id, name) VALUES
      ('${maths}', '${A}', 'Mathematics'), ('${english}', '${A}', 'English'), ('${science}', '${A}', 'Science'),
      ('${mathsB}', '${B}', 'Mathematics');
    INSERT INTO school_teacher_employments (user_id, school_id, status, class_names, subjects) VALUES
      ('${classTeacher5}', '${A}', 'active', '{}', '{}'),
      ('${classTeacher6}', '${A}', 'active', '{}', '{}'),
      ('${mathsTeacher}', '${A}', 'active', '{"P5","Primary Six"}', '{"Math"}'),
      ('${teacherB}', '${B}', 'active', '{"P5"}', '{}');
    UPDATE school_classes SET streams = '{"East, West"}', subject_ids = '{${maths},${english}}', class_teacher_id = '${classTeacher5}' WHERE id = '${classP5}';
    INSERT INTO school_classes (id, school_id, name, streams, subject_ids, class_teacher_id) VALUES
      ('${classP6}', '${A}', 'Primary Six', '{}', '{${maths},${science}}', '${classTeacher6}');
    INSERT INTO school_classes (id, school_id, name, subject_ids) VALUES ('${classB5}', '${B}', 'Primary Five', '{${mathsB}}');
  `);
  return db;
}

async function enrolInP5(db: PGlite, uid: string, mode = "physical") {
  const [{ id }] = await join(db, uid, A, mode);
  await approve(db, ownerA, id, null, mode === "physical" ? "Admission verified" : null, "Primary Five");
  await db.exec(`UPDATE school_learners SET class_id = '${classP5}' WHERE id = '${id}'`);
  return id as string;
}

const edit = (db: PGlite, uid: string, id: string, cls: string, stream: string | null, subjects: string[] | null) =>
  as<any>(db, uid, `SELECT * FROM update_learner_assignment($1, $2, $3, $4::uuid[])`, [id, cls, stream, subjects]);

test("a class cannot be created twice in one school, under any spelling, but another school may use it", async () => {
  const db = await school();
  await rejects(as(db, ownerA, `INSERT INTO school_classes (school_id, name) VALUES ($1, 'Primary Five')`, [A]), /already exists/);
  await rejects(as(db, ownerA, `INSERT INTO school_classes (school_id, name) VALUES ($1, 'P.5')`, [A]), /already exists/);
  await rejects(as(db, ownerA, `UPDATE school_classes SET name = 'P5' WHERE id = $1`, [classP6]), /already exists/);
  // The database index blocks duplicates even if the friendly check is bypassed.
  await rejects(db.exec(`ALTER TABLE school_classes DISABLE TRIGGER trg_school_classes_guard;
    INSERT INTO school_classes (school_id, name) VALUES ('${A}', 'primary five')`), /uq_school_classes_school_class|duplicate key/);
  await db.exec(`ALTER TABLE school_classes ENABLE TRIGGER trg_school_classes_guard`);
  await as(db, ownerB, `INSERT INTO school_classes (school_id, name) VALUES ($1, 'Primary Six')`, [B]);
  await as(db, ownerA, `INSERT INTO school_classes (school_id, name) VALUES ($1, 'Primary Seven')`, [A]);
  const count = (await db.query<any>(`SELECT count(*)::int c FROM school_classes WHERE school_id = $1`, [A])).rows[0].c;
  assert.equal(count, 3);
});

test("class teachers must teach at that school and classes cannot borrow another school's subjects", async () => {
  const db = await school();
  await rejects(as(db, ownerA, `UPDATE school_classes SET class_teacher_id = $2 WHERE id = $1`, [classP6, teacherB]), /active teacher at this school/);
  await rejects(as(db, ownerA, `UPDATE school_classes SET subject_ids = ARRAY[$2]::uuid[] WHERE id = $1`, [classP6, mathsB]), /belong to this school/);
});

test("an admin edits class, stream and subjects on the same enrollment row; the learner sees them", async () => {
  const db = await school();
  const id = await enrolInP5(db, john);
  let row = await enrollmentAt(db, john, A);
  assert.deepEqual(row.subject_ids, [], "new learners follow their class subjects");

  // Learners only take their class's subjects (Science is a Primary Six subject).
  await rejects(edit(db, ownerA, id, classP5, "west", [maths, science]), /only take subjects of their class/);
  await edit(db, ownerA, id, classP5, "west", [maths]);
  row = await enrollmentAt(db, john, A);
  assert.equal(row.id, id);
  assert.equal(row.stream, "west");
  assert.deepEqual(row.subject_ids, [maths]);
  const mine = await as<any>(db, john, `SELECT class_name, stream, subject_ids FROM school_learners WHERE id = $1`, [id]);
  assert.equal(mine[0].class_name, "Primary Five");
  assert.deepEqual(mine[0].subject_ids, [maths]);

  // Choosing exactly the class's subjects goes back to following the class.
  await edit(db, ownerA, id, classP5, "East", [english, maths]);
  assert.deepEqual((await enrollmentAt(db, john, A)).subject_ids, []);
  const total = (await db.query<any>(`SELECT count(*)::int c FROM school_learners WHERE coalesce(auth_user_id, user_id) = $1`, [john])).rows[0].c;
  assert.equal(total, 1, "no duplicate enrollment rows");
  const ev = (await db.query<any>(`SELECT event_type FROM school_learner_enrollment_events WHERE enrollment_id = $1`, [id])).rows.map((r) => r.event_type);
  assert.ok(ev.includes("subjects_changed"), "subject changes are kept in history");
});

test("edits reject other schools' classes and subjects, unknown streams, and unauthorized people", async () => {
  const db = await school();
  const id = await enrolInP5(db, john);
  await rejects(edit(db, ownerA, id, classB5, null, null), /does not belong to this school/);
  await rejects(edit(db, ownerA, id, classP5, null, [mathsB]), /belong to this school/);
  await rejects(edit(db, ownerA, id, classP5, "North", null), /not a stream/);
  for (const who of [ownerB, classTeacher5, john, stranger]) {
    await rejects(edit(db, who, id, classP6, null, null), /Not authorized/);
  }
  await rejects(as(db, ownerA, `UPDATE school_learners SET class_id = $2 WHERE id = $1`, [id, classB5]), /does not belong to this school/);
  assert.equal((await enrollmentAt(db, john, A)).class_id, classP5);
});

test("moving class notifies the learner and both class teachers, and resets subjects to the new class", async () => {
  const db = await school();
  const id = await enrolInP5(db, john);
  await db.exec(`DELETE FROM notifications`);
  await edit(db, ownerA, id, classP6, "East", null);
  const row = await enrollmentAt(db, john, A);
  assert.equal(row.class_name, "Primary Six");
  assert.equal(row.stream, null, "Primary Six has no streams");
  const notes = (await db.query<any>(`SELECT user_id, message FROM notifications WHERE type = 'school_class_changed' ORDER BY user_id`)).rows;
  const by = Object.fromEntries(notes.map((n) => [n.user_id, n.message]));
  assert.equal(notes.length, 3);
  assert.match(by[john], /moved you from Primary Five to Primary Six/);
  assert.match(by[classTeacher5], /John Okello has moved from your class Primary Five to Primary Six/);
  assert.match(by[classTeacher6], /John Okello has joined your class Primary Six/);

  // Direct owner edits and enrollment-type changes notify too, and keep explicit subjects only when chosen.
  await edit(db, ownerA, id, classP6, null, [science]);
  await db.exec(`DELETE FROM notifications`);
  await as(db, ownerA, `UPDATE school_learners SET class_id = $2 WHERE id = $1`, [id, classP5]);
  assert.deepEqual((await enrollmentAt(db, john, A)).subject_ids, [], "a plain class move follows the new class's subjects");
  assert.equal((await db.query<any>(`SELECT count(*)::int c FROM notifications WHERE type = 'school_class_changed'`)).rows[0].c, 3);
});

test("class teachers see their class; subject teachers see learners taking their subjects; others see none", async () => {
  const db = await school();
  const j = await enrolInP5(db, john);
  const m = await enrolInP5(db, mary, "online");
  const p = await enrolInP5(db, peter);
  await edit(db, ownerA, m, classP5, null, [english]); // Mary does not take Mathematics
  await edit(db, ownerA, p, classP6, null, null);

  const names = async (uid: string, school = A) =>
    (await as<any>(db, uid, `SELECT full_name FROM get_teacher_learners($1) ORDER BY full_name`, [school])).map((r) => r.full_name);

  assert.deepEqual(await names(classTeacher5), ["John Okello", "Mary Nambi"]);
  assert.deepEqual(await names(classTeacher6), ["Peter Mugisha"]);
  assert.deepEqual(await names(mathsTeacher), ["John Okello", "Peter Mugisha"]);
  assert.deepEqual(await names(teacherA), ["John Okello", "Mary Nambi"], "assigned class, no subject list");
  assert.deepEqual(await names(teacherB, A), [], "teachers of another school see nothing");
  assert.deepEqual(await names(teacherB, B), [], "same class name in another school is not this class");
  assert.deepEqual(await names(stranger), []);

  const [ct] = await as<any>(db, classTeacher5, `SELECT * FROM get_teacher_learners($1) WHERE id = $2`, [A, j]);
  assert.equal(ct.is_class_teacher, true);
  assert.deepEqual([...ct.subject_names].sort(), ["English", "Mathematics"]);
  assert.equal("secret_code" in ct, false);

  // A teacher with no class or subject responsibilities no longer sees the whole school.
  await db.exec(`INSERT INTO school_teacher_employments (user_id, school_id, status) VALUES ('${stranger}', '${A}', 'active')`);
  assert.deepEqual(await names(stranger), []);

  // Moving Peter to Primary Five updates both class teachers immediately.
  await edit(db, ownerA, p, classP5, null, null);
  assert.deepEqual(await names(classTeacher6), []);
  assert.deepEqual(await names(classTeacher5), ["John Okello", "Mary Nambi", "Peter Mugisha"]);
});
