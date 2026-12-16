import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDatePickerImports } from '@spartan-ng/helm/date-picker';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import {
  HOTEL_PROPERTY_TYPE_OPTIONS,
  type HotelPropertyType,
} from '../../../../hotels/models/hotel.model';
import {
  addDays,
  formatDateShort,
  parseApiDate,
  startOfToday,
  toApiDate,
} from '../../../../../shared/utils/date.util';
import { optionalDateRangeValidator } from '../../../../../shared/validators/form-validators';
import {
  DEFAULT_HOTEL_SEARCH_CRITERIA,
  type HotelSearchCriteria,
} from '../../models/hotel-catalog-filters.model';
import {
  GuestSelectorComponent,
  type GuestSelection,
} from '../guest-selector/guest-selector.component';

@Component({
  selector: 'app-hotel-search-bar',
  imports: [
    ReactiveFormsModule,
    HlmButtonImports,
    HlmDatePickerImports,
    HlmFieldImports,
    HlmInputImports,
    GuestSelectorComponent,
  ],
  templateUrl: './hotel-search-bar.component.html',
  styleUrl: './hotel-search-bar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HotelSearchBarComponent implements OnInit {
  private readonly formBuilder = inject(FormBuilder);

  readonly initialCriteria = input<HotelSearchCriteria>({
    ...DEFAULT_HOTEL_SEARCH_CRITERIA,
  });
  readonly cities = input<string[]>([]);
  readonly searchSubmit = output<HotelSearchCriteria>();

  protected readonly propertyTypeOptions = HOTEL_PROPERTY_TYPE_OPTIONS;
  protected readonly minCheckInDate = startOfToday();
  protected readonly formatDate = formatDateShort;

  protected readonly propertyType = signal<HotelPropertyType>('HOTEL');
  protected readonly guests = signal<GuestSelection>({
    adults: DEFAULT_HOTEL_SEARCH_CRITERIA.adults,
    children: DEFAULT_HOTEL_SEARCH_CRITERIA.children,
    rooms: DEFAULT_HOTEL_SEARCH_CRITERIA.rooms,
  });

  protected readonly form = this.formBuilder.group(
    {
      destination: ['', Validators.maxLength(150)],
      checkIn: this.formBuilder.control<Date | null>(null),
      checkOut: this.formBuilder.control<Date | null>(null),
    },
    { validators: optionalDateRangeValidator },
  );

  private readonly selectedCheckIn = toSignal(
    this.form.controls.checkIn.valueChanges,
    { initialValue: null },
  );

  protected readonly minCheckOutDate = computed(() => {
    const checkIn = this.selectedCheckIn();
    return checkIn ? addDays(checkIn, 1) : undefined;
  });

  ngOnInit(): void {
    const initial = this.initialCriteria();
    this.propertyType.set(initial.propertyType);
    this.guests.set({
      adults: initial.adults,
      children: initial.children,
      rooms: initial.rooms,
    });
    this.form.patchValue({
      destination: initial.destination,
      checkIn: parseApiDate(initial.checkIn),
      checkOut: parseApiDate(initial.checkOut),
    });
  }

  protected selectPropertyType(type: HotelPropertyType): void {
    this.propertyType.set(type);
  }

  protected onGuestsChange(guests: GuestSelection): void {
    this.guests.set(guests);
  }

  protected clearDates(): void {
    this.form.controls.checkIn.setValue(null);
    this.form.controls.checkOut.setValue(null);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const guests = this.guests();

    this.searchSubmit.emit({
      destination: value.destination?.trim() ?? '',
      propertyType: this.propertyType(),
      checkIn: value.checkIn ? toApiDate(value.checkIn) : '',
      checkOut: value.checkOut ? toApiDate(value.checkOut) : '',
      adults: guests.adults,
      children: guests.children,
      rooms: guests.rooms,
    });
  }
}
