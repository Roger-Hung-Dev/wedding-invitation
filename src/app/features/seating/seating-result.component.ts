import { ChangeDetectionStrategy, Component, inject } from '@angular/core'
import { IconComponent } from '../../shared/icon/icon.component'
import { SEATING_TEXT } from '../../core/config/seating-data'
import { SeatingMapComponent } from './seating-map.component'
import { SeatingStore } from './seating.store'

/**
 * 結果畫面：賓客真正要的那一個數字（桌號）放最大，其他都是輔助。
 *
 * 名單是代表制，只有代表姓名與人數，所以這裡講「您這一組共 N 位」而不列同行者姓名；
 * 同桌也只列到其他家庭的代表那一層。
 */
@Component({
  selector: 'app-seating-result',
  imports: [IconComponent, SeatingMapComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './seating-result.component.html',
  styleUrl: './seating-result.component.scss',
})
export class SeatingResultComponent {
  protected readonly store = inject(SeatingStore)
  protected readonly text = SEATING_TEXT
}
