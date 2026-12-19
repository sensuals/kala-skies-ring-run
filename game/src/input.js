// Keyboard and mouse for Kala Skies. Arrows or A/D bank, arrows or W/S
// pitch, Shift and Ctrl trim the throttle, and dragging the mouse steers
// like a gentle yoke. One-shot keys (pause, restart, flare) are reported
// once per press so the game loop stays simple.

export function createInput(canvas, onAction) {
  const keys = new Set();
  const input = { bank: 0, pitch: 0, throttle: 0, lookX: 0, lookY: 0 };
  let dragging = false;
  let dragX = 0;
  let dragY = 0;

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (!event.repeat) {
      if (key === 'p' || key === 'escape') onAction('pause');
      if (key === 'r') onAction('restart');
      if (key === 'm') onAction('mute');
      if (key === ' ') onAction('flare');
      if (key === 'enter') onAction('confirm');
      if (key === '1' || key === '2' || key === '3') onAction(`mission-${key}`);
      if (key === 'c') onAction('camera');
    }
    keys.add(key);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (event) => {
    dragging = true;
    dragX = event.clientX;
    dragY = event.clientY;
    canvas.setPointerCapture(event.pointerId);
    onAction('pointer');
  });
  canvas.addEventListener('pointermove', (event) => {
    input.lookX = (event.clientX / window.innerWidth - 0.5) * 2;
    input.lookY = (event.clientY / window.innerHeight - 0.5) * 2;
    if (!dragging) return;
    input.mouseBank = Math.max(-1, Math.min(1, (event.clientX - dragX) / 130));
    input.mousePitch = Math.max(-1, Math.min(1, (dragY - event.clientY) / 130));
  });
  const endDrag = () => {
    dragging = false;
    input.mouseBank = 0;
    input.mousePitch = 0;
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  input.mouseBank = 0;
  input.mousePitch = 0;

  input.poll = () => {
    const left = keys.has('arrowleft') || keys.has('a') ? 1 : 0;
    const right = keys.has('arrowright') || keys.has('d') ? 1 : 0;
    const up = keys.has('arrowup') ? 1 : 0;
    const down = keys.has('arrowdown') ? 1 : 0;
    const wKey = keys.has('w') ? 1 : 0;
    const sKey = keys.has('s') ? 1 : 0;
    input.bank = Math.max(-1, Math.min(1, right - left + (input.mouseBank || 0)));
    input.pitch = Math.max(-1, Math.min(1, up - down + wKey * 0.0 - sKey * 0.0 + (input.mousePitch || 0)));
    input.throttle = (keys.has('shift') || wKey ? 1 : 0) - (keys.has('control') || sKey ? 1 : 0);
    return input;
  };
  return input;
}
