import { ChangeDetectionStrategy, Component, inject } from '@angular/core'
import { IconComponent } from '../../shared/icon/icon.component'
import { SEATING_TEXT } from '../../core/config/seating-data'
import { SeatingStore } from './seating.store'

/**
 * 查詢畫面：刻意做成聊天的樣子 ——
 * 賓客是從 LINE 的按鈕進來的，接著出現一個問「大名是？」的對話框，
 * 比一個空白的搜尋欄更接近他預期的事情。
 */
@Component({
  selector: 'app-seating-search',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './seating-search.component.html',
  styleUrl: './seating-search.component.scss',
})
export class SeatingSearchComponent {
  protected readonly store = inject(SeatingStore)
  protected readonly text = SEATING_TEXT

  protected onInput(event: Event): void {
    this.store.setQuery((event.target as HTMLInputElement).value)
  }

  /**
   * 送出時只有一位候選就直接帶他去結果頁。
   * 兩位以上不自動挑：同名同姓時挑錯人比多按一下嚴重得多。
   */
  protected onSubmit(event: Event): void {
    event.preventDefault()
    const candidates = this.store.candidates()
    if (candidates.length === 1) {
      this.store.select(candidates[0])
    }
  }
}
