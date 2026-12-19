// plane.js — 飞机物理：油门决定目标速度，姿态决定升降，失速会下沉。
// 速度单位 m/s，高度单位 m，姿态单位度（正=爬升）。

export const PLANE = {
  MIN_SPEED: 25,      // 油门全关时的目标速度
  MAX_SPEED: 110,     // 油门全开时的目标速度
  STALL_SPEED: 30,    // 低于此速度开始失速下沉
  MAX_PITCH: 18,      // 最大爬升/俯冲角
  PITCH_RATE: 34,     // 姿态变化速度（度/秒）
  OVERSPEED: 100,     // 超过此速度机身抖动并缓慢掉损伤
  FUEL_BASE: 0.12,    // 每秒基础耗油（%）
  FUEL_THROTTLE: 0.55 // 每秒按油门耗油（%）
};

export function createPlane() {
  return {
    x: 0,            // 世界横坐标（m）
    alt: 150,        // 高度（m）
    speed: 55,       // 速度（m/s）
    throttle: 0.6,   // 油门 0..1
    pitch: 0,        // 姿态角（度）
    vy: 0,           // 垂直速度（m/s）
    fuel: 100,       // 燃油 %
    damage: 0,       // 损伤 %
    shake: 0,        // 超速抖动量 0..1
  };
}

// ctrl: { throttleUp, throttleDown, pitchUp, pitchDown }（布尔）
// 返回事件：'stall' | 'overspeed' | 'out-of-fuel' | null
export function updatePlane(p, dt, ctrl) {
  if (ctrl.throttleUp) p.throttle = Math.min(1, p.throttle + dt * 0.55);
  if (ctrl.throttleDown) p.throttle = Math.max(0, p.throttle - dt * 0.55);
  if (p.fuel <= 0) p.throttle = 0;

  if (ctrl.pitchUp) p.pitch = Math.min(PLANE.MAX_PITCH, p.pitch + PLANE.PITCH_RATE * dt);
  else if (ctrl.pitchDown) p.pitch = Math.max(-PLANE.MAX_PITCH, p.pitch - PLANE.PITCH_RATE * dt);
  else p.pitch += (0 - p.pitch) * Math.min(1, dt * 0.6); // 松手慢慢回平

  const target = PLANE.MIN_SPEED + p.throttle * (PLANE.MAX_SPEED - PLANE.MIN_SPEED);
  p.speed += (target - p.speed) * Math.min(1, dt * 0.8);

  let vy = p.speed * Math.sin((p.pitch * Math.PI) / 180);
  if (p.speed < PLANE.STALL_SPEED) vy -= (PLANE.STALL_SPEED - p.speed) * 0.9;
  p.vy = vy;
  p.alt += vy * dt;
  p.x += p.speed * dt * Math.cos((p.pitch * Math.PI) / 180);
  if (p.alt < 0) p.alt = 0;

  p.fuel = Math.max(0, p.fuel - dt * (PLANE.FUEL_BASE + p.throttle * PLANE.FUEL_THROTTLE));

  if (p.speed > PLANE.OVERSPEED) {
    p.shake = Math.min(1, (p.speed - PLANE.OVERSPEED) / 10);
    p.damage = Math.min(100, p.damage + dt * 2);
    return 'overspeed';
  }
  p.shake = 0;
  if (p.speed < PLANE.STALL_SPEED) return 'stall';
  if (p.fuel <= 0) return 'out-of-fuel';
  return null;
}

// 航向：横向视角固定向东，姿态角即航向俯仰；返回 090（东）为基准的航向读数
export function headingDeg(p) {
  return 90 + p.pitch * 0.5;
}
