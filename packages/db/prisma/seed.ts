import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// Exactly two accounts, no signup flow. Credentials come from env so no
// real names or passwords are ever committed (see CLAUDE.md).
function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing required env var ${name} — set it in packages/db/.env (see .env.example)`,
    );
  }
  return value;
}

async function main() {
  const users = [1, 2].map((n) => ({
    email: requireEnv(`SEED_USER${n}_EMAIL`),
    name: requireEnv(`SEED_USER${n}_NAME`),
    password: requireEnv(`SEED_USER${n}_PASSWORD`),
  }));

  for (const { email, name, password } of users) {
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await prisma.user.upsert({
      where: { email },
      update: { name, passwordHash },
      create: { email, name, passwordHash },
    });
    console.log(`Seeded user: ${user.email}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
