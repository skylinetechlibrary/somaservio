import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const migration = readdirSync("supabase/migrations").filter((f) => f.endsWith(".sql")).sort().reverse()
  .map((f) => readFileSync(`supabase/migrations/${f}`, "utf8"))
  .find((sql) => sql.includes("profiles_phone_digits_unique"))!;

const setup = async () => {
  const db = new PGlite();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated;
    CREATE TABLE public.profiles (id uuid primary key default gen_random_uuid(), email text, phone text);
    CREATE TABLE public.curriculum_classes (id uuid primary key default gen_random_uuid(), name text);`);
  await db.exec(migration);
  return db;
};

describe("One phone number can only be used by one account", () => {
  it("A second person can't register a phone number that another account already uses", async () => {
    const db = await setup();
    await db.query(`INSERT INTO profiles (email, phone) VALUES ('a@x.com', '+256700123456')`);
    await expect(db.query(`INSERT INTO profiles (email, phone) VALUES ('b@x.com', '+256 700 123 456')`)).rejects.toThrow();
  });
  it("Sign-up is told straight away when a phone number or email is already registered", async () => {
    const db = await setup();
    await db.query(`INSERT INTO profiles (email, phone) VALUES ('a@x.com', '+256700123456')`);
    const r = await db.query<{ r: any }>(`SELECT check_signup_availability('A@x.com', '256700123456') r`);
    expect(r.rows[0].r).toEqual({ email_taken: true, phone_taken: true });
    const f = await db.query<{ r: any }>(`SELECT check_signup_availability('new@x.com', '+256711000000') r`);
    expect(f.rows[0].r).toEqual({ email_taken: false, phone_taken: false });
  });
});
