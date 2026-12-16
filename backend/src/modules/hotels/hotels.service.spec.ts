import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import {
  HotelPropertyType,
  HotelStatus,
  RoomTypeStatus,
} from '../../generated/prisma/enums.js';
import type { CloudinaryService } from '../hotel-photos/cloudinary.service.js';
import type { AvailabilityService } from '../rooms/availability/availability.service.js';
import { HotelsService } from './hotels.service.js';

const createdAt = new Date('2026-01-01T00:00:00.000Z');

type HotelFixture = {
  id: string;
  name: string;
  description: string | null;
  address: string;
  city: string;
  country: string;
  propertyType: HotelPropertyType;
  amenities: string[];
  status: HotelStatus;
  ratingAvg: number | null;
  reviewCount: number;
  photos?: Array<{ url: string }>;
  roomTypes?: Array<{ basePrice: number; currency: string }>;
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
    propertyType: HotelPropertyType.HOTEL,
    amenities: [],
    status: HotelStatus.ACTIVE,
    ratingAvg: null,
    reviewCount: 0,
    photos: [],
    roomTypes: [],
    createdAt,
    updatedAt: createdAt,
    ...overrides,
  };
}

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
    it('normaliza los campos y usa ACTIVE por defecto', async () => {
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
          propertyType: HotelPropertyType.HOTEL,
          amenities: [],
          status: HotelStatus.ACTIVE,
        },
      });
      expect(result.name).toBe('Hotel Nuevo');
    });

    it('normaliza las amenidades, eliminando vacíos y duplicados', async () => {
      prisma.hotel.create.mockResolvedValue(makeHotel({ amenities: ['Piscina', 'Wi-Fi'] }));

      await service.create({
        name: 'Hotel Nuevo',
        address: 'Calle 1',
        city: 'Cali',
        country: 'Colombia',
        amenities: ['  Piscina ', 'piscina', '', 'Wi-Fi'],
      });

      expect(prisma.hotel.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ amenities: ['Piscina', 'Wi-Fi'] }),
      });
    });

    it('guarda el tipo de alojamiento recibido', async () => {
      prisma.hotel.create.mockResolvedValue(
        makeHotel({ propertyType: HotelPropertyType.RESORT }),
      );

      await service.create({
        name: 'Resort Nuevo',
        description: 'Resort de prueba',
        address: 'Calle 2',
        city: 'Cartagena',
        country: 'Colombia',
        propertyType: HotelPropertyType.RESORT,
      });

      expect(prisma.hotel.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ propertyType: HotelPropertyType.RESORT }),
      });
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

    it('filtra por destino (nombre o ciudad) y tipo de alojamiento', async () => {
      await service.findAll(
        { destination: '  caribe ', propertyType: HotelPropertyType.RESORT },
        false,
      );

      expect(prisma.hotel.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            OR: [
              { name: { contains: 'caribe', mode: 'insensitive' } },
              { city: { contains: 'caribe', mode: 'insensitive' } },
            ],
            propertyType: HotelPropertyType.RESORT,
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

    it('permite filtrar solo por calificación mínima', async () => {
      await service.findAll({ minRating: 4 }, false);

      expect(prisma.hotel.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ ratingAvg: { gte: 4 } }),
        }),
      );
    });

    it('rechaza minRating mayor que maxRating', async () => {
      await expect(
        service.findAll({ minRating: 4.5, maxRating: 4 }, false),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.hotel.findMany).not.toHaveBeenCalled();
    });

    it('incluye la portada y mapea calificación y número de reseñas', async () => {
      prisma.hotel.findMany.mockResolvedValue([
        makeHotel({
          ratingAvg: 4.5,
          reviewCount: 8,
          amenities: ['Piscina', 'Wi-Fi'],
          photos: [{ url: 'https://res.cloudinary.com/demo/cover.jpg' }],
          roomTypes: [{ basePrice: 180000, currency: 'COP' }],
        }),
      ]);

      const result = await service.findAll({}, false);

      expect(result.items[0]).toMatchObject({
        rating: 4.5,
        reviewCount: 8,
        amenities: ['Piscina', 'Wi-Fi'],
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
      });
      expect(result.description).toBeNull();
    });

    it('actualiza el tipo de alojamiento', async () => {
      prisma.hotel.findUnique.mockResolvedValue(makeHotel());
      prisma.hotel.update.mockResolvedValue(
        makeHotel({ propertyType: HotelPropertyType.APARTMENT }),
      );

      await service.update('id', { propertyType: HotelPropertyType.APARTMENT });

      expect(prisma.hotel.update).toHaveBeenCalledWith({
        where: { id: 'id' },
        data: { propertyType: HotelPropertyType.APARTMENT },
      });
    });

    it('actualiza las amenidades normalizadas', async () => {
      prisma.hotel.findUnique.mockResolvedValue(makeHotel());
      prisma.hotel.update.mockResolvedValue(makeHotel({ amenities: ['Spa'] }));

      await service.update('id', { amenities: [' Spa ', 'spa', ''] });

      expect(prisma.hotel.update).toHaveBeenCalledWith({
        where: { id: 'id' },
        data: { amenities: ['Spa'] },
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
