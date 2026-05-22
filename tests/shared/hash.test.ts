import { describe, expect, it } from "vitest";
import { hashJson } from "../../src/shared/hash.js";

describe("hashJson", () => {
  it("returns the same hash for objects with different key order", () => {
    expect(hashJson({ b: 2, a: 1 })).toBe(hashJson({ a: 1, b: 2 }));
  });

  it("uses deterministic code-point object key ordering", () => {
    const first = { a: 1, A: 2, "10": 3, "2": 4, é: 5, e: 6 };
    const second = { é: 5, e: 6, "2": 4, "10": 3, A: 2, a: 1 };

    expect(hashJson(first)).toBe(hashJson(second));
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

  it("distinguishes sparse arrays from empty arrays", () => {
    expect(hashJson(new Array(1))).not.toBe(hashJson([]));
  });

  it("hashes sparse array holes like explicit undefined values", () => {
    expect(hashJson(new Array(1))).toBe(hashJson([undefined]));
  });
});
