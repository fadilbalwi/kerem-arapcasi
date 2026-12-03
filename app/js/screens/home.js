import { content } from "../core/content.js";
import { audio } from "../core/audio.js";
import { sfx } from "../core/sfx.js";
import { db } from "../core/db.js";
import { progress } from "../engines/progress.js";
import { ICONS } from "../ui/icons.js";
import { mountAvatar } from "../ui/avatar.js";
import { esc, go } from "../ui/dom.js";

export async function render(root) {
  const stars = await progress.stars();
  const lastId = await db.get("lastLetter", null);
  const last = content.letters.find((l) => l.id === lastId);
  root.innerHTML = `<div class="home">
    <section class="home-top">
      <div id="home-av"></div>
      <div class="star-chip" aria-label="نجومي">${ICONS.star}<b>${stars}</b></div>
    </section>
    ${last ? `<button class="continue-card" id="continue" aria-label="كمّل">
        <span class="continue-letter">${esc(last.char)}</span>
        <span class="continue-text">كمّل</span>
        <span class="continue-play">${ICONS.play}</span>
      </button>` : ""}
    <nav class="menu-grid" aria-label="القائمة">
      ${content.menu.map((m) => `
        <button class="menu-tile ${m.status === "active" ? "" : "is-soon"}" data-id="${esc(m.id)}" style="--tile:${esc(m.color)}">
          <span class="menu-icon">${ICONS[m.icon] || ""}</span>
          <span class="menu-label">${esc(m.label)}</span>
          ${m.status === "active" ? "" : `<span class="soon-badge">${ICONS.lock}</span>`}
        </button>`).join("")}
    </nav>
    <div class="home-foot">
      <button class="parent-gear" id="gear" aria-label="لوحة الأهل">${ICONS.gear}<svg class="ring" viewBox="0 0 40 40"><circle cx="20" cy="20" r="17"/></svg></button>
    </div>
  </div>`;
  const night = new Date().getHours() >= 20 || new Date().getHours() < 6;
  const av = mountAvatar(root.querySelector("#home-av"), { mood: night ? "sleepy" : "happy" });

  root.querySelectorAll(".menu-tile").forEach((b) => b.addEventListener("click", () => {
    const m = content.menu.find((x) => x.id === b.dataset.id);
    sfx.tap();
    b.classList.remove("pressed"); void b.offsetWidth; b.classList.add("pressed");
    if (m.status === "active") {
      audio.play({ file: `menu/${m.id}.mp3`, text: m.say });
      setTimeout(() => go(m.route), 600);
    } else {
      av.say("soon", {}, "think");
    }
  }));
  root.querySelector("#continue")?.addEventListener("click", () => go("letter-" + last.id));

  // Ebeveyn girişi: çocukların yanlışlıkla açmaması için 1,5 sn basılı tutma.
  const gear = root.querySelector("#gear");
  let timer = null;
  const start = (e) => { e.preventDefault(); gear.classList.add("holding"); timer = setTimeout(() => { gear.classList.remove("holding"); go("parent"); }, 1500); };
  const cancel = () => { clearTimeout(timer); gear.classList.remove("holding"); };
  gear.addEventListener("pointerdown", start);
  ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => gear.addEventListener(ev, cancel));
  gear.addEventListener("contextmenu", (e) => e.preventDefault());
}
