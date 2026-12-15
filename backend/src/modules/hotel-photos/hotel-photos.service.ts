import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { HotelStatus } from '../../generated/prisma/enums.js';
import { CloudinaryService } from './cloudinary.service.js';
import {
  toPhotoResponse,
  type HotelPhotoResponseDto,
  type UploadSignatureResponseDto,
} from './dto/photo-response.dto.js';
import type { RegisterPhotoDto } from './dto/register-photo.dto.js';
import type { UpdatePhotoDto } from './dto/update-photo.dto.js';

const MAX_PHOTOS_PER_HOTEL = 10;

@Injectable()
export class HotelPhotosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinary: CloudinaryService,
  ) {}

  /**
   * Lista las fotos del hotel.
   * Público: solo si el hotel está ACTIVE. ADMIN: cualquier estado.
   */
  async findAll(hotelId: string, isAdmin: boolean): Promise<HotelPhotoResponseDto[]> {
    const hotel = await this.prisma.hotel.findUnique({
      where: { id: hotelId },
      select: { id: true, status: true },
    });

    if (!hotel || (!isAdmin && hotel.status !== HotelStatus.ACTIVE)) {
      throw new NotFoundException('Hotel no encontrado');
    }

    const photos = await this.prisma.hotelPhoto.findMany({
      where: { hotelId },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });

    return photos.map((photo) => toPhotoResponse(photo));
  }

  /** Firma temporal para que el navegador suba directamente a Cloudinary. */
  async createUploadSignature(hotelId: string): Promise<UploadSignatureResponseDto> {
    const hotel = await this.prisma.hotel.findUnique({
      where: { id: hotelId },
      select: { id: true },
    });

    if (!hotel) {
      throw new NotFoundException('Hotel no encontrado');
    }

    const count = await this.prisma.hotelPhoto.count({ where: { hotelId } });
    if (count >= MAX_PHOTOS_PER_HOTEL) {
      throw new ConflictException(
        `El hotel ya tiene el máximo de ${MAX_PHOTOS_PER_HOTEL} fotografías`,
      );
    }

    const signature = this.cloudinary.getUploadSignature(hotelId);

    return {
      ...signature,
      uploadUrl: `https://api.cloudinary.com/v1_1/${signature.cloudName}/image/upload`,
      maxFileSizeMb: this.cloudinary.maxSizeMb,
      maxFileSizeBytes: this.cloudinary.maxFileSizeBytes,
      allowedFormats: this.cloudinary.allowedFormats,
      allowedMimeTypes: this.cloudinary.mimeTypes,
    };
  }

  /**
   * Registra en la base de datos una imagen subida a Cloudinary.
   * Se verifica en Cloudinary que la imagen existe, su formato y su peso.
   * La regla de una sola principal se garantiza con transacción + lock del hotel.
   */
  async register(hotelId: string, dto: RegisterPhotoDto): Promise<HotelPhotoResponseDto> {
    const hotel = await this.prisma.hotel.findUnique({
      where: { id: hotelId },
      select: { id: true },
    });

    if (!hotel) {
      throw new NotFoundException('Hotel no encontrado');
    }

    const expectedFolder = this.cloudinary.hotelFolder(hotelId);
    if (!dto.publicId.startsWith(`${expectedFolder}/`)) {
      throw new BadRequestException('La imagen no pertenece a la carpeta del hotel');
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(dto.url);
    } catch {
      throw new BadRequestException('La URL de la fotografía no es válida');
    }
    if (parsedUrl.protocol !== 'https:' || parsedUrl.hostname !== 'res.cloudinary.com') {
      throw new BadRequestException('La URL debe ser de Cloudinary (https://res.cloudinary.com/...)');
    }

    const existingPhoto = await this.prisma.hotelPhoto.findUnique({
      where: { publicId: dto.publicId },
      select: { id: true },
    });
    if (existingPhoto) {
      throw new ConflictException('La fotografía ya está registrada');
    }

    const count = await this.prisma.hotelPhoto.count({ where: { hotelId } });
    if (count >= MAX_PHOTOS_PER_HOTEL) {
      throw new ConflictException(
        `El hotel ya tiene el máximo de ${MAX_PHOTOS_PER_HOTEL} fotografías`,
      );
    }

    const image = await this.cloudinary.getImageInfo(dto.publicId);
    const format = image.format.toLowerCase();

    if (!this.cloudinary.allowedFormats.includes(format)) {
      await this.cloudinary.deleteImage(dto.publicId).catch(() => undefined);
      throw new BadRequestException('Formato de imagen no permitido. Usa JPEG, PNG o WebP');
    }

    if (image.bytes > this.cloudinary.maxFileSizeBytes) {
      await this.cloudinary.deleteImage(dto.publicId).catch(() => undefined);
      throw new BadRequestException(
        `La imagen no puede superar ${this.cloudinary.maxSizeMb} MB`,
      );
    }

    const altText = dto.altText?.trim() ?? '';

    const photo = await this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM "hotels" WHERE id = ${hotelId}::uuid FOR UPDATE
      `;
      if (rows.length === 0) {
        throw new NotFoundException('Hotel no encontrado');
      }

      const countInTransaction = await tx.hotelPhoto.count({ where: { hotelId } });
      if (countInTransaction >= MAX_PHOTOS_PER_HOTEL) {
        throw new ConflictException(
          `El hotel ya tiene el máximo de ${MAX_PHOTOS_PER_HOTEL} fotografías`,
        );
      }

      const duplicate = await tx.hotelPhoto.findUnique({
        where: { publicId: dto.publicId },
        select: { id: true },
      });
      if (duplicate) {
        throw new ConflictException('La fotografía ya está registrada');
      }

      let sortOrder = dto.sortOrder;
      if (sortOrder === undefined) {
        const lastPhoto = await tx.hotelPhoto.findFirst({
          where: { hotelId },
          orderBy: { sortOrder: 'desc' },
          select: { sortOrder: true },
        });
        sortOrder = lastPhoto ? lastPhoto.sortOrder + 1 : 0;
      }

      const isPrimary = dto.isPrimary ?? false;
      if (isPrimary) {
        await tx.hotelPhoto.updateMany({
          where: { hotelId, isPrimary: true },
          data: { isPrimary: false },
        });
      }

      return tx.hotelPhoto.create({
        data: {
          hotelId,
          publicId: dto.publicId,
          url: image.secureUrl || dto.url,
          altText: altText.length > 0 ? altText : null,
          sortOrder,
          isPrimary,
        },
      });
    });

    return toPhotoResponse(photo);
  }

  async update(
    hotelId: string,
    photoId: string,
    dto: UpdatePhotoDto,
  ): Promise<HotelPhotoResponseDto> {
    const existing = await this.prisma.hotelPhoto.findFirst({
      where: { id: photoId, hotelId },
    });

    if (!existing) {
      throw new NotFoundException('Fotografía no encontrada');
    }

    const data: { altText?: string | null; sortOrder?: number } = {};

    if (dto.altText !== undefined) {
      const altText = dto.altText?.trim() ?? '';
      data.altText = altText.length > 0 ? altText : null;
    }
    if (dto.sortOrder !== undefined) {
      data.sortOrder = dto.sortOrder;
    }

    if (Object.keys(data).length === 0) {
      return toPhotoResponse(existing);
    }

    const photo = await this.prisma.hotelPhoto.update({
      where: { id: photoId },
      data,
    });

    return toPhotoResponse(photo);
  }

  /**
   * Marca una foto como principal. El lock sobre el hotel serializa cambios
   * concurrentes y la transacción desmarca la principal anterior antes de marcar.
   */
  async setPrimary(hotelId: string, photoId: string): Promise<HotelPhotoResponseDto> {
    const photo = await this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM "hotels" WHERE id = ${hotelId}::uuid FOR UPDATE
      `;
      if (rows.length === 0) {
        throw new NotFoundException('Hotel no encontrado');
      }

      const existing = await tx.hotelPhoto.findFirst({
        where: { id: photoId, hotelId },
      });
      if (!existing) {
        throw new NotFoundException('Fotografía no encontrada');
      }

      await tx.hotelPhoto.updateMany({
        where: { hotelId, isPrimary: true },
        data: { isPrimary: false },
      });

      return tx.hotelPhoto.update({
        where: { id: photoId },
        data: { isPrimary: true },
      });
    });

    return toPhotoResponse(photo);
  }

  /** Elimina la foto de Cloudinary y, si tiene éxito, su registro en la base. */
  async remove(hotelId: string, photoId: string): Promise<void> {
    const existing = await this.prisma.hotelPhoto.findFirst({
      where: { id: photoId, hotelId },
    });

    if (!existing) {
      throw new NotFoundException('Fotografía no encontrada');
    }

    await this.cloudinary.deleteImage(existing.publicId);
    await this.prisma.hotelPhoto.delete({ where: { id: photoId } });
  }
}
