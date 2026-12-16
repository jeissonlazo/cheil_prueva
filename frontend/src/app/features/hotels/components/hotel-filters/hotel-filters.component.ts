import { ChangeDetectionStrategy, Component, DestroyRef, inject, output } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import type { HotelFiltersValue } from '../../models/hotel-filter.model';
import type { HotelStatus } from '../../models/hotel.model';

@Component({
  selector: 'app-admin-hotel-filters',
  imports: [
    ReactiveFormsModule,
    HlmButtonImports,
    HlmFieldImports,
    HlmInputImports,
    HlmNativeSelectImports,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-3 md:flex-row md:items-end">
      <hlm-field class="md:flex-1">
        <label hlmFieldLabel for="hotel-search">Buscar por nombre</label>
        <input
          hlmInput
          id="hotel-search"
          type="search"
          [formControl]="searchControl"
          placeholder="Nombre del hotel"
        />
      </hlm-field>

      <hlm-field class="md:w-52">
        <label hlmFieldLabel for="hotel-status-filter">Estado</label>
        <hlm-native-select selectId="hotel-status-filter" [formControl]="statusControl">
          <option hlmNativeSelectOption value="">Todos</option>
          <option hlmNativeSelectOption value="ACTIVE">Activo</option>
          <option hlmNativeSelectOption value="INACTIVE">Inactivo</option>
        </hlm-native-select>
      </hlm-field>

      <button hlmBtn type="button" variant="outline" (click)="clear()">Limpiar filtros</button>
    </div>
  `,
})
export class AdminHotelFiltersComponent {
  private readonly destroyRef = inject(DestroyRef);

  protected readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly statusControl = new FormControl<HotelStatus | ''>('', { nonNullable: true });

  readonly filtersChange = output<HotelFiltersValue>();

  constructor() {
    this.searchControl.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.emitFilters());

    this.statusControl.valueChanges
      .pipe(distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.emitFilters());
  }

  protected clear(): void {
    const hadFilters = this.searchControl.value.trim().length > 0 || this.statusControl.value !== '';

    this.searchControl.setValue('', { emitEvent: false });
    this.statusControl.setValue('', { emitEvent: false });

    if (hadFilters) {
      this.emitFilters();
    }
  }

  private emitFilters(): void {
    this.filtersChange.emit({
      search: this.searchControl.value.trim(),
      status: this.statusControl.value,
    });
  }
}
