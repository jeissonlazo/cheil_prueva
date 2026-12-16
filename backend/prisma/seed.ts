import 'dotenv/config';
import bcrypt from 'bcrypt';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import {
  HotelAccommodationType,
  HotelStatus,
  RoomTypeStatus,
  RoomUnitStatus,
  UserRole,
} from '../src/generated/prisma/enums.js';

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

interface SeedAmenity {
  code: string;
  name: string;
  isFilterable: boolean;
}

/** Los cinco servicios filtrables y los heredados que usa la demo. */
const DEMO_AMENITIES: SeedAmenity[] = [
  { code: 'WIFI', name: 'Wi-Fi', isFilterable: true },
  { code: 'POOL', name: 'Piscina', isFilterable: true },
  { code: 'BREAKFAST', name: 'Desayuno', isFilterable: true },
  { code: 'PARKING', name: 'Estacionamiento', isFilterable: true },
  { code: 'AIR_CONDITIONING', name: 'Aire acondicionado', isFilterable: true },
  { code: 'RESTAURANT', name: 'Restaurante', isFilterable: false },
  { code: 'BAR', name: 'Bar', isFilterable: false },
  { code: 'KITCHEN', name: 'Cocina', isFilterable: false },
  { code: 'GYM', name: 'Gimnasio', isFilterable: false },
  { code: 'LAUNDRY', name: 'Lavandería', isFilterable: false },
  { code: 'SPA', name: 'Spa', isFilterable: false },
  { code: 'BEACH', name: 'Playa', isFilterable: false },
  { code: 'KIDS_ZONE', name: 'Zona infantil', isFilterable: false },
  { code: 'CAFETERIA', name: 'Cafetería', isFilterable: false },
  { code: 'FIRE_PIT', name: 'Zona de fogata', isFilterable: false },
];

interface SeedHotel {
  id: string;
  name: string;
  description: string;
  address: string;
  city: string;
  country: string;
  accommodationType: HotelAccommodationType;
  starCategory: number | null;
  amenityCodes: string[];
  priceMultiplier: number;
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
    accommodationType: HotelAccommodationType.HOTEL,
    starCategory: 4,
    amenityCodes: ['WIFI', 'BREAKFAST', 'PARKING'],
    priceMultiplier: 1,
    status: HotelStatus.ACTIVE,
  },
  {
    id: 'a2b8d1d0-0000-4000-8000-000000000002',
    name: 'Hotel Caribe Plaza',
    description: 'Hotel frente al mar con piscina y restaurante.',
    address: 'Av. San Martín # 7-10',
    city: 'Cartagena',
    country: 'Colombia',
    accommodationType: HotelAccommodationType.HOTEL,
    starCategory: 5,
    amenityCodes: ['POOL', 'BREAKFAST', 'WIFI', 'RESTAURANT', 'BAR'],
    priceMultiplier: 1.3,
    status: HotelStatus.ACTIVE,
  },
  {
    id: 'a2b8d1d0-0000-4000-8000-000000000003',
    name: 'Hotel Andino Suites',
    description: 'Suites modernas en el corazón de El Poblado.',
    address: 'Carrera 43A # 1-50',
    city: 'Medellín',
    country: 'Colombia',
    accommodationType: HotelAccommodationType.APARTMENT,
    starCategory: 3,
    amenityCodes: ['WIFI', 'KITCHEN', 'GYM', 'LAUNDRY'],
    priceMultiplier: 1.6,
    status: HotelStatus.ACTIVE,
  },
  {
    id: 'a2b8d1d0-0000-4000-8000-000000000004',
    name: 'Hotel Pacífico',
    description: 'Hotel de negocios cerca del centro comercial.',
    address: 'Calle 5 # 30-20',
    city: 'Cali',
    country: 'Colombia',
    accommodationType: HotelAccommodationType.HOTEL,
    starCategory: 4,
    amenityCodes: ['WIFI', 'PARKING', 'AIR_CONDITIONING'],
    priceMultiplier: 0.9,
    status: HotelStatus.INACTIVE,
  },
  {
    id: 'a2b8d1d0-0000-4000-8000-000000000005',
    name: 'Hotel Sierra Verde',
    description: 'Refugio tranquilo rodeado de naturaleza.',
    address: 'Carrera 1 # 2-10',
    city: 'Santa Marta',
    country: 'Colombia',
    accommodationType: HotelAccommodationType.RESORT,
    starCategory: 5,
    amenityCodes: ['POOL', 'BREAKFAST', 'WIFI', 'SPA', 'RESTAURANT'],
    priceMultiplier: 1.8,
    status: HotelStatus.ACTIVE,
  },
  {
    id: 'a2b8d1d0-0000-4000-8000-000000000006',
    name: 'Hotel Llanos Dorados',
    description: 'Hotel familiar con amplias zonas verdes.',
    address: 'Calle 40 # 25-15',
    city: 'Villavicencio',
    country: 'Colombia',
    accommodationType: HotelAccommodationType.HOTEL,
    starCategory: null,
    amenityCodes: ['POOL', 'BREAKFAST', 'WIFI', 'KIDS_ZONE'],
    priceMultiplier: 0.7,
    status: HotelStatus.ACTIVE,
  },
  {
    id: 'a2b8d1d0-0000-4000-8000-000000000007',
    name: 'Hotel Café Real',
    description: 'Alojamiento con vistas a las montañas cafeteras.',
    address: 'Carrera 22 # 18-30',
    city: 'Manizales',
    country: 'Colombia',
    accommodationType: HotelAccommodationType.HOSTEL,
    starCategory: 2,
    amenityCodes: ['WIFI', 'BREAKFAST', 'CAFETERIA'],
    priceMultiplier: 0.5,
    status: HotelStatus.INACTIVE,
  },
  {
    id: 'a2b8d1d0-0000-4000-8000-000000000008',
    name: 'Hotel Bahía Azul',
    description: 'Hotel ideal para disfrutar del mar Caribe.',
    address: 'Av. Colombia # 3-20',
    city: 'San Andrés',
    country: 'Colombia',
    accommodationType: HotelAccommodationType.RESORT,
    starCategory: 5,
    amenityCodes: ['POOL', 'BREAKFAST', 'WIFI', 'BEACH', 'RESTAURANT'],
    priceMultiplier: 2.2,
    status: HotelStatus.ACTIVE,
  },
  {
    id: 'a2b8d1d0-0000-4000-8000-000000000009',
    name: 'Hotel Mirador Norte',
    description: 'Hotel ejecutivo con vista a la Sierra Madre.',
    address: 'Av. Constitución # 500',
    city: 'Monterrey',
    country: 'México',
    accommodationType: HotelAccommodationType.HOTEL,
    starCategory: 4,
    amenityCodes: ['WIFI', 'BREAKFAST', 'GYM', 'PARKING'],
    priceMultiplier: 1.4,
    status: HotelStatus.ACTIVE,
  },
  {
    id: 'a2b8d1d0-0000-4000-8000-000000000010',
    name: 'Hotel Costa Sur',
    description: 'Hotel boutique cerca de la costa limeña.',
    address: 'Av. Larco # 120',
    city: 'Lima',
    country: 'Perú',
    accommodationType: HotelAccommodationType.HOTEL,
    starCategory: 4,
    amenityCodes: ['WIFI', 'BREAKFAST', 'BAR', 'AIR_CONDITIONING'],
    priceMultiplier: 1.2,
    status: HotelStatus.ACTIVE,
  },
  {
    id: 'a2b8d1d0-0000-4000-8000-000000000011',
    name: 'Hotel Sol de Ica',
    description: 'Hotel con piscina y desayuno incluido.',
    address: 'Av. Grau # 250',
    city: 'Ica',
    country: 'Perú',
    accommodationType: HotelAccommodationType.HOTEL,
    starCategory: 3,
    amenityCodes: ['POOL', 'BREAKFAST', 'WIFI'],
    priceMultiplier: 0.8,
    status: HotelStatus.ACTIVE,
  },
  {
    id: 'a2b8d1d0-0000-4000-8000-000000000012',
    name: 'Hotel Valle Sereno',
    description: 'Hotel campestre ideal para escapadas.',
    address: 'Carrera 14 # 8-25',
    city: 'Armenia',
    country: 'Colombia',
    accommodationType: HotelAccommodationType.HOSTEL,
    starCategory: null,
    amenityCodes: ['POOL', 'BREAKFAST', 'WIFI', 'FIRE_PIT', 'KITCHEN'],
    priceMultiplier: 0.6,
    status: HotelStatus.ACTIVE,
  },
];

type SeedReviewer = 'admin' | 'user';

interface SeedReview {
  hotelId: string;
  reviewer: SeedReviewer;
  rating: number;
  comment: string;
}

const DEMO_REVIEWS: SeedReview[] = [
  {
    hotelId: 'a2b8d1d0-0000-4000-8000-000000000001',
    reviewer: 'admin',
    rating: 4,
    comment: 'Buena ubicación y atención correcta.',
  },
  {
    hotelId: 'a2b8d1d0-0000-4000-8000-000000000001',
    reviewer: 'user',
    rating: 3,
    comment: 'Cumple, aunque puede mejorar.',
  },
  {
    hotelId: 'a2b8d1d0-0000-4000-8000-000000000002',
    reviewer: 'admin',
    rating: 5,
    comment: 'Excelente vista y restaurante.',
  },
  {
    hotelId: 'a2b8d1d0-0000-4000-8000-000000000002',
    reviewer: 'user',
    rating: 4,
    comment: 'Muy buena ubicación frente al mar.',
  },
  {
    hotelId: 'a2b8d1d0-0000-4000-8000-000000000003',
    reviewer: 'user',
    rating: 5,
    comment: 'Suites amplias y limpias. Volvería sin dudarlo.',
  },
  {
    hotelId: 'a2b8d1d0-0000-4000-8000-000000000005',
    reviewer: 'admin',
    rating: 4,
    comment: 'Entorno tranquilo para desconectar.',
  },
  {
    hotelId: 'a2b8d1d0-0000-4000-8000-000000000005',
    reviewer: 'user',
    rating: 4,
    comment: 'Muy buena relación calidad-precio.',
  },
  {
    hotelId: 'a2b8d1d0-0000-4000-8000-000000000008',
    reviewer: 'admin',
    rating: 5,
    comment: 'La playa es espectacular.',
  },
  {
    hotelId: 'a2b8d1d0-0000-4000-8000-000000000008',
    reviewer: 'user',
    rating: 5,
    comment: 'Servicio excelente y desayuno variado.',
  },
  {
    hotelId: 'a2b8d1d0-0000-4000-8000-000000000012',
    reviewer: 'user',
    rating: 4,
    comment: 'Ideal para una escapada de fin de semana.',
  },
];

async function upsertReviews(adminEmail: string, userEmail: string | undefined): Promise<void> {
  const admin = await prisma.user.findUnique({
    where: { email: adminEmail.trim().toLowerCase() },
    select: { id: true },
  });
  const user = userEmail
    ? await prisma.user.findUnique({
        where: { email: userEmail.trim().toLowerCase() },
        select: { id: true },
      })
    : null;

  for (const review of DEMO_REVIEWS) {
    const userId = review.reviewer === 'admin' ? admin?.id : user?.id;
    if (!userId) {
      continue;
    }

    await prisma.hotelReview.upsert({
      where: { hotelId_userId: { hotelId: review.hotelId, userId } },
      update: { rating: review.rating, comment: review.comment },
      create: {
        hotelId: review.hotelId,
        userId,
        rating: review.rating,
        comment: review.comment,
      },
    });
  }

  for (const hotel of DEMO_HOTELS) {
    const aggregate = await prisma.hotelReview.aggregate({
      where: { hotelId: hotel.id },
      _avg: { rating: true },
      _count: { _all: true },
    });
    await prisma.hotel.update({
      where: { id: hotel.id },
      data: {
        ratingAvg: aggregate._avg.rating,
        reviewCount: aggregate._count._all,
      },
    });
  }
}

async function upsertAmenityCatalog(): Promise<Map<string, string>> {
  const amenityIds = new Map<string, string>();

  for (const amenity of DEMO_AMENITIES) {
    const saved = await prisma.amenity.upsert({
      where: { code: amenity.code },
      update: { name: amenity.name, isFilterable: amenity.isFilterable },
      create: amenity,
    });
    amenityIds.set(saved.code, saved.id);
  }

  return amenityIds;
}

async function upsertHotel(hotel: SeedHotel): Promise<void> {
  const data = {
    name: hotel.name,
    description: hotel.description,
    address: hotel.address,
    city: hotel.city,
    country: hotel.country,
    accommodationType: hotel.accommodationType,
    starCategory: hotel.starCategory,
    status: hotel.status,
  };

  await prisma.hotel.upsert({
    where: { id: hotel.id },
    update: data,
    create: { id: hotel.id, ...data },
  });
}

async function upsertHotelAmenities(
  hotel: SeedHotel,
  amenityIds: Map<string, string>,
): Promise<void> {
  for (const [sortOrder, code] of hotel.amenityCodes.entries()) {
    const amenityId = amenityIds.get(code);
    if (!amenityId) {
      throw new Error(`No se encontró la amenidad ${code} para ${hotel.name}`);
    }

    await prisma.hotelAmenity.upsert({
      where: { hotelId_amenityId: { hotelId: hotel.id, amenityId } },
      update: { sortOrder },
      create: { hotelId: hotel.id, amenityId, sortOrder },
    });
  }
}

interface SeedRoomType {
  name: string;
  description: string;
  capacity: number;
  bedConfiguration: string;
  basePrice: number;
  currency: string;
}

const DEMO_ROOM_TYPES: SeedRoomType[] = [
  {
    name: 'Estándar',
    description: 'Habitación cómoda con cama doble y espacio de trabajo.',
    capacity: 2,
    bedConfiguration: '1 cama doble',
    basePrice: 180000,
    currency: 'COP',
  },
  {
    name: 'Doble',
    description: 'Habitación con dos camas individuales, ideal para amigos o colegas.',
    capacity: 2,
    bedConfiguration: '2 camas individuales',
    basePrice: 230000,
    currency: 'COP',
  },
  {
    name: 'Suite',
    description: 'Suite amplia con sala de estar y vistas privilegiadas.',
    capacity: 4,
    bedConfiguration: '1 cama king y sofá cama',
    basePrice: 450000,
    currency: 'COP',
  },
];

interface SeedRoomUnit {
  roomTypeName: string;
  roomNumber: string;
  floor: number;
  status: RoomUnitStatus;
}

const DEMO_ROOM_UNITS: SeedRoomUnit[] = [
  { roomTypeName: 'Estándar', roomNumber: '101', floor: 1, status: RoomUnitStatus.AVAILABLE },
  { roomTypeName: 'Estándar', roomNumber: '102', floor: 1, status: RoomUnitStatus.AVAILABLE },
  { roomTypeName: 'Estándar', roomNumber: '103', floor: 1, status: RoomUnitStatus.MAINTENANCE },
  { roomTypeName: 'Doble', roomNumber: '201', floor: 2, status: RoomUnitStatus.AVAILABLE },
  { roomTypeName: 'Doble', roomNumber: '202', floor: 2, status: RoomUnitStatus.INACTIVE },
  { roomTypeName: 'Suite', roomNumber: '301', floor: 3, status: RoomUnitStatus.AVAILABLE },
];

async function upsertRooms(hotel: SeedHotel): Promise<void> {
  const suiteStatus =
    hotel.id === 'a2b8d1d0-0000-4000-8000-000000000012'
      ? RoomTypeStatus.INACTIVE
      : RoomTypeStatus.ACTIVE;

  const roomTypeIds = new Map<string, string>();

  for (const roomType of DEMO_ROOM_TYPES) {
    const status = roomType.name === 'Suite' ? suiteStatus : RoomTypeStatus.ACTIVE;
    // Precios COP variados por hotel, siempre derivados de la habitación real.
    const basePrice = Math.round((roomType.basePrice * hotel.priceMultiplier) / 1000) * 1000;
    const saved = await prisma.roomType.upsert({
      where: { hotelId_name: { hotelId: hotel.id, name: roomType.name } },
      update: {
        description: roomType.description,
        capacity: roomType.capacity,
        bedConfiguration: roomType.bedConfiguration,
        basePrice,
        currency: roomType.currency,
        status,
      },
      create: {
        hotelId: hotel.id,
        name: roomType.name,
        description: roomType.description,
        capacity: roomType.capacity,
        bedConfiguration: roomType.bedConfiguration,
        basePrice,
        currency: roomType.currency,
        status,
      },
    });
    roomTypeIds.set(roomType.name, saved.id);
  }

  for (const unit of DEMO_ROOM_UNITS) {
    const roomTypeId = roomTypeIds.get(unit.roomTypeName);
    if (!roomTypeId) {
      throw new Error(`No se encontró el tipo de habitación ${unit.roomTypeName}`);
    }

    await prisma.roomUnit.upsert({
      where: { hotelId_roomNumber: { hotelId: hotel.id, roomNumber: unit.roomNumber } },
      update: {
        roomTypeId,
        floor: unit.floor,
        status: unit.status,
      },
      create: {
        hotelId: hotel.id,
        roomTypeId,
        roomNumber: unit.roomNumber,
        floor: unit.floor,
        status: unit.status,
      },
    });
  }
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

  const amenityIds = await upsertAmenityCatalog();
  for (const hotel of DEMO_HOTELS) {
    await upsertHotel(hotel);
    await upsertHotelAmenities(hotel, amenityIds);
    await upsertRooms(hotel);
  }
  await upsertReviews(adminEmail, userEmail);
  console.log(`[seed] Catálogo de amenidades listo: ${amenityIds.size}`);
  console.log(`[seed] Hoteles demo listos: ${DEMO_HOTELS.length}`);
  console.log(
    `[seed] Tipos de habitación: ${await prisma.roomType.count()}, unidades: ${await prisma.roomUnit.count()}`,
  );
  console.log(`[seed] Reseñas demo listas: ${await prisma.hotelReview.count()}`);
}

main()
  .catch((error: unknown) => {
    console.error('[seed] Error:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
