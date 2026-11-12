import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { A, B, ownerA, john, mary, classP5, setup, as, rejects, join, approve } from "./__fixtures__/school-db";

/**
 * Per-class teacher assignments (one class at a time, with that class's streams and subjects),
 * clash prevention, one class per class teacher, invitations and learner subject limits.
 */
const classP6 = "00000000-0000-0000-0000-0000000000f6";
const classB5 = "00000000-0000-0000-0000-0000000000b5";
const maths = "00000000-0000-0000-0000-00000000e001";
const english = "00000000-0000-0000-0000-00000000e002";
const science = "00000000-0000-0000-0000-00000000e003";
const tAlice = "00000000-0000-0000-0000-0000000000a7";
const tBob = "00000000-0000-0000-0000-0000000000b7";
const newTeacher = "00000000-0000-0000-0000-0000000000e7";

async function school(): Promise<PGlite> {
  const db = await setup();
  await db.exec(`
    INSERT INTO school_subjects (id, school_id, name) VALUES
      ('${maths}', '${A}', 'Mathematics'), ('${english}', '${A}', 'English'), ('${science}', '${A}', 'Science');
    INSERT INTO profiles (id, first_name, last_name, email, account_type) VALUES
      ('${tAlice}', 'Alice', 'Achieng', 'alice@x.test', 'teacher'), ('${tBob}', 'Bob', 'Byaruhanga', 'bob@x.test', 'teacher'),
      ('${newTeacher}', 'Grace', 'Nakato', 'grace@x.test', 'teacher');
    INSERT INTO auth.users VALUES ('${tAlice}', 'alice@x.test'), ('${tBob}', 'bob@x.test'), ('${newTeacher}', 'grace@x.test');
    INSERT INTO school_teacher_employments (user_id, school_id, status) VALUES
      ('${tAlice}', '${A}', 'active'), ('${tBob}', '${A}', 'active');
    UPDATE school_classes SET streams = '{"East, West"}', subject_ids = '{${maths},${english}}' WHERE id = '${classP5}';
    INSERT INTO school_classes (id, school_id, name, streams, subject_ids) VALUES
      ('${classP6}', '${A}', 'Primary Six', '{}', '{${maths},${science}}'),
      ('${classB5}', '${B}', 'Primary Five', '{}', '{}');

    ALTER TABLE school_teacher_employments ENABLE ROW LEVEL SECURITY;
    CREATE POLICY ste_public_read ON school_teacher_employments FOR SELECT USING (true);
    CREATE POLICY ste_school_owner_write ON school_teacher_employments FOR ALL TO authenticated
      USING (public.can_manage_school(school_id)) WITH CHECK (public.can_manage_school(school_id));
    CREATE POLICY ste_teacher_update_own ON school_teacher_employments FOR UPDATE TO authenticated
      USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
    GRANT SELECT, INSERT, UPDATE ON school_teacher_employments TO authenticated;
  `);
  return db;
}

const P5 = (streams: string[], subjects: string[]) => ({ class_id: classP5, streams, subject_ids: subjects });
const P6 = (subjects: string[]) => ({ class_id: classP6, streams: [], subject_ids: subjects });

const assign = (db: PGlite, who: string, teacher: string, list: unknown[]) =>
  as(db, who, `UPDATE school_teacher_employments SET class_assignments = $1::jsonb WHERE user_id = $2 AND school_id = $3`,
    [JSON.stringify(list), teacher, A]);

const employment = async (db: PGlite, teacher: string) =>
  (await db.query<any>(`SELECT * FROM school_teacher_employments WHERE user_id = $1 AND school_id = $2`, [teacher, A])).rows[0];

test("each class is saved with its own streams and subjects, and the flat lists follow", async () => {
  const db = await school();
  await assign(db, ownerA, tAlice, [P5(["east"], [maths]), P6([science, maths])]);
  const e = await employment(db, tAlice);
  assert.equal(e.class_assignments.length, 2);
  assert.deepEqual(e.class_assignments[0].streams, ["East"], "stream names use the class's own spelling");
  assert.deepEqual(e.class_assignments[0].subjects, ["Mathematics"]);
  assert.equal(e.class_assignments[1].class_name, "Primary Six");
  assert.deepEqual(e.class_names, ["Primary Five", "Primary Six"]);
  assert.deepEqual(e.subjects, ["Mathematics", "Science"]);
  assert.deepEqual(e.streams, ["East"]);
});

test("invalid or duplicate class assignments are refused", async () => {
  const db = await school();
  await rejects(assign(db, ownerA, tAlice, [P5([], [maths]), P5(["West"], [english])]), /assigned more than once/);
  await rejects(assign(db, ownerA, tAlice, [P5(["North"], [maths])]), /not a stream of Primary Five/);
  await rejects(assign(db, ownerA, tAlice, [P5([], [science])]), /Science is not a subject of Primary Five/);
  await rejects(assign(db, ownerA, tAlice, [P5([], [])]), /at least one subject/);
  await rejects(assign(db, ownerA, tAlice, [{ class_id: classB5, streams: [], subject_ids: [] }]), /does not belong to this school/);
  assert.deepEqual((await employment(db, tAlice)).class_assignments, []);
});

test("two teachers cannot teach the same subject to the same class stream", async () => {
  const db = await school();
  await assign(db, ownerA, tAlice, [P5(["East"], [maths])]);
  await rejects(assign(db, ownerA, tBob, [P5(["East"], [maths])]), /Mathematics in Primary Five \(East\) is already taught by Alice Achieng/);
  await rejects(assign(db, ownerA, tBob, [P5([], [maths])]), /already taught by Alice/); // whole class overlaps every stream
  await assign(db, ownerA, tBob, [P5(["West"], [maths]), P6([maths])]);
  await assign(db, ownerA, tBob, [P5(["West"], [maths, english])]);
  assert.deepEqual((await employment(db, tBob)).class_assignments[0].subjects.sort(), ["English", "Mathematics"]);
  // Re-saving Alice's own unchanged assignment is not a clash with herself.
  await assign(db, ownerA, tAlice, [P5(["East"], [maths])]);
});

test("only school managers change teaching assignments; teachers cannot assign themselves", async () => {
  const db = await school();
  await rejects(assign(db, tAlice, tAlice, [P5(["East"], [maths])]), /Only school administrators/);
  await rejects(as(db, tAlice, `UPDATE school_teacher_employments SET class_names = '{"Primary Six"}' WHERE user_id = $1`, [tAlice]), /Only school administrators/);
  assert.deepEqual((await employment(db, tAlice)).class_names, []);
});

test("a teacher can be class teacher of one class only", async () => {
  const db = await school();
  await as(db, ownerA, `UPDATE school_classes SET class_teacher_id = $1 WHERE id = $2`, [tAlice, classP5]);
  await rejects(as(db, ownerA, `UPDATE school_classes SET class_teacher_id = $1 WHERE id = $2`, [tAlice, classP6]),
    /already the class teacher of Primary Five/);
  await as(db, ownerA, `UPDATE school_classes SET class_teacher_id = $1 WHERE id = $2`, [tBob, classP6]);
  await rejects(db.exec(`ALTER TABLE school_classes DISABLE TRIGGER trg_school_classes_guard;
    UPDATE school_classes SET class_teacher_id = '${tAlice}' WHERE id = '${classP6}'`), /uq_school_classes_class_teacher|duplicate key/);
});

test("invitations carry per-class assignments, are checked for clashes, and are adopted on acceptance", async () => {
  const db = await school();
  await assign(db, ownerA, tAlice, [P5(["East"], [maths])]);
  const invite = (list: unknown[]) => as<any>(db, ownerA,
    `SELECT * FROM invite_teacher_to_school($1, $2, NULL, NULL, NULL, NULL, 'Teacher', NULL, NULL, NULL, NULL, $3::jsonb)`,
    [A, newTeacher, JSON.stringify(list)]);
  await rejects(invite([P5(["East"], [maths])]), /already taught by Alice/);
  await rejects(invite([P5(["West"], [science])]), /not a subject of Primary Five/);
  const [{ token }] = await invite([P5(["West"], [maths]), P6([science])]);
  // A pending invitation also reserves those subjects.
  await rejects(assign(db, ownerA, tBob, [P6([science])]), /Science in Primary Six is already taught by Grace Nakato \(invitation pending\)/);

  await as(db, newTeacher, `SELECT respond_to_invitation($1, true)`, [token]);
  const e = await employment(db, newTeacher);
  assert.equal(e.status, "active");
  assert.deepEqual(e.class_assignments.map((a: any) => [a.class_name, a.streams, a.subjects]), [
    ["Primary Five", ["West"], ["Mathematics"]],
    ["Primary Six", [], ["Science"]],
  ]);
  assert.deepEqual(e.class_names, ["Primary Five", "Primary Six"]);
});

test("teachers see learners of the class streams and subjects they were assigned", async () => {
  const db = await school();
  const enrol = async (uid: string, stream: string) => {
    const [{ id }] = await join(db, uid, A, "physical");
    await approve(db, ownerA, id, null, "Admission verified", "Primary Five");
    await as(db, ownerA, `SELECT * FROM update_learner_assignment($1, $2, $3, NULL)`, [id, classP5, stream]);
  };
  await enrol(john, "East");
  await enrol(mary, "West");
  await assign(db, ownerA, tAlice, [P5(["East"], [maths])]);
  await assign(db, ownerA, tBob, [P5([], [english])]);
  const names = async (uid: string) =>
    (await as<any>(db, uid, `SELECT full_name FROM get_teacher_learners($1) ORDER BY full_name`, [A])).map((r) => r.full_name);
  assert.deepEqual(await names(tAlice), ["John Okello"], "East stream only");
  assert.deepEqual(await names(tBob), ["John Okello", "Mary Nambi"], "no stream chosen = the whole class");
});

test("teachers added by the school (without a SOMA invitation) use the same per-class rules", async () => {
  const db = await school();
  await db.exec(`
    ALTER TABLE school_teachers ENABLE ROW LEVEL SECURITY;
    CREATE POLICY owners ON school_teachers FOR ALL TO authenticated
      USING (EXISTS (SELECT 1 FROM schools s WHERE s.id = school_id AND s.owner_id = auth.uid()))
      WITH CHECK (EXISTS (SELECT 1 FROM schools s WHERE s.id = school_id AND s.owner_id = auth.uid()));
    GRANT SELECT, INSERT, UPDATE ON school_teachers TO authenticated;
    INSERT INTO school_teachers (full_name, school_id, status) VALUES ('Sarah Auma', '${A}', 'active');
  `);
  await assign(db, ownerA, tAlice, [P6([maths])]);
  const save = (list: unknown[]) => as(db, ownerA, `UPDATE school_teachers SET class_assignments = $1::jsonb WHERE full_name = 'Sarah Auma'`, [JSON.stringify(list)]);
  await rejects(save([P6([maths])]), /already taught by Alice Achieng/);
  await save([P5(["West"], [english]), P6([science])]);
  const [t] = (await db.query<any>(`SELECT * FROM school_teachers WHERE full_name = 'Sarah Auma'`)).rows;
  assert.deepEqual(t.class_names, ["Primary Five", "Primary Six"]);
  assert.deepEqual(t.class_ids, [classP5, classP6]);
  assert.deepEqual(t.subjects, ["English", "Science"]);
  await rejects(assign(db, ownerA, tBob, [P5(["West", "East"], [english])]), /English in Primary Five \(West, East\) is already taught by Sarah Auma/);
});
