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
import {
  HOTEL_PROPERTY_TYPE_OPTIONS,
  type Hotel,
  type HotelPropertyType,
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
  propertyType: HotelPropertyType;
  amenities: string[];
  status: HotelStatus;
}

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
  readonly submitting = input(false);
  readonly submitLabel = input('Guardar hotel');

  readonly submitted = output<HotelFormValue>();
  readonly cancelled = output<void>();

  protected readonly propertyTypeOptions = HOTEL_PROPERTY_TYPE_OPTIONS;

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, notBlankValidator, Validators.maxLength(150)]],
    description: ['', [Validators.maxLength(5000)]],
    address: ['', [Validators.required, notBlankValidator, Validators.maxLength(250)]],
    city: ['', [Validators.required, notBlankValidator, Validators.maxLength(100)]],
    country: ['', [Validators.required, notBlankValidator, Validators.maxLength(100)]],
    propertyType: this.fb.control<HotelPropertyType>('HOTEL', Validators.required),
    amenities: ['', [Validators.maxLength(1000)]],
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
      propertyType: hotel.propertyType,
      amenities: hotel.amenities.join(', '),
      status: hotel.status,
    });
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
    const amenities = value.amenities
      .split(',')
      .map((amenity) => amenity.trim())
      .filter((amenity) => amenity.length > 0);

    this.submitted.emit({
      name: value.name.trim(),
      description: description.length > 0 ? description : null,
      address: value.address.trim(),
      city: value.city.trim(),
      country: value.country.trim(),
      propertyType: value.propertyType,
      amenities,
      status: value.status,
    });
  }

  protected onCancel(): void {
    this.cancelled.emit();
  }
}
