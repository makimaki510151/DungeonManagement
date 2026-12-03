/** 夜の劇場。客が横に歩き、吹き出しで喋る。 */

import { CATALOG_BY_ID } from "./data.js";
import { buildPath } from "./sim.js";
import { sprite } from "./sprites.js";

const PATH = buildPath();
const STOP = 240;
const LEAD = 150;

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));
}

const HERO_LINE = {
  enter: { rookie: "よし、入ってみる", merc: "仕事だな", noble: "案内はまだかね", veteran: "軽いな", thief: "匂いがする", priest: "足元に気をつけて" },
  fight: { rookie: "こ、来た", merc: "相手になる", noble: "近いわ", veteran: "かかってこい", thief: "隙を見る", priest: "退かぬ" },
  trap: { any: "わっ" },
  shopBuy: { noble: "それを包んで", thief: "まけろ", any: "ください" },
  shopSkip: { any: "今はいい" },
  innBuy: { any: "泊まる" },
  innSkip: { any: "今夜は歩こう" },
  tollPay: { any: "払うよ" },
  tollSkip: { any: "払わん" },
  death: { any: "ここまで、か" },
  retreat: { rookie: "無理だ、帰る", noble: "無礼な店だ", thief: "割に合わん", any: "今日は帰る" },
  clear: { any: "奥まで来た" },
  leave: { any: "おあいそ" },
  turnaway: { any: "入れない…" },
  poison: { any: "毒が回る" },
  curse: { any: "体が重い" },
  lure: { any: "この先、平気そう" },
  regen: { any: "少し楽になった" },
  closed: { any: "休みか" },
};

const BARK = {
  slime: "ぷるん",
  goblin: "金目か",
  wolf: "ガルル",
  wisp: "ひひっ",
  orc: "ぐおお",
  mimic: "がぶっ",
  spike: "カシャン",
  poison: "チクリ",
  pit: "ずぼっ",
  potion: "おだいじに",
  clinic: "上等品だ",
  inn: "いらっしゃい",
  toll: "通行料だ",
  lure: "どうぞ奥へ",
  curse: "絡みつく",
};

function say(table, arch) {
  if (!table) return "";
  return table[arch] || table.any || "";
}

function foeLine(step, unit) {
  if (!unit) return "";
  if (step.kind === "shop" && !(step.purchases > 0)) return "またどうぞ";
  if (step.kind === "inn" && !(step.purchases > 0)) return "またな";
  if (step.kind === "toll" && step.paid === false) return "なら傷で払え";
  return BARK[unit.id] || "";
}

function heroLine(step, arch) {
  if (!step) return "";
  if (step.kind === "shop") return say(step.purchases > 0 ? HERO_LINE.shopBuy : HERO_LINE.shopSkip, arch);
  if (step.kind === "inn") return say(step.purchases > 0 ? HERO_LINE.innBuy : HERO_LINE.innSkip, arch);
  if (step.kind === "toll") return say(step.paid ? HERO_LINE.tollPay : HERO_LINE.tollSkip, arch);
  if (step.kind === "empty" || step.kind === "rest") return "";
  return say(HERO_LINE[step.kind], arch);
}

function heroPose(step) {
  if (!step) return "walk";
  if (step.kind === "death") return "down";
  if (step.kind === "fight" || step.kind === "trap" || step.kind === "poison" || step.kind === "curse" || (step.kind === "toll" && step.paid === false)) return "hurt";
  if ((step.kind === "shop" || step.kind === "inn") && step.purchases > 0) return "cheer";
  if (step.kind === "clear") return "cheer";
  if (step.kind === "retreat" || step.kind === "turnaway" || step.kind === "leave") return "back";
  return "walk";
}

function foePose(step) {
  if (!step) return "idle";
  if (step.kind === "fight" || step.kind === "trap" || step.kind === "poison" || step.kind === "curse" || (step.kind === "toll" && step.paid === false)) return "strike";
  if (step.kind === "shop" || step.kind === "inn" || step.kind === "toll" || step.kind === "lure") return "talk";
  return "idle";
}

function hereOf(step) {
  if (!step) return "entrance";
  if (step.kind === "clear" || step.gate === "exit") return "exit";
  if (step.kind === "enter" || step.kind === "leave" || step.kind === "turnaway" || step.gate === "entrance") return "entrance";
  if (typeof step.pathIndex === "number") return step.pathIndex;
  return "entrance";
}

function stopOf(here) {
  if (here === "exit") return PATH.length + 1;
  if (typeof here === "number") return here + 1;
  return 0;
}

function unitAt(state, here) {
  if (typeof here !== "number") return null;
  const spot = PATH[here];
  if (!spot) return null;
  const cell = state.grid[spot.f]?.[spot.c];
  return cell ? CATALOG_BY_ID[cell.id] : null;
}

function bubble(text, side) {
  if (!text) return "";
  return `<p class="bubble bubble-${side}">${esc(text)}</p>`;
}

function pace(state) {
  const night = state.night;
  const speed = night?.speed || 1;
  const step = night?.steps?.[night.cursor - 1] || null;
  const prev = night?.steps?.[night.cursor - 2] || null;
  const sameGuest = !!(prev && step && prev.advIndex === step.advIndex);
  const rooms = sameGuest ? Math.max(1, Math.abs(stopOf(hereOf(step)) - stopOf(hereOf(prev)))) : 0;
  const base = speed >= 4 ? 0.42 : speed === 2 ? 0.9 : 1.7;
  const perRoom = speed >= 4 ? 0.2 : speed === 2 ? 0.42 : 0.8;
  const raw = rooms === 0 ? 0 : base + Math.max(0, rooms - 1) * perRoom;
  const travel = Math.round(raw * 100) / 100;
  const read = speed >= 4 ? 0.5 : speed === 2 ? 0.95 : 1.8;
  const quiet = step && (step.kind === "empty" || step.kind === "rest");
  const hold = quiet ? (speed >= 4 ? 0.16 : speed === 2 ? 0.28 : 0.45) : read;
  const act = speed >= 4 ? 0.34 : speed === 2 ? 0.52 : 0.72;
  return { travel, hold, act };
}

export function paceMs(state) {
  const { travel, hold } = pace(state);
  return Math.round((travel + hold) * 1000);
}

export function theaterHtml(state) {
  const step = state.night?.steps?.[state.night.cursor - 1] || null;
  const here = hereOf(step);
  const at = stopOf(here);
  const visitor = state.today?.visitors?.[step?.advIndex ?? 0];
  const arch = visitor?.arch || "rookie";
  const unit = unitAt(state, here);
  const pose = heroPose(step);
  const timing = pace(state);
  const heroW = 76;
  const heroPx = unit && typeof here === "number"
    ? LEAD + (at + 1) * STOP - 20 - heroW - 44 - heroW
    : LEAD + at * STOP + 48;
  const closed = step?.kind === "closed";
  const heroTalk = closed ? "" : heroLine(step, arch);
  const foeTalk = unit && here === step?.pathIndex ? foeLine(step, unit) : "";

  const stops = [];
  stops.push(`<div class="stop" style="width:${STOP}px"><span class="sign">入口</span></div>`);
  PATH.forEach((spot, i) => {
    const cell = state.grid[spot.f][spot.c];
    const placed = cell ? CATALOG_BY_ID[cell.id] : null;
    const live = i === here;
    const prop = placed
      ? `<div class="prop" data-pose="${live ? foePose(step) : "idle"}">${live ? bubble(foeTalk, "foe") : ""}<div class="actor">${sprite(placed.id, placed.emoji, placed.name, "lg")}</div></div>`
      : `<span class="sign">${i + 1}</span>`;
    stops.push(`<div class="stop ${live ? "is-live" : ""} ${placed ? "" : "is-empty"}" style="width:${STOP}px">${prop}</div>`);
  });
  stops.push(`<div class="stop" style="width:${STOP}px"><span class="sign">出口</span></div>`);

  const queue = (state.today?.visitors || []).map((v, i) => {
    const mode = i === (step?.advIndex ?? 0) ? "is-now" : i < (step?.advIndex ?? 0) ? "is-done" : "";
    return `<span class="q ${mode}">${sprite(`arch-${v.arch || "guest"}`, v.emoji, v.name, "sm")}</span>`;
  }).join("");

  const hpPct = step && step.maxHp ? Math.max(0, Math.min(100, (step.hp / step.maxHp) * 100)) : 0;
  const where = here === "entrance" ? "入口" : here === "exit" ? "出口" : `${here + 1}/${PATH.length}`;
  const verb = {
    enter: "入場", fight: "戦闘", trap: "罠", shop: step?.purchases > 0 ? "購入" : "素通り",
    inn: step?.purchases > 0 ? "宿泊" : "素通り", toll: step?.paid ? "通行料" : "拒否",
    death: "力尽きた", retreat: "引き返し", clear: "踏破", poison: "毒", curse: "弱体",
    lure: "誘導", regen: "休息", empty: "通過", rest: "通過", leave: "退場", turnaway: "門前", closed: "休業",
  }[step?.kind] || "移動";
  const dmg = step?.pop ? `<span class="float-dmg ${esc(step.popClass || "")}">${esc(step.pop)}</span>` : "";

  const face = visitor?.emoji || "🚪";
  const faceId = visitor ? `arch-${arch}` : "closed";
  const faceName = visitor?.name || "休業";
  return `
    <div class="theater" style="--travel:${timing.travel}s;--act:${timing.act}s">
      <div class="theater-hud">
        <div class="theater-who">
          ${sprite(faceId, face, faceName, "sm")}
          <strong>${esc(faceName)}</strong>
          <span>${esc(closed ? "休業" : `${where} · ${verb}`)}</span>
        </div>
        <div class="theater-hp"><span style="width:${hpPct}%"></span></div>
        <div class="theater-meta">${visitor && step ? `${Math.max(0, Math.round(step.hp))} HP · ${step.gold}G` : ""}</div>
        <div class="theater-queue">${queue}</div>
      </div>
      <div class="theater-view">
        <div class="theater-world" style="width:${LEAD + (PATH.length + 2) * STOP}px">
          <div class="theater-track" data-at="${heroPx}" data-guest="${esc(visitor?.uid || faceName)}">
            <div class="sky"></div>
            <div class="ground"></div>
            <div class="stops" style="padding-left:${LEAD}px">${stops.join("")}</div>
            ${closed ? `<p class="closed-sign">本日休業</p>` : ""}
            ${visitor ? `
              <div class="hero" data-pose="${pose}">
                ${dmg}
                ${bubble(heroTalk, "hero")}
                <div class="actor">${sprite(faceId, face, faceName, "lg")}</div>
              </div>` : ""}
          </div>
        </div>
      </div>
    </div>
  `;
}

let frameToken = 0;

export function mountTheater(root) {
  const world = root.querySelector(".theater-world");
  const track = root.querySelector(".theater-track");
  const hero = root.querySelector(".hero");
  const view = root.querySelector(".theater-view");
  if (!world || !track || !view) return;
  const token = String(++frameToken);
  root.dataset.frame = token;
  const at = track.dataset.at;
  const w = view.clientWidth || 800;
  const scale = Math.min(2.5, Math.max(1.15, w / (STOP * 1.5)));
  const screenHero = Math.round(Math.max(88, Math.min(w * 0.3, 280)));
  const cam = Math.round(screenHero / scale - Number(at));
  const guest = track.dataset.guest || "";
  const sameGuest = root.dataset.guest === guest;
  const prevCam = root.dataset.cam;
  const prevAt = root.dataset.at;
  const hop = sameGuest && prevCam != null && (prevCam !== String(cam) || prevAt !== at);
  world.style.transform = `scale(${scale})`;
  if (!hop) {
    track.style.transition = "none";
    if (hero) hero.style.transition = "none";
  }
  track.style.transform = `translateX(${hop ? prevCam : cam}px)`;
  if (hero) hero.style.left = `${hop ? prevAt : at}px`;
  if (!hop) {
    void track.offsetWidth;
    track.style.transition = "";
    if (hero) hero.style.transition = "";
  }
  const bar = root.querySelector(".theater-hp span");
  const to = bar?.style.width || "";
  if (bar && root.dataset.hp && root.dataset.hp !== to) bar.style.width = root.dataset.hp;
  if (hop || (bar && root.dataset.hp !== to)) {
    requestAnimationFrame(() => {
      if (root.dataset.frame !== token) return;
      track.style.transform = `translateX(${cam}px)`;
      if (hero) hero.style.left = `${at}px`;
      if (bar) bar.style.width = to;
    });
  }
  root.dataset.cam = String(cam);
  root.dataset.at = at;
  root.dataset.guest = guest;
  if (to) root.dataset.hp = to;
}
