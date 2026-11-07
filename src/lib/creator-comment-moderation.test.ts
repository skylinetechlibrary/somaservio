import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const migration = readFileSync("supabase/migrations/20261107201006_c9630f6b-bddd-4953-af2b-d554def7f8bb.sql", "utf8");
const creator = "00000000-0000-0000-0000-0000000000c1";
const viewer = "00000000-0000-0000-0000-0000000000a2";
const video = "00000000-0000-0000-0000-0000000000f1";

async function setup() {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
    CREATE TYPE app_role AS ENUM ('user','admin');
    CREATE FUNCTION has_role(uuid, app_role) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
    CREATE TABLE videos (id uuid PRIMARY KEY, user_id uuid, views_count int DEFAULT 0, bookmarks_count int DEFAULT 0, deleted boolean DEFAULT false, comments_count int DEFAULT 0);
    CREATE TABLE video_comments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), video_id uuid, user_id uuid, parent_id uuid, content text, likes_count int DEFAULT 0, is_hidden boolean DEFAULT false, updated_at timestamptz DEFAULT now());
    CREATE TABLE video_comment_likes (comment_id uuid);
    CREATE TABLE saved_videos (video_id uuid, user_id uuid);
    CREATE TABLE video_views (video_id uuid, user_id uuid);
    CREATE TABLE resources (id uuid PRIMARY KEY, uploader_id uuid, uploaded_by_user_id uuid, preview_count int DEFAULT 0);
    CREATE TABLE saved_resources (resource_id uuid, user_id uuid);
    CREATE POLICY "Anyone can view video comments" ON video_comments FOR SELECT USING (true);
    CREATE TRIGGER video_comment_before_write BEFORE INSERT OR DELETE OR UPDATE ON video_comments FOR EACH ROW EXECUTE FUNCTION pg_catalog.suppress_redundant_updates_trigger();
    DROP TRIGGER video_comment_before_write ON video_comments;
    INSERT INTO videos (id, user_id) VALUES ('${video}', '${creator}');
  `);
  await db.exec(migration);
  await db.exec(`CREATE TRIGGER video_comment_before_write BEFORE INSERT OR DELETE OR UPDATE ON video_comments FOR EACH ROW EXECUTE FUNCTION video_comment_before_write();`);
  return db;
}
const as = (db: PGlite, uid: string) => db.exec(`SELECT set_config('test.uid', '${uid}', false)`);
const comment = (db: PGlite, content: string) =>
  db.query("INSERT INTO video_comments (video_id, user_id, content) VALUES ($1, $2, $3) RETURNING id", [video, viewer, content]);

test("restricted words block comments regardless of case or punctuation tricks", async () => {
  const db = await setup();
  try {
    await db.query("INSERT INTO creator_comment_restrictions (creator_id, word, normalized_word) VALUES ($1, 'Stupid', '')", [creator]);
    for (const text of ["you are STUPID", "s.t.u.p.i.d video", "stupid!!!", "so-stupid"]) {
      await assert.rejects(comment(db, text), /restricted by this creator/, text);
    }
    await comment(db, "a stupendous lesson");
    assert.equal((await db.query("SELECT * FROM video_comments")).rows.length, 1);
  } finally { await db.close(); }
});

test("only the video creator can hide comments, at most 6 per video", async () => {
  const db = await setup();
  try {
    const ids: string[] = [];
    for (let i = 0; i < 7; i++) ids.push(((await comment(db, `comment ${i}`)).rows[0] as any).id);

    await as(db, viewer);
    await assert.rejects(db.query("SELECT * FROM set_video_comment_hidden($1, true)", [ids[0]]), /Only the video creator/);
    await assert.rejects(db.query("UPDATE video_comments SET is_hidden = true WHERE id = $1", [ids[0]]), /Only the video creator/);

    await as(db, creator);
    for (let i = 0; i < 6; i++) await db.query("SELECT * FROM set_video_comment_hidden($1, true)", [ids[i]]);
    await assert.rejects(db.query("SELECT * FROM set_video_comment_hidden($1, true)", [ids[6]]), /up to 6 comments per video/);

    await db.query("SELECT * FROM set_video_comment_hidden($1, false)", [ids[0]]);
    await db.query("SELECT * FROM set_video_comment_hidden($1, true)", [ids[6]]);
    const rows = (await db.query<{ n: number }>("SELECT count(*)::int n FROM video_comments WHERE is_hidden")).rows;
    assert.equal(rows[0].n, 6);
    assert.equal((await db.query("SELECT * FROM video_comments")).rows.length, 7);
  } finally { await db.close(); }
});
