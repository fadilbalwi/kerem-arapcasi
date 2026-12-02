// Kerem'in karakteri (geçici sürüm). Aşama 5'te Kerem'e özel tasarımla değişecek.
// Yapay zekâ değildir: olaylara bağlı, önceden hazırlanmış cümleleri söyler.
import { audio } from "../core/audio.js";
import { line, content } from "../core/content.js";

export function avatarSVG(mood = "happy") {
  const mouth = {
    happy: '<path d="M40 70q10 9 20 0" fill="none" stroke="#5B2A1A" stroke-width="4" stroke-linecap="round"/>',
    cheer: '<path d="M38 66q12 18 24 0z" fill="#7A2E1D"/><path d="M43 72q7 5 14 0" fill="#FF8A8A"/>',
    think: '<path d="M43 72h14" stroke="#5B2A1A" stroke-width="4" stroke-linecap="round"/>',
  }[mood] || "";
  return `<svg viewBox="0 0 100 110" class="avatar-svg" aria-hidden="true">
    <ellipse cx="50" cy="104" rx="26" ry="5" fill="rgba(0,0,0,.12)"/>
    <path d="M22 108c0-18 12-26 28-26s28 8 28 26z" fill="#3D8BFF"/>
    <path d="M40 84l10 9 10-9" fill="#fff"/>
    <circle cx="50" cy="52" r="30" fill="#F6C9A0"/>
    <circle cx="20" cy="54" r="6" fill="#F0B88C"/><circle cx="80" cy="54" r="6" fill="#F0B88C"/>
    <path d="M20 46c0-22 14-30 30-30s32 8 30 30c-6-10-16-14-24-14-4 6-14 10-22 8-6 0-10 2-14 6z" fill="#4A2C1D"/>
    <circle cx="39" cy="54" r="4.5" fill="#2B1A12"/><circle cx="61" cy="54" r="4.5" fill="#2B1A12"/>
    <circle cx="40.5" cy="52.5" r="1.4" fill="#fff"/><circle cx="62.5" cy="52.5" r="1.4" fill="#fff"/>
    <circle cx="32" cy="64" r="5" fill="#FF9E9E" opacity=".55"/><circle cx="68" cy="64" r="5" fill="#FF9E9E" opacity=".55"/>
    ${mouth}
  </svg>`;
}

/** Avatar bileşeni: kök elemana yerleşir, say() ile konuşur. */
export function mountAvatar(el, { mood = "happy", compact = false } = {}) {
  el.classList.add("avatar"); if (compact) el.classList.add("avatar--compact");
  el.innerHTML = `<div class="avatar-figure">${avatarSVG(mood)}</div><div class="bubble" hidden><span></span></div>`;
  const fig = el.querySelector(".avatar-figure"), bubble = el.querySelector(".bubble");
  let hideT;
  const api = {
    setMood(m) { fig.innerHTML = avatarSVG(m); },
    say(key, vars = {}, mood = "cheer") {
      const l = line(key, vars);
      if (!l.text) return;
      api.setMood(mood);
      bubble.hidden = false; bubble.querySelector("span").textContent = l.text;
      fig.classList.remove("bounce"); void fig.offsetWidth; fig.classList.add("bounce");
      audio.play({ file: l.file, text: l.say });
      clearTimeout(hideT); hideT = setTimeout(() => { bubble.hidden = true; api.setMood("happy"); }, 3200);
    },
    praise() { api.say(pick(content.praise)); },
    encourage() { api.say(pick(content.encourage), {}, "think"); },
  };
  fig.addEventListener("click", () => api.say("lets_play"));
  return api;
}
export const pick = (a) => a[Math.floor(Math.random() * a.length)];
