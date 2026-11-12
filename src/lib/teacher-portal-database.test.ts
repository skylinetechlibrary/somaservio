import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { assignmentMigration } from "./__fixtures__/school-db";

const migration = readFileSync("supabase/migrations/20261108093020_7a751d43-6aff-4977-b7fa-da29f938caad.sql", "utf8");
const school = "00000000-0000-0000-0000-0000000000a1";
const otherSchool = "00000000-0000-0000-0000-0000000000b2";
const teacher = "00000000-0000-0000-0000-0000000000c1";
const assignedTeacher = "00000000-0000-0000-0000-0000000000c2";
const stranger = "00000000-0000-0000-0000-0000000000d1";

async function setup() {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
    CREATE TABLE schools (id uuid PRIMARY KEY, status text, is_active boolean);
    CREATE TABLE school_teacher_employments (user_id uuid, school_id uuid, status text, class_names text[] DEFAULT '{}', subjects text[] DEFAULT '{}');
    CREATE TABLE school_teachers (user_id uuid, school_id uuid, status text, class_names text[] DEFAULT '{}', class_ids text[] DEFAULT '{}', subjects text[] DEFAULT '{}');
    CREATE TABLE school_classes (id uuid PRIMARY KEY, school_id uuid, name text, streams text[] NOT NULL DEFAULT '{}', subject_ids uuid[] NOT NULL DEFAULT '{}');
    CREATE TABLE school_subjects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid, name text, display_order int DEFAULT 0);
    CREATE TABLE profiles (id uuid PRIMARY KEY, avatar_url text);
    CREATE TABLE school_learners (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid, full_name text, learner_uid text, class_id uuid,
      class_name text, stream text, level text, gender text, status text, auth_user_id uuid, user_id uuid, secret_code text, created_at timestamptz DEFAULT now(),
      learning_mode text DEFAULT 'physical', mode_started_at timestamptz);
    CREATE TABLE school_quizzes (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid, teacher_id uuid, title text);
    CREATE TABLE school_quiz_attempts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), quiz_id uuid, learner_id uuid, score int);
    INSERT INTO schools VALUES ('${school}', 'approved', true), ('${otherSchool}', 'approved', true);
    INSERT INTO school_teacher_employments VALUES ('${teacher}', '${school}', 'active', '{}'), ('${assignedTeacher}', '${school}', 'active', '{"Primary One"}');
    INSERT INTO school_learners (school_id, full_name, class_name, status) VALUES
      ('${school}', 'Amina', 'Primary 1', 'active'),
      ('${school}', 'Brian', 'P.1', 'active'),
      ('${school}', 'Carol', 'Primary Four', 'active'),
      ('${school}', 'Dan', 'Primary 1', 'left'),
      ('${otherSchool}', 'Eve', 'Primary 1', 'active');
  `);
  await db.exec(migration);
  await db.exec(assignmentMigration);
  return db;
}

const learnersFor = async (db: PGlite, uid: string, schoolId = school) => {
  await db.exec(`SELECT set_config('test.uid', '${uid}', false)`);
  const r = await db.query<{ full_name: string }>(`SELECT full_name FROM get_teacher_learners('${schoolId}') ORDER BY full_name`);
  return r.rows.map((x) => x.full_name);
};

test("a teacher with assigned classes sees only learners of those classes, whatever the spelling", async () => {
  const db = await setup();
  assert.deepEqual(await learnersFor(db, assignedTeacher), ["Amina", "Brian"]);
});

test("a teacher with no assigned classes sees no learners (no whole-school fallback)", async () => {
  const db = await setup();
  assert.deepEqual(await learnersFor(db, teacher), []);
});

test("people who don't teach at the school see no learners", async () => {
  const db = await setup();
  assert.deepEqual(await learnersFor(db, stranger), []);
  assert.deepEqual(await learnersFor(db, teacher, otherSchool), []);
});

test("learner secret codes are never returned", async () => {
  const db = await setup();
  await db.exec(`SELECT set_config('test.uid', '${teacher}', false)`);
  const r = await db.query(`SELECT * FROM get_teacher_learners('${school}') LIMIT 1`);
  assert.ok(!r.fields.some((f) => f.name === "secret_code"));
});
