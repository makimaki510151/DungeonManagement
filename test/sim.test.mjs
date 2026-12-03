import assert from "node:assert/strict";
import test from "node:test";
import { CATALOG_BY_ID, createGrid, day1Party, makeAdventurer } from "../js/data.js";
import { decideEnter, fixedCost, simulateAdventurer, simulateDay, buildPath } from "../js/sim.js";

function gridWith(pairs) {
  const grid = createGrid();
  const path = buildPath();
  for (const [i, id] of pairs) {
    const { f, c } = path[i];
    grid[f][c] = { id };
  }
  return grid;
}

function ctx(extra = {}) {
  return {
    variance: false,
    day: 1,
    entranceFee: 8,
    priceMul: 1,
    upkeepMul: 1,
    monsterUpkeepMul: 1,
    monstersActive: true,
    threatMul: 1,
    waiveUpkeep: false,
    closed: false,
    repGainMul: 1,
    ...extra,
  };
}

const party = day1Party();
const starter = gridWith([[0, "slime"], [1, "potion"], [2, "spike"]]);

test("教科書配置は死者ゼロで薬が売れ、傭兵だけ治療不足になる", () => {
  const sim = simulateDay(party, starter, ctx());
  const [allen, bella, cole] = sim.adventures;
  assert.equal(sim.deaths, 0);
  assert.ok(sim.profit > 40);
  assert.ok(sim.repDelta > 0);
  assert.equal(sim.kpDelta, 4);
  assert.equal(allen.book.purchases, 1);
  assert.equal(allen.ideal, true);
  assert.equal(allen.outcome, "clear");
  assert.equal(bella.book.purchases, 0);
  assert.equal(bella.rep, -1);
  assert.equal(cole.book.purchases, 2);
  assert.ok(sim.potion > 0);
});

test("薬屋を先に置くと誰も買わない", () => {
  const sim = simulateDay(party, gridWith([[0, "potion"], [1, "slime"], [2, "spike"]]), ctx());
  assert.equal(sim.potion, 0);
  assert.ok(sim.profit < 0);
  assert.equal(sim.adventures[0].book.purchases, 0);
});

test("入口のオークは金になる客を門前で帰す", () => {
  const sim = simulateDay(party, gridWith([[0, "orc"]]), ctx());
  assert.equal(sim.potion, 0);
  assert.ok(sim.repDelta < 0);
  assert.equal(sim.adventures[0].outcome, "retreat");
  assert.equal(sim.adventures[0].roomsCleared, 0);
  assert.equal(sim.deaths, 0);
});

test("スライムを二体重ねると見習いが薬屋の前で帰る", () => {
  const sim = simulateDay(party, gridWith([[0, "slime"], [1, "slime"], [2, "potion"]]), ctx());
  assert.equal(sim.adventures[0].book.purchases, 0);
  assert.equal(sim.adventures[0].outcome, "retreat");
  assert.ok(sim.adventures[1].book.purchases >= 1);
});

test("空のダンジョンは入場料だけで評判が落ち、技術点は最低", () => {
  const sim = simulateDay(party, createGrid(), ctx());
  assert.equal(sim.potion, 0);
  assert.ok(sim.repDelta < 0);
  assert.equal(sim.kpDelta, 1);
  assert.equal(sim.deaths, 0);
});

test("富豪はミミックを避け、盗賊は飛びつく", () => {
  const mimic = CATALOG_BY_ID.mimic;
  const noble = party[2];
  const thief = makeAdventurer("thief", {
    uid: "thief",
    name: "盗賊",
    maxHp: 46,
    hp: 46,
    atk: 11,
    def: 3,
    gold: 60,
  });
  assert.equal(decideEnter(noble, mimic), "retreat");
  assert.equal(decideEnter(thief, mimic), "enter");
});

test("売価アップでポーション売上だけが増える", () => {
  const base = simulateDay(party, starter, ctx());
  const boosted = simulateDay(party, starter, ctx({ priceMul: 1.2 }));
  assert.ok(boosted.potion > base.potion);
  assert.equal(boosted.wholesale, base.wholesale);
});

test("固定費は維持費と本部費の合計", () => {
  const cost = fixedCost(starter, ctx());
  assert.equal(cost.upkeep, 12);
  assert.equal(cost.hq, 20);
  assert.equal(cost.total, 32);
});

test("猪突の盗賊はオークの乱数で死ぬことがある", () => {
  const thief = makeAdventurer("thief", {
    uid: "thief",
    name: "盗賊",
    maxHp: 46,
    hp: 46,
    atk: 11,
    def: 3,
    gold: 60,
    caution: 0.46,
    greed: 0.84,
    buyLine: 0.52,
  });
  let deaths = 0;
  for (let day = 1; day <= 80; day++) {
    const sim = simulateAdventurer(thief, gridWith([[0, "orc"]]), ctx({ variance: true, day }), 0);
    if (sim.outcome === "death") deaths += 1;
  }
  assert.ok(deaths > 0);
});

test("机上演習は同じ配置なら同じ結果", () => {
  const a = simulateDay(party, starter, ctx());
  const b = simulateDay(party, starter, ctx());
  assert.equal(a.profit, b.profit);
  assert.equal(a.repDelta, b.repDelta);
  assert.equal(a.adventures[0].hp, b.adventures[0].hp);
});
