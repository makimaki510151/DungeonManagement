/** 営業シミュレーション。DOMを持たない。 */

import { CATALOG_BY_ID, ENTRANCE_FEE, FLOORS, ROOMS, hqFee } from "./data.js";

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildPath(floors = FLOORS, rooms = ROOMS) {
  const path = [];
  for (let f = 0; f < floors; f++) {
    const cols = [...Array(rooms).keys()];
    if (f % 2 === 1) cols.reverse();
    for (const c of cols) path.push({ f, c, index: path.length });
  }
  return path;
}

export function monsterDamage(adv, unit, variance = 1) {
  const def = unit.ignoreDef ? 0 : adv.def;
  const base = Math.max(1, unit.threat - def - Math.floor(adv.atk / 4));
  return Math.max(1, Math.round(base * variance));
}

export function trapDamage(adv, power, variance = 1) {
  const base = Math.max(1, power - Math.floor(adv.def / 2));
  return Math.max(1, Math.round(base * variance));
}

export function fleeThreshold(adv) {
  const caution = Math.max(0, adv.caution - (adv.lureLeft > 0 ? 0.22 : 0));
  return adv.maxHp * (0.06 + caution * 0.24);
}

function hashId(id = "") {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 33 + id.charCodeAt(i)) >>> 0;
  return h;
}

function varianceOf(ctx, advIndex, pathIndex, id) {
  if (!ctx.variance) return 1;
  const rng = mulberry32((ctx.day * 10007 + advIndex * 917 + pathIndex * 53 + hashId(id) + 13) >>> 0);
  return 0.86 + rng() * 0.28;
}

function perceivedMonsterDamage(adv, unit) {
  const real = monsterDamage(adv, unit, 1);
  if (!unit.disguise) return real;
  if (adv.greed >= 0.72) return Math.round(real * 0.15);
  if (adv.greed >= 0.38) return Math.round(real * 0.5);
  return real;
}

function estimatedDamage(adv, unit) {
  if (!unit) return 0;
  if (unit.kind === "monster") return perceivedMonsterDamage(adv, unit);
  if (unit.kind === "trap") {
    const imm = trapDamage(adv, unit.power, 1);
    const extra = unit.poisonTurns ? unit.poisonDmg * unit.poisonTurns * 0.5 : 0;
    return Math.round(imm + extra);
  }
  if (unit.kind === "curse") return unit.power || 0;
  if (unit.kind === "toll") return trapDamage(adv, unit.tollDmg, 1);
  return 0;
}

export function decideEnter(adv, unit) {
  if (!unit) return "enter";
  if (unit.kind === "shop" || unit.kind === "inn" || unit.kind === "lure") return "enter";

  if (unit.kind === "toll") {
    return tollChoice(adv, unit) === "retreat" ? "retreat" : "enter";
  }

  const dmg = estimatedDamage(adv, unit);
  if (dmg >= adv.hp) return "retreat";
  if (adv.hp - dmg < fleeThreshold(adv) && adv.greed < 0.78) return "retreat";
  return "enter";
}

function cloneAdv(adv) {
  return {
    ...adv,
    healCut: adv.healCut ?? 1,
    lureLeft: 0,
    curseLeft: 0,
    poisonLeft: 0,
    poisonDmg: 0,
    tollsPaid: 0,
  };
}

function tollChoice(adv, unit) {
  if ((adv.tollsPaid || 0) >= 1) return "retreat";
  const td = trapDamage(adv, unit.tollDmg, 1);
  const pricey = unit.toll > adv.gold * 0.3;
  const preferTank = adv.greed >= 0.75 && td <= adv.maxHp * 0.3;
  if (adv.gold >= unit.toll && !preferTank && !pricey) return "pay";
  if (pricey && adv.caution >= 0.5 && !preferTank) return "retreat";
  if (td >= adv.hp) return "retreat";
  if (adv.hp - td < fleeThreshold(adv) && adv.greed < 0.78) return "retreat";
  if (adv.gold >= unit.toll && !preferTank) return "pay";
  return "tank";
}

function pathNodes(grid, ctx) {
  return buildPath().map(({ f, c, index }) => {
    const cell = grid[f]?.[c];
    if (!cell) return { f, c, index, unit: null, temp: false, suppressed: null };
    const base = CATALOG_BY_ID[cell.id];
    if (!base) return { f, c, index, unit: null, temp: false, suppressed: null };
    if (base.kind === "monster" && ctx.monstersActive === false) {
      return { f, c, index, unit: null, temp: !!cell.temp, suppressed: base };
    }
    const unit = { ...base };
    if (unit.threat && ctx.threatMul && ctx.threatMul !== 1) {
      unit.threat = Math.max(1, Math.round(unit.threat * ctx.threatMul));
    }
    return { f, c, index, unit, temp: !!cell.temp, suppressed: null };
  });
}

function snap(adv, extra) {
  return {
    hp: adv.hp,
    maxHp: adv.maxHp,
    gold: adv.gold,
    name: adv.name,
    emoji: adv.emoji,
    ...extra,
  };
}

function scoreOne(outcome, adv, roomsCleared) {
  if (outcome === "turnaway") {
    return { rep: 0, ideal: false, review: `${adv.name}は所持金が足りず、門の前で帰った。` };
  }
  if (outcome === "death") {
    return { rep: -11, ideal: false, review: `${adv.name}はダンジョンで力尽きた。協会の掲示板に悪評が貼られる。` };
  }
  const spend = adv.startGold > 0 ? (adv.startGold - adv.gold) / adv.startGold : 0;
  const hpR = adv.maxHp > 0 ? adv.hp / adv.maxHp : 0;
  if (outcome === "retreat" && roomsCleared === 0) {
    return {
      rep: -3,
      ideal: false,
      review: `${adv.name}は最初の部屋を前に引き返した。厳しすぎる、と街で噂になっている。`,
    };
  }
  let rep = 1;
  let ideal = false;
  let review = `${adv.name}は無事に戻った。「まあ、こんなものか」。`;
  if (spend >= 0.38 && hpR <= 0.55 && adv.hp > 0) {
    rep = 4;
    ideal = true;
    review = `${adv.name}は息を切らして笑った。「死ぬかと思った。あの薬がなければ帰れなかった。また来る」。`;
  } else if (spend < 0.12 && hpR > 0.8) {
    rep = -3;
    review = `${adv.name}は肩をすくめた。「拍子抜けだ。また来る気はしない」。`;
  } else if (hpR <= 0.5 && spend < 0.15 && adv.hp > 0) {
    rep = -1;
    review = `${adv.name}は傷だらけで帰った。「治療ひとつないのか」。`;
  } else if (spend >= 0.22) {
    rep = 2;
    review = `${adv.name}は財布を軽くして帰還した。「なかなか渋い店だ」。`;
  }
  if (outcome === "clear" && spend >= 0.25 && !ideal) {
    rep += 1;
    review = `${adv.name}は最深部まで踏破した。「腹は減ったが、話の種にはなる」。`;
  }
  if ((adv.tollsPaid || 0) > 0 && hpR > 0.7 && !ideal) {
    rep -= 1;
    review = `${adv.name}は通行料に顔をしかめた。「傷も浅いのに、せこい」。`;
  }
  return { rep, ideal, review };
}

export function simulateAdventurer(advIn, grid, ctx, advIndex = 0) {
  const adv = cloneAdv(advIn);
  adv.startGold = adv.gold;
  const steps = [];
  const book = {
    entrance: 0,
    potion: 0,
    wholesale: 0,
    inn: 0,
    toll: 0,
    salvage: 0,
    purchases: 0,
  };
  let roomsCleared = 0;

  const finish = (outcome) => {
    const scored = scoreOne(outcome, adv, roomsCleared);
    return {
      uid: adv.uid,
      name: adv.name,
      emoji: adv.emoji,
      archName: adv.archName,
      repeater: !!adv.repeater,
      outcome,
      hp: Math.max(0, adv.hp),
      maxHp: adv.maxHp,
      gold: adv.gold,
      startGold: adv.startGold,
      atk: adv.atk,
      baseAtk: adv.baseAtk ?? adv.atk,
      def: adv.def,
      caution: adv.caution,
      greed: adv.greed,
      buyLine: adv.buyLine,
      regen: adv.regen,
      arch: adv.arch,
      roomsCleared,
      steps,
      book,
      ...scored,
    };
  };

  if (ctx.closed) {
    steps.push(snap(adv, { kind: "closed", pathIndex: null, text: "本日は休業。客は門の前で看板を読んで帰った。" }));
    return finish("turnaway");
  }

  if (adv.gold < (ctx.entranceFee ?? ENTRANCE_FEE)) {
    steps.push(snap(adv, { kind: "turnaway", pathIndex: null, text: `${adv.name}は入場料が払えず、門の前で頭を下げた。` }));
    return finish("turnaway");
  }

  const fee = ctx.entranceFee ?? ENTRANCE_FEE;
  adv.gold -= fee;
  book.entrance += fee;
  steps.push(snap(adv, {
    kind: "enter",
    pathIndex: null,
    gate: "entrance",
    pop: `-${fee}`,
    popClass: "loss",
    text: `${adv.name}が入場した（${fee}G）。HP ${adv.hp} / 所持 ${adv.gold}G。`,
  }));

  const path = pathNodes(grid, ctx);
  const wound = (dmg) => {
    adv.hp = Math.max(0, adv.hp - dmg);
    return adv.hp === 0;
  };
  const die = (node) => {
    const salvage = Math.floor(adv.gold * 0.5);
    book.salvage += salvage;
    adv.hp = 0;
    steps.push(snap(adv, {
      kind: "death",
      pathIndex: node?.index ?? null,
      f: node?.f,
      c: node?.c,
      gate: null,
      pop: salvage ? `+${salvage}` : null,
      popClass: "gain",
      text: `${adv.name}は力尽きた。残骸から${salvage}Gを回収した。`,
      salvage,
    }));
    return finish("death");
  };

  const pendingEmpty = [];
  const flushEmpty = () => {
    if (pendingEmpty.length === 0) return;
    const last = pendingEmpty[pendingEmpty.length - 1];
    const n = pendingEmpty.length;
    pendingEmpty.length = 0;
    steps.push(snap(adv, {
      kind: "empty",
      pathIndex: last.index,
      f: last.f,
      c: last.c,
      text: n === 1 ? `${adv.name}は空室を通りすぎた。` : `${adv.name}は空室を${n}部屋通りすぎた。`,
    }));
  };

  for (const node of path) {
    if (adv.poisonLeft > 0) {
      flushEmpty();
      const dmg = adv.poisonDmg;
      adv.poisonLeft -= 1;
      const dead = wound(dmg);
      steps.push(snap(adv, {
        kind: "poison",
        pathIndex: node.index,
        f: node.f,
        c: node.c,
        pop: `-${dmg}`,
        popClass: "hurt",
        text: `残っていた毒が回り、${adv.name}は${dmg}のダメージ。`,
      }));
      if (dead) return die(node);
    }

    if (adv.curseLeft > 0) {
      adv.curseLeft -= 1;
      if (adv.curseLeft <= 0) adv.healCut = 1;
    }

    const unit = node.unit;
    if (node.suppressed) {
      flushEmpty();
      steps.push(snap(adv, {
        kind: "rest",
        pathIndex: node.index,
        f: node.f,
        c: node.c,
        text: `${node.suppressed.name}は檻の中で腕を組み、今日は働かない。`,
      }));
      roomsCleared += 1;
      if (adv.lureLeft > 0) adv.lureLeft -= 1;
      continue;
    }

    if (unit && decideEnter(adv, unit) === "retreat") {
      flushEmpty();
      steps.push(snap(adv, {
        kind: "retreat",
        pathIndex: node.index,
        f: node.f,
        c: node.c,
        text: `${adv.name}は${unit.name}の気配を見て、引き返すことにした。`,
      }));
      steps.push(snap(adv, {
        kind: "leave",
        pathIndex: null,
        gate: "entrance",
        text: `${adv.name}は帰還した。残金 ${adv.gold}G / HP ${adv.hp}。`,
      }));
      return finish("retreat");
    }

    if (!unit) {
      const quiet = adv.regen <= 0 || adv.hp >= adv.maxHp;
      if (quiet) {
        pendingEmpty.push(node);
        roomsCleared += 1;
        if (adv.lureLeft > 0) adv.lureLeft -= 1;
        continue;
      }
      flushEmpty();
      steps.push(snap(adv, {
        kind: "empty",
        pathIndex: node.index,
        f: node.f,
        c: node.c,
        text: `${adv.name}は空室を通りすぎた。`,
      }));
    } else if (unit.kind === "monster") {
      flushEmpty();
      const v = varianceOf(ctx, advIndex, node.index, unit.id);
      const dmg = monsterDamage(adv, unit, v);
      const dead = wound(dmg);
      const disguise = unit.disguise;
      steps.push(snap(adv, {
        kind: "fight",
        pathIndex: node.index,
        f: node.f,
        c: node.c,
        pop: `-${dmg}`,
        popClass: "hurt",
        dmg,
        text: disguise
          ? `${adv.name}は宝箱に飛びついた。中身は${unit.name}で、${dmg}のダメージ。`
          : `${adv.name}は${unit.name}と交戦し、${dmg}のダメージを負った。`,
      }));
      if (dead) return die(node);
    } else if (unit.kind === "trap") {
      flushEmpty();
      const v = varianceOf(ctx, advIndex, node.index, unit.id);
      const dmg = trapDamage(adv, unit.power, v);
      const dead = wound(dmg);
      if (unit.poisonTurns) {
        adv.poisonLeft = unit.poisonTurns;
        adv.poisonDmg = unit.poisonDmg;
      }
      steps.push(snap(adv, {
        kind: "trap",
        pathIndex: node.index,
        f: node.f,
        c: node.c,
        pop: `-${dmg}`,
        popClass: "hurt",
        dmg,
        text: unit.poisonTurns
          ? `${unit.name}が作動。${dmg}のダメージ、そして毒が身体に残った。`
          : `${unit.name}が作動し、${dmg}のダメージ。`,
      }));
      if (dead) return die(node);
    } else if (unit.kind === "shop") {
      flushEmpty();
      const price = Math.max(1, Math.round(unit.price * (ctx.priceMul || 1)));
      const healBase = Math.max(1, Math.round(unit.heal * adv.healCut));
      let n = 0;
      let healed = 0;
      while (n < 4 && adv.hp < adv.maxHp && adv.hp <= adv.buyLine * adv.maxHp + 0.001 && adv.gold >= price) {
        adv.gold -= price;
        const before = adv.hp;
        adv.hp = Math.min(adv.maxHp, adv.hp + healBase);
        healed += adv.hp - before;
        book.potion += price;
        book.wholesale += unit.wholesale;
        book.purchases += 1;
        n += 1;
      }
      steps.push(snap(adv, {
        kind: "shop",
        pathIndex: node.index,
        f: node.f,
        c: node.c,
        purchases: n,
        pop: n ? `-${price * n}` : null,
        popClass: n ? "loss" : null,
        text: n
          ? `${adv.name}は${unit.name}でポーションを${n}本買った（${price}G×${n}、HP+${healed}）。`
          : `${adv.name}は${unit.name}を覗いたが、何も買わなかった。`,
      }));
    } else if (unit.kind === "inn") {
      flushEmpty();
      const price = Math.max(1, Math.round(unit.price * (ctx.priceMul || 1)));
      let n = 0;
      if (adv.hp < adv.maxHp && adv.hp <= adv.buyLine * adv.maxHp + 0.001 && adv.gold >= price) {
        adv.gold -= price;
        const missing = adv.maxHp - adv.hp;
        adv.hp = Math.min(adv.maxHp, adv.hp + Math.max(1, Math.round(missing * (adv.healCut || 1))));
        book.inn += price;
        book.purchases += 1;
        n = 1;
      }
      steps.push(snap(adv, {
        kind: "inn",
        pathIndex: node.index,
        f: node.f,
        c: node.c,
        purchases: n,
        pop: n ? `-${price}` : null,
        popClass: n ? "loss" : null,
        text: n
          ? (adv.hp >= adv.maxHp
            ? `${adv.name}は${unit.name}に泊まり、${price}Gで全回復した。`
            : `${adv.name}は${unit.name}に${price}G払ったが、呪いで回復しきらなかった。`)
          : `${adv.name}は${unit.name}の前を通過した。`,
      }));
    } else if (unit.kind === "toll") {
      flushEmpty();
      const choice = tollChoice(adv, unit);
      const v = varianceOf(ctx, advIndex, node.index, unit.id);
      const td = trapDamage(adv, unit.tollDmg, v);
      if (choice === "pay") {
        adv.gold -= unit.toll;
        adv.tollsPaid = (adv.tollsPaid || 0) + 1;
        book.toll += unit.toll;
        steps.push(snap(adv, {
          kind: "toll",
          pathIndex: node.index,
          f: node.f,
          c: node.c,
          purchases: 1,
          paid: true,
          pop: `-${unit.toll}`,
          popClass: "loss",
          text: `${adv.name}は${unit.name}で${unit.toll}Gを払った。`,
        }));
      } else {
        const dead = wound(td);
        steps.push(snap(adv, {
          kind: "toll",
          pathIndex: node.index,
          f: node.f,
          c: node.c,
          purchases: 0,
          paid: false,
          pop: `-${td}`,
          popClass: "hurt",
          text: `${adv.name}は通行料を拒み、${td}のダメージを受けた。`,
        }));
        if (dead) return die(node);
      }
    } else if (unit.kind === "lure") {
      flushEmpty();
      adv.lureLeft = unit.lureRooms;
      steps.push(snap(adv, {
        kind: "lure",
        pathIndex: node.index,
        f: node.f,
        c: node.c,
        text: `${adv.name}は${unit.name}を読み、この先への警戒を緩めた。`,
      }));
    } else if (unit.kind === "curse") {
      flushEmpty();
      const v = varianceOf(ctx, advIndex, node.index, unit.id);
      const dmg = Math.max(1, Math.round((unit.power || 1) * v));
      const dead = wound(dmg);
      adv.healCut = Math.min(adv.healCut, unit.healCut ?? 0.55);
      adv.curseLeft = unit.curseTurns ?? 4;
      steps.push(snap(adv, {
        kind: "curse",
        pathIndex: node.index,
        f: node.f,
        c: node.c,
        pop: `-${dmg}`,
        popClass: "hurt",
        text: `${unit.name}が${adv.name}に絡みつく。${dmg}のダメージ、回復の効きが落ちた。`,
      }));
      if (dead) return die(node);
    }

    roomsCleared += 1;

    if (adv.regen > 0 && adv.hp > 0 && adv.hp < adv.maxHp) {
      const n = Math.max(1, Math.round(adv.regen * (adv.healCut || 1)));
      const before = adv.hp;
      adv.hp = Math.min(adv.maxHp, adv.hp + n);
      const gained = adv.hp - before;
      if (gained > 0) {
        steps.push(snap(adv, {
          kind: "regen",
          pathIndex: node.index,
          f: node.f,
          c: node.c,
          pop: `+${gained}`,
          popClass: "heal",
          text: `${adv.name}は信仰でHPを${gained}回復した。`,
        }));
      }
    }

    if (unit?.kind === "lure") {
      /* lureLeft は次の部屋の判断から効く。この部屋では減らさない */
    } else if (adv.lureLeft > 0) {
      adv.lureLeft -= 1;
    }
  }

  flushEmpty();
  steps.push(snap(adv, {
    kind: "clear",
    pathIndex: null,
    gate: "exit",
    text: `${adv.name}は最深部を踏破して帰還した。残金 ${adv.gold}G / HP ${adv.hp}。`,
  }));
  return finish("clear");
}

function hasTempMonster(grid) {
  for (const row of grid) {
    for (const cell of row) {
      if (!cell?.temp) continue;
      const u = CATALOG_BY_ID[cell.id];
      if (u?.kind === "monster") return true;
    }
  }
  return false;
}

export function fixedCost(grid, ctx) {
  if (ctx.closed || ctx.waiveUpkeep) return { upkeep: 0, hq: 0, total: 0, lines: [] };
  const lines = [];
  let upkeep = 0;
  for (let f = 0; f < grid.length; f++) {
    for (let c = 0; c < grid[f].length; c++) {
      const cell = grid[f][c];
      if (!cell) continue;
      const unit = CATALOG_BY_ID[cell.id];
      if (!unit) continue;
      if (cell.temp) {
        lines.push({ name: `${unit.name}（臨時）`, cost: 0 });
        continue;
      }
      let cost = Math.round(unit.upkeep * (ctx.upkeepMul || 1));
      if (unit.kind === "monster") {
        if (ctx.monstersActive === false) cost = 0;
        else cost = Math.round(cost * (ctx.monsterUpkeepMul || 1));
      }
      upkeep += cost;
      lines.push({ name: unit.name, cost });
    }
  }
  const hq = hqFee(ctx.day || 1);
  return { upkeep, hq, total: upkeep + hq, lines };
}

export function simulateDay(visitors, grid, ctx) {
  const adventures = [];
  if (ctx.closed) {
    adventures.push({
      uid: "closed",
      name: "休業",
      emoji: "🚪",
      outcome: "turnaway",
      hp: 0,
      maxHp: 0,
      gold: 0,
      startGold: 0,
      roomsCleared: 0,
      steps: [snap({ hp: 0, maxHp: 0, gold: 0, name: "店", emoji: "🚪" }, {
        kind: "closed",
        pathIndex: null,
        text: "本日休業。維持費はかからなかった。",
      })],
      book: { entrance: 0, potion: 0, wholesale: 0, inn: 0, toll: 0, salvage: 0, purchases: 0 },
      rep: 0,
      ideal: false,
      review: "休業の札を出した。常連は肩をすくめて通り過ぎた。",
    });
  } else {
    visitors.forEach((v, i) => {
      adventures.push(simulateAdventurer(v, grid, ctx, i));
    });
  }

  const cost = fixedCost(grid, ctx);
  let entrance = 0;
  let potion = 0;
  let wholesale = 0;
  let inn = 0;
  let toll = 0;
  let salvage = 0;
  let rep = 0;
  let ideals = 0;
  let deaths = 0;
  const reviews = [];

  for (const a of adventures) {
    entrance += a.book.entrance;
    potion += a.book.potion;
    wholesale += a.book.wholesale;
    inn += a.book.inn;
    toll += a.book.toll;
    salvage += a.book.salvage;
    rep += a.rep;
    if (a.ideal) ideals += 1;
    if (a.outcome === "death") deaths += 1;
    reviews.push({ name: a.name, emoji: a.emoji, text: a.review, rep: a.rep, outcome: a.outcome, ideal: a.ideal });
  }

  if (!ctx.closed && deaths >= 2) {
    rep -= 6;
    reviews.push({ name: "協会", emoji: "📜", text: "一日に複数の死者が出て、協会が警告を出した。", rep: -6, outcome: "bad" });
  }
  if (!ctx.closed && visitors.length >= 2 && deaths === visitors.length) {
    rep -= 6;
    reviews.push({ name: "街", emoji: "🏚️", text: "全滅の噂が街を一周した。", rep: -6, outcome: "bad" });
  }
  if (!ctx.closed && deaths === 0 && ideals >= 1 && visitors.length > 0) {
    rep += 1;
    reviews.push({ name: "口コミ", emoji: "✨", text: "死者なしで、語りたくなる客がいた。口コミが一段広がった。", rep: 1, outcome: "good" });
  }
  if (ctx.closed) {
    rep -= 3;
    reviews.push({ name: "休業", emoji: "🚪", text: "休んだ日は、少しだけ忘れられる。", rep: -3, outcome: "bad" });
  }

  if (ctx.variance && hasTempMonster(grid)) {
    const rng = mulberry32((ctx.day * 17 + 91) >>> 0);
    if (rng() < 0.4) {
      rep -= 8;
      reviews.push({ name: "臨時魔物", emoji: "💢", text: "閉店後、臨時の魔物が暴走した。悪評が追加で立った。", rep: -8, outcome: "bad" });
    }
  }

  const unclamped = rep;
  if (rep > 0) rep = Math.round(rep * (ctx.repGainMul || 1));
  rep = Math.max(-28, Math.min(18, rep));

  const income = entrance + potion + inn + toll + salvage;
  const expense = cost.total + wholesale;
  const profit = income - expense;

  const sold = potion + inn + toll;
  let kp = 1;
  if (!ctx.closed && sold > 0) kp += 1;
  if (!ctx.closed) kp += ideals;
  if (!ctx.closed && deaths === 0 && sold > 0 && visitors.length > 0) kp += 1;
  kp = Math.min(6, kp);

  const flatSteps = [];
  adventures.forEach((a, advIndex) => {
    for (const s of a.steps) flatSteps.push({ ...s, advIndex });
  });

  return {
    adventures,
    steps: flatSteps,
    reviews,
    entrance,
    potion,
    wholesale,
    potionProfit: potion - wholesale,
    inn,
    toll,
    salvage,
    upkeep: cost.upkeep,
    hq: cost.hq,
    income,
    expense,
    profit,
    repDelta: rep,
    repUnclamped: unclamped,
    kpDelta: kp,
    ideals,
    deaths,
    clears: adventures.filter((a) => a.outcome === "clear").length,
    retreats: adventures.filter((a) => a.outcome === "retreat").length,
    visitors: visitors.length,
  };
}

export function satisfactionOf(a) {
  if (a.outcome === "death" || a.outcome === "turnaway") return 0;
  const spend = a.startGold > 0 ? (a.startGold - a.gold) / a.startGold : 0;
  const hpR = a.maxHp > 0 ? a.hp / a.maxHp : 0;
  let s = 0.28 + spend * 0.55;
  if (hpR > 0 && hpR <= 0.55) s += 0.18;
  if (hpR > 0.85 && spend < 0.15) s -= 0.45;
  return Math.max(0, Math.min(1, s));
}
