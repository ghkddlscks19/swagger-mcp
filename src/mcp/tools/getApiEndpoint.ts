import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { getEndpointDetail } from "../../repositories/endpointRepository.js";

interface GetApiEndpointToolInput {
  endpointId?: string;
  service?: string;
  method?: string;
  path?: string;
}

export function createGetApiEndpointTool(
  prisma: PrismaClient,
) {
  return {
    name: "get_api_endpoint",
    description: "Get detailed API endpoint context.",
    inputSchema: {
      endpointId: z.string().optional(),
      service: z.string().optional(),
      method: z.string().optional(),
      path: z.string().optional(),
    },
    async handler(input: GetApiEndpointToolInput) {
      const endpoint =
        input.endpointId !== undefined
          ? await getEndpointDetail(prisma, { endpointId: input.endpointId })
          : await getEndpointDetail(prisma, {
              service: input.service ?? "",
              method: input.method ?? "",
              path: input.path ?? "",
            });

      return { endpoint };
    },
  };
}
