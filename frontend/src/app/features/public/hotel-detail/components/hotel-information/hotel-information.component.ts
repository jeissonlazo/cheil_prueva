import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HotelRatingComponent } from '../../../../hotels/components/hotel-rating/hotel-rating.component';
import type { Hotel } from '../../../../hotels/models/hotel.model';

@Component({
  selector: 'app-hotel-information',
  imports: [HlmBadgeImports, HotelRatingComponent],
  templateUrl: './hotel-information.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HotelInformationComponent {
  readonly hotel = input.required<Hotel>();
}
