import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dailySeries, periodSummary, gameTable, skillTable, hardestWords, toCSV } from "../app/js/engines/reports.js";
import { buildPool } from "../app/js/games/engine.js";
import { emptyItem, applyAnswer } from "../app/js/engines/srs.js";

const DAY = 864e5;
const now = new Date(2026, 11, 3, 15, 0).getTime();
const ev = [
  { t: now - 1000, type: "usage", ms: 5 * 60000 },
  { t: now - 2000, type: "answer", correct: true, game: "listen", id: "word:a" },
  { t: now - 3000, type: "answer", correct: false, game: "listen", id: "word:a" },
  { t: now - 4000, type: "game_done", game: "listen" },
  { t: now - 2 * DAY, type: "usage", ms: 10 * 60000 },
  { t: now - 2 * DAY, type: "answer", correct: true, game: "letter-hunt", id: "letter:L01" },
  { t: now - 2 * DAY, type: "game_done", game: "letter-hunt" },
  { t: now - 9 * DAY, type: "usage", ms: 30 * 60000 },
  { t: now - 9 * DAY, type: "lesson_done" },
];

test("günlük seriler: doğru gün, doğru dakika ve cevap", () => {
  const s = dailySeries(ev, 7, now);
  assert.equal(s.length, 7);
  assert.deepEqual([s[6].min, s[6].ok, s[6].bad], [5, 1, 1]);
  assert.deepEqual([s[4].min, s[4].ok], [10, 1]);
  assert.equal(s.reduce((a, d) => a + d.min, 0), 15); // 9 gün önceki dahil değil
  assert.equal(dailySeries(ev, 30, now).reduce((a, d) => a + d.min, 0), 45);
});

test("dönem özeti ve önceki dönem", () => {
  const items = [applyAnswer(emptyItem("word:a", "word"), { correct: true, game: "g" }, now - 1000)];
  const { cur, prev } = periodSummary(items, ev, 7, now);
  assert.equal(cur.minutes, 15); assert.equal(cur.answers, 3); assert.equal(cur.accuracy, 67);
  assert.equal(cur.games, 2); assert.equal(cur.newWords, 1); assert.equal(cur.activeDays, 2);
  assert.equal(prev.minutes, 30); assert.equal(prev.lessons, 1); assert.equal(prev.accuracy, null);
});

test("oyun ve beceri tabloları, zor kelimeler", () => {
  const g = gameTable(ev, 7, now);
  const row = (id) => { const x = g.find((r) => r.id === id); return [x.played, x.answers, x.correct]; };
  assert.equal(g.length, 2);
  assert.deepEqual(row("listen"), [1, 2, 1]);
  assert.deepEqual(row("hunt"), [1, 1, 1]); // letter-hunt → hunt
  let it = emptyItem("word:x", "word");
  it = applyAnswer(it, { correct: false, game: "g", skill: "listening" }, 1);
  it = applyAnswer(it, { correct: false, game: "g", skill: "listening" }, 2);
  it = applyAnswer(it, { correct: true, game: "g", skill: "visual" }, 3);
  assert.deepEqual(skillTable([it]).map((x) => [x.skill, x.total, x.accuracy]), [["listening", 2, 0], ["visual", 1, 100]]);
  assert.equal(hardestWords([it, emptyItem("word:y", "word")]).length, 1);
});

test("CSV: BOM, noktalı virgül, tırnak kaçışı", () => {
  const c = toCSV([["a", "b;c"], ['x"y', 1]]);
  assert.equal(c, '﻿a;"b;c"\r\n"x""y";1\r\n');
});

test("odak kategorileri oyun havuzunu daraltır", () => {
  const V = JSON.parse(readFileSync(new URL("../app/content/vocab.json", import.meta.url)));
  const p = buildPool(V.words, new Map(), 1, now, 24, ["animals"]);
  assert.ok(p.length >= 8 && p.every((w) => w.cat === "animals"), String(p.length));
  assert.ok(new Set(buildPool(V.words, new Map(), 1, now, 24, []).map((w) => w.cat)).size > 3);
});
