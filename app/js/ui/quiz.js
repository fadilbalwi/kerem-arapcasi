// Ortak resim-seçme soru akışı (ders kontrolü, tekrar, seviye testi ve Aşama 4 oyunları kullanır).
// Süre yok, can yok, ceza yok. Yalnızca ilk deneme SRS'e işlenir; durum eşzamanlı güncellenir.
import { audio } from "../core/audio.js";
import { sfx } from "../core/sfx.js";
import { progress } from "../engines/progress.js";
import { ICONS } from "./icons.js";
import { mountAvatar } from "./avatar.js";
import { esc } from "./dom.js";
import { celebrateRewards } from "./rewards.js";

const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/**
 * questions: [{ id, kind, ask: clip, answer: optKey, options: [{ key, pic, label, clip, style }],
 *               show?: html (soru görseli), preview?: html (önce gösterilir, "تمام" ile geçilir), record?: false, skill? }]
 * Seçenek görünümü (style): "pic" (emoji, varsayılan), "letter" (Arapça harf), "num" (rakam).
 * opts: { game, skill, record = true, feedback = true, onAnswer(q, firstTryCorrect), onDone(result) }
 */
export function runQuiz(el, questions, { game, skill = "listening", record = true, feedback = true, onAnswer, onDone } = {}) {
  let q = 0, score = 0, timer = null, alive = true;
  const results = [];
  el.innerHTML = `<div class="game quiz">
      <div class="progress-dots">${questions.map(() => "<i></i>").join("")}</div>
      <div class="game-prompt"><div class="quiz-av"></div>
        <button class="round-btn big quiz-repeat" aria-label="اسمع مرة تانية">${ICONS.speaker}</button></div>
      <div class="quiz-show" hidden></div>
      <div class="options quiz-opts"></div>
    </div>`;
  const game_ = el.querySelector(".game");
  const av = mountAvatar(el.querySelector(".quiz-av"), { compact: true });
  const optsEl = el.querySelector(".quiz-opts");
  const showEl = el.querySelector(".quiz-show");
  const ask = () => audio.play(questions[q].ask);
  el.querySelector(".quiz-repeat").addEventListener("click", ask);

  function show() {
    const Q = questions[q];
    game_.dataset.question = q; game_.dataset.target = Q.answer;
    el.querySelectorAll(".progress-dots i").forEach((d, i) => (d.className = i < q ? "done" : i === q ? "now" : ""));
    if (Q.preview && !Q._previewed) {
      Q._previewed = true; game_.dataset.phase = "preview";
      showEl.hidden = false; optsEl.innerHTML = "";
      showEl.innerHTML = `${Q.preview}<button class="round-btn big primary quiz-go" aria-label="تمام">${ICONS.next}</button>`;
      showEl.querySelectorAll("[data-clip]").forEach((b) => b.addEventListener("click", () => audio.play(Q.previewClips[+b.dataset.clip])));
      showEl.querySelector(".quiz-go").addEventListener("click", () => { sfx.tap(); show(); });
      if (Q.previewAsk) setTimeout(() => alive && audio.play(Q.previewAsk), 250);
      return;
    }
    game_.dataset.phase = "ask";
    showEl.hidden = !Q.show; showEl.innerHTML = Q.show || "";
    const rec = record && Q.record !== false;
    const sk = Q.skill || skill;
    optsEl.className = `options quiz-opts opt-${Q.options.length}`;
    optsEl.innerHTML = (Q.keepOrder ? Q.options : shuffle(Q.options)).map((o) => `<button class="opt opt-${o.style || "pic"}" data-key="${esc(o.key)}" aria-label="${esc(o.label)}">${o.style === "img" ? `<img src="${esc(o.pic)}" alt="">` : esc(o.pic)}</button>`).join("");
    let wrongs = 0, locked = false;
    optsEl.querySelectorAll(".opt").forEach((b) => b.addEventListener("click", () => {
      if (locked || !alive) return;
      const first = wrongs === 0;
      const ok = b.dataset.key === Q.answer;
      if (!feedback) { // seviye testi: doğru/yanlış gösterilmez, tek dokunuşla geçilir
        locked = true; sfx.tap(); b.classList.add("chosen");
        results.push({ q: Q, correct: ok }); if (ok) score++;
        const saved = rec ? progress.answer(Q.id, Q.kind, { correct: ok, game, skill: sk }) : Promise.resolve();
        onAnswer?.(Q, ok);
        timer = setTimeout(() => saved.then(next), 500);
        return;
      }
      if (ok) {
        locked = true; b.classList.add("ok"); sfx.correct(); av.praise();
        if (first) score++;
        results.push({ q: Q, correct: first });
        const saved = first && rec ? progress.answer(Q.id, Q.kind, { correct: true, game, skill: sk }) : Promise.resolve();
        onAnswer?.(Q, first);
        timer = setTimeout(() => saved.then(next), 1400);
      } else {
        wrongs++;
        if (first && rec) progress.answer(Q.id, Q.kind, { correct: false, game, skill: sk });
        b.classList.remove("no"); void b.offsetWidth; b.classList.add("no"); sfx.gentle();
        if (Q.onWrongReveal) Q.onWrongReveal(showEl);
        const o = Q.options.find((x) => x.key === b.dataset.key);
        if (o?.clip) audio.play(o.clip);
        if (wrongs >= 2) optsEl.querySelector(`[data-key="${CSS.escape(Q.answer)}"]`)?.classList.add("hint");
        setTimeout(() => alive && av.encourage(), 900);
      }
    }));
    setTimeout(() => alive && ask(), 250);
  }
  function next() {
    if (!alive) return;
    q++;
    if (q < questions.length) return show();
    game_.dataset.done = "1";
    onDone?.({ score, total: questions.length, results });
  }
  if (questions.length) show(); else onDone?.({ score: 0, total: 0, results });
  return () => { alive = false; clearTimeout(timer); };
}

/** Tur sonu kutlaması. */
export function celebrate(el, { stars, onAgain, onHome, line = "round_done" }) {
  sfx.win();
  el.innerHTML = `<div class="celebrate" data-done="1">
      <div class="end-av"></div>
      <div class="earned">${Array.from({ length: Math.max(stars, 1) }, () => ICONS.star).join("")}</div>
      <div class="end-actions">
        ${onAgain ? `<button class="round-btn big" data-act="again" aria-label="مرة تانية">${ICONS.repeat}</button>` : ""}
        <button class="round-btn big" data-act="home" aria-label="رجوع">${ICONS.next}</button>
      </div></div>`;
  mountAvatar(el.querySelector(".end-av")).say(line);
  el.querySelector('[data-act="again"]')?.addEventListener("click", onAgain);
  el.querySelector('[data-act="home"]').addEventListener("click", onHome);
  setTimeout(() => celebrateRewards().catch((e) => console.warn(e)), 1800);
}
