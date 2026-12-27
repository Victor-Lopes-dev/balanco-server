import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const name = process.argv[2];
const email = process.argv[3];
const password = process.argv[4];
const role = process.argv[5] || "OPERATOR";

if (!email || !password) {
  console.log('Uso: node scripts/create-account.mjs ["nome"] "email" "senha" "role"');
  process.exit(1);
}

const run = async () => {
  const passwordHash = await bcrypt.hash(password, 10);

  const user = await prisma.user.upsert({
    where: { email: email.toLowerCase() },
    update: { name, passwordHash, role },
    create: {name, email: email.toLowerCase(), passwordHash, role },
  });

  console.log("Usuário criado:", { id: user.id, name: user.name, email: user.email, role: user.role });
};

run()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => prisma.$disconnect());