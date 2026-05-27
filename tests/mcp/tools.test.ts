import { describe, expect, it, vi } from "vitest";
import { createFindSchemaTool } from "../../src/mcp/tools/findSchema.js";
import { createGetApiEndpointTool } from "../../src/mcp/tools/getApiEndpoint.js";
import { createListServiceEndpointsTool } from "../../src/mcp/tools/listServiceEndpoints.js";
import { createListServicesTool } from "../../src/mcp/tools/listServices.js";
import { createSearchApisTool } from "../../src/mcp/tools/searchApis.js";
import { createSuggestApiFlowTool } from "../../src/mcp/tools/suggestApiFlow.js";
import { registerSwaggerMcpTools } from "../../src/mcp/server.js";

describe("MCP tool handlers", () => {
  it("lists imported services", async () => {
    const findMany = vi.fn().mockResolvedValue([
      {
        id: "service-1",
        name: "user",
        displayName: "User API",
        description: null,
        documents: [{ version: "1.0.0", importedAt: new Date("2026-05-21T00:00:00.000Z") }],
        _count: { endpoints: 2 },
      },
    ]);
    const prisma = { apiService: { findMany } };

    const result = await createListServicesTool(prisma as any).handler();

    expect(result.services).toEqual([
      {
        id: "service-1",
        name: "user",
        displayName: "User API",
        description: null,
        version: "1.0.0",
        endpointCount: 2,
        lastImportedAt: new Date("2026-05-21T00:00:00.000Z"),
      },
    ]);
  });

  it("lists service endpoints with compact endpoint fields", async () => {
    const findMany = vi.fn().mockResolvedValue([
      {
        id: "endpoint-1",
        method: "GET",
        path: "/users/{id}",
        operationId: "getUser",
        summary: "Get user",
        tags: ["Users"],
        deprecated: false,
        description: "Full description omitted from compact listing.",
      },
    ]);
    const prisma = { apiEndpoint: { findMany } };

    const result = await createListServiceEndpointsTool(prisma as any).handler({
      service: "user",
      tag: "Users",
      method: "get",
    });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          service: { name: "user" },
          method: "GET",
          tags: { array_contains: "Users" },
        }),
      }),
    );
    expect(result.endpoints).toEqual([
      {
        id: "endpoint-1",
        method: "GET",
        path: "/users/{id}",
        operationId: "getUser",
        summary: "Get user",
        tags: ["Users"],
        deprecated: false,
      },
    ]);
  });

  it("searches APIs through the existing search function", async () => {
    const findMany = vi.fn().mockResolvedValue([
      {
        id: "endpoint-1",
        service: { name: "user", displayName: "User API" },
        method: "POST",
        path: "/users",
        operationId: "createUser",
        summary: "Create user",
        description: null,
        tags: ["Users"],
        deprecated: false,
        requestBodies: [{ schemaName: "CreateUserRequest" }],
        responses: [{ schemaName: "User" }],
      },
    ]);
    const prisma = { apiEndpoint: { findMany } };

    const result = await createSearchApisTool(prisma as any).handler({
      query: "Create",
      service: "user",
    });

    expect(result.endpoints[0]).toMatchObject({
      service: "user",
      method: "POST",
      path: "/users",
      requestBodySchemas: ["CreateUserRequest"],
      responseSchemas: ["User"],
    });
  });

  it("gets API endpoint detail by service, method, and path", async () => {
    const endpoint = { id: "endpoint-1", method: "GET", path: "/users/{id}" };
    const findFirst = vi.fn().mockResolvedValue(endpoint);
    const prisma = { apiEndpoint: { findFirst } };

    const result = await createGetApiEndpointTool(prisma as any).handler({
      service: "user",
      method: "get",
      path: "/users/{id}",
    });

    expect(result).toEqual({ endpoint });
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { service: { name: "user" }, method: "GET", path: "/users/{id}" },
      }),
    );
  });

  it("finds schemas through the schema repository", async () => {
    const schemas = [{ id: "schema-1", name: "User" }];
    const findMany = vi.fn().mockResolvedValue(schemas);
    const prisma = { apiSchema: { findMany } };

    const result = await createFindSchemaTool(prisma as any).handler({
      query: "email",
      service: "user",
      limit: 5,
    });

    expect(result).toEqual({ schemas });
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 5 }));
  });

  it("suggests candidate API flow endpoints without claiming execution order", async () => {
    const findMany = vi.fn().mockResolvedValue([
      {
        id: "endpoint-1",
        service: { name: "user", displayName: "User API" },
        method: "POST",
        path: "/users",
        operationId: "createUser",
        summary: "Create user",
        description: null,
        tags: ["Users"],
        deprecated: false,
        requestBodies: [],
        responses: [],
      },
    ]);
    const prisma = { apiEndpoint: { findMany } };

    const result = await createSuggestApiFlowTool(prisma as any).handler({
      goal: "create user",
      service: "user",
    });

    expect(result.note).toContain("not a guaranteed execution order");
    expect(result.candidateEndpoints).toEqual([
      expect.objectContaining({
        method: "POST",
        path: "/users",
        reason: "Matched structured API fields. Review endpoint details before implementing.",
      }),
    ]);
  });
});

describe("MCP tool registration", () => {
  it("registers the read-only Swagger MCP tools", () => {
    const registerTool = vi.fn();
    const server = { registerTool };
    const prisma = {};

    registerSwaggerMcpTools(server as any, prisma as any);

    expect(registerTool.mock.calls.map(([name]) => name)).toEqual([
      "list_services",
      "list_service_endpoints",
      "search_apis",
      "get_api_endpoint",
      "find_schema",
      "suggest_api_flow",
    ]);
    expect(registerTool).toHaveBeenCalledTimes(6);
    expect(registerTool.mock.calls[0][1]).toMatchObject({
      description: "List imported API services.",
      annotations: { readOnlyHint: true },
    });
  });
});
