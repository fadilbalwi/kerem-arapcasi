import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GEN } from "../app/js/games/quizzes.js";
import { buildPool, gameOptionCount, toLetters, firstLetter } from "../app/js/games/engine.js";
import { emptyItem, applySeen } from "../app/js/engines/srs.js";

const J = (p) => JSON.parse(readFileSync(new URL("../app/content/" + p, import.meta.url)));
const letters = J("letters.json").letters;
const V = J("vocab.json");
const G = J("games.json");

function ctxFor(nOpt, level = 1) {
  const wItems = new Map();
  V.words.filter((w) => w.lvl === level).slice(0, 15).forEach((w) => wItems.set("word:" + w.id, applySeen(emptyItem("word:" + w.id, "word"), 1)));
  return { now: 2, level, nOpt, wItems, lItems: new Map(), letters, words: V.words, cats: V.categories,
    levelWords: V.words.filter((w) => w.lvl === level), pool: buildPool(V.words, wItems, level, 2), stats: {} };
}

test("20 oyun tanımlı, kimlikler benzersiz, soru oyunlarının üreticisi var", () => {
  assert.equal(G.games.length, 20);
  assert.equal(new Set(G.games.map((g) => g.id)).size, 20);
  assert.equal(new Set(G.games.map((g) => g.mech === "quiz" ? g.id : g.mech)).size >= 18, true);
  for (const g of G.games.filter((g) => g.mech === "quiz")) assert.equal(typeof GEN[g.id], "function", g.id);
});

for (const nOpt of [2, 3, 4]) for (const level of [1, 5, 10]) {
  test(`soru üreticileri tutarlı (seçenek ${nOpt}, seviye ${level})`, () => {
    const ctx = ctxFor(nOpt, level);
    for (const g of G.games.filter((g) => g.mech === "quiz")) {
      for (let rep = 0; rep < 5; rep++) {
        const qs = GEN[g.id](ctx, g, { numerals: G.numerals });
        assert.ok(qs.length >= 3, `${g.id}: en az 3 soru (${qs.length})`);
        for (const q of qs) {
          const keys = q.options.map((o) => o.key);
          assert.ok(keys.includes(q.answer), `${g.id}: cevap seçeneklerde`);
          assert.equal(new Set(keys).size, keys.length, `${g.id}: seçenekler benzersiz`);
          assert.ok(q.options.length >= 2 && q.options.length <= 4, `${g.id}: 2-4 seçenek`);
          const pics = q.options.map((o) => o.pic);
          assert.equal(new Set(pics).size, pics.length, `${g.id}: aynı görünen iki seçenek yok`);
          const asks = [q.ask].flat(); // soru tek klip veya sıralı klipler olabilir
          assert.ok(asks.length && asks.every((a) => a && (a.text || a.file)), `${g.id}: soru sesi var`);
          if (!["truefalse", "harakat", "pattern", "odd", "missing"].includes(g.id)) assert.equal(q.options.length, nOpt, `${g.id}: zorluk ${nOpt}`);
        }
      }
    }
  });
}

test("ilk harf ve harf ayrıştırma", () => {
  assert.equal(firstLetter({ ar: "أرنب" }, letters).id, "L01");
  assert.equal(firstLetter({ ar: "بَطّة" }, letters).id, "L02");
  assert.deepEqual(toLetters("بطة", letters), null); // ة alfabede ayrı harf değil
  assert.deepEqual(toLetters("دُبّ", letters).map((l) => l.char), ["د", "ب"]);
  assert.equal(toLetters("ديك حبش", letters), null);
});

test("oyun zorluğu 2 → 3 → 4", () => assert.deepEqual([0, 11, 12, 39, 40].map(gameOptionCount), [2, 2, 3, 3, 4]));

test("havuz: önce görülen kelimeler", () => {
  const ctx = ctxFor(2, 3);
  const seen = [...ctx.wItems.keys()].map((k) => k.slice(5));
  const firstSeen = ctx.pool.slice(0, 5).map((w) => w.id);
  assert.ok(firstSeen.every((id) => seen.includes(id)));
  assert.ok(ctx.pool.length >= 24);
});
