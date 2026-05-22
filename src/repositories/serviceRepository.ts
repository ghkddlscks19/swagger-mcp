import type { Prisma, PrismaClient } from "@prisma/client";

type PrismaExecutor = PrismaClient | Prisma.TransactionClient;

export async function listServices(prisma: PrismaExecutor) {
  const services = await prisma.apiService.findMany({
    orderBy: { name: "asc" },
    include: {
      documents: { orderBy: { importedAt: "desc" }, take: 1 },
      _count: { select: { endpoints: true } },
    },
  });

  return services.map((service) => ({
    id: service.id,
    name: service.name,
    displayName: service.displayName,
    description: service.description,
    version: service.documents[0]?.version ?? null,
    endpointCount: service._count.endpoints,
    lastImportedAt: service.documents[0]?.importedAt ?? null,
  }));
}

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
