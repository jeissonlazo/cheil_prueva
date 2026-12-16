import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideStar } from '@ng-icons/lucide';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { HlmSpinnerImports } from '@spartan-ng/helm/spinner';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import { finalize } from 'rxjs';
import { AuthStore } from '../../../../../core/auth/auth.store';
import { getApiErrorMessage } from '../../../../../shared/utils/api-error.util';
import { HotelRatingComponent } from '../../../../hotels/components/hotel-rating/hotel-rating.component';
import type { HotelReview, HotelReviewMine } from '../../../../hotels/models/hotel-review.model';
import type { Hotel } from '../../../../hotels/models/hotel.model';
import { HotelReviewsService } from '../../../../hotels/services/hotel-reviews.service';

type ReviewSortValue = 'recent' | 'rating_desc' | 'rating_asc';

const REVIEW_SORT_OPTIONS: ReadonlyArray<{ value: ReviewSortValue; label: string }> = [
  { value: 'recent', label: 'Más recientes' },
  { value: 'rating_desc', label: 'Mejor calificación' },
  { value: 'rating_asc', label: 'Menor calificación' },
];

const REVIEW_SORT_QUERY: Record<
  ReviewSortValue,
  { sortBy: 'createdAt' | 'rating'; sortOrder: 'asc' | 'desc' }
> = {
  recent: { sortBy: 'createdAt', sortOrder: 'desc' },
  rating_desc: { sortBy: 'rating', sortOrder: 'desc' },
  rating_asc: { sortBy: 'rating', sortOrder: 'asc' },
};

function isReviewSortValue(value: string | null | undefined): value is ReviewSortValue {
  return value === 'recent' || value === 'rating_desc' || value === 'rating_asc';
}

const reviewDateFormatter = new Intl.DateTimeFormat('es-CO', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

@Component({
  selector: 'app-hotel-reviews',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    NgIcon,
    HlmAlertImports,
    HlmButtonImports,
    HlmFieldImports,
    HlmNativeSelectImports,
    HlmSpinnerImports,
    HlmTextareaImports,
    HotelRatingComponent,
  ],
  providers: [provideIcons({ lucideStar })],
  templateUrl: './hotel-reviews.component.html',
  styleUrl: './hotel-reviews.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HotelReviewsComponent implements OnInit {
  private readonly authStore = inject(AuthStore);
  private readonly reviewsService = inject(HotelReviewsService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly hotel = input.required<Hotel>();
  readonly reviewChanged = output<void>();

  protected readonly authenticated = this.authStore.isAuthenticated;
  protected readonly loginReturnUrl = this.router.url;
  protected readonly stars = [1, 2, 3, 4, 5];
  protected readonly sortOptions = REVIEW_SORT_OPTIONS;
  protected readonly pageSize = 5;

  protected readonly reviews = signal<HotelReview[]>([]);
  protected readonly page = signal(1);
  protected readonly totalPages = signal(0);
  protected readonly totalItems = signal(0);
  protected readonly loading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly reviewSort = signal<ReviewSortValue>('recent');

  protected readonly myReview = signal<HotelReviewMine | null>(null);
  protected readonly loadingMine = signal(false);
  protected readonly saving = signal(false);
  protected readonly deleting = signal(false);
  protected readonly confirmingDelete = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly formSuccess = signal<string | null>(null);

  protected readonly hasReview = computed(() => this.myReview() !== null);

  protected readonly reviewForm = this.formBuilder.group({
    rating: this.formBuilder.control<number | null>(null, [
      Validators.required,
      Validators.min(1),
      Validators.max(5),
    ]),
    comment: ['', [Validators.maxLength(2000)]],
  });

  protected readonly selectedRating = toSignal(
    this.reviewForm.controls.rating.valueChanges,
    { initialValue: null },
  );

  private reviewsRequestSequence = 0;
  private mineRequestSequence = 0;

  ngOnInit(): void {
    this.loadReviews();
    if (this.authenticated()) {
      this.loadMyReview();
    }
  }

  protected selectRating(rating: number): void {
    this.reviewForm.controls.rating.setValue(rating);
    this.reviewForm.controls.rating.markAsTouched();
    this.formError.set(null);
    this.formSuccess.set(null);
  }

  protected onSortChange(value: string | null | undefined): void {
    if (!isReviewSortValue(value)) {
      return;
    }
    this.reviewSort.set(value);
    this.page.set(1);
    this.loadReviews();
  }

  protected onPageChange(page: number): void {
    if (page === this.page() || page < 1 || page > this.totalPages()) {
      return;
    }
    this.page.set(page);
    this.loadReviews();
  }

  protected onSubmit(): void {
    if (this.saving() || this.deleting()) {
      return;
    }

    this.formError.set(null);
    this.formSuccess.set(null);

    if (this.reviewForm.invalid) {
      this.reviewForm.markAllAsTouched();
      return;
    }

    const value = this.reviewForm.getRawValue();
    if (value.rating === null) {
      this.reviewForm.controls.rating.markAsTouched();
      return;
    }

    const comment = (value.comment ?? '').trim();
    const wasEditing = this.hasReview();
    this.saving.set(true);

    this.reviewsService
      .upsert(this.hotel().id, {
        rating: value.rating,
        comment: comment.length > 0 ? comment : null,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: () => {
          this.formSuccess.set(
            wasEditing
              ? 'Tu calificación se actualizó correctamente.'
              : '¡Gracias! Tu calificación se publicó correctamente.',
          );
          this.page.set(1);
          this.loadReviews();
          this.loadMyReview();
          this.reviewChanged.emit();
        },
        error: (error: unknown) => {
          this.formError.set(
            getApiErrorMessage(error, 'No se pudo guardar tu calificación.'),
          );
        },
      });
  }

  protected requestDelete(): void {
    this.confirmingDelete.set(true);
    this.formError.set(null);
    this.formSuccess.set(null);
  }

  protected cancelDelete(): void {
    this.confirmingDelete.set(false);
  }

  protected deleteReview(): void {
    if (this.deleting() || this.saving()) {
      return;
    }

    this.formError.set(null);
    this.formSuccess.set(null);
    this.deleting.set(true);

    this.reviewsService
      .deleteMine(this.hotel().id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.deleting.set(false);
          this.confirmingDelete.set(false);
        }),
      )
      .subscribe({
        next: () => {
          this.myReview.set(null);
          this.reviewForm.reset({ rating: null, comment: '' });
          this.formSuccess.set('Tu calificación se eliminó correctamente.');
          this.page.set(1);
          this.loadReviews();
          this.reviewChanged.emit();
        },
        error: (error: unknown) => {
          this.formError.set(
            getApiErrorMessage(error, 'No se pudo eliminar tu calificación.'),
          );
        },
      });
  }

  protected formatReviewDate(value: string): string {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : reviewDateFormatter.format(date);
  }

  protected loadReviews(): void {
    const requestId = ++this.reviewsRequestSequence;
    this.loading.set(true);
    this.errorMessage.set(null);

    const sort = REVIEW_SORT_QUERY[this.reviewSort()];
    this.reviewsService
      .list(this.hotel().id, {
        page: this.page(),
        limit: this.pageSize,
        ...sort,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (requestId === this.reviewsRequestSequence) {
            this.loading.set(false);
          }
        }),
      )
      .subscribe({
        next: (response) => {
          if (requestId !== this.reviewsRequestSequence) {
            return;
          }

          const lastPage = Math.max(1, response.pagination.totalPages);
          if (this.page() > lastPage) {
            this.page.set(lastPage);
            this.loadReviews();
            return;
          }

          this.reviews.set(response.items);
          this.totalItems.set(response.pagination.totalItems);
          this.totalPages.set(response.pagination.totalPages);
        },
        error: (error: unknown) => {
          if (requestId === this.reviewsRequestSequence) {
            this.errorMessage.set(
              getApiErrorMessage(error, 'No se pudieron cargar las reseñas.'),
            );
          }
        },
      });
  }

  private loadMyReview(): void {
    if (!this.authenticated()) {
      return;
    }

    const requestId = ++this.mineRequestSequence;
    this.loadingMine.set(true);
    this.formError.set(null);

    this.reviewsService
      .getMine(this.hotel().id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (requestId === this.mineRequestSequence) {
            this.loadingMine.set(false);
          }
        }),
      )
      .subscribe({
        next: (review) => {
          if (requestId !== this.mineRequestSequence) {
            return;
          }

          this.myReview.set(review);
          if (review) {
            this.reviewForm.patchValue({
              rating: review.rating,
              comment: review.comment ?? '',
            });
          } else {
            this.reviewForm.reset({ rating: null, comment: '' });
          }
        },
        error: (error: unknown) => {
          if (requestId === this.mineRequestSequence) {
            this.formError.set(
              getApiErrorMessage(error, 'No se pudo cargar tu calificación.'),
            );
          }
        },
      });
  }
}
