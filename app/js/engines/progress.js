// Progress Tracker: tüm ölçümler gerçek kullanımdan gelir.
import { db } from "../core/db.js";
import { emptyItem, applySeen, applyAnswer } from "./srs.js";

async function load(id, kind) { return (await db.getItem(id)) || emptyItem(id, kind); }

export const progress = {
  async seen(id, kind) {
    const it = applySeen(await load(id, kind), Date.now());
    await db.putItem(it);
    await db.addEvent({ t: Date.now(), type: "seen", id });
    return it;
  },
  async answer(id, kind, { correct, game, skill }) {
    const now = Date.now();
    const it = applyAnswer(await load(id, kind), { correct, game, skill }, now);
    await db.putItem(it);
    await db.addEvent({ t: now, type: "answer", id, game, correct });
    return it;
  },
  async event(type, data = {}) { await db.addEvent({ t: Date.now(), type, ...data }); },
  async stars() { return db.get("stars", 0); },
  async addStars(n) { const s = (await db.get("stars", 0)) + n; await db.set("stars", s); return s; },
  async itemsByKind(kind) { return (await db.allItems()).filter((i) => i.kind === kind); },
};
