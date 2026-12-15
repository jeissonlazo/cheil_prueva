import 'dotenv/config';
import bcrypt from 'bcrypt';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { UserRole } from '../src/generated/prisma/enums.js';

const BCRYPT_ROUNDS = 12;

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL no está definido en el archivo .env');
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

interface SeedUser {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role: UserRole;
}

async function upsertUser(user: SeedUser): Promise<void> {
  const email = user.email.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(user.password, BCRYPT_ROUNDS);

  await prisma.user.upsert({
    where: { email },
    update: {
      passwordHash,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      isActive: true,
    },
    create: {
      email,
      passwordHash,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      isActive: true,
    },
  });

  console.log(`[seed] Usuario ${user.role} listo: ${email}`);
}

async function main(): Promise<void> {
  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? 'admin@nts.local';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'ChangeMe123!';

  await upsertUser({
    email: adminEmail,
    password: adminPassword,
    firstName: process.env.SEED_ADMIN_FIRST_NAME ?? 'Administrador',
    lastName: process.env.SEED_ADMIN_LAST_NAME ?? 'NTS',
    role: UserRole.ADMIN,
  });

  // Usuario USER de prueba (útil para validar 403 en rutas administrativas).
  const userEmail = process.env.SEED_USER_EMAIL;
  const userPassword = process.env.SEED_USER_PASSWORD;
  if (userEmail && userPassword) {
    await upsertUser({
      email: userEmail,
      password: userPassword,
      firstName: process.env.SEED_USER_FIRST_NAME ?? 'Usuario',
      lastName: process.env.SEED_USER_LAST_NAME ?? 'Demo',
      role: UserRole.USER,
    });
  }
}

main()
  .catch((error: unknown) => {
    console.error('[seed] Error:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
