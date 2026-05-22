import type { Prisma, PrismaClient } from "@prisma/client";

type PrismaExecutor = PrismaClient | Prisma.TransactionClient;

export async function upsertService(
  prisma: PrismaExecutor,
  input: { name: string; displayName: string; description?: string },
) {
  return prisma.apiService.upsert({
    where: { name: input.name },
    update: {
      displayName: input.displayName,
      description: input.description ?? null,
    },
    create: {
      name: input.name,
      displayName: input.displayName,
      description: input.description ?? null,
    },
  });
}
