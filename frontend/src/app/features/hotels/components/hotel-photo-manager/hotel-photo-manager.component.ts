import { HttpEventType, HttpResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter, finalize, firstValueFrom, forkJoin, map, tap } from 'rxjs';
import { BrnDialogClose } from '@spartan-ng/brain/dialog';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmAlertDialogImports } from '@spartan-ng/helm/alert-dialog';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmSpinnerImports } from '@spartan-ng/helm/spinner';
import { getApiErrorMessage } from '../../../../shared/utils/api-error.util';
import {
  ALLOWED_PHOTO_MIME_TYPES,
  MAX_PHOTOS_PER_HOTEL,
  MAX_PHOTO_SIZE_MB,
  type CloudinaryUploadResponse,
  type HotelPhoto,
  type UploadSignature,
} from '../../models/hotel-photo.model';
import { HotelPhotosService } from '../../services/hotel-photos.service';

type PendingStatus = 'pending' | 'uploading' | 'error' | 'invalid';

interface PendingPhoto {
  id: number;
  file: File;
  previewUrl: string;
  status: PendingStatus;
  progress: number;
  error: string | null;
}

function sortPhotos(photos: HotelPhoto[]): HotelPhoto[] {
  return [...photos].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt),
  );
}

class PhotoUploadError extends Error {}

@Component({
  selector: 'app-hotel-photo-manager',
  imports: [
    BrnDialogClose,
    HlmAlertImports,
    HlmAlertDialogImports,
    HlmBadgeImports,
    HlmButtonImports,
    HlmCardImports,
    HlmEmptyImports,
    HlmSkeletonImports,
    HlmSpinnerImports,
  ],
  templateUrl: './hotel-photo-manager.component.html',
  styleUrl: './hotel-photo-manager.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HotelPhotoManagerComponent implements OnInit {
  private readonly photosService = inject(HotelPhotosService);
  private readonly destroyRef = inject(DestroyRef);

  readonly hotelId = input.required<string>();

  protected readonly maxPhotos = MAX_PHOTOS_PER_HOTEL;
  protected readonly maxSizeMb = MAX_PHOTO_SIZE_MB;

  protected readonly photos = signal<HotelPhoto[]>([]);
  protected readonly loading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly pending = signal<PendingPhoto[]>([]);
  protected readonly isDragging = signal(false);
  protected readonly busyPhotoId = signal<string | null>(null);
  protected readonly reordering = signal(false);

  private nextPendingId = 0;

  protected readonly uploading = computed(() =>
    this.pending().some((item) => item.status === 'uploading'),
  );

  protected readonly pendingUploadable = computed(() =>
    this.pending().filter((item) => item.status === 'pending' || item.status === 'error'),
  );

  private readonly activePendingCount = computed(
    () => this.pending().filter((item) => item.status !== 'invalid').length,
  );

  protected readonly remainingSlots = computed(() =>
    Math.max(0, MAX_PHOTOS_PER_HOTEL - this.photos().length - this.activePendingCount()),
  );

  protected readonly canUpload = computed(
    () => !this.uploading() && this.pendingUploadable().length > 0,
  );

  protected readonly canSelectFiles = computed(
    () => this.photos().length + this.activePendingCount() < MAX_PHOTOS_PER_HOTEL,
  );

  constructor() {
    this.destroyRef.onDestroy(() => {
      for (const item of this.pending()) {
        URL.revokeObjectURL(item.previewUrl);
      }
    });
  }

  ngOnInit(): void {
    this.loadPhotos();
  }

  protected reload(): void {
    this.loadPhotos();
  }

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    if (this.canSelectFiles()) {
      this.isDragging.set(true);
    }
  }

  protected onDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.isDragging.set(false);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDragging.set(false);
    const files = event.dataTransfer?.files;
    if (files) {
      this.addFiles(Array.from(files));
    }
  }

  protected onFileInputChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = input.files ? Array.from(input.files) : [];
    input.value = '';
    this.addFiles(files);
  }

  protected addFiles(files: File[]): void {
    if (files.length === 0) {
      return;
    }

    const allowedMimeTypes: readonly string[] = ALLOWED_PHOTO_MIME_TYPES;
    const maxBytes = MAX_PHOTO_SIZE_MB * 1024 * 1024;
    let availableSlots = this.remainingSlots();
    const added: PendingPhoto[] = [];

    for (const file of files) {
      const id = ++this.nextPendingId;
      let error: string | null = null;

      if (!allowedMimeTypes.includes(file.type)) {
        error = 'Formato no permitido. Usa JPEG, PNG o WebP.';
      } else if (file.size > maxBytes) {
        error = `La imagen no puede superar ${MAX_PHOTO_SIZE_MB} MB.`;
      } else if (availableSlots <= 0) {
        error = `Máximo ${MAX_PHOTOS_PER_HOTEL} fotografías por hotel.`;
      } else {
        availableSlots -= 1;
      }

      added.push({
        id,
        file,
        previewUrl: URL.createObjectURL(file),
        status: error ? 'invalid' : 'pending',
        progress: 0,
        error,
      });
    }

    this.pending.update((items) => [...items, ...added]);
  }

  protected removePending(id: number): void {
    const item = this.pending().find((entry) => entry.id === id);
    if (!item) {
      return;
    }
    URL.revokeObjectURL(item.previewUrl);
    this.pending.update((items) => items.filter((entry) => entry.id !== id));
  }

  protected async uploadPending(): Promise<void> {
    if (this.uploading()) {
      return;
    }

    const items = this.pendingUploadable();
    for (const item of items) {
      await this.uploadItem(item);
    }
  }

  private async uploadItem(item: PendingPhoto): Promise<void> {
    if (this.remainingSlots() <= 0) {
      this.setPendingState(item.id, {
        status: 'invalid',
        error: `Máximo ${MAX_PHOTOS_PER_HOTEL} fotografías por hotel.`,
      });
      return;
    }

    this.setPendingState(item.id, { status: 'uploading', progress: 0, error: null });

    try {
      let signature: UploadSignature;
      try {
        signature = await firstValueFrom(this.photosService.getUploadSignature(this.hotelId()));
      } catch (error) {
        throw new PhotoUploadError(
          getApiErrorMessage(error, 'No se pudo obtener la firma de subida.'),
        );
      }

      const formData = new FormData();
      formData.append('file', item.file);
      formData.append('api_key', signature.apiKey);
      formData.append('timestamp', String(signature.timestamp));
      formData.append('signature', signature.signature);
      formData.append('folder', signature.folder);

      let uploaded: CloudinaryUploadResponse | null;
      try {
        uploaded = await firstValueFrom(
          this.photosService.uploadImage(signature.uploadUrl, formData).pipe(
            tap((event) => {
              if (event.type === HttpEventType.UploadProgress && event.total) {
                this.setPendingState(item.id, {
                  progress: Math.min(99, Math.round((event.loaded / event.total) * 100)),
                });
              }
            }),
            filter(
              (event): event is HttpResponse<CloudinaryUploadResponse> =>
                event.type === HttpEventType.Response,
            ),
            map((event) => event.body),
          ),
        );
      } catch {
        throw new PhotoUploadError(
          'No se pudo subir la imagen a Cloudinary. Verifica tus credenciales e inténtalo de nuevo.',
        );
      }

      if (!uploaded?.public_id || !uploaded.secure_url) {
        throw new PhotoUploadError('Cloudinary no devolvió los datos de la imagen.');
      }

      let created: HotelPhoto;
      try {
        created = await firstValueFrom(
          this.photosService.register(this.hotelId(), {
            publicId: uploaded.public_id,
            url: uploaded.secure_url,
            altText: null,
            isPrimary: this.photos().length === 0,
          }),
        );
      } catch (error) {
        throw new PhotoUploadError(
          getApiErrorMessage(error, 'No se pudo registrar la fotografía.'),
        );
      }

      this.setPendingState(item.id, { progress: 100 });
      this.photos.update((photos) => sortPhotos([...photos, created]));
      URL.revokeObjectURL(item.previewUrl);
      this.pending.update((items) => items.filter((entry) => entry.id !== item.id));
      toast.success('Fotografía subida correctamente');
    } catch (error) {
      const message =
        error instanceof PhotoUploadError
          ? error.message
          : 'No se pudo subir la imagen. Inténtalo de nuevo.';
      this.setPendingState(item.id, { status: 'error', progress: 0, error: message });
      toast.error(message);
    }
  }

  protected setPrimary(photo: HotelPhoto): void {
    if (this.busyPhotoId()) {
      return;
    }

    this.busyPhotoId.set(photo.id);

    this.photosService
      .setPrimary(this.hotelId(), photo.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busyPhotoId.set(null)),
      )
      .subscribe({
        next: () => {
          toast.success('Fotografía principal actualizada');
          this.loadPhotos(false);
        },
        error: (error: unknown) => {
          toast.error(
            getApiErrorMessage(error, 'No se pudo marcar la fotografía como principal.'),
          );
        },
      });
  }

  protected deletePhoto(photo: HotelPhoto): void {
    this.photosService
      .delete(this.hotelId(), photo.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          toast.success('Fotografía eliminada');
          this.photos.update((photos) => photos.filter((entry) => entry.id !== photo.id));
        },
        error: (error: unknown) => {
          toast.error(getApiErrorMessage(error, 'No se pudo eliminar la fotografía.'));
        },
      });
  }

  protected movePhoto(photo: HotelPhoto, direction: -1 | 1): void {
    if (this.reordering()) {
      return;
    }

    const current = this.photos();
    const index = current.findIndex((entry) => entry.id === photo.id);
    const targetIndex = index + direction;

    if (index === -1 || targetIndex < 0 || targetIndex >= current.length) {
      return;
    }

    const reordered = [...current];
    const currentPhoto = reordered[index];
    const targetPhoto = reordered[targetIndex];
    if (!currentPhoto || !targetPhoto) {
      return;
    }
    reordered[index] = targetPhoto;
    reordered[targetIndex] = currentPhoto;

    const normalized = reordered.map((entry, order) => ({ ...entry, sortOrder: order }));
    const previousOrder = new Map(current.map((entry) => [entry.id, entry.sortOrder]));
    const updates = normalized.filter(
      (entry) => previousOrder.get(entry.id) !== entry.sortOrder,
    );

    if (updates.length === 0) {
      return;
    }

    this.reordering.set(true);

    forkJoin(
      updates.map((entry) =>
        this.photosService.update(this.hotelId(), entry.id, { sortOrder: entry.sortOrder }),
      ),
    )
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.reordering.set(false)),
      )
      .subscribe({
        next: () => {
          this.photos.set(sortPhotos(normalized));
        },
        error: (error: unknown) => {
          toast.error(getApiErrorMessage(error, 'No se pudo reordenar las fotografías.'));
          this.loadPhotos(false);
        },
      });
  }

  private setPendingState(
    id: number,
    changes: Partial<Pick<PendingPhoto, 'status' | 'progress' | 'error'>>,
  ): void {
    this.pending.update((items) =>
      items.map((item) => (item.id === id ? { ...item, ...changes } : item)),
    );
  }

  private loadPhotos(showLoading = true): void {
    if (showLoading) {
      this.loading.set(true);
    }
    this.errorMessage.set(null);

    this.photosService
      .list(this.hotelId())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (photos) => {
          this.photos.set(sortPhotos(photos));
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.errorMessage.set(
            getApiErrorMessage(error, 'No se pudieron cargar las fotografías.'),
          );
          this.loading.set(false);
        },
      });
  }
}
