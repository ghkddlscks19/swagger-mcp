# Task 6: Repository Persistence for Imports

Parent plan: [Swagger MCP MVP](../2026-05-21-swagger-mcp-mvp.md)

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
import { PrismaClient, SourceType } from "@prisma/client";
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
      sourceType: SourceType.FILE,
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
      sourceType: SourceType.FILE,
      sourceLocation: "tests/fixtures/openapi3-basic.json",
      serviceName: "user",
    });

    const result = await importSwaggerDocument({
      spec: fixture,
      sourceType: SourceType.FILE,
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
import { createHash } from "node:crypto";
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
        pathHash: hashPath(endpoint.path),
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

function hashPath(path: string): string {
  return createHash("sha256").update(path).digest("hex");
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
import { SpecVersion } from "@prisma/client";
import type { SourceType } from "@prisma/client";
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
      specVersion: toPrismaSpecVersion(normalized.specVersion),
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

function toPrismaSpecVersion(specVersion: string): SpecVersion {
  if (specVersion === "openapi3") return SpecVersion.OPENAPI3;
  if (specVersion === "swagger2") return SpecVersion.SWAGGER2;
  throw new Error(`Unsupported spec version: ${specVersion}`);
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
