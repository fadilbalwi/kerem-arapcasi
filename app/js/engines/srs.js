// Spaced Repetition Engine (yapay zekâ yok, kural tabanlı).
// Kutular: 0=aynı oturum, 1=1 gün, 2=3 gün, 3=7 gün, 4=14 gün, 5=30 gün, 6=60 gün.
export const INTERVAL_DAYS = [0, 1, 3, 7, 14, 30, 60];
const SAME_SESSION_MS = 10 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;

export const STATUS = {
  unseen: "Henüz görülmedi",
  first: "İlk kez öğrenildi",
  learning: "Öğreniliyor",
  review: "Tekrar gerekiyor",
  good: "İyi biliniyor",
  mastered: "Kalıcı öğrenilmiş görünüyor",
};

export function dayKey(t) { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }

export function emptyItem(id, kind) {
  return { id, kind, shown: 0, correct: 0, wrong: 0, box: 0, last: null, next: null, lastResult: null,
    correctDays: [], games: {}, skills: {}, firstSeen: null };
}

/** Görüntülenme (ders kartında görme) — doğru/yanlış sayılmaz. */
export function applySeen(item, now) {
  const it = { ...item, shown: item.shown + 1, last: now };
  if (!it.firstSeen) it.firstSeen = now;
  return it;
}

/** Bir cevabın işlenmesi. game: oyun kimliği, skill: "listening" | "visual" vb. */
export function applyAnswer(item, { correct, game, skill }, now) {
  const it = { ...item, games: { ...item.games }, skills: { ...item.skills }, correctDays: [...item.correctDays] };
  it.shown += 1; it.last = now; it.lastResult = correct ? "correct" : "wrong";
  if (!it.firstSeen) it.firstSeen = now;
  const g = it.games[game] || { c: 0, w: 0 };
  it.games[game] = correct ? { ...g, c: g.c + 1 } : { ...g, w: g.w + 1 };
  if (skill) { const s = it.skills[skill] || { c: 0, w: 0 }; it.skills[skill] = correct ? { ...s, c: s.c + 1 } : { ...s, w: s.w + 1 }; }
  if (correct) {
    it.correct += 1;
    const dk = dayKey(now);
    if (!it.correctDays.includes(dk)) it.correctDays.push(dk);
    // Aynı gün içinde kutu en fazla 1 ilerler: tek oturumda ezber "kalıcı" sayılmaz.
    const promotedToday = it.promotedOn === dk;
    if (!promotedToday) { it.box = Math.min(it.box + 1, 6); it.promotedOn = dk; }
  } else {
    it.wrong += 1;
    it.box = Math.max(it.box - 2, 0);
  }
  it.next = now + (it.box === 0 ? SAME_SESSION_MS : INTERVAL_DAYS[it.box] * DAY);
  return it;
}

export function statusOf(item, now) {
  if (!item || item.shown === 0) return "unseen";
  const games = Object.values(item.games || {}).filter((g) => g.c > 0).length;
  const days = (item.correctDays || []).length;
  if (item.lastResult === "wrong") return "review";
  if (item.correct > 0 && item.next !== null && item.next <= now && item.box >= 1) return "review";
  if (item.box >= 5 && days >= 3 && games >= 2) return "mastered";
  if (item.box >= 3 && days >= 2 && games >= 2) return "good";
  if (item.correct >= 1 && days < 2) return "first";
  return "learning";
}

/** Tekrar önceliği: büyük sayı = önce sorulmalı. */
export function priority(item, now) {
  if (!item || item.shown === 0) return 50;               // yeni
  const st = statusOf(item, now);
  if (st === "review") return 100 + (item.wrong - item.correct);
  if (item.next !== null && item.next <= now) return 80;
  return 20 - item.box * 3;
}
