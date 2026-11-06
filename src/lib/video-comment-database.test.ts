import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const video = "00000000-0000-0000-0000-000000000001";
const otherVideo = "00000000-0000-0000-0000-000000000002";
const user = "00000000-0000-0000-0000-000000000003";
const root = "00000000-0000-0000-0000-000000000004";
const reply = "00000000-0000-0000-0000-000000000005";
async function setup() {
  const db = new PGlite();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth; CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('app.viewer',true),'')::uuid $$;
    CREATE TABLE videos(id uuid PRIMARY KEY, level text, comments_count integer DEFAULT 0);
    CREATE TABLE video_comments(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), video_id uuid REFERENCES videos(id) ON DELETE CASCADE, user_id uuid, parent_id uuid REFERENCES video_comments(id) ON DELETE CASCADE, content text, likes_count integer DEFAULT 0, is_hidden boolean DEFAULT false, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
    INSERT INTO videos(id,level) VALUES('${video}','primary'),('${otherVideo}','secondary');`);
  await db.exec(readFileSync("supabase/migrations/20261106214303_34b76e4e-5edb-43a9-9043-6da66448e9e3.sql", "utf8").split("DO $$ BEGIN IF NOT EXISTS")[0]);
  await db.exec(`CREATE TRIGGER count_insert AFTER INSERT ON video_comments FOR EACH ROW EXECUTE FUNCTION video_comments_bump_count();
    CREATE TRIGGER count_delete AFTER DELETE ON video_comments FOR EACH ROW EXECUTE FUNCTION video_comments_bump_count();
    INSERT INTO video_comments(id,video_id,user_id,content) VALUES('${root}','${video}','${user}','Root comment');
    INSERT INTO video_comments(id,video_id,user_id,parent_id,content) VALUES('${reply}','${video}','${user}','${root}','Reply');
    SELECT set_config('app.viewer','${user}',false);`);
  await db.exec(readFileSync("supabase/migrations/20261106214602_add98440-0353-4ead-80bf-deff309765c9.sql", "utf8"));
  return db;
}
test("comments and nested replies persist, counts survive reads and cascading deletion", async () => {
  const db = await setup();
  try {
    for (let i = 0; i < 3; i++) assert.equal((await db.query<{comments_count:number}>("select comments_count from videos where id=$1", [video])).rows[0].comments_count, 2);
    await db.exec(`UPDATE videos SET comments_count=-20 WHERE id='${video}';`);
    assert.equal((await db.query<{comments_count:number}>("select comments_count from videos where id=$1", [video])).rows[0].comments_count, 2);
    await db.exec(`DELETE FROM video_comments WHERE id='${root}';`);
    assert.equal((await db.query("select * from video_comments")).rows.length, 0);
    assert.equal((await db.query<{comments_count:number}>("select comments_count from videos where id=$1", [video])).rows[0].comments_count, 0);
  } finally { await db.close(); }
});
test("reply likes are unique, persisted, idempotent and never negative", async () => {
  const db = await setup();
  try {
    for (let i=0;i<3;i++) {
      const result = await db.query<{liked:boolean;likes_count:number}>("select * from set_video_comment_like($1,true)", [reply]);
      assert.equal(result.rows[0].likes_count, 1);
    }
    assert.equal((await db.query("select * from video_comment_likes")).rows.length, 1);
    for (let i=0;i<3;i++) assert.equal((await db.query<{likes_count:number}>("select * from set_video_comment_like($1,false)",[reply])).rows[0].likes_count, 0);
    await db.exec("select set_config('app.viewer','',false)");
    await assert.rejects(db.query("select * from set_video_comment_like($1,true)",[reply]), /Login required/);
  } finally { await db.close(); }
});
test("cross-video replies and ownership changes are rejected; rollback leaves no phantom interaction", async () => {
  const db = await setup();
  try {
    await assert.rejects(db.exec(`INSERT INTO video_comments(video_id,user_id,parent_id,content) VALUES('${otherVideo}','${user}','${root}','Wrong thread')`), /same visible video thread/);
    await assert.rejects(db.exec(`UPDATE video_comments SET video_id='${otherVideo}' WHERE id='${reply}'`), /ownership and thread/);
    await db.exec(`BEGIN; SELECT * FROM set_video_comment_like('${reply}',true); ROLLBACK;`);
    assert.equal((await db.query("select * from video_comment_likes")).rows.length,0);
  } finally { await db.close(); }
});