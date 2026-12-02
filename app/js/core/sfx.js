// Yumuşak efekt sesleri (Web Audio ile üretilir, dosya gerektirmez).
import { settings } from "./settings.js";
let ctx;
function chime(freqs, gap = 0.11, vol = 0.09) {
  if (!settings.get().sfx) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    freqs.forEach((f, k) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.value = f;
      const t = ctx.currentTime + k * gap;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.65);
    });
  } catch {}
}
export const sfx = {
  correct: () => chime([784, 988, 1319]),
  gentle: () => chime([440, 392], 0.14, 0.05),
  tap: () => chime([660], 0, 0.04),
  win: () => chime([523, 659, 784, 1047, 1319], 0.12, 0.08),
};
