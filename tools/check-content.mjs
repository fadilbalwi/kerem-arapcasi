// İçerik doğrulama: node tools/check-content.mjs  (hata varsa çıkış kodu 1)
import { readFileSync } from "node:fs";
const C = (f) => JSON.parse(readFileSync(new URL(`../app/content/${f}`, import.meta.url)));
const errors = [], warnings = [];
const { letters } = C("letters.json");
if (letters.length !== 28) errors.push(`harf sayısı ${letters.length}`);
const seen = new Set();
const NON_JOINING = new Set(["ا", "د", "ذ", "ر", "ز", "و"]);
for (const l of letters) {
  if (seen.has(l.char) || seen.has(l.id)) errors.push(`tekrar: ${l.id} ${l.char}`);
  seen.add(l.char); seen.add(l.id);
  for (const f of ["id", "char", "name_ar", "name_tr", "say_name", "sound"]) if (!l[f]) errors.push(`${l.id}: ${f} eksik`);
  if (l.joins === NON_JOINING.has(l.char)) errors.push(`${l.id}: bağlanma bilgisi yanlış`);
  if (!l.word?.ar || !l.word?.vowelled || !l.word?.tr || !l.word?.emoji) errors.push(`${l.id}: örnek kelime alanı eksik`);
  const first = l.word.ar[0];
  if (!(first === l.char || (l.char === "ا" && "أإآا".includes(first)))) errors.push(`${l.id}: '${l.word.ar}' ${l.char} ile başlamıyor`);
  if (!l.sound.startsWith(l.char === "ا" ? "أ" : l.char)) errors.push(`${l.id}: harf sesi yanlış harfle başlıyor`);
  if (l.review === "needs_native_review") warnings.push(l.id);
}
const { items } = C("menu.json");
if (items.length !== 10) errors.push(`menü öğesi sayısı ${items.length}`);
for (const m of items) if (m.status === "active" && !m.route) errors.push(`menü ${m.id}: route eksik`);
const V = C("voice-lines.json");
for (const k of [...V.praise, ...V.encourage]) if (!V.lines[k]) errors.push(`ses cümlesi eksik: ${k}`);
console.log(`Harf: ${letters.length}, menü: ${items.length}, avatar cümlesi: ${Object.keys(V.lines).length}`);
console.log(`Uzman onayı bekleyen harf kaydı: ${warnings.length}`);
if (errors.length) { console.error("HATALAR:\n- " + errors.join("\n- ")); process.exit(1); }
console.log("İçerik doğrulama: sorun yok");
