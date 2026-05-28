import { describe, expect, it } from "vitest";
import fixture from "../fixtures/openapi3-basic.json" with { type: "json" };
import { parseOpenApi } from "../../src/parser/parseOpenApi.js";

describe("parseOpenApi", () => {
  it("normalizes endpoints, request bodies, responses, and schemas", () => {
    const doc = parseOpenApi(fixture);

    expect(doc.specVersion).toBe("openapi3");
    expect(doc.title).toBe("User API");
    expect(doc.version).toBe("1.0.0");
    expect(doc.endpoints).toHaveLength(2);

    const createUser = doc.endpoints.find((endpoint) => endpoint.operationId === "createUser");
    expect(createUser).toMatchObject({
      method: "POST",
      path: "/users",
      summary: "Create user",
      tags: ["users"],
      deprecated: false,
    });
    expect(createUser?.requestBodies).toEqual([
      {
        required: true,
        contentType: "application/json",
        schemaName: "CreateUserRequest",
        schemaJson: { $ref: "#/components/schemas/CreateUserRequest" },
      },
    ]);
    expect(createUser?.responses).toEqual([
      {
        statusCode: "201",
        description: "Created",
        contentType: "application/json",
        schemaName: "User",
        schemaJson: { $ref: "#/components/schemas/User" },
      },
      {
        statusCode: "400",
        description: "Invalid request",
      },
    ]);

    const userSchema = doc.schemas.find((schema) => schema.name === "User");
    expect(userSchema?.properties).toEqual([
      { name: "id", type: "string", required: true, schemaJson: { type: "string" } },
      { name: "email", type: "string", required: true, schemaJson: { type: "string" } },
    ]);
  });
});
