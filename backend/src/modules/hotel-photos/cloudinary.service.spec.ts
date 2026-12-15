import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CloudinaryService } from './cloudinary.service.js';

function makeConfig(overrides: Record<string, string | undefined> = {}): ConfigService {
  const values: Record<string, string | undefined> = {
    CLOUDINARY_CLOUD_NAME: 'demo-cloud',
    CLOUDINARY_API_KEY: 'demo-key',
    CLOUDINARY_API_SECRET: 'demo-secret',
    CLOUDINARY_FOLDER: 'nts-hotels',
    IMAGE_UPLOAD_MAX_FILE_SIZE_MB: '5',
    IMAGE_UPLOAD_ALLOWED_MIME_TYPES: 'image/jpeg,image/png,image/webp',
    ...overrides,
  };

  return {
    get: vi.fn((key: string, defaultValue?: string) => values[key] ?? defaultValue),
  } as unknown as ConfigService;
}

describe('CloudinaryService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('firma folder y timestamp sin exponer el secreto', () => {
    const service = new CloudinaryService(makeConfig());
    const signature = service.getUploadSignature('hotel-1');

    expect(signature.cloudName).toBe('demo-cloud');
    expect(signature.apiKey).toBe('demo-key');
    expect(signature.folder).toBe('nts-hotels/hotel-1');
    expect(signature.timestamp).toBeGreaterThan(0);

    const expected = cloudinary.utils.api_sign_request(
      { folder: signature.folder, timestamp: signature.timestamp },
      'demo-secret',
    );
    expect(signature.signature).toBe(expected);
    expect(Object.keys(signature)).not.toContain('apiSecret');
  });

  it('expone los límites configurados', () => {
    const service = new CloudinaryService(
      makeConfig({ IMAGE_UPLOAD_MAX_FILE_SIZE_MB: '3' }),
    );

    expect(service.maxSizeMb).toBe(3);
    expect(service.maxFileSizeBytes).toBe(3 * 1024 * 1024);
    expect(service.mimeTypes).toEqual(['image/jpeg', 'image/png', 'image/webp']);
    expect(service.allowedFormats).toEqual(['jpg', 'jpeg', 'png', 'webp']);
  });

  it('falla al construirse si faltan credenciales', () => {
    expect(() => new CloudinaryService(makeConfig({ CLOUDINARY_API_SECRET: '' }))).toThrow(
      'Configuración de Cloudinary incompleta',
    );
  });

  it('consulta los metadatos reales de la imagen', async () => {
    const service = new CloudinaryService(makeConfig());
    vi.spyOn(cloudinary.api, 'resource').mockResolvedValue({
      public_id: 'nts-hotels/hotel-1/foto',
      format: 'png',
      bytes: 1234,
      secure_url: 'https://res.cloudinary.com/demo-cloud/image/upload/nts-hotels/hotel-1/foto.png',
    } as never);

    const info = await service.getImageInfo('nts-hotels/hotel-1/foto');

    expect(info).toEqual({
      publicId: 'nts-hotels/hotel-1/foto',
      format: 'png',
      bytes: 1234,
      secureUrl:
        'https://res.cloudinary.com/demo-cloud/image/upload/nts-hotels/hotel-1/foto.png',
    });
    expect(cloudinary.api.resource).toHaveBeenCalledWith('nts-hotels/hotel-1/foto', {
      resource_type: 'image',
    });
  });

  it('mapea 404 de Cloudinary a BadRequest', async () => {
    const service = new CloudinaryService(makeConfig());
    vi.spyOn(cloudinary.api, 'resource').mockRejectedValue({
      error: { message: 'Resource not found', http_code: 404 },
    });

    await expect(service.getImageInfo('no-existe')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('mapea errores de Cloudinary a ServiceUnavailable', async () => {
    const service = new CloudinaryService(makeConfig());
    vi.spyOn(cloudinary.api, 'resource').mockRejectedValue({
      error: { message: 'Invalid credentials', http_code: 401 },
    });

    await expect(service.getImageInfo('foto')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('elimina la imagen de Cloudinary', async () => {
    const service = new CloudinaryService(makeConfig());
    vi.spyOn(cloudinary.uploader, 'destroy').mockResolvedValue({ result: 'ok' } as never);

    await service.deleteImage('nts-hotels/hotel-1/foto');

    expect(cloudinary.uploader.destroy).toHaveBeenCalledWith('nts-hotels/hotel-1/foto', {
      resource_type: 'image',
    });
  });

  it('trata "not found" como éxito al eliminar', async () => {
    const service = new CloudinaryService(makeConfig());
    vi.spyOn(cloudinary.uploader, 'destroy').mockResolvedValue({ result: 'not found' } as never);

    await expect(service.deleteImage('no-existe')).resolves.toBeUndefined();
  });
});
