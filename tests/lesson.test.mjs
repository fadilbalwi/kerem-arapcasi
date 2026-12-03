import { test } from "node:test";
import assert from "node:assert/strict";
import { assignLevels } from "../tools/build-vocab.mjs";
import { nextLessonWords, levelStats, dueWords, distractors, placementResult, wordOptionCount } from "../app/js/engines/lesson.js";
import { emptyItem, applyAnswer } from "../app/js/engines/srs.js";

const mk = (cat, n, d) => Array.from({ length: n }, (_, i) => ({ id: `${cat}-${i}`, cat, difficulty: d(i), emoji: String.fromCodePoint(0x1F400 + i + (cat === "b" ? 100 : 0)) }));

test("seviyeler: 100'erli, zorluk sıralı, kategoriler karışık", () => {
  const words = assignLevels({ a: mk("a", 150, (i) => 1 + (i % 10)), b: mk("b", 150, (i) => 1 + (i % 10)) }, ["a", "b"]);
  assert.equal(words.length, 300);
  assert.deepEqual([1, 2, 3].map((l) => words.filter((w) => w.lvl === l).length), [100, 100, 100]);
  for (let i = 1; i < words.length; i++) assert.ok(words[i].difficulty >= words[i - 1].difficulty);
  assert.equal(words[0].cat, "a"); assert.equal(words[1].cat, "b");
  assert.deepEqual(words.map((w) => w.ord), words.map((_, i) => i));
});

test("ders: henüz cevaplanmamış ilk 5 kelime; yalnızca görülmüş olan hâlâ yeni sayılır", () => {
  const lw = mk("a", 8, () => 1).map((w, i) => ({ ...w, ord: i }));
  const items = new Map();
  items.set("word:a-0", applyAnswer(emptyItem("word:a-0", "word"), { correct: true, game: "g" }, 1));
  items.set("word:a-1", { ...emptyItem("word:a-1", "word"), shown: 3 });
  assert.deepEqual(nextLessonWords(lw, items).map((w) => w.id), ["a-1", "a-2", "a-3", "a-4", "a-5"]);
});

test("seviye tamam: hepsi çalışılmış ve %80 doğru", () => {
  const lw = mk("a", 10, () => 1);
  const items = new Map();
  lw.forEach((w, i) => items.set("word:" + w.id, applyAnswer(emptyItem("word:" + w.id, "word"), { correct: i < 8, game: "g" }, 1000)));
  assert.equal(levelStats(lw, items, 2000).done, true);
  items.set("word:a-7", applyAnswer(emptyItem("word:a-7", "word"), { correct: false, game: "g" }, 1000));
  assert.equal(levelStats(lw, items, 2000).done, false);
  assert.equal(levelStats(lw, items, 2000).learned, 7);
});

test("tekrar listesi yanlış bilinenleri içerir, görülmeyenleri içermez", () => {
  const lw = mk("a", 3, () => 1);
  const items = new Map([["word:a-0", applyAnswer(emptyItem("word:a-0", "word"), { correct: false, game: "g" }, 1)]]);
  assert.deepEqual(dueWords(lw, items, 2).map((w) => w.id), ["a-0"]);
});

test("çeldiriciler: hedeften ve birbirinden farklı resim", () => {
  const pool = mk("a", 6, () => 1);
  pool.push({ id: "dup", emoji: pool[0].emoji }, { id: "none", emoji: "" });
  for (let k = 0; k < 20; k++) {
    const d = distractors(pool[0], [pool], 3);
    assert.equal(d.length, 3);
    const em = new Set([pool[0].emoji, ...d.map((w) => w.emoji)]);
    assert.equal(em.size, 4); assert.ok(!d.some((w) => w.id === "none"));
  }
});

test("seviye testi sonucu ve seçenek sayısı", () => {
  assert.equal(placementResult([{ level: 1, correct: 1 }]), 1);
  assert.equal(placementResult([{ level: 1, correct: 3 }, { level: 2, correct: 2 }, { level: 3, correct: 0 }]), 3);
  assert.deepEqual([0, 29, 30, 149, 150].map(wordOptionCount), [2, 2, 3, 3, 4]);
});

test("resimsiz kelime: kart görülünce çalışılmış sayılır, geçme eşiği resimli kelimelerden", () => {
  const lw = [{ id: "p1", emoji: "🐱", ord: 0 }, { id: "n1", emoji: "", ord: 1 }, { id: "n2", emoji: "", ord: 2 }];
  const items = new Map([["word:p1", applyAnswer(emptyItem("word:p1", "word"), { correct: true, game: "g" }, 1)],
    ["word:n1", { ...emptyItem("word:n1", "word"), shown: 1 }]]);
  assert.deepEqual(nextLessonWords(lw, items).map((w) => w.id), ["n2"]);
  assert.equal(levelStats(lw, items, 2).done, false);
  items.set("word:n2", { ...emptyItem("word:n2", "word"), shown: 1 });
  const st = levelStats(lw, items, 2);
  assert.equal(st.done, true); assert.equal(st.learned, 1);
});
