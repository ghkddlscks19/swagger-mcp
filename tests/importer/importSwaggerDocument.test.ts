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
