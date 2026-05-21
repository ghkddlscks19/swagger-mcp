# Swagger MCP MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the first Swagger/OpenAPI API Context MCP server that imports Swagger/OpenAPI documents into MySQL and exposes read-only MCP tools for API discovery.

**Architecture:** The CLI is the only MVP write path: it loads a Swagger/OpenAPI URL or file, parses it, hashes it, and stores raw plus normalized API context through Prisma. The MCP stdio server is read-only and returns focused structured data from repositories/search rather than exposing raw full specs to LLM clients.

**Tech Stack:** TypeScript, Node.js, Prisma, MySQL, MCP TypeScript SDK, Vitest, tsx, yaml.

---

## File Map

### Project Setup

- Create `package.json`: scripts, dependencies, package entry points.
- Create `tsconfig.json`: strict TypeScript config.
- Create `.gitignore`: Node, Prisma, env, and coverage ignores.
- Create `.env.example`: documents required database configuration.
- Create `vitest.config.ts`: test runner config.

### Prisma and Database

- Create `prisma/schema.prisma`: MySQL datasource, Prisma client generator, API context models.
- Create `src/db/prisma.ts`: singleton Prisma client.

### Shared Types and Utilities

- Create `src/parser/types.ts`: normalized parser output types shared by parser/importer/tests.
- Create `src/shared/errors.ts`: typed application errors.
- Create `src/shared/hash.ts`: stable JSON hashing for import deduplication.
- Create `src/shared/logger.ts`: small console logger wrapper.
- Create `src/config/env.ts`: environment parsing.

### Parser

- Create `src/parser/normalizeDocument.ts`: detects OpenAPI 3.x versus Swagger 2.0 and dispatches parsing.
- Create `src/parser/parseOpenApi.ts`: OpenAPI 3.x parser.
- Create `src/parser/parseSwaggerV2.ts`: Swagger 2.0 parser.
- Create fixtures:
  - `tests/fixtures/openapi3-basic.json`
  - `tests/fixtures/swagger2-basic.json`
- Create parser tests:
  - `tests/parser/normalizeDocument.test.ts`
  - `tests/parser/parseOpenApi.test.ts`
  - `tests/parser/parseSwaggerV2.test.ts`

### Importer and CLI

- Create `src/importer/loadSwagger.ts`: load from URL or local file and parse JSON/YAML.
- Create `src/importer/importSwaggerDocument.ts`: import orchestration and persistence.
- Create `src/repositories/serviceRepository.ts`: service queries.
- Create `src/repositories/documentRepository.ts`: document queries.
- Create `src/repositories/endpointRepository.ts`: endpoint/detail queries and replacement.
- Create `src/repositories/schemaRepository.ts`: schema queries and replacement.
- Create `src/cli/index.ts`: CLI entry point.
- Create `src/cli/commands/importSwagger.ts`: import command.

### Search and MCP

- Create `src/search/apiSearch.ts`: MySQL-backed text search using Prisma queries.
- Create `src/mcp/server.ts`: stdio MCP server registration.
- Create MCP tool files:
  - `src/mcp/tools/listServices.ts`
  - `src/mcp/tools/listServiceEndpoints.ts`
  - `src/mcp/tools/searchApis.ts`
  - `src/mcp/tools/getApiEndpoint.ts`
  - `src/mcp/tools/findSchema.ts`
  - `src/mcp/tools/suggestApiFlow.ts`
- Create MCP tests:
  - `tests/mcp/tools.test.ts`

---

## Task 1: Project Tooling Skeleton

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vitest.config.ts`
- Create: `.gitignore`
- Create: `.env.example`

- [ ] **Step 1: Create package metadata and scripts**

Create `package.json`:

```json
{
  "name": "swagger-mcp",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "bin": {
    "swagger-mcp": "./dist/cli/index.js",
    "swagger-mcp-server": "./dist/mcp/server.js"
  },
  "scripts": {
    "build": "tsc -p tsconfig.json",
    "typecheck": "tsc -p tsconfig.json --noEmit",
    "test": "vitest run",
    "test:watch": "vitest",
    "dev:cli": "tsx src/cli/index.ts",
    "dev:mcp": "tsx src/mcp/server.ts",
    "prisma:generate": "prisma generate",
    "prisma:migrate": "prisma migrate dev"
  },
  "dependencies": {
    "@modelcontextprotocol/sdk": "^1.0.0",
    "@prisma/client": "^5.0.0",
    "commander": "^12.0.0",
    "yaml": "^2.0.0",
    "zod": "^3.0.0"
  },
  "devDependencies": {
    "@types/node": "^20.0.0",
    "prisma": "^5.0.0",
    "tsx": "^4.0.0",
    "typescript": "^5.0.0",
    "vitest": "^1.0.0"
  }
}
```

- [ ] **Step 2: Create TypeScript config**

Create `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true,
    "skipLibCheck": true,
    "outDir": "dist",
    "rootDir": ".",
    "types": ["node", "vitest/globals"]
  },
  "include": ["src/**/*.ts", "tests/**/*.ts", "vitest.config.ts"]
}
```

- [ ] **Step 3: Create test config**

Create `vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    include: ["tests/**/*.test.ts"],
  },
});
```

- [ ] **Step 4: Create ignore and env examples**

Create `.gitignore`:

```gitignore
node_modules/
dist/
coverage/
.env
.env.*
!.env.example
```

Create `.env.example`:

```dotenv
DATABASE_URL="mysql://user:password@localhost:3306/swagger_mcp"
```

- [ ] **Step 5: Install dependencies**

Run:

```bash
npm install
```

Expected: `package-lock.json` is created and dependencies install successfully.

- [ ] **Step 6: Verify empty project tooling**

Run:

```bash
npm run typecheck
npm test
```

Expected: typecheck passes; Vitest reports no tests or passes once tests exist.

- [ ] **Step 7: Commit**

```bash
git add package.json package-lock.json tsconfig.json vitest.config.ts .gitignore .env.example
git commit -m "chore: set up typescript project"
```

---

## Task 2: Prisma Schema and Database Client

**Files:**
- Create: `prisma/schema.prisma`
- Create: `src/db/prisma.ts`
- Create: `src/config/env.ts`

- [ ] **Step 1: Write Prisma schema**

Create `prisma/schema.prisma`:

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "mysql"
  url      = env("DATABASE_URL")
}

model ApiService {
  id          String        @id @default(cuid())
  name        String        @unique
  displayName String
  description String?       @db.Text
  createdAt   DateTime      @default(now())
  updatedAt   DateTime      @updatedAt
  documents   ApiDocument[]
  endpoints   ApiEndpoint[]
  schemas     ApiSchema[]
}

model ApiDocument {
  id             String        @id @default(cuid())
  serviceId      String
  sourceType     SourceType
  sourceLocation String        @db.Text
  specVersion    SpecVersion
  title          String
  version        String?
  rawSpecJson    Json
  importedAt     DateTime      @default(now())
  contentHash    String
  service        ApiService    @relation(fields: [serviceId], references: [id], onDelete: Cascade)
  endpoints      ApiEndpoint[]
  schemas        ApiSchema[]

  @@index([serviceId, importedAt])
  @@index([contentHash])
}

model ApiEndpoint {
  id              String           @id @default(cuid())
  serviceId       String
  documentId      String
  method          String
  path            String
  operationId     String?
  summary         String?          @db.Text
  description     String?          @db.Text
  tags            Json
  deprecated      Boolean          @default(false)
  securitySummary String?          @db.Text
  service         ApiService       @relation(fields: [serviceId], references: [id], onDelete: Cascade)
  document        ApiDocument      @relation(fields: [documentId], references: [id], onDelete: Cascade)
  parameters      ApiParameter[]
  requestBodies   ApiRequestBody[]
  responses       ApiResponse[]

  @@unique([documentId, method, path])
  @@index([serviceId, method])
  @@index([serviceId, path])
}

model ApiParameter {
  id          String      @id @default(cuid())
  endpointId  String
  name        String
  in          String
  required    Boolean     @default(false)
  schemaJson  Json?
  description String?     @db.Text
  endpoint    ApiEndpoint @relation(fields: [endpointId], references: [id], onDelete: Cascade)

  @@index([endpointId])
  @@index([name])
}

model ApiRequestBody {
  id          String      @id @default(cuid())
  endpointId  String
  required    Boolean     @default(false)
  contentType String
  schemaName  String?
  schemaJson  Json?
  description String?     @db.Text
  endpoint    ApiEndpoint @relation(fields: [endpointId], references: [id], onDelete: Cascade)

  @@index([endpointId])
  @@index([schemaName])
}

model ApiResponse {
  id          String      @id @default(cuid())
  endpointId  String
  statusCode  String
  description String?     @db.Text
  contentType String?
  schemaName  String?
  schemaJson  Json?
  endpoint    ApiEndpoint @relation(fields: [endpointId], references: [id], onDelete: Cascade)

  @@index([endpointId])
  @@index([schemaName])
}

model ApiSchema {
  id          String              @id @default(cuid())
  serviceId   String
  documentId  String
  name        String
  schemaJson  Json
  description String?             @db.Text
  service     ApiService          @relation(fields: [serviceId], references: [id], onDelete: Cascade)
  document    ApiDocument         @relation(fields: [documentId], references: [id], onDelete: Cascade)
  properties  ApiSchemaProperty[]

  @@unique([documentId, name])
  @@index([serviceId, name])
}

model ApiSchemaProperty {
  id          String    @id @default(cuid())
  schemaId    String
  name        String
  type        String?
  required    Boolean   @default(false)
  description String?   @db.Text
  schemaJson  Json?
  schema      ApiSchema @relation(fields: [schemaId], references: [id], onDelete: Cascade)

  @@index([schemaId])
  @@index([name])
}

enum SourceType {
  url
  file
}

enum SpecVersion {
  openapi3
  swagger2
}
```

- [ ] **Step 2: Create environment parser**

Create `src/config/env.ts`:

```ts
import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
});

export function readEnv(input = process.env) {
  return envSchema.parse(input);
}
```

- [ ] **Step 3: Create Prisma client**

Create `src/db/prisma.ts`:

```ts
import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient();
```

- [ ] **Step 4: Generate Prisma client**

Run:

```bash
npm run prisma:generate
```

Expected: Prisma client generation succeeds.

- [ ] **Step 5: Create initial migration**

Run only when a local MySQL database is available and `DATABASE_URL` is configured:

```bash
npm run prisma:migrate -- --name init
```

Expected: migration is created under `prisma/migrations/` and applied to MySQL.

- [ ] **Step 6: Verify typecheck**

Run:

```bash
npm run typecheck
```

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add prisma/schema.prisma prisma/migrations src/config/env.ts src/db/prisma.ts
git commit -m "feat: add prisma api context schema"
```

---

## Task 3: Parser Types, Fixtures, and OpenAPI 3 Parser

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

## Task 4: Swagger 2 Parser and Spec Detection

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

## Task 5: Swagger Loader and Hashing

**Files:**
- Create: `src/importer/loadSwagger.ts`
- Create: `src/shared/hash.ts`
- Create: `src/shared/errors.ts`
- Create: `tests/importer/loadSwagger.test.ts`
- Create: `tests/shared/hash.test.ts`

- [ ] **Step 1: Write hash tests**

Create `tests/shared/hash.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { hashJson } from "../../src/shared/hash";

describe("hashJson", () => {
  it("returns the same hash for objects with different key order", () => {
    expect(hashJson({ b: 2, a: 1 })).toBe(hashJson({ a: 1, b: 2 }));
  });
});
```

- [ ] **Step 2: Implement stable JSON hashing**

Create `src/shared/hash.ts`:

```ts
import { createHash } from "node:crypto";

export function hashJson(value: unknown): string {
  return createHash("sha256").update(stableStringify(value)).digest("hex");
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(",")}]`;
  }

  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b));
    return `{${entries.map(([key, nested]) => `${JSON.stringify(key)}:${stableStringify(nested)}`).join(",")}}`;
  }

  return JSON.stringify(value);
}
```

- [ ] **Step 3: Write loader tests**

Create `tests/importer/loadSwagger.test.ts`:

```ts
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { loadSwaggerFromFile } from "../../src/importer/loadSwagger";

let tempDir: string | undefined;

afterEach(async () => {
  if (tempDir) await rm(tempDir, { recursive: true, force: true });
  tempDir = undefined;
});

describe("loadSwaggerFromFile", () => {
  it("loads JSON files", async () => {
    tempDir = await mkdtemp(join(tmpdir(), "swagger-mcp-"));
    const file = join(tempDir, "openapi.json");
    await writeFile(file, JSON.stringify({ openapi: "3.0.0", info: { title: "JSON API" } }));

    await expect(loadSwaggerFromFile(file)).resolves.toMatchObject({
      spec: { openapi: "3.0.0", info: { title: "JSON API" } },
      sourceLocation: file,
      sourceType: "file",
    });
  });

  it("loads YAML files", async () => {
    tempDir = await mkdtemp(join(tmpdir(), "swagger-mcp-"));
    const file = join(tempDir, "openapi.yaml");
    await writeFile(file, "openapi: 3.0.0\ninfo:\n  title: YAML API\n");

    const loaded = await loadSwaggerFromFile(file);
    expect(loaded.spec).toMatchObject({ openapi: "3.0.0", info: { title: "YAML API" } });
  });
});
```

- [ ] **Step 4: Implement loader and errors**

Create `src/shared/errors.ts`:

```ts
export class AppError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AppError";
  }
}
```

Create `src/importer/loadSwagger.ts`:

```ts
import { readFile } from "node:fs/promises";
import YAML from "yaml";
import { AppError } from "../shared/errors.js";

export interface LoadedSwagger {
  spec: unknown;
  sourceType: "url" | "file";
  sourceLocation: string;
}

export async function loadSwaggerFromFile(filePath: string): Promise<LoadedSwagger> {
  const content = await readFile(filePath, "utf8");
  return {
    spec: parseDocument(content, filePath),
    sourceType: "file",
    sourceLocation: filePath,
  };
}

export async function loadSwaggerFromUrl(url: string): Promise<LoadedSwagger> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new AppError(`Failed to fetch Swagger URL: ${response.status} ${response.statusText}`);
  }

  const content = await response.text();
  return {
    spec: parseDocument(content, url),
    sourceType: "url",
    sourceLocation: url,
  };
}

function parseDocument(content: string, source: string): unknown {
  try {
    return JSON.parse(content);
  } catch {
    try {
      return YAML.parse(content);
    } catch (error) {
      throw new AppError(`Failed to parse Swagger document from ${source}`);
    }
  }
}
```

- [ ] **Step 5: Run tests**

Run:

```bash
npm test -- tests/shared/hash.test.ts tests/importer/loadSwagger.test.ts
```

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/shared/hash.ts src/shared/errors.ts src/importer/loadSwagger.ts tests/shared/hash.test.ts tests/importer/loadSwagger.test.ts
git commit -m "feat: load and hash swagger documents"
```

---

## Task 6: Repository Persistence for Imports

**Files:**
- Create: `src/repositories/serviceRepository.ts`
- Create: `src/repositories/documentRepository.ts`
- Create: `src/repositories/endpointRepository.ts`
- Create: `src/repositories/schemaRepository.ts`
- Create: `src/importer/importSwaggerDocument.ts`
- Create: `tests/importer/importSwaggerDocument.test.ts`

- [ ] **Step 1: Write importer persistence test**

Create `tests/importer/importSwaggerDocument.test.ts`:

```ts
import { PrismaClient } from "@prisma/client";
import { beforeEach, describe, expect, it } from "vitest";
import fixture from "../fixtures/openapi3-basic.json";
import { importSwaggerDocument } from "../../src/importer/importSwaggerDocument";

const prisma = new PrismaClient();

beforeEach(async () => {
  await prisma.apiSchemaProperty.deleteMany();
  await prisma.apiSchema.deleteMany();
  await prisma.apiResponse.deleteMany();
  await prisma.apiRequestBody.deleteMany();
  await prisma.apiParameter.deleteMany();
  await prisma.apiEndpoint.deleteMany();
  await prisma.apiDocument.deleteMany();
  await prisma.apiService.deleteMany();
});

describe("importSwaggerDocument", () => {
  it("stores raw and normalized API context", async () => {
    const result = await importSwaggerDocument({
      spec: fixture,
      sourceType: "file",
      sourceLocation: "tests/fixtures/openapi3-basic.json",
      serviceName: "user",
    });

    expect(result.status).toBe("imported");
    expect(result.endpointCount).toBe(2);
    expect(result.schemaCount).toBe(2);

    await expect(prisma.apiService.count()).resolves.toBe(1);
    await expect(prisma.apiDocument.count()).resolves.toBe(1);
    await expect(prisma.apiEndpoint.count()).resolves.toBe(2);
    await expect(prisma.apiSchema.count()).resolves.toBe(2);
  });

  it("skips unchanged imports for the same service and source", async () => {
    await importSwaggerDocument({
      spec: fixture,
      sourceType: "file",
      sourceLocation: "tests/fixtures/openapi3-basic.json",
      serviceName: "user",
    });

    const result = await importSwaggerDocument({
      spec: fixture,
      sourceType: "file",
      sourceLocation: "tests/fixtures/openapi3-basic.json",
      serviceName: "user",
    });

    expect(result.status).toBe("unchanged");
    await expect(prisma.apiDocument.count()).resolves.toBe(1);
  });
});
```

- [ ] **Step 2: Implement repositories**

Create `src/repositories/serviceRepository.ts`:

```ts
import type { PrismaClient } from "@prisma/client";

export async function upsertService(
  prisma: PrismaClient,
  input: { name: string; displayName: string; description?: string },
) {
  return prisma.apiService.upsert({
    where: { name: input.name },
    update: {
      displayName: input.displayName,
      description: input.description,
    },
    create: input,
  });
}
```

Create `src/repositories/documentRepository.ts`:

```ts
import type { PrismaClient, SourceType, SpecVersion } from "@prisma/client";

export async function findLatestDocumentForSource(
  prisma: PrismaClient,
  input: { serviceId: string; sourceLocation: string },
) {
  return prisma.apiDocument.findFirst({
    where: {
      serviceId: input.serviceId,
      sourceLocation: input.sourceLocation,
    },
    orderBy: { importedAt: "desc" },
  });
}

export async function createDocument(
  prisma: PrismaClient,
  input: {
    serviceId: string;
    sourceType: SourceType;
    sourceLocation: string;
    specVersion: SpecVersion;
    title: string;
    version?: string;
    rawSpecJson: unknown;
    contentHash: string;
  },
) {
  return prisma.apiDocument.create({
    data: {
      ...input,
      version: input.version ?? null,
    },
  });
}
```

Create `src/repositories/endpointRepository.ts`:

```ts
import type { PrismaClient } from "@prisma/client";
import type { NormalizedEndpoint } from "../parser/types.js";

export async function replaceServiceEndpoints(
  prisma: PrismaClient,
  input: { serviceId: string; documentId: string; endpoints: NormalizedEndpoint[] },
) {
  await prisma.apiEndpoint.deleteMany({ where: { serviceId: input.serviceId } });

  for (const endpoint of input.endpoints) {
    await prisma.apiEndpoint.create({
      data: {
        serviceId: input.serviceId,
        documentId: input.documentId,
        method: endpoint.method,
        path: endpoint.path,
        operationId: endpoint.operationId ?? null,
        summary: endpoint.summary ?? null,
        description: endpoint.description ?? null,
        tags: endpoint.tags,
        deprecated: endpoint.deprecated,
        securitySummary: endpoint.securitySummary ?? null,
        parameters: {
          create: endpoint.parameters.map((parameter) => ({
            name: parameter.name,
            in: parameter.in,
            required: parameter.required,
            schemaJson: parameter.schemaJson ?? undefined,
            description: parameter.description ?? null,
          })),
        },
        requestBodies: {
          create: endpoint.requestBodies.map((body) => ({
            required: body.required,
            contentType: body.contentType,
            schemaName: body.schemaName ?? null,
            schemaJson: body.schemaJson ?? undefined,
            description: body.description ?? null,
          })),
        },
        responses: {
          create: endpoint.responses.map((response) => ({
            statusCode: response.statusCode,
            description: response.description ?? null,
            contentType: response.contentType ?? null,
            schemaName: response.schemaName ?? null,
            schemaJson: response.schemaJson ?? undefined,
          })),
        },
      },
    });
  }
}
```

Create `src/repositories/schemaRepository.ts`:

```ts
import type { PrismaClient } from "@prisma/client";
import type { NormalizedSchema } from "../parser/types.js";

export async function replaceServiceSchemas(
  prisma: PrismaClient,
  input: { serviceId: string; documentId: string; schemas: NormalizedSchema[] },
) {
  await prisma.apiSchema.deleteMany({ where: { serviceId: input.serviceId } });

  for (const schema of input.schemas) {
    await prisma.apiSchema.create({
      data: {
        serviceId: input.serviceId,
        documentId: input.documentId,
        name: schema.name,
        schemaJson: schema.schemaJson,
        description: schema.description ?? null,
        properties: {
          create: schema.properties.map((property) => ({
            name: property.name,
            type: property.type ?? null,
            required: property.required,
            description: property.description ?? null,
            schemaJson: property.schemaJson ?? undefined,
          })),
        },
      },
    });
  }
}
```

- [ ] **Step 3: Implement import orchestration**

Create `src/importer/importSwaggerDocument.ts`:

```ts
import type { SourceType, SpecVersion } from "@prisma/client";
import { prisma } from "../db/prisma.js";
import { normalizeDocument } from "../parser/normalizeDocument.js";
import { createDocument, findLatestDocumentForSource } from "../repositories/documentRepository.js";
import { replaceServiceEndpoints } from "../repositories/endpointRepository.js";
import { replaceServiceSchemas } from "../repositories/schemaRepository.js";
import { upsertService } from "../repositories/serviceRepository.js";
import { hashJson } from "../shared/hash.js";

export interface ImportSwaggerDocumentInput {
  spec: unknown;
  sourceType: SourceType;
  sourceLocation: string;
  serviceName?: string;
}

export interface ImportSwaggerDocumentResult {
  status: "imported" | "unchanged";
  serviceName: string;
  endpointCount: number;
  schemaCount: number;
  contentHash: string;
}

export async function importSwaggerDocument(input: ImportSwaggerDocumentInput): Promise<ImportSwaggerDocumentResult> {
  const normalized = normalizeDocument(input.spec);
  const serviceName = input.serviceName ?? slugify(normalized.title);
  const contentHash = hashJson(input.spec);

  return prisma.$transaction(async (tx) => {
    const service = await upsertService(tx, {
      name: serviceName,
      displayName: normalized.title,
      description: normalized.description,
    });

    const latest = await findLatestDocumentForSource(tx, {
      serviceId: service.id,
      sourceLocation: input.sourceLocation,
    });

    if (latest?.contentHash === contentHash) {
      return {
        status: "unchanged",
        serviceName,
        endpointCount: normalized.endpoints.length,
        schemaCount: normalized.schemas.length,
        contentHash,
      };
    }

    const document = await createDocument(tx, {
      serviceId: service.id,
      sourceType: input.sourceType,
      sourceLocation: input.sourceLocation,
      specVersion: normalized.specVersion as SpecVersion,
      title: normalized.title,
      version: normalized.version,
      rawSpecJson: input.spec,
      contentHash,
    });

    await replaceServiceEndpoints(tx, {
      serviceId: service.id,
      documentId: document.id,
      endpoints: normalized.endpoints,
    });
    await replaceServiceSchemas(tx, {
      serviceId: service.id,
      documentId: document.id,
      schemas: normalized.schemas,
    });

    return {
      status: "imported",
      serviceName,
      endpointCount: normalized.endpoints.length,
      schemaCount: normalized.schemas.length,
      contentHash,
    };
  });
}

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
```

- [ ] **Step 4: Run importer tests**

Run with a configured test database:

```bash
npm test -- tests/importer/importSwaggerDocument.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/repositories src/importer/importSwaggerDocument.ts tests/importer/importSwaggerDocument.test.ts
git commit -m "feat: persist imported api context"
```

---

## Task 7: CLI Import Command

**Files:**
- Create: `src/cli/index.ts`
- Create: `src/cli/commands/importSwagger.ts`
- Create: `src/shared/logger.ts`

- [ ] **Step 1: Create logger**

Create `src/shared/logger.ts`:

```ts
export const logger = {
  info(message: string) {
    console.log(message);
  },
  error(message: string) {
    console.error(message);
  },
};
```

- [ ] **Step 2: Create import command**

Create `src/cli/commands/importSwagger.ts`:

```ts
import { Command } from "commander";
import { importSwaggerDocument } from "../../importer/importSwaggerDocument.js";
import { loadSwaggerFromFile, loadSwaggerFromUrl } from "../../importer/loadSwagger.js";
import { logger } from "../../shared/logger.js";

export function createImportSwaggerCommand() {
  return new Command("import")
    .description("Import a Swagger/OpenAPI document")
    .option("--service <name>", "Stable service name")
    .option("--url <url>", "Swagger/OpenAPI URL")
    .option("--file <path>", "Local Swagger/OpenAPI file")
    .action(async (options: { service?: string; url?: string; file?: string }) => {
      if ((options.url && options.file) || (!options.url && !options.file)) {
        throw new Error("Provide exactly one of --url or --file");
      }

      const loaded = options.url
        ? await loadSwaggerFromUrl(options.url)
        : await loadSwaggerFromFile(options.file as string);

      const result = await importSwaggerDocument({
        spec: loaded.spec,
        sourceType: loaded.sourceType,
        sourceLocation: loaded.sourceLocation,
        serviceName: options.service,
      });

      logger.info(
        `Import ${result.status}: service=${result.serviceName} endpoints=${result.endpointCount} schemas=${result.schemaCount}`,
      );
    });
}
```

- [ ] **Step 3: Create CLI entrypoint**

Create `src/cli/index.ts`:

```ts
#!/usr/bin/env node
import { Command } from "commander";
import { createImportSwaggerCommand } from "./commands/importSwagger.js";
import { logger } from "../shared/logger.js";

const program = new Command();

program.name("swagger-mcp").description("Swagger/OpenAPI API Context MCP CLI").version("0.1.0");
program.addCommand(createImportSwaggerCommand());

program.parseAsync(process.argv).catch((error) => {
  logger.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
```

- [ ] **Step 4: Run typecheck**

Run:

```bash
npm run typecheck
```

Expected: PASS.

- [ ] **Step 5: Smoke test CLI validation**

Run:

```bash
npm run dev:cli -- import
```

Expected: exits with message `Provide exactly one of --url or --file`.

- [ ] **Step 6: Commit**

```bash
git add src/cli src/shared/logger.ts
git commit -m "feat: add swagger import cli"
```

---

## Task 8: Repository Read APIs and Search

**Files:**
- Modify: `src/repositories/serviceRepository.ts`
- Modify: `src/repositories/endpointRepository.ts`
- Modify: `src/repositories/schemaRepository.ts`
- Create: `src/search/apiSearch.ts`
- Create: `tests/search/apiSearch.test.ts`

- [ ] **Step 1: Add read repository functions**

Modify `src/repositories/serviceRepository.ts` to include:

```ts
export async function listServices(prisma: PrismaClient) {
  const services = await prisma.apiService.findMany({
    orderBy: { name: "asc" },
    include: {
      documents: { orderBy: { importedAt: "desc" }, take: 1 },
      _count: { select: { endpoints: true } },
    },
  });

  return services.map((service) => ({
    id: service.id,
    name: service.name,
    displayName: service.displayName,
    description: service.description,
    version: service.documents[0]?.version ?? null,
    endpointCount: service._count.endpoints,
    lastImportedAt: service.documents[0]?.importedAt ?? null,
  }));
}
```

Modify `src/repositories/endpointRepository.ts` to include:

```ts
export async function listServiceEndpoints(
  prisma: PrismaClient,
  input: { service: string; tag?: string; method?: string },
) {
  const endpoints = await prisma.apiEndpoint.findMany({
    where: {
      service: { name: input.service },
      method: input.method?.toUpperCase(),
    },
    orderBy: [{ path: "asc" }, { method: "asc" }],
  });

  return endpoints.filter((endpoint) => {
    if (!input.tag) return true;
    return Array.isArray(endpoint.tags) && endpoint.tags.includes(input.tag);
  });
}

export async function getEndpointDetail(
  prisma: PrismaClient,
  input: { endpointId?: string; service?: string; method?: string; path?: string },
) {
  return prisma.apiEndpoint.findFirst({
    where: input.endpointId
      ? { id: input.endpointId }
      : {
          service: { name: input.service },
          method: input.method?.toUpperCase(),
          path: input.path,
        },
    include: {
      parameters: true,
      requestBodies: true,
      responses: true,
    },
  });
}
```

Modify `src/repositories/schemaRepository.ts` to include:

```ts
export async function findSchemas(
  prisma: PrismaClient,
  input: { query: string; service?: string; limit?: number },
) {
  const limit = input.limit ?? 10;

  return prisma.apiSchema.findMany({
    where: {
      service: input.service ? { name: input.service } : undefined,
      OR: [
        { name: { contains: input.query } },
        { description: { contains: input.query } },
        { properties: { some: { name: { contains: input.query } } } },
      ],
    },
    include: {
      properties: true,
    },
    take: limit,
    orderBy: { name: "asc" },
  });
}
```

- [ ] **Step 2: Write search test**

Create `tests/search/apiSearch.test.ts`:

```ts
import { PrismaClient } from "@prisma/client";
import { beforeEach, describe, expect, it } from "vitest";
import fixture from "../fixtures/openapi3-basic.json";
import { importSwaggerDocument } from "../../src/importer/importSwaggerDocument";
import { searchApis } from "../../src/search/apiSearch";

const prisma = new PrismaClient();

beforeEach(async () => {
  await prisma.apiSchemaProperty.deleteMany();
  await prisma.apiSchema.deleteMany();
  await prisma.apiResponse.deleteMany();
  await prisma.apiRequestBody.deleteMany();
  await prisma.apiParameter.deleteMany();
  await prisma.apiEndpoint.deleteMany();
  await prisma.apiDocument.deleteMany();
  await prisma.apiService.deleteMany();

  await importSwaggerDocument({
    spec: fixture,
    sourceType: "file",
    sourceLocation: "tests/fixtures/openapi3-basic.json",
    serviceName: "user",
  });
});

describe("searchApis", () => {
  it("finds endpoints by summary and path", async () => {
    const results = await searchApis(prisma, { query: "Create", service: "user" });

    expect(results[0]).toMatchObject({
      method: "POST",
      path: "/users",
      summary: "Create user",
    });
  });
});
```

- [ ] **Step 3: Implement MySQL text search**

Create `src/search/apiSearch.ts`:

```ts
import type { PrismaClient } from "@prisma/client";

export interface SearchApisInput {
  query: string;
  service?: string;
  limit?: number;
}

export async function searchApis(prisma: PrismaClient, input: SearchApisInput) {
  const limit = input.limit ?? 10;
  const query = input.query.trim();

  const endpoints = await prisma.apiEndpoint.findMany({
    where: {
      service: input.service ? { name: input.service } : undefined,
      OR: [
        { method: { contains: query } },
        { path: { contains: query } },
        { operationId: { contains: query } },
        { summary: { contains: query } },
        { description: { contains: query } },
        { requestBodies: { some: { schemaName: { contains: query } } } },
        { responses: { some: { schemaName: { contains: query } } } },
      ],
    },
    include: {
      service: true,
    },
    take: limit,
    orderBy: [{ path: "asc" }, { method: "asc" }],
  });

  return endpoints.map((endpoint) => ({
    id: endpoint.id,
    service: endpoint.service.name,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    summary: endpoint.summary,
    description: endpoint.description,
    tags: endpoint.tags,
    deprecated: endpoint.deprecated,
  }));
}
```

- [ ] **Step 4: Run search tests**

Run with configured test database:

```bash
npm test -- tests/search/apiSearch.test.ts
```

Expected: PASS.

- [ ] **Step 5: Run typecheck**

Run:

```bash
npm run typecheck
```

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/repositories src/search/apiSearch.ts tests/search/apiSearch.test.ts
git commit -m "feat: add api context search"
```

---

## Task 9: Read-Only MCP Tools

**Files:**
- Create: `src/mcp/server.ts`
- Create: `src/mcp/tools/listServices.ts`
- Create: `src/mcp/tools/listServiceEndpoints.ts`
- Create: `src/mcp/tools/searchApis.ts`
- Create: `src/mcp/tools/getApiEndpoint.ts`
- Create: `src/mcp/tools/findSchema.ts`
- Create: `src/mcp/tools/suggestApiFlow.ts`
- Create: `tests/mcp/tools.test.ts`

- [ ] **Step 1: Implement list services tool handler**

Create `src/mcp/tools/listServices.ts`:

```ts
import type { PrismaClient } from "@prisma/client";
import { listServices } from "../../repositories/serviceRepository.js";

export function createListServicesTool(prisma: PrismaClient) {
  return {
    name: "list_services",
    description: "List imported API services.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    async handler() {
      return { services: await listServices(prisma) };
    },
  };
}
```

- [ ] **Step 2: Implement endpoint list and search tool handlers**

Create `src/mcp/tools/listServiceEndpoints.ts`:

```ts
import type { PrismaClient } from "@prisma/client";
import { listServiceEndpoints } from "../../repositories/endpointRepository.js";

export function createListServiceEndpointsTool(prisma: PrismaClient) {
  return {
    name: "list_service_endpoints",
    description: "List endpoints for a service.",
    inputSchema: {
      type: "object",
      properties: {
        service: { type: "string" },
        tag: { type: "string" },
        method: { type: "string" },
      },
      required: ["service"],
      additionalProperties: false,
    },
    async handler(input: { service: string; tag?: string; method?: string }) {
      const endpoints = await listServiceEndpoints(prisma, input);
      return {
        endpoints: endpoints.map((endpoint) => ({
          id: endpoint.id,
          method: endpoint.method,
          path: endpoint.path,
          operationId: endpoint.operationId,
          summary: endpoint.summary,
          tags: endpoint.tags,
          deprecated: endpoint.deprecated,
        })),
      };
    },
  };
}
```

Create `src/mcp/tools/searchApis.ts`:

```ts
import type { PrismaClient } from "@prisma/client";
import { searchApis } from "../../search/apiSearch.js";

export function createSearchApisTool(prisma: PrismaClient) {
  return {
    name: "search_apis",
    description: "Search imported API endpoints using structured database fields.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string" },
        service: { type: "string" },
        limit: { type: "number" },
      },
      required: ["query"],
      additionalProperties: false,
    },
    async handler(input: { query: string; service?: string; limit?: number }) {
      return { endpoints: await searchApis(prisma, input) };
    },
  };
}
```

- [ ] **Step 3: Implement detail and schema tool handlers**

Create `src/mcp/tools/getApiEndpoint.ts`:

```ts
import type { PrismaClient } from "@prisma/client";
import { getEndpointDetail } from "../../repositories/endpointRepository.js";

export function createGetApiEndpointTool(prisma: PrismaClient) {
  return {
    name: "get_api_endpoint",
    description: "Get detailed API endpoint context.",
    inputSchema: {
      type: "object",
      properties: {
        endpointId: { type: "string" },
        service: { type: "string" },
        method: { type: "string" },
        path: { type: "string" },
      },
      additionalProperties: false,
    },
    async handler(input: { endpointId?: string; service?: string; method?: string; path?: string }) {
      const endpoint = await getEndpointDetail(prisma, input);
      return { endpoint };
    },
  };
}
```

Create `src/mcp/tools/findSchema.ts`:

```ts
import type { PrismaClient } from "@prisma/client";
import { findSchemas } from "../../repositories/schemaRepository.js";

export function createFindSchemaTool(prisma: PrismaClient) {
  return {
    name: "find_schema",
    description: "Find schemas by model name or property name.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string" },
        service: { type: "string" },
        limit: { type: "number" },
      },
      required: ["query"],
      additionalProperties: false,
    },
    async handler(input: { query: string; service?: string; limit?: number }) {
      return { schemas: await findSchemas(prisma, input) };
    },
  };
}
```

- [ ] **Step 4: Implement suggested flow handler**

Create `src/mcp/tools/suggestApiFlow.ts`:

```ts
import type { PrismaClient } from "@prisma/client";
import { searchApis } from "../../search/apiSearch.js";

export function createSuggestApiFlowTool(prisma: PrismaClient) {
  return {
    name: "suggest_api_flow",
    description: "Return candidate endpoints for an integration goal without claiming a guaranteed call sequence.",
    inputSchema: {
      type: "object",
      properties: {
        goal: { type: "string" },
        service: { type: "string" },
        limit: { type: "number" },
      },
      required: ["goal"],
      additionalProperties: false,
    },
    async handler(input: { goal: string; service?: string; limit?: number }) {
      const endpoints = await searchApis(prisma, {
        query: input.goal,
        service: input.service,
        limit: input.limit ?? 10,
      });

      return {
        goal: input.goal,
        candidateEndpoints: endpoints.map((endpoint) => ({
          ...endpoint,
          reason: "Matched structured API fields. Review endpoint details before implementing.",
        })),
        note: "This tool returns candidates, not a guaranteed execution order.",
      };
    },
  };
}
```

- [ ] **Step 5: Create MCP server entrypoint**

Create `src/mcp/server.ts`:

```ts
#!/usr/bin/env node
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { prisma } from "../db/prisma.js";
import { createFindSchemaTool } from "./tools/findSchema.js";
import { createGetApiEndpointTool } from "./tools/getApiEndpoint.js";
import { createListServiceEndpointsTool } from "./tools/listServiceEndpoints.js";
import { createListServicesTool } from "./tools/listServices.js";
import { createSearchApisTool } from "./tools/searchApis.js";
import { createSuggestApiFlowTool } from "./tools/suggestApiFlow.js";

const tools = [
  createListServicesTool(prisma),
  createListServiceEndpointsTool(prisma),
  createSearchApisTool(prisma),
  createGetApiEndpointTool(prisma),
  createFindSchemaTool(prisma),
  createSuggestApiFlowTool(prisma),
];

const server = new Server(
  { name: "swagger-mcp", version: "0.1.0" },
  { capabilities: { tools: {} } },
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  })),
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const tool = tools.find((candidate) => candidate.name === request.params.name);
  if (!tool) {
    throw new Error(`Unknown tool: ${request.params.name}`);
  }

  const result = await tool.handler(request.params.arguments as never);
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify(result, null, 2),
      },
    ],
  };
});

await server.connect(new StdioServerTransport());
```

- [ ] **Step 6: Write tool handler tests**

Create `tests/mcp/tools.test.ts`:

```ts
import { PrismaClient } from "@prisma/client";
import { beforeEach, describe, expect, it } from "vitest";
import fixture from "../fixtures/openapi3-basic.json";
import { importSwaggerDocument } from "../../src/importer/importSwaggerDocument";
import { createListServicesTool } from "../../src/mcp/tools/listServices";
import { createSearchApisTool } from "../../src/mcp/tools/searchApis";

const prisma = new PrismaClient();

beforeEach(async () => {
  await prisma.apiSchemaProperty.deleteMany();
  await prisma.apiSchema.deleteMany();
  await prisma.apiResponse.deleteMany();
  await prisma.apiRequestBody.deleteMany();
  await prisma.apiParameter.deleteMany();
  await prisma.apiEndpoint.deleteMany();
  await prisma.apiDocument.deleteMany();
  await prisma.apiService.deleteMany();

  await importSwaggerDocument({
    spec: fixture,
    sourceType: "file",
    sourceLocation: "tests/fixtures/openapi3-basic.json",
    serviceName: "user",
  });
});

describe("MCP tool handlers", () => {
  it("lists services", async () => {
    const tool = createListServicesTool(prisma);
    const result = await tool.handler();

    expect(result.services).toHaveLength(1);
    expect(result.services[0]).toMatchObject({ name: "user", displayName: "User API" });
  });

  it("searches APIs", async () => {
    const tool = createSearchApisTool(prisma);
    const result = await tool.handler({ query: "Create", service: "user" });

    expect(result.endpoints[0]).toMatchObject({ method: "POST", path: "/users" });
  });
});
```

- [ ] **Step 7: Run MCP tests and typecheck**

Run:

```bash
npm test -- tests/mcp/tools.test.ts
npm run typecheck
```

Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add src/mcp tests/mcp/tools.test.ts
git commit -m "feat: expose read-only mcp tools"
```

---

## Task 10: End-to-End Verification and Documentation

**Files:**
- Create: `README.md`
- Modify: `AGENTS.md`

- [ ] **Step 1: Create README**

Create `README.md`:

````md
# Swagger MCP

Swagger MCP imports Swagger/OpenAPI documents into MySQL and exposes read-only MCP tools for API discovery.

## MVP Scope

- Import public Swagger/OpenAPI URLs.
- Import local Swagger/OpenAPI files.
- Preserve raw source documents.
- Store endpoint, parameter, request body, response, schema, and schema property context in MySQL.
- Expose read-only MCP tools over stdio.

This MVP does not use RAG, embeddings, or vector search.

## Setup

```bash
npm install
cp .env.example .env
npm run prisma:generate
npm run prisma:migrate -- --name init
```

## Import a Document

```bash
npm run dev:cli -- import --service user --file tests/fixtures/openapi3-basic.json
```

## Run MCP Server

```bash
npm run dev:mcp
```

## Verification

```bash
npm run typecheck
npm test
```
````

- [ ] **Step 2: Update AGENTS.md implementation status**

Append this section to `AGENTS.md` after `## Current Stack`:

```md

## Implementation Plan

- MVP implementation plan: [Swagger MCP MVP](docs/superpowers/plans/2026-05-21-swagger-mcp-mvp.md)
```

- [ ] **Step 3: Run full verification**

Run:

```bash
npm run typecheck
npm test
```

Expected: PASS.

- [ ] **Step 4: Optional local import smoke test**

Run only when MySQL is configured:

```bash
npm run dev:cli -- import --service user --file tests/fixtures/openapi3-basic.json
```

Expected:

```text
Import imported: service=user endpoints=2 schemas=2
```

- [ ] **Step 5: Commit**

```bash
git add README.md AGENTS.md docs/superpowers/plans/2026-05-21-swagger-mcp-mvp.md
git commit -m "docs: add mvp implementation plan"
```

---

## Self-Review

### Spec Coverage

- Swagger/OpenAPI URL and file import: covered by Tasks 5 and 7.
- Raw source preservation: covered by Tasks 2 and 6.
- Structured endpoint/schema storage: covered by Tasks 2, 3, 4, and 6.
- Prisma/MySQL persistence: covered by Tasks 2 and 6.
- Read-only MCP tools: covered by Task 9.
- MySQL text search without RAG: covered by Task 8.
- CLI-only DB writes: covered by Tasks 7 and 9.
- Tests for parser, importer, search, and MCP tools: covered by Tasks 3, 4, 5, 6, 8, and 9.

### Scope Notes

- The plan intentionally does not implement RAG, embeddings, vector search, authenticated URL headers, scheduled sync, API diffing, or write-capable MCP tools.
- The parser preserves complex OpenAPI schema details in JSON fields instead of fully resolving every edge case.
- Importer integration tests require a configured MySQL database. Parser and loader tests can run without MySQL.
