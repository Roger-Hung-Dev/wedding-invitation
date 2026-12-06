import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core'
import { SEATING_MAIN_TABLE, SEATING_TABLES } from '../../core/config/seating-data'
import { SeatingStore } from './seating.store'

/** 桌子的用色。親戚桌照男女方分色，朋友桌不分男女方，一律金色。 */
type MapTone = 'bride' | 'groom' | 'friend'

/** 桌子旁邊的餐點需求，由上往下排。 */
interface MapDiet {
  kind: 'veg' | 'baby'
  x: number
  y: number
  /** 文字往哪一邊長。桌子在左欄時靠右對齊，字才不會掉出色塊。 */
  anchor: 'start' | 'end'
  label: string
}

interface MapTable {
  no: number
  tone: MapTone
  cx: number
  cy: number
  /** 圈內下面那一行：類別，或那一桌的備註（例如預備桌）。 */
  label: string
  mine: boolean
  diet: readonly MapDiet[]
}

/** 主桌的一個座位點。 */
interface MainSeat {
  cx: number
  cy: number
  /** 這個位子有人。 */
  taken: boolean
  /** 這個位子是查詢的這位賓客的。 */
  mine: boolean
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
  tone: MapTone
  /** 朋友段接上來的那一道接縫，用直角補平，不然會看到一個圓角缺口。 */
  seam: boolean
}

interface MapCut {
  x1: number
  x2: number
  y: number
}

/**
 * 圖的座標系。版面與各處尺寸對齊統籌端 wedding-prep-hub 的匯出版
 * （printStage 的「有舞台・蔬食嬰兒椅」版），兩邊看的是同一張圖。
 */
const VIEW_WIDTH = 540
const CENTER = VIEW_WIDTH / 2

/** 中間的紅毯走道，與左右兩欄色塊。 */
const AISLE_WIDTH = 28
const ZONE_WIDTH = 240
const ZONE_RADIUS = 14
const ZONE_X: Record<'bride' | 'groom', number> = { bride: 10, groom: 290 }

/** 標頭帶的高度，區塊頂端那一條色帶。 */
const BAND_HEIGHT = 28

/** 主桌：比一般桌大一圈，外圈有 12 個座位點（1 號在靠舞台的正上方，順時針）。 */
const MAIN_CX = CENTER
// 主桌和舞台之間留得比統籌端寬：1 號位的名牌掛在座位點正上方，
// 照原本的高度會壓到舞台那一塊。
const MAIN_CY = 150
const MAIN_RADIUS = 38
const MAIN_SEAT_RING = MAIN_RADIUS + 9
const MAIN_SEAT_RADIUS = 4.2
/** 查到的那位賓客的座位點畫大一點，不然在一圈小點裡找不到。 */
const MAIN_SEAT_MINE_RADIUS = 6.4

/** 兩欄色塊的上緣、第一排的位置與排距。兩欄共用，所以同一排左右一定對齊。 */
const ZONE_TOP = MAIN_CY + MAIN_SEAT_RING + 18
const ROW_FIRST_Y = ZONE_TOP + BAND_HEIGHT + 58
const ROW_STEP = 104

const COLUMN_X: Record<'bride' | 'groom', number> = {
  bride: ZONE_X.bride + ZONE_WIDTH / 2,
  groom: ZONE_X.groom + ZONE_WIDTH / 2,
}

/** 一般桌的半徑。圈內要放得下桌號與四個字的類別，所以比畫座位點的版本大。 */
const TABLE_RADIUS = 37

/** 最後一排到色塊下緣、色塊下緣到圖底的留白。 */
const ZONE_TAIL = 60
const BOTTOM_SPACE = 62

/**
 * 宴會廳平面圖（配置與版面以統籌端 wedding-prep-hub 的匯出版為準）。
 *
 * 畫出舞台、紅毯走道、入口、禮金桌這些地標，讓賓客站在門口能把圖對上現場；
 * 自己那一桌會脈動，並從入口畫一條會走動的虛線過去。
 * 一般桌不畫座位點（沒有指定座位），改在桌子旁邊標蔬食與嬰兒椅的份數。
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
  protected readonly tableRadius = TABLE_RADIUS
  protected readonly haloRadius = TABLE_RADIUS + 11

  /** 舞台：整張圖最上面的地標，賓客靠它分辨圖的方向。 */
  protected readonly stage = {
    x: CENTER - 120,
    y: 24,
    width: 240,
    height: 36,
    textX: CENTER,
    textY: 49,
  }

  /** 中間的紅毯走道。 */
  protected readonly aisle = {
    x: CENTER - AISLE_WIDTH / 2,
    width: AISLE_WIDTH,
    right: CENTER + AISLE_WIDTH / 2,
  }

  protected readonly mainNo = SEATING_MAIN_TABLE.no
  protected readonly main = {
    cx: MAIN_CX,
    cy: MAIN_CY,
    r: MAIN_RADIUS,
    noY: MAIN_CY - 6,
    labelY: MAIN_CY + 21,
    seatRadius: MAIN_SEAT_RADIUS,
    mineSeatRadius: MAIN_SEAT_MINE_RADIUS,
  }

  /**
   * 圖底部的三個地標，從左到右：相本桌、入口、禮金桌。
   * 入口對準紅毯走道的中線，賓客從門口看進去的方向就和圖上一致。
   */
  protected readonly marks = {
    album: {
      x: CENTER - 128,
      y: lastRowBottom() + 10,
      width: 72,
      height: 24,
      textX: CENTER - 92,
      textY: lastRowBottom() + 27,
    },
    gift: {
      x: CENTER + 56,
      y: lastRowBottom() + 10,
      width: 86,
      height: 24,
      textX: CENTER + 99,
      textY: lastRowBottom() + 27,
    },
    entry: {
      x: CENTER - 40,
      y: lastRowBottom() + 8,
      width: 80,
      height: 30,
      textX: CENTER,
      textY: lastRowBottom() + 21,
      subY: lastRowBottom() + 33,
      // 方塊下方的箭頭指向廳內，標出賓客進門後的走向；
      // 入口方塊只有一個走道寬，箭頭放不進方塊裡，改放在下緣。
      arrow:
        `M${CENTER} ${lastRowBottom() + 44} L${CENTER - 6} ${lastRowBottom() + 52} ` +
        `L${CENTER + 6} ${lastRowBottom() + 52} Z`,
    },
  }

  /** 一般桌。圈內上面是桌號、下面是類別（有備註的桌子改標備註），兩行一樣大。 */
  protected readonly tables = computed<readonly MapTable[]>(() => {
    const mine = this.highlight()
    return SEATING_TABLES.filter((t) => t.area !== 'main').map((t) => {
      const area = t.area as 'bride' | 'groom'
      const cx = COLUMN_X[area]
      const cy = rowY(t.row)
      const kind = t.group === 'friend' ? '朋友' : `${area === 'bride' ? '女方' : '男方'}親友`
      return {
        no: t.no,
        tone: t.group === 'friend' ? ('friend' as const) : area,
        cx,
        cy,
        label: t.note ?? kind,
        mine: t.no === mine,
        // 餐點需求標在色塊外側那一邊：中間留給從入口走過來的那條路線。
        diet:
          area === 'bride'
            ? this.dietOf(t.no, cx - TABLE_RADIUS - 9, cy, 'end')
            : this.dietOf(t.no, cx + TABLE_RADIUS + 9, cy, 'start'),
      }
    })
  })

  /** 主桌旁邊的蔬食與嬰兒椅，放在圖的最左邊，不壓到座位點與姓名。 */
  protected readonly mainDiet = computed<readonly MapDiet[]>(() =>
    this.dietOf(SEATING_MAIN_TABLE.no, 22, MAIN_CY),
  )

  /**
   * 主桌的 12 個座位點。排到人的位子是實心的；
   * 查詢的這位賓客有指定座位時，他那一點會更大、用主色標出來。
   */
  protected readonly mainSeats = computed<readonly MainSeat[]>(() => {
    const taken = this.store.peopleAt(SEATING_MAIN_TABLE.no)
    const mine = this.store.mainSeat()
    return ringOf(MAIN_CX, MAIN_CY, MAIN_SEAT_RING, SEATING_MAIN_TABLE.seats).map((dot, i) => ({
      cx: dot.cx,
      cy: dot.cy,
      taken: i < taken,
      mine: mine === i + 1,
    }))
  })

  /**
   * 查詢的這位賓客在主桌的名牌，貼在他那個座位點外側。
   * 不是主桌的人、或主桌座位表還沒排到他時是 null。
   */
  protected readonly mainSeatName = computed(() => {
    const seat = this.store.mainSeat()
    const party = this.store.selected()
    if (!seat || !party) {
      return null
    }
    const angle = (Math.PI * 2 * (seat - 1)) / SEATING_MAIN_TABLE.seats - Math.PI / 2
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    // 正上方與正下方的位子左右沒有偏向，名字改成置中掛在點的外面。
    const sideways = Math.abs(cos) > 0.2
    return {
      x: round(MAIN_CX + cos * (MAIN_SEAT_RING + 10)),
      y: round(MAIN_CY + sin * (MAIN_SEAT_RING + (sideways ? 10 : 18)) + (sin > 0 ? 9 : 0)),
      anchor: sideways ? (cos > 0 ? 'start' : 'end') : 'middle',
      label: party.name,
    }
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
        // 不寫桌數：那一欄的親戚桌後面還接著朋友桌，寫「4 桌」會被讀成整欄只有 4 桌。
        label: `${area === 'bride' ? '女方' : '男方'}親戚`,
        area,
      }
    }),
  )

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
    const stop = table.cx < CENTER ? table.cx + TABLE_RADIUS + 12 : table.cx - TABLE_RADIUS - 12
    return `${CENTER},${this.marks.entry.y} ${CENTER},${table.cy} ${stop},${table.cy}`
  })

  private readonly store = inject(SeatingStore)

  protected pick(no: number): void {
    if (this.interactive()) {
      this.tablePick.emit(no)
    }
  }

  /** 一桌的蔬食與嬰兒椅份數。兩個都沒有就不標，圖上少一行字。 */
  private dietOf(
    table: number,
    x: number,
    cy: number,
    anchor: 'start' | 'end' = 'start',
  ): readonly MapDiet[] {
    const items: { kind: 'veg' | 'baby'; label: string }[] = []
    const veg = this.store.vegetarianAt(table)
    const baby = this.store.babySeatsAt(table)
    if (veg > 0) {
      items.push({ kind: 'veg', label: `蔬食 ${veg}` })
    }
    if (baby > 0) {
      items.push({ kind: 'baby', label: `嬰兒椅 ${baby}` })
    }
    return items.map((item, i) => ({
      ...item,
      x,
      anchor,
      y: round(cy + (i - (items.length - 1) / 2) * 20 + 5.5),
    }))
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

/** 兩欄色塊的下緣。最後一排再往下留一點，桌子才不會壓在色塊邊線上。 */
function lastRowBottom(): number {
  const last = Math.max(...SEATING_TABLES.map((t) => t.row))
  return rowY(last) + ZONE_TAIL
}

/** 一圈均勻分布的點，用來畫主桌周圍的座位。第一個點在正上方，順時針。 */
function ringOf(
  cx: number,
  cy: number,
  radius: number,
  count: number,
): readonly { cx: number; cy: number }[] {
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
