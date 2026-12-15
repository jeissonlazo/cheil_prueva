import type { HotelPhoto } from '../../../generated/prisma/client.js';

/** Representación pública de una fotografía. */
export interface HotelPhotoResponseDto {
  id: string;
  url: string;
  altText: string | null;
  isPrimary: boolean;
  sortOrder: number;
  createdAt: Date;
}

/** Firma temporal + parámetros para subir directamente a Cloudinary. */
export interface UploadSignatureResponseDto {
  cloudName: string;
  apiKey: string;
  folder: string;
  timestamp: number;
  signature: string;
  uploadUrl: string;
  maxFileSizeMb: number;
  maxFileSizeBytes: number;
  allowedFormats: string[];
  allowedMimeTypes: string[];
}

export function toPhotoResponse(photo: HotelPhoto): HotelPhotoResponseDto {
  return {
    id: photo.id,
    url: photo.url,
    altText: photo.altText,
    isPrimary: photo.isPrimary,
    sortOrder: photo.sortOrder,
    createdAt: photo.createdAt,
  };
}
