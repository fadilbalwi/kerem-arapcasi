// Ebeveyn raporları: tüm sayılar olay günlüğü ve öğe kayıtlarından hesaplanır (tahmin yok).
import { dayKey } from "./srs.js";

const DAY = 864e5;
const startOfDay = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };

/** Son `days` gün için günlük seriler: kullanım dakikası, doğru ve yanlış cevap. */
export function dailySeries(events, days, now = Date.now()) {
  const first = startOfDay(now) - (days - 1) * DAY;
  const out = Array.from({ length: days }, (_, i) => ({ t: first + i * DAY, key: dayKey(first + i * DAY), min: 0, ok: 0, bad: 0 }));
  const idx = new Map(out.map((d, i) => [d.key, i]));
  for (const e of events) {
    if (e.t < first) continue;
    const i = idx.get(dayKey(e.t)); if (i === undefined) continue;
    if (e.type === "usage") out[i].min += e.ms / 60000;
    else if (e.type === "answer") e.correct ? out[i].ok++ : out[i].bad++;
  }
  out.forEach((d) => (d.min = Math.round(d.min)));
  return out;
}

/** Dönem özeti ve bir önceki eşit dönemle karşılaştırma. */
export function periodSummary(items, events, days, now = Date.now()) {
  const to = now, from = startOfDay(now) - (days - 1) * DAY, prevFrom = from - days * DAY;
  const sum = (a, b) => {
    const ev = events.filter((e) => e.t >= a && e.t < b);
    const ans = ev.filter((e) => e.type === "answer");
    const ok = ans.filter((e) => e.correct).length;
    const dk = (t) => dayKey(t);
    const newWords = items.filter((i) => i.kind === "word" && i.correctDays?.length && i.correctDays[0] >= dk(a) && i.correctDays[0] <= dk(b - 1)).length;
    const newLetters = items.filter((i) => i.kind === "letter" && i.correctDays?.length && i.correctDays[0] >= dk(a) && i.correctDays[0] <= dk(b - 1)).length;
    return {
      minutes: Math.round(ev.filter((e) => e.type === "usage").reduce((s, e) => s + e.ms, 0) / 60000),
      activeDays: new Set(ev.filter((e) => e.type === "answer" || e.type === "seen").map((e) => dk(e.t))).size,
      answers: ans.length, correct: ok, accuracy: ans.length ? Math.round((ok / ans.length) * 100) : null,
      newWords, newLetters,
      lessons: ev.filter((e) => e.type === "lesson_done").length,
      games: ev.filter((e) => e.type === "game_done" && e.game !== "review").length,
      reviews: ev.filter((e) => e.type === "game_done" && e.game === "review").length,
      stories: ev.filter((e) => e.type === "story_done").length,
      songs: ev.filter((e) => e.type === "song_done").length,
    };
  };
  return { cur: sum(from, to + 1), prev: sum(prevFrom, from) };
}

/** Oyun analizi (dönem): oynama sayısı, ilk deneme doğruluğu, son oynama. */
export function gameTable(events, days, now = Date.now()) {
  const from = startOfDay(now) - (days - 1) * DAY;
  const map = new Map();
  const get = (id) => { if (!map.has(id)) map.set(id, { id, played: 0, answers: 0, correct: 0, last: 0 }); return map.get(id); };
  for (const e of events) {
    if (e.t < from || !e.game) continue;
    const id = e.game === "letter-hunt" ? "hunt" : e.game;
    if (e.type === "game_done") { const g = get(id); g.played++; g.last = Math.max(g.last, e.t); }
    if (e.type === "answer") { const g = get(id); g.answers++; if (e.correct) g.correct++; }
  }
  return [...map.values()].sort((a, b) => b.played - a.played || b.answers - a.answers);
}

/** Beceri bazında doğruluk (tüm zamanlar, öğe kayıtlarından). */
export function skillTable(items) {
  const m = {};
  for (const it of items) for (const [k, v] of Object.entries(it.skills || {})) { m[k] = m[k] || { c: 0, w: 0 }; m[k].c += v.c; m[k].w += v.w; }
  return Object.entries(m).map(([skill, v]) => ({ skill, total: v.c + v.w, accuracy: Math.round((v.c / Math.max(v.c + v.w, 1)) * 100) })).sort((a, b) => b.total - a.total);
}

/** En çok zorlanılan kelimeler: en az 2 yanlış, yanlış-doğru farkına göre. */
export function hardestWords(items, n = 10) {
  return items.filter((i) => i.kind === "word" && i.wrong >= 2).sort((a, b) => (b.wrong - b.correct) - (a.wrong - a.correct) || b.wrong - a.wrong).slice(0, n);
}

/** CSV (Excel uyumlu, UTF-8 BOM, noktalı virgül). */
export function toCSV(rows) {
  const q = (v) => { const s = v === null || v === undefined ? "" : String(v); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return "﻿" + rows.map((r) => r.map(q).join(";")).join("\r\n") + "\r\n";
}
