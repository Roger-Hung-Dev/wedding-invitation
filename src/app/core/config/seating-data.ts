/** 桌子所在的分區。main 是舞台正前方的主桌，不屬於左右任何一欄。 */
export type SeatingArea = 'main' | 'groom' | 'bride'

/** 桌子的賓客類別。親戚桌排在靠主桌的前排，朋友桌排在後排。 */
export type SeatingGroup = 'main' | 'relative' | 'friend'

export interface SeatingTable {
  no: number
  area: SeatingArea
  group: SeatingGroup
  /**
   * 同一欄由前（靠主桌）往後數第幾排，從 1 起算。
   * 左右兩欄同一排齊高，所以這個號碼兩欄是對得上的。
   * 主桌固定為 0，它不在任何一欄的排序裡。
   */
  row: number
  /** 標在圖上那一桌旁邊的備註，例如「預備桌」。 */
  note?: string
}

export interface SeatingParty {
  /** 當初回覆出席的那位代表的姓名，查詢比對的主鍵。 */
  name: string
  /**
   * 代表的其他叫法（綽號、稱謂、少一個字的簡稱）。
   * 一位代表可以掛好幾個，賓客打任何一個都查得到同一筆。
   */
  aliases: readonly string[]
  table: number
  /** 這一組（含代表本人）共幾位。代表制名單沒有同行者的姓名，只有人數。 */
  people: number
  /** 這一組裡有幾位是蔬食餐點。等於 people 時結果頁會改口說整組都是蔬食。 */
  vegetarian: number
  /** 與新人的關係。同名同姓時，這是賓客唯一能自己分辨的依據。 */
  relation: string
  /** 這一組要幾組嬰兒椅＋餐具。沒有就不填，平面圖那一桌也不會標。 */
  babySeats?: number
}

/**
 * 主桌的桌號、席數與指定座位。
 *
 * seatNames 的第 0 筆是 1 號位（靠舞台那一側的正上方），之後順時針。
 * 空字串代表那個位子還沒指定人。賓客查到自己是主桌的人時，
 * 平面圖會把他那個位子點亮並標上姓名。
 *
 * TODO: 目前是假資料，等統籌端給正式的主桌座位表後整份替換。
 */
export const SEATING_MAIN_TABLE = {
  no: 1,
  seats: 12,
  seatNames: ['李文雄', '洪志明', '', '', '', '', '', '', '', '', '', ''],
} as const

/**
 * 宴會廳的桌子配置（以統籌端 wedding-prep-hub 的平面圖為準）。
 *
 * 兩欄固定排距、同一排左右齊高：左欄先排完女方親戚、右欄先排完男方親戚，
 * 朋友桌不分男女方，接在親戚後面從空出來的位置開始排。
 *
 * 桌號依位置走 Z 字：主桌 1，之後每一排先左後右（第 1 排左 2、右 3，
 * 第 2 排左 4、右 5…）。這樣賓客在現場由前往後數排就能對上桌號，
 * 不必先分辨自己在哪一側。
 */
export const SEATING_TABLES: readonly SeatingTable[] = [
  { no: SEATING_MAIN_TABLE.no, area: 'main', group: 'main', row: 0 },

  { no: 2, area: 'bride', group: 'relative', row: 1 },
  { no: 3, area: 'groom', group: 'relative', row: 1 },

  { no: 4, area: 'bride', group: 'relative', row: 2 },
  { no: 5, area: 'groom', group: 'relative', row: 2 },

  { no: 6, area: 'bride', group: 'relative', row: 3 },
  { no: 7, area: 'groom', group: 'relative', row: 3 },

  { no: 8, area: 'bride', group: 'relative', row: 4 },
  { no: 9, area: 'groom', group: 'relative', row: 4 },

  // 左欄的女方親戚到這裡排完，第 5 排左邊換成朋友桌；
  // 右欄的男方親戚多一桌，所以右邊的朋友桌晚一排才接上。
  { no: 10, area: 'bride', group: 'friend', row: 5 },
  { no: 11, area: 'groom', group: 'relative', row: 5 },

  { no: 12, area: 'bride', group: 'friend', row: 6 },
  { no: 13, area: 'groom', group: 'friend', row: 6 },

  { no: 14, area: 'bride', group: 'friend', row: 7 },
  { no: 15, area: 'groom', group: 'friend', row: 7, note: '預備桌' },
]

/** 分區在畫面上的稱法。男方 A 區、女方 B 區沿用喜帖文案（CONTENT-GUIDE 的座位說明）。 */
export const SEATING_AREA_LABEL: Record<SeatingArea, string> = {
  main: '主桌',
  groom: 'A 區',
  bride: 'B 區',
}

/**
 * 桌子的歸屬稱法，結果頁與座位表都用這一組字。
 * 朋友桌不分男女方，所以兩側都只說「朋友」——
 * 那一桌是排在哪一欄是位置問題，不代表坐的人屬於哪一方。
 */
export const SEATING_GROUP_LABEL: Record<SeatingArea, Record<SeatingGroup, string>> = {
  main: { main: '雙方家長', relative: '雙方家長', friend: '雙方家長' },
  groom: { main: '男方親友', relative: '男方親戚', friend: '朋友' },
  bride: { main: '女方親友', relative: '女方親戚', friend: '朋友' },
}

/**
 * 座位名單。
 *
 * TODO: 目前是假資料，等使用者給正式名單後整份替換（只需要改這個常數，其餘程式不必動）。
 *     每桌人數對上統籌端的桌數清單：主桌 12 位，
 *     女方親戚 4 桌 40 人（2、4、6、8）、男方親戚 5 桌 50 人（3、5、7、9、11）、
 *     朋友 4 桌 39 人（10、12、13、14），共 141 位；第 15 桌是預備桌，所以沒有人。
 *     女方親戚桌整桌蔬食，照喜帖文案的設定。
 */
export const SEATING_PARTIES: readonly SeatingParty[] = [
  {
    name: '洪志明',
    aliases: ['洪爸爸'],
    table: 1,
    people: 6,
    vegetarian: 0,
    relation: '男方・家長',
  },
  {
    name: '李文雄',
    aliases: ['李爸爸'],
    table: 1,
    people: 6,
    vegetarian: 1,
    relation: '女方・家長',
  },

  {
    name: '李淑惠',
    aliases: ['大阿姨'],
    table: 2,
    people: 4,
    vegetarian: 4,
    relation: '女方・大阿姨',
  },
  { name: '李建中', aliases: [], table: 2, people: 3, vegetarian: 3, relation: '女方・堂叔' },
  {
    name: '吳月娥',
    aliases: ['月娥姨婆'],
    table: 2,
    people: 3,
    vegetarian: 3,
    relation: '女方・姑婆',
  },

  {
    name: '洪文彬',
    aliases: ['洪二伯', '二伯'],
    table: 3,
    people: 4,
    vegetarian: 0,
    relation: '男方・二伯',
  },
  {
    name: '洪麗華',
    aliases: ['洪姑姑'],
    table: 3,
    people: 3,
    vegetarian: 1,
    relation: '男方・姑姑',
  },
  { name: '洪明德', aliases: [], table: 3, people: 3, vegetarian: 0, relation: '男方・堂哥' },

  {
    name: '李秀英',
    aliases: ['秀英姨婆'],
    table: 4,
    people: 4,
    vegetarian: 4,
    relation: '女方・姨婆',
  },
  { name: '李文傑', aliases: [], table: 4, people: 3, vegetarian: 3, relation: '女方・伯父' },
  { name: '王怡婷', aliases: [], table: 4, people: 3, vegetarian: 3, relation: '女方・表姊' },

  { name: '洪國榮', aliases: ['三叔'], table: 5, people: 4, vegetarian: 0, relation: '男方・三叔' },
  {
    name: '黃秀蘭',
    aliases: ['秀蘭阿姨'],
    table: 5,
    people: 3,
    vegetarian: 2,
    relation: '男方・舅媽',
  },
  { name: '洪淑芬', aliases: [], table: 5, people: 3, vegetarian: 0, relation: '男方・表姊' },

  {
    name: '李志強',
    aliases: ['李舅舅', '舅舅'],
    table: 6,
    people: 5,
    vegetarian: 5,
    relation: '女方・舅舅',
  },
  { name: '李淑芬', aliases: [], table: 6, people: 2, vegetarian: 2, relation: '女方・表妹' },
  { name: '李麗華', aliases: [], table: 6, people: 3, vegetarian: 3, relation: '女方・姑姑' },

  {
    name: '洪俊宏',
    aliases: [],
    table: 7,
    people: 5,
    vegetarian: 0,
    relation: '男方・堂弟',
    babySeats: 1,
  },
  {
    name: '李春桃',
    aliases: ['春桃姨婆'],
    table: 7,
    people: 2,
    vegetarian: 1,
    relation: '男方・姨婆',
  },
  { name: '洪建安', aliases: [], table: 7, people: 3, vegetarian: 0, relation: '男方・表哥' },

  { name: '李春美', aliases: ['二姨'], table: 8, people: 4, vegetarian: 4, relation: '女方・二姨' },
  {
    name: '林秀月',
    aliases: ['秀月舅媽'],
    table: 8,
    people: 3,
    vegetarian: 3,
    relation: '女方・舅媽',
  },
  { name: '李宗翰', aliases: [], table: 8, people: 3, vegetarian: 3, relation: '女方・表弟' },

  {
    name: '高進財',
    aliases: ['高伯伯'],
    table: 9,
    people: 4,
    vegetarian: 0,
    relation: '男方・鄰居',
  },
  {
    name: '徐玉梅',
    aliases: ['玉梅阿姨'],
    table: 9,
    people: 2,
    vegetarian: 1,
    relation: '男方・鄰居',
  },
  { name: '葉文傑', aliases: [], table: 9, people: 3, vegetarian: 0, relation: '男方・鄰居' },
  { name: '洪美玲', aliases: [], table: 9, people: 1, vegetarian: 0, relation: '男方・表妹' },

  {
    name: '李雅婷',
    aliases: ['雅婷'],
    table: 10,
    people: 2,
    vegetarian: 0,
    relation: '新娘・大學同學',
  },
  { name: '郭欣怡', aliases: [], table: 10, people: 2, vegetarian: 1, relation: '新娘・大學同學' },
  { name: '李淑芬', aliases: [], table: 10, people: 2, vegetarian: 0, relation: '新娘・前同事' },
  { name: '馮詩涵', aliases: [], table: 10, people: 1, vegetarian: 0, relation: '新娘・大學同學' },
  { name: '鄒宜芳', aliases: [], table: 10, people: 3, vegetarian: 0, relation: '新娘・高中同學' },

  {
    name: '賴阿春',
    aliases: ['阿春姨'],
    table: 11,
    people: 3,
    vegetarian: 1,
    relation: '男方・鄰居',
  },
  { name: '白淑貞', aliases: [], table: 11, people: 2, vegetarian: 0, relation: '男方・鄰居' },
  { name: '田文昌', aliases: [], table: 11, people: 4, vegetarian: 0, relation: '男方・鄰居' },
  { name: '洪秀枝', aliases: [], table: 11, people: 1, vegetarian: 0, relation: '男方・姑婆' },

  {
    name: '張志豪',
    aliases: ['阿豪'],
    table: 12,
    people: 2,
    vegetarian: 0,
    relation: '新郎・大學同學',
  },
  {
    name: '林冠宇',
    aliases: ['冠宇'],
    table: 12,
    people: 2,
    vegetarian: 0,
    relation: '新郎・大學同學',
  },
  { name: '吳佩珊', aliases: [], table: 12, people: 2, vegetarian: 1, relation: '新郎・大學同學' },
  { name: '許立翔', aliases: [], table: 12, people: 2, vegetarian: 0, relation: '新郎・高中同學' },
  { name: '鍾孟儒', aliases: [], table: 12, people: 2, vegetarian: 0, relation: '新郎・高中同學' },

  {
    name: '陳建志',
    aliases: ['阿志', '建志', '陳大哥'],
    table: 13,
    people: 3,
    vegetarian: 1,
    relation: '新郎・公司同事',
  },
  { name: '王柏翰', aliases: [], table: 13, people: 2, vegetarian: 0, relation: '新郎・公司同事' },
  { name: '劉怡君', aliases: [], table: 13, people: 2, vegetarian: 0, relation: '新郎・公司同事' },
  {
    name: '洪崇文',
    aliases: [],
    table: 13,
    people: 3,
    vegetarian: 0,
    relation: '新郎・公司同事',
    babySeats: 1,
  },

  { name: '鄭皓文', aliases: [], table: 14, people: 2, vegetarian: 0, relation: '新郎・社團' },
  {
    name: '蔡宗翰',
    aliases: ['宗翰'],
    table: 14,
    people: 1,
    vegetarian: 0,
    relation: '新郎・社團',
  },
  { name: '周筱婷', aliases: [], table: 14, people: 2, vegetarian: 2, relation: '新郎・社團' },
  { name: '謝明倫', aliases: [], table: 14, people: 2, vegetarian: 0, relation: '新郎・社團' },
  { name: '賴冠霖', aliases: [], table: 14, people: 2, vegetarian: 0, relation: '新郎・社團' },
]

/** 查不到時的引導文案。代表制名單沒有同行者姓名，同行家人自己來查一定查不到。 */
export const SEATING_TEXT = {
  askName: '請問大名是？',
  askNameHint: '輸入姓名，打一個字就會跳候選',
  notFoundLead: '如果是家人幫您一起報名的，請改用當初回覆的那位家人姓名查詢。',
  notFoundTail: '還是找不到的話，現場招待人員會幫您查。',
  matesCaption: '因為是由各家代表回覆，這裡只列出其他家庭的代表。',
} as const
