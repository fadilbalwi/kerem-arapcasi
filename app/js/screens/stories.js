// قصصي: 50 hikâye (seviyeye göre). Sahne sahne okunur; sonunda 2-3 resimli soru.
// Ses: assets/audio/stories/<id>-<sahne>.mp3 varsa o, yoksa cihazın Arapça sesi.
import { audio } from "../core/audio.js";
import { db } from "../core/db.js";
import { sfx } from "../core/sfx.js";
import { library, loadLibrary } from "../core/library.js";
import { progress } from "../engines/progress.js";
import { runQuiz, celebrate } from "../ui/quiz.js";
import { ICONS } from "../ui/icons.js";
import { esc, go, header } from "../ui/dom.js";

const sceneClip = (s, i) => ({ file: `stories/${s.id}-${i + 1}.mp3`, text: s.scenes[i].text });

export async function render(root, { arg }) {
  await loadLibrary();
  const story = library.stories.find((s) => s.id === arg);
  if (story) return reader(root, story);
  const heard = new Set((await db.allEvents()).filter((e) => e.type === "story_done").map((e) => e.id));
  root.innerHTML = `${header({ title: "قصصي" })}
    <div class="shelf">${library.stories.map((s) => `<button class="book ${heard.has(s.id) ? "is-heard" : ""}" data-id="${esc(s.id)}" aria-label="${esc(s.title)}" style="--hue:${(parseInt(s.id.slice(1)) * 47) % 360}">
      <span class="book-cover" aria-hidden="true">${esc(s.cover)}</span><span class="book-title">${esc(s.title)}</span>
      ${heard.has(s.id) ? `<span class="book-done">${ICONS.star}</span>` : ""}</button>`).join("")}</div>`;
  root.querySelector("[data-say-title]").addEventListener("click", () => audio.play({ file: "menu/stories.mp3", text: "قِصَصي" }));
  root.querySelectorAll(".book").forEach((b) => b.addEventListener("click", () => {
    const s = library.stories.find((x) => x.id === b.dataset.id);
    audio.play({ file: `stories/${s.id}-title.mp3`, text: s.title });
    setTimeout(() => go("stories-" + s.id), 600);
  }));
}

function reader(root, s) {
  let i = 0, stop = null, alive = true, auto = false;
  root.innerHTML = `${header({ title: s.title, back: "stories" })}<div class="reader" data-story="${esc(s.id)}"></div>`;
  const box = root.querySelector(".reader");
  root.querySelector("[data-say-title]").addEventListener("click", () => audio.play({ file: `stories/${s.id}-title.mp3`, text: s.title }));

  async function readScene() {
    await audio.playWait(sceneClip(s, i));
    if (alive && auto && box.dataset.scene === String(i)) next();
  }
  function scene() {
    box.dataset.scene = i; box.dataset.phase = "scenes";
    box.innerHTML = `<div class="progress-dots">${s.scenes.map((_, k) => `<i class="${k < i ? "done" : k === i ? "now" : ""}"></i>`).join("")}</div>
      <div class="scene-pic" aria-hidden="true">${esc(s.scenes[i].pic)}</div>
      <button class="scene-text" id="st-text">${esc(s.scenes[i].text)}</button>
      <div class="sound-row">
        <button class="round-btn" id="st-prev" aria-label="رجوع" ${i === 0 ? "disabled" : ""}>${ICONS.back}</button>
        <button class="round-btn ${auto ? "ok" : ""}" id="st-auto" aria-label="اقرالي لحالك">${ICONS.play}</button>
        <button class="round-btn big primary" id="st-next" aria-label="التالي">${ICONS.next}</button>
      </div>`;
    box.querySelector("#st-text").addEventListener("click", () => audio.play(sceneClip(s, i)));
    box.querySelector("#st-prev").addEventListener("click", () => { if (i > 0) { i--; scene(); } });
    box.querySelector("#st-next").addEventListener("click", () => { sfx.tap(); next(); });
    box.querySelector("#st-auto").addEventListener("click", (e) => { auto = !auto; e.currentTarget.classList.toggle("ok", auto); if (auto) readScene(); });
    readScene();
  }
  function next() { audio.stop(); i++; i < s.scenes.length ? scene() : questions(); }
  function questions() {
    box.dataset.phase = "quiz";
    const qs = s.questions.map((q, k) => ({ id: `story:${s.id}`, kind: "story", record: false, answer: String(q.answer),
      ask: { file: `stories/${s.id}-q${k + 1}.mp3`, text: q.q }, show: `<div class="q-text">${esc(q.q)}</div>`,
      options: q.options.map((o, j) => ({ key: String(j), pic: o.pic, label: o.ar, clip: { file: `stories/${s.id}-q${k + 1}-o${j + 1}.mp3`, text: o.ar } })) }));
    stop = runQuiz(box, qs, { game: "story", skill: "comprehension", onDone: async ({ score, total }) => {
      if (score) await progress.addStars(score);
      await progress.event("story_done", { id: s.id, score, total });
      celebrate(box, { stars: score, line: "bravo", onAgain: () => { i = 0; scene(); }, onHome: () => go("stories") });
    } });
  }
  scene();
  return () => { alive = false; stop?.(); };
}
