// @ts-nocheck
// Minimal Cloudflare R2 client using AWS SigV4 (S3-compatible).
// No SDK required — keeps the edge function bundle tiny.

const enc = new TextEncoder();

function hex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256(data: string | Uint8Array): Promise<string> {
  const bytes = typeof data === "string" ? enc.encode(data) : data;
  return hex(await crypto.subtle.digest("SHA-256", bytes));
}

async function hmac(key: ArrayBuffer | Uint8Array, data: string): Promise<ArrayBuffer> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    key,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return await crypto.subtle.sign("HMAC", cryptoKey, enc.encode(data));
}

export interface R2Config {
  accountId: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
}

export function r2Config(): R2Config {
  const accountId = Deno.env.get("R2_ACCOUNT_ID");
  const bucket = Deno.env.get("R2_BUCKET_NAME");
  const accessKeyId = Deno.env.get("R2_ACCESS_KEY_ID");
  const secretAccessKey = Deno.env.get("R2_SECRET_ACCESS_KEY");
  if (!accountId || !bucket || !accessKeyId || !secretAccessKey) {
    throw new Error("Missing R2 env vars (R2_ACCOUNT_ID, R2_BUCKET_NAME, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY)");
  }
  return { accountId, bucket, accessKeyId, secretAccessKey };
}

export function r2Endpoint(cfg: R2Config): string {
  return `https://${cfg.accountId}.r2.cloudflarestorage.com`;
}

function encodePath(key: string): string {
  // Encode each segment; keep "/" separators.
  return key.split("/").map((seg) => encodeURIComponent(seg)).join("/");
}

function amzDate(date = new Date()): { amz: string; date: string } {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, "");
  return { amz: iso, date: iso.slice(0, 8) };
}

async function signingKey(secret: string, date: string, region: string, service: string): Promise<ArrayBuffer> {
  const kDate = await hmac(enc.encode("AWS4" + secret), date);
  const kRegion = await hmac(kDate, region);
  const kService = await hmac(kRegion, service);
  return await hmac(kService, "aws4_request");
}

/** Build a presigned URL (query-string auth) for GET/PUT, valid `expiresIn` seconds. */
export async function presignR2Url(
  cfg: R2Config,
  method: "GET" | "PUT" | "HEAD" | "DELETE",
  key: string,
  expiresIn = 3600,
  extraHeaders: Record<string, string> = {},
): Promise<string> {
  const region = "auto";
  const service = "s3";
  const host = `${cfg.accountId}.r2.cloudflarestorage.com`;
  const { amz, date } = amzDate();
  const canonicalUri = `/${cfg.bucket}/${encodePath(key)}`;

  const headers: Record<string, string> = { host, ...extraHeaders };
  const signedHeaderNames = Object.keys(headers).map((h) => h.toLowerCase()).sort();
  const canonicalHeaders = signedHeaderNames.map((h) => `${h}:${headers[h] ?? headers[Object.keys(headers).find((k) => k.toLowerCase() === h)!]}\n`).join("");
  const signedHeaders = signedHeaderNames.join(";");

  const credential = `${cfg.accessKeyId}/${date}/${region}/${service}/aws4_request`;
  const queryParams: Record<string, string> = {
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": credential,
    "X-Amz-Date": amz,
    "X-Amz-Expires": String(expiresIn),
    "X-Amz-SignedHeaders": signedHeaders,
  };
  const canonicalQuery = Object.keys(queryParams)
    .sort()
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(queryParams[k])}`)
    .join("&");

  const payloadHash = "UNSIGNED-PAYLOAD";
  const canonicalRequest = [
    method,
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amz,
    `${date}/${region}/${service}/aws4_request`,
    await sha256(canonicalRequest),
  ].join("\n");

  const kSigning = await signingKey(cfg.secretAccessKey, date, region, service);
  const signature = hex(await hmac(kSigning, stringToSign));

  return `https://${host}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

/** Make a signed request directly (header-based SigV4) for server-side PUT/HEAD/DELETE. */
export async function r2Fetch(
  cfg: R2Config,
  method: "GET" | "PUT" | "HEAD" | "DELETE",
  key: string,
  body?: Uint8Array | ArrayBuffer | Blob,
  contentType?: string,
): Promise<Response> {
  const region = "auto";
  const service = "s3";
  const host = `${cfg.accountId}.r2.cloudflarestorage.com`;
  const { amz, date } = amzDate();
  const canonicalUri = `/${cfg.bucket}/${encodePath(key)}`;

  let bodyBytes: Uint8Array = new Uint8Array();
  if (body) {
    if (body instanceof Uint8Array) bodyBytes = body;
    else if (body instanceof ArrayBuffer) bodyBytes = new Uint8Array(body);
    else bodyBytes = new Uint8Array(await (body as Blob).arrayBuffer());
  }
  const payloadHash = await sha256(bodyBytes);

  const headers: Record<string, string> = {
    host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amz,
  };
  if (contentType) headers["content-type"] = contentType;
  if (body) headers["content-length"] = String(bodyBytes.byteLength);

  const sortedHeaderNames = Object.keys(headers).map((h) => h.toLowerCase()).sort();
  const canonicalHeaders = sortedHeaderNames.map((h) => `${h}:${headers[h]}\n`).join("");
  const signedHeaders = sortedHeaderNames.join(";");

  const canonicalRequest = [method, canonicalUri, "", canonicalHeaders, signedHeaders, payloadHash].join("\n");
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amz,
    `${date}/${region}/${service}/aws4_request`,
    await sha256(canonicalRequest),
  ].join("\n");

  const kSigning = await signingKey(cfg.secretAccessKey, date, region, service);
  const signature = hex(await hmac(kSigning, stringToSign));

  const authorization = `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${date}/${region}/${service}/aws4_request, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  return await fetch(`https://${host}${canonicalUri}`, {
    method,
    headers: { ...headers, Authorization: authorization },
    body: body ? bodyBytes : undefined,
  });
}

/** Check whether an object already exists in R2 (HEAD). Returns size if found.
 *  Note: R2 returns 403 (not 404) on HEAD for missing objects when the API token
 *  lacks bucket-list permission — treat 403/404 alike as "not found" so the caller
 *  can proceed to PUT (which only requires object-write permission). */
export async function r2Head(cfg: R2Config, key: string): Promise<{ exists: boolean; size?: number; etag?: string; status?: number }> {
  const res = await r2Fetch(cfg, "HEAD", key);
  await res.body?.cancel();
  if (res.status === 404 || res.status === 403) return { exists: false, status: res.status };
  if (!res.ok) {
    console.warn(`R2 HEAD ${key} -> ${res.status}; treating as not-exists and attempting PUT`);
    return { exists: false, status: res.status };
  }
  return {
    exists: true,
    size: Number(res.headers.get("content-length") || 0),
    etag: res.headers.get("etag") || undefined,
    status: res.status,
  };
}

/** Upload bytes to R2. */
export async function r2Put(cfg: R2Config, key: string, body: Uint8Array | Blob, contentType?: string): Promise<void> {
  const res = await r2Fetch(cfg, "PUT", key, body, contentType);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`R2 PUT failed (${res.status}): ${text}`);
  }
  await res.body?.cancel();
}
