import { describe, expect, it, vi } from "vitest";
import { getEndpointDetail } from "../../src/repositories/endpointRepository.js";
import { findSchemas } from "../../src/repositories/schemaRepository.js";

describe("getEndpointDetail", () => {
  it("returns null without querying when lookup fields are incomplete", async () => {
    const findFirst = vi.fn();
    const prisma = { apiEndpoint: { findFirst } };

    const result = await getEndpointDetail(prisma as any, { service: "user" } as any);

    expect(result).toBeNull();
    expect(findFirst).not.toHaveBeenCalled();
  });

  it("returns null without querying when endpoint id is empty", async () => {
    const findFirst = vi.fn();
    const prisma = { apiEndpoint: { findFirst } };

    const result = await getEndpointDetail(prisma as any, { endpointId: "" });

    expect(result).toBeNull();
    expect(findFirst).not.toHaveBeenCalled();
  });

  it("queries by endpoint id", async () => {
    const findFirst = vi.fn().mockResolvedValue(null);
    const prisma = { apiEndpoint: { findFirst } };

    await getEndpointDetail(prisma as any, { endpointId: "endpoint-1" });

    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "endpoint-1" },
      }),
    );
  });
});

describe("findSchemas", () => {
  it.each([
    { limit: 0, take: 1 },
    { limit: -5, take: 1 },
    { limit: 101, take: 100 },
  ])("normalizes limit $limit to $take", async ({ limit, take }) => {
    const findMany = vi.fn().mockResolvedValue([]);
    const prisma = { apiSchema: { findMany } };

    await findSchemas(prisma as any, { query: "User", limit });

    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ take }));
  });
});
