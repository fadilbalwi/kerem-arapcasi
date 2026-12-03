// المراجعة: tekrar zamanı gelen kelime ve harfler. Tekrar yoksa öğrenilen kelimelerle serbest alıştırma.
import { content, letterClip } from "../core/content.js";
import { vocab, wordClip, whereClip } from "../core/vocab.js";
import { progress } from "../engines/progress.js";
import { dueWords, pictured, wordQuestion, wordOptionCount } from "../engines/lesson.js";
import { statusOf } from "../engines/srs.js";
import { runQuiz, celebrate } from "../ui/quiz.js";
import { mountAvatar } from "../ui/avatar.js";
import { go, header } from "../ui/dom.js";

const ROUND = 8;
const shuffle = (a) => [...a].sort(() => Math.random() - 0.5);

function letterQuestion(l, n) {
  const others = shuffle(content.letters.filter((x) => x.id !== l.id)).slice(0, n - 1);
  return { id: "letter:" + l.id, kind: "letter", answer: l.id,
    ask: { file: `lines/where_letter-${l.id}.mp3`, text: `وين حَرْف ${l.say_name}؟` },
    options: [l, ...others].map((o) => ({ key: o.id, pic: o.char, label: o.name_ar, clip: letterClip.name(o) })), letter: true };
}

export async function render(root) {
  const now = Date.now();
  const wItems = new Map((await progress.itemsByKind("word")).map((i) => [i.id, i]));
  const lItems = new Map((await progress.itemsByKind("letter")).map((i) => [i.id, i]));
  const learned = vocab.words.filter((w) => wItems.get("word:" + w.id)?.correct > 0);
  const nOpt = wordOptionCount(learned.length);
  const pool = vocab.words.filter(pictured);
  let words = dueWords(vocab.words, wItems, now, ROUND).filter(pictured);
  const letters = content.letters.filter((l) => statusOf(lItems.get("letter:" + l.id), now) === "review").slice(0, Math.max(0, ROUND - words.length));
  const isDue = words.length + letters.length > 0;
  if (!isDue) words = shuffle(learned.filter(pictured)).slice(0, ROUND); // serbest alıştırma

  root.innerHTML = `${header({ title: "المراجعة" })}<div class="review" data-mode="${isDue ? "due" : "practice"}"></div>`;
  const box = root.querySelector(".review");
  root.querySelector("[data-say-title]").addEventListener("click", () => {});
  if (!words.length && !letters.length) {
    box.innerHTML = `<div class="empty-state"><div id="rv-av"></div></div>`;
    mountAvatar(box.querySelector("#rv-av")).say("nothing_to_review");
    return;
  }
  const qs = shuffle([
    ...words.map((w) => wordQuestion(w, [pool.filter((x) => x.cat === w.cat), pool], nOpt, { where: whereClip, word: wordClip })),
    ...letters.map((l) => letterQuestion(l, Math.min(nOpt, 3))),
  ]);
  const stop = runQuiz(box, qs, { game: "review", skill: "listening", onDone: async ({ score, total }) => {
    if (score) await progress.addStars(score);
    await progress.event("game_done", { game: "review", score, total, due: isDue });
    celebrate(box, { stars: score, onAgain: () => window.dispatchEvent(new HashChangeEvent("hashchange")), onHome: () => go("home") });
  } });
  return stop;
}
