import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  input,
  output,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import {
  DEFAULT_HOTEL_CATALOG_FILTERS,
  HOTEL_CATALOG_SORT_OPTIONS,
  type HotelCatalogFiltersValue,
  type HotelCatalogSort,
} from '../../models/hotel-catalog-filters.model';

@Component({
  selector: 'app-hotel-catalog-filters',
  imports: [
    ReactiveFormsModule,
    HlmButtonImports,
    HlmFieldImports,
    HlmInputImports,
    HlmNativeSelectImports,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form
      class="grid gap-3 md:grid-cols-[minmax(0,1fr)_14rem_14rem_auto] md:items-end"
      [formGroup]="form"
      role="search"
      aria-label="Filtros del catálogo de hoteles"
      novalidate
    >
      <hlm-field>
        <label hlmFieldLabel for="catalog-search">Nombre del hotel</label>
        <input
          hlmInput
          id="catalog-search"
          type="search"
          formControlName="search"
          autocomplete="off"
          placeholder="Buscar por nombre"
        />
      </hlm-field>

      <hlm-field>
        <label hlmFieldLabel for="catalog-city">Ciudad</label>
        <hlm-native-select selectId="catalog-city" formControlName="city">
          <option hlmNativeSelectOption value="">Todas las ciudades</option>
          @for (city of cities(); track city) {
            <option hlmNativeSelectOption [value]="city">{{ city }}</option>
          }
          @if (form.controls.city.value && !cities().includes(form.controls.city.value)) {
            <option hlmNativeSelectOption [value]="form.controls.city.value">
              {{ form.controls.city.value }}
            </option>
          }
        </hlm-native-select>
      </hlm-field>

      <hlm-field>
        <label hlmFieldLabel for="catalog-sort">Ordenar por</label>
        <hlm-native-select selectId="catalog-sort" formControlName="sort">
          @for (option of sortOptions; track option.value) {
            <option hlmNativeSelectOption [value]="option.value">{{ option.label }}</option>
          }
        </hlm-native-select>
      </hlm-field>

      <button hlmBtn type="button" variant="outline" (click)="clear()">Limpiar filtros</button>
    </form>
  `,
})
export class HotelCatalogFiltersComponent implements OnInit {
  private readonly formBuilder = inject(NonNullableFormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly cities = input<string[]>([]);
  readonly initialFilters = input<HotelCatalogFiltersValue>({
    ...DEFAULT_HOTEL_CATALOG_FILTERS,
  });
  readonly filtersChange = output<HotelCatalogFiltersValue>();

  protected readonly sortOptions = HOTEL_CATALOG_SORT_OPTIONS;
  protected readonly form = this.formBuilder.group({
    search: [''],
    city: [''],
    sort: this.formBuilder.control<HotelCatalogSort>('name_asc'),
  });

  ngOnInit(): void {
    this.form.patchValue(this.initialFilters(), { emitEvent: false });

    this.form.controls.search.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.emitFilters());

    this.form.controls.city.valueChanges
      .pipe(distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.emitFilters());

    this.form.controls.sort.valueChanges
      .pipe(distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.emitFilters());
  }

  protected clear(): void {
    this.form.setValue(
      { search: '', city: '', sort: 'name_asc' },
      { emitEvent: false },
    );
    this.emitFilters();
  }

  private emitFilters(): void {
    const value = this.form.getRawValue();
    this.filtersChange.emit({
      search: value.search.trim(),
      city: value.city,
      sort: value.sort,
    });
  }
}
