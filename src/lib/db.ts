import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL must be configured before the database can be used.");
  }

  const adapterName = process.env.VANSCHOLAR_DATABASE_ADAPTER;

  // Vercel uses Node.js. Neon connections use the serverless adapter while
  // Docker/Postgres development uses the regular pg adapter.
  if (adapterName === "neon" || connectionString.includes(".neon.tech")) {
    return new PrismaClient({ adapter: new PrismaNeon({ connectionString }) });
  }

  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
