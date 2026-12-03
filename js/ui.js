import {
  CATALOG,
  CATALOG_BY_ID,
  EVENTS,
  FLOOR_NAMES,
  FLOORS,
  GOAL_DAY,
  GOAL_GOLD,
  GOAL_REP,
  INVESTORS,
  ROOMS,
  unitStatLine,
} from "./data.js";
import { buildPath, fixedCost, simulateAdventurer } from "./sim.js";
import { sfx } from "./sfx.js";
import { buildContext } from "./state.js";

const PATH = buildPath();
let motion = null;

export function noteMotion(kind, f, c) {
  motion = { kind, f, c };
}

function motionClass(f, c) {
  if (!motion || motion.f !== f || motion.c !== c) return "";
  return motion.kind === "remove" ? "is-lift" : "is-set";
}

function kick(el, cls) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));
}

function signed(n) {
  const v = Math.round(n);
  return v > 0 ? `+${v}` : `${v}`;
}

function yen(n) {
  return `${Math.round(n).toLocaleString("ja-JP")}G`;
}

function clampPct(n) {
  return Math.max(0, Math.min(100, n));
}

function trait(caution) {
  if (caution >= 0.7) return "慎重";
  if (caution >= 0.4) return "普通";
  return "猪突";
}

function greedWord(greed) {
  if (greed >= 0.7) return "強欲";
  if (greed >= 0.4) return "欲あり";
  return "無欲";
}

function previewsOf(state) {
  if (!state.today?.visitors || state.phase === "night" || state.phase === "report") return [];
  const ctx = buildContext(state, { variance: false });
  return state.today.visitors.map((v, i) => simulateAdventurer(v, state.grid, ctx, i));
}

function marksFor(preview) {
  const marks = {};
  if (!preview) return marks;
  const rank = { walk: 1, buy: 2, risk: 3, stop: 4, death: 5 };
  const set = (i, k) => {
    if (i == null) return;
    if (!marks[i] || rank[k] >= rank[marks[i]]) marks[i] = k;
  };
  for (const s of preview.steps) {
    if (s.kind === "retreat") set(s.pathIndex, "stop");
    else if (s.kind === "death") set(s.pathIndex, "death");
    else if (["fight", "trap", "shop", "inn", "toll", "lure", "curse", "empty", "rest", "poison"].includes(s.kind)) {
      set(s.pathIndex, "walk");
    }
    if ((s.kind === "shop" || s.kind === "inn" || (s.kind === "toll" && s.paid)) && s.purchases > 0) set(s.pathIndex, "buy");
    if ((s.kind === "fight" || s.kind === "trap" || s.kind === "curse") && s.hp > 0 && s.maxHp && s.hp <= s.maxHp * 0.18) {
      set(s.pathIndex, "risk");
    }
  }
  return marks;
}

function plainOutcome(a) {
  if (!a) return "まだ机上を引けない";
  const n = a.book.purchases;
  if (a.outcome === "death") return "この並びだと、力尽きる";
  if (a.outcome === "retreat" && a.roomsCleared === 0) return "この並びだと、入口で引き返す";
  if (a.outcome === "retreat") return n ? `薬を${n}本買って引き返す` : "何も買わずに引き返す";
  if (a.ideal) return `薬を${n}本買い、理想の口コミで帰る`;
  if (!n) return "無事に帰るが、薬は買わない";
  return `薬を${n}本買って踏破する`;
}

function arrowFor(index) {
  const last = FLOORS * ROOMS - 1;
  if (index === last) return "🚪";
  const f = Math.floor(index / ROOMS);
  const pos = index % ROOMS;
  if (pos === ROOMS - 1) return "↓";
  return f % 2 === 0 ? "→" : "←";
}

function tileStat(unit) {
  if (unit.kind === "monster") return `脅威 ${unit.threat}`;
  if (unit.kind === "trap") return unit.poisonTurns ? `毒 ${unit.poisonDmg}` : `威力 ${unit.power}`;
  if (unit.kind === "shop" || unit.kind === "inn" || unit.kind === "toll") {
    const price = unit.price || unit.toll;
    return `${price}G`;
  }
  if (unit.kind === "lure") return "誘導";
  if (unit.kind === "curse") return "弱体";
  return "";
}

function kindClass(unit) {
  if (!unit) return "";
  if (unit.kind === "monster") return "kind-monster";
  if (unit.kind === "trap") return "kind-trap";
  return "kind-facility";
}

function notes(state) {
  const nm = state.nightMod || {};
  const bits = [];
  if (nm.closed) bits.push("本日休業");
  if (nm.monstersActive === false) bits.push("魔物は休止");
  if ((nm.monsterUpkeepMul || 1) > 1) bits.push(`魔物の維持費 ×${nm.monsterUpkeepMul}`);
  if ((nm.threatMul || 1) < 1) bits.push("査察で脅威低下");
  if ((nm.priceMul || 1) < 1) bits.push("薬を値引き中");
  if (state.investors?.chalk?.unlocked) bits.push("白亜: 売価+20%");
  if (state.investors?.guild?.unlocked) bits.push("協会: 所持金+25%");
  if (state.investors?.breed?.unlocked) bits.push("飼育: 維持−25%");
  if (state.investors?.patron?.unlocked && state.investors.patron.enabled) bits.push("闇市: 入場+10 / 評判の伸び鈍化");
  return bits;
}

function currentStep(state) {
  if (state.phase !== "night" || !state.night) return null;
  return state.night.steps[state.night.cursor - 1] || null;
}

function nightTrail(state) {
  if (state.phase !== "night" || !state.night) return null;
  const step = currentStep(state);
  const seen = state.night.steps.slice(0, state.night.cursor);
  const here = tokenTarget(step);
  let deepest = -1;
  const advIndex = step?.advIndex ?? 0;
  for (const s of seen) {
    if (s.advIndex !== advIndex || typeof s.pathIndex !== "number") continue;
    deepest = Math.max(deepest, s.pathIndex);
  }
  const walked = new Set();
  for (let i = 0; i <= deepest; i++) {
    if (i !== here) walked.add(i);
  }
  return { step, here, walked, deepest, advIndex };
}

function verbOf(step) {
  if (!step) return "扉の前";
  if (step.kind === "shop") return step.purchases > 0 ? "購入" : "素通り";
  if (step.kind === "inn") return step.purchases > 0 ? "宿泊" : "素通り";
  if (step.kind === "toll") return step.paid ? "通行料" : "拒否";
  return {
    enter: "入場",
    fight: "戦闘",
    trap: "罠",
    death: "力尽きた",
    retreat: "引き返し",
    clear: "踏破",
    poison: "毒",
    curse: "弱体",
    lure: "誘導",
    regen: "休息",
    empty: "通過",
    rest: "通過",
    leave: "退場",
    turnaway: "門前",
    closed: "休業",
  }[step.kind] || "移動";
}

function placeText(here) {
  if (here === "entrance") return "入口";
  if (here === "exit") return "出口";
  if (typeof here === "number") return `${here + 1}/${PATH.length}`;
  return "—";
}

function partyOf(state) {
  const visitors = state.today?.visitors || [];
  const seen = state.night?.steps?.slice(0, state.night.cursor) || [];
  const current = seen.length ? seen[seen.length - 1].advIndex : 0;
  return visitors.map((v, i) => {
    let last = null;
    for (const s of seen) if (s.advIndex === i) last = s;
    const mode = i === current ? "now" : i < current ? "done" : "wait";
    let tag = "";
    if (mode === "done") {
      if (last?.kind === "death") tag = "死亡";
      else if (last?.kind === "clear") tag = "踏破";
      else tag = "帰還";
    }
    return { v, mode, tag };
  });
}

export function render(state) {
  document.body.dataset.phase = state.phase || "prep";
  const name = document.querySelector("#company-name");
  if (name && document.activeElement !== name && name.value !== state.company) name.value = state.company;

  const previews = previewsOf(state);
  renderStats(state);
  renderGoal(state);
  renderPhase(state);
  renderCatalog(state);
  renderMap(state, previews);
  renderSide(state, previews);
  renderLog(state);
  renderModal(state);
  motion = null;
}

function renderStats(state) {
  const el = document.querySelector("#stats");
  const gold = Math.round(state.gold).toLocaleString("ja-JP");
  const rep = String(Math.round(state.rep));
  const goldChanged = el.dataset.gold != null && el.dataset.gold !== gold;
  const repChanged = el.dataset.rep != null && el.dataset.rep !== rep;
  el.dataset.gold = gold;
  el.dataset.rep = rep;
  el.innerHTML = `
    <div><span>日</span><b>${state.day}</b></div>
    <div><span>資金</span><b class="${goldChanged ? "is-tick" : ""}">${gold}</b></div>
    <div><span>評判</span><b class="${repChanged ? "is-tick" : ""}">${rep}</b></div>
  `;
}

function renderGoal(state) {
  const el = document.querySelector("#goalbar");
  el.textContent = state.milestone
    ? "中堅の認定は済んでいる。営業は続けられる。"
    : `死なせず財布を空に。目標は${GOAL_DAY}日で${yen(GOAL_GOLD)}、評判${GOAL_REP}。`;
}

function renderPhase(state) {
  const phaseName = { prep: "仕込み", night: "営業中", report: "決算", over: "倒産" }[state.phase] || "";
  document.querySelector("#phase-label").textContent = phaseName;
  document.querySelector("#quiet").innerHTML = `
    <button type="button" data-act="modal" data-type="help">ヘルプ</button>
    <button type="button" data-act="modal" data-type="tech">技術 ${state.kp}</button>
    <button type="button" data-act="modal" data-type="investors">出資</button>
    <button type="button" data-act="modal" data-type="ledger">台帳</button>
    <button type="button" data-act="mute">${sfx.label()}</button>
    <button type="button" data-act="modal" data-type="confirm-reset">最初から</button>
  `;
  let primary = "";
  if (state.phase === "prep" && !state.gameOver) {
    const labelText = state.nightMod?.closed ? "休業で終える" : "夜をはじめる";
    primary = `<button type="button" class="btn primary" data-act="start">${labelText}</button>`;
  } else if (state.phase === "night" && state.night) {
    primary = `<button type="button" class="btn primary" data-act="skip">結果を見る</button>`;
  } else if (state.phase === "report" || state.phase === "over") {
    primary = `<button type="button" class="btn primary" data-act="modal" data-type="report">日報</button>`;
  }
  document.querySelector("#phase-actions").innerHTML = primary;
}

function renderCatalog(state) {
  const owned = CATALOG.filter((u) => state.unlocks.includes(u.id));
  const tool = state.selectedId ? CATALOG_BY_ID[state.selectedId] : null;
  const cards = owned.map((u) => `
    <button type="button" class="card ${state.selectedId === u.id ? "is-on" : ""}" data-act="tool" data-id="${u.id}">
      <span class="emoji">${u.emoji}</span>
      <span class="name">${esc(u.name)}</span>
      <span class="meta">${u.cost}G</span>
    </button>
  `).join("");
  const lead = tool ? `${tool.name} · 置く部屋を選ぶ` : "仕入れ";
  document.querySelector("#catalog").innerHTML = `
    <p class="dock-kicker">${esc(lead)}</p>
    <div class="strip">${cards}<button type="button" class="card more" data-act="modal" data-type="tech">技術を見る</button></div>
  `;
}

function renderMap(state, previews) {
  const ctx = buildContext(state, { variance: false });
  const cost = fixedCost(state.grid, ctx);
  const preview = previews[state.selectedAdv] || null;
  const marks = state.phase === "prep" ? marksFor(preview) : {};
  const step = currentStep(state);
  const trail = nightTrail(state);
  const tokenHere = trail ? trail.here : tokenTarget(step);
  const resting = ctx.monstersActive === false;
  let rows = "";
  for (let f = 0; f < FLOORS; f++) {
    let rooms = "";
    for (let c = 0; c < ROOMS; c++) {
      const index = PATH.findIndex((p) => p.f === f && p.c === c);
      const cell = state.grid[f][c];
      const unit = cell ? CATALOG_BY_ID[cell.id] : null;
      const selected = state.selectedCell && state.selectedCell.f === f && state.selectedCell.c === c;
      const mark = marks[index] ? `mark-${marks[index]}` : "";
      let trailClass = "";
      if (trail) {
        if (tokenHere === index) trailClass = step?.kind === "death" ? "is-now is-dead" : "is-now";
        else if (trail.walked.has(index)) trailClass = "is-walked";
        else if (trail.deepest >= 0 && index > trail.deepest) trailClass = "is-ahead";
      }
      const rest = resting && unit?.kind === "monster" ? "is-rest" : "";
      const pop = step && step.pathIndex === index && step.pop
        ? `<span class="pop ${esc(step.popClass || "")}">${esc(step.pop)}</span>`
        : "";
      const token = tokenHere === index && step ? `<span class="token">${step.emoji || "🧑"}</span>` : "";
      const label = unit
        ? `<span class="emoji">${unit.emoji}</span><span class="copy"><span class="rname">${esc(unit.name)}</span><span class="rstat">${esc(tileStat(unit))}</span></span>`
        : `<span class="emoji">·</span><span class="copy"><span class="rname">空室</span></span>`;
      rooms += `
        <button type="button" class="room ${unit ? kindClass(unit) : "is-empty"} ${selected ? "is-selected" : ""} ${mark} ${trailClass} ${rest} ${motionClass(f, c)}" data-act="room" data-f="${f}" data-c="${c}">
          <span class="room-top">
            <span class="idx">${String(index + 1).padStart(2, "0")}</span>
            ${pop}
            ${cell?.temp ? '<span class="badge">臨時</span>' : ""}
            <span class="arrow">${arrowFor(index)}</span>
          </span>
          <span class="room-main">${label}${token}</span>
        </button>
      `;
    }
    rows += `<div class="floor floor-${f}"><div class="floor-label">${FLOOR_NAMES[f]}</div><div class="rooms">${rooms}</div></div>`;
  }
  const guest = state.today?.visitors?.[state.selectedAdv];
  const warn = !ctx.closed && cost.total > state.gold;
  const noteBits = notes(state);
  const nightGuest = trail ? state.today?.visitors?.[trail.advIndex] : null;
  const looking = state.phase === "night"
    ? (nightGuest ? `${nightGuest.emoji} ${nightGuest.name}` : "客はいない")
    : state.phase === "prep"
      ? (guest ? `${guest.name}の机上` : "客はまだいない")
      : "昨夜の営業路";
  const where = trail ? `${placeText(tokenHere)} · ${verbOf(step)}` : "";
  const rail = trail ? railHtml(trail, step) : "";
  const nowLine = state.phase === "night" ? (step?.text || "扉が開く。") : "";
  document.querySelector("#map-wrap").innerHTML = `
    <div class="map-head">
      <strong>${state.phase === "night" ? esc(looking) : "営業路"}</strong>
      <span>${esc(state.phase === "night" ? where : looking)}</span>
    </div>
    ${rail}
    ${nowLine ? `<p class="now-line" aria-hidden="true">${esc(nowLine)}</p>` : ""}
    ${noteBits.length ? `<p class="tonight">${esc(noteBits.join(" · "))}</p>` : ""}
    <div class="gates">
      <div class="gate ${tokenHere === "entrance" ? "is-now" : ""}">入口${tokenHere === "entrance" && step ? ` ${step.emoji}` : ""}</div>
      <div class="gate ${tokenHere === "exit" ? "is-now" : ""}">出口${tokenHere === "exit" && step ? ` ${step.emoji}` : ""}</div>
    </div>
    <div class="floors">${rows}</div>
    <div class="map-foot">
      <span class="${warn ? "warn" : ""}">固定費 ${yen(cost.total)}${warn ? " · 資金が足りない" : ""}</span>
    </div>
  `;
  document.querySelector("#map-wrap .room.is-now")?.scrollIntoView({ block: "nearest", inline: "nearest" });
}

function railHtml(trail, step) {
  const deadAt = step?.kind === "death" && typeof trail.here === "number" ? trail.here : -1;
  const pips = PATH.map((_, i) => {
    const here = trail.here === i;
    const cls = [
      "pip",
      here ? "is-here" : "",
      !here && trail.walked.has(i) ? "is-done" : "",
      i === deadAt ? "is-dead" : "",
    ].filter(Boolean).join(" ");
    return `<span class="${cls}">${here ? (step?.emoji || "") : ""}</span>`;
  }).join("");
  return `<div class="rail" aria-hidden="true">${pips}</div>`;
}

function tokenTarget(step) {
  if (!step) return null;
  if (step.kind === "clear" || step.gate === "exit") return "exit";
  if (step.kind === "enter" || step.kind === "leave" || step.kind === "turnaway" || step.gate === "entrance") return "entrance";
  if (step.pathIndex != null) return step.pathIndex;
  return null;
}

function renderSide(state, previews) {
  const root = document.querySelector("#side");
  if (state.phase === "night") {
    root.innerHTML = nightDock(state);
    settleBars(root);
    return;
  }
  const visitors = state.today?.visitors || [];
  if (!visitors.length) {
    root.innerHTML = `<p class="hint">今日の客はいない。</p>`;
    return;
  }
  const i = Math.min(state.selectedAdv || 0, visitors.length - 1);
  const v = visitors[i];
  const preview = state.phase === "report" || state.phase === "over"
    ? state.night?.summary?.adventures?.[i]
    : previews[i];
  const names = visitors.map((g, idx) => `
    <button type="button" class="who ${idx === i ? "is-on" : ""}" data-act="adv" data-i="${idx}">${esc(g.name)}</button>
  `).join("");
  const fresh = root.dataset.who !== v.name;
  root.dataset.who = v.name;
  const pct = clampPct((v.hp / v.maxHp) * 100);
  root.innerHTML = `
    <p class="focus-kicker">いま見ている客</p>
    <div class="switcher">${names}</div>
    <div class="focus ${fresh ? "is-fresh" : ""}">
      <h2>${v.emoji} ${esc(v.name)}</h2>
      <p class="focus-line">${esc(guestLine(v))}</p>
      <div class="hp-row"><span>HP ${v.hp}</span><div class="bar" aria-hidden="true"><span style="width:${pct}%"></span></div></div>
      <p class="focus-result">${esc(plainOutcome(preview))}</p>
      ${v.note ? `<p class="hint">${esc(v.note)}</p>` : ""}
    </div>
    ${roomNote(state, previews)}
  `;
}

function guestLine(v) {
  const bits = [`${trait(v.caution)}`, `${greedWord(v.greed)}`, `所持 ${v.gold}G`, `薬は${Math.round(v.buyLine * 100)}%以下`];
  if (v.regen) bits.push("自分で少し回復");
  if (v.repeater) bits.unshift("再訪");
  return bits.join(" · ");
}

function nightDock(state) {
  const step = currentStep(state);
  const index = step?.advIndex ?? 0;
  const visitor = state.today?.visitors?.[index];
  const live = visitor ? liveOf(state, index, visitor) : null;
  const speed = state.night?.speed || 1;
  const speeds = [1, 2, 4].map((n) => `
    <button type="button" class="btn ${speed === n ? "is-on" : ""}" data-act="speed" data-n="${n}">${n}倍</button>
  `).join("");
  const hp = live ? `${Math.max(0, Math.round(live.hp))} / ${live.maxHp}` : "—";
  const gold = live ? `${live.gold}G` : "—";
  const pct = live ? clampPct((live.hp / live.maxHp) * 100) : 0;
  const who = visitor?.name || "";
  const root = document.querySelector("#side");
  const fresh = root.dataset.who !== who;
  root.dataset.who = who;
  const prev = root.dataset.hp;
  root.dataset.hp = String(pct);
  const party = partyOf(state).map(({ v, mode, tag }) => `
    <span class="member is-${mode}">${v.emoji} ${esc(v.name)}${tag ? ` <i class="tag-${tag === "死亡" ? "dead" : tag === "踏破" ? "clear" : "back"}">${tag}</i>` : ""}</span>
  `).join("");
  const where = `${placeText(tokenTarget(step))} · ${verbOf(step)}`;
  return `
    <div class="transport">
      <button type="button" class="btn" data-act="pause">${state.night?.paused ? "再開" : "止める"}</button>
      ${speeds}
      <button type="button" class="btn" data-act="skip-adv">この客を送る</button>
    </div>
    <div class="party">${party}</div>
    <p class="night-who ${fresh ? "is-fresh" : ""}">${visitor ? `${visitor.emoji} ${esc(visitor.name)}` : "客はいない"}</p>
    <p class="focus-line">${esc(where)} · HP ${hp} · 所持 ${gold}</p>
    ${live ? `<div class="bar night-bar" aria-hidden="true"><span data-from="${prev ?? pct}" data-to="${pct}" style="width:${prev ?? pct}%"></span></div>` : ""}
  `;
}

function settleBars(root) {
  root.querySelectorAll(".bar span[data-to]").forEach((span) => {
    const to = span.dataset.to;
    if (span.style.width === `${to}%`) return;
    requestAnimationFrame(() => {
      span.style.width = `${to}%`;
    });
  });
}

function liveOf(state, index, visitor) {
  if (state.phase === "night" && state.night) {
    const steps = state.night.steps.slice(0, state.night.cursor).filter((s) => s.advIndex === index);
    const last = steps[steps.length - 1];
    if (last) return last;
  }
  if ((state.phase === "report" || state.phase === "over") && state.night?.summary?.adventures?.[index]) {
    return state.night.summary.adventures[index];
  }
  return visitor;
}

function roomNote(state, previews) {
  const cell = state.selectedCell;
  if (!cell || state.phase !== "prep") return "";
  const placed = state.grid[cell.f][cell.c];
  const unit = placed ? CATALOG_BY_ID[placed.id] : null;
  const index = PATH.findIndex((p) => p.f === cell.f && p.c === cell.c);
  const preview = previews[state.selectedAdv];
  const step = preview?.steps?.find((s) => s.pathIndex === index && s.kind !== "poison" && s.kind !== "regen");
  const reached = preview?.steps?.some((s) => s.pathIndex === index);
  const reach = reached && step ? step.text : "この客はここまで来ない。";
  if (!unit) {
    return `<div class="room-note"><h3>空室 ${index + 1}</h3><p>${esc(reach)}</p></div>`;
  }
  const refund = placed.temp ? 0 : Math.floor(unit.cost * 0.5);
  return `
    <div class="room-note">
      <h3>${unit.emoji} ${esc(unit.name)}</h3>
      <p>${esc(unit.blurb)}</p>
      <p class="hint">${esc(reach)}</p>
      <button type="button" class="btn danger" data-act="remove" data-f="${cell.f}" data-c="${cell.c}">撤去して ${refund}G 戻す</button>
    </div>
  `;
}

function renderLog(state) {
  const el = document.querySelector("#log");
  const text = state.phase === "night" && state.night
    ? (state.night.steps[state.night.cursor - 1]?.text || "扉が開く。")
    : (state.log[0]?.text || "");
  if (el.textContent === text) return;
  el.textContent = text;
  kick(el, "is-fresh");
}

function renderModal(state) {
  const root = document.querySelector("#modal-root");
  const type = state.modal?.type;
  if (!type) {
    root.innerHTML = "";
    return;
  }
  let inner = "";
  if (type === "help") inner = helpHtml();
  else if (type === "tech") inner = techHtml(state);
  else if (type === "investors") inner = investorHtml(state);
  else if (type === "ledger") inner = ledgerHtml(state);
  else if (type === "confirm-reset") inner = confirmHtml();
  else if (type === "report") inner = reportHtml(state);
  else if (type === "event") inner = eventHtml(state);
  else {
    root.innerHTML = "";
    return;
  }
  root.innerHTML = `<div class="modal-back"><div class="modal" role="dialog" aria-modal="true"><div class="modal-scroll">${inner}</div></div></div>`;
  const scroll = root.querySelector(".modal-scroll");
  const actions = scroll?.querySelector(".modal-actions");
  if (actions) root.querySelector(".modal").appendChild(actions);
}

function helpHtml() {
  return `
    <h2>裏方の仕事</h2>
    <p class="lead">冒険者を殺す会社ではない。死にかけさせて、高い薬を買わせ、生きて帰す会社だ。</p>
    <p>昼に配置し、夜は客が自分で歩く。決算で資金・評判・技術点（KP）が動く。KPで新しい魔物、罠、店を解放する。</p>
    <h3>初日の教科書</h3>
    <p>入口から順に <b>スライム → 薬屋 → 棘</b>。見習いは理想の口コミになりやすく、富豪は薬をまとめ買いし、傭兵はまだ傷に見合う店がない、と文句を言う。</p>
    <h3>やってはいけないこと</h3>
    <p>薬屋を先に置くと誰も買わない。強敵を入口に置くと金を持った客が門前で帰る。殺しすぎると評判が崩れて客が細る。空っぽだと入場料だけで、口コミは最悪だ。</p>
    <details>
      <summary>机上の計算式</summary>
      <p>魔物のダメージ（中央値）＝ 脅威 − 防御 − floor(攻撃÷4)。防御無視なら防御は引かない。</p>
      <p>罠のダメージ ＝ 威力 − floor(防御÷2)。毒はその後の部屋でも残る。</p>
      <p>夜の実ダメージは約86%〜114%。余裕が少ない猛者や、宝箱を信じる盗賊はここで死ぬ。</p>
      <p>客は、受けたあとの残りHPが 最大HP×(6%＋慎重さ×24%) を下回りそうなら、欲が強くない限り引き返す。即死に見える部屋には、欲深くても入らない。偽装だけは見誤りがある。</p>
      <p>薬はHPが購入ライン以下のとき、金が続く限り最大4本。魔物と罠は客ごとに復帰する。契約社員だからだ。</p>
    </details>
    <div class="modal-actions"><button type="button" class="btn primary" data-act="close-modal">仕込みに戻る</button></div>
  `;
}

function techHtml(state) {
  const rows = CATALOG.map((u) => {
    const owned = state.unlocks.includes(u.id);
    const btn = owned
      ? `<span class="hint">導入済</span>`
      : `<button type="button" class="btn ${state.kp >= u.kp ? "primary" : ""}" data-act="unlock" data-id="${u.id}" ${state.kp >= u.kp ? "" : "disabled"}>${u.kp} KP</button>`;
    return `
      <div class="unlock-row">
        <div>${u.emoji}</div>
        <div><b>${esc(u.name)}</b><div class="hint">${esc(u.blurb)} ${esc(unitStatLine(u))}</div></div>
        <div>${btn}</div>
      </div>
    `;
  }).join("");
  return `<h2>技術 ${state.kp} KP</h2><p class="hint">営業を続けると点が入る。売上が出て、理想の客がいる夜は多めだ。</p>${rows}<div class="modal-actions"><button type="button" class="btn" data-act="close-modal">閉じる</button></div>`;
}

function investorProgress(state, id) {
  if (id === "chalk") return { cur: state.stats.potionProfit, max: 500, unit: "G" };
  if (id === "guild") return { cur: state.stats.repStreak, max: 3, unit: "日" };
  if (id === "breed") return { cur: state.stats.monsterDays, max: 2, unit: "日" };
  if (id === "patron") return { cur: Math.min(250, state.stats.bestProfit), max: 250, unit: "G" };
  return { cur: 0, max: 1, unit: "" };
}

function investorHtml(state) {
  const rows = INVESTORS.map((inv) => {
    const owned = state.investors[inv.id]?.unlocked;
    const prog = investorProgress(state, inv.id);
    const pct = clampPct((prog.cur / prog.max) * 100);
    const toggle = inv.id === "patron" && owned
      ? `<button type="button" class="btn ${state.investors.patron.enabled ? "primary" : ""}" data-act="toggle-patron">${state.investors.patron.enabled ? "契約中" : "契約する"}</button>`
      : "";
    return `
      <div class="inv-row">
        <div>${inv.emoji}</div>
        <div>
          <b>${esc(inv.name)} ${owned ? "・出資確定" : ""}</b>
          <div class="hint">${esc(inv.desc)}</div>
          <div class="hint">効果: ${esc(inv.passive)}</div>
          ${owned ? "" : `<div class="hint">${esc(inv.goal)}（${Math.floor(prog.cur)}/${prog.max}${prog.unit}）</div><div class="meter"><span style="width:${pct}%"></span></div>`}
          ${toggle}
        </div>
      </div>
    `;
  }).join("");
  return `<h2>出資者</h2><p>条件を満たすと、翌朝以降の営業に効く。闇市だけは自分で契約を切れる。</p>${rows}<div class="modal-actions"><button type="button" class="btn" data-act="close-modal">閉じる</button></div>`;
}

function ledgerHtml(state) {
  const rows = state.history.length
    ? state.history.map((h) => `<div class="review"><b>${h.day}日</b> 損益 ${signed(h.profit)}G / 評判 ${signed(h.rep)} / 死者 ${h.deaths} / 理想 ${h.ideals} / 残高 ${yen(h.gold)}</div>`).join("")
    : `<p class="hint">まだ決算がない。</p>`;
  return `<h2>台帳</h2>${rows}<div class="modal-actions"><button type="button" class="btn" data-act="close-modal">閉じる</button></div>`;
}

function confirmHtml() {
  return `
    <h2>帳簿を破棄する</h2>
    <p>このブラウザに保存された会社を消し、創業初日に戻る。</p>
    <div class="modal-actions">
      <button type="button" class="btn" data-act="close-modal">やめる</button>
      <button type="button" class="btn danger" data-act="reset">破棄して創業</button>
    </div>
  `;
}

function reportHtml(state) {
  const s = state.night?.summary;
  if (!s) return `<h2>日報</h2><p>まだ夜が終わっていない。</p><div class="modal-actions"><button type="button" class="btn" data-act="close-modal">閉じる</button></div>`;
  const unlocks = (state.justUnlocked || []).map((id) => INVESTORS.find((i) => i.id === id)?.name).filter(Boolean);
  const reviews = s.reviews.map((r) => `
    <div class="review">${r.emoji || ""} <b>${esc(r.name)}</b> ${r.ideal ? '<span class="stamp">理想</span>' : ""} ${signed(r.rep)}
      <div class="hint">${esc(r.text)}</div>
    </div>
  `).join("");
  return `
    <h2>第${state.day}夜の日報 ${state.milestone ? '<span class="stamp">中堅認定</span>' : ""}</h2>
    <div class="profit ${s.profit < 0 ? "minus" : ""}">${signed(s.profit)}G</div>
    <p>死者 ${s.deaths} · 理想 ${s.ideals} · 評判 ${signed(s.repDelta)} · 技術 +${s.kpDelta}</p>
    <details>
      <summary>内訳</summary>
      <dl class="sheet">
        <div><dt>入場料</dt><dd>${yen(s.entrance)}</dd></div>
        <div><dt>ポーション</dt><dd>${yen(s.potion)}</dd></div>
        <div><dt>原価</dt><dd>${yen(s.wholesale)}</dd></div>
        <div><dt>宿と通行料</dt><dd>${yen(s.inn + s.toll)}</dd></div>
        <div><dt>残骸</dt><dd>${yen(s.salvage)}</dd></div>
        <div><dt>固定費</dt><dd>${yen(s.upkeep + s.hq)}</dd></div>
      </dl>
    </details>
    ${unlocks.length ? `<p>新しい出資: ${esc(unlocks.join("、"))}</p>` : ""}
    ${state.gameOver ? `<p class="lead">${esc(state.gameOver)}</p>` : ""}
    <h3>口コミ</h3>
    ${reviews}
    <div class="modal-actions">
      ${state.gameOver
        ? `<button type="button" class="btn primary" data-act="reset">創業しなおす</button>`
        : `<button type="button" class="btn primary" data-act="dawn">次の朝へ</button>`}
    </div>
  `;
}

function eventHtml(state) {
  const ev = EVENTS.find((e) => e.id === state.modal.id);
  if (!ev) return `<h2>出来事</h2><div class="modal-actions"><button type="button" class="btn" data-act="close-modal">閉じる</button></div>`;
  const choices = ev.choices.map((c) => {
    const poor = c.need && state.gold < c.need;
    return `<button type="button" class="choice" data-act="event-choice" data-id="${c.id}" ${poor ? "disabled" : ""}><b>${esc(c.label)}</b><span>${esc(c.detail)}${poor ? "（資金不足）" : ""}</span></button>`;
  }).join("");
  return `<h2>${ev.emoji} ${esc(ev.title)}</h2><p class="lead">${esc(ev.text)}</p><div class="choices">${choices}</div>`;
}

export function bind(actions) {
  const app = document.querySelector("#app");
  app.addEventListener("click", (e) => {
    if (e.target.classList?.contains("modal-back")) {
      actions.escape?.();
      return;
    }
    const node = e.target.closest("[data-act]");
    if (!node || !app.contains(node)) return;
    const act = node.dataset.act;
    sfx.act(act);
    if (typeof actions[act] === "function") actions[act](node.dataset, node);
  });
  app.addEventListener("contextmenu", (e) => {
    const room = e.target.closest("[data-act='room']");
    if (!room) return;
    e.preventDefault();
    actions.remove?.(room.dataset);
  });
  const company = document.querySelector("#company-name");
  company.addEventListener("input", (e) => {
    actions.rename?.(e.target.value);
  });
  company.addEventListener("blur", () => actions.commitName?.());
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") actions.escape?.();
    if (e.key === " " && e.target.tagName !== "INPUT") {
      e.preventDefault();
      actions.pause?.();
    }
  });
}
