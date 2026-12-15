export const MAX_PHOTOS_PER_HOTEL = 10;
export const MAX_PHOTO_SIZE_MB = 5;
export const ALLOWED_PHOTO_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export interface HotelPhoto {
  id: string;
  url: string;
  altText: string | null;
  isPrimary: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface UploadSignature {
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

export interface RegisterPhotoRequest {
  publicId: string;
  url: string;
  altText?: string | null;
  sortOrder?: number;
  isPrimary?: boolean;
}

export interface UpdatePhotoRequest {
  altText?: string | null;
  sortOrder?: number;
}

export interface CloudinaryUploadResponse {
  public_id: string;
  secure_url: string;
  bytes?: number;
  format?: string;
  width?: number;
  height?: number;
}
