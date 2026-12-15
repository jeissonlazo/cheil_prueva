import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import { HotelStatus } from '../../generated/prisma/enums.js';
import type { CloudinaryService } from './cloudinary.service.js';
import { HotelPhotosService } from './hotel-photos.service.js';

type MockFn = ReturnType<typeof vi.fn>;

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const hotelId = '11111111-1111-4111-8111-111111111111';
const folder = `nts-hotels/${hotelId}`;
const secureUrl = `https://res.cloudinary.com/demo-cloud/image/upload/${folder}/foto-1.png`;

function makePhoto(overrides: Record<string, unknown> = {}) {
  return {
    id: '22222222-2222-4222-8222-222222222222',
    hotelId,
    publicId: `${folder}/foto-1`,
    url: secureUrl,
    altText: 'Fachada',
    isPrimary: false,
    sortOrder: 0,
    createdAt,
    ...overrides,
  };
}

describe('HotelPhotosService', () => {
  let service: HotelPhotosService;
  let prisma: {
    hotel: { findUnique: MockFn };
    hotelPhoto: {
      findMany: MockFn;
      count: MockFn;
      findFirst: MockFn;
      findUnique: MockFn;
      create: MockFn;
      update: MockFn;
      updateMany: MockFn;
      delete: MockFn;
    };
    $queryRaw: MockFn;
    $transaction: MockFn;
  };
  let cloudinary: {
    hotelFolder: MockFn;
    getUploadSignature: MockFn;
    getImageInfo: MockFn;
    deleteImage: MockFn;
    deleteImages: MockFn;
    maxSizeMb: number;
    maxFileSizeBytes: number;
    allowedFormats: string[];
    mimeTypes: string[];
  };

  beforeEach(() => {
    prisma = {
      hotel: { findUnique: vi.fn() },
      hotelPhoto: {
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
        findFirst: vi.fn().mockResolvedValue(null),
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
        delete: vi.fn(),
      },
      $queryRaw: vi.fn().mockResolvedValue([{ id: hotelId }]),
      $transaction: vi.fn(),
    };
    prisma.$transaction.mockImplementation(async (callback: (tx: unknown) => Promise<unknown>) =>
      callback(prisma),
    );

    cloudinary = {
      hotelFolder: vi.fn((id: string) => `nts-hotels/${id}`),
      getUploadSignature: vi.fn(() => ({
        cloudName: 'demo-cloud',
        apiKey: 'demo-key',
        folder,
        timestamp: 123456,
        signature: 'firma',
      })),
      getImageInfo: vi.fn().mockResolvedValue({
        publicId: `${folder}/foto-1`,
        format: 'png',
        bytes: 1024,
        secureUrl,
      }),
      deleteImage: vi.fn().mockResolvedValue(undefined),
      deleteImages: vi.fn().mockResolvedValue(undefined),
      maxSizeMb: 5,
      maxFileSizeBytes: 5 * 1024 * 1024,
      allowedFormats: ['jpg', 'jpeg', 'png', 'webp'],
      mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    };

    service = new HotelPhotosService(
      prisma as unknown as PrismaService,
      cloudinary as unknown as CloudinaryService,
    );
  });

  describe('findAll', () => {
    it('lista las fotos ordenadas para un hotel activo', async () => {
      prisma.hotel.findUnique.mockResolvedValue({ id: hotelId, status: HotelStatus.ACTIVE });
      prisma.hotelPhoto.findMany.mockResolvedValue([makePhoto()]);

      const result = await service.findAll(hotelId, false);

      expect(prisma.hotelPhoto.findMany).toHaveBeenCalledWith({
        where: { hotelId },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      });
      expect(result).toEqual([
        {
          id: makePhoto().id,
          url: secureUrl,
          altText: 'Fachada',
          isPrimary: false,
          sortOrder: 0,
          createdAt,
        },
      ]);
    });

    it('oculta las fotos de un hotel inactivo al público, pero el admin las ve', async () => {
      prisma.hotel.findUnique.mockResolvedValue({ id: hotelId, status: HotelStatus.INACTIVE });
      prisma.hotelPhoto.findMany.mockResolvedValue([makePhoto()]);

      await expect(service.findAll(hotelId, false)).rejects.toBeInstanceOf(NotFoundException);
      const result = await service.findAll(hotelId, true);
      expect(result).toHaveLength(1);
    });

    it('lanza 404 si el hotel no existe', async () => {
      prisma.hotel.findUnique.mockResolvedValue(null);

      await expect(service.findAll(hotelId, false)).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('createUploadSignature', () => {
    it('devuelve la firma y los límites configurados', async () => {
      prisma.hotel.findUnique.mockResolvedValue({ id: hotelId });

      const result = await service.createUploadSignature(hotelId);

      expect(cloudinary.getUploadSignature).toHaveBeenCalledWith(hotelId);
      expect(result).toMatchObject({
        cloudName: 'demo-cloud',
        apiKey: 'demo-key',
        folder,
        timestamp: 123456,
        signature: 'firma',
        uploadUrl: 'https://api.cloudinary.com/v1_1/demo-cloud/image/upload',
        maxFileSizeMb: 5,
        maxFileSizeBytes: 5 * 1024 * 1024,
        allowedFormats: ['jpg', 'jpeg', 'png', 'webp'],
        allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
      });
      expect(result).not.toHaveProperty('apiSecret');
    });

    it('rechaza la firma cuando el hotel ya tiene 10 fotos', async () => {
      prisma.hotel.findUnique.mockResolvedValue({ id: hotelId });
      prisma.hotelPhoto.count.mockResolvedValue(10);

      await expect(service.createUploadSignature(hotelId)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(cloudinary.getUploadSignature).not.toHaveBeenCalled();
    });

    it('lanza 404 si el hotel no existe', async () => {
      prisma.hotel.findUnique.mockResolvedValue(null);

      await expect(service.createUploadSignature(hotelId)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('register', () => {
    const validDto = {
      publicId: `${folder}/foto-1`,
      url: secureUrl,
      altText: '  Fachada  ',
    };

    it('verifica la imagen y registra los metadatos normalizados', async () => {
      prisma.hotel.findUnique.mockResolvedValue({ id: hotelId });
      prisma.hotelPhoto.create.mockResolvedValue(makePhoto({ altText: 'Fachada' }));

      const result = await service.register(hotelId, validDto);

      expect(cloudinary.getImageInfo).toHaveBeenCalledWith(validDto.publicId);
      expect(prisma.hotelPhoto.create).toHaveBeenCalledWith({
        data: {
          hotelId,
          publicId: validDto.publicId,
          url: secureUrl,
          altText: 'Fachada',
          sortOrder: 0,
          isPrimary: false,
        },
      });
      expect(result.altText).toBe('Fachada');
    });

    it('al marcar como principal desmarca la principal anterior en la transacción', async () => {
      prisma.hotel.findUnique.mockResolvedValue({ id: hotelId });
      prisma.hotelPhoto.create.mockResolvedValue(makePhoto({ isPrimary: true }));

      await service.register(hotelId, { ...validDto, isPrimary: true, sortOrder: 4 });

      expect(prisma.hotelPhoto.updateMany).toHaveBeenCalledWith({
        where: { hotelId, isPrimary: true },
        data: { isPrimary: false },
      });
      expect(prisma.hotelPhoto.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ isPrimary: true, sortOrder: 4 }),
      });
    });

    it('rechaza un publicId que no pertenece a la carpeta del hotel', async () => {
      prisma.hotel.findUnique.mockResolvedValue({ id: hotelId });

      await expect(
        service.register(hotelId, { ...validDto, publicId: 'otra-carpeta/foto-1' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(cloudinary.getImageInfo).not.toHaveBeenCalled();
    });

    it('rechaza una URL que no es de Cloudinary', async () => {
      prisma.hotel.findUnique.mockResolvedValue({ id: hotelId });

      await expect(
        service.register(hotelId, { ...validDto, url: 'https://example.com/foto.png' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(cloudinary.getImageInfo).not.toHaveBeenCalled();
    });

    it('rechaza un formato no permitido y limpia la imagen subida', async () => {
      prisma.hotel.findUnique.mockResolvedValue({ id: hotelId });
      cloudinary.getImageInfo.mockResolvedValue({
        publicId: `${folder}/foto-1`,
        format: 'gif',
        bytes: 1024,
        secureUrl,
      });

      await expect(service.register(hotelId, validDto)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(cloudinary.deleteImage).toHaveBeenCalledWith(validDto.publicId);
      expect(prisma.hotelPhoto.create).not.toHaveBeenCalled();
    });

    it('rechaza una imagen que supera el tamaño máximo y la limpia', async () => {
      prisma.hotel.findUnique.mockResolvedValue({ id: hotelId });
      cloudinary.getImageInfo.mockResolvedValue({
        publicId: `${folder}/foto-1`,
        format: 'png',
        bytes: 6 * 1024 * 1024,
        secureUrl,
      });

      await expect(service.register(hotelId, validDto)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(cloudinary.deleteImage).toHaveBeenCalledWith(validDto.publicId);
    });

    it('rechaza el registro cuando ya hay 10 fotos', async () => {
      prisma.hotel.findUnique.mockResolvedValue({ id: hotelId });
      prisma.hotelPhoto.count.mockResolvedValue(10);

      await expect(service.register(hotelId, validDto)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(cloudinary.getImageInfo).not.toHaveBeenCalled();
    });

    it('rechaza un publicId duplicado', async () => {
      prisma.hotel.findUnique.mockResolvedValue({ id: hotelId });
      prisma.hotelPhoto.findUnique.mockResolvedValue({ id: 'existente' });

      await expect(service.register(hotelId, validDto)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(cloudinary.getImageInfo).not.toHaveBeenCalled();
    });

    it('lanza 404 si el hotel no existe', async () => {
      prisma.hotel.findUnique.mockResolvedValue(null);

      await expect(service.register(hotelId, validDto)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('actualiza altText y orden', async () => {
      const existing = makePhoto();
      prisma.hotelPhoto.findFirst.mockResolvedValue(existing);
      prisma.hotelPhoto.update.mockResolvedValue(
        makePhoto({ altText: 'Nueva', sortOrder: 3 }),
      );

      const result = await service.update(hotelId, existing.id, {
        altText: '  Nueva  ',
        sortOrder: 3,
      });

      expect(prisma.hotelPhoto.update).toHaveBeenCalledWith({
        where: { id: existing.id },
        data: { altText: 'Nueva', sortOrder: 3 },
      });
      expect(result.altText).toBe('Nueva');
      expect(result.sortOrder).toBe(3);
    });

    it('convierte altText vacío en null', async () => {
      const existing = makePhoto();
      prisma.hotelPhoto.findFirst.mockResolvedValue(existing);
      prisma.hotelPhoto.update.mockResolvedValue(makePhoto({ altText: null }));

      await service.update(hotelId, existing.id, { altText: '   ' });

      expect(prisma.hotelPhoto.update).toHaveBeenCalledWith({
        where: { id: existing.id },
        data: { altText: null },
      });
    });

    it('no actualiza si el DTO está vacío', async () => {
      const existing = makePhoto();
      prisma.hotelPhoto.findFirst.mockResolvedValue(existing);

      const result = await service.update(hotelId, existing.id, {});

      expect(prisma.hotelPhoto.update).not.toHaveBeenCalled();
      expect(result.id).toBe(existing.id);
    });

    it('lanza 404 si la foto no existe en el hotel', async () => {
      prisma.hotelPhoto.findFirst.mockResolvedValue(null);

      await expect(
        service.update(hotelId, 'foto-inexistente', { altText: 'x' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('setPrimary', () => {
    it('desmarca la principal anterior y marca la indicada', async () => {
      const photo = makePhoto();
      prisma.hotelPhoto.findFirst.mockResolvedValue(photo);
      prisma.hotelPhoto.update.mockResolvedValue(makePhoto({ isPrimary: true }));

      const result = await service.setPrimary(hotelId, photo.id);

      expect(prisma.hotelPhoto.updateMany).toHaveBeenCalledWith({
        where: { hotelId, isPrimary: true },
        data: { isPrimary: false },
      });
      expect(prisma.hotelPhoto.update).toHaveBeenCalledWith({
        where: { id: photo.id },
        data: { isPrimary: true },
      });
      expect(result.isPrimary).toBe(true);
    });

    it('lanza 404 si la foto no existe en el hotel', async () => {
      prisma.hotelPhoto.findFirst.mockResolvedValue(null);

      await expect(service.setPrimary(hotelId, 'foto-inexistente')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.hotelPhoto.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('elimina la imagen de Cloudinary y luego el registro', async () => {
      const photo = makePhoto();
      prisma.hotelPhoto.findFirst.mockResolvedValue(photo);

      await service.remove(hotelId, photo.id);

      expect(cloudinary.deleteImage).toHaveBeenCalledWith(photo.publicId);
      expect(prisma.hotelPhoto.delete).toHaveBeenCalledWith({ where: { id: photo.id } });
    });

    it('no borra el registro si Cloudinary falla', async () => {
      const photo = makePhoto();
      prisma.hotelPhoto.findFirst.mockResolvedValue(photo);
      cloudinary.deleteImage.mockRejectedValue(new Error('Cloudinary caído'));

      await expect(service.remove(hotelId, photo.id)).rejects.toThrow('Cloudinary caído');
      expect(prisma.hotelPhoto.delete).not.toHaveBeenCalled();
    });

    it('lanza 404 si la foto no existe en el hotel', async () => {
      prisma.hotelPhoto.findFirst.mockResolvedValue(null);

      await expect(service.remove(hotelId, 'foto-inexistente')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
