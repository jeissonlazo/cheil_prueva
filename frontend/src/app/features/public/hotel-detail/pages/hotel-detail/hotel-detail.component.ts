import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { finalize, forkJoin } from 'rxjs';
import { getApiErrorMessage } from '../../../../../shared/utils/api-error.util';
import { parseApiDate } from '../../../../../shared/utils/date.util';
import type { HotelPhoto } from '../../../../hotels/models/hotel-photo.model';
import type { Hotel } from '../../../../hotels/models/hotel.model';
import type { RoomAvailabilityQuery } from '../../../../hotels/models/room-availability.model';
import type { RoomType } from '../../../../hotels/models/room-type.model';
import { HotelPhotosService } from '../../../../hotels/services/hotel-photos.service';
import { HotelsService } from '../../../../hotels/services/hotels.service';
import { RoomsService } from '../../../../hotels/services/rooms.service';
import { AvailabilitySearchComponent } from '../../components/availability-search/availability-search.component';
import { HotelGalleryComponent } from '../../components/hotel-gallery/hotel-gallery.component';
import { HotelInformationComponent } from '../../components/hotel-information/hotel-information.component';
import { HotelReviewsComponent } from '../../components/hotel-reviews/hotel-reviews.component';
import { RoomTypeListComponent } from '../../components/room-type-list/room-type-list.component';

@Component({
  selector: 'app-hotel-detail',
  imports: [
    RouterLink,
    HlmAlertImports,
    HlmButtonImports,
    HlmEmptyImports,
    HlmSkeletonImports,
    HotelGalleryComponent,
    HotelInformationComponent,
    HotelReviewsComponent,
    RoomTypeListComponent,
    AvailabilitySearchComponent,
  ],
  templateUrl: './hotel-detail.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HotelDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly title = inject(Title);
  private readonly hotelsService = inject(HotelsService);
  private readonly hotelPhotosService = inject(HotelPhotosService);
  private readonly roomsService = inject(RoomsService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly loading = signal(true);
  protected readonly notFound = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly hotel = signal<Hotel | null>(null);
  protected readonly photos = signal<HotelPhoto[]>([]);
  protected readonly roomTypes = signal<RoomType[]>([]);
  protected readonly initialAvailabilityQuery = signal<RoomAvailabilityQuery | null>(null);

  ngOnInit(): void {
    this.readAvailabilityQuery();
    const hotelId = this.route.snapshot.paramMap.get('id');

    if (!hotelId) {
      this.markNotFound();
      return;
    }

    this.load(hotelId);
  }

  protected reload(): void {
    const hotelId = this.hotel()?.id ?? this.route.snapshot.paramMap.get('id');

    if (!hotelId) {
      this.markNotFound();
      return;
    }

    this.load(hotelId);
  }

  /** Refresca solo los agregados del hotel tras crear/editar/eliminar una reseña. */
  protected refreshHotel(): void {
    const hotelId = this.hotel()?.id;
    if (!hotelId) {
      return;
    }

    this.hotelsService
      .getById(hotelId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (hotel) => {
          if (hotel.status === 'ACTIVE') {
            this.hotel.set(hotel);
          }
        },
        error: () => {
          // La sección de reseñas conserva su propio mensaje de error.
        },
      });
  }

  private load(hotelId: string): void {
    this.loading.set(true);
    this.notFound.set(false);
    this.errorMessage.set(null);

    forkJoin({
      hotel: this.hotelsService.getById(hotelId),
      photos: this.hotelPhotosService.list(hotelId),
      roomTypes: this.roomsService.listRoomTypes(hotelId),
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: ({ hotel, photos, roomTypes }) => {
          if (hotel.status !== 'ACTIVE') {
            this.markNotFound();
            return;
          }

          this.hotel.set(hotel);
          this.photos.set(photos);
          this.roomTypes.set(roomTypes.filter((type) => type.status === 'ACTIVE'));
          this.title.setTitle(`${hotel.name} · NTS Hoteles`);
        },
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 404) {
            this.markNotFound();
            return;
          }

          this.errorMessage.set(
            getApiErrorMessage(error, 'No se pudo cargar el hotel.'),
          );
        },
      });
  }

  private markNotFound(): void {
    this.loading.set(false);
    this.hotel.set(null);
    this.photos.set([]);
    this.roomTypes.set([]);
    this.notFound.set(true);
    this.title.setTitle('Hotel no encontrado · NTS Hoteles');
  }

  private readAvailabilityQuery(): void {
    const params = this.route.snapshot.queryParamMap;
    const checkIn = params.get('checkIn');
    const checkOut = params.get('checkOut');
    const guests = Number(params.get('guests'));
    const rooms = Number(params.get('rooms') ?? '1');

    if (!checkIn || !checkOut) {
      return;
    }

    const checkInDate = parseApiDate(checkIn);
    const checkOutDate = parseApiDate(checkOut);
    if (
      !checkInDate ||
      !checkOutDate ||
      checkOutDate.getTime() <= checkInDate.getTime() ||
      !Number.isInteger(guests) ||
      guests < 1 ||
      !Number.isInteger(rooms) ||
      rooms < 1
    ) {
      return;
    }

    this.initialAvailabilityQuery.set({ checkIn, checkOut, guests, rooms });
  }
}
