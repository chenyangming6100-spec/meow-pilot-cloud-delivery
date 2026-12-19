// shots.js — 截图摆拍：?shot=title|play|drop|win 定格到指定画面，
// 用固定种子、固定状态渲染一帧，供 4 张截图使用（真实渲染，不修图不拼图）。

import { createPlane } from './plane.js';
import { buildWorld } from './world.js';

export function stageShot(name, game) {
  game.seed = 7;
  game.time = 12;
  if (name === 'title') {
    game.state = 'title';
    game.level = 1;
    game.world = buildWorld(1, 7);
    game.plane = createPlane();
    game.plane.x = 1200; game.plane.alt = 210;
    game.score = 0;
    game.objectiveText = '穿过 5 个金环，把快递送上天！';
    game.packages = []; game.particles = [];
    game.banner = null;
    return;
  }
  if (name === 'play') {
    game.state = 'playing';
    game.level = 1;
    game.world = buildWorld(1, 7);
    game.plane = createPlane();
    game.plane.x = 1180; game.plane.alt = 205; game.plane.speed = 62; game.plane.throttle = 0.68;
    game.plane.fuel = 62; game.plane.pitch = 3;
    game.world.rings[0].passed = true;
    game.ringsPassed = 1;
    game.score = 100;
    game.objectiveText = '穿过金环 1 / 5';
    game.packages = []; game.particles = [];
    game.banner = null;
    return;
  }
  if (name === 'drop') {
    game.state = 'playing';
    game.level = 2;
    game.world = buildWorld(2, 7);
    game.plane = createPlane();
    game.plane.x = 2280; game.plane.alt = 150; game.plane.speed = 58; game.plane.throttle = 0.6;
    game.plane.fuel = 55; game.plane.pitch = 0;
    game.packagesLeft = 3;
    game.dropHits = 0;
    game.score = 500;
    game.objectiveText = '飞到屋顶上方，按空格投包裹 0 / 2';
    game.packages = [{ x: 2459, alt: 120, vy: 0, vx: 58, rot: 0.2, done: false, landed: false, hit: false }];
    game.particles = [];
    game.banner = null;
    return;
  }
  if (name === 'win') {
    game.state = 'win';
    game.level = 3;
    game.world = buildWorld(3, 7);
    game.plane = createPlane();
    game.plane.x = 4100; game.plane.alt = 0; game.plane.speed = 30; game.plane.throttle = 0.1;
    game.plane.fuel = 18;
    game.score = 1350;
    game.ringsPassed = 5; game.dropHits = 3;
    game.objectiveText = '三关全部完成！';
    game.winStats = { score: 1350, rings: 5, drops: 3, time: 187, medal: '金牌飞行员' };
    game.packages = []; game.particles = [];
    game.banner = null;
    return;
  }
}
