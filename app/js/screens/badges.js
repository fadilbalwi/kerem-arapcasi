// إنجازاتي: kıyafetler, 10 kupa (seviye başına) ve 40 rozet. Kazanılmayanlar soluk görünür.
import { audio } from "../core/audio.js";
import { db } from "../core/db.js";
import { sfx } from "../core/sfx.js";
import { world, currentRewards } from "../core/world.js";
import { avatarSVG, setOutfit, mountAvatar } from "../ui/avatar.js";
import { ICONS } from "../ui/icons.js";
import { esc, header } from "../ui/dom.js";

export async function render(root) {
  const { stats, earned } = await currentRewards();
  const cur = await db.get("outfit", "blue");
  const has = (id) => earned.outfits.includes(id);
  const nb = earned.badges.length, nt = earned.trophies.length;
  root.innerHTML = `${header({ title: "إنجازاتي" })}
    <div class="achieve">
      <section class="ach-me"><div id="a-av"></div>
        <div class="ach-sum"><span>${ICONS.star}<b>${stats.stars}</b></span><span>🏆 <b>${nt}</b></span><span>🎖️ <b>${nb}</b></span></div></section>
      <h2 class="ach-h">تيابي</h2>
      <div class="outfits">${world.outfits.map((o) => { setOutfit(o); const svg = avatarSVG("happy");
        return `<button class="outfit ${has(o.id) ? "" : "locked"} ${o.id === cur ? "on" : ""}" data-id="${o.id}" aria-label="${esc(o.ar)}" ${has(o.id) ? "" : "aria-disabled=\"true\""}>
          ${svg}${has(o.id) ? "" : `<span class="need">${ICONS.star}${o.stars}</span>`}</button>`; }).join("")}</div>
      <h2 class="ach-h">الكاسات</h2>
      <div class="trophies">${world.trophies.map((t) => `<button class="trophy ${earned.trophies.includes(t.level) ? "on" : ""}" data-say="${esc(t.ar)}" data-file="trophies/${t.level}.mp3" aria-label="${esc(t.ar)}"><span>🏆</span><b>${t.level}</b></button>`).join("")}</div>
      <h2 class="ach-h">الأوسمة</h2>
      <div class="badges">${world.badges.map((b) => `<button class="badge ${earned.badges.includes(b.id) ? "on" : ""}" data-say="${esc(b.ar)}" data-file="badges/${esc(b.id)}.mp3" aria-label="${esc(b.ar)}"><span>${esc(b.emoji)}</span><small>${esc(b.ar)}</small></button>`).join("")}</div>
    </div>`;
  setOutfit(world.outfits.find((o) => o.id === cur));
  const av = mountAvatar(root.querySelector("#a-av"));
  root.querySelector("[data-say-title]").addEventListener("click", () => audio.play({ file: "menu/badges.mp3", text: "إنْجازاتي" }));
  root.querySelectorAll("[data-say]").forEach((b) => b.addEventListener("click", () => audio.play({ file: b.dataset.file, text: b.dataset.say })));
  root.querySelectorAll(".outfit").forEach((b) => b.addEventListener("click", async () => {
    const o = world.outfits.find((x) => x.id === b.dataset.id);
    if (!has(o.id)) { sfx.gentle(); av.say("try_again", {}, "think"); return; }
    sfx.tap(); await db.set("outfit", o.id); setOutfit(o);
    root.querySelectorAll(".outfit").forEach((x) => x.classList.toggle("on", x === b));
    av.setMood("cheer"); av.say("great");
  }));
}
