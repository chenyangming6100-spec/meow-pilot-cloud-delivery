// render.js — 绘制：暖色天空、视差地形（远山/草地/河流/小镇）、金环、跑道、
// SVG 手绘风飞机（橘猫机头彩绘+旋转螺旋桨）、包裹与粒子、关卡横幅。

import { WORLD, groundHeightAt } from './world.js';

export const VIEW = { W: 1280, H: 800, GROUND_Y: 700, PX_PER_M_Y: 1.15, PX_PER_M_X: 0.35, PLANE_SCREEN_X: 380 };

function sx(wx, planeX) { return VIEW.PLANE_SCREEN_X + (wx - planeX) * VIEW.PX_PER_M_X; }
function sy(alt) { return VIEW.GROUND_Y - alt * VIEW.PX_PER_M_Y; }

export function drawGame(ctx, game, time) {
  const p = game.plane;
  const shakeX = p.shake ? (Math.random() - 0.5) * p.shake * 7 : 0;
  const shakeY = p.shake ? (Math.random() - 0.5) * p.shake * 7 : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);
  drawSky(ctx, game, time);
  drawClouds(ctx, game, time);
  drawMountains(ctx, game);
  drawHills(ctx, game);
  drawGround(ctx, game);
  drawTown(ctx, game);
  if (game.level === 3) drawRunway(ctx, game);
  if (game.level === 1) drawRings(ctx, game, time);
  if (game.level === 2) { drawDropHouses(ctx, game); drawDropGuide(ctx, game); }
  drawPackages(ctx, game, time);
  drawParticles(ctx, game);
  if (game.state !== 'title') drawPlane(ctx, game, time);
  else drawPlane(ctx, game, time, 1000, 212 + Math.sin(time * 1.2) * 8, -4, 1.9); // 标题画面：装饰飞机飞在右上空，放大更醒目
  drawBanner(ctx, game, time);
  ctx.restore();
}

function drawSky(ctx, game, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.H);
  g.addColorStop(0, '#4aa8e8');
  g.addColorStop(0.45, '#7cc4f0');
  g.addColorStop(0.75, '#ffd9a0');
  g.addColorStop(1, '#ffc98a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  // 太阳
  const sunX = 1080, sunY = 110;
  const sg = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 90);
  sg.addColorStop(0, 'rgba(255,236,160,0.95)');
  sg.addColorStop(0.4, 'rgba(255,214,110,0.55)');
  sg.addColorStop(1, 'rgba(255,214,110,0)');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sunX, sunY, 90, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(sunX, sunY, 38, 0, Math.PI * 2); ctx.fill();
}

function drawClouds(ctx, game, time) {
  ctx.save();
  for (const c of game.world.clouds) {
    const x = ((sx(c.x, game.plane.x) * 0.15 + time * c.v * 0.15) % (VIEW.W + 260)) - 130;
    const y = c.y * 0.7 + 30;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    cloud(ctx, x, y, c.s * 1.35);
  }
  // 大朵慢云：填补中层天空，不让画面中间空一大片蓝
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 3; i++) {
    const x = ((i * 470 + time * 9) % (VIEW.W + 360)) - 180;
    cloud(ctx, x, 288 + i * 58, 2.3);
  }
  // 飞鸟：几只海鸥划过天空
  ctx.strokeStyle = 'rgba(40,70,110,0.65)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const bx = ((i * 280 + time * 14) % (VIEW.W + 240)) - 120;
    const by = 168 + i * 34;
    ctx.beginPath();
    ctx.moveTo(bx - 12, by); ctx.quadraticCurveTo(bx - 4, by - 8, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 8, bx + 12, by); ctx.stroke();
  }
  ctx.restore();
}
function cloud(ctx, x, y, s) {
  ctx.beginPath();
  ctx.arc(x, y, 20 * s, 0, Math.PI * 2);
  ctx.arc(x + 22 * s, y - 8 * s, 24 * s, 0, Math.PI * 2);
  ctx.arc(x + 48 * s, y, 20 * s, 0, Math.PI * 2);
  ctx.arc(x + 24 * s, y + 8 * s, 22 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawMountains(ctx, game) {
  ctx.fillStyle = '#8fb8d8';
  ctx.beginPath(); ctx.moveTo(0, VIEW.GROUND_Y);
  for (let x = 0; x <= VIEW.W; x += 40) {
    const wx = game.plane.x + (x - VIEW.PLANE_SCREEN_X) / VIEW.PX_PER_M_X / 0.35;
    const h = 120 + 70 * Math.sin(wx / 900) + 40 * Math.sin(wx / 311 + 1.7);
    ctx.lineTo(x, VIEW.GROUND_Y - h);
  }
  ctx.lineTo(VIEW.W, VIEW.GROUND_Y); ctx.closePath(); ctx.fill();
  // 雪顶
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let x = 60; x < VIEW.W; x += 320) {
    const wx = game.plane.x + (x - VIEW.PLANE_SCREEN_X) / VIEW.PX_PER_M_X / 0.35;
    const h = 120 + 70 * Math.sin(wx / 900) + 40 * Math.sin(wx / 311 + 1.7);
    ctx.beginPath();
    ctx.moveTo(x - 34, VIEW.GROUND_Y - h + 26); ctx.lineTo(x, VIEW.GROUND_Y - h);
    ctx.lineTo(x + 34, VIEW.GROUND_Y - h + 26); ctx.lineTo(x + 12, VIEW.GROUND_Y - h + 18);
    ctx.lineTo(x, VIEW.GROUND_Y - h + 28); ctx.lineTo(x - 12, VIEW.GROUND_Y - h + 18);
    ctx.closePath(); ctx.fill();
  }
}

function drawHills(ctx, game) {
  ctx.fillStyle = '#7fbf6a';
  ctx.beginPath(); ctx.moveTo(0, VIEW.GROUND_Y);
  for (const h of game.world.hills) {
    const x = sx(h.x, game.plane.x) * 0.6 + VIEW.PLANE_SCREEN_X * 0.4;
    if (x < -300 || x > VIEW.W + 300) continue;
    ctx.ellipse(x, VIEW.GROUND_Y + 10, h.w, h.h, 0, Math.PI, Math.PI * 2);
  }
  ctx.lineTo(VIEW.W, VIEW.GROUND_Y); ctx.closePath(); ctx.fill();
}

function drawGround(ctx, game) {
  const gy = VIEW.GROUND_Y;
  ctx.fillStyle = '#69b455';
  ctx.fillRect(0, gy, VIEW.W, VIEW.H - gy);
  // 草地纹理点
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  for (let i = 0; i < 60; i++) {
    const wx = Math.floor(game.plane.x / 40 + i) * 40;
    const x = sx(wx, game.plane.x);
    if (x < -20 || x > VIEW.W + 20) continue;
    const y = gy + 18 + ((wx * 7) % 70);
    ctx.fillRect(x, y, 26, 4);
  }
  // 河流
  for (const r of game.world.river) {
    const x0 = sx(r.x0, game.plane.x), x1 = sx(r.x1, game.plane.x);
    if (x1 < 0 || x0 > VIEW.W) continue;
    ctx.fillStyle = '#5db7e8';
    ctx.fillRect(Math.max(0, x0), gy, Math.min(VIEW.W, x1) - Math.max(0, x0), VIEW.H - gy);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(Math.max(0, x0), gy + 26, Math.min(VIEW.W, x1) - Math.max(0, x0), 5);
  }
  // 树
  for (const t of game.world.trees) {
    const x = sx(t.x, game.plane.x);
    if (x < -20 || x > VIEW.W + 20) continue;
    drawTree(ctx, x, gy + 6, t.s, t.kind);
  }
}

function drawTree(ctx, x, y, s, kind) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(-3, -26, 6, 26);
  ctx.fillStyle = kind === 0 ? '#3f9e4d' : kind === 1 ? '#57b25e' : '#2f8f46';
  ctx.beginPath(); ctx.arc(0, -34, 16, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-11, -24, 11, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(11, -24, 11, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawTown(ctx, game) {
  for (const h of game.world.houses) {
    const x = sx(h.x, game.plane.x);
    if (x < -140 || x > VIEW.W + 140) continue;
    const gy = VIEW.GROUND_Y;
    ctx.fillStyle = h.color;
    ctx.fillRect(x, gy - h.h, h.w, h.h);
    ctx.fillStyle = h.roof;
    ctx.beginPath();
    ctx.moveTo(x - 6, gy - h.h); ctx.lineTo(x + h.w / 2, gy - h.h - 22); ctx.lineTo(x + h.w + 6, gy - h.h);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff8d6';
    ctx.fillRect(x + 10, gy - h.h + 12, 14, 14);
    ctx.fillRect(x + h.w - 26, gy - h.h + 12, 14, 14);
    ctx.fillStyle = '#5a3a22';
    ctx.fillRect(x + h.w / 2 - 8, gy - 22, 16, 22);
  }
}

function drawRunway(ctx, game) {
  const x0 = sx(WORLD.RUNWAY_X0, game.plane.x), x1 = sx(WORLD.RUNWAY_X1, game.plane.x);
  const gy = VIEW.GROUND_Y;
  if (x1 < -50 || x0 > VIEW.W + 50) return;
  ctx.fillStyle = '#4a4a55';
  ctx.fillRect(Math.max(0, x0), gy - 4, Math.min(VIEW.W, x1) - Math.max(0, x0), 34);
  // 红白标
  for (let x = Math.max(0, x0); x < Math.min(VIEW.W, x1); x += 44) {
    ctx.fillStyle = (Math.floor(x / 44) % 2 === 0) ? '#fff' : '#e74c3c';
    ctx.fillRect(x, gy + 26, 30, 6);
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('跑 道 · 轻 轻 落 下', (Math.max(0, x0) + Math.min(VIEW.W, x1)) / 2, gy - 16);
  // 跑道入口旗
  ctx.fillStyle = '#e74c3c';
  ctx.fillRect(Math.max(0, x0) - 2, gy - 46, 4, 42);
  ctx.beginPath(); ctx.moveTo(Math.max(0, x0) + 2, gy - 46); ctx.lineTo(Math.max(0, x0) + 26, gy - 38); ctx.lineTo(Math.max(0, x0) + 2, gy - 30); ctx.closePath(); ctx.fill();
}

function drawRings(ctx, game, time) {
  for (const r of game.world.rings) {
    const x = sx(r.x, game.plane.x);
    if (x < -120 || x > VIEW.W + 120) continue;
    const y = sy(r.alt);
    const pulse = 1 + 0.05 * Math.sin(time * 3 + r.x);
    ctx.save();
    ctx.translate(x, y); ctx.scale(pulse, pulse);
    // 外圈金色光晕：环看着更大更亮，缩略图里一眼能认出
    ctx.strokeStyle = 'rgba(255,210,90,0.55)'; ctx.lineWidth = 4;
    ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.arc(0, 0, r.r + 14, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    if (r.passed) {
      ctx.strokeStyle = '#9be15d'; ctx.lineWidth = 14;
    } else {
      const g = ctx.createLinearGradient(0, -r.r, 0, r.r);
      g.addColorStop(0, '#ffe27a'); g.addColorStop(0.5, '#f5b301'); g.addColorStop(1, '#d18f00');
      ctx.strokeStyle = g; ctx.lineWidth = 18;
      ctx.shadowColor = 'rgba(245,179,1,0.7)'; ctx.shadowBlur = 28;
    }
    ctx.beginPath(); ctx.arc(0, 0, r.r, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, r.r - 9, 0, Math.PI * 2); ctx.stroke();
    if (r.passed) {
      ctx.fillStyle = '#2ecc71'; ctx.font = 'bold 36px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('✓', 0, 2);
    }
    ctx.restore();
  }
}

function drawDropHouses(ctx, game) {
  for (const h of game.world.dropHouses) {
    const x = sx(h.x, game.plane.x);
    if (x < -140 || x > VIEW.W + 140) continue;
    const gy = VIEW.GROUND_Y;
    // 屋顶目标：红白靶心 + 降落伞标记，靶心放大、字加粗加描边
    ctx.fillStyle = '#e88a5a'; ctx.fillRect(x - h.w / 2, gy - 46, h.w, 46);
    ctx.fillStyle = '#c0392b';
    ctx.beginPath(); ctx.moveTo(x - h.w / 2 - 6, gy - 46); ctx.lineTo(x, gy - 72); ctx.lineTo(x + h.w / 2 + 6, gy - 46); ctx.closePath(); ctx.fill();
    // 地面金色虚线圈：没投中的屋顶在地面上也有标记，缩略图里找得到
    if (!h.hit) {
      ctx.strokeStyle = 'rgba(245,179,1,0.9)'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.ellipse(x, gy + 12, 48, 10, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = h.hit ? '#2ecc71' : '#fff';
    ctx.beginPath(); ctx.arc(x, gy - 46, 24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = h.hit ? '#fff' : '#e74c3c';
    ctx.beginPath(); ctx.arc(x, gy - 46, 13, 0, Math.PI * 2); ctx.fill();
    ctx.font = 'bold 20px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(60,30,0,0.6)';
    ctx.strokeText(h.hit ? '已送达 ✓' : '投这里 ↓', x, gy - 84);
    ctx.fillStyle = '#fff';
    ctx.fillText(h.hit ? '已送达 ✓' : '投这里 ↓', x, gy - 84);
  }
}

// 空投预测落点：虚线 + 地面落点圈，帮玩家掌握提前量
function drawDropGuide(ctx, game) {
  if (game.state !== 'playing' || game.packagesLeft <= 0) return;
  const p = game.plane;
  const t = Math.sqrt((2 * Math.max(10, p.alt)) / 31.36); // 与 main.js 包裹重力一致
  const impactX = p.x + p.speed * t;
  const x = sx(impactX, p.x);
  const gy = VIEW.GROUND_Y;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.setLineDash([10, 10]); ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(sx(p.x, p.x), sy(p.alt) + 30); ctx.lineTo(x, gy); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#e74c3c'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(x, gy + 8, 42, 10, 0, 0, Math.PI * 2); ctx.stroke();
  // 落点字抬到草地上（gy-14）、油门条上方：之前 gy+30 正压在油门条上，下半截被盖住
  ctx.font = 'bold 20px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(60,30,0,0.6)';
  ctx.strokeText('▼ 落点', x, gy - 14);
  ctx.fillStyle = '#e74c3c';
  ctx.fillText('▼ 落点', x, gy - 14);
  ctx.restore();
}

function drawPackages(ctx, game, time) {
  for (const pk of game.packages) {
    if (pk.done) continue;
    const x = sx(pk.x, game.plane.x);
    const y = sy(pk.alt);
    ctx.save(); ctx.translate(x, y); ctx.rotate(pk.rot);
    ctx.fillStyle = '#c98a3d'; ctx.fillRect(-17, -13, 34, 26);
    ctx.strokeStyle = '#8a5a1d'; ctx.lineWidth = 3; ctx.strokeRect(-17, -13, 34, 26);
    ctx.beginPath(); ctx.moveTo(-17, 0); ctx.lineTo(17, 0); ctx.stroke();
    ctx.restore();
    if (pk.landed) {
      ctx.fillStyle = '#2ecc71'; ctx.font = 'bold 16px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(pk.hit ? '+150' : '偏了', x, y - 22);
    }
  }
}

function drawParticles(ctx, game) {
  for (const pt of game.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(sx(pt.x, game.plane.x), sy(pt.alt), pt.size, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

// 飞机：侧视小螺旋桨飞机，橘猫机头彩绘；ox/oy/oang 可指定摆拍位置与角度；
// scale 只改视觉大小，不改物理（碰撞/判定都按 p.x / p.alt，与绘制尺寸无关）
export function drawPlane(ctx, game, time, ox, oy, oang, scale) {
  const p = game.plane;
  const x = ox !== undefined ? ox : VIEW.PLANE_SCREEN_X;
  const y = oy !== undefined ? oy : sy(p.alt);
  const ang = oang !== undefined ? (oang * Math.PI) / 180 : (-p.pitch * Math.PI) / 180 * 0.9;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(scale ?? 1.55, scale ?? 1.55);
  // 机身
  const body = ctx.createLinearGradient(-46, -12, 46, 12);
  body.addColorStop(0, '#fff8ec'); body.addColorStop(0.55, '#ffd76e'); body.addColorStop(1, '#f5a623');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 0, 48, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c97e1e'; ctx.lineWidth = 2; ctx.stroke();
  // 尾翼
  ctx.fillStyle = '#e74c3c';
  ctx.beginPath(); ctx.moveTo(-44, -4); ctx.lineTo(-62, -22); ctx.lineTo(-52, 0); ctx.closePath(); ctx.fill();
  // 主翼
  ctx.fillStyle = '#e74c3c';
  ctx.beginPath(); ctx.moveTo(-6, 2); ctx.lineTo(8, 26); ctx.lineTo(20, 24); ctx.lineTo(12, 0); ctx.closePath(); ctx.fill();
  // 座舱
  ctx.fillStyle = '#bfe9ff';
  ctx.beginPath(); ctx.ellipse(6, -10, 13, 9, -0.15, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7fb3d5'; ctx.lineWidth = 2; ctx.stroke();
  // 橘猫机头彩绘：猫脸在机头
  ctx.fillStyle = '#ff9f43';
  ctx.beginPath(); ctx.arc(38, -2, 11, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(30, -10); ctx.lineTo(32, -20); ctx.lineTo(38, -12); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(44, -11); ctx.lineTo(46, -21); ctx.lineTo(50, -12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2c2c2c';
  ctx.beginPath(); ctx.arc(35, -4, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(42, -4, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e74c3c';
  ctx.beginPath(); ctx.arc(38.5, 1, 2.2, 0, Math.PI * 2); ctx.fill();
  // 螺旋桨
  const prop = time * (10 + p.throttle * 30);
  ctx.strokeStyle = 'rgba(60,60,60,0.85)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(50 + Math.cos(prop) * 20, Math.sin(prop) * 20);
  ctx.lineTo(50 - Math.cos(prop) * 20, -Math.sin(prop) * 20);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(50 + Math.cos(prop + Math.PI / 2) * 20, Math.sin(prop + Math.PI / 2) * 20);
  ctx.lineTo(50 - Math.cos(prop + Math.PI / 2) * 20, -Math.sin(prop + Math.PI / 2) * 20);
  ctx.stroke();
  ctx.fillStyle = '#333'; ctx.beginPath(); ctx.arc(50, 0, 4, 0, Math.PI * 2); ctx.fill();
  // 起落架
  ctx.strokeStyle = '#333'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-18, 10); ctx.lineTo(-18, 20); ctx.moveTo(18, 10); ctx.lineTo(18, 20); ctx.stroke();
  ctx.fillStyle = '#333';
  ctx.beginPath(); ctx.arc(-18, 21, 4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(18, 21, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawBanner(ctx, game, time) {
  if (!game.banner) return;
  const age = time - game.banner.at;
  if (age > 2.6) return;
  const alpha = age < 0.2 ? age / 0.2 : age > 2.1 ? (2.6 - age) / 0.5 : 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.textAlign = 'center';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(60,30,0,0.55)';
  ctx.strokeText(game.banner.text, VIEW.W / 2, 190);
  ctx.fillStyle = '#fff';
  ctx.fillText(game.banner.text, VIEW.W / 2, 190);
  if (game.banner.sub) {
    ctx.font = '22px system-ui, sans-serif';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(60,30,0,0.5)';
    ctx.strokeText(game.banner.sub, VIEW.W / 2, 228);
    ctx.fillStyle = '#fff8d6';
    ctx.fillText(game.banner.sub, VIEW.W / 2, 228);
  }
  ctx.restore();
}
