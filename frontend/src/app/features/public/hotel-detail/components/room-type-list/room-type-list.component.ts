import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import type { RoomType } from '../../../../hotels/models/room-type.model';

@Component({
  selector: 'app-room-type-list',
  imports: [HlmBadgeImports, HlmEmptyImports],
  templateUrl: './room-type-list.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RoomTypeListComponent {
  readonly roomTypes = input<RoomType[]>([]);

  protected formatPrice(price: number, currency: string): string {
    try {
      return new Intl.NumberFormat('es-CO', {
        style: 'currency',
        currency,
        maximumFractionDigits: 0,
      }).format(price);
    } catch {
      return `${currency} ${price}`;
    }
  }
}
