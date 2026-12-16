import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import {
  HotelAccommodationType,
  HotelStatus,
  RoomTypeStatus,
} from '../../generated/prisma/enums.js';
import type { CloudinaryService } from '../hotel-photos/cloudinary.service.js';
import type { AvailabilityService } from '../rooms/availability/availability.service.js';
import { HotelsService } from './hotels.service.js';

const createdAt = new Date('2026-01-01T00:00:00.000Z');

type HotelAmenityFixture = {
  sortOrder?: number;
  amenity: { code: string; name: string };
};

type HotelFixture = {
  id: string;
  name: string;
  description: string | null;
  address: string;
  city: string;
  country: string;
  accommodationType: HotelAccommodationType;
  starCategory: number | null;
  status: HotelStatus;
  ratingAvg: number | null;
  reviewCount: number;
  photos?: Array<{ url: string }>;
  roomTypes?: Array<{ basePrice: number; currency: string }>;
  hotelAmenities?: HotelAmenityFixture[];
  createdAt: Date;
  updatedAt: Date;
};

function makeHotel(overrides: Partial<HotelFixture> = {}): HotelFixture {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Hotel Central',
    description: 'Descripción',
    address: 'Calle 10 # 20-30',
    city: 'Bogotá',
    country: 'Colombia',
    accommodationType: HotelAccommodationType.HOTEL,
    starCategory: null,
    status: HotelStatus.ACTIVE,
    ratingAvg: null,
    reviewCount: 0,
    photos: [],
    roomTypes: [],
    hotelAmenities: [],
    createdAt,
    updatedAt: createdAt,
    ...overrides,
  };
}

const amenityCatalog = [
  { id: 'amenity-wifi', code: 'WIFI', name: 'Wi-Fi' },
  { id: 'amenity-pool', code: 'POOL', name: 'Piscina' },
  { id: 'amenity-spa', code: 'SPA', name: 'Spa' },
];

describe('HotelsService', () => {
  let service: HotelsService;
  let prisma: {
    hotel: {
      create: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      count: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
    hotelPhoto: {
      findMany: ReturnType<typeof vi.fn>;
    };
    roomType: {
      aggregate: ReturnType<typeof vi.fn>;
    };
    amenity: {
      findMany: ReturnType<typeof vi.fn>;
    };
    $transaction: ReturnType<typeof vi.fn>;
  };
  let cloudinary: {
    deleteImages: ReturnType<typeof vi.fn>;
  };
  let availabilityService: {
    findAvailableHotelIds: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    prisma = {
      hotel: {
        create: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
        findUnique: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      hotelPhoto: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      roomType: {
        aggregate: vi.fn().mockResolvedValue({
          _min: { basePrice: null },
          _max: { basePrice: null },
        }),
      },
      amenity: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      $transaction: vi.fn(),
    };
    prisma.$transaction.mockImplementation((operations: Promise<unknown>[]) =>
      Promise.all(operations),
    );
    cloudinary = { deleteImages: vi.fn().mockResolvedValue(undefined) };
    availabilityService = {
      findAvailableHotelIds: vi.fn().mockResolvedValue(new Set<string>()),
    };
    service = new HotelsService(
      prisma as unknown as PrismaService,
      cloudinary as unknown as CloudinaryService,
      availabilityService as unknown as AvailabilityService,
    );
  });

  describe('create', () => {
    it('normaliza los campos y usa ACTIVE y HOTEL por defecto', async () => {
      prisma.hotel.create.mockResolvedValue(makeHotel({ name: 'Hotel Nuevo' }));

      const result = await service.create({
        name: '  Hotel Nuevo ',
        description: '  Descripción nueva  ',
        address: ' Calle 1 ',
        city: ' Cali ',
        country: ' Colombia ',
      });

      expect(prisma.hotel.create).toHaveBeenCalledWith({
        data: {
          name: 'Hotel Nuevo',
          description: 'Descripción nueva',
          address: 'Calle 1',
          city: 'Cali',
          country: 'Colombia',
          accommodationType: HotelAccommodationType.HOTEL,
          starCategory: null,
          status: HotelStatus.ACTIVE,
        },
        include: expect.any(Object),
      });
      expect(result.name).toBe('Hotel Nuevo');
    });

    it('resuelve amenidades por códigos y nombres legados sin duplicarlas', async () => {
      prisma.amenity.findMany.mockResolvedValue(amenityCatalog);
      prisma.hotel.create.mockResolvedValue(
        makeHotel({
          hotelAmenities: [
            { sortOrder: 0, amenity: { code: 'WIFI', name: 'Wi-Fi' } },
            { sortOrder: 1, amenity: { code: 'POOL', name: 'Piscina' } },
          ],
        }),
      );

      const result = await service.create({
        name: 'Hotel Nuevo',
        address: 'Calle 1',
        city: 'Cali',
        country: 'Colombia',
        amenityCodes: ['WIFI', 'WIFI'],
        amenities: ['Piscina', 'Wi-Fi'],
      });

      expect(prisma.hotel.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          hotelAmenities: {
            create: [
              { amenityId: 'amenity-wifi', sortOrder: 0 },
              { amenityId: 'amenity-pool', sortOrder: 1 },
            ],
          },
        }),
        include: expect.any(Object),
      });
      expect(result.amenities).toEqual(['Wi-Fi', 'Piscina']);
      expect(result.amenityCodes).toEqual(['WIFI', 'POOL']);
    });

    it('rechaza amenidades desconocidas sin crear el hotel', async () => {
      prisma.amenity.findMany.mockResolvedValue(amenityCatalog);

      await expect(
        service.create({
          name: 'Hotel Nuevo',
          address: 'Calle 1',
          city: 'Cali',
          country: 'Colombia',
          amenityCodes: ['WIFI', 'DESCONOCIDA'],
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.hotel.create).not.toHaveBeenCalled();
    });

    it('guarda el tipo de alojamiento y la categoría recibidos', async () => {
      prisma.hotel.create.mockResolvedValue(
        makeHotel({
          accommodationType: HotelAccommodationType.RESORT,
          starCategory: 5,
        }),
      );

      await service.create({
        name: 'Resort Nuevo',
        description: 'Resort de prueba',
        address: 'Calle 2',
        city: 'Cartagena',
        country: 'Colombia',
        accommodationType: HotelAccommodationType.RESORT,
        starCategory: 5,
      });

      expect(prisma.hotel.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          accommodationType: HotelAccommodationType.RESORT,
          starCategory: 5,
        }),
        include: expect.any(Object),
      });
    });

    it('acepta el alias legado propertyType y lo guarda como accommodationType', async () => {
      prisma.hotel.create.mockResolvedValue(makeHotel());

      await service.create({
        name: 'Apartamento Nuevo',
        address: 'Calle 2',
        city: 'Cartagena',
        country: 'Colombia',
        propertyType: HotelAccommodationType.APARTMENT,
      });

      expect(prisma.hotel.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          accommodationType: HotelAccommodationType.APARTMENT,
        }),
        include: expect.any(Object),
      });
    });

    it('rechaza accommodationType y propertyType contradictorios', async () => {
      await expect(
        service.create({
          name: 'Hotel Nuevo',
          address: 'Calle 1',
          city: 'Cali',
          country: 'Colombia',
          accommodationType: HotelAccommodationType.HOTEL,
          propertyType: HotelAccommodationType.HOSTEL,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('respeta el estado recibido y guarda null si la descripción está vacía', async () => {
      prisma.hotel.create.mockResolvedValue(makeHotel({ status: HotelStatus.INACTIVE }));

      await service.create({
        name: 'Hotel Inactivo',
        description: '   ',
        address: 'Calle 2',
        city: 'Bogotá',
        country: 'Colombia',
        status: HotelStatus.INACTIVE,
      });

      expect(prisma.hotel.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          description: null,
          status: HotelStatus.INACTIVE,
        }),
        include: expect.any(Object),
      });
    });
  });

  describe('findAll', () => {
    it('público fuerza status ACTIVE y aplica búsqueda y paginación', async () => {
      prisma.hotel.findMany.mockResolvedValue([makeHotel()]);
      prisma.hotel.count.mockResolvedValue(12);

      const result = await service.findAll({ search: '  central ', page: 2, limit: 5 }, false);

      expect(prisma.hotel.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            name: { contains: 'central', mode: 'insensitive' },
            status: HotelStatus.ACTIVE,
          },
          orderBy: [{ name: 'asc' }, { id: 'asc' }],
          skip: 5,
          take: 5,
        }),
      );
      expect(result.items).toHaveLength(1);
      expect(result.pagination).toEqual({
        page: 2,
        limit: 5,
        totalItems: 12,
        totalPages: 3,
      });
    });

    it('admin sin filtro de estado ve todos los hoteles y usa page=1, limit=10 por defecto', async () => {
      await service.findAll({}, true);

      const call = prisma.hotel.findMany.mock.calls[0][0] as {
        where: Record<string, unknown>;
        skip: number;
        take: number;
      };
      expect(call.where).toEqual({});
      expect(call.skip).toBe(0);
      expect(call.take).toBe(10);
    });

    it('admin puede filtrar por INACTIVE', async () => {
      await service.findAll({ status: HotelStatus.INACTIVE }, true);

      expect(prisma.hotel.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { status: HotelStatus.INACTIVE } }),
      );
    });

    it('público no puede filtrar por INACTIVE', async () => {
      await expect(
        service.findAll({ status: HotelStatus.INACTIVE }, false),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.hotel.findMany).not.toHaveBeenCalled();
    });

    it('filtra por ciudad y ordena por ciudad o fecha de creación', async () => {
      await service.findAll({ city: '  bogotá ', sortBy: 'city', sortOrder: 'desc' }, true);

      expect(prisma.hotel.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { city: { contains: 'bogotá', mode: 'insensitive' } },
          orderBy: [{ city: 'desc' }, { id: 'asc' }],
        }),
      );

      await service.findAll({ sortBy: 'createdAt', sortOrder: 'desc' }, true);

      expect(prisma.hotel.findMany).toHaveBeenLastCalledWith(
        expect.objectContaining({
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        }),
      );
    });

    it('filtra por destino y tipos de alojamiento con OR y alias legado', async () => {
      await service.findAll(
        {
          destination: '  caribe ',
          accommodationTypes: [HotelAccommodationType.HOTEL],
          propertyType: HotelAccommodationType.RESORT,
        },
        false,
      );

      expect(prisma.hotel.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            OR: [
              { name: { contains: 'caribe', mode: 'insensitive' } },
              { city: { contains: 'caribe', mode: 'insensitive' } },
            ],
            accommodationType: {
              in: [HotelAccommodationType.HOTEL, HotelAccommodationType.RESORT],
            },
            status: HotelStatus.ACTIVE,
          },
        }),
      );
    });

    it('filtra por disponibilidad antes de paginar y conserva el orden', async () => {
      const hotelA = makeHotel({ id: 'hotel-a', name: 'Hotel A' });
      const hotelB = makeHotel({ id: 'hotel-b', name: 'Hotel B' });
      const hotelC = makeHotel({ id: 'hotel-c', name: 'Hotel C' });
      prisma.hotel.findMany
        .mockResolvedValueOnce([{ id: hotelA.id }, { id: hotelB.id }, { id: hotelC.id }])
        .mockResolvedValueOnce([hotelA, hotelC]);
      availabilityService.findAvailableHotelIds.mockResolvedValue(
        new Set([hotelA.id, hotelC.id]),
      );

      const result = await service.findAll(
        {
          checkIn: '2099-01-10',
          checkOut: '2099-01-12',
          adults: 2,
          children: 1,
          rooms: 2,
          page: 1,
          limit: 2,
        },
        false,
      );

      expect(prisma.hotel.findMany).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          where: { status: HotelStatus.ACTIVE },
          orderBy: [{ name: 'asc' }, { id: 'asc' }],
          select: { id: true },
        }),
      );
      expect(availabilityService.findAvailableHotelIds).toHaveBeenCalledWith(
        [hotelA.id, hotelB.id, hotelC.id],
        {
          checkIn: '2099-01-10',
          checkOut: '2099-01-12',
          guests: 3,
          rooms: 2,
        },
      );
      expect(prisma.hotel.findMany).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ where: { id: { in: [hotelA.id, hotelC.id] } } }),
      );
      expect(result.items.map((hotel) => hotel.id)).toEqual([hotelA.id, hotelC.id]);
      expect(result.pagination).toEqual({
        page: 1,
        limit: 2,
        totalItems: 2,
        totalPages: 1,
      });
    });

    it('exige que checkIn y checkOut se envíen juntos', async () => {
      await expect(
        service.findAll({ checkIn: '2099-01-10' }, false),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.hotel.findMany).not.toHaveBeenCalled();
    });

    it('filtra por rango de calificación y ordena por rating con nulls last', async () => {
      await service.findAll(
        {
          minRating: 3.5,
          maxRating: 5,
          sortBy: 'rating',
          sortOrder: 'desc',
        },
        false,
      );

      expect(prisma.hotel.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            ratingAvg: { gte: 3.5, lte: 5 },
            status: HotelStatus.ACTIVE,
          }),
          orderBy: [
            { ratingAvg: { sort: 'desc', nulls: 'last' } },
            { id: 'asc' },
          ],
        }),
      );
    });

    it('combina precio, categoría, puntuación normalizada, servicios y tipos', async () => {
      prisma.hotel.findMany.mockResolvedValue([]);

      await service.findAll(
        {
          minPrice: 200000,
          maxPrice: 400000,
          minStarCategory: 4,
          minGuestScore: 9,
          amenities: ['WIFI', 'POOL'],
          accommodationTypes: [
            HotelAccommodationType.HOTEL,
            HotelAccommodationType.RESORT,
          ],
          sortBy: 'rating',
          sortOrder: 'desc',
        },
        false,
      );

      const call = prisma.hotel.findMany.mock.calls[0][0] as {
        where: Record<string, unknown>;
        orderBy: unknown;
      };
      expect(call.where).toEqual({
        accommodationType: {
          in: [HotelAccommodationType.HOTEL, HotelAccommodationType.RESORT],
        },
        starCategory: { gte: 4 },
        ratingAvg: { gte: 4.5 },
        roomTypes: {
          some: {
            status: RoomTypeStatus.ACTIVE,
            basePrice: { gte: 200000, lte: 400000 },
          },
        },
        status: HotelStatus.ACTIVE,
        AND: [
          {
            hotelAmenities: {
              some: { amenity: { code: 'WIFI' } },
            },
          },
          {
            hotelAmenities: {
              some: { amenity: { code: 'POOL' } },
            },
          },
        ],
      });
      expect(call.orderBy).toEqual([
        { ratingAvg: { sort: 'desc', nulls: 'last' } },
        { id: 'asc' },
      ]);
    });

    it('convierte minGuestScore 0–10 a la escala 1–5 y lo combina con minRating', async () => {
      await service.findAll({ minGuestScore: 7.5, minRating: 4.5 }, false);

      expect(prisma.hotel.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ ratingAvg: { gte: 4.5 } }),
        }),
      );

      await service.findAll({ minGuestScore: 7.5 }, false);

      expect(prisma.hotel.findMany).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ ratingAvg: { gte: 3.75 } }),
        }),
      );
    });

    it('rechaza minRating o minPrice mayores que su máximo', async () => {
      await expect(
        service.findAll({ minRating: 4.5, maxRating: 4 }, false),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        service.findAll({ minPrice: 500000, maxPrice: 400000 }, false),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.hotel.findMany).not.toHaveBeenCalled();
    });

    it('incluye portada, amenidades y precios y mapea sus datos', async () => {
      prisma.hotel.findMany.mockResolvedValue([
        makeHotel({
          ratingAvg: 4.5,
          reviewCount: 8,
          starCategory: 4,
          accommodationType: HotelAccommodationType.RESORT,
          hotelAmenities: [
            { sortOrder: 0, amenity: { code: 'POOL', name: 'Piscina' } },
            { sortOrder: 1, amenity: { code: 'WIFI', name: 'Wi-Fi' } },
          ],
          photos: [{ url: 'https://res.cloudinary.com/demo/cover.jpg' }],
          roomTypes: [{ basePrice: 180000, currency: 'COP' }],
        }),
      ]);

      const result = await service.findAll({}, false);

      expect(result.items[0]).toMatchObject({
        rating: 4.5,
        reviewCount: 8,
        starCategory: 4,
        accommodationType: HotelAccommodationType.RESORT,
        propertyType: HotelAccommodationType.RESORT,
        amenities: ['Piscina', 'Wi-Fi'],
        amenityCodes: ['POOL', 'WIFI'],
        primaryPhotoUrl: 'https://res.cloudinary.com/demo/cover.jpg',
        priceFrom: 180000,
        currency: 'COP',
      });
      expect(prisma.hotel.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          include: {
            photos: {
              select: { url: true },
              orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
              take: 1,
            },
            roomTypes: {
              where: { status: RoomTypeStatus.ACTIVE },
              select: { basePrice: true, currency: true },
              orderBy: { basePrice: 'asc' },
              take: 1,
            },
            hotelAmenities: {
              include: { amenity: { select: { code: true, name: true } } },
              orderBy: { sortOrder: 'asc' },
            },
          },
        }),
      );
    });
  });

  describe('findCities', () => {
    it('devuelve ciudades únicas de hoteles activos ordenadas', async () => {
      prisma.hotel.findMany.mockResolvedValue([
        { city: 'Bogotá' },
        { city: 'Cali' },
        { city: 'bogotá' },
        { city: '  Medellín  ' },
        { city: '   ' },
      ]);

      const cities = await service.findCities();

      expect(prisma.hotel.findMany).toHaveBeenCalledWith({
        where: { status: HotelStatus.ACTIVE },
        select: { city: true },
      });
      expect(cities).toEqual(['Bogotá', 'Cali', 'Medellín']);
    });
  });

  describe('findFilterOptions', () => {
    it('devuelve rango real de precios y los cinco servicios filtrables ordenados', async () => {
      prisma.roomType.aggregate.mockResolvedValue({
        _min: { basePrice: 90000 },
        _max: { basePrice: 990000 },
      });
      prisma.amenity.findMany.mockResolvedValue([
        { code: 'PARKING', name: 'Estacionamiento' },
        { code: 'WIFI', name: 'Wi-Fi' },
        { code: 'AIR_CONDITIONING', name: 'Aire acondicionado' },
        { code: 'BREAKFAST', name: 'Desayuno' },
        { code: 'POOL', name: 'Piscina' },
      ]);

      const result = await service.findFilterOptions();

      expect(prisma.roomType.aggregate).toHaveBeenCalledWith({
        where: {
          status: RoomTypeStatus.ACTIVE,
          hotel: { status: HotelStatus.ACTIVE },
        },
        _min: { basePrice: true },
        _max: { basePrice: true },
      });
      expect(prisma.amenity.findMany).toHaveBeenCalledWith({
        where: { isFilterable: true },
        select: { code: true, name: true },
      });
      expect(result).toEqual({
        priceRange: { minPrice: 90000, maxPrice: 990000 },
        amenities: [
          { code: 'WIFI', name: 'Wi-Fi' },
          { code: 'POOL', name: 'Piscina' },
          { code: 'BREAKFAST', name: 'Desayuno' },
          { code: 'PARKING', name: 'Estacionamiento' },
          { code: 'AIR_CONDITIONING', name: 'Aire acondicionado' },
        ],
        accommodationTypes: [
          HotelAccommodationType.HOTEL,
          HotelAccommodationType.APARTMENT,
          HotelAccommodationType.RESORT,
          HotelAccommodationType.HOSTEL,
        ],
        starCategories: [5, 4, 3],
        guestScoreThresholds: [7, 8, 9],
      });
    });

    it('devuelve rangos nulos si no hay tipos activos', async () => {
      const result = await service.findFilterOptions();

      expect(result.priceRange).toEqual({ minPrice: null, maxPrice: null });
    });
  });

  describe('findAmenityCatalog', () => {
    it('devuelve el catálogo completo para administración', async () => {
      prisma.amenity.findMany.mockResolvedValue([
        { code: 'SPA', name: 'Spa', isFilterable: false },
        { code: 'WIFI', name: 'Wi-Fi', isFilterable: true },
      ]);

      const result = await service.findAmenityCatalog();

      expect(prisma.amenity.findMany).toHaveBeenCalledWith({
        orderBy: { name: 'asc' },
        select: { code: true, name: true, isFilterable: true },
      });
      expect(result).toHaveLength(2);
    });
  });

  describe('findOne', () => {
    it('lanza 404 si el hotel no existe', async () => {
      prisma.hotel.findUnique.mockResolvedValue(null);

      await expect(service.findOne('no-existe', false)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('oculta los hoteles inactivos al público pero los muestra al admin', async () => {
      prisma.hotel.findUnique.mockResolvedValue(makeHotel({ status: HotelStatus.INACTIVE }));

      await expect(service.findOne('id', false)).rejects.toBeInstanceOf(NotFoundException);
      const result = await service.findOne('id', true);
      expect(result.status).toBe(HotelStatus.INACTIVE);
    });

    it('devuelve un hotel activo al público', async () => {
      prisma.hotel.findUnique.mockResolvedValue(makeHotel());

      const result = await service.findOne('id', false);
      expect(result.id).toBe('11111111-1111-4111-8111-111111111111');
    });
  });

  describe('update', () => {
    it('normaliza y actualiza solo los campos enviados', async () => {
      prisma.hotel.findUnique.mockResolvedValue(makeHotel());
      prisma.hotel.update.mockResolvedValue(makeHotel({ name: 'Nombre Nuevo', description: null }));

      const result = await service.update('id', {
        name: '  Nombre Nuevo  ',
        description: '   ',
        city: '  Cali ',
      });

      expect(prisma.hotel.update).toHaveBeenCalledWith({
        where: { id: 'id' },
        data: { name: 'Nombre Nuevo', description: null, city: 'Cali' },
        include: expect.any(Object),
      });
      expect(result.description).toBeNull();
    });

    it('actualiza el tipo de alojamiento y la categoría', async () => {
      prisma.hotel.findUnique.mockResolvedValue(makeHotel());
      prisma.hotel.update.mockResolvedValue(
        makeHotel({
          accommodationType: HotelAccommodationType.APARTMENT,
          starCategory: 3,
        }),
      );

      await service.update('id', {
        accommodationType: HotelAccommodationType.APARTMENT,
        starCategory: 3,
      });

      expect(prisma.hotel.update).toHaveBeenCalledWith({
        where: { id: 'id' },
        data: {
          accommodationType: HotelAccommodationType.APARTMENT,
          starCategory: 3,
        },
        include: expect.any(Object),
      });
    });

    it('reemplaza las amenidades manteniendo su orden', async () => {
      prisma.hotel.findUnique.mockResolvedValue(makeHotel());
      prisma.amenity.findMany.mockResolvedValue(amenityCatalog);
      prisma.hotel.update.mockResolvedValue(
        makeHotel({
          hotelAmenities: [
            { sortOrder: 0, amenity: { code: 'SPA', name: 'Spa' } },
            { sortOrder: 1, amenity: { code: 'WIFI', name: 'Wi-Fi' } },
          ],
        }),
      );

      await service.update('id', {
        amenityCodes: ['SPA'],
        amenities: ['Wi-Fi'],
      });

      expect(prisma.hotel.update).toHaveBeenCalledWith({
        where: { id: 'id' },
        data: {
          hotelAmenities: {
            deleteMany: {},
            create: [
              { amenityId: 'amenity-spa', sortOrder: 0 },
              { amenityId: 'amenity-wifi', sortOrder: 1 },
            ],
          },
        },
        include: expect.any(Object),
      });
    });

    it('lanza 404 si el hotel no existe', async () => {
      prisma.hotel.findUnique.mockResolvedValue(null);

      await expect(service.update('id', { name: 'X' })).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.hotel.update).not.toHaveBeenCalled();
    });

    it('devuelve el hotel actual sin actualizar si el DTO está vacío', async () => {
      prisma.hotel.findUnique.mockResolvedValue(makeHotel());

      const result = await service.update('id', {});
      expect(prisma.hotel.update).not.toHaveBeenCalled();
      expect(result.name).toBe('Hotel Central');
    });
  });

  describe('updateStatus', () => {
    it('actualiza el estado', async () => {
      prisma.hotel.findUnique.mockResolvedValue(makeHotel());
      prisma.hotel.update.mockResolvedValue(makeHotel({ status: HotelStatus.INACTIVE }));

      const result = await service.updateStatus('id', { status: HotelStatus.INACTIVE });

      expect(prisma.hotel.update).toHaveBeenCalledWith({
        where: { id: 'id' },
        data: { status: HotelStatus.INACTIVE },
        include: expect.any(Object),
      });
      expect(result.status).toBe(HotelStatus.INACTIVE);
    });

    it('lanza 404 si el hotel no existe', async () => {
      prisma.hotel.findUnique.mockResolvedValue(null);

      await expect(
        service.updateStatus('id', { status: HotelStatus.ACTIVE }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('remove', () => {
    it('elimina el hotel existente y sus fotos de Cloudinary', async () => {
      prisma.hotel.findUnique.mockResolvedValue(makeHotel());
      prisma.hotelPhoto.findMany.mockResolvedValue([
        { publicId: 'nts-hotels/id/foto-1' },
        { publicId: 'nts-hotels/id/foto-2' },
      ]);

      await service.remove('id');

      expect(cloudinary.deleteImages).toHaveBeenCalledWith([
        'nts-hotels/id/foto-1',
        'nts-hotels/id/foto-2',
      ]);
      expect(prisma.hotel.delete).toHaveBeenCalledWith({ where: { id: 'id' } });
    });

    it('no llama a Cloudinary si el hotel no tiene fotos', async () => {
      prisma.hotel.findUnique.mockResolvedValue(makeHotel());

      await service.remove('id');

      expect(cloudinary.deleteImages).not.toHaveBeenCalled();
      expect(prisma.hotel.delete).toHaveBeenCalledWith({ where: { id: 'id' } });
    });

    it('lanza 404 si el hotel no existe', async () => {
      prisma.hotel.findUnique.mockResolvedValue(null);

      await expect(service.remove('id')).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.hotelPhoto.findMany).not.toHaveBeenCalled();
      expect(prisma.hotel.delete).not.toHaveBeenCalled();
    });
  });
});
