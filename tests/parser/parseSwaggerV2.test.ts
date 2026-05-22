import { describe, expect, it } from "vitest";
import fixture from "../fixtures/swagger2-basic.json" with { type: "json" };
import { parseSwaggerV2 } from "../../src/parser/parseSwaggerV2.js";

describe("parseSwaggerV2", () => {
  it("normalizes Swagger 2 body parameters, responses, and definitions", () => {
    const doc = parseSwaggerV2(fixture);

    expect(doc.specVersion).toBe("swagger2");
    expect(doc.title).toBe("Billing API");
    expect(doc.endpoints).toHaveLength(1);

    const endpoint = doc.endpoints[0];
    expect(endpoint).toMatchObject({
      method: "POST",
      path: "/payments",
      operationId: "createPayment",
      summary: "Create payment",
      tags: ["payments"],
    });
    expect(endpoint?.requestBodies).toEqual([
      {
        required: true,
        contentType: "application/json",
        schemaName: "CreatePaymentRequest",
        schemaJson: { $ref: "#/definitions/CreatePaymentRequest" },
      },
    ]);
    expect(endpoint?.responses).toEqual([
      {
        statusCode: "201",
        description: "Created",
        contentType: "application/json",
        schemaName: "Payment",
        schemaJson: { $ref: "#/definitions/Payment" },
      },
    ]);

    const requestSchema = doc.schemas.find((schema) => schema.name === "CreatePaymentRequest");
    expect(requestSchema?.properties).toEqual([
      {
        name: "amount",
        type: "number",
        required: true,
        description: "Payment amount",
        schemaJson: { type: "number", description: "Payment amount" },
      },
    ]);
  });

  it("uses top-level consumes and produces for schema-bearing operations", () => {
    const doc = parseSwaggerV2({
      ...fixture,
      consumes: ["application/xml", "application/json"],
      produces: ["application/xml", "application/json"],
    });

    const endpoint = doc.endpoints[0];
    expect(endpoint?.requestBodies.map((body) => body.contentType)).toEqual([
      "application/xml",
      "application/json",
    ]);
    expect(endpoint?.responses).toEqual([
      {
        statusCode: "201",
        description: "Created",
        contentType: "application/xml",
        schemaName: "Payment",
        schemaJson: { $ref: "#/definitions/Payment" },
      },
      {
        statusCode: "201",
        description: "Created",
        contentType: "application/json",
        schemaName: "Payment",
        schemaJson: { $ref: "#/definitions/Payment" },
      },
    ]);
  });

  it("uses operation consumes and produces before top-level values", () => {
    const doc = parseSwaggerV2({
      ...fixture,
      consumes: ["application/xml"],
      produces: ["application/xml"],
      paths: {
        "/payments": {
          post: {
            ...fixture.paths["/payments"].post,
            consumes: ["application/vnd.payment+json"],
            produces: ["application/vnd.payment+json"],
            responses: {
              ...fixture.paths["/payments"].post.responses,
              "204": {
                description: "Accepted",
              },
            },
          },
        },
      },
    });

    const endpoint = doc.endpoints[0];
    expect(endpoint?.requestBodies).toEqual([
      {
        required: true,
        contentType: "application/vnd.payment+json",
        schemaName: "CreatePaymentRequest",
        schemaJson: { $ref: "#/definitions/CreatePaymentRequest" },
      },
    ]);
    expect(endpoint?.responses).toEqual([
      {
        statusCode: "201",
        description: "Created",
        contentType: "application/vnd.payment+json",
        schemaName: "Payment",
        schemaJson: { $ref: "#/definitions/Payment" },
      },
      {
        statusCode: "204",
        description: "Accepted",
      },
    ]);
  });
});
