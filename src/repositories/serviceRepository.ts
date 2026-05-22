import type { Prisma, PrismaClient } from "@prisma/client";

type PrismaExecutor = PrismaClient | Prisma.TransactionClient;

export async function findServiceByName(prisma: PrismaExecutor, name: string) {
  return prisma.apiService.findUnique({
    where: { name },
  });
}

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
