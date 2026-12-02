import { content } from "../core/content.js";
import { audio } from "../core/audio.js";
import { ICONS } from "../ui/icons.js";
import { go, header } from "../ui/dom.js";

// Aşama 2'de açık oyunlar. Aşama 4'te ortak oyun motoruyla 20 oyuna çıkacak.
const GAMES = [
  { id: "hunt", label: "صيد الحروف", say: "صَيْد الحُروف", icon: "target", color: "#F2A516" },
  { id: "trace", label: "ارسم الحرف", say: "ارْسُم الحَرْف", icon: "pencil", color: "#8C5CF2" },
];

export function render(root) {
  const menu = content.menu.find((m) => m.id === "games");
  root.innerHTML = `${header({ title: menu.label })}
    <div class="game-list">
      ${GAMES.map((g) => `<button class="game-card" data-id="${g.id}" style="--tile:${g.color}">
        <span class="menu-icon">${ICONS[g.icon]}</span><span class="menu-label">${g.label}</span></button>`).join("")}
    </div>`;
  root.querySelector("[data-say-title]").addEventListener("click", () => audio.play({ file: "menu/games.mp3", text: menu.say }));
  root.querySelectorAll(".game-card").forEach((b) => b.addEventListener("click", () => {
    const g = GAMES.find((x) => x.id === b.dataset.id);
    audio.play({ file: `games/${g.id}.mp3`, text: g.say });
    setTimeout(() => go(g.id), 500);
  }));
}
