// Oyun 12 – Harf avı: seslendirilen harfi bul. Süre yok, can yok, ceza yok.
import { content, letterClip } from "../core/content.js";
import { audio } from "../core/audio.js";
import { sfx } from "../core/sfx.js";
import { progress } from "../engines/progress.js";
import { priority } from "../engines/srs.js";
import { ICONS } from "../ui/icons.js";
import { mountAvatar } from "../ui/avatar.js";
import { esc, go, header } from "../ui/dom.js";
import { celebrateRewards } from "../ui/rewards.js";

const ROUND = 8;
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** Zorluk: harf bilgisine göre 2 → 3 → 4 seçenek. */
export function optionCount(totalCorrect) { return totalCorrect < 15 ? 2 : totalCorrect < 50 ? 3 : 4; }

/** Önceliğe göre (tekrar gereken > yeni > eski) hedef harfleri seçer. */
export function pickTargets(letters, items, now, n = ROUND) {
  return letters
    .map((l) => ({ l, p: priority(items.get("letter:" + l.id), now) + Math.random() * 15 }))
    .sort((a, b) => b.p - a.p).slice(0, n).map((x) => x.l);
}

export async function render(root) {
  const items = new Map((await progress.itemsByKind("letter")).map((i) => [i.id, i]));
  const totalCorrect = [...items.values()].reduce((s, i) => s + i.correct, 0);
  const nOpt = optionCount(totalCorrect);
  const targets = pickTargets(content.letters, items, Date.now());
  let q = 0, earned = 0;
  let timer = null;

  root.innerHTML = `${header({ title: "صيد الحروف", back: "games" })}
    <div class="game">
      <div class="progress-dots">${targets.map(() => "<i></i>").join("")}</div>
      <div class="game-prompt"><div id="hunt-av"></div>
        <button class="round-btn big" id="hunt-repeat" aria-label="اسمع مرة تانية">${ICONS.speaker}</button></div>
      <div class="options opt-${nOpt}" id="opts"></div>
    </div>`;
  const av = mountAvatar(root.querySelector("#hunt-av"), { compact: true });
  const optsEl = root.querySelector("#opts");
  const game = root.querySelector(".game");

  const ask = () => {
    const t = targets[q];
    audio.play({ file: `lines/where_letter-${t.id}.mp3`, text: `وين حَرْف ${t.say_name}؟` });
  };
  root.querySelector("#hunt-repeat").addEventListener("click", ask);
  root.querySelector("[data-say-title]").addEventListener("click", ask);

  function show() {
    const t = targets[q];
    game.dataset.target = t.id; game.dataset.question = q;
    root.querySelectorAll(".progress-dots i").forEach((d, i) => d.className = i < q ? "done" : i === q ? "now" : "");
    const others = shuffle(content.letters.filter((l) => l.id !== t.id)).slice(0, nOpt - 1);
    const opts = shuffle([t, ...others]);
    optsEl.innerHTML = opts.map((l) => `<button class="opt" data-id="${l.id}" aria-label="${esc(l.name_ar)}">${esc(l.char)}</button>`).join("");
    let wrongs = 0, locked = false;
    optsEl.querySelectorAll(".opt").forEach((b) => b.addEventListener("click", () => {
      if (locked) return;
      // Durum eşzamanlı güncellenir; hızlı art arda dokunuşlar sayımı bozamaz.
      const firstAttempt = wrongs === 0;
      if (b.dataset.id === t.id) {
        locked = true; b.classList.add("ok"); sfx.correct(); av.praise();
        if (firstAttempt) earned++;
        const saved = firstAttempt ? progress.answer("letter:" + t.id, "letter", { correct: true, game: "letter-hunt", skill: "listening" }) : Promise.resolve();
        timer = setTimeout(() => saved.then(next), 1500);
      } else {
        wrongs++;
        if (firstAttempt) progress.answer("letter:" + t.id, "letter", { correct: false, game: "letter-hunt", skill: "listening" });
        b.classList.remove("no"); void b.offsetWidth; b.classList.add("no"); sfx.gentle();
        audio.play(letterClip.name(content.letters.find((l) => l.id === b.dataset.id)));
        if (wrongs >= 2) optsEl.querySelector(`[data-id="${t.id}"]`).classList.add("hint");
        setTimeout(() => av.encourage(), 900);
      }
    }));
    setTimeout(ask, 250);
  }

  async function next() {
    q++;
    if (q < targets.length) return show();
    if (earned) await progress.addStars(earned);
    await progress.event("game_done", { game: "letter-hunt", score: earned, total: targets.length });
    sfx.win();
    game.dataset.done = "1";
    game.innerHTML = `<div class="celebrate">
      <div id="end-av"></div>
      <div class="earned">${Array.from({ length: Math.max(earned, 1) }, () => ICONS.star).join("")}</div>
      <div class="end-actions">
        <button class="round-btn big" id="again" aria-label="مرة تانية">${ICONS.repeat}</button>
        <button class="round-btn big" id="home" aria-label="البيت">${ICONS.city}</button>
      </div></div>`;
    mountAvatar(game.querySelector("#end-av")).say("round_done");
    setTimeout(() => celebrateRewards().catch((e) => console.warn(e)), 1800);
    game.querySelector("#again").addEventListener("click", () => window.dispatchEvent(new HashChangeEvent("hashchange")));
    game.querySelector("#home").addEventListener("click", () => go("home"));
  }
  show();
  return () => clearTimeout(timer);
}
