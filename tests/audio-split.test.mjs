import { test } from "node:test";
import assert from "node:assert/strict";
import { split, parseWav, normalize, activeDb } from "../tools/lib/audio-split.mjs";

const SR = 24000;
// Ton (konuşma yerine) ve sessizlikten yapay ses: [["t", ms] | ["s", ms]]
function make(parts) {
  const n = parts.reduce((s, [, ms]) => s + (ms * SR) / 1000, 0), pcm = new Int16Array(n); let o = 0;
  for (const [k, ms] of parts) { const len = (ms * SR) / 1000; if (k === "t") for (let i = 0; i < len; i++) pcm[o + i] = Math.round(8000 * Math.sin((2 * Math.PI * 220 * i) / SR)); o += len; }
  return pcm;
}
test("1,5 sn sessizlikle ayrılan 3 klip 3 parçaya bölünür", () => {
  const segs = split(make([["s", 200], ["t", 400], ["s", 1500], ["t", 900], ["s", 1500], ["t", 300], ["s", 300]]));
  assert.equal(segs.length, 3);
});
test("cümle içindeki 400 ms duraklama bölmez", () => {
  assert.equal(split(make([["t", 800], ["s", 400], ["t", 700], ["s", 1500], ["t", 500]])).length, 2);
});
test("parçalar sesi kesmez: başta 60 ms, sonda 120 ms pay", () => {
  const [[a, b]] = split(make([["s", 500], ["t", 1000], ["s", 500]]));
  assert.ok(a <= 0.5 * SR - 0.05 * SR && b >= 1.5 * SR + 0.1 * SR, `${a} ${b}`);
});
test("WAV ayrıştırma (44 baytlık başlık + ek parça)", () => {
  const pcm = Int16Array.from([1, -2, 3]);
  const data = Buffer.from(pcm.buffer), list = Buffer.from("LISTxxxx");
  list.writeUInt32LE(0, 4);
  const h = Buffer.alloc(36); h.write("RIFF"); h.write("WAVE", 8); h.write("fmt ", 12); h.writeUInt32LE(16, 16);
  const dh = Buffer.alloc(8); dh.write("data"); dh.writeUInt32LE(data.length, 4);
  assert.deepEqual([...parseWav(Buffer.concat([h, list, dh, data]))], [1, -2, 3]);
});
test("normalize: farklı güçteki klipler aynı seviyeye gelir, tepe kırpılmaz", () => {
  const quiet = make([["t", 500]]).map((v) => v / 8), loud = make([["t", 500]]);
  const a = activeDb(normalize(quiet)), b = activeDb(normalize(loud));
  assert.ok(Math.abs(a - b) < 0.2 && Math.abs(a + 19) < 0.5, `${a} ${b}`);
  const peaky = make([["t", 500]]); peaky[100] = 32767;
  assert.ok(Math.max(...normalize(peaky).map(Math.abs)) <= 32767 * 10 ** (-1 / 20) + 1);
});
