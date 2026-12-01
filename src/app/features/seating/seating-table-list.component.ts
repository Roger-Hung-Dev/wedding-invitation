import { ChangeDetectionStrategy, Component, inject } from '@angular/core'
import { SeatingStore } from './seating.store'

/**
 * 完整座位表：查不到自己名字的人（同行家人、臨時來的）最後的出路，
 * 也是鍵盤與讀螢幕使用者看平面圖內容的替代路徑。
 */
@Component({
  selector: 'app-seating-table-list',
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './seating-table-list.component.html',
  styleUrl: './seating-table-list.component.scss',
})
export class SeatingTableListComponent {
  protected readonly store = inject(SeatingStore)
}
