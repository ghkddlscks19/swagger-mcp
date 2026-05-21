# Task 3: Parser Types, Fixtures, and OpenAPI 3 Parser

Parent plan: [Swagger MCP MVP](../2026-05-21-swagger-mcp-mvp.md)

**Files:**
- Create: `src/parser/types.ts`
- Create: `src/parser/parseOpenApi.ts`
- Create: `tests/fixtures/openapi3-basic.json`
- Create: `tests/parser/parseOpenApi.test.ts`

- [ ] **Step 1: Define normalized parser types**

Create `src/parser/types.ts`:

```ts
export type NormalizedSpecVersion = "openapi3" | "swagger2";

export interface NormalizedDocument {
  specVersion: NormalizedSpecVersion;
  title: string;
  version?: string;
  description?: string;
  endpoints: NormalizedEndpoint[];
  schemas: NormalizedSchema[];
}

export interface NormalizedEndpoint {
  method: string;
  path: string;
  operationId?: string;
  summary?: string;
  description?: string;
  tags: string[];
  deprecated: boolean;
  securitySummary?: string;
  parameters: NormalizedParameter[];
  requestBodies: NormalizedRequestBody[];
  responses: NormalizedResponse[];
}

export interface NormalizedParameter {
  name: string;
  in: string;
  required: boolean;
  schemaJson?: unknown;
  description?: string;
}

export interface NormalizedRequestBody {
  required: boolean;
  contentType: string;
  schemaName?: string;
  schemaJson?: unknown;
  description?: string;
}

export interface NormalizedResponse {
  statusCode: string;
  description?: string;
  contentType?: string;
  schemaName?: string;
  schemaJson?: unknown;
}

export interface NormalizedSchema {
  name: string;
  schemaJson: unknown;
  description?: string;
  properties: NormalizedSchemaProperty[];
}

export interface NormalizedSchemaProperty {
  name: string;
  type?: string;
  required: boolean;
  description?: string;
  schemaJson?: unknown;
}
```

- [ ] **Step 2: Add OpenAPI 3 fixture**

Create `tests/fixtures/openapi3-basic.json`:

```json
{
  "openapi": "3.0.3",
  "info": {
    "title": "User API",
    "version": "1.0.0",
    "description": "API for users"
  },
  "paths": {
    "/users": {
      "post": {
        "operationId": "createUser",
        "summary": "Create user",
        "description": "Creates a new user account.",
        "tags": ["users"],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/CreateUserRequest"
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "Created",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/User"
                }
              }
            }
          },
          "400": {
            "description": "Invalid request"
          }
        }
      }
    },
    "/users/{id}": {
      "get": {
        "operationId": "getUser",
        "summary": "Get user",
        "tags": ["users"],
        "parameters": [
          {
            "name": "id",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string"
            },
            "description": "User id"
          }
        ],
        "responses": {
          "200": {
            "description": "OK",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/User"
                }
              }
            }
          }
        }
      }
    }
  },
  "components": {
    "schemas": {
      "CreateUserRequest": {
        "type": "object",
        "required": ["email", "password"],
        "properties": {
          "email": {
            "type": "string",
            "description": "Email address"
          },
          "password": {
            "type": "string"
          }
        }
      },
      "User": {
        "type": "object",
        "required": ["id", "email"],
        "properties": {
          "id": {
            "type": "string"
          },
          "email": {
            "type": "string"
          }
        }
      }
    }
  }
}
```

- [ ] **Step 3: Write failing OpenAPI parser tests**

Create `tests/parser/parseOpenApi.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import fixture from "../fixtures/openapi3-basic.json";
import { parseOpenApi } from "../../src/parser/parseOpenApi";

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
```

- [ ] **Step 4: Run test to verify failure**

Run:

```bash
npm test -- tests/parser/parseOpenApi.test.ts
```

Expected: FAIL because `src/parser/parseOpenApi.ts` does not exist.

- [ ] **Step 5: Implement OpenAPI 3 parser**

Create `src/parser/parseOpenApi.ts`:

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

const HTTP_METHODS = new Set(["get", "put", "post", "delete", "patch", "options", "head", "trace"]);

export function parseOpenApi(spec: any): NormalizedDocument {
  const endpoints: NormalizedEndpoint[] = [];

  for (const [path, pathItem] of Object.entries<any>(spec.paths ?? {})) {
    const pathParameters = Array.isArray(pathItem.parameters) ? pathItem.parameters : [];

    for (const [method, operation] of Object.entries<any>(pathItem)) {
      if (!HTTP_METHODS.has(method)) continue;

      const operationParameters = Array.isArray(operation.parameters) ? operation.parameters : [];
      endpoints.push({
        method: method.toUpperCase(),
        path,
        operationId: operation.operationId,
        summary: operation.summary,
        description: operation.description,
        tags: Array.isArray(operation.tags) ? operation.tags : [],
        deprecated: Boolean(operation.deprecated),
        securitySummary: summarizeSecurity(operation.security ?? spec.security),
        parameters: [...pathParameters, ...operationParameters].map(normalizeParameter),
        requestBodies: normalizeRequestBody(operation.requestBody),
        responses: normalizeResponses(operation.responses),
      });
    }
  }

  return {
    specVersion: "openapi3",
    title: spec.info?.title ?? "Untitled API",
    version: spec.info?.version,
    description: spec.info?.description,
    endpoints,
    schemas: normalizeSchemas(spec.components?.schemas ?? {}),
  };
}

function normalizeParameter(parameter: any): NormalizedParameter {
  return {
    name: parameter.name,
    in: parameter.in,
    required: Boolean(parameter.required),
    schemaJson: parameter.schema,
    description: parameter.description,
  };
}

function normalizeRequestBody(requestBody: any): NormalizedRequestBody[] {
  if (!requestBody?.content) return [];

  return Object.entries<any>(requestBody.content).map(([contentType, mediaType]) => ({
    required: Boolean(requestBody.required),
    contentType,
    schemaName: extractSchemaName(mediaType.schema),
    schemaJson: mediaType.schema,
    description: requestBody.description,
  }));
}

function normalizeResponses(responses: any): NormalizedResponse[] {
  return Object.entries<any>(responses ?? {}).flatMap(([statusCode, response]) => {
    if (!response.content) {
      return [{ statusCode, description: response.description }];
    }

    return Object.entries<any>(response.content).map(([contentType, mediaType]) => ({
      statusCode,
      description: response.description,
      contentType,
      schemaName: extractSchemaName(mediaType.schema),
      schemaJson: mediaType.schema,
    }));
  });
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

- [ ] **Step 6: Run parser test**

Run:

```bash
npm test -- tests/parser/parseOpenApi.test.ts
```

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/parser/types.ts src/parser/parseOpenApi.ts tests/fixtures/openapi3-basic.json tests/parser/parseOpenApi.test.ts
git commit -m "feat: parse openapi3 documents"
```

---
