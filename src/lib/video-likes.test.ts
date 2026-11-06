import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const sql = readFileSync("supabase/migrations/20261106194731_219e31c2-0169-44c3-b482-9e4914e898a2.sql", "utf8");
const video = "00000000-0000-0000-0000-000000000001";
const viewer = "00000000-0000-0000-0000-000000000002";
const other = "00000000-0000-0000-0000-000000000003";

async function setup() {
  const db = new PGlite();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('app.viewer',true),'')::uuid $$;
    CREATE TABLE videos(id uuid PRIMARY KEY, likes_count integer, deleted boolean DEFAULT false, is_draft boolean DEFAULT false);
    CREATE TABLE video_likes(id uuid DEFAULT gen_random_uuid(), video_id uuid REFERENCES videos(id) ON DELETE CASCADE, user_id uuid, UNIQUE(video_id,user_id));
    INSERT INTO videos(id,likes_count) VALUES('${video}',-7);
    INSERT INTO video_likes(video_id,user_id) VALUES('${video}','${other}');
    CREATE TRIGGER trg_video_likes_bump_count_insert AFTER INSERT ON video_likes FOR EACH ROW EXECUTE FUNCTION pg_catalog.suppress_redundant_updates_trigger();
    DROP TRIGGER trg_video_likes_bump_count_insert ON video_likes;
  `);
  await db.exec(sql);
  await db.exec(`CREATE TRIGGER trg_video_likes_bump_count_insert AFTER INSERT ON video_likes FOR EACH ROW EXECUTE FUNCTION video_likes_bump_count();
    CREATE TRIGGER trg_video_likes_bump_count_delete AFTER DELETE ON video_likes FOR EACH ROW EXECUTE FUNCTION video_likes_bump_count();
    SELECT set_config('app.viewer','${viewer}',false);`);
  return db;
}

test("repairs incorrect counts from unique records and reads never mutate likes", async () => {
  const db = await setup();
  try {
    for (let refresh=0; refresh<5; refresh++) {
      assert.equal((await db.query<{likes_count:number}>("SELECT likes_count FROM videos")).rows[0].likes_count,1);
    }
    assert.equal((await db.query("SELECT * FROM video_likes")).rows.length,1);
  } finally { await db.close(); }
});

test("repeated like and unlike are idempotent, preserve other accounts and cannot go negative", async () => {
  const db = await setup();
  try {
    for (let n=0;n<4;n++) {
      const r=await db.query<{liked:boolean;likes_count:number}>("SELECT * FROM set_video_like($1,true)",[video]);
      assert.equal(Number(r.rows[0].likes_count),2); assert.equal(r.rows[0].liked,true);
    }
    for (let n=0;n<4;n++) {
      const r=await db.query<{liked:boolean;likes_count:number}>("SELECT * FROM set_video_like($1,false)",[video]);
      assert.equal(Number(r.rows[0].likes_count),1); assert.equal(r.rows[0].liked,false);
    }
    await db.exec(`SELECT set_config('app.viewer','${other}',false); SELECT * FROM set_video_like('${video}',false);`);
    assert.equal((await db.query<{likes_count:number}>("SELECT likes_count FROM videos")).rows[0].likes_count,0);
  } finally { await db.close(); }
});

test("direct counter overwrites are repaired and failed transactions cannot leave phantom likes", async () => {
  const db = await setup();
  try {
    await db.exec(`UPDATE videos SET likes_count=-99; BEGIN; SELECT * FROM set_video_like('${video}',true); ROLLBACK;`);
    assert.equal((await db.query<{likes_count:number}>("SELECT likes_count FROM videos")).rows[0].likes_count,1);
    assert.equal((await db.query("SELECT * FROM video_likes")).rows.length,1);
    await assert.rejects(db.exec(`INSERT INTO video_likes(video_id,user_id) VALUES('${video}','${other}');`), /unique/);
  } finally { await db.close(); }
});

test("signed-out and inaccessible video mutations are rejected", async () => {
  const db=await setup();
  try {
    await db.exec("SELECT set_config('app.viewer','',false)");
    await assert.rejects(db.query("SELECT * FROM set_video_like($1,true)",[video]),/Login required/);
    await db.exec(`SELECT set_config('app.viewer','${viewer}',false); UPDATE videos SET deleted=true;`);
    await assert.rejects(db.query("SELECT * FROM set_video_like($1,true)",[video]),/Video unavailable/);
  } finally { await db.close(); }
});