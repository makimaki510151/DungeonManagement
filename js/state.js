import {
  ENTRANCE_FEE,
  SAVE_KEY,
  START_GOLD,
  START_KP,
  START_REP,
  createGrid,
  day1Party,
} from "./data.js";

export function freshNightMod() {
  return {
    monsterUpkeepMul: 1,
    monstersActive: true,
    threatMul: 1,
    priceMul: 1,
    upkeepMul: 1,
    waiveUpkeep: false,
    closed: false,
    repGainMul: 1,
  };
}

export function createNewState() {
  return {
    version: 1,
    company: "魔物供給カンパニー",
    day: 1,
    phase: "prep",
    gold: START_GOLD,
    rep: START_REP,
    kp: START_KP,
    seed: Math.floor(Math.random() * 1e9) + 1,
    grid: createGrid(),
    unlocks: ["slime", "spike", "potion"],
    investors: {
      chalk: { unlocked: false, enabled: true },
      guild: { unlocked: false, enabled: true },
      breed: { unlocked: false, enabled: true },
      patron: { unlocked: false, enabled: false },
    },
    stats: {
      potionProfit: 0,
      totalDeaths: 0,
      totalGuests: 0,
      totalIdeals: 0,
      bestProfit: 0,
      repStreak: 0,
      monsterDays: 0,
    },
    deathLog: [],
    pendingReturns: [],
    lastIdeals: 0,
    lastEvent: null,
    history: [],
    log: [
      {
        day: 1,
        kind: "info",
        text: "創業初日。全滅させず、財布だけ空にして帰す。入口からスライム、薬屋、棘が教科書どおり。",
      },
    ],
    today: { visitors: day1Party() },
    nightMod: freshNightMod(),
    night: null,
    modal: { type: "help" },
    seenHelp: false,
    milestone: false,
    justUnlocked: [],
    selectedId: null,
    selectedCell: null,
    selectedAdv: 0,
    catalogGroup: "all",
    gameOver: null,
  };
}

export function buildContext(state, { variance }) {
  const inv = state.investors || {};
  const nm = state.nightMod || freshNightMod();
  const patron = !!(inv.patron?.unlocked && inv.patron.enabled);
  return {
    variance: !!variance,
    day: state.day,
    entranceFee: ENTRANCE_FEE + (patron ? 10 : 0),
    priceMul: (inv.chalk?.unlocked ? 1.2 : 1) * (nm.priceMul || 1),
    upkeepMul: (inv.breed?.unlocked ? 0.75 : 1) * (nm.upkeepMul || 1),
    monsterUpkeepMul: nm.monsterUpkeepMul || 1,
    monstersActive: nm.monstersActive !== false,
    threatMul: nm.threatMul || 1,
    waiveUpkeep: !!nm.waiveUpkeep,
    closed: !!nm.closed,
    repGainMul: (patron ? 0.8 : 1) * (nm.repGainMul || 1),
  };
}

export function saveState(state) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    /* プライベートモードなどでは保存しない */
  }
}

export function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.version !== 1 || !Array.isArray(data.grid)) return null;
    return data;
  } catch {
    return null;
  }
}
