// Harfi parmakla çizme (isteğe bağlı eğlence; zorunlu el yazısı eğitimi değildir).
import { content, letterClip } from "../core/content.js";
import { audio } from "../core/audio.js";
import { sfx } from "../core/sfx.js";
import { progress } from "../engines/progress.js";
import { mountAvatar } from "../ui/avatar.js";
import { ICONS } from "../ui/icons.js";
import { esc, header } from "../ui/dom.js";
import { celebrateRewards } from "../ui/rewards.js";

const CHALK = ["#FFFFFF", "#FFC23D", "#FF8A70", "#6FE3A8", "#8FBAFF"];

export function render(root) {
  let cur = 0, color = CHALK[0], inked = 0, drawing = false, last = null;
  root.innerHTML = `${header({ title: "ارسم الحرف", back: "games" })}
    <div class="trace">
      <div class="slate" id="slate"><div class="slate-guide" id="guide"></div><canvas id="cv"></canvas></div>
      <div class="trace-tools">
        <div class="chalks">${CHALK.map((c, i) => `<button class="chalk" style="background:${c}" data-i="${i}" aria-label="لون ${i + 1}" aria-pressed="${i === 0}"></button>`).join("")}</div>
        <button class="round-btn" id="tr-clear" aria-label="امسح">${ICONS.repeat}</button>
        <button class="round-btn ok" id="tr-done" aria-label="خلصت">${ICONS.star}</button>
      </div>
      <div class="letter-strip">${content.letters.map((l, i) => `<button class="strip-l" data-i="${i}" aria-pressed="${i === 0}">${esc(l.char)}</button>`).join("")}</div>
      <div id="tr-av"></div>
    </div>`;
  const av = mountAvatar(root.querySelector("#tr-av"), { compact: true });
  const cv = root.querySelector("#cv"), ctx = cv.getContext("2d"), guide = root.querySelector("#guide");
  const size = () => {
    const r = cv.getBoundingClientRect(), d = devicePixelRatio || 1;
    if (!r.width) return;
    cv.width = r.width * d; cv.height = r.height * d; ctx.setTransform(d, 0, 0, d, 0, 0); ctx.lineCap = ctx.lineJoin = "round"; inked = 0;
  };
  const choose = (i) => {
    cur = i; guide.textContent = content.letters[i].char; size();
    root.querySelectorAll(".strip-l").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.i === i));
    audio.play(letterClip.name(content.letters[i]));
  };
  const pos = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  cv.addEventListener("pointerdown", (e) => { drawing = true; last = pos(e); cv.setPointerCapture(e.pointerId); });
  cv.addEventListener("pointermove", (e) => {
    if (!drawing) return; const p = pos(e);
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(10, cv.getBoundingClientRect().width / 28);
    ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    inked += Math.hypot(p.x - last.x, p.y - last.y); last = p;
  });
  ["pointerup", "pointercancel"].forEach((ev) => cv.addEventListener(ev, () => (drawing = false)));
  root.querySelectorAll(".chalk").forEach((b) => b.addEventListener("click", () => {
    color = CHALK[+b.dataset.i]; root.querySelectorAll(".chalk").forEach((x) => x.setAttribute("aria-pressed", x === b));
  }));
  root.querySelectorAll(".strip-l").forEach((b) => b.addEventListener("click", () => choose(+b.dataset.i)));
  root.querySelector("#tr-clear").addEventListener("click", size);
  root.querySelector("#tr-done").addEventListener("click", () => {
    if (inked < 80) { sfx.gentle(); av.say("draw_letter", { letter: content.letters[cur].say_name, letterId: content.letters[cur].id }, "think"); return; }
    sfx.correct(); av.praise(); progress.event("trace", { id: "letter:" + content.letters[cur].id }).then(() => setTimeout(() => celebrateRewards().catch(() => {}), 1700));
    setTimeout(() => choose((cur + 1) % 28), 1600);
  });
  const onResize = () => size();
  addEventListener("resize", onResize);
  requestAnimationFrame(() => choose(0));
  return () => removeEventListener("resize", onResize);
}
