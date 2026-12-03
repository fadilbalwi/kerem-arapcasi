// مدينتي: her kategori bir yapı. Kategoride kelime öğrendikçe yapı inşaattan büyük binaya dönüşür.
import { audio } from "../core/audio.js";
import { vocab } from "../core/vocab.js";
import { world, currentRewards, catTotals } from "../core/world.js";
import { mountAvatar } from "../ui/avatar.js";
import { esc, go, header } from "../ui/dom.js";

export async function render(root) {
  const { stats, earned } = await currentRewards();
  const totals = catTotals();
  const built = Object.values(earned.buildings).filter((x) => x > 0).length;
  root.innerHTML = `${header({ title: "مدينتي" })}
    <div class="city">
      <div class="city-top"><div id="c-av"></div><div class="city-count" aria-label="البنايات">🏗️ <b>${built}</b>/${world.buildings.length}</div></div>
      <div class="city-grid">${world.buildings.map((b) => {
        const st = earned.buildings[b.cat] || 0, cat = vocab.catById.get(b.cat);
        const pct = Math.round(((stats.learnedIn[b.cat] || 0) / Math.max(totals[b.cat] || 1, 1)) * 100);
        return `<button class="lot stage-${st}" data-cat="${esc(b.cat)}" style="--tile:${esc(cat?.color || "#3D8BFF")};--pct:${pct}" aria-label="${esc(b.ar)}">
          <span class="lot-pic" aria-hidden="true">${st === 0 ? "🚧" : esc(b.emoji)}</span>
          ${st === 3 ? '<span class="lot-flag" aria-hidden="true">🚩</span>' : ""}
          <span class="lot-name">${esc(b.ar)}</span>
          <span class="lot-stars" aria-hidden="true">${[1, 2, 3].map((k) => `<i class="${k <= st ? "on" : ""}"></i>`).join("")}</span>
        </button>`; }).join("")}</div>
    </div>`;
  const av = mountAvatar(root.querySelector("#c-av"), { compact: true });
  root.querySelector("[data-say-title]").addEventListener("click", () => audio.play({ file: "menu/city.mp3", text: "مَدينتي" }));
  let last = null;
  root.querySelectorAll(".lot").forEach((el) => el.addEventListener("click", () => {
    const b = world.buildings.find((x) => x.cat === el.dataset.cat);
    // İlk dokunuş: yapının adı; ikinci dokunuş: o kategorinin kelimeleri.
    if (last === b.cat) return go("words-" + b.cat);
    last = b.cat;
    audio.play({ file: `city/${b.cat}.mp3`, text: b.ar });
    el.classList.remove("pressed"); void el.offsetWidth; el.classList.add("pressed");
  }));
  if (!built) setTimeout(() => av.say("lets_play"), 400);
}
