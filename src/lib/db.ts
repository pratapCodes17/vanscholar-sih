import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL must be configured before the database can be used.");

  // Cloudflare Workers cannot open raw TCP Postgres connections. Production
  // uses Neon's serverless transport; local Docker development uses pg.
  if (process.env.VANSCHOLAR_DATABASE_ADAPTER === "neon") {
    return new PrismaClient({ adapter: new PrismaNeon({ connectionString }) });
  }

  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
