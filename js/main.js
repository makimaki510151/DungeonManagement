import {
  CATALOG_BY_ID,
  EVENTS,
  GOAL_DAY,
  GOAL_GOLD,
  GOAL_REP,
  countKind,
  firstEmpty,
  makeAdventurer,
  rollParty,
} from "./data.js";
import { mulberry32, satisfactionOf, simulateDay } from "./sim.js";
import { sfx } from "./sfx.js";
import { bind, noteMotion, render } from "./ui.js";
import { buildContext, createNewState, freshNightMod, loadState, saveState } from "./state.js";

let state = loadState() || createNewState();
let timer = null;

const actions = {
  modal: ({ type }) => openModal(type),
  "close-modal": () => closeModal(),
  escape: () => {
    const t = state.modal?.type;
    if (!t || t === "event") return;
    closeModal();
  },
  commitName: () => render(state),
  rename: (value) => {
    state.company = String(value || "").slice(0, 18) || "無名会社";
    saveState(state);
  },
  group: ({ id }) => {
    state.catalogGroup = id;
    render(state);
  },
  tool: ({ id }) => {
    if (!state.unlocks.includes(id) || state.phase !== "prep") return;
    state.selectedId = state.selectedId === id ? null : id;
    render(state);
  },
  unlock: ({ id }) => unlock(id),
  room: ({ f, c }) => onRoom(Number(f), Number(c)),
  remove: ({ f, c }) => removeAt(Number(f), Number(c)),
  adv: ({ i }) => {
    state.selectedAdv = Number(i);
    render(state);
  },
  start: () => startNight(),
  pause: () => togglePause(),
  speed: ({ n }) => {
    if (!state.night) return;
    state.night.speed = Number(n) || 1;
    if (!state.night.paused) play();
    else render(state);
  },
  "skip-adv": () => skipAdventurer(),
  skip: () => skipAll(),
  dawn: () => nextDawn(),
  "event-choice": ({ id }) => chooseEvent(id),
  mute: () => {
    sfx.toggle();
    render(state);
  },
  "toggle-patron": () => {
    if (!state.investors.patron?.unlocked) return;
    state.investors.patron.enabled = !state.investors.patron.enabled;
    pushLog(state.investors.patron.enabled ? "闇市のパトロンと契約した。" : "闇市との契約を切った。", "info");
    saveState(state);
    render(state);
  },
  reset: () => {
    clearTimeout(timer);
    state = createNewState();
    saveState(state);
    render(state);
  },
};

bind(actions);
if (state.phase === "night" && state.night && !state.night.applied) {
  state.night.paused = true;
}
render(state);

function openModal(type) {
  if (type === "report" && !state.night?.summary) return;
  if (state.phase === "night" && state.night) state.night.paused = true;
  state.modal = { type };
  clearTimeout(timer);
  render(state);
}

function closeModal() {
  if (state.modal?.type === "help") state.seenHelp = true;
  if (state.modal?.type === "event") return;
  state.modal = null;
  saveState(state);
  render(state);
}

function pushLog(text, kind = "info") {
  state.log.unshift({ day: state.day, kind, text });
  state.log = state.log.slice(0, 80);
}

function onRoom(f, c) {
  if (Number.isNaN(f) || Number.isNaN(c)) return;
  if (state.phase !== "prep") {
    sfx.tap();
    state.selectedCell = { f, c };
    render(state);
    return;
  }
  if (state.selectedId) {
    place(f, c, state.selectedId);
    return;
  }
  sfx.tap();
  const src = state.selectedCell;
  if (src && (src.f !== f || src.c !== c) && state.grid[src.f][src.c]) {
    const a = state.grid[src.f][src.c];
    state.grid[src.f][src.c] = state.grid[f][c];
    state.grid[f][c] = a;
    state.selectedCell = { f, c };
    noteMotion("place", f, c);
    pushLog("部屋の中身を入れ替えた。配置換えに費用はかからない。", "info");
    saveState(state);
    render(state);
    return;
  }
  state.selectedCell = { f, c };
  render(state);
}

function place(f, c, id) {
  const unit = CATALOG_BY_ID[id];
  if (!unit || !state.unlocks.includes(id)) return;
  const cell = state.grid[f][c];
  if (cell && cell.id === id && !cell.temp) {
    sfx.tap();
    state.selectedCell = { f, c };
    render(state);
    return;
  }
  const refund = cell && !cell.temp ? Math.floor((CATALOG_BY_ID[cell.id]?.cost || 0) * 0.5) : 0;
  const pay = unit.cost - refund;
  if (state.gold < pay) {
    sfx.deny();
    pushLog(`${unit.name}を置く資金が足りない。`, "bad");
    render(state);
    return;
  }
  sfx.place();
  noteMotion("place", f, c);
  state.gold -= pay;
  state.grid[f][c] = { id };
  state.selectedCell = { f, c };
  const oldName = cell ? CATALOG_BY_ID[cell.id]?.name : null;
  pushLog(oldName ? `${oldName}を引き上げ、${unit.name}を配置した。` : `${unit.name}を配置した（${unit.cost}G）。`, "info");
  saveState(state);
  render(state);
}

function removeAt(f, c) {
  if (state.phase !== "prep") return;
  const cell = state.grid[f]?.[c];
  if (!cell) return;
  sfx.remove();
  noteMotion("remove", f, c);
  const unit = CATALOG_BY_ID[cell.id];
  let refund = 0;
  if (!cell.temp && unit) {
    refund = Math.floor(unit.cost * 0.5);
    state.gold += refund;
  }
  state.grid[f][c] = null;
  pushLog(cell.temp ? `臨時の${unit?.name || "個体"}を外した。` : `${unit?.name || "設備"}を撤去し、${refund}Gが戻った。`, "info");
  saveState(state);
  render(state);
}

function unlock(id) {
  const unit = CATALOG_BY_ID[id];
  if (!unit || state.unlocks.includes(id)) return;
  if (state.kp < unit.kp) {
    sfx.deny();
    pushLog(`${unit.name}には KP が足りない。`, "bad");
    render(state);
    return;
  }
  sfx.ok();
  state.kp -= unit.kp;
  state.unlocks.push(id);
  state.selectedId = id;
  pushLog(`${unit.name}の調達ルートを開いた。`, "good");
  saveState(state);
  render(state);
}

function startNight() {
  if (state.phase !== "prep" || state.gameOver) return;
  if (state.modal?.type === "event") return;
  const ctx = buildContext(state, { variance: true });
  const visitors = ctx.closed ? [] : state.today.visitors;
  const summary = simulateDay(visitors, state.grid, ctx);
  state.night = {
    steps: summary.steps,
    summary,
    cursor: 0,
    speed: 1,
    paused: false,
    applied: false,
  };
  state.phase = "night";
  state.modal = null;
  state.selectedId = null;
  saveState(state);
  play();
}

function play() {
  clearTimeout(timer);
  const night = state.night;
  if (!night || night.paused || night.applied || state.phase !== "night") return;
  if (night.cursor >= night.steps.length) {
    finishNight();
    return;
  }
  night.cursor += 1;
  sfx.step(night.steps[night.cursor - 1], night.speed);
  render(state);
  const delay = { 1: 1100, 2: 520, 4: 220 }[night.speed] || 1100;
  timer = setTimeout(play, delay);
}

function togglePause() {
  if (state.phase !== "night" || !state.night || state.night.applied) return;
  state.night.paused = !state.night.paused;
  if (state.night.paused) {
    clearTimeout(timer);
    render(state);
  } else {
    play();
  }
}

function skipAdventurer() {
  const night = state.night;
  if (!night || night.applied) return;
  const cur = night.steps[night.cursor] || night.steps[night.cursor - 1];
  const idx = cur ? cur.advIndex : 0;
  let i = night.cursor;
  while (i < night.steps.length && night.steps[i].advIndex === idx) i += 1;
  night.cursor = i;
  night.paused = false;
  render(state);
  play();
}

function skipAll() {
  if (!state.night || state.night.applied) return;
  state.night.cursor = state.night.steps.length;
  clearTimeout(timer);
  finishNight();
}

function finishNight() {
  const night = state.night;
  if (!night || night.applied) return;
  night.applied = true;
  night.cursor = night.steps.length;
  clearTimeout(timer);
  sfx.ok();
  applySummary(night.summary);
  state.phase = state.gameOver ? "over" : "report";
  state.modal = { type: "report" };
  saveState(state);
  render(state);
}

function applySummary(summary) {
  state.gold += summary.profit;
  state.rep = Math.max(0, Math.min(100, state.rep + summary.repDelta));
  state.kp += summary.kpDelta;
  state.stats.potionProfit += summary.potionProfit;
  state.stats.totalDeaths += summary.deaths;
  state.stats.totalGuests += summary.visitors;
  state.stats.totalIdeals += summary.ideals;
  state.stats.bestProfit = Math.max(state.stats.bestProfit, summary.profit);
  if (state.rep >= 65) state.stats.repStreak += 1;
  else state.stats.repStreak = 0;
  if (!summary.visitors || state.nightMod?.closed) {
    /* 休業日は飼育実績に数えない */
  } else if (countKind(state.grid, "monster") >= 5) {
    state.stats.monsterDays += 1;
  }
  state.deathLog.push(summary.deaths);
  state.deathLog = state.deathLog.slice(-3);
  state.lastIdeals = summary.ideals;

  const gained = [];
  const inv = state.investors;
  if (!inv.chalk.unlocked && state.stats.potionProfit >= 500) {
    inv.chalk.unlocked = true;
    gained.push("chalk");
  }
  if (!inv.guild.unlocked && state.stats.repStreak >= 3) {
    inv.guild.unlocked = true;
    gained.push("guild");
  }
  if (!inv.breed.unlocked && state.stats.monsterDays >= 2) {
    inv.breed.unlocked = true;
    gained.push("breed");
  }
  if (!inv.patron.unlocked && summary.profit >= 250) {
    inv.patron.unlocked = true;
    gained.push("patron");
  }
  state.justUnlocked = gained;

  for (const a of summary.adventures) {
    if (!a.arch || satisfactionOf(a) < 0.62 || a.outcome === "death" || a.outcome === "turnaway") continue;
    const atk = Math.min((a.baseAtk || a.atk) + 3, a.atk + (a.ideal ? 1 : 0));
    const back = makeAdventurer(a.arch, {
      uid: `${a.uid}-r${state.day}`,
      name: a.name,
      maxHp: a.maxHp,
      hp: a.maxHp,
      atk,
      baseAtk: a.baseAtk || a.atk,
      def: a.def,
      gold: Math.round(a.startGold * 1.12),
      caution: a.caution,
      greed: a.greed,
      buyLine: a.buyLine,
      regen: a.regen,
      repeater: true,
      note: "前回、生きて帰った客",
    });
    state.pendingReturns = state.pendingReturns.filter((r) => r.adv.name !== back.name);
    state.pendingReturns.push({ dueDay: state.day + 2, adv: back });
  }
  state.pendingReturns = state.pendingReturns.slice(-8);

  for (let f = 0; f < state.grid.length; f++) {
    for (let c = 0; c < state.grid[f].length; c++) {
      if (state.grid[f][c]?.temp) state.grid[f][c] = null;
    }
  }

  state.history.unshift({
    day: state.day,
    profit: summary.profit,
    rep: summary.repDelta,
    deaths: summary.deaths,
    ideals: summary.ideals,
    gold: state.gold,
  });
  state.history = state.history.slice(0, 8);
  pushLog(`第${state.day}夜の損益 ${summary.profit}G、評判 ${summary.repDelta >= 0 ? "+" : ""}${summary.repDelta}、死者 ${summary.deaths}。`, summary.profit >= 0 ? "good" : "bad");
  for (const id of gained) {
    const name = { chalk: "白亜商会", guild: "冒険者協会", breed: "飼育組合", patron: "闇市のパトロン" }[id];
    pushLog(`${name}が出資を決めた。`, "good");
  }

  if (!state.milestone && state.day >= GOAL_DAY && state.gold >= GOAL_GOLD && state.rep >= GOAL_REP) {
    state.milestone = true;
    pushLog("中堅ダンジョン企業として認定された。営業は続けられる。", "good");
  }
  if (state.gold < 0) {
    state.gameOver = "資金が底を突き、餌代も薬の卸も止まった。会社は倒産した。";
    pushLog(state.gameOver, "bad");
  }
}

function nextDawn() {
  if (state.gameOver) return;
  state.day += 1;
  state.phase = "prep";
  state.night = null;
  state.modal = null;
  state.justUnlocked = [];
  state.nightMod = freshNightMod();
  state.selectedId = null;
  state.selectedCell = null;
  state.selectedAdv = 0;
  const rng = mulberry32((state.seed + state.day * 977) >>> 0);
  state.today = { visitors: rollParty(state, rng) };
  const event = rollEvent();
  if (event) presentEvent(event);
  else pushLog(`第${state.day}日の朝。客は${state.today.visitors.length}人。`, "info");
  saveState(state);
  render(state);
}

function rollEvent() {
  if (state.day < 2) return null;
  const rng = mulberry32((state.seed + state.day * 404) >>> 0);
  if (rng() > 0.62) return null;
  const options = EVENTS.filter((e) => e.id !== state.lastEvent && e.when(state));
  if (!options.length) return null;
  const total = options.reduce((sum, e) => sum + e.weight, 0);
  let roll = rng() * total;
  let picked = options[0];
  for (const e of options) {
    roll -= e.weight;
    if (roll <= 0) {
      picked = e;
      break;
    }
  }
  state.lastEvent = picked.id;
  return picked;
}

function presentEvent(event) {
  if (event.id === "plague") {
    for (const v of state.today.visitors) {
      v.maxHp = Math.max(8, Math.round(v.maxHp * 0.8));
      v.hp = v.maxHp;
    }
  }
  state.modal = { type: "event", id: event.id };
  pushLog(`${event.title}が持ち込まれた。`, "info");
}

function chooseEvent(choiceId) {
  const ev = EVENTS.find((e) => e.id === state.modal?.id);
  if (!ev) return;
  const choice = ev.choices.find((c) => c.id === choiceId);
  if (!choice || (choice.need && state.gold < choice.need)) return;
  const rng = mulberry32((state.seed + state.day * 131 + choiceId.length * 17) >>> 0);

  if (ev.id === "strike") {
    if (choiceId === "pay") {
      state.nightMod.monsterUpkeepMul = 2;
      pushLog("魔物の要求を飲んだ。今夜の維持費は二倍。", "bad");
    } else if (choiceId === "rest") {
      state.nightMod.monstersActive = false;
      pushLog("魔物を休ませた。今夜戦うのは罠と店だけだ。", "info");
    } else if (rng() < 0.5) {
      state.nightMod.monsterUpkeepMul = 1.5;
      pushLog("交渉は半分だけ通った。維持費は1.5倍。", "info");
    } else {
      state.nightMod.monstersActive = false;
      pushLog("交渉は決裂し、魔物は今夜働かない。", "bad");
    }
  }

  if (ev.id === "inspection") {
    if (choiceId === "bribe") {
      state.gold -= 40;
      pushLog("査察官の袖に40Gを滑らせ、帳簿は閉じられた。", "bad");
    } else if (choiceId === "comply") {
      state.rep = Math.min(100, state.rep + 4);
      state.nightMod.threatMul = 0.7;
      pushLog("査察を受け入れた。評判は戻ったが、今夜の魔物は手加減する。", "good");
    } else if (rng() < 0.55) {
      pushLog("帳簿の隠しは成功した。査察官は何も見つけなかった。", "good");
    } else {
      state.gold -= 100;
      state.rep = Math.max(0, state.rep - 12);
      pushLog("隠しは見破られた。罰金100G、評判も大きく落ちた。", "bad");
    }
  }

  if (ev.id === "vip") {
    if (choiceId === "welcome") {
      const vip = makeAdventurer("noble", {
        uid: `vip-${state.day}`,
        name: "富豪セシリア",
        maxHp: 34,
        hp: 34,
        atk: 6,
        baseAtk: 6,
        def: 1,
        gold: state.investors.guild?.unlocked ? Math.round(260 * 1.25) : 260,
        note: "飛び込みの大口。体力は薄い。",
      });
      state.today.visitors.push(vip);
      pushLog("富豪セシリアを今日の名簿に加えた。", "good");
    } else {
      state.rep = Math.max(0, state.rep - 3);
      pushLog("大口を断った。玄関先で少し噂になった。", "bad");
    }
  }

  if (ev.id === "plague") {
    if (choiceId === "discount") {
      state.nightMod.priceMul = 0.75;
      state.rep = Math.min(100, state.rep + 3);
      pushLog("風邪の客に薬を値引きした。評判が少し戻る。", "good");
    } else if (choiceId === "close") {
      state.nightMod.closed = true;
      state.nightMod.waiveUpkeep = true;
      pushLog("今日は休業にする。固定費はかからない。", "info");
    } else {
      pushLog("値引きはしない。客の体力が落ちているぶん、薬は売れやすいはずだ。", "info");
    }
  }

  if (ev.id === "bloom" && choiceId === "keep") {
    const spot = firstEmpty(state.grid);
    if (spot) {
      state.grid[spot.f][spot.c] = { id: "slime", temp: true };
      pushLog("分裂したスライムを空室へ入れた。夜が明ければ消える。", "good");
    }
  }
  if (ev.id === "bloom" && choiceId === "release") pushLog("余ったスライムは野に放した。", "info");

  if (ev.id === "letter") {
    if (choiceId === "pr") {
      state.rep = Math.min(100, state.rep + 4);
      pushLog("礼状を広報に回し、評判が伸びた。", "good");
    } else {
      state.gold += 40;
      state.rep = Math.min(100, state.rep + 1);
      pushLog("チップ40Gを金庫に入れた。", "good");
    }
  }

  if (ev.id === "blackmarket" && choiceId === "borrow") {
    const spot = firstEmpty(state.grid);
    if (spot) {
      state.grid[spot.f][spot.c] = { id: "orc", temp: true };
      pushLog("臨時オークを空室に繋いだ。暴走の噂は4割。朝にはいなくなる。", "info");
    }
  }
  if (ev.id === "blackmarket" && choiceId === "noborrow") pushLog("闇市のオークは断った。", "info");

  state.modal = null;
  saveState(state);
  render(state);
}
