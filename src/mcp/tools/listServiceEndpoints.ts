import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { listServiceEndpoints } from "../../repositories/endpointRepository.js";

interface ListServiceEndpointsInput {
  service: string;
  tag?: string;
  method?: string;
}

export function createListServiceEndpointsTool(
  prisma: PrismaClient,
) {
  return {
    name: "list_service_endpoints",
    description: "List endpoints for a service.",
    inputSchema: {
      service: z.string(),
      tag: z.string().optional(),
      method: z.string().optional(),
    },
    async handler(input: ListServiceEndpointsInput) {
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
