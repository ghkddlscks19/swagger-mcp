import { PrismaClient, SourceType } from "@prisma/client";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import fixture from "../fixtures/openapi3-basic.json" with { type: "json" };
import { importSwaggerDocument } from "../../src/importer/importSwaggerDocument.js";
import { searchApis } from "../../src/search/apiSearch.js";

const prisma = new PrismaClient();
const describeIfDatabaseUrl = process.env.DATABASE_URL ? describe : describe.skip;

if (!process.env.DATABASE_URL) {
  console.warn("Skipping searchApis persistence tests: DATABASE_URL is not configured.");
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

  await importSwaggerDocument({
    spec: fixture,
    sourceType: SourceType.FILE,
    sourceLocation: "tests/fixtures/openapi3-basic.json",
    serviceName: "user",
  });
});

afterAll(async () => {
  await prisma.$disconnect();
});

describeIfDatabaseUrl("searchApis", () => {
  it("finds endpoints by summary and path", async () => {
    const summaryResults = await searchApis(prisma, { query: "Create", service: "user" });
    const pathResults = await searchApis(prisma, { query: "/users/{id}", service: "user" });

    expect(summaryResults[0]).toMatchObject({
      service: "user",
      method: "POST",
      path: "/users",
      summary: "Create user",
    });
    expect(pathResults[0]).toMatchObject({
      service: "user",
      method: "GET",
      path: "/users/{id}",
      summary: "Get user",
    });
  });

  it("does not return every endpoint for a blank query", async () => {
    await expect(searchApis(prisma, { query: "  ", service: "user" })).resolves.toEqual([]);
  });
});

describe("searchApis input handling", () => {
  it.each([
    { limit: 0, take: 1 },
    { limit: -5, take: 1 },
    { limit: 101, take: 100 },
  ])("normalizes limit $limit to $take", async ({ limit, take }) => {
    const findMany = vi.fn().mockResolvedValue([]);
    const prismaMock = { apiEndpoint: { findMany } };

    await searchApis(prismaMock as any, { query: "user", limit });

    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ take }));
  });
});
