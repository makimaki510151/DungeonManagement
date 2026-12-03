/** ダンジョン裏方・魔物供給カンパニー — 静的データ */

export const FLOORS = 4;
export const ROOMS = 4;
export const START_GOLD = 680;
export const START_REP = 46;
export const START_KP = 0;
export const ENTRANCE_FEE = 8;
export const SAVE_KEY = "dsc-company-v1";
export const GOAL_DAY = 12;
export const GOAL_GOLD = 1500;
export const GOAL_REP = 60;

export const FLOOR_NAMES = ["浅層", "中層", "深層", "最深"];

export const CATALOG = [
  {
    id: "slime",
    name: "スライム",
    emoji: "🟢",
    kind: "monster",
    cost: 48,
    upkeep: 5,
    kp: 0,
    threat: 22,
    blurb: "初仕事向きの契約社員。慎重な客でも、一戦なら踏み込む。",
  },
  {
    id: "goblin",
    name: "ゴブリン",
    emoji: "👺",
    kind: "monster",
    cost: 92,
    upkeep: 8,
    kp: 3,
    threat: 28,
    blurb: "スライムでは動じない傭兵の財布を開かせる中堅戦力。",
  },
  {
    id: "wolf",
    name: "ウルフ",
    emoji: "🐺",
    kind: "monster",
    cost: 128,
    upkeep: 11,
    kp: 5,
    threat: 34,
    blurb: "速くて痛い。見習いの撤退ラインを越えやすい。",
  },
  {
    id: "wisp",
    name: "ウィスプ",
    emoji: "👻",
    kind: "monster",
    cost: 156,
    upkeep: 12,
    kp: 7,
    threat: 36,
    ignoreDef: true,
    blurb: "防御を無視する。重装備の猛者向け。脆い客は門前で帰る。",
  },
  {
    id: "orc",
    name: "オーク",
    emoji: "👹",
    kind: "monster",
    cost: 198,
    upkeep: 16,
    kp: 8,
    threat: 48,
    blurb: "殺傷力が高い。入口に置くと客が全員引き返す。",
  },
  {
    id: "mimic",
    name: "ミミック",
    emoji: "📦",
    kind: "monster",
    cost: 148,
    upkeep: 11,
    kp: 9,
    threat: 40,
    disguise: true,
    blurb: "宝箱のふりをする。欲深い客は中身を読まずに飛びつく。",
  },
  {
    id: "spike",
    name: "棘の罠",
    emoji: "📌",
    kind: "trap",
    cost: 36,
    upkeep: 3,
    kp: 0,
    power: 16,
    blurb: "安価な追撃。薬のあとに置くと、興奮したまま帰していく。",
  },
  {
    id: "poison",
    name: "毒針",
    emoji: "☠️",
    kind: "trap",
    cost: 74,
    upkeep: 5,
    kp: 4,
    power: 8,
    poisonDmg: 6,
    poisonTurns: 3,
    blurb: "その場は軽い。あとから効いて、薬を何度も買わせる。",
  },
  {
    id: "pit",
    name: "落とし穴",
    emoji: "🕳️",
    kind: "trap",
    cost: 84,
    upkeep: 6,
    kp: 5,
    power: 26,
    blurb: "一撃が重い。体力の残っていない客はドアの前で踵を返す。",
  },
  {
    id: "potion",
    name: "薬屋",
    emoji: "🧪",
    kind: "shop",
    cost: 72,
    upkeep: 4,
    kp: 0,
    price: 36,
    heal: 14,
    wholesale: 10,
    blurb: "儲けの本丸。傷ついてから置かないと、誰も買わない。",
  },
  {
    id: "clinic",
    name: "高級医療所",
    emoji: "💊",
    kind: "shop",
    cost: 160,
    upkeep: 7,
    kp: 6,
    price: 72,
    heal: 32,
    wholesale: 24,
    blurb: "高い薬を一瓶。富豪の財布をまとめて抜く。",
  },
  {
    id: "inn",
    name: "簡易宿舎",
    emoji: "⛺",
    kind: "inn",
    cost: 124,
    upkeep: 6,
    kp: 6,
    price: 64,
    blurb: "全回復の安心を売る。死なせにくいが、スリルの評判は伸びない。",
  },
  {
    id: "toll",
    name: "料金所",
    emoji: "🪙",
    kind: "toll",
    cost: 52,
    upkeep: 2,
    kp: 3,
    toll: 12,
    tollDmg: 14,
    blurb: "一度だけ払う客が多い。所持金の3割を超えると、慎重な客は引き返す。",
  },
  {
    id: "lure",
    name: "宣伝旗",
    emoji: "🚩",
    kind: "lure",
    cost: 40,
    upkeep: 2,
    kp: 2,
    lureRooms: 3,
    blurb: "「この先に大当たり」。次の3部屋、客の慎重さが緩む。",
  },
  {
    id: "curse",
    name: "呪いの間",
    emoji: "🔮",
    kind: "curse",
    cost: 108,
    upkeep: 5,
    kp: 7,
    power: 10,
    healCut: 0.55,
    curseTurns: 4,
    blurb: "回復効率が落ち、同じ傷でも薬を多く買っていく。",
  },
];

export const CATALOG_BY_ID = Object.fromEntries(CATALOG.map((u) => [u.id, u]));

export const GROUPS = [
  { id: "all", name: "すべて" },
  { id: "monster", name: "魔物" },
  { id: "trap", name: "罠" },
  { id: "facility", name: "施設" },
];

export const ARCHETYPES = {
  rookie: {
    id: "rookie",
    label: "見習い",
    emoji: "🧑",
    hp: [38, 44],
    atk: [8, 9],
    def: [1, 3],
    gold: [78, 100],
    caution: 0.64,
    greed: 0.34,
    buyLine: 0.8,
    regen: 0,
    weight: (rep) => (rep < 82 ? 3.2 : 2),
  },
  merc: {
    id: "merc",
    label: "傭兵",
    emoji: "🗡️",
    hp: [54, 66],
    atk: [11, 14],
    def: [3, 5],
    gold: [96, 132],
    caution: 0.44,
    greed: 0.48,
    buyLine: 0.7,
    regen: 0,
    weight: () => 3,
  },
  noble: {
    id: "noble",
    label: "富豪",
    emoji: "🎩",
    hp: [32, 40],
    atk: [6, 8],
    def: [1, 2],
    gold: [170, 240],
    caution: 0.8,
    greed: 0.22,
    buyLine: 0.9,
    regen: 0,
    weight: (rep) => (rep >= 34 ? 2.1 : 0.35),
  },
  veteran: {
    id: "veteran",
    label: "猛者",
    emoji: "🛡️",
    hp: [72, 88],
    atk: [15, 19],
    def: [5, 8],
    gold: [84, 120],
    caution: 0.2,
    greed: 0.42,
    buyLine: 0.6,
    regen: 0,
    weight: (rep) => (rep >= 48 ? 1.7 : 0.25),
  },
  thief: {
    id: "thief",
    label: "盗賊",
    emoji: "🦊",
    hp: [42, 52],
    atk: [10, 13],
    def: [2, 4],
    gold: [46, 74],
    caution: 0.46,
    greed: 0.84,
    buyLine: 0.52,
    regen: 0,
    weight: (rep) => (rep < 64 ? 1.5 : 0.7),
  },
  priest: {
    id: "priest",
    label: "祭司",
    emoji: "🕯️",
    hp: [48, 60],
    atk: [8, 11],
    def: [2, 4],
    gold: [110, 156],
    caution: 0.56,
    greed: 0.18,
    buyLine: 0.62,
    regen: 7,
    weight: (rep) => (rep >= 52 ? 1.6 : 0.15),
  },
};

export const GIVEN = [
  "アレン", "ベラ", "コール", "ミオ", "ダンテ", "シズ", "ルカ", "ノア",
  "アイリス", "ガレス", "ユナ", "オスカー", "リン", "セリ", "カイ",
  "ノエル", "マリ", "ロイド", "アン", "ジーク", "トワ", "レン", "ハル",
  "イリス", "ボウ", "ナツ", "シル", "エディ", "ココ", "ワカ",
];

export const INVESTORS = [
  {
    id: "chalk",
    name: "白亜商会",
    emoji: "🏦",
    desc: "薬の回転が読める店にだけ、看板を貸す。",
    passive: "ポーションの売価 +20%（原価は据え置き）",
    goal: "ポーション粗利の累計 500G",
  },
  {
    id: "guild",
    name: "冒険者協会",
    emoji: "📜",
    desc: "死者を出さず、評判を高く保った店を優遇する。",
    passive: "来客の所持金 +25%",
    goal: "評判65以上を3日連続",
  },
  {
    id: "breed",
    name: "飼育組合",
    emoji: "🥚",
    desc: "魔物をまとめて飼える会社に餌の卸値を下げる。",
    passive: "すべての維持費 −25%",
    goal: "魔物5体以上の編成で2日営業",
  },
  {
    id: "patron",
    name: "闇市のパトロン",
    emoji: "🕶️",
    desc: "荒稼ぎした夜のあと、客を回す代わりに評判の伸びを鈍らせる。契約はいつでも切れる。",
    passive: "入場料 +10G / 評判の上昇量 −20%",
    goal: "1日の黒字 250G以上",
  },
];

export const EVENTS = [
  {
    id: "strike",
    title: "魔物ストライキ",
    emoji: "🪧",
    text: "契約魔物が餌の質を問題にして檻から出ない、と申し入れてきた。今夜の営業前に返事が要る。",
    weight: 3,
    when: (s) => s.day >= 2 && countKind(s.grid, "monster") >= 2,
    choices: [
      { id: "pay", label: "要求を飲む（今夜の魔物維持費 ×2）", detail: "戦力はそのまま。固定費が跳ねる。" },
      { id: "rest", label: "今夜は魔物を休ませる", detail: "魔物の維持費は0。罠と店だけで営業する。" },
      { id: "talk", label: "交渉する", detail: "成功で維持費 ×1.5、失敗で休止。五分五分。" },
    ],
  },
  {
    id: "inspection",
    title: "協会の査察",
    emoji: "🔎",
    text: "直近の死者を受け、冒険者協会の査察官が玄関に立っている。帳簿を開くか、別の手を使うか。",
    weight: 4,
    when: (s) => s.day >= 3 && recentDeaths(s) >= 2,
    choices: [
      { id: "bribe", label: "袖の下 40G", detail: "その場は収まる。資金が足りないと選べない。", need: 40 },
      { id: "comply", label: "素直に受け入れる", detail: "評判 +4。今夜だけ魔物の脅威 −30%。" },
      { id: "hide", label: "帳簿を隠す", detail: "55%で無事。失敗すると罰金100Gと評判−12。" },
    ],
  },
  {
    id: "vip",
    title: "富豪の飛び込み",
    emoji: "🎩",
    text: "今朝、著名な富豪の使いが来た。警備は薄いが財布は厚い。今日のパーティに割り込ませられる。",
    weight: 2,
    when: (s) => s.day >= 2 && s.rep >= 40,
    choices: [
      { id: "welcome", label: "歓迎する", detail: "所持金の多い富豪が1人追加される。" },
      { id: "decline", label: "今日は断る", detail: "評判 −3。編成はそのまま。" },
    ],
  },
  {
    id: "plague",
    title: "街の風邪",
    emoji: "🤧",
    text: "街に軽い風邪が流行っている。今日の客は明らかに本調子ではない。値引きして印象を取ることもできる。",
    weight: 2,
    when: (s) => s.day >= 4,
    choices: [
      { id: "discount", label: "薬を25%引きにする", detail: "売価 −25%。即座に評判 +3。" },
      { id: "normal", label: "通常価格のまま", detail: "客の最大HPはすでに2割減っている。" },
      { id: "close", label: "今日は休業する", detail: "維持費も本部費もかからない。評判 −3。売上0。" },
    ],
  },
  {
    id: "bloom",
    title: "檻の増殖",
    emoji: "🟢",
    text: "飼育房のスライムが分裂した。空いている部屋に入れれば、今日から戦力になる。給料は発生しない臨時個体だ。",
    weight: 2,
    when: (s) => s.day >= 2 && firstEmpty(s.grid) != null,
    choices: [
      { id: "keep", label: "空室に入れる", detail: "最初の空室に臨時スライム。維持費なし。夜が明ければ居なくなる。" },
      { id: "release", label: "野に放つ", detail: "何も起きない。" },
    ],
  },
  {
    id: "letter",
    title: "礼状とチップ",
    emoji: "✉️",
    text: "昨日の客から礼状が届いた。広報に回すか、そのまま金庫に入れるか。",
    weight: 3,
    when: (s) => s.day >= 2 && (s.lastIdeals || 0) > 0,
    choices: [
      { id: "pr", label: "広報に回す", detail: "評判 +4。現金は増えない。" },
      { id: "tip", label: "チップとして受け取る", detail: "資金 +40G、評判 +1。" },
    ],
  },
  {
    id: "blackmarket",
    title: "闇市のオーク",
    emoji: "👹",
    text: "未契約のオークを「今夜だけ」貸すという話。維持費は不要。ただし閉店後に暴走する噂が4割ある。",
    weight: 2,
    when: (s) => s.day >= 3 && firstEmpty(s.grid) != null,
    choices: [
      { id: "borrow", label: "空室に受け入れる", detail: "臨時オークを配置。40%で終業後に評判 −8。" },
      { id: "noborrow", label: "断る", detail: "何も起きない。" },
    ],
  },
];

export function hqFee(day) {
  return 16 + day * 4;
}

export function createGrid() {
  return Array.from({ length: FLOORS }, () => Array.from({ length: ROOMS }, () => null));
}

export function eachCell(grid, fn) {
  for (let f = 0; f < grid.length; f++) {
    for (let c = 0; c < grid[f].length; c++) fn(grid[f][c], f, c);
  }
}

export function countKind(grid, kind) {
  let n = 0;
  eachCell(grid, (cell) => {
    if (!cell) return;
    const u = CATALOG_BY_ID[cell.id];
    if (u && u.kind === kind) n += 1;
  });
  return n;
}

export function firstEmpty(grid) {
  let found = null;
  eachCell(grid, (cell, f, c) => {
    if (!found && !cell) found = { f, c };
  });
  return found;
}

export function recentDeaths(state) {
  return (state.deathLog || []).reduce((a, b) => a + b, 0);
}

export function makeAdventurer(archId, partial = {}) {
  const a = ARCHETYPES[archId];
  const maxHp = partial.maxHp ?? partial.hp ?? a.hp[0];
  const atk = partial.atk ?? a.atk[0];
  return {
    uid: partial.uid || `${archId}-x`,
    arch: archId,
    archName: a.label,
    name: partial.name || a.label,
    emoji: a.emoji,
    maxHp,
    hp: partial.hp ?? maxHp,
    atk,
    baseAtk: partial.baseAtk ?? atk,
    def: partial.def ?? a.def[0],
    gold: partial.gold ?? a.gold[0],
    caution: partial.caution ?? a.caution,
    greed: partial.greed ?? a.greed,
    buyLine: partial.buyLine ?? a.buyLine,
    regen: partial.regen ?? a.regen,
    healCut: 1,
    lureLeft: 0,
    curseLeft: 0,
    poisonLeft: 0,
    poisonDmg: 0,
    repeater: !!partial.repeater,
    note: partial.note || "",
  };
}

export function day1Party() {
  return [
    makeAdventurer("rookie", {
      uid: "d1-allen",
      name: "見習いアレン",
      maxHp: 40,
      hp: 40,
      atk: 8,
      baseAtk: 8,
      def: 2,
      gold: 90,
    }),
    makeAdventurer("merc", {
      uid: "d1-bella",
      name: "傭兵ベラ",
      maxHp: 58,
      hp: 58,
      atk: 12,
      baseAtk: 12,
      def: 4,
      gold: 110,
    }),
    makeAdventurer("noble", {
      uid: "d1-cole",
      name: "富豪コール",
      maxHp: 36,
      hp: 36,
      atk: 7,
      baseAtk: 7,
      def: 1,
      gold: 190,
    }),
  ];
}

function between(rng, min, max) {
  return Math.round(min + (max - min) * rng());
}

export function rollAdventurer(archId, rng, rep, uid) {
  const a = ARCHETYPES[archId];
  const atk = between(rng, a.atk[0], a.atk[1]);
  const maxHp = between(rng, a.hp[0], a.hp[1]);
  let gold = between(rng, a.gold[0], a.gold[1]);
  gold = Math.round(gold * (0.82 + Math.min(100, rep) / 140));
  const given = GIVEN[Math.floor(rng() * GIVEN.length)];
  return makeAdventurer(archId, {
    uid,
    name: `${a.label}${given}`,
    maxHp,
    hp: maxHp,
    atk,
    baseAtk: atk,
    def: between(rng, a.def[0], a.def[1]),
    gold,
  });
}

export function rollParty(state, rng) {
  const rep = state.rep;
  let n = 3;
  if (rep >= 36) n = 4;
  if (rep >= 58) n = 5;
  if (rep >= 78) n = 6;
  if (rep < 22) n = 2;

  const due = (state.pendingReturns || []).filter((r) => r.dueDay <= state.day);
  const keep = (state.pendingReturns || []).filter((r) => r.dueDay > state.day);
  const repeaters = due.slice(0, 2).map((r) => ({ ...r.adv, hp: r.adv.maxHp, healCut: 1, lureLeft: 0, curseLeft: 0, poisonLeft: 0, poisonDmg: 0 }));
  state.pendingReturns = keep.concat(due.slice(2));

  const keys = Object.keys(ARCHETYPES);
  const party = [...repeaters];
  const used = new Set(party.map((p) => p.name));
  let guard = 0;
  while (party.length < n && guard < 40) {
    guard += 1;
    const weights = keys.map((k) => Math.max(0, ARCHETYPES[k].weight(rep)));
    const total = weights.reduce((a, b) => a + b, 0);
    let roll = rng() * total;
    let arch = keys[0];
    for (let i = 0; i < keys.length; i++) {
      roll -= weights[i];
      if (roll <= 0) {
        arch = keys[i];
        break;
      }
    }
    const adv = rollAdventurer(arch, rng, rep, `d${state.day}-${party.length}-${arch}`);
    if (used.has(adv.name)) continue;
    used.add(adv.name);
    party.push(adv);
  }
  if (state.investors?.guild?.unlocked) {
    for (const adv of party) adv.gold = Math.round(adv.gold * 1.25);
  }
  return party;
}

export function unitStatLine(unit) {
  if (!unit) return "";
  if (unit.kind === "monster") {
    const bits = [`脅威 ${unit.threat}`];
    if (unit.ignoreDef) bits.push("防御無視");
    if (unit.disguise) bits.push("宝箱偽装");
    return bits.join(" / ");
  }
  if (unit.kind === "trap") {
    const bits = [`威力 ${unit.power}`];
    if (unit.poisonTurns) bits.push(`毒 ${unit.poisonDmg}×${unit.poisonTurns}`);
    return bits.join(" / ");
  }
  if (unit.kind === "shop") return `売価 ${unit.price}G / 回復 ${unit.heal} / 原価 ${unit.wholesale}G`;
  if (unit.kind === "inn") return `宿泊料 ${unit.price}Gで全回復`;
  if (unit.kind === "toll") return `通行料 ${unit.toll}G / 拒否時の威力 ${unit.tollDmg}`;
  if (unit.kind === "lure") return `次の${unit.lureRooms}部屋、慎重さが下がる`;
  if (unit.kind === "curse") return `威力 ${unit.power} / 回復が${Math.round(unit.healCut * 100)}%に`;
  return "";
}

export function groupOf(unit) {
  if (unit.kind === "monster") return "monster";
  if (unit.kind === "trap") return "trap";
  return "facility";
}
