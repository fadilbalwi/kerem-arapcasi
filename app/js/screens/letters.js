import { content } from "../core/content.js";
import { audio } from "../core/audio.js";
import { progress } from "../engines/progress.js";
import { statusOf } from "../engines/srs.js";
import { ICONS } from "../ui/icons.js";
import { esc, go, header } from "../ui/dom.js";

export async function render(root) {
  const items = new Map((await progress.itemsByKind("letter")).map((i) => [i.id, i]));
  const now = Date.now();
  const menu = content.menu.find((m) => m.id === "letters");
  root.innerHTML = `${header({ title: menu.label })}
    <div class="letter-grid">
      ${content.letters.map((l) => {
        const st = statusOf(items.get("letter:" + l.id), now);
        return `<button class="letter-tile st-${st}" data-id="${l.id}" style="--hue:${(l.index * 37) % 360}" aria-label="${esc(l.name_ar)}">
          <span class="lt-char">${esc(l.char)}</span>
          ${st !== "unseen" ? `<span class="lt-star">${ICONS.star}</span>` : ""}
        </button>`;
      }).join("")}
    </div>`;
  root.querySelector("[data-say-title]").addEventListener("click", () => audio.play({ file: "menu/letters.mp3", text: menu.say }));
  root.querySelectorAll(".letter-tile").forEach((b) => b.addEventListener("click", () => go("letter-" + b.dataset.id)));
}
