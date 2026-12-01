import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core'
import { Meta, Title } from '@angular/platform-browser'
import { IconComponent } from '../../shared/icon/icon.component'
import { WEDDING_CONTENT } from '../../core/config/wedding-content'
import { SeatingMapComponent } from './seating-map.component'
import { SeatingResultComponent } from './seating-result.component'
import { SeatingSearchComponent } from './seating-search.component'
import { SeatingStore } from './seating.store'
import { SeatingTableListComponent } from './seating-table-list.component'

/** 平面圖的檢視倍率。1 是整張剛好塞進畫面寬度，1.7 是長輩要看清桌號時的放大。 */
const ZOOM_LEVELS = [1, 1.7] as const

/**
 * 座位查詢頁（獨立網址，從 LINE 官方帳號的「座位查詢」按鈕進來）。
 *
 * 不做在 LINE 的聊天裡，是因為官方帳號的自動回應沒有記憶，做不到
 * 「問大名 → 等回答 → 回座位」這種依序問答；要做到得自己養一台 webhook 伺服器，
 * 那會跨出這個專案「純前端、沒有後端」的界線。所以改成一頁長得像聊天的網頁。
 */
@Component({
  selector: 'app-seating-page',
  imports: [
    IconComponent,
    SeatingSearchComponent,
    SeatingResultComponent,
    SeatingMapComponent,
    SeatingTableListComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [SeatingStore],
  templateUrl: './seating-page.component.html',
  styleUrl: './seating-page.component.scss',
})
export class SeatingPageComponent {
  protected readonly store = inject(SeatingStore)
  protected readonly zoomLevels = ZOOM_LEVELS
  protected readonly content = WEDDING_CONTENT

  private readonly meta = inject(Meta)
  private readonly title = inject(Title)

  constructor() {
    this.title.setTitle(`座位查詢｜${WEDDING_CONTENT.brideGroomEn}`)
    // 這一頁有賓客姓名，不讓搜尋引擎收錄；知道網址的人才看得到。
    // 喜帖本體的首頁不受影響，所以標籤寫在這裡而不是 index.html。
    this.meta.updateTag({ name: 'robots', content: 'noindex, nofollow' })

    inject(DestroyRef).onDestroy(() => {
      this.meta.removeTag("name='robots'")
      this.title.setTitle(`${WEDDING_CONTENT.brideGroomEn} 婚禮邀請函`)
    })
  }
}
