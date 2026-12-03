// Kerem'in dünyası: içerik (content/world.json) + kazanımların hesaplanması ve kaydı.
import { db } from "./db.js";
import { content } from "./content.js";
import { vocab } from "./vocab.js";
import { computeStats, evaluate, diff } from "../engines/rewards.js";

export const world = { buildings: [], badges: [], trophies: [], outfits: [], stages: [3, 0.4, 0.8] };

export async function loadWorld() {
  try { Object.assign(world, await (await fetch("content/world.json")).json()); } catch (e) { console.warn("world.json yüklenemedi", e); }
}

export const catTotals = () => Object.fromEntries(vocab.cats.map((c) => [c.id, vocab.words.filter((w) => w.cat === c.id).length]));

export async function currentRewards() {
  const stats = computeStats({ items: await db.allItems(), events: await db.allEvents(), stars: await db.get("stars", 0),
    letters: content.letters, words: vocab.words, levels: vocab.levels });
  return { stats, earned: evaluate(world, stats, catTotals()) };
}

/** Yeni kazanımları kaydeder ve döndürür. */
export async function checkNew() {
  const { stats, earned } = await currentRewards();
  const prev = await db.get("earned", null);
  const d = diff(prev, earned);
  const t = Date.now();
  const log = await db.get("earnedAt", {});
  [...d.badges.map((x) => "b:" + x), ...d.trophies.map((x) => "t:" + x)].forEach((k) => (log[k] = t));
  await db.set("earned", earned); await db.set("earnedAt", log);
  return { ...d, stats, earned };
}
