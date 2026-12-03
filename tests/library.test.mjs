import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { noteFreq, parseNotes, lineSeconds } from "../app/js/core/melody.js";

test("nota frekansları", () => {
  assert.equal(noteFreq("A4"), 440);
  assert.ok(Math.abs(noteFreq("C4") - 261.63) < 0.01);
  assert.ok(Math.abs(noteFreq("F#4") - 369.99) < 0.01);
  assert.ok(Math.abs(noteFreq("Bb3") - 233.08) < 0.01);
  assert.equal(noteFreq("X9"), null);
});

test("nota ayrıştırma ve süre", () => {
  const n = parseNotes("C4:1 R:0.5 G4:2");
  assert.deepEqual(n.map((x) => [x.n, x.beats, x.f === null]), [["C4", 1, false], ["R", 0.5, true], ["G4", 2, false]]);
  assert.equal(lineSeconds("C4:1 D4:1", 120), 1);
});

test("tüm şarkıların tüm notaları çalınabilir, satırlar 12 saniyeyi geçmez", () => {
  const songs = JSON.parse(readFileSync(new URL("../app/content/songs/songs.json", import.meta.url))).songs;
  assert.equal(songs.length, 20);
  for (const s of songs) for (const l of s.lines) {
    for (const x of parseNotes(l.notes)) assert.ok(x.n === "R" || x.f > 100 && x.f < 1200, `${s.id}: ${x.n}`);
    assert.ok(lineSeconds(l.notes, s.bpm) < 12, `${s.id} satır çok uzun`);
  }
});
