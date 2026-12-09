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
  /** 這一組要幾張嬰兒坐椅。沒有就不寫，查詢結果也不會出現那一行。 */
  babySeats?: number
  /** 與新人的關係。同名同姓時，這是賓客唯一能自己分辨的依據。 */
  relation: string
}

interface SeatingMainTable {
  no: number
  seats: number
  /** 空字串代表那個位子還沒指定人。 */
  seatNames: readonly string[]
}

/**
 * 主桌的桌號、席數與指定座位。
 *
 * seatNames 的第 0 筆是 1 號位（靠舞台那一側的正上方），之後順時針。
 * 空字串代表那個位子還沒指定人。賓客查到自己是主桌的人時，
 * 平面圖會把他那個位子點亮並標上姓名。
 *
 * 許文周沒有座位號（名單上列在座位表外），所以不在這裡，
 * 只以一筆 party 記在 1 桌 —— 他查得到桌號，平面圖不標位子。
 */
export const SEATING_MAIN_TABLE: SeatingMainTable = {
  no: 1,
  seats: 12,
  seatNames: [
    '洪承孝',
    '洪進源',
    '柯麗香',
    '洪進卿',
    '梁永泉',
    '林水順',
    '許山林',
    '黃清風',
    '李宗昆',
    '許艷眞',
    '李宗敏',
    '李怡安',
  ],
}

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

/**
 * 桌子的歸屬稱法，結果頁與座位表都用這一組字。
 * 朋友桌不分男女方，所以兩側都只說「朋友」——
 * 那一桌是排在哪一欄是位置問題，不代表坐的人屬於哪一方。
 */
export const SEATING_GROUP_LABEL: Record<SeatingArea, Record<SeatingGroup, string>> = {
  main: { main: '雙方家長', relative: '雙方家長', friend: '雙方家長' },
  groom: { main: '男方親友', relative: '男方親友', friend: '朋友' },
  bride: { main: '女方親友', relative: '女方親友', friend: '朋友' },
}

/**
 * 座位名單（12/12 晚宴・第 2 廳・洪李府喜宴，依統籌端的招待核對名單）。
 *
 * 名單是代表制：一筆代表一組，people 是那一組（含代表本人）的人數。
 * 主桌照座位號一人一筆，所以每一筆都是 1 位。
 * 共 141 位 —— 主桌 13、女方親友 39（2、4、6、8 桌）、
 * 男方親友 50（3、5、7、9、11 桌）、朋友 39（10、12、13、14 桌）；
 * 第 15 桌是預備桌，還沒填名單。
 *
 * 姓名一律照核對名單上的字面，不自行縮寫、拆解或補別名 ——
 * 現場招待是拿這份名單核對的，兩邊的字要一模一樣。
 *
 * TODO: 核對名單沒有標蔬食，所以 vegetarian 全部先填 0，
 *     查詢結果不會出現「蔬食桌」。統籌端確認哪幾位要蔬食後再補。
 */
export const SEATING_PARTIES: readonly SeatingParty[] = [
  // 1 桌・主桌
  { name: '洪承孝', aliases: [], table: 1, people: 1, vegetarian: 0, relation: '主桌' },
  { name: '洪進源', aliases: [], table: 1, people: 1, vegetarian: 0, relation: '主桌' },
  { name: '柯麗香', aliases: [], table: 1, people: 1, vegetarian: 0, relation: '主桌' },
  { name: '洪進卿', aliases: [], table: 1, people: 1, vegetarian: 0, relation: '主桌' },
  { name: '梁永泉', aliases: [], table: 1, people: 1, vegetarian: 0, relation: '主桌' },
  { name: '林水順', aliases: [], table: 1, people: 1, vegetarian: 0, relation: '主桌' },
  { name: '許山林', aliases: [], table: 1, people: 1, vegetarian: 0, relation: '主桌' },
  { name: '黃清風', aliases: [], table: 1, people: 1, vegetarian: 0, relation: '主桌' },
  { name: '李宗昆', aliases: [], table: 1, people: 1, vegetarian: 0, relation: '主桌' },
  { name: '許艷眞', aliases: [], table: 1, people: 1, vegetarian: 0, relation: '主桌' },
  { name: '李宗敏', aliases: [], table: 1, people: 1, vegetarian: 0, relation: '主桌' },
  { name: '李怡安', aliases: [], table: 1, people: 1, vegetarian: 0, relation: '主桌' },
  { name: '許文周', aliases: [], table: 1, people: 1, vegetarian: 0, relation: '主桌' },

  // 2 桌・女方親友席
  { name: '李權恆', aliases: [], table: 2, people: 2, vegetarian: 0, relation: '女方親友席・2 桌' },
  {
    name: '楊凡逸(二姑/二姑丈)',
    aliases: [],
    table: 2,
    people: 2,
    vegetarian: 0,
    relation: '女方親友席・2 桌',
  },
  {
    name: '李宗昆家',
    aliases: [],
    table: 2,
    people: 4,
    vegetarian: 0,
    babySeats: 1,
    relation: '女方親友席・2 桌',
  },
  {
    name: '李奕承',
    aliases: [],
    table: 2,
    people: 2,
    vegetarian: 0,
    babySeats: 1,
    relation: '女方親友席・2 桌',
  },

  // 3 桌・男方親友席
  {
    name: '洪佳琪',
    aliases: [],
    table: 3,
    people: 5,
    vegetarian: 0,
    babySeats: 1,
    relation: '男方親友席・3 桌',
  },
  { name: '洪慧瑩', aliases: [], table: 3, people: 4, vegetarian: 0, relation: '男方親友席・3 桌' },
  { name: '洪麗美', aliases: [], table: 3, people: 1, vegetarian: 0, relation: '男方親友席・3 桌' },

  // 4 桌・女方親友席
  {
    name: '楊凡逸',
    aliases: [],
    table: 4,
    people: 2,
    vegetarian: 0,
    babySeats: 2,
    relation: '女方親友席・4 桌',
  },
  { name: '胡力升', aliases: [], table: 4, people: 7, vegetarian: 0, relation: '女方親友席・4 桌' },

  // 5 桌・男方親友席
  {
    name: '洪鳳珠',
    aliases: [],
    table: 5,
    people: 10,
    vegetarian: 0,
    relation: '男方親友席・5 桌',
  },

  // 6 桌・女方親友席
  { name: '李麗芳', aliases: [], table: 6, people: 5, vegetarian: 0, relation: '女方親友席・6 桌' },
  { name: '許雪', aliases: [], table: 6, people: 4, vegetarian: 0, relation: '女方親友席・6 桌' },
  { name: '許燕蕙', aliases: [], table: 6, people: 1, vegetarian: 0, relation: '女方親友席・6 桌' },

  // 7 桌・男方親友席
  {
    name: '黃慶淵',
    aliases: [],
    table: 7,
    people: 10,
    vegetarian: 0,
    relation: '男方親友席・7 桌',
  },

  // 8 桌・女方親友席
  { name: '李怡如', aliases: [], table: 8, people: 2, vegetarian: 0, relation: '女方親友席・8 桌' },
  { name: '陳文達', aliases: [], table: 8, people: 1, vegetarian: 0, relation: '女方親友席・8 桌' },
  { name: '許艷鈴', aliases: [], table: 8, people: 1, vegetarian: 0, relation: '女方親友席・8 桌' },
  { name: '許蕙蓉', aliases: [], table: 8, people: 1, vegetarian: 0, relation: '女方親友席・8 桌' },
  { name: '陳文志', aliases: [], table: 8, people: 2, vegetarian: 0, relation: '女方親友席・8 桌' },
  { name: '林佳儀', aliases: [], table: 8, people: 2, vegetarian: 0, relation: '女方親友席・8 桌' },
  { name: '劉怡伶', aliases: [], table: 8, people: 1, vegetarian: 0, relation: '女方親友席・8 桌' },

  // 9 桌・男方親友席
  {
    name: '洪佳麗',
    aliases: [],
    table: 9,
    people: 8,
    vegetarian: 0,
    babySeats: 1,
    relation: '男方親友席・9 桌',
  },
  { name: '洪俊智', aliases: [], table: 9, people: 2, vegetarian: 0, relation: '男方親友席・9 桌' },

  // 10 桌・朋友席
  { name: '楊懋勳', aliases: [], table: 10, people: 1, vegetarian: 0, relation: '朋友席・10 桌' },
  { name: '黃依涵', aliases: [], table: 10, people: 1, vegetarian: 0, relation: '朋友席・10 桌' },
  { name: '石映恆', aliases: [], table: 10, people: 1, vegetarian: 0, relation: '朋友席・10 桌' },
  { name: '薛光智', aliases: [], table: 10, people: 1, vegetarian: 0, relation: '朋友席・10 桌' },
  { name: '陳姵勳', aliases: [], table: 10, people: 1, vegetarian: 0, relation: '朋友席・10 桌' },
  { name: '鄭雅文', aliases: [], table: 10, people: 1, vegetarian: 0, relation: '朋友席・10 桌' },
  { name: '歐陽婉鈺', aliases: [], table: 10, people: 1, vegetarian: 0, relation: '朋友席・10 桌' },
  { name: '郭芃妤', aliases: [], table: 10, people: 1, vegetarian: 0, relation: '朋友席・10 桌' },
  { name: '洪婉禎', aliases: [], table: 10, people: 1, vegetarian: 0, relation: '朋友席・10 桌' },
  { name: '邱瑋菁', aliases: [], table: 10, people: 1, vegetarian: 0, relation: '朋友席・10 桌' },

  // 11 桌・男方親友席
  {
    name: '高秀琳',
    aliases: [],
    table: 11,
    people: 1,
    vegetarian: 0,
    relation: '男方親友席・11 桌',
  },
  {
    name: '梁永泉家',
    aliases: [],
    table: 11,
    people: 3,
    vegetarian: 0,
    babySeats: 1,
    relation: '男方親友席・11 桌',
  },
  {
    name: '柯嘉和',
    aliases: [],
    table: 11,
    people: 2,
    vegetarian: 0,
    relation: '男方親友席・11 桌',
  },
  {
    name: '柯嘉換',
    aliases: [],
    table: 11,
    people: 4,
    vegetarian: 0,
    relation: '男方親友席・11 桌',
  },

  // 12 桌・朋友席
  { name: '張仕霖', aliases: [], table: 12, people: 1, vegetarian: 0, relation: '朋友席・12 桌' },
  { name: '林昶亨', aliases: [], table: 12, people: 2, vegetarian: 0, relation: '朋友席・12 桌' },
  { name: '楊季軒', aliases: [], table: 12, people: 1, vegetarian: 0, relation: '朋友席・12 桌' },
  { name: '張鈺涵', aliases: [], table: 12, people: 1, vegetarian: 0, relation: '朋友席・12 桌' },
  { name: '余沛蕎', aliases: [], table: 12, people: 1, vegetarian: 0, relation: '朋友席・12 桌' },
  { name: '李佩蓁', aliases: [], table: 12, people: 1, vegetarian: 0, relation: '朋友席・12 桌' },
  { name: '柯建宏', aliases: [], table: 12, people: 2, vegetarian: 0, relation: '朋友席・12 桌' },

  // 13 桌・朋友席
  { name: '劉鎮豪', aliases: [], table: 13, people: 2, vegetarian: 0, relation: '朋友席・13 桌' },
  { name: '林子怡', aliases: [], table: 13, people: 2, vegetarian: 0, relation: '朋友席・13 桌' },
  { name: '解智華', aliases: [], table: 13, people: 1, vegetarian: 0, relation: '朋友席・13 桌' },
  { name: '趙元渝', aliases: [], table: 13, people: 1, vegetarian: 0, relation: '朋友席・13 桌' },
  { name: '蔡誠昇', aliases: [], table: 13, people: 1, vegetarian: 0, relation: '朋友席・13 桌' },
  { name: '陳泓羲', aliases: [], table: 13, people: 1, vegetarian: 0, relation: '朋友席・13 桌' },
  { name: '劉祐誠', aliases: [], table: 13, people: 1, vegetarian: 0, relation: '朋友席・13 桌' },
  { name: '劉瑋哲', aliases: [], table: 13, people: 1, vegetarian: 0, relation: '朋友席・13 桌' },

  // 14 桌・朋友席
  { name: '梁夢慈', aliases: [], table: 14, people: 1, vegetarian: 0, relation: '朋友席・14 桌' },
  { name: '陳如欽', aliases: [], table: 14, people: 2, vegetarian: 0, relation: '朋友席・14 桌' },
  { name: '林亮宇', aliases: [], table: 14, people: 1, vegetarian: 0, relation: '朋友席・14 桌' },
  { name: '沈俊廷', aliases: [], table: 14, people: 1, vegetarian: 0, relation: '朋友席・14 桌' },
  { name: '羅文滕', aliases: [], table: 14, people: 1, vegetarian: 0, relation: '朋友席・14 桌' },
  { name: '李奕承', aliases: [], table: 14, people: 2, vegetarian: 0, relation: '朋友席・14 桌' },
  { name: '李矞翔', aliases: [], table: 14, people: 1, vegetarian: 0, relation: '朋友席・14 桌' },
  { name: '張峻瑋', aliases: [], table: 14, people: 1, vegetarian: 0, relation: '朋友席・14 桌' },
]

/** 查不到時的引導文案。代表制名單沒有同行者姓名，同行家人自己來查一定查不到。 */
export const SEATING_TEXT = {
  askName: '請問大名是？',
  askNameHint: '輸入姓名，打一個字就會跳候選',
  notFoundLead: '如果是家人幫您一起報名的，請改用當初回覆的那位家人姓名查詢。',
  notFoundTail: '還是找不到的話，現場招待人員會幫您查。',
  matesCaption: '因為是由各家代表回覆，這裡只列出其他家庭的代表。',
} as const
