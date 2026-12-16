import { ChangeDetectionStrategy, Component, inject, input, OnInit, output } from '@angular/core';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
  type AbstractControl,
  type ValidationErrors,
  type ValidatorFn,
} from '@angular/forms';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { HlmSpinnerImports } from '@spartan-ng/helm/spinner';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import type { HotelAmenityCatalogEntry } from '../../models/hotel-filter-options.model';
import {
  HOTEL_ACCOMMODATION_TYPE_OPTIONS,
  type Hotel,
  type HotelAccommodationType,
  type HotelStatus,
} from '../../models/hotel.model';

const notBlankValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value: unknown = control.value;
  return typeof value === 'string' && value.trim().length > 0 ? null : { required: true };
};

export interface HotelFormValue {
  name: string;
  description: string | null;
  address: string;
  city: string;
  country: string;
  accommodationType: HotelAccommodationType;
  starCategory: number | null;
  amenityCodes: string[];
  status: HotelStatus;
}

interface StarCategoryOption {
  value: string;
  label: string;
}

const STAR_CATEGORY_OPTIONS: ReadonlyArray<StarCategoryOption> = [
  { value: '', label: 'Sin categoría' },
  ...[5, 4, 3, 2, 1].map((value) => ({
    value: String(value),
    label: `${value} estrellas`,
  })),
];

@Component({
  selector: 'app-hotel-form',
  imports: [
    ReactiveFormsModule,
    HlmButtonImports,
    HlmFieldImports,
    HlmInputImports,
    HlmNativeSelectImports,
    HlmSpinnerImports,
    HlmTextareaImports,
  ],
  templateUrl: './hotel-form.component.html',
  styleUrl: './hotel-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HotelFormComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);

  readonly hotel = input<Hotel | null>(null);
  readonly amenityCatalog = input<HotelAmenityCatalogEntry[]>([]);
  readonly submitting = input(false);
  readonly submitLabel = input('Guardar hotel');

  readonly submitted = output<HotelFormValue>();
  readonly cancelled = output<void>();

  protected readonly accommodationTypeOptions = HOTEL_ACCOMMODATION_TYPE_OPTIONS;
  protected readonly starCategoryOptions = STAR_CATEGORY_OPTIONS;

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, notBlankValidator, Validators.maxLength(150)]],
    description: ['', [Validators.maxLength(5000)]],
    address: ['', [Validators.required, notBlankValidator, Validators.maxLength(250)]],
    city: ['', [Validators.required, notBlankValidator, Validators.maxLength(100)]],
    country: ['', [Validators.required, notBlankValidator, Validators.maxLength(100)]],
    accommodationType: this.fb.control<HotelAccommodationType>('HOTEL', Validators.required),
    starCategory: [''],
    amenityCodes: this.fb.control<string[]>([]),
    status: this.fb.control<HotelStatus>('ACTIVE', Validators.required),
  });

  ngOnInit(): void {
    const hotel = this.hotel();
    if (!hotel) {
      return;
    }

    this.form.patchValue({
      name: hotel.name,
      description: hotel.description ?? '',
      address: hotel.address,
      city: hotel.city,
      country: hotel.country,
      accommodationType: hotel.accommodationType,
      starCategory: hotel.starCategory === null ? '' : String(hotel.starCategory),
      amenityCodes: [...hotel.amenityCodes],
      status: hotel.status,
    });
  }

  protected isAmenitySelected(code: string): boolean {
    return this.form.controls.amenityCodes.value.includes(code);
  }

  protected toggleAmenity(code: string, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    const current = this.form.controls.amenityCodes.value;
    this.form.controls.amenityCodes.setValue(
      checked
        ? current.includes(code)
          ? current
          : [...current, code]
        : current.filter((value) => value !== code),
    );
  }

  protected onSubmit(): void {
    if (this.submitting()) {
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const description = value.description.trim();
    const starCategory =
      value.starCategory === '' ? null : Number(value.starCategory);

    this.submitted.emit({
      name: value.name.trim(),
      description: description.length > 0 ? description : null,
      address: value.address.trim(),
      city: value.city.trim(),
      country: value.country.trim(),
      accommodationType: value.accommodationType,
      starCategory,
      amenityCodes: [...value.amenityCodes],
      status: value.status,
    });
  }

  protected onCancel(): void {
    this.cancelled.emit();
  }
}
