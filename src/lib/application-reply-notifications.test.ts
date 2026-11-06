import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const migration = readFileSync("supabase/migrations/20261106180636_5dcad93f-3753-4b1a-ba05-6665b2831e7d.sql", "utf8");
const applicant = "00000000-0000-0000-0000-000000000001";
const application = "00000000-0000-0000-0000-000000000002";
const job = "00000000-0000-0000-0000-000000000003";

async function setup() {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated;
    CREATE TABLE jobs (id uuid PRIMARY KEY, job_title text);
    CREATE TABLE job_applications (id uuid PRIMARY KEY, job_id uuid, user_id uuid, status text, employer_reply text);
    CREATE TABLE notifications (user_id uuid, type text, related_id uuid, related_type text, message text);
    INSERT INTO jobs VALUES ('${job}', 'Senior Driver');
    INSERT INTO job_applications VALUES ('${application}', '${job}', '${applicant}', 'applied', NULL);
  `);
  await db.exec(migration);
  return db;
}

test("an employer reply notifies the correct applicant even when status is unchanged", async () => {
  const db = await setup();
  try {
    await db.query("UPDATE job_applications SET employer_reply=$1 WHERE id=$2", ["Please visit our office tomorrow.", application]);
    const result = await db.query<{ user_id: string; related_id: string; related_type: string; type: string; message: string }>("SELECT * FROM notifications");
    assert.equal(result.rows.length, 1);
    assert.equal(result.rows[0].user_id, applicant);
    assert.equal(result.rows[0].related_id, application);
    assert.equal(result.rows[0].related_type, "job_application");
    assert.equal(result.rows[0].type, "application_reply");
    assert.match(result.rows[0].message, /Senior Driver/);
    assert.match(result.rows[0].message, /Please visit our office tomorrow\./);
  } finally { await db.close(); }
});

test("later reply changes notify, but unrelated edits and unchanged replies do not recreate deleted notifications", async () => {
  const db = await setup();
  try {
    await db.exec("UPDATE job_applications SET employer_reply='First reply'; DELETE FROM notifications; UPDATE job_applications SET employer_reply='First reply', status='shortlisted';");
    assert.equal((await db.query("SELECT * FROM notifications")).rows.length, 0);
    await db.exec("UPDATE job_applications SET employer_reply='Second reply';");
    assert.equal((await db.query("SELECT * FROM notifications")).rows.length, 1);
  } finally { await db.close(); }
});

test("blank replies do not notify and rolled-back replies leave no notification", async () => {
  const db = await setup();
  try {
    await db.exec("UPDATE job_applications SET employer_reply='  '; BEGIN; UPDATE job_applications SET employer_reply='Unsent reply'; ROLLBACK;");
    assert.equal((await db.query("SELECT * FROM notifications")).rows.length, 0);
  } finally { await db.close(); }
});