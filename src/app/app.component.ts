import { DOCUMENT } from '@angular/common'
import { ChangeDetectionStrategy, Component, inject } from '@angular/core'
import { toSignal } from '@angular/core/rxjs-interop'
import { NavigationEnd, Router, RouterOutlet } from '@angular/router'
import { filter, map } from 'rxjs'
import { IntroGateComponent } from './features/intro-gate/intro-gate.component'
import { ToastContainerComponent } from './shared/toast-container.component'

/**
 * 應用外殼。喜帖本體在 HomeComponent，由路由依宴席版本載入。
 *
 * 開場層與訊息容器留在外殼、不進 router-outlet：兩個版本共用同一個開場，
 * 放進去會在切換版本時被重建，開場層就會再蓋一次。
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, IntroGateComponent, ToastContainerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent {
  private readonly router = inject(Router)
  private readonly document = inject(DOCUMENT)

  /**
   * 座位查詢頁不蓋開場層。
   * 賓客是從 LINE 的按鈕點進來查一個桌號的，再放一次進場儀式只是擋路；
   * 而且開場層會鎖住整頁捲動，留著會讓那一頁捲不動。
   */
  protected readonly showIntro = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => !isSeating(event.urlAfterRedirects)),
    ),
    // 起始值要看真正的網址，不能用 router.url：元件建置時首次導覽還沒完成，
    // router.url 還是 '/'，開場層會在座位查詢頁先掛上一瞬間。
    { initialValue: !isSeating(this.document.location?.pathname ?? this.router.url) },
  )
}

function isSeating(url: string): boolean {
  return url.split('?')[0].replace(/\/$/, '') === '/seating'
}
