// رحلتي: 10 seviyelik yol. Mevcut seviyeden ders başlatılır; atlanan seviyeler istenirse çalışılabilir.
import { db } from "../core/db.js";
import { audio } from "../core/audio.js";
import { vocab, wordsOfLevel } from "../core/vocab.js";
import { progress } from "../engines/progress.js";
import { levelStats, dueWords } from "../engines/lesson.js";
import { ICONS } from "../ui/icons.js";
import { mountAvatar } from "../ui/avatar.js";
import { go, header } from "../ui/dom.js";

export async function currentLevel() { return db.get("vocabLevel", 1); }

/** Seviye tamamlandıysa bir sonrakine geçirir (yalnızca mevcut seviye için). */
export async function maybeAdvance(items, now = Date.now()) {
  let lvl = await currentLevel();
  while (lvl < vocab.levels && levelStats(wordsOfLevel(lvl), items, now).done) {
    lvl++; await db.set("vocabLevel", lvl); await progress.event("level_up", { level: lvl });
  }
  return lvl;
}

export async function render(root) {
  const now = Date.now();
  const items = new Map((await progress.itemsByKind("word")).map((i) => [i.id, i]));
  const lvl = await maybeAdvance(items, now);
  const placed = await db.get("placedLevel", 0);
  const due = dueWords(vocab.words, items, now, 99).length;
  root.innerHTML = `${header({ title: "رحلتي" })}
    <div class="journey">
      <div class="journey-top"><div id="j-av"></div>
        ${due ? `<button class="due-chip" id="j-review" aria-label="المراجعة">${ICONS.repeat}<b>${due}</b></button>` : ""}</div>
      <ol class="path">
        ${Array.from({ length: vocab.levels }, (_, i) => i + 1).map((n) => {
          const st = levelStats(wordsOfLevel(n), items, now);
          const state = n === lvl ? "now" : n < lvl ? (n <= placed && st.studied < st.total ? "skipped" : "done") : "locked";
          const pct = Math.round((st.studied / Math.max(st.total, 1)) * 100);
          return `<li class="stone stone-${state}" style="--pct:${pct}">
            <button data-level="${n}" ${state === "locked" ? "disabled" : ""} aria-label="المستوى ${n}">
              <span class="stone-num">${n}</span>
              ${state === "now" ? `<span class="stone-play">${ICONS.play}</span>` : state === "done" ? `<span class="stone-mark">${ICONS.star}</span>` : state === "locked" ? `<span class="stone-mark">${ICONS.lock}</span>` : ""}
            </button></li>`; }).join("")}
      </ol>
    </div>`;
  const av = mountAvatar(root.querySelector("#j-av"));
  const say = () => audio.play({ file: "menu/journey.mp3", text: "رِحْلتي" });
  root.querySelector("[data-say-title]").addEventListener("click", say);
  root.querySelector("#j-review")?.addEventListener("click", () => go("review"));
  root.querySelectorAll("[data-level]").forEach((b) => b.addEventListener("click", () => go("lesson-" + b.dataset.level)));
  if (!vocab.loaded) av.say("soon", {}, "think");
}
