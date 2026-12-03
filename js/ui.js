import {
  CATALOG,
  CATALOG_BY_ID,
  EVENTS,
  FLOOR_NAMES,
  FLOORS,
  GOAL_DAY,
  GOAL_GOLD,
  GOAL_REP,
  GROUPS,
  INVESTORS,
  ROOMS,
  groupOf,
  unitStatLine,
} from "./data.js";
import { buildPath, fixedCost, simulateAdventurer } from "./sim.js";
import { buildContext } from "./state.js";

const PATH = buildPath();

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

function outcomeLine(a) {
  if (!a) return "机上: —";
  const where = a.outcome === "death" ? "死亡" : a.outcome === "clear" ? "踏破" : a.roomsCleared === 0 ? "門前" : "引き返し";
  const ideal = a.ideal ? "・理想" : "";
  return `机上: ${where}${ideal} / 購入${a.book.purchases} / 残${a.gold}G`;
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

export function render(state) {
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
}

function renderStats(state) {
  const rep = Math.round(state.rep);
  document.querySelector("#stats").innerHTML = `
    <div class="stat"><span>日数</span><b>${state.day}</b></div>
    <div class="stat gold"><span>資金</span><b>${yen(state.gold)}</b></div>
    <div class="stat rep"><span>評判</span><b>${rep}</b></div>
    <div class="stat kp"><span>技術点</span><b>${state.kp} KP</b></div>
  `;
}

function renderGoal(state) {
  const dayOk = state.day >= GOAL_DAY;
  const goldOk = state.gold >= GOAL_GOLD;
  const repOk = state.rep >= GOAL_REP;
  const mark = (ok, text) => `<span class="${ok ? "ok" : "wait"}">${ok ? "達成" : "未達"} ${text}</span>`;
  document.querySelector("#goalbar").innerHTML = `
    <span>全滅させるな。財布だけ空にして帰せ。</span>
    <span>
      ${state.milestone ? '<span class="ok">中堅認定</span>' : "創業目標"}
      ${mark(dayOk, `${GOAL_DAY}日`)}
      ${mark(goldOk, yen(GOAL_GOLD))}
      ${mark(repOk, `評判${GOAL_REP}`)}
    </span>
  `;
}

function renderPhase(state) {
  const label = document.querySelector("#phase-label");
  const actions = document.querySelector("#phase-actions");
  const phaseName = { prep: "昼・仕込み", night: "夜・営業", report: "決算", over: "倒産" }[state.phase] || state.phase;
  label.textContent = `第${state.day}日  ${phaseName}`;
  const buttons = [];
  buttons.push(`<button type="button" class="btn ghost" data-act="modal" data-type="help">ヘルプ</button>`);
  buttons.push(`<button type="button" class="btn ghost" data-act="modal" data-type="tech">技術</button>`);
  buttons.push(`<button type="button" class="btn ghost" data-act="modal" data-type="investors">出資</button>`);
  buttons.push(`<button type="button" class="btn ghost" data-act="modal" data-type="ledger">台帳</button>`);
  if (state.phase === "prep" && !state.gameOver) {
    const labelText = state.nightMod?.closed ? "休業のまま夜を終える" : "夜の営業を開始";
    buttons.push(`<button type="button" class="btn primary" data-act="start">${labelText}</button>`);
  } else if (state.phase === "night" && state.night) {
    buttons.push(`<button type="button" class="btn" data-act="pause">${state.night.paused ? "再開" : "一時停止"}</button>`);
    for (const sp of [1, 2, 4]) {
      buttons.push(`<button type="button" class="btn ${state.night.speed === sp ? "primary" : ""}" data-act="speed" data-n="${sp}">${sp}x</button>`);
    }
    buttons.push(`<button type="button" class="btn" data-act="skip-adv">この客を送る</button>`);
    buttons.push(`<button type="button" class="btn" data-act="skip">結果へ</button>`);
  } else if (state.phase === "report" || state.phase === "over") {
    buttons.push(`<button type="button" class="btn primary" data-act="modal" data-type="report">日報を見る</button>`);
  }
  buttons.push(`<button type="button" class="btn ghost" data-act="modal" data-type="confirm-reset">最初から</button>`);
  actions.innerHTML = buttons.join("");
}

function renderCatalog(state) {
  const group = state.catalogGroup || "all";
  const items = CATALOG.filter((u) => group === "all" || groupOf(u) === group);
  const tabs = GROUPS.map((g) => `
    <button type="button" class="tab ${g.id === group ? "is-on" : ""}" data-act="group" data-id="${g.id}">${g.name}</button>
  `).join("");
  const cards = items.map((u) => {
    const locked = !state.unlocks.includes(u.id);
    const on = state.selectedId === u.id;
    return `
      <button type="button" class="card ${locked ? "is-locked" : ""} ${on ? "is-on" : ""}" data-act="${locked ? "unlock" : "tool"}" data-id="${u.id}">
        <span class="emoji">${u.emoji}</span>
        <span class="name">${esc(u.name)}</span>
        <span class="meta">${locked ? `未解放・${u.kp} KP` : `${unitStatLine(u)} / ${u.cost}G・維持${u.upkeep}`}</span>
      </button>
    `;
  }).join("");
  document.querySelector("#catalog").innerHTML = `
    <h2 class="panel-title">仕入れ</h2>
    <p class="hint">選んで部屋へ。もう一度押すと解除。配置の入れ替えは無料、撤去は半額。</p>
    <div class="tabs">${tabs}</div>
    ${cards}
  `;
}

function renderMap(state, previews) {
  const ctx = buildContext(state, { variance: false });
  const cost = fixedCost(state.grid, ctx);
  const preview = previews[state.selectedAdv] || null;
  const marks = state.phase === "prep" ? marksFor(preview) : {};
  const step = currentStep(state);
  const tokenHere = tokenTarget(step);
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
      const now = tokenHere === index ? "is-now" : "";
      const rest = resting && unit?.kind === "monster" ? "is-rest" : "";
      const pop = step && step.pathIndex === index && step.pop
        ? `<span class="pop ${esc(step.popClass || "")}">${esc(step.pop)}</span>`
        : "";
      const token = tokenHere === index && step ? `<span class="token">${step.emoji || "🧑"}</span>` : "";
      rooms += `
        <button type="button" class="room ${unit ? kindClass(unit) : "is-empty"} ${selected ? "is-selected" : ""} ${mark} ${now} ${rest}" data-act="room" data-f="${f}" data-c="${c}">
          <span class="idx">${String(index + 1).padStart(2, "0")}</span>
          ${cell?.temp ? '<span class="badge">臨時</span>' : ""}
          ${unit ? `<span class="emoji">${unit.emoji}</span><span class="rname">${esc(unit.name)}</span><span class="rstat">${esc(tileStat(unit))}</span>` : `<span class="emoji">·</span><span class="rname">空室</span>`}
          <span class="arrow">${arrowFor(index)}</span>
          ${pop}${token}
        </button>
      `;
    }
    rows += `<div class="floor floor-${f}"><div class="floor-label">${FLOOR_NAMES[f]}</div><div class="rooms">${rooms}</div></div>`;
  }
  const tool = state.selectedId ? CATALOG_BY_ID[state.selectedId] : null;
  const guest = state.today?.visitors?.[state.selectedAdv];
  const warn = !ctx.closed && cost.total > state.gold;
  const noteBits = notes(state);
  document.querySelector("#map-wrap").innerHTML = `
    <div class="map-head">
      <strong>営業路</strong>
      <span>${guest ? `${esc(guest.emoji)} ${esc(guest.name)} の机上（夜は±14%）` : "客はまだいない"}</span>
    </div>
    ${noteBits.length ? `<div class="notes">${noteBits.map((n) => `<span>${esc(n)}</span>`).join("")}</div>` : ""}
    <div class="gates">
      <div class="gate ${tokenHere === "entrance" ? "is-now" : ""}">入口 ${tokenHere === "entrance" && step ? step.emoji : ""}</div>
      <div class="gate ${tokenHere === "exit" ? "is-now" : ""}">最深の出口 ${tokenHere === "exit" && step ? step.emoji : ""}</div>
    </div>
    ${rows}
    <div class="map-foot">
      <span>${tool ? `配置モード: ${tool.emoji}${tool.name}` : "部屋をクリックで詳細。右クリックで撤去。"}</span>
      <span class="${warn ? "warn" : ""}">今夜の固定費 ${yen(cost.total)}（本部${cost.hq} + 維持${cost.upkeep}）${warn ? " / 資金が足りない" : ""}</span>
    </div>
  `;
}

function tokenTarget(step) {
  if (!step) return null;
  if (step.kind === "clear" || step.gate === "exit") return "exit";
  if (step.kind === "enter" || step.kind === "leave" || step.kind === "turnaway" || step.gate === "entrance") return "entrance";
  if (step.pathIndex != null) return step.pathIndex;
  return null;
}

function renderSide(state, previews) {
  const visitors = state.today?.visitors || [];
  const cards = visitors.map((v, i) => {
    const live = liveOf(state, i, v);
    const hpPct = clampPct((live.hp / live.maxHp) * 100);
    const preview = previews[i];
    const on = state.selectedAdv === i;
    const liveNow = state.phase === "night" && state.night && state.night.steps[state.night.cursor - 1]?.advIndex === i;
    return `
      <button type="button" class="guest ${on ? "is-on" : ""} ${liveNow ? "is-live" : ""}" data-act="adv" data-i="${i}">
        <div class="guest-top"><span class="who">${v.emoji} ${esc(v.name)}</span><span>${live.gold}G</span></div>
        <div class="tags">
          ${v.repeater ? '<span class="tag hot">リピーター</span>' : ""}
          <span class="tag">${trait(v.caution)} / ${greedWord(v.greed)}</span>
          <span class="tag">購入 ${Math.round(v.buyLine * 100)}%以下</span>
          ${v.regen ? `<span class="tag">自己回復 ${v.regen}</span>` : ""}
        </div>
        <div class="bar-label"><span>HP ${Math.max(0, Math.round(live.hp))}/${v.maxHp}</span><span>攻${v.atk} 防${v.def}</span></div>
        <div class="bar"><span style="width:${hpPct}%"></span></div>
        ${state.phase === "prep" ? `<div class="preview-line">${esc(outcomeLine(preview))}</div>` : ""}
        ${v.note ? `<div class="hint">${esc(v.note)}</div>` : ""}
      </button>
    `;
  }).join("");
  document.querySelector("#side").innerHTML = `
    <h2 class="panel-title">今日の客 <span class="hint">${visitors.length}人</span></h2>
    ${cards || `<p class="hint">客はいない。</p>`}
    ${detailHtml(state, previews)}
  `;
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

function detailHtml(state, previews) {
  const cell = state.selectedCell;
  if (!cell) {
    return `<div class="detail"><p class="hint">部屋を選ぶと、選択中の客がそこで何をするか出ます。</p></div>`;
  }
  const placed = state.grid[cell.f][cell.c];
  const unit = placed ? CATALOG_BY_ID[placed.id] : null;
  const index = PATH.findIndex((p) => p.f === cell.f && p.c === cell.c);
  const preview = previews[state.selectedAdv];
  const step = preview?.steps?.find((s) => s.pathIndex === index && s.kind !== "poison" && s.kind !== "regen");
  const reached = preview?.steps?.some((s) => s.pathIndex === index);
  let body = "";
  if (!unit) {
    body = `<h3>空室 ${index + 1}</h3><p class="hint">通路。客は素通りする。</p>`;
  } else {
    const refund = placed.temp ? 0 : Math.floor(unit.cost * 0.5);
    const ctx = buildContext(state, { variance: false });
    const tonight = [];
    if ((unit.kind === "shop" || unit.kind === "inn") && ctx.priceMul !== 1) {
      tonight.push(`今夜の売価 ${Math.max(1, Math.round(unit.price * ctx.priceMul))}G`);
    }
    if (unit.kind === "monster" && ctx.threatMul !== 1) {
      tonight.push(`今夜の脅威 ${Math.max(1, Math.round(unit.threat * ctx.threatMul))}`);
    }
    if (unit.kind === "monster" && ctx.monstersActive === false) tonight.push("今夜は休止");
    body = `
      <h3>${unit.emoji} ${esc(unit.name)}</h3>
      <p>${esc(unit.blurb)}</p>
      <p class="hint">${esc(unitStatLine(unit))} / 配置 ${unit.cost}G / 維持 ${unit.upkeep}G${placed.temp ? "（臨時につき維持なし）" : ""}${tonight.length ? ` / ${tonight.join(" / ")}` : ""}</p>
      ${state.phase === "prep" ? `<button type="button" class="btn danger" data-act="remove" data-f="${cell.f}" data-c="${cell.c}">撤去する（返金 ${refund}G）</button>` : ""}
    `;
  }
  const reach = state.phase === "prep"
    ? `<p class="preview-line">${reached && step ? esc(step.text) : "選択中の客は、机上ではここまで来ない。"}</p>`
    : "";
  return `<div class="detail">${body}${reach}</div>`;
}

function renderLog(state) {
  let items = [];
  if (state.phase === "night" && state.night) {
    items = state.night.steps.slice(0, state.night.cursor).slice(-8).map((s) => ({
      day: state.day,
      kind: s.kind === "death" ? "bad" : s.purchases ? "good" : "info",
      text: s.text,
    }));
  } else {
    items = state.log.slice(0, 12);
  }
  const lis = items.map((e) => `<li class="${esc(e.kind)}"><span class="day">${e.day}日</span>${esc(e.text)}</li>`).join("");
  document.querySelector("#log").innerHTML = `<h2>${state.phase === "night" ? "営業実況" : "業務ログ"}</h2><ul>${lis}</ul>`;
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
  root.innerHTML = `<div class="modal-back"><div class="modal" role="dialog" aria-modal="true">${inner}</div></div>`;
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
    <div class="grid-3">
      <div class="kv"><span>入場料</span><b>${yen(s.entrance)}</b></div>
      <div class="kv"><span>ポーション</span><b>${yen(s.potion)}</b></div>
      <div class="kv"><span>原価</span><b>${yen(s.wholesale)}</b></div>
      <div class="kv"><span>宿代</span><b>${yen(s.inn)}</b></div>
      <div class="kv"><span>通行料</span><b>${yen(s.toll)}</b></div>
      <div class="kv"><span>残骸回収</span><b>${yen(s.salvage)}</b></div>
      <div class="kv"><span>維持費</span><b>${yen(s.upkeep)}</b></div>
      <div class="kv"><span>本部費</span><b>${yen(s.hq)}</b></div>
      <div class="kv"><span>評判 / KP</span><b>${signed(s.repDelta)} / +${s.kpDelta}</b></div>
    </div>
    <p class="hint">来客 ${s.visitors} / 踏破 ${s.clears} / 引き返し ${s.retreats} / 死亡 ${s.deaths} / 理想 ${s.ideals}</p>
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
