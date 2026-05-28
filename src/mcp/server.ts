#!/usr/bin/env node
import { pathToFileURL } from "node:url";
import type { PrismaClient } from "@prisma/client";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { prisma } from "../db/prisma.js";
import { createFindSchemaTool } from "./tools/findSchema.js";
import { createGetApiEndpointTool } from "./tools/getApiEndpoint.js";
import { createListServiceEndpointsTool } from "./tools/listServiceEndpoints.js";
import { createListServicesTool } from "./tools/listServices.js";
import { createSearchApisTool } from "./tools/searchApis.js";
import { createSuggestApiFlowTool } from "./tools/suggestApiFlow.js";
import { jsonToolResult } from "./tools/toolTypes.js";

type RegisterableMcpServer = Pick<McpServer, "registerTool">;

export function createSwaggerMcpTools(prismaClient: PrismaClient) {
  return [
    createListServicesTool(prismaClient),
    createListServiceEndpointsTool(prismaClient),
    createSearchApisTool(prismaClient),
    createGetApiEndpointTool(prismaClient),
    createFindSchemaTool(prismaClient),
    createSuggestApiFlowTool(prismaClient),
  ];
}

export function registerSwaggerMcpTools(
  server: RegisterableMcpServer,
  prismaClient: PrismaClient,
) {
  for (const tool of createSwaggerMcpTools(prismaClient)) {
    const handler = tool.handler as (input: Record<string, unknown>) => Promise<unknown>;

    server.registerTool(
      tool.name,
      {
        description: tool.description,
        inputSchema: tool.inputSchema,
        annotations: {
          readOnlyHint: true,
          openWorldHint: false,
        },
      },
      async (input: Record<string, unknown>) => jsonToolResult(await handler(input)),
    );
  }
}

export function createSwaggerMcpServer(prismaClient: PrismaClient = prisma) {
  const server = new McpServer({
    name: "swagger-mcp",
    version: "0.1.0",
  });

  registerSwaggerMcpTools(server, prismaClient);

  return server;
}

export async function runSwaggerMcpServer() {
  const server = createSwaggerMcpServer(prisma);
  await server.connect(new StdioServerTransport());
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await runSwaggerMcpServer();
}
