import { createHash } from "node:crypto";
import { PrismaClient, SourceType } from "@prisma/client";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import fixture from "../fixtures/openapi3-basic.json" with { type: "json" };
import { importSwaggerDocument } from "../../src/importer/importSwaggerDocument.js";

const prisma = new PrismaClient();
const describeIfDatabaseUrl = process.env.DATABASE_URL ? describe : describe.skip;

if (!process.env.DATABASE_URL) {
  console.warn("Skipping importSwaggerDocument persistence tests: DATABASE_URL is not configured.");
}

beforeEach(async () => {
  if (!process.env.DATABASE_URL) return;

  await prisma.apiSchemaProperty.deleteMany();
  await prisma.apiSchema.deleteMany();
  await prisma.apiResponse.deleteMany();
  await prisma.apiRequestBody.deleteMany();
  await prisma.apiParameter.deleteMany();
  await prisma.apiEndpoint.deleteMany();
  await prisma.apiDocument.deleteMany();
  await prisma.apiService.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describeIfDatabaseUrl("importSwaggerDocument", () => {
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

    const endpoint = await prisma.apiEndpoint.findFirstOrThrow({
      where: { method: "GET", path: "/users/{id}" },
    });
    expect(endpoint.pathHash).toBe(hashPath("/users/{id}"));

    const document = await prisma.apiDocument.findFirstOrThrow({
      include: { service: true },
    });
    expect(document.sourceType).toBe(SourceType.FILE);
    expect(document.service.name).toBe("user");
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

  it("does not mutate service or normalized rows for unchanged imports", async () => {
    await importSwaggerDocument({
      spec: fixture,
      sourceType: SourceType.FILE,
      sourceLocation: "tests/fixtures/openapi3-basic.json",
      serviceName: "user",
    });

    const service = await prisma.apiService.findUniqueOrThrow({
      where: { name: "user" },
    });
    const counts = {
      documents: await prisma.apiDocument.count(),
      endpoints: await prisma.apiEndpoint.count(),
      schemas: await prisma.apiSchema.count(),
    };

    const result = await importSwaggerDocument({
      spec: fixture,
      sourceType: SourceType.FILE,
      sourceLocation: "tests/fixtures/openapi3-basic.json",
      serviceName: "user",
    });

    const unchangedService = await prisma.apiService.findUniqueOrThrow({
      where: { name: "user" },
    });
    expect(result.status).toBe("unchanged");
    expect(unchangedService.updatedAt.getTime()).toBe(service.updatedAt.getTime());
    await expect(prisma.apiDocument.count()).resolves.toBe(counts.documents);
    await expect(prisma.apiEndpoint.count()).resolves.toBe(counts.endpoints);
    await expect(prisma.apiSchema.count()).resolves.toBe(counts.schemas);
  });

  it("creates distinct generated service names for punctuation-heavy titles", async () => {
    const firstSpec = structuredClone(fixture);
    firstSpec.info.title = "請求 API !!!";
    const secondSpec = structuredClone(fixture);
    secondSpec.info.title = "支払い API ???";

    const first = await importSwaggerDocument({
      spec: firstSpec,
      sourceType: SourceType.FILE,
      sourceLocation: "tests/fixtures/non-ascii-a.json",
    });
    const second = await importSwaggerDocument({
      spec: secondSpec,
      sourceType: SourceType.FILE,
      sourceLocation: "tests/fixtures/non-ascii-b.json",
    });

    expect(first.serviceName).not.toBe(second.serviceName);
    await expect(prisma.apiService.count()).resolves.toBe(2);

    const services = await prisma.apiService.findMany({
      select: { name: true },
      orderBy: { name: "asc" },
    });
    expect(services.map((service) => service.name)).toEqual(
      expect.arrayContaining([first.serviceName, second.serviceName]),
    );
  });

  it("preserves changed documents and replaces normalized rows with latest context", async () => {
    await importSwaggerDocument({
      spec: fixture,
      sourceType: SourceType.FILE,
      sourceLocation: "tests/fixtures/openapi3-basic.json",
      serviceName: "user",
    });
    const originalDocument = await prisma.apiDocument.findFirstOrThrow();
    const changedSpec = structuredClone(fixture) as any;
    changedSpec.info.version = "1.0.1";
    changedSpec.paths = {
      "/accounts": changedSpec.paths["/users"],
    };
    changedSpec.components.schemas = {
      Account: {
        type: "object",
        required: ["id"],
        properties: {
          id: { type: "string" },
        },
      },
    };

    const result = await importSwaggerDocument({
      spec: changedSpec,
      sourceType: SourceType.FILE,
      sourceLocation: "tests/fixtures/openapi3-basic.json",
      serviceName: "user",
    });

    expect(result.status).toBe("imported");
    await expect(prisma.apiDocument.count()).resolves.toBe(2);

    const latestDocument = await prisma.apiDocument.findFirstOrThrow({
      where: { id: { not: originalDocument.id } },
    });
    const endpoints = await prisma.apiEndpoint.findMany({
      orderBy: { path: "asc" },
    });
    const schemas = await prisma.apiSchema.findMany({
      orderBy: { name: "asc" },
    });

    expect(endpoints).toHaveLength(1);
    expect(endpoints[0]).toMatchObject({
      documentId: latestDocument.id,
      path: "/accounts",
    });
    expect(schemas).toHaveLength(1);
    expect(schemas[0]).toMatchObject({
      documentId: latestDocument.id,
      name: "Account",
    });
    await expect(
      prisma.apiEndpoint.count({ where: { documentId: originalDocument.id } }),
    ).resolves.toBe(0);
    await expect(prisma.apiSchema.count({ where: { documentId: originalDocument.id } })).resolves.toBe(
      0,
    );
  });

  it("imports the same location as a different source type", async () => {
    await importSwaggerDocument({
      spec: fixture,
      sourceType: SourceType.FILE,
      sourceLocation: "tests/fixtures/openapi3-basic.json",
      serviceName: "user",
    });

    const result = await importSwaggerDocument({
      spec: fixture,
      sourceType: SourceType.URL,
      sourceLocation: "tests/fixtures/openapi3-basic.json",
      serviceName: "user",
    });

    expect(result.status).toBe("imported");
    await expect(prisma.apiDocument.count()).resolves.toBe(2);
  });
});

function hashPath(path: string): string {
  return createHash("sha256").update(path).digest("hex");
}
