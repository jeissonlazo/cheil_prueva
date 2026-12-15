import { HttpErrorResponse, HttpResponse } from '@angular/common/http';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from '@spartan-ng/brain/sonner';
import type {
  CloudinaryUploadResponse,
  HotelPhoto,
  UploadSignature,
} from '../../models/hotel-photo.model';
import { HotelPhotosService } from '../../services/hotel-photos.service';
import { HotelPhotoManagerComponent } from './hotel-photo-manager.component';

vi.mock('@spartan-ng/brain/sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const hotelId = '11111111-1111-4111-8111-111111111111';

function makePhoto(overrides: Partial<HotelPhoto> = {}): HotelPhoto {
  return {
    id: '22222222-2222-4222-8222-222222222222',
    url: 'https://res.cloudinary.com/demo/image/upload/nts-hotels/hotel/foto-1.png',
    altText: 'Fachada',
    isPrimary: false,
    sortOrder: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

const signature: UploadSignature = {
  cloudName: 'demo',
  apiKey: 'demo-key',
  folder: `nts-hotels/${hotelId}`,
  timestamp: 1700000000,
  signature: 'firma',
  uploadUrl: 'https://api.cloudinary.com/v1_1/demo/image/upload',
  maxFileSizeMb: 5,
  maxFileSizeBytes: 5 * 1024 * 1024,
  allowedFormats: ['jpg', 'jpeg', 'png', 'webp'],
  allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
};

interface ManagerTestApi {
  addFiles(files: File[]): void;
  uploadPending(): Promise<void>;
  setPrimary(photo: HotelPhoto): void;
  deletePhoto(photo: HotelPhoto): void;
  movePhoto(photo: HotelPhoto, direction: -1 | 1): void;
}

describe('HotelPhotoManagerComponent', () => {
  let photosServiceMock: {
    list: ReturnType<typeof vi.fn>;
    getUploadSignature: ReturnType<typeof vi.fn>;
    register: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    setPrimary: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
    uploadImage: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    photosServiceMock = {
      list: vi.fn(),
      getUploadSignature: vi.fn(),
      register: vi.fn(),
      update: vi.fn(),
      setPrimary: vi.fn(),
      delete: vi.fn(),
      uploadImage: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [HotelPhotoManagerComponent],
      providers: [{ provide: HotelPhotosService, useValue: photosServiceMock }],
    }).compileComponents();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  function createComponent(): ComponentFixture<HotelPhotoManagerComponent> {
    const fixture = TestBed.createComponent(HotelPhotoManagerComponent);
    fixture.componentRef.setInput('hotelId', hotelId);
    fixture.detectChanges();
    fixture.detectChanges();
    return fixture;
  }

  it('carga las fotografías y las muestra ordenadas por sortOrder', () => {
    const second = makePhoto({
      id: 'photo-b',
      url: 'https://res.cloudinary.com/demo/image/upload/b.png',
      sortOrder: 1,
      isPrimary: true,
    });
    const first = makePhoto({
      id: 'photo-a',
      url: 'https://res.cloudinary.com/demo/image/upload/a.png',
      sortOrder: 0,
    });
    photosServiceMock.list.mockReturnValue(of([second, first]));

    const fixture = createComponent();

    expect(photosServiceMock.list).toHaveBeenCalledWith(hotelId);
    const images = Array.from(
      fixture.nativeElement.querySelectorAll('img.hotel-photo-manager__image'),
    ) as HTMLImageElement[];
    expect(images.map((image) => image.getAttribute('src'))).toEqual([first.url, second.url]);
    expect(fixture.nativeElement.textContent as string).toContain('Principal');
    expect(fixture.nativeElement.textContent as string).toContain('2 / 10');
  });

  it('muestra el estado vacío cuando el hotel no tiene fotos', () => {
    photosServiceMock.list.mockReturnValue(of([]));

    const fixture = createComponent();

    expect(fixture.nativeElement.textContent as string).toContain('Sin fotografías');
  });

  it('valida formato y tamaño al seleccionar archivos', () => {
    photosServiceMock.list.mockReturnValue(of([]));
    const fixture = createComponent();
    const api = fixture.componentInstance as unknown as ManagerTestApi;

    const invalidType = new File(['x'], 'documento.txt', { type: 'text/plain' });
    const tooLarge = new File(['x'], 'grande.png', { type: 'image/png' });
    Object.defineProperty(tooLarge, 'size', { value: 6 * 1024 * 1024 });
    const valid = new File(['x'], 'valida.png', { type: 'image/png' });

    api.addFiles([invalidType, tooLarge, valid]);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Formato no permitido. Usa JPEG, PNG o WebP.');
    expect(text).toContain('La imagen no puede superar 5 MB.');
    expect(text).toContain('valida.png');
    expect(photosServiceMock.getUploadSignature).not.toHaveBeenCalled();
  });

  it('limita a 10 fotografías por hotel', () => {
    const photos = Array.from({ length: 10 }, (_, index) =>
      makePhoto({ id: `photo-${index}`, sortOrder: index }),
    );
    photosServiceMock.list.mockReturnValue(of(photos));
    const fixture = createComponent();
    const api = fixture.componentInstance as unknown as ManagerTestApi;

    expect(fixture.nativeElement.textContent as string).toContain(
      'Has alcanzado el límite de 10 fotografías.',
    );

    api.addFiles([new File(['x'], 'extra.png', { type: 'image/png' })]);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent as string).toContain(
      'Máximo 10 fotografías por hotel.',
    );
  });

  it('sube la imagen a Cloudinary, la registra y la muestra', async () => {
    photosServiceMock.list.mockReturnValue(of([]));
    photosServiceMock.getUploadSignature.mockReturnValue(of(signature));
    const uploadBody: CloudinaryUploadResponse = {
      public_id: `nts-hotels/${hotelId}/foto`,
      secure_url: 'https://res.cloudinary.com/demo/image/upload/foto.png',
      format: 'png',
      bytes: 1024,
    };
    photosServiceMock.uploadImage.mockReturnValue(
      of(new HttpResponse<CloudinaryUploadResponse>({ body: uploadBody })),
    );
    const created = makePhoto({
      id: 'photo-created',
      url: uploadBody.secure_url,
      altText: null,
      isPrimary: true,
    });
    photosServiceMock.register.mockReturnValue(of(created));

    const fixture = createComponent();
    const api = fixture.componentInstance as unknown as ManagerTestApi;
    api.addFiles([new File(['x'], 'foto.png', { type: 'image/png' })]);
    fixture.detectChanges();

    await api.uploadPending();
    fixture.detectChanges();

    expect(photosServiceMock.getUploadSignature).toHaveBeenCalledWith(hotelId);
    expect(photosServiceMock.uploadImage).toHaveBeenCalledTimes(1);
    const [uploadUrl, formData] = photosServiceMock.uploadImage.mock.calls[0] as [
      string,
      FormData,
    ];
    expect(uploadUrl).toBe(signature.uploadUrl);
    expect(formData.get('api_key')).toBe('demo-key');
    expect(formData.get('timestamp')).toBe('1700000000');
    expect(formData.get('signature')).toBe('firma');
    expect(formData.get('folder')).toBe(signature.folder);
    expect(formData.get('file')).toBeInstanceOf(File);

    expect(photosServiceMock.register).toHaveBeenCalledWith(hotelId, {
      publicId: uploadBody.public_id,
      url: uploadBody.secure_url,
      altText: null,
      isPrimary: true,
    });
    expect(toast.success).toHaveBeenCalledWith('Fotografía subida correctamente');
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Principal');
    expect(text).toContain('1 / 10');
  });

  it('muestra un error si falla la subida a Cloudinary sin borrar la selección', async () => {
    photosServiceMock.list.mockReturnValue(of([]));
    photosServiceMock.getUploadSignature.mockReturnValue(of(signature));
    photosServiceMock.uploadImage.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 401,
            statusText: 'Unauthorized',
            error: { error: { message: 'cloud_name mismatch' } },
          }),
      ),
    );

    const fixture = createComponent();
    const api = fixture.componentInstance as unknown as ManagerTestApi;
    api.addFiles([new File(['x'], 'foto.png', { type: 'image/png' })]);
    fixture.detectChanges();

    await api.uploadPending();
    fixture.detectChanges();

    expect(photosServiceMock.register).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent as string).toContain(
      'No se pudo subir la imagen a Cloudinary.',
    );
    expect(fixture.nativeElement.querySelector('.hotel-photo-manager__pending')).not.toBeNull();
  });

  it('marca una fotografía como principal', () => {
    const photo = makePhoto();
    photosServiceMock.list.mockReturnValue(of([photo]));
    photosServiceMock.setPrimary.mockReturnValue(of({ ...photo, isPrimary: true }));
    const fixture = createComponent();
    const api = fixture.componentInstance as unknown as ManagerTestApi;

    api.setPrimary(photo);
    fixture.detectChanges();

    expect(photosServiceMock.setPrimary).toHaveBeenCalledWith(hotelId, photo.id);
    expect(photosServiceMock.list).toHaveBeenCalledTimes(2);
    expect(toast.success).toHaveBeenCalledWith('Fotografía principal actualizada');
  });

  it('elimina una fotografía tras confirmar', () => {
    const photo = makePhoto();
    photosServiceMock.list.mockReturnValue(of([photo]));
    photosServiceMock.delete.mockReturnValue(of(undefined));
    const fixture = createComponent();
    const api = fixture.componentInstance as unknown as ManagerTestApi;

    api.deletePhoto(photo);
    fixture.detectChanges();

    expect(photosServiceMock.delete).toHaveBeenCalledWith(hotelId, photo.id);
    expect(toast.success).toHaveBeenCalledWith('Fotografía eliminada');
    expect(fixture.nativeElement.querySelector('.hotel-photo-manager__photo')).toBeNull();
  });

  it('reordena las fotografías actualizando su sortOrder', () => {
    const first = makePhoto({ id: 'photo-a', sortOrder: 0 });
    const second = makePhoto({ id: 'photo-b', sortOrder: 1 });
    photosServiceMock.list.mockReturnValue(of([first, second]));
    photosServiceMock.update.mockImplementation((_hotelId: string, photoId: string, payload: { sortOrder: number }) =>
      of(makePhoto({ id: photoId, sortOrder: payload.sortOrder })),
    );
    const fixture = createComponent();
    const api = fixture.componentInstance as unknown as ManagerTestApi;

    api.movePhoto(second, -1);
    fixture.detectChanges();

    expect(photosServiceMock.update).toHaveBeenCalledWith(hotelId, 'photo-b', { sortOrder: 0 });
    expect(photosServiceMock.update).toHaveBeenCalledWith(hotelId, 'photo-a', { sortOrder: 1 });
  });

  it('muestra error de carga y permite reintentar', () => {
    photosServiceMock.list.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 500,
            statusText: 'Server Error',
            error: { message: 'Error interno del servidor' },
          }),
      ),
    );
    photosServiceMock.list.mockReturnValueOnce(of([makePhoto()]));

    const fixture = createComponent();
    expect(fixture.nativeElement.textContent as string).toContain(
      'No se pudieron cargar las fotografías',
    );

    const retryButton = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    retryButton.click();
    fixture.detectChanges();
    fixture.detectChanges();

    expect(photosServiceMock.list).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.textContent as string).toContain('Principal');
  });
});
