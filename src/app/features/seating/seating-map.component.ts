import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core'
import { SEATING_MAIN_TABLE, SEATING_TABLES } from '../../core/config/seating-data'
import { SeatingStore } from './seating.store'

interface SeatDot {
  cx: number
  cy: number
}

/** 桌子的用色。親戚桌照男女方分色，朋友桌不分男女方，一律金色。 */
type MapTone = 'main' | 'bride' | 'groom' | 'friend'

interface MapTable {
  no: number
  tone: MapTone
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
  area: 'bride' | 'groom'
}

/** 兩欄的底色。親戚段用男女方色，朋友段（接在後面那一截）用淡金。 */
interface MapZone {
  x: number
  y: number
  width: number
  height: number
  radius: number
  tone: 'bride' | 'groom' | 'friend'
  /** 朋友段接上來的那一道接縫，用直角補平，不然會看到一個圓角缺口。 */
  seam: boolean
}

interface MapSegment {
  x: number
  y: number
  width: number
  textX: number
  textY: number
  label: string
  tone: 'bride' | 'groom' | 'friend'
}

interface MapCut {
  x1: number
  x2: number
  y: number
}

/** 桌子旁邊的備註膠囊，例如第 15 桌的「預備桌」。 */
interface MapNote {
  x: number
  y: number
  width: number
  textX: number
  textY: number
  label: string
}

/** 圖的座標系。桌子位置與各種留白都以這個尺寸為基準。 */
const VIEW_WIDTH = 400

/** 左右兩欄色塊的上緣與寬度。 */
const ZONE_TOP = 162
const ZONE_WIDTH = 168
const ZONE_RADIUS = 14
const ZONE_X: Record<'bride' | 'groom', number> = { bride: 14, groom: 218 }

/** 標頭帶的高度，區塊頂端那一條深色帶。 */
const BAND_HEIGHT = 28

/**
 * 第一排的縱向位置與排距。
 *
 * 兩欄固定排距、同一排左右對齊 —— 賓客在現場是「由前往後數第幾排」找自己那桌，
 * 兩邊對不齊就數不出來。排距 58 是配合桌子與椅子的尺寸算出來的：
 * 一圈椅子的外緣半徑 27.1，上下兩排之間還留 3.8 的空隙，再密就會疊在一起。
 */
const ROW_FIRST_Y = 221
const ROW_STEP = 58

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

/** 最後一排到色塊下緣、色塊下緣到圖底的留白。 */
const ZONE_TAIL = 39
const BOTTOM_SPACE = 54

/** 段落膠囊與備註膠囊共用的寬度，貼在各欄外側。 */
const PILL_WIDTH = 74
const PILL_X: Record<'bride' | 'groom', number> = { bride: 20, groom: 306 }

/**
 * 宴會廳平面圖（配置以統籌端 wedding-prep-hub 的那一版為準）。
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

  protected readonly viewWidth = VIEW_WIDTH
  protected readonly viewHeight = lastRowBottom() + BOTTOM_SPACE
  protected readonly viewBox = `0 0 ${VIEW_WIDTH} ${lastRowBottom() + BOTTOM_SPACE}`
  protected readonly zoneTop = ZONE_TOP
  protected readonly zoneBottom = lastRowBottom()
  protected readonly zoneWidth = ZONE_WIDTH
  protected readonly zoneRadius = ZONE_RADIUS
  protected readonly main = {
    cx: MAIN_CX,
    cy: MAIN_CY,
    r: MAIN_RADIUS,
    seats: ringOf(MAIN_CX, MAIN_CY, MAIN_RADIUS + MAIN_SEAT_GAP, SEATING_MAIN_TABLE.seats),
    seatRadius: MAIN_SEAT_RADIUS,
  }
  protected readonly tableRadius = TABLE_RADIUS
  protected readonly seatRadius = SEAT_RADIUS

  /**
   * 圖底部的三個地標，從左到右：相本桌、入口、禮金桌。
   * 入口對準紅毯走道的中線，賓客從門口看進去的方向就和圖上一致。
   */
  protected readonly marks = {
    album: {
      x: 78,
      y: lastRowBottom() + 8,
      width: 66,
      height: 24,
      textX: 111,
      textY: lastRowBottom() + 24,
    },
    gift: {
      x: 256,
      y: lastRowBottom() + 8,
      width: 86,
      height: 24,
      textX: 299,
      textY: lastRowBottom() + 24,
    },
    entry: {
      x: 160,
      y: lastRowBottom() + 6,
      width: 80,
      height: 30,
      textX: 200,
      textY: lastRowBottom() + 19,
      subY: lastRowBottom() + 31,
      // 方塊下方的箭頭指向廳內，標出賓客進門後的走向；
      // 入口方塊收窄成一個走道寬度後，箭頭放不進方塊裡，改放在下緣。
      arrow: `M200 ${lastRowBottom() + 36} L194 ${lastRowBottom() + 44} L206 ${lastRowBottom() + 44} Z`,
    },
  }

  protected readonly tables = computed<readonly MapTable[]>(() => {
    const mine = this.highlight()
    return SEATING_TABLES.filter((t) => t.area !== 'main').map((t) => {
      const area = t.area as 'bride' | 'groom'
      const cx = COLUMN_X[area]
      const cy = rowY(t.row)
      return {
        no: t.no,
        tone: t.group === 'friend' ? ('friend' as const) : area,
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

  /**
   * 兩欄的底色。先整欄鋪淡金（朋友段），再把親戚段那一截蓋上男女方色 ——
   * 這樣只要畫兩塊，不必為兩段各算一次圓角。
   */
  protected readonly zones = computed<readonly MapZone[]>(() =>
    (['bride', 'groom'] as const).flatMap((area): MapZone[] => {
      const x = ZONE_X[area]
      const full = {
        x,
        y: ZONE_TOP,
        width: ZONE_WIDTH,
        radius: ZONE_RADIUS,
        seam: false,
      }
      const cut = this.cutY(area)
      if (cut === null) {
        return [{ ...full, height: lastRowBottom() - ZONE_TOP, tone: area }]
      }
      return [
        { ...full, height: lastRowBottom() - ZONE_TOP, tone: 'friend' as const },
        { ...full, height: cut - ZONE_TOP, tone: area, seam: true },
      ]
    }),
  )

  /** 兩欄的標頭帶。圓角只做上面兩個角，才貼合區塊色塊的形狀。 */
  protected readonly bands = computed<readonly MapBand[]>(() =>
    (['bride', 'groom'] as const).map((area) => {
      const x = ZONE_X[area]
      const inner = ZONE_WIDTH - ZONE_RADIUS * 2
      return {
        d:
          `M${x} ${ZONE_TOP + ZONE_RADIUS} a${ZONE_RADIUS} ${ZONE_RADIUS} 0 0 1 ${ZONE_RADIUS} ` +
          `-${ZONE_RADIUS} h${inner} a${ZONE_RADIUS} ${ZONE_RADIUS} 0 0 1 ${ZONE_RADIUS} ` +
          `${ZONE_RADIUS} v${BAND_HEIGHT - ZONE_RADIUS} h-${ZONE_WIDTH} Z`,
        textX: x + ZONE_WIDTH / 2,
        textY: ZONE_TOP + 20,
        label: `${area === 'bride' ? '女方' : '男方'}親戚・${rowsOf(area, 'relative').length} 桌`,
        area,
      }
    }),
  )

  /** 親戚段與朋友段的膠囊標籤，貼在各欄的外側，不壓到桌子。 */
  protected readonly segments = computed<readonly MapSegment[]>(() => {
    const out: MapSegment[] = []
    for (const area of ['bride', 'groom'] as const) {
      const x = PILL_X[area]
      for (const group of ['relative', 'friend'] as const) {
        const rows = rowsOf(area, group)
        if (rows.length === 0) {
          continue
        }
        const y = rowY(rows[0].row)
        // 朋友段不報桌數：朋友桌不分男女方，兩欄各標一個數字（不論分欄數還是報合計）
        // 都會被讀成「那一側有幾桌朋友」。賓客只要找到自己那桌，桌數對他沒有用。
        out.push({
          x,
          y: y - 10,
          width: PILL_WIDTH,
          textX: x + PILL_WIDTH / 2,
          textY: y + 4,
          label: group === 'relative' ? `親戚 ${rows.length} 桌` : '朋友席',
          tone: group === 'friend' ? 'friend' : area,
        })
      }
    }
    return out
  })

  /** 親戚段與朋友段之間的分界虛線。兩欄的分界不同高，右欄晚一排。 */
  protected readonly cuts = computed<readonly MapCut[]>(() =>
    (['bride', 'groom'] as const).flatMap((area) => {
      const y = this.cutY(area)
      if (y === null) {
        return []
      }
      return [{ x1: ZONE_X[area] + 8, x2: ZONE_X[area] + ZONE_WIDTH - 8, y }]
    }),
  )

  /**
   * 桌子旁邊的備註。那一排已經有段落膠囊時就不畫，兩個膠囊會疊在一起。
   */
  protected readonly notes = computed<readonly MapNote[]>(() =>
    SEATING_TABLES.flatMap((t) => {
      if (!t.note || t.area === 'main') {
        return []
      }
      const area = t.area as 'bride' | 'groom'
      const taken = (['relative', 'friend'] as const)
        .map((group) => rowsOf(area, group)[0]?.row)
        .includes(t.row)
      if (taken) {
        return []
      }
      const x = PILL_X[area]
      const y = rowY(t.row)
      return [
        {
          x,
          y: y - 10,
          width: PILL_WIDTH,
          textX: x + PILL_WIDTH / 2,
          textY: y + 4,
          label: t.note,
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
    return `200,${this.marks.entry.y} 200,${table.cy} ${stop},${table.cy}`
  })

  private readonly store = inject(SeatingStore)

  protected pick(no: number): void {
    if (this.interactive()) {
      this.tablePick.emit(no)
    }
  }

  /**
   * 某一欄親戚段與朋友段的分界高度，取兩排的中間。
   * 那一欄沒有朋友桌（或整欄都是朋友桌）時回 null，代表不必分段。
   */
  private cutY(area: 'bride' | 'groom'): number | null {
    const relatives = rowsOf(area, 'relative')
    const friends = rowsOf(area, 'friend')
    if (relatives.length === 0 || friends.length === 0) {
      return null
    }
    return (rowY(relatives[relatives.length - 1].row) + rowY(friends[0].row)) / 2
  }
}

/** 第幾排的縱向位置。兩欄共用同一組，所以同一排左右一定對齊。 */
function rowY(row: number): number {
  return ROW_FIRST_Y + (row - 1) * ROW_STEP
}

/** 某一欄某一類的桌子，照排序由前往後。 */
function rowsOf(area: 'bride' | 'groom', group: 'relative' | 'friend') {
  return SEATING_TABLES.filter((t) => t.area === area && t.group === group).sort(
    (a, b) => a.row - b.row,
  )
}

/** 兩欄色塊的下緣。最後一排再往下留一點，椅子才不會壓在色塊邊線上。 */
function lastRowBottom(): number {
  const last = Math.max(...SEATING_TABLES.map((t) => t.row))
  return rowY(last) + ZONE_TAIL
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
