import { db } from "./db.js";

const DEFAULTS = { voiceRate: 1, sfx: true, reduceMotion: false, reviewFirst: false, focusCats: [] };
let current = { ...DEFAULTS };
const listeners = new Set();

export const settings = {
  async load() { current = { ...DEFAULTS, ...(await db.get("settings", {})) }; apply(); return current; },
  get() { return current; },
  async update(patch) { current = { ...current, ...patch }; await db.set("settings", current); apply(); listeners.forEach((f) => f(current)); },
  onChange(f) { listeners.add(f); return () => listeners.delete(f); },
};

function apply() {
  const reduce = current.reduceMotion || matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.documentElement.classList.toggle("reduce-motion", reduce);
}
