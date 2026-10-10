// Local test helper: node scripts/signed-request.mjs <path> '<json body>' [baseUrl]
// Uses CONTAINER_SHARED_SECRET from env (default "localtest"). Never use production secrets here.
import crypto from "node:crypto";
const [, , p = "/health", body = "{}", base = "http://localhost:8080"] = process.argv;
const secret = process.env.CONTAINER_SHARED_SECRET || "localtest";
const ts = String(Math.floor(Date.now() / 1000));
const sig = crypto.createHmac("sha256", secret).update(`${ts}.${body}`).digest("hex");
const r = await fetch(base + p, { method: "POST", headers: { "content-type": "application/json", "x-soma-timestamp": ts, "x-soma-signature": sig }, body });
console.log(r.status, JSON.stringify(await r.json(), null, 2));
