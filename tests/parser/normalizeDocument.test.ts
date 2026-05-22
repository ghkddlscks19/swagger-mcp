import { describe, expect, it } from "vitest";
import openApiFixture from "../fixtures/openapi3-basic.json" with { type: "json" };
import swaggerFixture from "../fixtures/swagger2-basic.json" with { type: "json" };
import { normalizeDocument } from "../../src/parser/normalizeDocument.js";

describe("normalizeDocument", () => {
  it("detects OpenAPI 3 documents", () => {
    expect(normalizeDocument(openApiFixture).specVersion).toBe("openapi3");
  });

  it("detects Swagger 2 documents", () => {
    expect(normalizeDocument(swaggerFixture).specVersion).toBe("swagger2");
  });

  it("rejects unsupported documents", () => {
    expect(() => normalizeDocument({ info: { title: "No version" } })).toThrow(
      "Unsupported Swagger/OpenAPI document",
    );
  });
});
