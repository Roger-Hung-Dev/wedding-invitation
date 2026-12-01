import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core'
import { SEATING_MAIN_TABLE, SEATING_TABLES, SeatingArea } from '../../core/config/seating-data'
import { SeatingStore } from './seating.store'

interface SeatDot {
  cx: number
  cy: number
}

interface MapTable {
  no: number
  area: SeatingArea
  cx: number
  cy: number
  seats: readonly SeatDot[]
  mine: boolean
  vegetarian: boolean
  /** 蔬食綠點的位置，畫在桌子的右上角。 */
  vegCx: number
  vegCy: number
}

interface MapBand {
  d: string
  textX: number
  textY: number
  label: string
  area: SeatingArea
}

interface MapSegment {
  x: number
  y: number
  width: number
  textX: number
  textY: number
  label: string
  area: SeatingArea
}

interface MapCut {
  x1: number
  x2: number
  y: number
  area: SeatingArea
}

/** 圖的座標系。桌子位置與各種留白都以這個尺寸為基準。 */
const VIEW_WIDTH = 400
const VIEW_HEIGHT = 712

/** 左右兩欄色塊的上下緣。 */
const ZONE_TOP = 162
const ZONE_BOTTOM = 666
const ZONE_WIDTH = 168
const ZONE_RADIUS = 14

/** 標頭帶的高度，區塊頂端那一條深色帶。 */
const BAND_HEIGHT = 28

/**
 * 八排的縱向位置，男方那一欄直接照用。
 * 排距 58 是配合桌子與椅子的尺寸算出來的：一圈椅子的外緣半徑 27.1，
 * 上下兩排之間還留 3.8 的空隙，再密就會疊在一起。
 */
const ROW_Y = [196, 254, 312, 370, 428, 486, 544, 602] as const

/** 桌子整體下移的量，讓出區塊頂端標頭帶的位置。 */
const ROW_SHIFT = 25

const COLUMN_X: Record<'bride' | 'groom', number> = { bride: 128, groom: 272 }

/** 一般桌的半徑與椅子尺寸。椅子貼著桌緣排，上下兩排才不會互相吃到。 */
const TABLE_RADIUS = 19
const SEAT_GAP = 5.5
const SEAT_RADIUS = 2.6
const SEATS_PER_TABLE = 10

/** 主桌比一般桌大一圈，坐 12 位。 */
const MAIN_CX = 200
const MAIN_CY = 117
const MAIN_RADIUS = 26
const MAIN_SEAT_GAP = 8
const MAIN_SEAT_RADIUS = 2.9

/**
 * 宴會廳平面圖（三種比稿裡定案的「場地導航」那一版）。
 *
 * 畫出舞台、紅毯走道、入口、禮金桌這些地標，讓賓客站在門口能把圖對上現場；
 * 自己那一桌會脈動，並從入口畫一條會走動的虛線過去。
 */
@Component({
  selector: 'app-seating-map',
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './seating-map.component.html',
  styleUrl: './seating-map.component.scss',
})
export class SeatingMapComponent {
  /** 要標出來的桌號。null 時整張圖沒有任何一桌被標記。 */
  readonly highlight = input<number | null>(null)

  /** 圖的顯示寬度（像素）。高度照 viewBox 比例自動算。 */
  readonly width = input<number | null>(null)

  /** 允許點桌子看那一桌是誰。結果頁的縮圖不開，整張圖本身就是一個按鈕。 */
  readonly interactive = input(false)

  readonly tablePick = output<number>()

  protected readonly viewBox = `0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`
  protected readonly viewWidth = VIEW_WIDTH
  protected readonly viewHeight = VIEW_HEIGHT
  protected readonly zoneTop = ZONE_TOP
  protected readonly zoneBottom = ZONE_BOTTOM
  protected readonly zoneWidth = ZONE_WIDTH
  protected readonly zoneRadius = ZONE_RADIUS
  protected readonly zoneHeight = ZONE_BOTTOM - ZONE_TOP
  protected readonly main = {
    cx: MAIN_CX,
    cy: MAIN_CY,
    r: MAIN_RADIUS,
    seats: ringOf(MAIN_CX, MAIN_CY, MAIN_RADIUS + MAIN_SEAT_GAP, SEATING_MAIN_TABLE.seats),
    seatRadius: MAIN_SEAT_RADIUS,
  }
  protected readonly tableRadius = TABLE_RADIUS
  protected readonly seatRadius = SEAT_RADIUS

  protected readonly tables = computed<readonly MapTable[]>(() => {
    const mine = this.highlight()
    return SEATING_TABLES.filter((t) => t.area !== 'main').map((t) => {
      const cx = COLUMN_X[t.area as 'bride' | 'groom']
      const cy = this.rowY(t.area, t.row)
      return {
        no: t.no,
        area: t.area,
        cx,
        cy,
        seats: ringOf(cx, cy, TABLE_RADIUS + SEAT_GAP, SEATS_PER_TABLE),
        mine: t.no === mine,
        vegetarian: this.store.isVegetarianTable(t.no),
        vegCx: cx + TABLE_RADIUS - 3,
        vegCy: cy - TABLE_RADIUS + 3,
      }
    })
  })

  /** 兩欄的標頭帶。圓角只做上面兩個角，才貼合區塊色塊的形狀。 */
  protected readonly bands = computed<readonly MapBand[]>(() =>
    (['bride', 'groom'] as const).map((area) => {
      const x = area === 'bride' ? 14 : 218
      const inner = ZONE_WIDTH - ZONE_RADIUS * 2
      return {
        d:
          `M${x} ${ZONE_TOP + ZONE_RADIUS} a${ZONE_RADIUS} ${ZONE_RADIUS} 0 0 1 ${ZONE_RADIUS} ` +
          `-${ZONE_RADIUS} h${inner} a${ZONE_RADIUS} ${ZONE_RADIUS} 0 0 1 ${ZONE_RADIUS} ` +
          `${ZONE_RADIUS} v${BAND_HEIGHT - ZONE_RADIUS} h-${ZONE_WIDTH} Z`,
        textX: x + ZONE_WIDTH / 2,
        textY: ZONE_TOP + 20,
        label: `${area === 'bride' ? '女方' : '男方'}親友・${this.countIn(area)} 桌`,
        area,
      }
    }),
  )

  /** 親戚段與朋友段的膠囊標籤，貼在各欄的外側，不壓到桌子。 */
  protected readonly segments = computed<readonly MapSegment[]>(() => {
    const out: MapSegment[] = []
    for (const area of ['bride', 'groom'] as const) {
      const x = area === 'bride' ? 20 : 306
      const width = 74
      for (const group of ['relative', 'friend'] as const) {
        const rows = SEATING_TABLES.filter((t) => t.area === area && t.group === group)
        if (rows.length === 0) {
          continue
        }
        const y = this.rowY(area, rows[0].row)
        out.push({
          x,
          y: y - 10,
          width,
          textX: x + width / 2,
          textY: y + 4,
          label: `${group === 'relative' ? '親戚' : '朋友'} ${rows.length} 桌`,
          area,
        })
      }
    }
    return out
  })

  /** 親戚段與朋友段之間的分界虛線。 */
  protected readonly cuts = computed<readonly MapCut[]>(() =>
    (['bride', 'groom'] as const).flatMap((area) => {
      const relatives = SEATING_TABLES.filter((t) => t.area === area && t.group === 'relative')
      const friends = SEATING_TABLES.filter((t) => t.area === area && t.group === 'friend')
      if (relatives.length === 0 || friends.length === 0) {
        return []
      }
      const last = this.rowY(area, relatives[relatives.length - 1].row)
      const first = this.rowY(area, friends[0].row)
      return [
        {
          x1: area === 'bride' ? 22 : 226,
          x2: area === 'bride' ? 174 : 378,
          y: (last + first) / 2,
          area,
        },
      ]
    }),
  )

  /**
   * 從入口走到自己那桌的路線：沿紅毯走到那一排，再轉進去。
   * 沒有標記任何一桌、或標的是主桌時不畫 —— 主桌就在舞台正前方，不需要指路。
   */
  protected readonly walk = computed<string | null>(() => {
    const mine = this.highlight()
    if (!mine || mine === SEATING_MAIN_TABLE.no) {
      return null
    }
    const table = this.tables().find((t) => t.no === mine)
    if (!table) {
      return null
    }
    const stop = table.cx < MAIN_CX ? table.cx + TABLE_RADIUS + 10 : table.cx - TABLE_RADIUS - 10
    return `200,670 200,${table.cy} ${stop},${table.cy}`
  })

  private readonly store = inject(SeatingStore)

  protected pick(no: number): void {
    if (this.interactive()) {
      this.tablePick.emit(no)
    }
  }

  /**
   * 某一排的縱向位置。
   *
   * 女方只有 5 桌、男方 8 桌，女方那 5 桌刻意「拉開」排滿和男方一樣的長度 ——
   * 左右兩欄一樣長，不會一邊長一邊短，而且女方那欄的桌距更寬，長輩走動的空間更大。
   */
  private rowY(area: SeatingArea, row: number): number {
    if (area === 'main') {
      return MAIN_CY
    }
    if (area === 'groom') {
      return ROW_Y[row - 1] + ROW_SHIFT
    }
    const rows = this.countIn('bride')
    const first = ROW_Y[0]
    const last = ROW_Y[ROW_Y.length - 1]
    return first + ((last - first) * (row - 1)) / (rows - 1) + ROW_SHIFT
  }

  private countIn(area: SeatingArea): number {
    return SEATING_TABLES.filter((t) => t.area === area).length
  }
}

/** 一圈均勻分布的點，用來畫桌子周圍的椅子。第一個點在正上方。 */
function ringOf(cx: number, cy: number, radius: number, count: number): readonly SeatDot[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = (Math.PI * 2 * i) / count - Math.PI / 2
    return {
      cx: round(cx + Math.cos(angle) * radius),
      cy: round(cy + Math.sin(angle) * radius),
    }
  })
}

function round(value: number): number {
  return Math.round(value * 10) / 10
}
