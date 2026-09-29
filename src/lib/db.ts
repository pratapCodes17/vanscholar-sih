import { PrismaClient } from "@/generated/prisma/client";
import { PrismaNeon, PrismaNeonHTTP } from "@prisma/adapter-neon";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL must be configured before the database can be used.");
  }

  const adapterName = process.env.VANSCHOLAR_DATABASE_ADAPTER;

  // Cloudflare Workers use Neon's HTTP transport; local Docker uses pg.
  if (adapterName === "neon") {
    return new PrismaClient({ adapter: new PrismaNeon({ connectionString }) });
  }
  if (adapterName === "pg") {
    return new PrismaClient({ adapter: new PrismaNeonHTTP(connectionString, {}) });
  }

  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
