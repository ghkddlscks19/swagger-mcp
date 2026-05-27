import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { searchApis } from "../../search/apiSearch.js";

interface SuggestApiFlowToolInput {
  goal: string;
  service?: string;
  limit?: number;
}

export function createSuggestApiFlowTool(
  prisma: PrismaClient,
) {
  return {
    name: "suggest_api_flow",
    description: "Return candidate endpoints for an integration goal without claiming a guaranteed call sequence.",
    inputSchema: {
      goal: z.string(),
      service: z.string().optional(),
      limit: z.number().optional(),
    },
    async handler(input: SuggestApiFlowToolInput) {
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
