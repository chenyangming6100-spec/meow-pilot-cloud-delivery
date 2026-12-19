// world.js — 地形与关卡目标生成：视差草地/河流/小镇/远山/云层，
// 第 1 关金环、第 2 关屋顶空投点、第 3 关跑道。全部由种子决定，同一关每次一样。

import { makeRng } from './random.js';

export const WORLD = {
  LEVEL_LENGTH: 4800, // 每关世界长度（m）
  RING_COUNT: 5,
  DROP_HOUSES: 3,
  PACKAGES: 4,
  RUNWAY_X0: 3600,
  RUNWAY_X1: 4600,
};

export function buildWorld(level, seed) {
  const rng = makeRng(seed + level * 101);
  const w = { level, seed, clouds: [], hills: [], trees: [], houses: [], river: [], rings: [], dropHouses: [], packages: [] };

  for (let i = 0; i < 26; i++) {
    w.clouds.push({ x: rng.range(0, WORLD.LEVEL_LENGTH + 1200), y: rng.range(40, 260), s: rng.range(0.6, 1.6), v: rng.range(2, 6) });
  }
  for (let i = 0; i < 40; i++) {
    w.hills.push({ x: i * 160 + rng.range(-40, 40), h: rng.range(30, 90), w: rng.range(120, 260) });
  }
  for (let i = 0; i < 90; i++) {
    w.trees.push({ x: rng.range(0, WORLD.LEVEL_LENGTH), s: rng.range(0.7, 1.3), kind: rng.int(0, 2) });
  }
  // 河流：两段横穿地面的蓝带
  w.river = [
    { x0: 900, x1: 1150 },
    { x0: 2900, x1: 3250 },
  ];
  // 小镇房屋（装饰 + 第 2 关的空投屋顶从中挑）
  const townX = [700, 1500, 2300, 3100, 3900, 4400];
  for (const x of townX) {
    w.houses.push({ x: x + rng.range(-60, 60), w: rng.range(70, 110), h: rng.range(34, 52), color: rng.pick(['#e88a5a', '#f2b25c', '#7fb3d5', '#e86a6a', '#8fbf7f']), roof: rng.pick(['#c0392b', '#7d5a3c', '#2e6f8e']) });
  }

  if (level === 1) {
    const alts = [130, 230, 170, 270, 210];
    for (let i = 0; i < WORLD.RING_COUNT; i++) {
      w.rings.push({ x: 800 + i * 800, alt: alts[i], r: 46, passed: false, judged: false });
    }
  }
  if (level === 2) {
    const xs = [1300, 2500, 3700];
    for (let i = 0; i < WORLD.DROP_HOUSES; i++) {
      w.dropHouses.push({ x: xs[i], w: 110, hit: false, attempted: false });
    }
    w.packages = WORLD.PACKAGES;
  }
  return w;
}

// 地面高度（m）：缓坡，供远山/地面起伏参考；跑道段强制平坦
export function groundHeightAt(x) {
  if (x >= WORLD.RUNWAY_X0 - 100 && x <= WORLD.RUNWAY_X1 + 100) return 0;
  return 6 * Math.sin(x / 420) + 4 * Math.sin(x / 173 + 2);
}
