// main.js — 游戏循环、关卡切换、胜负判定、自动测试与截图模式。
// 3 关：1 金环穿行（穿中 4/5 晋级）、2 空投包裹（4 个包裹，投中 2 处屋顶晋级）、
// 3 跑道降落（对准跑道轻触地即胜利）。

import { createPlane, updatePlane } from './plane.js';
import { buildWorld, WORLD } from './world.js';
import { createInput } from './input.js';
import { drawGame, VIEW } from './render.js';
import { initHud, updateHud, drawGauges } from './hud.js';
import { ensureAudio, setEngine, sfx } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const hud = initHud();
const input = createInput(canvas);

export const game = {
  state: 'title', // title | playing | win | lose
  level: 1,
  score: 0,
  seed: 7,
  time: 0,
  plane: createPlane(),
  world: buildWorld(1, 7),
  packages: [],      // 空中/已落地的包裹 {x, alt, vy, vx, rot, done, landed, hit}
  particles: [],
  packagesLeft: WORLD.PACKAGES,
  ringsPassed: 0,
  dropHits: 0,
  objectiveText: '',
  banner: null,
  loseReason: '',
  winStats: null,
  playTime: 0,
  levelStartTime: 0,
};

const LEVEL_NAMES = {
  1: '第 1 关 · 金环穿行',
  2: '第 2 关 · 空投包裹',
  3: '第 3 关 · 跑道降落',
};
const LEVEL_GOALS = {
  1: '穿过 5 个金环（至少穿中 4 个）',
  2: '向 3 处屋顶空投包裹（投中 2 处）',
  3: '减速、对准跑道、轻轻落下',
};

function showOverlay(id) {
  for (const o of ['overlay-title', 'overlay-win', 'overlay-lose']) {
    document.getElementById(o).classList.toggle('hidden', o !== id);
  }
  document.getElementById('hud').classList.toggle('hidden', id === 'overlay-title');
  if (id) document.getElementById(id).classList.remove('hidden');
}

function startLevel(n) {
  game.level = n;
  game.world = buildWorld(n, game.seed);
  const keepScore = game.score;
  game.plane = createPlane();
  game.plane.fuel = 100;
  game.score = keepScore;
  game.packages = [];
  game.particles = [];
  game.packagesLeft = WORLD.PACKAGES;
  game.ringsPassed = 0;
  game.dropHits = 0;
  game.levelStartTime = game.time;
  game.objectiveText = LEVEL_GOALS[n];
  game.banner = { text: LEVEL_NAMES[n], sub: LEVEL_GOALS[n], at: game.time };
  updateObjective();
}

function updateObjective() {
  if (game.level === 1) game.objectiveText = `穿过金环 ${game.ringsPassed} / 5（至少 4 个）`;
  else if (game.level === 2) game.objectiveText = `空投命中 ${game.dropHits} / 2　包裹剩 ${game.packagesLeft} 个`;
  else game.objectiveText = '对准跑道，轻触地降落';
}

function startGame() {
  ensureAudio();
  game.score = 0;
  game.playTime = 0;
  game.state = 'playing';
  showOverlay(null);
  startLevel(1);
}

function endGame(win, reason = '') {
  if (win) {
    game.state = 'win';
    const t = Math.round(game.playTime);
    const medal = game.score >= 1200 ? '金牌飞行员' : game.score >= 900 ? '银牌飞行员' : '铜牌飞行员';
    game.winStats = { score: game.score, rings: game.ringsPassed, drops: game.dropHits, time: t, medal };
    document.getElementById('win-score').textContent = game.score;
    document.getElementById('win-medal').textContent = medal;
    document.getElementById('win-detail').textContent =
      `金环 ${game.ringsPassed} / 5　·　空投命中 ${game.dropHits} 处　·　用时 ${Math.floor(t / 60)}分${t % 60}秒`;
    sfx.win();
    showOverlay('overlay-win');
  } else {
    game.state = 'lose';
    game.loseReason = reason;
    document.getElementById('lose-reason').textContent = reason;
    document.getElementById('lose-score').textContent = game.score;
    sfx.thud();
    showOverlay('overlay-lose');
  }
  setEngine(0, false);
}

function crash(reason) {
  burst(game.plane.x, Math.max(6, game.plane.alt), 26, '#ff7b3c');
  burst(game.plane.x, Math.max(6, game.plane.alt), 14, '#5a5a5a');
  endGame(false, reason);
}

function burst(x, alt, n, color) {
  for (let i = 0; i < n; i++) {
    game.particles.push({
      x: x + (Math.random() - 0.5) * 40, alt: alt + (Math.random() - 0.5) * 20,
      vx: (Math.random() - 0.5) * 60, valt: Math.random() * 40,
      life: 0.9, maxLife: 0.9, size: 3 + Math.random() * 6, color,
    });
  }
}

function dropPackage() {
  if (game.level !== 2 || game.packagesLeft <= 0 || game.state !== 'playing') return;
  game.packagesLeft--;
  game.packages.push({
    x: game.plane.x, alt: game.plane.alt, vy: 0, vx: game.plane.speed,
    rot: 0, done: false, landed: false, hit: false,
  });
  sfx.drop();
  updateObjective();
}

function step(dt) {
  game.time += dt;
  if (game.state === 'playing') game.playTime += dt;
  if (game.state !== 'playing') return;

  const p = game.plane;
  const prevX = p.x;
  if (input.mouseThrottle !== null) p.throttle = input.mouseThrottle;
  const ev = updatePlane(p, dt, input);
  if (ev === 'overspeed') game.plane.damage = p.damage; // damage 已在 updatePlane 里累加

  // 发动机尾烟
  if (Math.random() < dt * 22) {
    game.particles.push({
      x: p.x - 52, alt: p.alt - 2, vx: -14, valt: 4,
      life: 0.7, maxLife: 0.7, size: 3 + Math.random() * 3, color: 'rgba(255,255,255,0.85)',
    });
  }
  for (const pt of game.particles) { pt.x += pt.vx * dt; pt.alt += pt.valt * dt; pt.life -= dt; }
  game.particles = game.particles.filter((pt) => pt.life > 0 && pt.x > p.x - 400);

  // 第 1 关：穿环判定（按穿越 x 坐标那一刻的高度差）
  if (game.level === 1) {
    for (const r of game.world.rings) {
      if (!r.judged && prevX < r.x && p.x >= r.x) {
        r.judged = true;
        const d = Math.abs(p.alt - r.alt);
        if (d <= r.r) {
          r.passed = true; game.ringsPassed++;
          game.score += d < 18 ? 150 : 100;
          sfx.ring();
          burst(r.x, r.alt, 12, '#ffd76e');
          game.banner = { text: d < 18 ? '正中环心！+150' : '穿环成功！+100', sub: '', at: game.time };
        } else {
          sfx.miss();
        }
        updateObjective();
      }
    }
  }

  // 投包裹（空格边缘触发）
  if (input.dropQueued) { input.dropQueued = false; dropPackage(); }

  // 包裹下落
  for (const pk of game.packages) {
    if (pk.done || pk.landed) continue;
    pk.vy += 9.8 * dt * 3.2; // 游戏内重力放大，手感更紧凑
    pk.alt -= pk.vy * dt;
    pk.x += pk.vx * dt; // 水平速度保持不变，与落点预告线的提前量一致
    pk.rot += dt * 1.5;
    if (pk.alt <= 0) {
      pk.alt = 0; pk.landed = true;
      let hit = false;
      if (game.level === 2) {
        for (const h of game.world.dropHouses) {
          if (!h.hit && Math.abs(pk.x - h.x) <= h.w / 2 + 8) { h.hit = true; hit = true; }
        }
      }
      pk.hit = hit;
      if (hit) { game.dropHits++; game.score += 150; sfx.hit(); } else { sfx.miss(); }
      pk.done = true;
      setTimeout(() => { pk.done = true; }, 0);
      updateObjective();
    }
  }
  game.packages = game.packages.filter((pk) => !pk.done || game.time - (pk.doneAt ?? game.time) < 1.2);
  for (const pk of game.packages) if (pk.landed && pk.doneAt === undefined) pk.doneAt = game.time;

  // 触地
  if (p.alt <= 0) {
    if (game.level === 3 && p.x >= WORLD.RUNWAY_X0 && p.x <= WORLD.RUNWAY_X1) {
      if (Math.abs(p.vy) <= 8 && p.speed <= 65) {
        game.score += 200 + Math.round(p.fuel) * 2;
        endGame(true);
        return;
      }
      if (Math.abs(p.vy) <= 11 && p.speed <= 78) {
        p.damage += 30;
        p.alt = 3; p.vy = 2; p.speed *= 0.72;
        sfx.thud();
        game.banner = { text: '落重了！损伤 +30', sub: '再轻一点，拉起来重落', at: game.time };
        if (p.damage >= 100) { crash('硬着陆，飞机散架了'); return; }
      } else {
        crash(p.speed > 78 ? '落地速度太快，冲出跑道' : '落得太重，飞机摔散了');
        return;
      }
    } else {
      crash(game.level === 3 ? '错过跑道，落在了野地里' : '撞到地面了');
      return;
    }
  }

  // 损伤满
  if (p.damage >= 100) { crash('损伤达到 100%，飞机撑不住了'); return; }

  // 关卡推进
  if (p.x >= WORLD.LEVEL_LENGTH) {
    if (game.level === 1) {
      if (game.ringsPassed >= 4) { game.score += 100; startLevel(2); }
      else {
        game.banner = { text: `只穿了 ${game.ringsPassed} 个环，重飞本关`, sub: '至少穿中 4 个才能晋级', at: game.time };
        startLevel(1);
      }
    } else if (game.level === 2) {
      if (game.dropHits >= 2) { game.score += 100; startLevel(3); }
      else {
        game.banner = { text: `只投中 ${game.dropHits} 处，重飞本关`, sub: '至少投中 2 处屋顶才能晋级', at: game.time };
        startLevel(2);
      }
    } else {
      endGame(false, '飞过了跑道，没能落下来');
      return;
    }
  }

  // 燃油耗尽提示（仍可滑翔）
  if (p.fuel <= 0 && game.level === 3 && p.x > WORLD.RUNWAY_X0 - 400) {
    game.banner = { text: '没油了！滑翔落下去', sub: '', at: game.time };
  }
}

function render() {
  ctx.clearRect(0, 0, VIEW.W, VIEW.H);
  drawGame(ctx, game, game.time);
  if (game.state !== 'title') {
    drawGauges(ctx, game.plane);
    updateHud(hud, game);
  }
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt);
  render();
  setEngine(game.plane.throttle, game.state === 'playing');
  if (game.state === 'title') {
    // 标题画面：飞机在空中缓缓巡航
    game.plane.x += 26 * dt;
    if (game.plane.x > 2600) game.plane.x = 0;
  }
  requestAnimationFrame(loop);
}

// ---------- 自动驾驶（仅 autotest 用）：按目标高度调姿态、按目标速度调油门 ----------
function autopilot(ctrl) {
  const p = game.plane;
  let targetAlt = 180;
  if (game.level === 1) {
    const next = game.world.rings.find((r) => !r.judged && r.x > p.x - 50);
    targetAlt = next ? next.alt : 200;
  } else if (game.level === 2) {
    targetAlt = 140;
  } else {
    // 降落进近：4200 米处（跑道中段）接地，坡度 0.07，最高 150 米
    targetAlt = Math.min(150, Math.max(0, (4200 - p.x) * 0.07));
    if (p.x > 4100) targetAlt = 0;
  }
  const err = targetAlt - p.alt;
  let wantPitch;
  if (game.level === 3 && p.x > 1500) {
    // 进近段带 -4° 前馈俯角，紧贴下滑道
    wantPitch = Math.max(-14, Math.min(8, err * 0.25 - 4));
  } else {
    wantPitch = Math.max(-14, Math.min(14, err * 0.15));
  }
  ctrl.pitchUp = wantPitch > p.pitch + 0.3;
  ctrl.pitchDown = wantPitch < p.pitch - 0.3;
  const wantSpeed = game.level === 3 && p.x > 3300 ? 48 : 60;
  ctrl.throttleUp = p.speed < wantSpeed - 2;
  ctrl.throttleDown = p.speed > wantSpeed + 2;
  // 空投：提前量 = 速度 × 下落时间
  if (game.level === 2 && game.packagesLeft > 0) {
    const t = Math.sqrt((2 * Math.max(10, p.alt)) / 31.36); // 与 step() 里的包裹重力一致
    const lead = p.speed * t;
    for (const h of game.world.dropHouses) {
      if (!h.hit && !h.attempted && Math.abs((h.x - lead) - p.x) < 12) {
        h.attempted = true;
        dropPackage();
      }
    }
  }
}

function runAutotest(mode) {
  const dt = 1 / 60;
  const ctrl = { throttleUp: false, throttleDown: false, pitchUp: false, pitchDown: false };
  const trace = [];
  const origStartLevel = startLevel;
  startGame();
  let steps = 0;
  let lastTraceStep = 0;
  while (game.state === 'playing' && steps < 60000) {
    if (mode === 'win') {
      autopilot(ctrl);
      input.throttleUp = ctrl.throttleUp; input.throttleDown = ctrl.throttleDown;
      input.pitchUp = ctrl.pitchUp; input.pitchDown = ctrl.pitchDown;
    } else {
      input.throttleUp = false; input.throttleDown = true;
      input.pitchUp = false; input.pitchDown = true;
    }
    step(dt);
    steps++;
    if (steps - lastTraceStep >= 3000) {
      lastTraceStep = steps;
      const p = game.plane;
      trace.push(`s${steps} L${game.level} x=${Math.round(p.x)} alt=${Math.round(p.alt)} spd=${Math.round(p.speed)} thr=${p.throttle.toFixed(2)} fuel=${Math.round(p.fuel)} hits=${game.dropHits} rings=${game.ringsPassed} pkgs=${game.packagesLeft} score=${game.score}`);
    }
  }
  const result = game.state === 'win' ? 'WIN' : game.state === 'lose' ? 'LOSE' : 'TIMEOUT';
  const el = document.getElementById('autotest-result');
  el.textContent = `AUTOTEST ${mode.toUpperCase()} ${result} score=${game.score} level=${game.level} steps=${steps} reason=${game.loseReason || ''} | ${trace.slice(-6).join(' ; ')}`;
  document.title = el.textContent;
}

// ---------- 启动 ----------
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const autotest = params.get('autotest');

if (shot) {
  stageShot(shot, game);
  if (shot === 'win') {
    document.getElementById('win-score').textContent = game.winStats.score;
    document.getElementById('win-medal').textContent = game.winStats.medal;
    document.getElementById('win-detail').textContent =
      `金环 ${game.winStats.rings} / 5　·　空投命中 ${game.winStats.drops} 处　·　用时 ${Math.floor(game.winStats.time / 60)}分${game.winStats.time % 60}秒`;
    showOverlay('overlay-win');
  }
  else if (shot === 'title') showOverlay('overlay-title');
  else showOverlay(null);
  render();
  document.title = `SHOT ${shot} READY`;
} else if (autotest) {
  showOverlay(null);
  runAutotest(autotest);
  render();
} else {
  game.plane.x = 1200; game.plane.alt = 210;
  showOverlay('overlay-title');
  requestAnimationFrame(loop);
}

document.getElementById('btn-start').addEventListener('click', () => { sfx.click(); startGame(); });
document.getElementById('btn-again').addEventListener('click', () => { sfx.click(); startGame(); });
document.getElementById('btn-retry').addEventListener('click', () => { sfx.click(); startGame(); });
document.getElementById('btn-mute').addEventListener('click', (e) => {
  const m = toggleMute();
  e.target.textContent = m ? '🔇 已静音' : '🔊 声音开';
});
window.addEventListener('keydown', (e) => {
  if ((e.key === ' ' || e.key === 'Enter') && game.state !== 'playing') {
    if (game.state === 'title') startGame();
    else if (game.state === 'win' || game.state === 'lose') startGame();
  }
});
