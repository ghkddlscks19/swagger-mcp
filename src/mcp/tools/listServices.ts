import type { PrismaClient } from "@prisma/client";
import { listServices } from "../../repositories/serviceRepository.js";

export function createListServicesTool(prisma: PrismaClient) {
  return {
    name: "list_services",
    description: "List imported API services.",
    inputSchema: {},
    async handler() {
      return { services: await listServices(prisma) };
    },
  };
}
