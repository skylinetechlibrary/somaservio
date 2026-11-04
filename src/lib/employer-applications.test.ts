import { test } from "node:test";
import assert from "node:assert/strict";
import { loadEmployerApplications } from "./employer-applications";

function mockClient(rows: any[]) {
  const calls: any[] = [];
  const client = {
    from(table: string) {
      let owner = "";
      return {
        select(columns: string) { calls.push({ table, columns }); return this; },
        eq(column: string, value: string) { calls.push({ column, value }); owner = value; return this; },
        order() { return this; },
        async range(start: number, end: number) {
          calls.push({ start, end });
          return { data: rows.filter(row => row.jobs.user_id === owner).slice(start, end + 1), error: null };
        },
      };
    },
  };
  return { client: client as any, calls };
}

test("Employments only loads applications linked to the signed-in employer's jobs", async () => {
  const own = { id: "application-1", job_id: "job-1", jobs: { id: "job-1", job_title: "Teacher", user_id: "employer-1" } };
  const foreign = { id: "application-2", job_id: "job-2", jobs: { id: "job-2", user_id: "employer-2" } };
  const { client, calls } = mockClient([own, foreign]);
  assert.deepEqual(await loadEmployerApplications(client, "employer-1"), [own]);
  assert.deepEqual(calls[0], { table: "job_applications", columns: "*, jobs!inner(id, job_title, user_id)" });
  assert.deepEqual(calls[1], { column: "jobs.user_id", value: "employer-1" });
});

test("applications across all posted jobs remain available beyond the 1000-row limit", async () => {
  const rows = Array.from({ length: 1001 }, (_, index) => ({ id: `${index}`, job_id: index % 2 ? "job-1" : "job-2", jobs: { user_id: "employer-1" } }));
  const { client, calls } = mockClient(rows);
  assert.equal((await loadEmployerApplications(client, "employer-1")).length, 1001);
  assert.deepEqual(calls.filter(call => "start" in call), [{ start: 0, end: 999 }, { start: 1000, end: 1999 }]);
});

test("refresh reads newly persisted applications instead of keeping an empty result", async () => {
  const rows: any[] = [];
  const { client } = mockClient(rows);
  assert.deepEqual(await loadEmployerApplications(client, "employer-1"), []);
  rows.push({ id: "submitted-application", job_id: "job-1", jobs: { user_id: "employer-1" } });
  assert.equal((await loadEmployerApplications(client, "employer-1"))[0].id, "submitted-application");
});

test("signed-out users cannot load employer applications", async () => {
  const { client, calls } = mockClient([]);
  await assert.rejects(loadEmployerApplications(client, ""), /log in/);
  assert.equal(calls.length, 0);
});

test("database failures are surfaced instead of presented as no applications", async () => {
  const { client } = mockClient([]);
  client.from = () => ({ select() { return this; }, eq() { return this; }, order() { return this; }, range: async () => ({ data: null, error: new Error("permission denied") }) });
  await assert.rejects(loadEmployerApplications(client, "employer-1"), /permission denied/);
});