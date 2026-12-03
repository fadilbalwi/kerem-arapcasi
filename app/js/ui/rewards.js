// Yeni kazanılan ödüllerin kutlaması: kupa → rozet → şehir yapısı → kıyafet sırasıyla gösterilir.
import { audio } from "../core/audio.js";
import { sfx } from "../core/sfx.js";
import { line } from "../core/content.js";
import { vocab } from "../core/vocab.js";
import { world, checkNew } from "../core/world.js";
import { avatarSVG, setOutfit } from "./avatar.js";
import { esc } from "./dom.js";
import { ICONS } from "./icons.js";

export function rewardCards(d) {
  const cards = [];
  d.trophies.forEach((n) => { const t = world.trophies.find((x) => x.level === n); cards.push({ kind: "trophy", pic: "🏆", name: t.ar, line: "new_trophy", file: `trophies/${n}.mp3` }); });
  d.badges.forEach((id) => { const b = world.badges.find((x) => x.id === id); cards.push({ kind: "badge", pic: b.emoji, name: b.ar, line: "new_badge", file: `badges/${id}.mp3` }); });
  d.buildings.forEach((cat) => { const b = world.buildings.find((x) => x.cat === cat); if (b) cards.push({ kind: "building", pic: b.emoji, name: b.ar, line: "new_building", file: `city/${cat}.mp3` }); });
  d.outfits.filter((id) => id !== "blue").forEach((id) => { const o = world.outfits.find((x) => x.id === id); cards.push({ kind: "outfit", outfit: o, name: o.ar, line: "new_outfit", file: `outfits/${id}.mp3` }); });
  return cards;
}

/** Kazanımları kontrol eder; yeni bir şey varsa kutlama katmanını açar. */
export async function celebrateRewards() {
  if (!vocab.loaded && !world.badges.length) return [];
  const d = await checkNew();
  const cards = rewardCards(d);
  if (cards.length) show(cards);
  return cards;
}

function show(cards) {
  let i = 0;
  const ov = document.createElement("div");
  ov.className = "reward-overlay"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true");
  document.body.appendChild(ov);
  const render = () => {
    const c = cards[i];
    let pic;
    if (c.kind === "outfit") { setOutfit(c.outfit); pic = `<div class="reward-avatar">${avatarSVG("cheer")}</div>`; }
    else pic = `<div class="reward-pic">${esc(c.pic)}</div>`;
    ov.dataset.kind = c.kind;
    ov.innerHTML = `<div class="confetti" aria-hidden="true">${Array.from({ length: 24 }, (_, k) => `<i style="--k:${k}"></i>`).join("")}</div>
      <div class="reward-card">${pic}<div class="reward-name">${esc(c.name)}</div>
      ${cards.length > 1 ? `<div class="reward-count" dir="ltr">${i + 1} / ${cards.length}</div>` : ""}
      <button class="round-btn big primary reward-ok" aria-label="تمام">${ICONS.next}</button></div>`;
    sfx.win();
    const l = line(c.line);
    audio.play([{ file: l.file, text: l.say }, { file: c.file, text: c.name }]); // cümle + ödülün adı, ayrı kayıtlar
    ov.querySelector(".reward-ok").addEventListener("click", () => { i++; if (i < cards.length) render(); else { ov.remove(); audio.stop(); } });
  };
  render();
}
