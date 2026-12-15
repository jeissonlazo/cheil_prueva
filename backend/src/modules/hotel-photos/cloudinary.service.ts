import { BadRequestException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';

const DEFAULT_FOLDER = 'nts-hotels';
const DEFAULT_MAX_FILE_SIZE_MB = 5;
const DEFAULT_ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_FORMATS = ['jpg', 'jpeg', 'png', 'webp'];

export interface UploadSignatureData {
  cloudName: string;
  apiKey: string;
  folder: string;
  timestamp: number;
  signature: string;
}

export interface CloudinaryImageInfo {
  publicId: string;
  format: string;
  bytes: number;
  secureUrl: string;
}

interface CloudinaryErrorShape {
  error?: { message?: string; http_code?: number };
  message?: string;
}

function extractCloudinaryError(error: unknown): { message: string; httpCode?: number } {
  if (error && typeof error === 'object') {
    const record = error as CloudinaryErrorShape;
    if (record.error && typeof record.error === 'object') {
      return {
        message: record.error.message ?? 'Error de Cloudinary',
        httpCode: record.error.http_code,
      };
    }
    if (typeof record.message === 'string') {
      return { message: record.message };
    }
  }
  return { message: 'Error desconocido de Cloudinary' };
}

@Injectable()
export class CloudinaryService {
  private readonly logger = new Logger(CloudinaryService.name);
  private readonly cloudName: string;
  private readonly apiKey: string;
  private readonly apiSecret: string;
  private readonly folder: string;
  private readonly maxFileSizeMb: number;
  private readonly allowedMimeTypes: string[];

  constructor(configService: ConfigService) {
    this.cloudName = (configService.get<string>('CLOUDINARY_CLOUD_NAME') ?? '').trim();
    this.apiKey = (configService.get<string>('CLOUDINARY_API_KEY') ?? '').trim();
    this.apiSecret = (configService.get<string>('CLOUDINARY_API_SECRET') ?? '').trim();
    this.folder = (configService.get<string>('CLOUDINARY_FOLDER', DEFAULT_FOLDER) ?? DEFAULT_FOLDER)
      .trim()
      .replace(/\/+$/, '');

    const configuredMaxSize = Number(
      configService.get<string>(
        'IMAGE_UPLOAD_MAX_FILE_SIZE_MB',
        String(DEFAULT_MAX_FILE_SIZE_MB),
      ) ?? DEFAULT_MAX_FILE_SIZE_MB,
    );
    this.maxFileSizeMb =
      Number.isFinite(configuredMaxSize) && configuredMaxSize > 0
        ? configuredMaxSize
        : DEFAULT_MAX_FILE_SIZE_MB;

    const configuredMimeTypes = (
      configService.get<string>('IMAGE_UPLOAD_ALLOWED_MIME_TYPES') ?? ''
    )
      .split(',')
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean);
    this.allowedMimeTypes =
      configuredMimeTypes.length > 0 ? configuredMimeTypes : DEFAULT_ALLOWED_MIME_TYPES;

    if (!this.cloudName || !this.apiKey || !this.apiSecret) {
      throw new Error(
        'Configuración de Cloudinary incompleta: define CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY y CLOUDINARY_API_SECRET',
      );
    }

    cloudinary.config({
      cloud_name: this.cloudName,
      api_key: this.apiKey,
      api_secret: this.apiSecret,
      secure: true,
    });
  }

  get maxSizeMb(): number {
    return this.maxFileSizeMb;
  }

  get maxFileSizeBytes(): number {
    return this.maxFileSizeMb * 1024 * 1024;
  }

  get mimeTypes(): string[] {
    return this.allowedMimeTypes;
  }

  get allowedFormats(): string[] {
    return ALLOWED_FORMATS;
  }

  /** Carpeta de Cloudinary donde se suben las fotos de un hotel. */
  hotelFolder(hotelId: string): string {
    return this.folder ? `${this.folder}/${hotelId}` : hotelId;
  }

  /**
   * Firma temporal para subida directa desde el navegador.
   * Solo se firman `folder` y `timestamp`; el API Secret nunca sale del backend.
   */
  getUploadSignature(hotelId: string): UploadSignatureData {
    const folder = this.hotelFolder(hotelId);
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = cloudinary.utils.api_sign_request(
      { folder, timestamp },
      this.apiSecret,
    );

    return {
      cloudName: this.cloudName,
      apiKey: this.apiKey,
      folder,
      timestamp,
      signature,
    };
  }

  /** Consulta los metadatos reales de la imagen en Cloudinary (formato, peso, URL). */
  async getImageInfo(publicId: string): Promise<CloudinaryImageInfo> {
    try {
      const resource = await cloudinary.api.resource(publicId, { resource_type: 'image' });
      const record = resource as unknown as {
        public_id?: string;
        format?: string;
        bytes?: number;
        secure_url?: string;
      };

      if (!record.public_id || !record.secure_url) {
        throw new BadRequestException('La imagen no es válida en Cloudinary');
      }

      return {
        publicId: record.public_id,
        format: (record.format ?? '').toLowerCase(),
        bytes: Number(record.bytes ?? 0),
        secureUrl: record.secure_url,
      };
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      const info = extractCloudinaryError(error);
      this.logger.warn(`No se pudo verificar la imagen ${publicId}: ${info.message}`);
      if (info.httpCode === 404) {
        throw new BadRequestException('La imagen no existe en Cloudinary');
      }
      throw new ServiceUnavailableException('No se pudo verificar la imagen con Cloudinary');
    }
  }

  /** Elimina una imagen de Cloudinary. `not found` se considera éxito. */
  async deleteImage(publicId: string): Promise<void> {
    try {
      const result = await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
      const outcome = (result as unknown as { result?: string }).result;
      if (outcome !== 'ok' && outcome !== 'not found') {
        throw new ServiceUnavailableException('No se pudo eliminar la imagen de Cloudinary');
      }
    } catch (error) {
      if (error instanceof ServiceUnavailableException) {
        throw error;
      }
      const info = extractCloudinaryError(error);
      this.logger.warn(`No se pudo eliminar la imagen ${publicId}: ${info.message}`);
      throw new ServiceUnavailableException('No se pudo eliminar la imagen de Cloudinary');
    }
  }

  async deleteImages(publicIds: string[]): Promise<void> {
    for (const publicId of publicIds) {
      await this.deleteImage(publicId);
    }
  }
}
