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

// ----------------------------------------------------------------------------
// Bucket-level CORS (idempotent). Browsers preflight every direct PUT to a
// presigned URL; without CORS rules on the bucket the OPTIONS request returns
// 403 and the upload fails with "Failed to fetch". We apply a permissive
// policy once per cold start — presigned URLs already carry SigV4 auth, so
// the origin is not a security boundary.
// ----------------------------------------------------------------------------

const CORS_XML = `<?xml version="1.0" encoding="UTF-8"?>
<CORSConfiguration xmlns="http://s3.amazonaws.com/doc/2006-03-01/">
  <CORSRule>
    <AllowedOrigin>*</AllowedOrigin>
    <AllowedMethod>GET</AllowedMethod>
    <AllowedMethod>PUT</AllowedMethod>
    <AllowedMethod>POST</AllowedMethod>
    <AllowedMethod>DELETE</AllowedMethod>
    <AllowedMethod>HEAD</AllowedMethod>
    <AllowedHeader>*</AllowedHeader>
    <ExposeHeader>ETag</ExposeHeader>
    <ExposeHeader>Content-Length</ExposeHeader>
    <ExposeHeader>Content-Type</ExposeHeader>
    <MaxAgeSeconds>3600</MaxAgeSeconds>
  </CORSRule>
</CORSConfiguration>`;

function md5Base64(bytes: Uint8Array): string {
  function add32(a: number, b: number) { return (a + b) & 0xffffffff; }
  function cmn(q: number, a: number, b: number, x: number, s: number, t: number) {
    a = add32(add32(a, q), add32(x, t));
    return add32((a << s) | (a >>> (32 - s)), b);
  }
  function ff(a, b, c, d, x, s, t) { return cmn((b & c) | (~b & d), a, b, x, s, t); }
  function gg(a, b, c, d, x, s, t) { return cmn((b & d) | (c & ~d), a, b, x, s, t); }
  function hh(a, b, c, d, x, s, t) { return cmn(b ^ c ^ d, a, b, x, s, t); }
  function ii(a, b, c, d, x, s, t) { return cmn(c ^ (b | ~d), a, b, x, s, t); }
  const msgLen = bytes.length;
  const withOne = new Uint8Array(((msgLen + 8) >>> 6 << 6) + 64);
  withOne.set(bytes);
  withOne[msgLen] = 0x80;
  const bitLen = msgLen * 8;
  const dv = new DataView(withOne.buffer);
  dv.setUint32(withOne.length - 8, bitLen >>> 0, true);
  dv.setUint32(withOne.length - 4, Math.floor(bitLen / 0x100000000), true);
  let a = 1732584193, b = -271733879, c = -1732584194, d = 271733878;
  for (let i = 0; i < withOne.length; i += 64) {
    const x = new Int32Array(16);
    for (let j = 0; j < 16; j++) x[j] = dv.getInt32(i + j * 4, true);
    const oa = a, ob = b, oc = c, od = d;
    a = ff(a,b,c,d,x[0],7,-680876936); d = ff(d,a,b,c,x[1],12,-389564586); c = ff(c,d,a,b,x[2],17,606105819); b = ff(b,c,d,a,x[3],22,-1044525330);
    a = ff(a,b,c,d,x[4],7,-176418897); d = ff(d,a,b,c,x[5],12,1200080426); c = ff(c,d,a,b,x[6],17,-1473231341); b = ff(b,c,d,a,x[7],22,-45705983);
    a = ff(a,b,c,d,x[8],7,1770035416); d = ff(d,a,b,c,x[9],12,-1958414417); c = ff(c,d,a,b,x[10],17,-42063); b = ff(b,c,d,a,x[11],22,-1990404162);
    a = ff(a,b,c,d,x[12],7,1804603682); d = ff(d,a,b,c,x[13],12,-40341101); c = ff(c,d,a,b,x[14],17,-1502002290); b = ff(b,c,d,a,x[15],22,1236535329);
    a = gg(a,b,c,d,x[1],5,-165796510); d = gg(d,a,b,c,x[6],9,-1069501632); c = gg(c,d,a,b,x[11],14,643717713); b = gg(b,c,d,a,x[0],20,-373897302);
    a = gg(a,b,c,d,x[5],5,-701558691); d = gg(d,a,b,c,x[10],9,38016083); c = gg(c,d,a,b,x[15],14,-660478335); b = gg(b,c,d,a,x[4],20,-405537848);
    a = gg(a,b,c,d,x[9],5,568446438); d = gg(d,a,b,c,x[14],9,-1019803690); c = gg(c,d,a,b,x[3],14,-187363961); b = gg(b,c,d,a,x[8],20,1163531501);
    a = gg(a,b,c,d,x[13],5,-1444681467); d = gg(d,a,b,c,x[2],9,-51403784); c = gg(c,d,a,b,x[7],14,1735328473); b = gg(b,c,d,a,x[12],20,-1926607734);
    a = hh(a,b,c,d,x[5],4,-378558); d = hh(d,a,b,c,x[8],11,-2022574463); c = hh(c,d,a,b,x[11],16,1839030562); b = hh(b,c,d,a,x[14],23,-35309556);
    a = hh(a,b,c,d,x[1],4,-1530992060); d = hh(d,a,b,c,x[4],11,1272893353); c = hh(c,d,a,b,x[7],16,-155497632); b = hh(b,c,d,a,x[10],23,-1094730640);
    a = hh(a,b,c,d,x[13],4,681279174); d = hh(d,a,b,c,x[0],11,-358537222); c = hh(c,d,a,b,x[3],16,-722521979); b = hh(b,c,d,a,x[6],23,76029189);
    a = hh(a,b,c,d,x[9],4,-640364487); d = hh(d,a,b,c,x[12],11,-421815835); c = hh(c,d,a,b,x[15],16,530742520); b = hh(b,c,d,a,x[2],23,-995338651);
    a = ii(a,b,c,d,x[0],6,-198630844); d = ii(d,a,b,c,x[7],10,1126891415); c = ii(c,d,a,b,x[14],15,-1416354905); b = ii(b,c,d,a,x[5],21,-57434055);
    a = ii(a,b,c,d,x[12],6,1700485571); d = ii(d,a,b,c,x[3],10,-1894986606); c = ii(c,d,a,b,x[10],15,-1051523); b = ii(b,c,d,a,x[1],21,-2054922799);
    a = ii(a,b,c,d,x[8],6,1873313359); d = ii(d,a,b,c,x[15],10,-30611744); c = ii(c,d,a,b,x[6],15,-1560198380); b = ii(b,c,d,a,x[13],21,1309151649);
    a = ii(a,b,c,d,x[4],6,-145523070); d = ii(d,a,b,c,x[11],10,-1120210379); c = ii(c,d,a,b,x[2],15,718787259); b = ii(b,c,d,a,x[9],21,-343485551);
    a = add32(a, oa); b = add32(b, ob); c = add32(c, oc); d = add32(d, od);
  }
  const out = new Uint8Array(16);
  const ov = new DataView(out.buffer);
  ov.setInt32(0, a, true); ov.setInt32(4, b, true); ov.setInt32(8, c, true); ov.setInt32(12, d, true);
  let bin = ""; for (let i = 0; i < out.length; i++) bin += String.fromCharCode(out[i]);
  return btoa(bin);
}

/** Apply a permissive CORS policy to the bucket. Idempotent. */
export async function r2ApplyCors(cfg: R2Config): Promise<void> {
  const region = "auto";
  const service = "s3";
  const host = `${cfg.accountId}.r2.cloudflarestorage.com`;
  const { amz, date } = amzDate();
  const bodyBytes = enc.encode(CORS_XML);
  const payloadHash = await sha256(bodyBytes);
  const contentMd5 = md5Base64(bodyBytes);
  const canonicalUri = `/${cfg.bucket}`;
  const canonicalQuery = "cors=";
  const headers: Record<string, string> = {
    "content-md5": contentMd5,
    "content-type": "application/xml",
    host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amz,
  };
  const signedHeaderNames = Object.keys(headers).sort();
  const canonicalHeaders = signedHeaderNames.map((h) => `${h}:${headers[h]}\n`).join("");
  const signedHeaders = signedHeaderNames.join(";");
  const canonicalRequest = ["PUT", canonicalUri, canonicalQuery, canonicalHeaders, signedHeaders, payloadHash].join("\n");
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amz,
    `${date}/${region}/${service}/aws4_request`,
    await sha256(canonicalRequest),
  ].join("\n");
  const kSigning = await signingKey(cfg.secretAccessKey, date, region, service);
  const signature = hex(await hmac(kSigning, stringToSign));
  const authorization = `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${date}/${region}/${service}/aws4_request, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  const res = await fetch(`https://${host}${canonicalUri}?cors=`, {
    method: "PUT",
    headers: { ...headers, Authorization: authorization },
    body: bodyBytes,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`R2 PutBucketCors failed (${res.status}): ${text}`);
  }
  await res.body?.cancel();
}

let corsApplied = false;
/** Apply CORS at most once per cold start; never throws. */
export async function r2EnsureCors(cfg: R2Config): Promise<void> {
  if (corsApplied) return;
  corsApplied = true;
  try { await r2ApplyCors(cfg); console.log("R2 CORS applied"); }
  catch (e) { corsApplied = false; console.warn("R2 CORS apply failed:", e); }
}

// ============================================================================
// Multipart upload helpers (S3-compatible).
// Used by the r2-multipart edge function for resumable uploads of large files.
// ============================================================================

/** Generic signed request that supports extra query parameters and bodies. */
async function r2SignedRequest(
  cfg: R2Config,
  method: "GET" | "PUT" | "POST" | "DELETE" | "HEAD",
  key: string,
  query: Record<string, string> = {},
  body?: Uint8Array,
  contentType?: string,
): Promise<Response> {
  const region = "auto";
  const service = "s3";
  const host = `${cfg.accountId}.r2.cloudflarestorage.com`;
  const { amz, date } = amzDate();
  const canonicalUri = `/${cfg.bucket}/${encodePath(key)}`;
  const bodyBytes = body ?? new Uint8Array();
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

  const canonicalQuery = Object.keys(query)
    .sort()
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(query[k])}`)
    .join("&");

  const canonicalRequest = [method, canonicalUri, canonicalQuery, canonicalHeaders, signedHeaders, payloadHash].join("\n");
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amz,
    `${date}/${region}/${service}/aws4_request`,
    await sha256(canonicalRequest),
  ].join("\n");
  const kSigning = await signingKey(cfg.secretAccessKey, date, region, service);
  const signature = hex(await hmac(kSigning, stringToSign));
  const authorization = `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${date}/${region}/${service}/aws4_request, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const qs = canonicalQuery ? `?${canonicalQuery}` : "";
  return await fetch(`https://${host}${canonicalUri}${qs}`, {
    method,
    headers: { ...headers, Authorization: authorization },
    body: body ? bodyBytes : undefined,
  });
}

function xmlGet(xml: string, tag: string): string | null {
  const m = xml.match(new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`));
  return m ? m[1].trim() : null;
}

/** Initiate a multipart upload. Returns the uploadId. */
export async function r2CreateMultipart(cfg: R2Config, key: string, contentType: string): Promise<string> {
  const res = await r2SignedRequest(cfg, "POST", key, { uploads: "" }, new Uint8Array(), contentType);
  if (!res.ok) throw new Error(`CreateMultipartUpload failed (${res.status}): ${await res.text()}`);
  const xml = await res.text();
  const uploadId = xmlGet(xml, "UploadId");
  if (!uploadId) throw new Error("No UploadId in response");
  return uploadId;
}

/** Presign a PUT URL for a single part. */
export async function presignR2Part(
  cfg: R2Config,
  key: string,
  uploadId: string,
  partNumber: number,
  expiresIn = 3600,
): Promise<string> {
  const region = "auto";
  const service = "s3";
  const host = `${cfg.accountId}.r2.cloudflarestorage.com`;
  const { amz, date } = amzDate();
  const canonicalUri = `/${cfg.bucket}/${encodePath(key)}`;
  const headers = { host };
  const signedHeaders = "host";
  const credential = `${cfg.accessKeyId}/${date}/${region}/${service}/aws4_request`;
  const queryParams: Record<string, string> = {
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": credential,
    "X-Amz-Date": amz,
    "X-Amz-Expires": String(expiresIn),
    "X-Amz-SignedHeaders": signedHeaders,
    partNumber: String(partNumber),
    uploadId,
  };
  const canonicalQuery = Object.keys(queryParams)
    .sort()
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(queryParams[k])}`)
    .join("&");
  const canonicalHeaders = `host:${host}\n`;
  const canonicalRequest = ["PUT", canonicalUri, canonicalQuery, canonicalHeaders, signedHeaders, "UNSIGNED-PAYLOAD"].join("\n");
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

/** Complete a multipart upload. `parts` must be sorted ascending by partNumber. */
export async function r2CompleteMultipart(
  cfg: R2Config,
  key: string,
  uploadId: string,
  parts: { partNumber: number; etag: string }[],
): Promise<void> {
  const xml =
    `<?xml version="1.0" encoding="UTF-8"?><CompleteMultipartUpload>` +
    parts.map((p) => `<Part><PartNumber>${p.partNumber}</PartNumber><ETag>${p.etag}</ETag></Part>`).join("") +
    `</CompleteMultipartUpload>`;
  const res = await r2SignedRequest(cfg, "POST", key, { uploadId }, enc.encode(xml), "application/xml");
  if (!res.ok) throw new Error(`CompleteMultipartUpload failed (${res.status}): ${await res.text()}`);
  await res.body?.cancel();
}

/** Abort a multipart upload (cleanup). */
export async function r2AbortMultipart(cfg: R2Config, key: string, uploadId: string): Promise<void> {
  const res = await r2SignedRequest(cfg, "DELETE", key, { uploadId });
  await res.body?.cancel();
}

/** List already-uploaded parts (used to resume). */
export async function r2ListParts(
  cfg: R2Config,
  key: string,
  uploadId: string,
): Promise<{ partNumber: number; etag: string; size: number }[]> {
  const out: { partNumber: number; etag: string; size: number }[] = [];
  let marker: string | undefined;
  do {
    const q: Record<string, string> = { uploadId };
    if (marker) q["part-number-marker"] = marker;
    const res = await r2SignedRequest(cfg, "GET", key, q);
    if (!res.ok) {
      await res.body?.cancel();
      // 404 = nothing uploaded yet
      if (res.status === 404) return out;
      throw new Error(`ListParts failed (${res.status})`);
    }
    const xml = await res.text();
    const partMatches = xml.matchAll(/<Part>([\s\S]*?)<\/Part>/g);
    for (const m of partMatches) {
      const seg = m[1];
      const n = Number(xmlGet(seg, "PartNumber") || "0");
      const e = (xmlGet(seg, "ETag") || "").replace(/"/g, "");
      const s = Number(xmlGet(seg, "Size") || "0");
      if (n > 0 && e) out.push({ partNumber: n, etag: `"${e}"`, size: s });
    }
    const truncated = xmlGet(xml, "IsTruncated") === "true";
    marker = truncated ? (xmlGet(xml, "NextPartNumberMarker") || undefined) : undefined;
  } while (marker);
  out.sort((a, b) => a.partNumber - b.partNumber);
  return out;
}

