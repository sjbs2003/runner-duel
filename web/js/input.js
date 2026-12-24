// Turns keys and swipes into the four game actions.
const KEYS = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'jump', ArrowDown: 'slide',
  a: 'left', d: 'right', w: 'jump', s: 'slide', ' ': 'super',
};
const SWIPE_PIXELS = 30;

export function listen(onAction) {
  window.addEventListener('keydown', e => {
    const action = KEYS[e.key];
    if (action === 'super') e.preventDefault(); // Space must not also press a button
    if (action && !e.repeat) onAction(action);
  });

  let start = null;
  window.addEventListener('pointerdown', e => { start = { x: e.clientX, y: e.clientY }; });
  window.addEventListener('pointermove', e => {
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_PIXELS) return;
    onAction(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'slide' : 'jump'));
    start = null; // one action per swipe
  });
  window.addEventListener('pointerup', () => { start = null; });
}
