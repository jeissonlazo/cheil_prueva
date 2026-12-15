import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import type { HotelStatus } from '../../models/hotel.model';

@Component({
  selector: 'app-hotel-status-badge',
  imports: [HlmBadgeImports],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (status() === 'ACTIVE') {
      <span hlmBadge variant="secondary">Activo</span>
    } @else {
      <span hlmBadge variant="outline">Inactivo</span>
    }
  `,
})
export class HotelStatusBadgeComponent {
  readonly status = input.required<HotelStatus>();
}
