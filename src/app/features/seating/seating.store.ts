import { Injectable, computed, signal } from '@angular/core'
import {
  SEATING_AREA_LABEL,
  SEATING_GROUP_LABEL,
  SEATING_MAIN_TABLE,
  SEATING_PARTIES,
  SEATING_TABLES,
  SeatingParty,
  SeatingTable,
} from '../../core/config/seating-data'

/** 座位查詢頁的四個畫面。 */
export type SeatingView = 'search' | 'result' | 'map' | 'list'

/** 一桌的說明文字，結果頁、平面圖的桌子資訊、完整座位表共用。 */
export interface SeatingTableInfo {
  table: SeatingTable
  /** 分區稱法，例如「A 區」。 */
  areaLabel: string
  /** 歸屬稱法，例如「男方親戚」。 */
  groupLabel: string
  /** 從入口走到這一桌的說明，講的是賓客進門後的左右手邊。 */
  route: string
  people: number
  /** 整桌都是蔬食餐點。 */
  vegetarian: boolean
  /** 那一桌的備註，例如「預備桌」。沒有備註時是 undefined。 */
  note?: string
}

/** 候選清單最多列幾位。再多就要賓客多打一個字，一次列太多反而選不出來。 */
const MAX_CANDIDATES = 8

/**
 * 座位查詢的狀態。
 *
 * 名單是建置時就寫死在前端的靜態常數，所以這裡沒有任何非同步與載入狀態。
 * 只掛在座位查詢頁的子樹（該元件的 providers），不是全站單例 ——
 * 喜帖本體完全不需要它，放 root 會讓每個進站的賓客都載這份名單。
 */
@Injectable()
export class SeatingStore {
  private readonly _query = signal('')
  private readonly _selected = signal<SeatingParty | null>(null)
  private readonly _view = signal<SeatingView>('search')
  private readonly _mapZoom = signal(1)
  private readonly _mapTable = signal<number | null>(null)

  readonly query = this._query.asReadonly()

  /** 賓客選定的那一組代表。還沒選或重新查詢時是 null。 */
  readonly selected = this._selected.asReadonly()

  readonly view = this._view.asReadonly()

  readonly mapZoom = this._mapZoom.asReadonly()

  /**
   * 平面圖畫面下方正在說明哪一桌。
   * 賓客沒點任何一桌時預設是自己那桌，沒查詢過就是主桌。
   */
  readonly mapTable = computed(
    () => this._mapTable() ?? this._selected()?.table ?? SEATING_MAIN_TABLE.no,
  )

  /**
   * 符合目前輸入的代表，最多 MAX_CANDIDATES 筆。
   * 空字串時回空陣列：一進站就列出整份名單，對賓客是雜訊也是不必要的曝光。
   */
  readonly candidates = computed<readonly SeatingParty[]>(() => {
    const q = this._query().replace(/\s+/g, '')
    if (!q) {
      return []
    }
    return this.matches(q).slice(0, MAX_CANDIDATES)
  })

  /** 符合但沒列出來的筆數，畫面據此提示「多打一個字會更準」。 */
  readonly overflowCount = computed(() => {
    const q = this._query().replace(/\s+/g, '')
    if (!q) {
      return 0
    }
    return Math.max(0, this.matches(q).length - MAX_CANDIDATES)
  })

  /** 有輸入卻一筆都對不上。這是同行家人自己來查時的常態，不是錯誤。 */
  readonly notFound = computed(
    () => this._query().replace(/\s+/g, '').length > 0 && this.candidates().length === 0,
  )

  /** 選定代表所在那一桌的說明。沒選定時是 null。 */
  readonly selectedInfo = computed<SeatingTableInfo | null>(() => {
    const party = this._selected()
    return party ? this.tableInfo(party.table) : null
  })

  /**
   * 查到的這位賓客在主桌的第幾個位子（1 起算，順時針）。
   * 不在主桌、或主桌座位表還沒排到他，都回 null —— 平面圖就不標座位。
   */
  readonly mainSeat = computed<number | null>(() => {
    const party = this._selected()
    if (!party || party.table !== SEATING_MAIN_TABLE.no) {
      return null
    }
    const index = SEATING_MAIN_TABLE.seatNames.findIndex(
      (name) => name !== '' && (name === party.name || party.aliases.includes(name)),
    )
    return index < 0 ? null : index + 1
  })

  /** 同桌其他家庭的代表。代表制名單沒有同行者姓名，只能列到代表這一層。 */
  readonly tableMates = computed<readonly SeatingParty[]>(() => {
    const party = this._selected()
    if (!party) {
      return []
    }
    return this.partiesAt(party.table).filter((x) => x !== party)
  })

  /**
   * 同桌其他代表的一句話。沒有別組時回 null。
   * 組成字串而不是讓樣板跑迴圈，是因為中間要夾頓號、人數要加「一家」，
   * 在樣板裡做會被迫用空白控制的註解把標籤擠在一起。
   */
  readonly tableMatesText = computed<string | null>(() => {
    const mates = this.tableMates()
    if (mates.length === 0) {
      return null
    }
    const parts = mates.map(
      (mate) => `${mate.name}${mate.people > 1 ? '一家' : ''}（${mate.people} 位）`,
    )
    return `同桌還有：${parts.join('、')}`
  })

  /**
   * 完整座位表的排序：自己那一桌排最前面，其餘照桌號。
   * 賓客翻這一頁多半是想確認自己那桌，把它放第一個就不必自己找。
   */
  readonly orderedTables = computed<readonly number[]>(() => {
    const all = SEATING_TABLES.map((t) => t.no)
    const mine = this._selected()?.table
    if (!mine) {
      return all
    }
    return [mine, ...all.filter((no) => no !== mine)]
  })

  private readonly partiesByTable = computed(() => {
    const map = new Map<number, SeatingParty[]>()
    for (const party of SEATING_PARTIES) {
      const list = map.get(party.table)
      if (list) {
        list.push(party)
      } else {
        map.set(party.table, [party])
      }
    }
    return map
  })

  setQuery(value: string): void {
    this._query.set(value)
  }

  /** 選定一組代表並翻到結果頁。 */
  select(party: SeatingParty): void {
    this._selected.set(party)
    this._view.set('result')
  }

  /** 回到查詢畫面重新查別人，順手清掉上一次的輸入與結果。 */
  restart(): void {
    this._query.set('')
    this._selected.set(null)
    this._view.set('search')
  }

  /** 翻到平面圖時把點選過的桌子清掉，讓它回到說明自己那一桌。 */
  goTo(view: SeatingView): void {
    if (view === 'map') {
      this._mapTable.set(null)
    }
    this._view.set(view)
  }

  pickMapTable(table: number): void {
    this._mapTable.set(table)
  }

  setMapZoom(zoom: number): void {
    this._mapZoom.set(zoom)
  }

  /** 一桌有哪些代表的一句話，平面圖下方的桌子說明用。 */
  partyListText(table: number): string {
    const parties = this.partiesAt(table)
    if (parties.length === 0) {
      return '—'
    }
    return parties.map((party) => `${party.name}（${party.people} 位）`).join('、')
  }

  partiesAt(table: number): readonly SeatingParty[] {
    return this.partiesByTable().get(table) ?? []
  }

  peopleAt(table: number): number {
    return this.partiesAt(table).reduce((sum, party) => sum + party.people, 0)
  }

  /** 一桌總共幾份蔬食套餐。0 代表那一桌沒有人點蔬食。 */
  vegetarianAt(table: number): number {
    return this.partiesAt(table).reduce((sum, party) => sum + party.vegetarian, 0)
  }

  /** 一桌要幾組嬰兒椅＋餐具。 */
  babySeatsAt(table: number): number {
    return this.partiesAt(table).reduce((sum, party) => sum + (party.babySeats ?? 0), 0)
  }

  /**
   * 整桌都是蔬食餐點。
   * 只有每一組的蔬食份數都等於人數才算，否則是個別幾位吃蔬食，講法不一樣。
   */
  isVegetarianTable(table: number): boolean {
    const parties = this.partiesAt(table)
    return parties.length > 0 && parties.every((party) => party.vegetarian === party.people)
  }

  tableInfo(table: number): SeatingTableInfo {
    const found = SEATING_TABLES.find((t) => t.no === table) ?? SEATING_TABLES[0]
    return {
      table: found,
      areaLabel: SEATING_AREA_LABEL[found.area],
      groupLabel: SEATING_GROUP_LABEL[found.area][found.group],
      route: this.routeOf(found),
      people: this.peopleAt(table),
      vegetarian: this.isVegetarianTable(table),
      note: found.note,
    }
  }

  private matches(query: string): readonly SeatingParty[] {
    return SEATING_PARTIES.filter(
      (party) => party.name.includes(query) || party.aliases.some((alias) => alias.includes(query)),
    )
  }

  private routeOf(table: SeatingTable): string {
    if (table.no === SEATING_MAIN_TABLE.no) {
      return '舞台正前方中央'
    }
    const hand = table.area === 'bride' ? '左' : '右'
    return `進門後${hand}手邊，從前往後第 ${table.row} 排`
  }
}
