import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { computeStats, evaluate, diff, buildingStage } from "../app/js/engines/rewards.js";
import { emptyItem, applyAnswer, applySeen } from "../app/js/engines/srs.js";

const J = (p) => JSON.parse(readFileSync(new URL("../app/content/" + p, import.meta.url)));
const W = J("world.json"), V = J("vocab.json"), letters = J("letters.json").letters;
const totals = Object.fromEntries(V.categories.map((c) => [c.id, V.words.filter((w) => w.cat === c.id).length]));
const base = (o = {}) => computeStats({ items: [], events: [], stars: 0, letters, words: V.words, levels: V.levels, ...o }, 10 ** 13);

test("dünya içeriği: 20 yapı (her kategoriye bir), 40 rozet, 10 kupa, benzersiz", () => {
  assert.equal(W.buildings.length, 20);
  assert.deepEqual(W.buildings.map((b) => b.cat).sort(), V.categories.map((c) => c.id).sort());
  assert.equal(W.badges.length, 40); assert.equal(new Set(W.badges.map((b) => b.id)).size, 40);
  assert.equal(W.trophies.length, 10);
  const stats = Object.keys(base());
  for (const b of W.badges) assert.ok(stats.includes(b.stat) || b.stat === "buildings", `bilinmeyen ölçüt ${b.stat}`);
});

test("hiç kullanım yokken hiçbir ödül yok (sahte başarı yok)", () => {
  const e = evaluate(W, base(), totals);
  assert.deepEqual(e.badges, []); assert.deepEqual(e.trophies, []);
  assert.ok(Object.values(e.buildings).every((s) => s === 0));
  assert.deepEqual(e.outfits, ["blue"]);
});

test("yapı aşamaları: 3 kelime, %40, %80", () => {
  assert.deepEqual([0, 2, 3, 17, 18, 35, 36].map((n) => buildingStage(n, 45)), [0, 0, 1, 1, 2, 2, 3]);
});

test("gerçek kayıtlardan rozet, yapı ve kupa", () => {
  const lvl1 = V.words.filter((w) => w.lvl === 1);
  const items = lvl1.map((w) => applyAnswer(applySeen(emptyItem("word:" + w.id, "word"), 1), { correct: true, game: "g" }, 2));
  const events = [{ type: "lesson_done", t: 1 }, { type: "game_done", game: "listen", t: 1 }, { type: "game_done", game: "review", t: 1 }, { type: "answer", t: 1 }];
  const s = base({ items, events, stars: 60 });
  assert.equal(s.wordsLearned, 100); assert.equal(s.games, 1); assert.equal(s.reviews, 1);
  assert.equal(s.levelDone[0], true); assert.equal(s.levelDone[1], false);
  const e = evaluate(W, s, totals);
  for (const id of ["words_1", "words_10", "words_25", "words_50", "words_100", "lesson_1", "game_1", "review_1", "build_1"]) assert.ok(e.badges.includes(id), id);
  assert.ok(!e.badges.includes("words_200"));
  assert.deepEqual(e.trophies, [1]);
  assert.ok(e.outfits.includes("cap") && !e.outfits.includes("party"));
  assert.ok(Object.values(e.buildings).some((x) => x >= 1));
});

test("fark: yalnızca yeni kazanılanlar", () => {
  const a = { badges: ["x"], trophies: [], buildings: { family: 1 }, outfits: ["blue"] };
  const b = { badges: ["x", "y"], trophies: [1], buildings: { family: 2, body: 0 }, outfits: ["blue", "red"] };
  assert.deepEqual(diff(a, b), { badges: ["y"], trophies: [1], buildings: ["family"], outfits: ["red"] });
  assert.deepEqual(diff(b, b), { badges: [], trophies: [], buildings: [], outfits: [] });
});

test("kart kelimeleri (resimli soruya girmeyen) kart görülünce ödüllerde öğrenilmiş sayılır", () => {
  const talk = V.words.filter((w) => w.cat === "talk").slice(0, 3);
  const items = talk.map((w) => applySeen(emptyItem("word:" + w.id, "word"), 1));
  const s = base({ items });
  assert.equal(s.wordsLearned, 3); assert.equal(s.learnedIn.talk, 3);
  const pic = V.words.find((w) => w.cat === "animals");
  assert.equal(base({ items: [applySeen(emptyItem("word:" + pic.id, "word"), 1)] }).wordsLearned, 0);
});
