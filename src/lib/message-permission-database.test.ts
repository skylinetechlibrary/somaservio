import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

// Users
const employer = "00000000-0000-0000-0000-0000000000e1";
const applicant = "00000000-0000-0000-0000-0000000000a1";
const seeker = "00000000-0000-0000-0000-0000000000a2";
const hiddenSeeker = "00000000-0000-0000-0000-0000000000a3";
const provider = "00000000-0000-0000-0000-0000000000b1";
const pendingProvider = "00000000-0000-0000-0000-0000000000b2";
const customer = "00000000-0000-0000-0000-0000000000c1";
const stranger = "00000000-0000-0000-0000-0000000000d1";
const chatPartner = "00000000-0000-0000-0000-0000000000d2";
const blocker = "00000000-0000-0000-0000-0000000000d3";

const migration = readdirSync("supabase/migrations")
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .reverse()
  .map((f) => readFileSync(`supabase/migrations/${f}`, "utf8"))
  .find((sql) => sql.includes("FUNCTION public.can_message_user") && sql.includes("provider_quote_requests"))!;

async function setup() {
  const db = new PGlite();
  await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('app.viewer',true),'')::uuid $$;
CREATE TABLE followers(follower_id uuid,following_id uuid);
CREATE TABLE blocked_users(blocker_id uuid,blocked_id uuid);
CREATE TABLE conversations(id uuid PRIMARY KEY,is_group boolean DEFAULT false);
CREATE TABLE conversation_participants(conversation_id uuid,user_id uuid);
CREATE TABLE jobs(id uuid PRIMARY KEY,user_id uuid);
CREATE TABLE job_applications(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),job_id uuid,user_id uuid);
CREATE TABLE job_seeker_profiles(user_id uuid,is_visible boolean);
CREATE TABLE service_providers(id uuid PRIMARY KEY,user_id uuid,is_active boolean,status text);
CREATE TABLE provider_quote_requests(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),provider_id uuid,user_id uuid);
INSERT INTO jobs VALUES('10000000-0000-0000-0000-000000000001','${employer}');
INSERT INTO job_applications(job_id,user_id) VALUES('10000000-0000-0000-0000-000000000001','${applicant}');
INSERT INTO job_seeker_profiles VALUES('${seeker}',true),('${hiddenSeeker}',false);
INSERT INTO service_providers VALUES('20000000-0000-0000-0000-000000000001','${provider}',true,'approved'),('20000000-0000-0000-0000-000000000002','${pendingProvider}',true,'pending');
INSERT INTO provider_quote_requests(provider_id,user_id) VALUES('20000000-0000-0000-0000-000000000001','${customer}');
INSERT INTO conversations VALUES('30000000-0000-0000-0000-000000000001',false);
INSERT INTO conversation_participants VALUES('30000000-0000-0000-0000-000000000001','${stranger}'),('30000000-0000-0000-0000-000000000001','${chatPartner}');
INSERT INTO blocked_users VALUES('${blocker}','${employer}');`);
  await db.exec(migration);
  return db;
}

async function can(db: PGlite, viewer: string, target: string) {
  await db.query("select set_config('app.viewer',$1,false)", [viewer]);
  const r = await db.query<{ ok: boolean }>("select public.can_message_user($1) as ok", [target]);
  return r.rows[0].ok;
}

test("employer and applicant can chat both ways without following", async () => {
  const db = await setup();
  try {
    assert.equal(await can(db, employer, applicant), true);
    assert.equal(await can(db, applicant, employer), true);
  } finally { await db.close(); }
});

test("anyone can contact a job poster, a visible job seeker or an approved provider", async () => {
  const db = await setup();
  try {
    assert.equal(await can(db, stranger, employer), true);
    assert.equal(await can(db, employer, seeker), true);
    assert.equal(await can(db, customer, provider), true);
    assert.equal(await can(db, provider, customer), true); // reply to quote request
  } finally { await db.close(); }
});

test("existing private chats keep working without a follow", async () => {
  const db = await setup();
  try {
    assert.equal(await can(db, stranger, chatPartner), true);
    assert.equal(await can(db, chatPartner, stranger), true);
  } finally { await db.close(); }
});

test("unrelated people still need a follow; hidden seekers and unapproved providers are not reachable", async () => {
  const db = await setup();
  try {
    assert.equal(await can(db, stranger, hiddenSeeker), false);
    assert.equal(await can(db, stranger, pendingProvider), false);
    assert.equal(await can(db, stranger, customer), false);
    await db.exec(`INSERT INTO followers VALUES('${customer}','${stranger}')`);
    assert.equal(await can(db, stranger, customer), true);
  } finally { await db.close(); }
});

test("a block stops chat even for work relationships", async () => {
  const db = await setup();
  try {
    assert.equal(await can(db, blocker, employer), false);
    assert.equal(await can(db, employer, blocker), false);
  } finally { await db.close(); }
});
