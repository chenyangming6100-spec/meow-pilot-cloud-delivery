// input.js — 键盘 + 鼠标：↑/W 油门加大，↓/S 油门减小，←→/A D 爬升/俯冲，
// 空格投包裹/确认；鼠标点油门条也可调油门，点按钮开始/重飞。

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    throttleUp: false, throttleDown: false, pitchUp: false, pitchDown: false,
    dropQueued: false, confirmQueued: false,
    mouseThrottle: null, // 鼠标点油门条时 0..1，否则 null
  };

  const down = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    if (e.key === ' ') { input.dropQueued = true; input.confirmQueued = true; }
    if (e.key === 'Enter') input.confirmQueued = true;
    sync();
  };
  const up = (e) => { keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key); sync(); };
  const sync = () => {
    input.throttleUp = keys.has('ArrowUp') || keys.has('w');
    input.throttleDown = keys.has('ArrowDown') || keys.has('s');
    input.pitchUp = keys.has('ArrowLeft') || keys.has('a');
    input.pitchDown = keys.has('ArrowRight') || keys.has('d');
  };

  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => { keys.clear(); sync(); });

  // 鼠标点按画布下方的油门条区域（由 hud.js 暴露的矩形）：按住拖动调油门
  let dragging = false;
  const setFromEvent = (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 1280;
    const y = ((e.clientY - rect.top) / rect.height) * 800;
    if (window.__throttleRect && x >= window.__throttleRect.x && x <= window.__throttleRect.x + window.__throttleRect.w &&
        y >= window.__throttleRect.y && y <= window.__throttleRect.y + window.__throttleRect.h) {
      input.mouseThrottle = Math.min(1, Math.max(0, (x - window.__throttleRect.x) / window.__throttleRect.w));
      return true;
    }
    return false;
  };
  canvas.addEventListener('pointerdown', (e) => { dragging = setFromEvent(e); });
  window.addEventListener('pointermove', (e) => { if (dragging) setFromEvent(e); });
  window.addEventListener('pointerup', () => { dragging = false; input.mouseThrottle = null; });

  return input;
}
