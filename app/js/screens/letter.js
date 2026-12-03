import { content, letterClip, letterForms, letterHarakat } from "../core/content.js";
import { audio } from "../core/audio.js";
import { db } from "../core/db.js";
import { progress } from "../engines/progress.js";
import { ICONS } from "../ui/icons.js";
import { esc, go, header } from "../ui/dom.js";

export async function render(root, { arg }) {
  const idx = Math.max(0, content.letters.findIndex((l) => l.id === arg));
  const l = content.letters[idx];
  const prev = content.letters[(idx + 27) % 28], next = content.letters[(idx + 1) % 28];
  const word = esc(l.word.ar).replace(esc(l.char), `<b>${esc(l.char)}</b>`);
  root.innerHTML = `${header({ title: l.name_ar, back: "letters" })}
    <div class="letter-page" style="--hue:${(l.index * 37) % 360}">
      <button class="big-letter" id="lp-name" aria-label="${esc(l.name_ar)}">${esc(l.char)}</button>
      <div class="sound-row">
        <button class="round-btn" id="lp-say" aria-label="اسم الحرف">${ICONS.speaker}</button>
        <button class="round-btn" id="lp-slow" aria-label="على مهل">${ICONS.turtle}</button>
        <button class="round-btn sound-chip" id="lp-sound" aria-label="صوت الحرف">${esc(l.sound)}</button>
      </div>
      <div class="forms" aria-label="أشكال الحرف">
        ${letterForms(l).map((f) => `<div class="form-box ${f.ok ? "" : "is-off"}"><span class="form-char">${f.ok ? esc(f.text) : "—"}</span><span class="form-label">${esc(f.label)}</span></div>`).join("")}
      </div>
      <div class="harakat" aria-label="الحركات">
        ${letterHarakat(l).map((h, i) => `<button class="haraka" data-h="${i}" aria-label="${esc(h.label)}"><span class="haraka-char">${esc(h.text)}</span><span class="form-label">${esc(h.label)}</span></button>`).join("")}
      </div>
      <button class="word-card" id="lp-word" aria-label="${esc(l.word.ar)}">
        <span class="word-pic" aria-hidden="true">${esc(l.word.emoji)}</span>
        <span class="word-ar">${word}</span>
        <span class="word-spk">${ICONS.speaker}</span>
      </button>
      <div class="nav-row">
        <button class="nav-btn" id="lp-prev" aria-label="${esc(prev.name_ar)}">${ICONS.back}<span>${esc(prev.char)}</span></button>
        <button class="nav-btn" id="lp-next" aria-label="${esc(next.name_ar)}"><span>${esc(next.char)}</span>${ICONS.next}</button>
      </div>
    </div>`;
  const say = () => audio.play(letterClip.name(l));
  root.querySelector("[data-say-title]").addEventListener("click", say);
  root.querySelector("#lp-name").addEventListener("click", say);
  root.querySelector("#lp-say").addEventListener("click", say);
  root.querySelector("#lp-slow").addEventListener("click", () => audio.play(letterClip.name(l), { slow: true }));
  root.querySelector("#lp-sound").addEventListener("click", () => audio.play(letterClip.sound(l)));
  root.querySelector("#lp-word").addEventListener("click", () => audio.play(letterClip.word(l)));
  const hs = letterHarakat(l);
  root.querySelectorAll(".haraka").forEach((b) => b.addEventListener("click", () => audio.play(hs[+b.dataset.h].clip)));
  root.querySelector("#lp-prev").addEventListener("click", () => go("letter-" + prev.id));
  root.querySelector("#lp-next").addEventListener("click", () => go("letter-" + next.id));
  say();
  await db.set("lastLetter", l.id);
  await progress.seen("letter:" + l.id, "letter");
}
