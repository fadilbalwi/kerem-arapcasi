// Açılış: tek büyük "oyna" düğmesi. iPhone'da sesin çalışması için ilk dokunuş gereklidir.
import { mountAvatar } from "../ui/avatar.js";
import { ICONS } from "../ui/icons.js";
import { CONFIG } from "../config.js";
import { esc } from "../ui/dom.js";

export function render(root, { onStart }) {
  root.innerHTML = `<div class="splash">
    <div class="splash-avatar" id="sp-av"></div>
    <p class="splash-title">${esc("أهلا يا " + CONFIG.childNameAr)}</p>
    <button class="play-btn" id="sp-start" aria-label="يلا نلعب">${ICONS.play}</button>
  </div>`;
  const av = mountAvatar(root.querySelector("#sp-av"));
  root.querySelector("#sp-start").addEventListener("click", () => {
    av.say("welcome");
    setTimeout(onStart, 900);
  }, { once: true });
}
