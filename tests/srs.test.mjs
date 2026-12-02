// Birim testleri: node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyItem, applyAnswer, applySeen, statusOf, priority, INTERVAL_DAYS } from "../app/js/engines/srs.js";

const DAY = 864e5;
const T0 = new Date(2026, 11, 1, 10).getTime();
const ans = (it, correct, t, game = "g1") => applyAnswer(it, { correct, game, skill: "listening" }, t);

test("görülmemiş öğe", () => assert.equal(statusOf(emptyItem("x", "letter"), T0), "unseen"));
test("sadece görüntülenen öğe öğreniliyor sayılır", () => assert.equal(statusOf(applySeen(emptyItem("x"), T0), T0), "learning"));
test("tek doğru cevap 'öğrenildi' değil, 'ilk kez öğrenildi'", () => {
  const it = ans(emptyItem("x"), true, T0);
  assert.equal(it.box, 1); assert.equal(statusOf(it, T0), "first");
  assert.equal(it.next, T0 + INTERVAL_DAYS[1] * DAY);
});
test("aynı gün tekrar doğru cevap kutuyu ilerletmez", () => {
  let it = ans(emptyItem("x"), true, T0);
  it = ans(it, true, T0 + 60000); it = ans(it, true, T0 + 120000);
  assert.equal(it.box, 1);
});
test("yanlış cevap 2 kutu geri götürür ve tekrar gerekir", () => {
  let it = emptyItem("x");
  for (let d = 0; d < 3; d++) it = ans(it, true, T0 + d * DAY);
  assert.equal(it.box, 3);
  it = ans(it, false, T0 + 3 * DAY);
  assert.equal(it.box, 1); assert.equal(statusOf(it, T0 + 3 * DAY), "review");
  assert.equal(it.wrong, 1);
});
test("kutu 0'da 10 dakika sonra tekrar", () => {
  const it = ans(emptyItem("x"), false, T0);
  assert.equal(it.box, 0); assert.equal(it.next, T0 + 10 * 60000);
});
test("'iyi biliniyor' için 2 gün ve 2 farklı oyun gerekir", () => {
  let it = emptyItem("x");
  for (let d = 0; d < 3; d++) it = ans(it, true, T0 + d * DAY, "g1");
  assert.notEqual(statusOf(it, T0 + 2 * DAY), "good"); // tek oyun
  it = ans(it, true, T0 + 3 * DAY, "g2");
  assert.equal(statusOf(it, T0 + 3 * DAY), "good");
});
test("kalıcı: kutu ≥5, ≥3 gün, ≥2 oyun", () => {
  let it = emptyItem("x");
  for (let d = 0; d < 6; d++) it = ans(it, true, T0 + d * DAY, d % 2 ? "g1" : "g2");
  assert.equal(it.box, 6); assert.equal(statusOf(it, T0 + 6 * DAY - 1), "mastered");
});
test("vadesi gelen öğe tekrar gerekir ve öncelik alır", () => {
  const it = ans(emptyItem("x"), true, T0);
  assert.equal(statusOf(it, T0 + 2 * DAY), "review");
  assert.ok(priority(it, T0 + 2 * DAY) > priority(undefined, T0));
  assert.ok(priority(undefined, T0) > priority(it, T0 + 1000));
});
test("en fazla kutu 6 (60 gün)", () => {
  let it = emptyItem("x");
  for (let d = 0; d < 10; d++) it = ans(it, true, T0 + d * DAY);
  assert.equal(it.box, 6); assert.equal(it.next - (T0 + 9 * DAY), 60 * DAY);
});
