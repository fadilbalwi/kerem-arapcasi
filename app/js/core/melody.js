// Basit melodi çalar (Web Audio, dosya gerektirmez). Notalar: "C4:1 D4:0.5 R:1" (R = sus, sayı = vuruş).
import { settings } from "./settings.js";

const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function noteFreq(n) {
  const m = /^([A-G])([#b]?)(\d)$/.exec(n);
  if (!m) return null;
  const midi = 12 * (+m[3] + 1) + SEMI[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
  return 440 * Math.pow(2, (midi - 69) / 12);
}
export function parseNotes(s) {
  return s.trim().split(/\s+/).map((t) => { const [n, b] = t.split(":"); return { n, f: n === "R" ? null : noteFreq(n), beats: +b }; });
}
export const lineSeconds = (notes, bpm) => parseNotes(notes).reduce((s, x) => s + x.beats, 0) * (60 / bpm);

let ctx = null;
const active = new Set();
export const melody = {
  /** Bir satırın melodisini çalar; bittiğinde çözülen bir Promise döner. */
  play(notes, bpm) {
    const dur = lineSeconds(notes, bpm);
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === "suspended") ctx.resume();
      const beat = 60 / bpm, vol = 0.12 * (settings.get().sfx === false ? 0.6 : 1);
      let t = ctx.currentTime + 0.05;
      for (const x of parseNotes(notes)) {
        const len = x.beats * beat;
        if (x.f) {
          const o = ctx.createOscillator(), g = ctx.createGain();
          o.type = "triangle"; o.frequency.value = x.f;
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
          g.gain.setValueAtTime(vol, t + Math.max(0.03, len * 0.7));
          g.gain.exponentialRampToValueAtTime(0.0001, t + len * 0.95);
          o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len);
          active.add(o); o.onended = () => active.delete(o);
        }
        t += len;
      }
    } catch {}
    return new Promise((r) => setTimeout(r, dur * 1000 + 80));
  },
  stop() { active.forEach((o) => { try { o.stop(); } catch {} }); active.clear(); },
};
