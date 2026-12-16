import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { BrnDialogClose } from '@spartan-ng/brain/dialog';
import { HlmAlertDialogImports } from '@spartan-ng/helm/alert-dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSpinnerImports } from '@spartan-ng/helm/spinner';
import { HlmTableImports } from '@spartan-ng/helm/table';
import {
  HOTEL_ACCOMMODATION_TYPE_OPTIONS,
  type Hotel,
  type HotelAccommodationType,
} from '../../models/hotel.model';
import { HotelStatusBadgeComponent } from '../hotel-status-badge/hotel-status-badge.component';

@Component({
  selector: 'app-hotel-table',
  imports: [
    DatePipe,
    BrnDialogClose,
    HlmAlertDialogImports,
    HlmButtonImports,
    HlmSpinnerImports,
    HlmTableImports,
    HotelStatusBadgeComponent,
  ],
  templateUrl: './hotel-table.component.html',
  styleUrl: './hotel-table.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HotelTableComponent {
  readonly hotels = input.required<Hotel[]>();
  readonly togglingId = input<string | null>(null);

  readonly edit = output<Hotel>();
  readonly toggleStatus = output<Hotel>();
  readonly delete = output<Hotel>();

  protected hotelAccommodationTypeLabel(type: HotelAccommodationType): string {
    return (
      HOTEL_ACCOMMODATION_TYPE_OPTIONS.find((option) => option.value === type)?.label ?? type
    );
  }
}
