// Kelime dosyalarını doğrular. Kullanım: node tools/check-words.mjs [kategori ...]
// Argümansız çalışınca tüm dosyaları ve 1000 kelimenin benzersizliğini kontrol eder.
import { readFileSync, existsSync } from "node:fs";
const base = new URL("../app/content/", import.meta.url);
const cats = JSON.parse(readFileSync(new URL("categories.json", base))).categories;
const only = process.argv.slice(2);
const seg = new Intl.Segmenter("en", { granularity: "grapheme" });
const POS = new Set(["noun", "verb", "adj", "phrase", "number", "question", "pronoun", "adverb"]);
const errors = [], warn = [];
const all = new Map();
let total = 0, noEmoji = 0;
for (const c of cats) {
  if (only.length && !only.includes(c.id)) continue;
  const f = new URL(`words/${c.id}.json`, base);
  if (!existsSync(f)) { errors.push(`${c.id}: dosya yok`); continue; }
  let data; try { data = JSON.parse(readFileSync(f, "utf8")); } catch (e) { errors.push(`${c.id}: JSON hatası ${e.message}`); continue; }
  if (data.category !== c.id) errors.push(`${c.id}: category alanı yanlış`);
  const ws = data.words || [];
  if (ws.length !== c.target) errors.push(`${c.id}: ${ws.length} kelime, hedef ${c.target}`);
  const ids = new Set();
  ws.forEach((w, i) => {
    const tag = `${c.id}[${i}] ${w.ar ?? ""}`;
    const expId = `${c.id}-${String(i + 1).padStart(3, "0")}`;
    if (w.id !== expId) errors.push(`${tag}: id '${w.id}' olmalı '${expId}'`);
    for (const k of ["ar", "vow", "tr", "pos", "sent", "sent_tr"]) if (!w[k] || typeof w[k] !== "string") errors.push(`${tag}: '${k}' eksik`);
    if (typeof w.msa !== "string") errors.push(`${tag}: 'msa' metin olmalı (aynıysa "")`);
    if (typeof w.emoji !== "string") errors.push(`${tag}: 'emoji' metin olmalı`);
    else if (w.emoji && [...seg.segment(w.emoji)].length !== 1) errors.push(`${tag}: emoji tek bir simge olmalı ('${w.emoji}')`);
    if (!w.emoji) noEmoji++;
    if (!Number.isInteger(w.difficulty) || w.difficulty < 1 || w.difficulty > 10) errors.push(`${tag}: difficulty 1-10 tamsayı olmalı`);
    if (!POS.has(w.pos)) errors.push(`${tag}: pos geçersiz '${w.pos}'`);
    if (w.pos === "verb" && !w.imp) errors.push(`${tag}: fiilde 'imp' (emir kipi) eksik`);
    if (/[a-zA-Z]/.test((w.ar || "") + (w.vow || "") + (w.sent || ""))) errors.push(`${tag}: Arapça alanda Latin harf var`);
    const key = (w.ar || "").replace(/[ً-ْـ]/g, "");
    if (all.has(key)) errors.push(`${tag}: '${w.ar}' tekrar ediyor (${all.get(key)})`); else all.set(key, w.id);
    if (ids.has(w.id)) errors.push(`${tag}: id tekrar`); ids.add(w.id);
  });
  total += ws.length;
}
console.log(`Kelime: ${total}, emojisiz: ${noEmoji}`);
if (errors.length) { console.error(`HATA (${errors.length}):\n- ` + errors.slice(0, 60).join("\n- ")); process.exit(1); }
console.log("Kelime doğrulama: sorun yok");
