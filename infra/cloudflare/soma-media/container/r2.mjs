// Minimal S3/R2 SigV4 client (PUT + HEAD) using node:crypto only.
// Write credentials are container env vars (injected by the Worker), never request input.
import crypto from "node:crypto";
import { readFile } from "node:fs/promises";

const sha256 = (d) => crypto.createHash("sha256").update(d).digest("hex");
const hmac = (k, d) => crypto.createHmac("sha256", k).update(d).digest();
const encPath = (k) => k.split("/").map(encodeURIComponent).join("/");

export function r2WriteConfig(env = process.env) {
  const accountId = env.R2_ACCOUNT_ID;
  const endpoint = env.R2_ENDPOINT || (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : "");
  const cfg = {
    endpoint,
    bucket: env.R2_BUCKET_NAME || "",
    accessKeyId: env.R2_WRITE_ACCESS_KEY_ID || "",
    secretAccessKey: env.R2_WRITE_SECRET_ACCESS_KEY || "",
  };
  const missing = Object.entries(cfg).filter(([, v]) => !v).map(([k]) => k);
  return { cfg, missing };
}

async function signed(cfg, method, key, body, contentType) {
  const url = new URL(cfg.endpoint);
  const host = url.host;
  const now = new Date();
  const amz = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const date = amz.slice(0, 8);
  const uri = `/${cfg.bucket}/${encPath(key)}`;
  const payloadHash = body ? sha256(body) : sha256("");
  const headers = { host, "x-amz-content-sha256": payloadHash, "x-amz-date": amz };
  if (contentType) headers["content-type"] = contentType;
  const names = Object.keys(headers).sort();
  const canonical = [method, uri, "", names.map((h) => `${h}:${headers[h]}\n`).join(""), names.join(";"), payloadHash].join("\n");
  const scope = `${date}/auto/s3/aws4_request`;
  const sts = ["AWS4-HMAC-SHA256", amz, scope, sha256(canonical)].join("\n");
  const kSign = hmac(hmac(hmac(hmac("AWS4" + cfg.secretAccessKey, date), "auto"), "s3"), "aws4_request");
  const sig = crypto.createHmac("sha256", kSign).update(sts).digest("hex");
  headers.authorization = `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${scope}, SignedHeaders=${names.join(";")}, Signature=${sig}`;
  return fetch(`${url.origin}${uri}`, { method, headers, body, redirect: "error" });
}

/** Upload a local file, then HEAD it and verify the stored size matches. */
export async function r2PutVerified(cfg, key, filePath, contentType) {
  const body = await readFile(filePath);
  const put = await signed(cfg, "PUT", key, body, contentType);
  if (!put.ok) throw new Error(`R2 PUT ${key} failed (${put.status})`);
  await put.body?.cancel();
  const head = await signed(cfg, "HEAD", key);
  await head.body?.cancel();
  const size = Number(head.headers.get("content-length") || -1);
  if (!head.ok || size !== body.length) throw new Error(`R2 verify ${key} failed (status ${head.status}, size ${size} != ${body.length})`);
  return { key, size };
}
