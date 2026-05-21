# Task 4: Swagger 2 Parser and Spec Detection

Parent plan: [Swagger MCP MVP](../2026-05-21-swagger-mcp-mvp.md)

**Files:**
- Create: `src/parser/parseSwaggerV2.ts`
- Create: `src/parser/normalizeDocument.ts`
- Create: `tests/fixtures/swagger2-basic.json`
- Create: `tests/parser/parseSwaggerV2.test.ts`
- Create: `tests/parser/normalizeDocument.test.ts`

- [ ] **Step 1: Add Swagger 2 fixture**

Create `tests/fixtures/swagger2-basic.json`:

```json
{
  "swagger": "2.0",
  "info": {
    "title": "Billing API",
    "version": "2.0.0"
  },
  "paths": {
    "/payments": {
      "post": {
        "operationId": "createPayment",
        "summary": "Create payment",
        "tags": ["payments"],
        "parameters": [
          {
            "name": "body",
            "in": "body",
            "required": true,
            "schema": {
              "$ref": "#/definitions/CreatePaymentRequest"
            }
          }
        ],
        "responses": {
          "201": {
            "description": "Created",
            "schema": {
              "$ref": "#/definitions/Payment"
            }
          }
        }
      }
    }
  },
  "definitions": {
    "CreatePaymentRequest": {
      "type": "object",
      "required": ["amount"],
      "properties": {
        "amount": {
          "type": "number",
          "description": "Payment amount"
        }
      }
    },
    "Payment": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        }
      }
    }
  }
}
```

- [ ] **Step 2: Write failing Swagger 2 parser test**

Create `tests/parser/parseSwaggerV2.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import fixture from "../fixtures/swagger2-basic.json";
import { parseSwaggerV2 } from "../../src/parser/parseSwaggerV2";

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
    expect(endpoint.requestBodies).toEqual([
      {
        required: true,
        contentType: "application/json",
        schemaName: "CreatePaymentRequest",
        schemaJson: { $ref: "#/definitions/CreatePaymentRequest" },
      },
    ]);
    expect(endpoint.responses).toEqual([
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
```

- [ ] **Step 3: Implement Swagger 2 parser**

Create `src/parser/parseSwaggerV2.ts`:

```ts
import type {
  NormalizedDocument,
  NormalizedEndpoint,
  NormalizedParameter,
  NormalizedRequestBody,
  NormalizedResponse,
  NormalizedSchema,
  NormalizedSchemaProperty,
} from "./types.js";

const HTTP_METHODS = new Set(["get", "put", "post", "delete", "patch", "options", "head"]);

export function parseSwaggerV2(spec: any): NormalizedDocument {
  const endpoints: NormalizedEndpoint[] = [];

  for (const [path, pathItem] of Object.entries<any>(spec.paths ?? {})) {
    const pathParameters = Array.isArray(pathItem.parameters) ? pathItem.parameters : [];

    for (const [method, operation] of Object.entries<any>(pathItem)) {
      if (!HTTP_METHODS.has(method)) continue;

      const allParameters = [...pathParameters, ...(Array.isArray(operation.parameters) ? operation.parameters : [])];
      const bodyParameters = allParameters.filter((parameter) => parameter.in === "body");
      const nonBodyParameters = allParameters.filter((parameter) => parameter.in !== "body");

      endpoints.push({
        method: method.toUpperCase(),
        path,
        operationId: operation.operationId,
        summary: operation.summary,
        description: operation.description,
        tags: Array.isArray(operation.tags) ? operation.tags : [],
        deprecated: Boolean(operation.deprecated),
        securitySummary: summarizeSecurity(operation.security ?? spec.security),
        parameters: nonBodyParameters.map(normalizeParameter),
        requestBodies: bodyParameters.map(normalizeBodyParameter),
        responses: normalizeResponses(operation.responses),
      });
    }
  }

  return {
    specVersion: "swagger2",
    title: spec.info?.title ?? "Untitled API",
    version: spec.info?.version,
    description: spec.info?.description,
    endpoints,
    schemas: normalizeSchemas(spec.definitions ?? {}),
  };
}

function normalizeParameter(parameter: any): NormalizedParameter {
  return {
    name: parameter.name,
    in: parameter.in,
    required: Boolean(parameter.required),
    schemaJson: parameter.schema ?? parameter,
    description: parameter.description,
  };
}

function normalizeBodyParameter(parameter: any): NormalizedRequestBody {
  return {
    required: Boolean(parameter.required),
    contentType: "application/json",
    schemaName: extractSchemaName(parameter.schema),
    schemaJson: parameter.schema,
    description: parameter.description,
  };
}

function normalizeResponses(responses: any): NormalizedResponse[] {
  return Object.entries<any>(responses ?? {}).map(([statusCode, response]) => ({
    statusCode,
    description: response.description,
    contentType: response.schema ? "application/json" : undefined,
    schemaName: extractSchemaName(response.schema),
    schemaJson: response.schema,
  }));
}

function normalizeSchemas(schemas: Record<string, any>): NormalizedSchema[] {
  return Object.entries(schemas).map(([name, schema]) => ({
    name,
    schemaJson: schema,
    description: schema.description,
    properties: normalizeSchemaProperties(schema),
  }));
}

function normalizeSchemaProperties(schema: any): NormalizedSchemaProperty[] {
  const required = new Set(Array.isArray(schema.required) ? schema.required : []);

  return Object.entries<any>(schema.properties ?? {}).map(([name, property]) => ({
    name,
    type: property.type,
    required: required.has(name),
    description: property.description,
    schemaJson: property,
  }));
}

function extractSchemaName(schema: any): string | undefined {
  const ref = schema?.$ref;
  return typeof ref === "string" ? ref.split("/").at(-1) : undefined;
}

function summarizeSecurity(security: any): string | undefined {
  if (!Array.isArray(security) || security.length === 0) return undefined;
  return JSON.stringify(security);
}
```

- [ ] **Step 4: Write spec detection tests**

Create `tests/parser/normalizeDocument.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import openApiFixture from "../fixtures/openapi3-basic.json";
import swaggerFixture from "../fixtures/swagger2-basic.json";
import { normalizeDocument } from "../../src/parser/normalizeDocument";

describe("normalizeDocument", () => {
  it("detects OpenAPI 3 documents", () => {
    expect(normalizeDocument(openApiFixture).specVersion).toBe("openapi3");
  });

  it("detects Swagger 2 documents", () => {
    expect(normalizeDocument(swaggerFixture).specVersion).toBe("swagger2");
  });

  it("rejects unsupported documents", () => {
    expect(() => normalizeDocument({ info: { title: "No version" } })).toThrow("Unsupported Swagger/OpenAPI document");
  });
});
```

- [ ] **Step 5: Implement spec detection**

Create `src/parser/normalizeDocument.ts`:

```ts
import { parseOpenApi } from "./parseOpenApi.js";
import { parseSwaggerV2 } from "./parseSwaggerV2.js";
import type { NormalizedDocument } from "./types.js";

export function normalizeDocument(spec: any): NormalizedDocument {
  if (typeof spec?.openapi === "string" && spec.openapi.startsWith("3.")) {
    return parseOpenApi(spec);
  }

  if (spec?.swagger === "2.0") {
    return parseSwaggerV2(spec);
  }

  throw new Error("Unsupported Swagger/OpenAPI document");
}
```

- [ ] **Step 6: Run parser tests**

Run:

```bash
npm test -- tests/parser
```

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/parser/parseSwaggerV2.ts src/parser/normalizeDocument.ts tests/fixtures/swagger2-basic.json tests/parser/parseSwaggerV2.test.ts tests/parser/normalizeDocument.test.ts
git commit -m "feat: parse swagger2 documents"
```

---
