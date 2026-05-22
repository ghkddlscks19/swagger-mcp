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
});
