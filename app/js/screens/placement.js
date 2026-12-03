// Seviye testi: her seviyeden 3 resimli soru. 2/3 doğru ise sonraki seviyeye geçilir; ilk kalınan seviyede durur.
// Doğru/yanlış gösterilmez (çocuk üzülmesin), cevaplar gerçek cevap olarak kaydedilir.
import { db } from "../core/db.js";
import { vocab, wordsOfLevel, wordClip, whereClip } from "../core/vocab.js";
import { progress } from "../engines/progress.js";
import { pictured, wordQuestion, placementResult } from "../engines/lesson.js";
import { runQuiz, celebrate } from "../ui/quiz.js";
import { go, header } from "../ui/dom.js";

const PER_LEVEL = 3;

export async function render(root) {
  root.innerHTML = `${header({ title: "يلا نلعب!", back: "home" })}<div class="placement"></div>`;
  const box = root.querySelector(".placement");
  const results = [];
  let stop = null;

  function runLevel(n) {
    const lw = wordsOfLevel(n).filter(pictured);
    const picks = [...lw].sort(() => Math.random() - 0.5).slice(0, PER_LEVEL);
    const qs = picks.map((w) => wordQuestion(w, [lw, vocab.words], 3, { where: whereClip, word: wordClip }));
    box.dataset.level = n;
    stop = runQuiz(box, qs, { game: "placement", skill: "listening", feedback: false, onDone: ({ score }) => {
      results.push({ level: n, correct: score });
      if (score >= 2 && n < vocab.levels) runLevel(n + 1); else finish();
    } });
  }
  async function finish() {
    const lvl = Math.min(placementResult(results), vocab.levels);
    await db.set("vocabLevel", lvl); await db.set("placedLevel", lvl - 1);
    await progress.event("placement", { level: lvl, results });
    box.dataset.result = lvl;
    celebrate(box, { stars: 3, line: "bravo", onHome: () => go("journey") });
  }
  if (!vocab.loaded) { box.innerHTML = "<p class='empty'>…</p>"; return; }
  runLevel(1);
  return () => stop?.();
}
