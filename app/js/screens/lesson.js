// Ders: 5 yeni kelime kartı (resim + kelime + cümle), ardından resimli kontrol ve birkaç tekrar sorusu.
import { audio } from "../core/audio.js";
import { sfx } from "../core/sfx.js";
import { vocab, wordsOfLevel, wordClip, sentClip, whereClip } from "../core/vocab.js";
import { progress } from "../engines/progress.js";
import { nextLessonWords, dueWords, pictured, wordQuestion, wordOptionCount } from "../engines/lesson.js";
import { ICONS } from "../ui/icons.js";
import { runQuiz, celebrate } from "../ui/quiz.js";
import { esc, go, header } from "../ui/dom.js";
import { currentLevel, maybeAdvance } from "./journey.js";
import { settings } from "../core/settings.js";

const clips = { where: whereClip, word: wordClip };

export async function render(root, { arg }) {
  const now = Date.now();
  const lvl = +arg || (await currentLevel());
  const items = new Map((await progress.itemsByKind("word")).map((i) => [i.id, i]));
  const levelWords = wordsOfLevel(lvl);
  let fresh = nextLessonWords(levelWords, items);
  const reviewFirst = !!settings.get().reviewFirst;
  const review = dueWords(vocab.words, items, now, reviewFirst ? 5 : 3).filter((w) => !fresh.includes(w));
  if (!fresh.length && !review.length) fresh = [...levelWords].sort(() => Math.random() - 0.5).slice(0, 5); // seviye bitti: serbest tekrar
  const learned = [...items.values()].filter((i) => i.correct > 0).length;
  const nOpt = wordOptionCount(learned);
  let stopQuiz = null, card = 0;

  root.innerHTML = `${header({ title: "المستوى " + lvl, back: "journey" })}<div class="lesson" data-level="${lvl}"></div>`;
  const box = root.querySelector(".lesson");
  root.querySelector("[data-say-title]").addEventListener("click", () => fresh[card] && audio.play(wordClip(fresh[card])));

  function showCard() {
    const w = fresh[card];
    box.dataset.phase = "cards"; box.dataset.word = w.id;
    box.innerHTML = `<div class="progress-dots">${fresh.map((_, i) => `<i class="${i < card ? "done" : i === card ? "now" : ""}"></i>`).join("")}</div>
      <button class="word-big" id="wc-word" aria-label="${esc(w.ar)}">
        <span class="word-big-pic" aria-hidden="true">${esc(w.emoji || "💬")}</span>
        <span class="word-big-ar">${esc(w.vow || w.ar)}</span></button>
      <button class="sent-card" id="wc-sent" aria-label="الجملة">${ICONS.speaker}<span>${esc(w.sent)}</span></button>
      <div class="sound-row">
        <button class="round-btn" id="wc-slow" aria-label="على مهل">${ICONS.turtle}</button>
        <button class="round-btn big primary" id="wc-next" aria-label="التالي">${ICONS.next}</button>
      </div>`;
    const sayWord = () => audio.play(wordClip(w));
    box.querySelector("#wc-word").addEventListener("click", sayWord);
    box.querySelector("#wc-sent").addEventListener("click", () => audio.play(sentClip(w)));
    box.querySelector("#wc-slow").addEventListener("click", () => audio.play(wordClip(w), { slow: true }));
    box.querySelector("#wc-next").addEventListener("click", () => { sfx.tap(); card++; card < fresh.length ? showCard() : quiz(); });
    sayWord();
    progress.seen("word:" + w.id, "word");
  }

  function quiz() {
    const pool = levelWords.filter(pictured);
    const mk = (w) => wordQuestion(w, [pool.filter((x) => x.cat === w.cat), pool, vocab.words], nOpt, clips);
    const shuffle = (a) => a.sort(() => Math.random() - 0.5);
    // "Önce tekrar" açıksa tekrar soruları yeni kelimelerden önce gelir.
    const qs = reviewFirst ? [...shuffle(review.filter(pictured).map(mk)), ...shuffle(fresh.filter(pictured).map(mk))]
      : shuffle([...fresh, ...review].filter(pictured).map(mk));
    // Emojisiz kelimeler (ör. soyut sözcükler) kartta görülür; resimli soruya giremez.
    box.dataset.phase = "quiz";
    stopQuiz = runQuiz(box, qs, { game: "lesson-pick", skill: "listening", onDone: finish });
  }

  async function finish({ score, total }) {
    box.dataset.phase = "done";
    if (score) await progress.addStars(score);
    await progress.event("lesson_done", { level: lvl, words: fresh.map((w) => w.id), score, total });
    const after = new Map((await progress.itemsByKind("word")).map((i) => [i.id, i]));
    await maybeAdvance(after);
    celebrate(box, { stars: score, line: "today_learned", onAgain: () => window.dispatchEvent(new HashChangeEvent("hashchange")), onHome: () => go("journey") });
  }

  if (!levelWords.length) { box.innerHTML = `<p class="empty">…</p>`; return; }
  fresh.length ? showCard() : quiz();
  return () => stopQuiz?.();
}
