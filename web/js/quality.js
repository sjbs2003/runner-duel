// Graphics settings: how much work the phone does to draw each frame. Less work means a cooler, longer-lasting phone.
// No graphics code here, so it is easy to test.
export const QUALITY = {
  low:    { label: 'Low',    pixelRatio: 1,   shadows: false, shadowSize: 0,    maxFps: 60 },
  medium: { label: 'Medium', pixelRatio: 1.5, shadows: true,  shadowSize: 1024, maxFps: 60 },
  high:   { label: 'High',   pixelRatio: 2,   shadows: true,  shadowSize: 2048, maxFps: 60 },
};
export const DEFAULT_QUALITY = 'medium';
const KEY = 'runner-duel-graphics';

/** The saved choice, or the default if there is none (or it is not one we know). */
export function loadQuality(storage = globalThis.localStorage) {
  try {
    const saved = storage?.getItem(KEY);
    return saved in QUALITY ? saved : DEFAULT_QUALITY;
  } catch {
    return DEFAULT_QUALITY;   // storage can be blocked (private browsing): just use the default
  }
}

export function saveQuality(name, storage = globalThis.localStorage) {
  try { storage?.setItem(KEY, name); } catch { /* not saved, still applies for this visit */ }
}

/** Pixels per CSS pixel to draw at: the screen's own, but never above what the setting allows. */
export const pixelRatioFor = (name, screenRatio) => Math.min(screenRatio, QUALITY[name].pixelRatio);

/** A phone that is plainly low-end by its own description: little memory, or few processor cores. */
export const isWeakDevice = (nav = globalThis.navigator) =>
  (nav?.deviceMemory ?? Infinity) <= 2 || (nav?.hardwareConcurrency ?? Infinity) <= 4;

const SLOW_FPS = 40;         // what a phone that cannot keep up with 60 is held to
const WINDOW = 120;          // drawn frames looked at
const LATE_MS = 25;          // a frame this long after the last one is a late one (a 60 fps phone manages ~16.7)
const LATE_SHARE = 0.3;      // too many late frames: this phone cannot keep up with 60
const PAUSE_MS = 250;        // a gap this long is the tab being away or a menu change, not slowness

/**
 * Picks the frame rate. Everything runs at 60, unless the phone looks low-end, or turns out not to keep up:
 * then it drops to 40, which looks smoother than 60 with many frames late, and runs cooler.
 */
export function createFrameGovernor(nav = globalThis.navigator) {
  let slow = isWeakDevice(nav);
  const gaps = [];
  let next = 0;   // when the next frame is due
  const fps = name => (slow ? Math.min(SLOW_FPS, QUALITY[name].maxFps) : QUALITY[name].maxFps);
  return {
    get slow() { return slow; },
    fps,
    /**
     * Should the frame at time `now` be drawn? (The rules keep running either way.) Frames are paced against a
     * steady schedule, so 40 on a 60 Hz screen comes out as two frames in three, not as a flat 30.
     */
    shouldDraw(now, name) {
      const interval = 1000 / fps(name);
      if (now < next - 2) return false;
      next = now - next > interval ? now + interval : next + interval;
      return true;
    },
    /** Tell it how long it was between two drawn frames. */
    note(gap) {
      if (slow || gap > PAUSE_MS) return;
      gaps.push(gap);
      if (gaps.length > WINDOW) gaps.shift();
      if (gaps.length === WINDOW && gaps.filter(g => g > LATE_MS).length > WINDOW * LATE_SHARE) slow = true;
    },
  };
}
