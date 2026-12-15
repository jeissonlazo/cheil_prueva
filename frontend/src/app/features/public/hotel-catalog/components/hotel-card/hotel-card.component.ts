import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import type { Hotel } from '../../../../hotels/models/hotel.model';

@Component({
  selector: 'app-hotel-card',
  imports: [RouterLink, HlmBadgeImports, HlmButtonImports],
  templateUrl: './hotel-card.component.html',
  styleUrl: './hotel-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HotelCardComponent {
  readonly hotel = input.required<Hotel>();
}
