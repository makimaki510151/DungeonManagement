import { day1Party, createGrid } from "../js/data.js";
import { buildPath, simulateDay } from "../js/sim.js";

function gridWith(pairs) {
  const grid = createGrid();
  const path = buildPath();
  for (const [i, id] of pairs) {
    const { f, c } = path[i];
    grid[f][c] = { id };
  }
  return grid;
}

const ctx = {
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
};

const layouts = {
  empty: [],
  slimeShopSpike: [[0, "slime"], [1, "potion"], [2, "spike"]],
  slimeShopSpikeShop: [[0, "slime"], [1, "potion"], [2, "spike"], [3, "potion"]],
  twoSlimeShop: [[0, "slime"], [1, "slime"], [2, "potion"], [3, "spike"]],
  spikeSlimeShop: [[0, "spike"], [1, "slime"], [2, "potion"]],
  shopFirst: [[0, "potion"], [1, "slime"], [2, "spike"]],
  goblinShopSpike: [[0, "goblin"], [1, "potion"], [2, "spike"]],
  orcFront: [[0, "orc"]],
  wolfShop: [[0, "wolf"], [1, "potion"]],
  slimeShopPit: [[0, "slime"], [1, "potion"], [2, "pit"]],
  lure: [[0, "slime"], [1, "potion"], [2, "lure"], [3, "spike"], [4, "spike"]],
};

const party = day1Party();
for (const [name, pairs] of Object.entries(layouts)) {
  const sim = simulateDay(party, gridWith(pairs), ctx);
  const lines = sim.adventures.map((a) => {
    const spend = a.startGold ? Math.round((1 - a.gold / a.startGold) * 100) : 0;
    const hp = a.maxHp ? Math.round((a.hp / a.maxHp) * 100) : 0;
    return `${a.name}:${a.outcome}/薬${a.book.purchases}/残${a.gold}/HP${hp}%/消費${spend}%/rep${a.rep}${a.ideal ? "★" : ""}`;
  });
  console.log(
    `\n== ${name} profit=${sim.profit} rep=${sim.repDelta} kp=${sim.kpDelta} deaths=${sim.deaths} potion=${sim.potion} wholesale=${sim.wholesale} upkeep=${sim.upkeep}+hq${sim.hq}`,
  );
  for (const line of lines) console.log(" ", line);
}
