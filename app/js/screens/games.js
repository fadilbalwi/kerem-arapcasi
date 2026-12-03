// ألعابي: 20 oyun. Liste content/games.json'dan gelir; ebeveynin kapattığı oyunlar gösterilmez.
import { content } from "../core/content.js";
import { audio } from "../core/audio.js";
import { db } from "../core/db.js";
import { go, header, esc } from "../ui/dom.js";

export async function render(root) {
  const menu = content.menu.find((m) => m.id === "games");
  const off = new Set(await db.get("disabledGames", []));
  const list = content.games.filter((g) => !off.has(g.id));
  root.innerHTML = `${header({ title: menu.label })}
    <div class="game-list">
      ${list.map((g) => `<button class="game-card" data-id="${esc(g.id)}" style="--tile:${esc(g.color)}" aria-label="${esc(g.label)}">
        <span class="game-emoji" aria-hidden="true">${esc(g.emoji)}</span><span class="menu-label">${esc(g.label)}</span></button>`).join("")}
    </div>`;
  root.querySelector("[data-say-title]").addEventListener("click", () => audio.play({ file: "menu/games.mp3", text: menu.say }));
  root.querySelectorAll(".game-card").forEach((b) => b.addEventListener("click", () => {
    const g = content.games.find((x) => x.id === b.dataset.id);
    audio.play({ file: `games/${g.id}.mp3`, text: g.say });
    setTimeout(() => go(g.mech === "route" ? g.route : "play-" + g.id), 500);
  }));
}
