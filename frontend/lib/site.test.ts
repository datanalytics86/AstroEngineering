import { afterEach, describe, expect, it } from "vitest";
import { CANONICAL_SITE_URL, siteUrl } from "./site";

const ORIGINAL = { ...process.env };

afterEach(() => {
  process.env = { ...ORIGINAL };
});

describe("siteUrl", () => {
  it("falls back to canonical", () => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    delete process.env.SITE_URL;
    expect(siteUrl()).toBe(CANONICAL_SITE_URL);
  });
});
