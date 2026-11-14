import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adjustSessionForClockSkew } from './clockSkewSafeStorage';

const b64url = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (iat: number, exp: number) => `${b64url({ alg: 'HS256' })}.${b64url({ iat, exp, sub: 'u' })}.sig`;
const SERVER_NOW = 1_794_654_940; // server time when the token was issued
const session = (token: string, expiresAt: number) =>
  JSON.stringify({ access_token: token, refresh_token: 'r', expires_in: 3600, expires_at: expiresAt, user: { id: 'u' } });

test('device clock one day ahead: a new session gets a full hour in device time, not "already expired"', () => {
  const token = jwt(SERVER_NOW, SERVER_NOW + 3600);
  const deviceNowMs = (SERVER_NOW + 86_400) * 1000;
  const { value, skewSeconds } = adjustSessionForClockSkew(session(token, SERVER_NOW + 3600), null, deviceNowMs);
  assert.equal(JSON.parse(value).expires_at, SERVER_NOW + 86_400 + 3600);
  assert.equal(skewSeconds, 86_400);
});

test('device clock behind by an hour: expiry is moved earlier so the token is refreshed on time', () => {
  const token = jwt(SERVER_NOW, SERVER_NOW + 3600);
  const { value } = adjustSessionForClockSkew(session(token, SERVER_NOW + 3600), null, (SERVER_NOW - 3600) * 1000);
  assert.equal(JSON.parse(value).expires_at, SERVER_NOW);
});

test('accurate clock: the stored session is left exactly as Supabase returned it', () => {
  const token = jwt(SERVER_NOW, SERVER_NOW + 3600);
  const original = session(token, SERVER_NOW + 3600);
  const { value, skewSeconds } = adjustSessionForClockSkew(original, null, (SERVER_NOW + 5) * 1000);
  assert.equal(value, original);
  assert.equal(skewSeconds, null);
});

test('re-saving the same token later never extends its lifetime', () => {
  const token = jwt(SERVER_NOW, SERVER_NOW + 3600);
  const first = adjustSessionForClockSkew(session(token, SERVER_NOW + 3600), null, (SERVER_NOW + 86_400) * 1000).value;
  const resaved = adjustSessionForClockSkew(session(token, SERVER_NOW + 3600), first, (SERVER_NOW + 86_400 + 1800) * 1000).value;
  assert.equal(JSON.parse(resaved).expires_at, SERVER_NOW + 86_400 + 3600);
});

test('non-session values (e.g. PKCE verifier) pass through untouched', () => {
  assert.equal(adjustSessionForClockSkew('"verifier-abc"', null, Date.now()).value, '"verifier-abc"');
});
