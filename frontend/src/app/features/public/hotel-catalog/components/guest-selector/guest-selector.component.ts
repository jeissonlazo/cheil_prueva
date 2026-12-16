import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';

export interface GuestSelection {
  adults: number;
  children: number;
  rooms: number;
}

const MAX_GUESTS = 50;

@Component({
  selector: 'app-guest-selector',
  imports: [HlmButtonImports, HlmPopoverImports],
  templateUrl: './guest-selector.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GuestSelectorComponent {
  readonly value = input.required<GuestSelection>();
  readonly valueChange = output<GuestSelection>();

  protected readonly summary = computed(() => {
    const { adults, children, rooms } = this.value();
    const parts = [`${adults} ${adults === 1 ? 'adulto' : 'adultos'}`];
    if (children > 0) {
      parts.push(`${children} ${children === 1 ? 'niño' : 'niños'}`);
    }
    parts.push(`${rooms} ${rooms === 1 ? 'habitación' : 'habitaciones'}`);
    return parts.join(' · ');
  });

  protected change(field: keyof GuestSelection, delta: number): void {
    const current = this.value();
    const minimum = field === 'children' ? 0 : 1;
    const next = Math.min(MAX_GUESTS, Math.max(minimum, current[field] + delta));
    if (next === current[field]) {
      return;
    }
    this.valueChange.emit({ ...current, [field]: next });
  }
}
