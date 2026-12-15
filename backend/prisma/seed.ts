import 'dotenv/config';
import bcrypt from 'bcrypt';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { HotelStatus, UserRole } from '../src/generated/prisma/enums.js';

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

interface SeedHotel {
  id: string;
  name: string;
  description: string;
  address: string;
  city: string;
  country: string;
  status: HotelStatus;
}

const DEMO_HOTELS: SeedHotel[] = [
  {
    id: 'a2b8d1d0-0000-4000-8000-000000000001',
    name: 'Hotel Central',
    description: 'Hotel céntrico con fácil acceso a los principales atractivos de la ciudad.',
    address: 'Calle 10 # 20-30',
    city: 'Bogotá',
    country: 'Colombia',
    status: HotelStatus.ACTIVE,
  },
  {
    id: 'a2b8d1d0-0000-4000-8000-000000000002',
    name: 'Hotel Caribe Plaza',
    description: 'Hotel frente al mar con piscina y restaurante.',
    address: 'Av. San Martín # 7-10',
    city: 'Cartagena',
    country: 'Colombia',
    status: HotelStatus.ACTIVE,
  },
  {
    id: 'a2b8d1d0-0000-4000-8000-000000000003',
    name: 'Hotel Andino Suites',
    description: 'Suites modernas en el corazón de El Poblado.',
    address: 'Carrera 43A # 1-50',
    city: 'Medellín',
    country: 'Colombia',
    status: HotelStatus.ACTIVE,
  },
  {
    id: 'a2b8d1d0-0000-4000-8000-000000000004',
    name: 'Hotel Pacífico',
    description: 'Hotel de negocios cerca del centro comercial.',
    address: 'Calle 5 # 30-20',
    city: 'Cali',
    country: 'Colombia',
    status: HotelStatus.INACTIVE,
  },
  {
    id: 'a2b8d1d0-0000-4000-8000-000000000005',
    name: 'Hotel Sierra Verde',
    description: 'Refugio tranquilo rodeado de naturaleza.',
    address: 'Carrera 1 # 2-10',
    city: 'Santa Marta',
    country: 'Colombia',
    status: HotelStatus.ACTIVE,
  },
  {
    id: 'a2b8d1d0-0000-4000-8000-000000000006',
    name: 'Hotel Llanos Dorados',
    description: 'Hotel familiar con amplias zonas verdes.',
    address: 'Calle 40 # 25-15',
    city: 'Villavicencio',
    country: 'Colombia',
    status: HotelStatus.ACTIVE,
  },
  {
    id: 'a2b8d1d0-0000-4000-8000-000000000007',
    name: 'Hotel Café Real',
    description: 'Alojamiento con vistas a las montañas cafeteras.',
    address: 'Carrera 22 # 18-30',
    city: 'Manizales',
    country: 'Colombia',
    status: HotelStatus.INACTIVE,
  },
  {
    id: 'a2b8d1d0-0000-4000-8000-000000000008',
    name: 'Hotel Bahía Azul',
    description: 'Hotel ideal para disfrutar del mar Caribe.',
    address: 'Av. Colombia # 3-20',
    city: 'San Andrés',
    country: 'Colombia',
    status: HotelStatus.ACTIVE,
  },
  {
    id: 'a2b8d1d0-0000-4000-8000-000000000009',
    name: 'Hotel Mirador Norte',
    description: 'Hotel ejecutivo con vista a la Sierra Madre.',
    address: 'Av. Constitución # 500',
    city: 'Monterrey',
    country: 'México',
    status: HotelStatus.ACTIVE,
  },
  {
    id: 'a2b8d1d0-0000-4000-8000-000000000010',
    name: 'Hotel Costa Sur',
    description: 'Hotel boutique cerca de la costa limeña.',
    address: 'Av. Larco # 120',
    city: 'Lima',
    country: 'Perú',
    status: HotelStatus.ACTIVE,
  },
  {
    id: 'a2b8d1d0-0000-4000-8000-000000000011',
    name: 'Hotel Sol de Ica',
    description: 'Hotel con piscina y desayuno incluido.',
    address: 'Av. Grau # 250',
    city: 'Ica',
    country: 'Perú',
    status: HotelStatus.ACTIVE,
  },
  {
    id: 'a2b8d1d0-0000-4000-8000-000000000012',
    name: 'Hotel Valle Sereno',
    description: 'Hotel campestre ideal para escapadas.',
    address: 'Carrera 14 # 8-25',
    city: 'Armenia',
    country: 'Colombia',
    status: HotelStatus.ACTIVE,
  },
];

async function upsertHotel(hotel: SeedHotel): Promise<void> {
  await prisma.hotel.upsert({
    where: { id: hotel.id },
    update: {
      name: hotel.name,
      description: hotel.description,
      address: hotel.address,
      city: hotel.city,
      country: hotel.country,
      status: hotel.status,
    },
    create: hotel,
  });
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

  for (const hotel of DEMO_HOTELS) {
    await upsertHotel(hotel);
  }
  console.log(`[seed] Hoteles demo listos: ${DEMO_HOTELS.length}`);
}

main()
  .catch((error: unknown) => {
    console.error('[seed] Error:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
