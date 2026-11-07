import { describe, expect, it } from "vitest";
import { canDownloadResource, needsCaptureProtection, parseDemoPrice, resourcePriceLabel } from "./resource-pricing";

describe("resource pricing", () => {
  it("labels free resources FREE", () => {
    expect(resourcePriceLabel({ is_free: true, price: 0 })).toBe("FREE");
  });

  it("labels paid resources with their demo price in UGX", () => {
    expect(resourcePriceLabel({ is_free: false, price: 1500 })).toBe("UGX 1,500/=");
  });

  it("blocks downloads of paid resources for other users", () => {
    expect(canDownloadResource({ is_free: false, price: 1000, uploader_id: "owner" }, "learner")).toBe(false);
    expect(canDownloadResource({ is_free: false, price: 1000, uploader_id: "owner" }, null)).toBe(false);
  });

  it("lets the uploader download their own paid resource", () => {
    expect(canDownloadResource({ is_free: false, price: 1000, uploader_id: "owner" }, "owner")).toBe(true);
  });

  it("keeps free resources downloadable", () => {
    expect(canDownloadResource({ is_free: true, uploader_id: "owner" }, "learner")).toBe(true);
  });

  it("protects paid previews from screen capture for non-owners only", () => {
    expect(needsCaptureProtection({ is_free: false, uploader_id: "owner" }, "learner")).toBe(true);
    expect(needsCaptureProtection({ is_free: false, uploader_id: "owner" }, "owner")).toBe(false);
    expect(needsCaptureProtection({ is_free: true }, "learner")).toBe(false);
  });

  it("requires a positive whole demo price when Free is turned off", () => {
    expect(parseDemoPrice("")).toHaveProperty("error");
    expect(parseDemoPrice("0")).toHaveProperty("error");
    expect(parseDemoPrice("12.5")).toHaveProperty("error");
    expect(parseDemoPrice("2,000")).toEqual({ price: 2000 });
  });
});
