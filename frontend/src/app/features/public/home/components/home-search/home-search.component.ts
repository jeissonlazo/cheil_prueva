import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';

export interface HomeSearchValue {
  search: string;
  city: string;
}

@Component({
  selector: 'app-home-search',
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
      class="grid gap-3 rounded-2xl border bg-background p-4 shadow-xl sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end sm:p-5"
      [formGroup]="form"
      (ngSubmit)="submit()"
      role="search"
      aria-label="Buscar hoteles"
      novalidate
    >
      <hlm-field>
        <label hlmFieldLabel for="home-search-name">Nombre del hotel</label>
        <input
          hlmInput
          id="home-search-name"
          type="search"
          formControlName="search"
          autocomplete="off"
          placeholder="Ej. Hotel Central"
        />
      </hlm-field>

      <hlm-field>
        <label hlmFieldLabel for="home-search-city">Ciudad</label>
        <hlm-native-select selectId="home-search-city" formControlName="city">
          <option hlmNativeSelectOption value="">Todas las ciudades</option>
          @for (city of cities(); track city) {
            <option hlmNativeSelectOption [value]="city">{{ city }}</option>
          }
        </hlm-native-select>
      </hlm-field>

      <button hlmBtn type="submit">Buscar hoteles</button>
    </form>
  `,
})
export class HomeSearchComponent {
  private readonly formBuilder = inject(NonNullableFormBuilder);

  readonly cities = input<string[]>([]);
  readonly searchSubmit = output<HomeSearchValue>();

  protected readonly form = this.formBuilder.group({
    search: ['', Validators.maxLength(150)],
    city: [''],
  });

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    this.searchSubmit.emit({
      search: value.search.trim(),
      city: value.city,
    });
  }
}
