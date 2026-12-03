// عيلتي: ailenin fotoğrafları (ebeveyn panelinden eklenir). Dokununca "هاد بابا" der.
// Oyunlar: "وين بابا؟" (fotoğrafı bul) ve aile hafıza kartları.
import { audio } from "../core/audio.js";
import { family } from "../core/family.js";
import { makeContext, finishGame, shuffle } from "../games/engine.js";
import * as Boards from "../games/boards.js";
import { runQuiz, celebrate } from "../ui/quiz.js";
import { mountAvatar } from "../ui/avatar.js";
import { esc, go, header } from "../ui/dom.js";

const callClip = (m, pre = "") => ({ file: null, text: pre + m.call });

export async function render(root, { arg }) {
  const members = await family.list();
  if (arg === "find" && members.length >= 2) return find(root, members);
  if (arg === "memory" && members.length >= 2) return memory(root, members);
  root.innerHTML = `${header({ title: "عيلتي" })}
    <div class="fam">${members.length ? `<div class="fam-grid">${members.map((m) => `<button class="fam-card" data-id="${esc(m.id)}" aria-label="${esc(m.call)}">
        <img src="${esc(m.photo)}" alt=""><span>${esc(m.call)}</span></button>`).join("")}</div>` : `<div class="empty-state"><div id="f-av"></div></div>`}
      ${members.length >= 2 ? `<div class="fam-games">
        <button class="game-card" id="f-find" style="--tile:#E5533D"><span class="game-emoji">🔍</span><span class="menu-label">وين…؟</span></button>
        <button class="game-card" id="f-mem" style="--tile:#F25C9A"><span class="game-emoji">🃏</span><span class="menu-label">لعبة الذاكرة</span></button></div>` : ""}
    </div>`;
  root.querySelector("[data-say-title]").addEventListener("click", () => audio.play({ file: "menu/family.mp3", text: "عيلْتي" }));
  if (!members.length) {
    const av = mountAvatar(root.querySelector("#f-av"));
    setTimeout(() => av.say("family_empty"), 300);
  }
  root.querySelectorAll(".fam-card").forEach((b) => b.addEventListener("click", () => {
    const m = members.find((x) => x.id === b.dataset.id);
    audio.play(callClip(m, "هاد ")); b.classList.remove("pressed"); void b.offsetWidth; b.classList.add("pressed");
  }));
  root.querySelector("#f-find")?.addEventListener("click", () => go("family-find"));
  root.querySelector("#f-mem")?.addEventListener("click", () => go("family-memory"));
}

async function find(root, members) {
  const ctx = await makeContext("family-find");
  root.innerHTML = `${header({ title: "وين…؟", back: "family" })}<div class="play" data-game="family-find"></div>`;
  const box = root.querySelector(".play");
  const n = Math.min(ctx.nOpt, members.length);
  const order = shuffle([...members, ...members]).slice(0, Math.min(6, members.length * 2));
  const qs = order.map((m) => ({ id: "family", kind: "family", record: false, answer: m.id, ask: callClip(m, "وين "),
    options: [m, ...shuffle(members.filter((x) => x.id !== m.id)).slice(0, n - 1)].map((x) => ({ key: x.id, pic: x.photo, label: x.call, clip: callClip(x, "هاد "), style: "img" })) }));
  return runQuiz(box, qs, { game: "family-find", skill: "vocabulary", onDone: async (r) => {
    await finishGame("family-find", r);
    celebrate(box, { stars: r.score, onAgain: () => window.dispatchEvent(new HashChangeEvent("hashchange")), onHome: () => go("family") });
  } });
}

async function memory(root, members) {
  const ctx = await makeContext("family-memory");
  root.innerHTML = `${header({ title: "لعبة الذاكرة", back: "family" })}<div class="play" data-game="family-memory"></div>`;
  const box = root.querySelector(".play");
  const items = shuffle(members).slice(0, 6).map((m) => ({ id: m.id, img: m.photo, clip: callClip(m) }));
  return Boards.memory(box, ctx, { items, onDone: async (r) => {
    await finishGame("family-memory", r);
    celebrate(box, { stars: r.score, onAgain: () => window.dispatchEvent(new HashChangeEvent("hashchange")), onHome: () => go("family") });
  } });
}
