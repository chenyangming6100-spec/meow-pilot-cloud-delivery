// hud.js — HUD 与仪表盘：顶部状态条（关卡目标/分数/燃油/损伤），
// 左侧数字读数（高度/速度/航向），画布左下两个圆表（转速表+高度表），
// 底部油门条（可鼠标拖动）。全部手写 DOM + Canvas，无外部资源。

import { headingDeg } from './plane.js';

const $ = (id) => document.getElementById(id);

export function initHud() {
  return {
    objective: $('hud-objective'), score: $('hud-score'), level: $('hud-level'),
    fuelFill: $('hud-fuel-fill'), fuelText: $('hud-fuel-text'),
    dmgFill: $('hud-dmg-fill'), dmgText: $('hud-dmg-text'),
    alt: $('hud-alt'), speed: $('hud-speed'), heading: $('hud-heading'),
    warn: $('hud-warn'), packages: $('hud-packages'),
  };
}

export function updateHud(h, game) {
  const p = game.plane;
  h.level.textContent = `第 ${game.level} / 3 关`;
  h.objective.textContent = game.objectiveText;
  h.score.textContent = `分数 ${game.score}`;
  h.fuelFill.style.width = `${p.fuel}%`;
  h.fuelFill.style.background = p.fuel < 25 ? '#e74c3c' : p.fuel < 50 ? '#f39c12' : '#27ae60';
  h.fuelText.textContent = `燃油 ${Math.round(p.fuel)}%`;
  h.dmgFill.style.width = `${p.damage}%`;
  h.dmgText.textContent = `损伤 ${Math.round(p.damage)}%`;
  h.alt.textContent = `${Math.round(p.alt)} m`;
  h.speed.textContent = `${Math.round(p.speed * 1.94)} 节`;
  h.heading.textContent = `${Math.round(headingDeg(p))}°`;
  h.packages.textContent = game.level === 2 ? `包裹 ${game.packagesLeft} / 4` : '';
  h.packages.style.display = h.packages.textContent ? 'block' : 'none';
  const warns = [];
  if (game.state !== 'playing') { h.warn.style.display = 'none'; return; }
  if (p.fuel <= 0) warns.push('没油了！滑翔中');
  else if (p.fuel < 25) warns.push('燃油不足');
  if (p.speed < 30) warns.push('失速！推油门');
  if (p.speed > 100) warns.push('超速！收油门');
  if (p.damage >= 70) warns.push('损伤严重');
  h.warn.textContent = warns.join('　');
  h.warn.style.display = warns.length ? 'block' : 'none';
}

// 画布左下两个圆表：左=转速（油门%），右=高度（0–400m），v2 放大一圈
export function drawGauges(ctx, p) {
  const cy = 700;
  drawDial(ctx, 112, cy, 72, '转速', p.throttle, '%', Math.round(p.throttle * 100));
  drawDial(ctx, 272, cy, 72, '高度', Math.min(1, p.alt / 400), 'm', Math.round(p.alt));
  // 油门条（底部中央，可鼠标拖）
  const rect = { x: 450, y: 740, w: 350, h: 30 };
  window.__throttleRect = rect;
  ctx.save();
  ctx.fillStyle = 'rgba(20,30,50,0.55)';
  roundRect(ctx, rect.x - 6, rect.y - 6, rect.w + 12, rect.h + 12, 10); ctx.fill();
  ctx.fillStyle = '#2c3e50';
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 8); ctx.fill();
  const grad = ctx.createLinearGradient(rect.x, 0, rect.x + rect.w, 0);
  grad.addColorStop(0, '#27ae60'); grad.addColorStop(0.6, '#f39c12'); grad.addColorStop(1, '#e74c3c');
  ctx.fillStyle = grad;
  roundRect(ctx, rect.x, rect.y, rect.w * p.throttle, rect.h, 8); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 17px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('油门 ↑↓', rect.x - 82, rect.y + rect.h / 2);
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(p.throttle * 100)}%`, rect.x + rect.w + 56, rect.y + rect.h / 2);
  ctx.restore();
}

function drawDial(ctx, cx, cy, r, label, frac, unit, value) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15,25,45,0.72)'; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = '#f5d76e'; ctx.stroke();
  // 刻度
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2;
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const x0 = cx + Math.cos(a) * (r - 8), y0 = cy + Math.sin(a) * (r - 8);
    const x1 = cx + Math.cos(a) * (r - 16), y1 = cy + Math.sin(a) * (r - 16);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }
  const a = Math.PI * 0.75 + frac * Math.PI * 1.5;
  ctx.strokeStyle = '#ff5a3c'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * (r - 20), cy + Math.sin(a) * (r - 20)); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(String(value), cx, cy + 6);
  // 仪表名加深色底衬：金环等亮色图形经过时字依然读得清
  ctx.fillStyle = 'rgba(15,25,45,0.85)';
  roundRect(ctx, cx - 36, cy - r - 25, 72, 24, 8); ctx.fill();
  ctx.font = 'bold 15px system-ui, sans-serif'; ctx.fillStyle = '#ffd76e';
  ctx.fillText(label, cx, cy - r - 13);
  ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(unit, cx, cy + r + 14);
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
