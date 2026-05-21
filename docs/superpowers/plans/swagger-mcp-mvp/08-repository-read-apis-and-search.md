# Task 8: Repository Read APIs and Search

Parent plan: [Swagger MCP MVP](../2026-05-21-swagger-mcp-mvp.md)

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
