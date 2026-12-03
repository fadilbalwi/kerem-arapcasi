// Ödül motoru: rozet, kupa, şehir yapıları ve kıyafetler yalnızca gerçek kayıtlardan hesaplanır.
// Saf fonksiyonlar (computeStats, evaluate) test edilir; checkNew() yeni kazanılanları kaydedip döndürür.
import { statusOf, dayKey } from "./srs.js";
import { levelStats, pictured } from "./lesson.js";

const GAME_ALIAS = { "letter-hunt": "hunt" };

export function computeStats({ items, events, stars, letters, words, levels }, now = Date.now()) {
  const L = items.filter((i) => i.kind === "letter"), W = items.filter((i) => i.kind === "word");
  const good = (i) => { const s = statusOf(i, now); return s === "good" || s === "mastered"; };
  const games = events.filter((e) => e.type === "game_done" && e.game !== "review");
  const kinds = new Set(games.map((e) => GAME_ALIAS[e.game] || e.game));
  if (events.some((e) => e.type === "trace")) kinds.add("trace");
  const wMap = new Map(W.map((i) => [i.id, i]));
  // Ödüller için "öğrenilen kelime": resimli kelimede en az bir doğru cevap; kartla öğretilen
  // (resimli soruya giremeyen) kelimede derste kartın görülmesi. Ebeveyn paneli yalnızca doğru cevapları sayar.
  const learnedIn = {};
  let wordsLearned = 0;
  for (const w of words) {
    const it = wMap.get("word:" + w.id);
    if (pictured(w) ? it?.correct > 0 : it?.shown > 0) { learnedIn[w.cat] = (learnedIn[w.cat] || 0) + 1; wordsLearned++; }
  }
  const levelDone = [];
  for (let n = 1; n <= levels; n++) levelDone.push(levelStats(words.filter((w) => w.lvl === n), wMap, now).done);
  return {
    lettersSeen: L.filter((i) => i.shown > 0).length,
    lettersKnown: L.filter((i) => i.correct > 0).length,
    lettersGood: L.filter(good).length,
    wordsLearned,
    wordsGood: W.filter(good).length,
    lessons: events.filter((e) => e.type === "lesson_done").length,
    games: games.length,
    gameKinds: kinds.size,
    reviews: events.filter((e) => e.type === "game_done" && e.game === "review").length,
    traces: events.filter((e) => e.type === "trace").length,
    stories: events.filter((e) => e.type === "story_done").length,
    songs: events.filter((e) => e.type === "song_done").length,
    activeDays: new Set(events.filter((e) => e.type === "answer" || e.type === "seen").map((e) => dayKey(e.t))).size,
    stars, learnedIn, levelDone,
    letterCount: letters.length,
  };
}

/** Kategori yapısının aşaması: 0 = inşaat, 1 = 3 kelime, 2 = %40, 3 = %80 doğru bilinen kelime. */
export function buildingStage(learned, total, stages = [3, 0.4, 0.8]) {
  if (total > 0 && learned >= Math.ceil(total * stages[2])) return 3;
  if (total > 0 && learned >= Math.ceil(total * stages[1])) return 2;
  if (learned >= stages[0]) return 1;
  return 0;
}

export function evaluate(world, stats, catTotals) {
  const buildings = {};
  for (const b of world.buildings) buildings[b.cat] = buildingStage(stats.learnedIn[b.cat] || 0, catTotals[b.cat] || 0, world.stages);
  const s = { ...stats, buildings: Object.values(buildings).filter((x) => x > 0).length };
  return {
    badges: world.badges.filter((b) => (s[b.stat] || 0) >= b.min).map((b) => b.id),
    trophies: world.trophies.filter((t) => stats.levelDone[t.level - 1]).map((t) => t.level),
    buildings,
    outfits: world.outfits.filter((o) => stats.stars >= o.stars).map((o) => o.id),
  };
}

/** Önceki kazanımlarla karşılaştırır; yenileri döndürür. */
export function diff(prev, cur) {
  const p = prev || { badges: [], trophies: [], buildings: {}, outfits: [] };
  return {
    badges: cur.badges.filter((x) => !p.badges.includes(x)),
    trophies: cur.trophies.filter((x) => !p.trophies.includes(x)),
    buildings: Object.keys(cur.buildings).filter((k) => cur.buildings[k] > (p.buildings[k] || 0)),
    outfits: cur.outfits.filter((x) => !p.outfits.includes(x)),
  };
}
