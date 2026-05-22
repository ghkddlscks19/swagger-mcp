import { describe, expect, it } from "vitest";
import { hashJson } from "../../src/shared/hash.js";

describe("hashJson", () => {
  it("returns the same hash for objects with different key order", () => {
    expect(hashJson({ b: 2, a: 1 })).toBe(hashJson({ a: 1, b: 2 }));
  });

  it("distinguishes primitive types", () => {
    const hashes = new Set([
      hashJson(1),
      hashJson("1"),
      hashJson(true),
      hashJson("true"),
      hashJson(null),
      hashJson("null"),
    ]);

    expect(hashes.size).toBe(6);
  });

  it("handles undefined deterministically", () => {
    expect(hashJson(undefined)).toBe(hashJson(undefined));
    expect(hashJson({ value: undefined })).toBe(hashJson({ value: undefined }));
    expect(hashJson({ value: undefined })).not.toBe(hashJson({}));
    expect(hashJson([undefined])).not.toBe(hashJson([null]));
  });
});
