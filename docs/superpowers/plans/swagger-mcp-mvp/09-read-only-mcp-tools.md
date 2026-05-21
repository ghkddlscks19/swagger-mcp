# Task 9: Read-Only MCP Tools

Parent plan: [Swagger MCP MVP](../2026-05-21-swagger-mcp-mvp.md)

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
