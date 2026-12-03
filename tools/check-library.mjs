// Hikâye ve şarkı dosyalarını doğrular: node tools/check-library.mjs [stories|songs]
import { readFileSync, existsSync, readdirSync } from "node:fs";
const base = new URL("../app/content/", import.meta.url);
const which = process.argv[2];
const seg = new Intl.Segmenter("en", { granularity: "grapheme" });
const emojiCount = (s) => [...seg.segment(s || "")].filter((g) => /\p{Extended_Pictographic}|\p{Regional_Indicator}|[\u{1F1E6}-\u{1F1FF}]|\d️?⃣/u.test(g.segment)).length;
const errors = [];
const NOTE = /^(R|[A-G][#b]?[3-5]):(0\.5|1|1\.5|2|3|4)$/;
if (!which || which === "stories") {
  const ids = new Set(); let n = 0;
  for (const f of readdirSync(new URL("stories/", base)).filter((f) => f.endsWith(".json"))) {
    const d = JSON.parse(readFileSync(new URL("stories/" + f, base), "utf8"));
    for (const s of d.stories) {
      n++; const t = `${f}:${s.id}`;
      if (ids.has(s.id)) errors.push(`${t}: id tekrar`); ids.add(s.id);
      for (const k of ["title", "title_tr", "cover"]) if (!s[k]) errors.push(`${t}: ${k} eksik`);
      if (!Number.isInteger(s.level) || s.level < 1 || s.level > 10) errors.push(`${t}: level 1-10`);
      if (!Array.isArray(s.scenes) || s.scenes.length < 4 || s.scenes.length > 8) errors.push(`${t}: 4-8 sahne olmalı`);
      (s.scenes || []).forEach((sc, i) => { if (!sc.text || !sc.tr) errors.push(`${t} sahne ${i + 1}: metin eksik`); const c = emojiCount(sc.pic); if (c < 1 || c > 4) errors.push(`${t} sahne ${i + 1}: pic 1-4 emoji olmalı`); });
      if (!Array.isArray(s.words) || s.words.length < 3) errors.push(`${t}: en az 3 hedef kelime`);
      if (!Array.isArray(s.questions) || s.questions.length < 2 || s.questions.length > 3) errors.push(`${t}: 2-3 soru olmalı`);
      (s.questions || []).forEach((q, i) => {
        if (!q.q || !q.q_tr || !Array.isArray(q.options) || q.options.length < 2 || q.options.length > 3) errors.push(`${t} soru ${i + 1}: yapı hatalı`);
        else { if (!(q.answer >= 0 && q.answer < q.options.length)) errors.push(`${t} soru ${i + 1}: answer aralık dışı`); q.options.forEach((o) => { if (!o.ar || emojiCount(o.pic) !== 1) errors.push(`${t} soru ${i + 1}: seçenek tek emoji + ar olmalı`); }); }
      });
      const words = s.scenes?.map((x) => x.text).join(" ").split(/\s+/).length || 0;
      if (words < 40 || words > 220) errors.push(`${t}: metin ${words} kelime (40-220 olmalı)`);
      if (/[a-zA-Z]/.test(JSON.stringify([s.title, s.scenes?.map((x) => x.text), s.questions?.map((q) => q.q)]))) errors.push(`${t}: Arapça metinde Latin harf`);
    }
  }
  console.log(`Hikâye: ${n}`);
}
if (!which || which === "songs") {
  const f = new URL("songs/songs.json", base);
  if (!existsSync(f)) errors.push("songs.json yok");
  else {
    const d = JSON.parse(readFileSync(f, "utf8")); const ids = new Set();
    for (const s of d.songs) {
      const t = `song ${s.id}`;
      if (ids.has(s.id)) errors.push(`${t}: id tekrar`); ids.add(s.id);
      for (const k of ["title", "title_tr", "topic", "pic"]) if (!s[k]) errors.push(`${t}: ${k} eksik`);
      if (!(s.bpm >= 60 && s.bpm <= 140)) errors.push(`${t}: bpm 60-140`);
      if (!Array.isArray(s.lines) || s.lines.length < 4 || s.lines.length > 10) errors.push(`${t}: 4-10 satır`);
      (s.lines || []).forEach((l, i) => {
        if (!l.ar || !l.tr) errors.push(`${t} satır ${i + 1}: metin eksik`);
        if (emojiCount(l.pic) < 1 || emojiCount(l.pic) > 3) errors.push(`${t} satır ${i + 1}: pic 1-3 emoji`);
        const notes = (l.notes || "").trim().split(/\s+/);
        if (notes.length < 3 || notes.some((x) => !NOTE.test(x))) errors.push(`${t} satır ${i + 1}: notes biçimi hatalı ('${l.notes}')`);
      });
    }
    console.log(`Şarkı: ${d.songs.length}`);
  }
}
if (errors.length) { console.error(`HATA (${errors.length}):\n- ` + errors.slice(0, 50).join("\n- ")); process.exit(1); }
console.log("Kütüphane doğrulama: sorun yok");
