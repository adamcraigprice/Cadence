import { PrismaClient } from "@prisma/client";

// Cache the client on globalThis so Next.js dev hot-reload doesn't
// exhaust the connection pool with new clients.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export { FlowIntensity } from "@prisma/client";
export type { User, Cycle, DayLog } from "@prisma/client";
