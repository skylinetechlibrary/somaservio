import { test } from "node:test";
import assert from "node:assert/strict";
import { detectSocialPlatform, normalizeSocialUrl, readSocialLinks, socialColumnsFromLinks, makeSocialLink } from "./social-platforms";

test("platforms are detected from pasted links", () => {
  assert.equal(detectSocialPlatform("https://www.tiktok.com/@teacher"), "tiktok");
  assert.equal(detectSocialPlatform("youtu.be/abc123"), "youtube");
  assert.equal(detectSocialPlatform("https://m.facebook.com/soma"), "facebook");
  assert.equal(detectSocialPlatform("https://x.com/soma"), "twitter");
  assert.equal(detectSocialPlatform("https://example.org"), "website");
});

test("invalid or non-web links are rejected", () => {
  assert.equal(normalizeSocialUrl("javascript:alert(1)"), null);
  assert.equal(normalizeSocialUrl("not a link"), null);
  assert.equal(normalizeSocialUrl("tiktok.com/@me"), "https://tiktok.com/@me");
});

test("existing individual social fields are kept when opening the new list", () => {
  const links = readSocialLinks({ youtube: "https://youtube.com/@a", tiktok: "tiktok.com/@b", social_links: { website: "https://a.org" } });
  assert.deepEqual(links.map((l) => l.platform), ["youtube", "tiktok", "website"]);
});

test("removing a link clears its public profile field", () => {
  const cols = socialColumnsFromLinks([makeSocialLink("https://tiktok.com/@b", "1")]);
  assert.equal(cols.tiktok, "https://tiktok.com/@b");
  assert.equal(cols.youtube, null);
});
