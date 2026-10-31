import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core'
import { IconComponent } from '../../shared/icon/icon.component'
import { ScrollRevealDirective } from '../../shared/scroll-reveal.directive'
import { SectionHeadingComponent } from '../../shared/section-heading/section-heading.component'
import { RSVP_TEXT } from '../../core/config/wedding-content'
import { WEDDING_LINKS } from '../../core/config/wedding-links'
import { DietStore } from '../../core/diet.store'
import { BreakpointService } from '../../shared/breakpoint.service'

/**
 * S4 意願調查區。全站沒有內嵌表單，一律外連 Google 表單，符合專案範圍界線。
 */
@Component({
  selector: 'app-rsvp',
  imports: [SectionHeadingComponent, IconComponent, ScrollRevealDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './rsvp.component.html',
  styleUrl: './rsvp.component.scss',
})
export class RsvpComponent {
  /** 說明文與表單網址兩版不同：分開的表單讓回覆自然分開統計。 */
  protected readonly diet = inject(DietStore)
  protected readonly links = WEDDING_LINKS
  protected readonly text = RSVP_TEXT

  private readonly breakpoint = inject(BreakpointService)

  /** 信封按鈕兩個圖示（左側信封、右側箭頭）的尺寸，手機 20、桌機 22，跟著按鈕高度放大。 */
  protected readonly iconSize = computed(() => (this.breakpoint.isDesktop() ? 22 : 20))
}
