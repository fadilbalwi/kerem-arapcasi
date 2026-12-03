// Kerem'in karakteri: ruh hâlleri (happy, cheer, think, wow, sleepy) ve ödülle açılan kıyafetler.
// Yapay zekâ değildir: olaylara bağlı, önceden hazırlanmış cümleleri söyler.
import { audio } from "../core/audio.js";
import { line, content } from "../core/content.js";

// Kıyafet: gömlek rengi ve şapka. Ödül olarak açılır (content/world.json → outfits).
let outfit = { shirt: "#3D8BFF", hat: null };
export function setOutfit(o) { if (o) outfit = { shirt: o.shirt, hat: o.hat }; }
const HATS = {
  cap: '<path d="M22 34c2-16 14-22 28-22s26 6 28 22z" fill="#E5533D"/><path d="M70 32c8 0 16 2 20 6-6 2-14 2-22 0z" fill="#C43D2A"/><circle cx="50" cy="13" r="3" fill="#C43D2A"/>',
  party: '<path d="M38 26L52 -2 64 26z" fill="#FFC23D"/><path d="M42 18l14-4M45 10l10-3" stroke="#FF6B4A" stroke-width="3"/><circle cx="52" cy="-2" r="5" fill="#F25C9A"/>',
  chef: '<path d="M30 30c-10-2-10-18 2-18 2-10 18-12 22-4 6-8 22-4 18 6 10 2 8 16-2 16z" fill="#fff" stroke="#D6E2F5" stroke-width="2"/><rect x="30" y="26" width="40" height="8" rx="3" fill="#fff" stroke="#D6E2F5" stroke-width="2"/>',
  helmet: '<path d="M18 38c0-20 14-30 32-30s32 10 32 30z" fill="#E5533D"/><path d="M14 38h72v6H14z" fill="#C43D2A"/><circle cx="50" cy="22" r="7" fill="#FFC23D"/>',
  astro: '<circle cx="50" cy="52" r="38" fill="rgba(180,215,255,.35)" stroke="#C3CDE0" stroke-width="5"/><circle cx="34" cy="30" r="5" fill="#fff" opacity=".8"/>',
  crown: '<path d="M26 30l4-20 10 12 10-16 10 16 10-12 4 20z" fill="#FFC23D" stroke="#D69A00" stroke-width="2"/><circle cx="50" cy="20" r="3" fill="#E5533D"/>',
  mask: '<path d="M24 50c6-8 16-8 22-2h8c6-6 16-6 22 2-4 6-14 8-22 2h-8c-8 6-18 4-22-2z" fill="#E5533D"/>',
};

export function avatarSVG(mood = "happy") {
  const mouth = {
    happy: '<path d="M40 70q10 9 20 0" fill="none" stroke="#5B2A1A" stroke-width="4" stroke-linecap="round"/>',
    cheer: '<path d="M38 66q12 18 24 0z" fill="#7A2E1D"/><path d="M43 72q7 5 14 0" fill="#FF8A8A"/>',
    think: '<path d="M43 72h14" stroke="#5B2A1A" stroke-width="4" stroke-linecap="round"/>',
    wow: '<ellipse cx="50" cy="71" rx="6" ry="8" fill="#7A2E1D"/>',
    sleepy: '<path d="M44 71q6 4 12 0" fill="none" stroke="#5B2A1A" stroke-width="4" stroke-linecap="round"/>',
  }[mood] || "";
  return `<svg viewBox="0 -8 100 118" class="avatar-svg" aria-hidden="true">
    <ellipse cx="50" cy="104" rx="26" ry="5" fill="rgba(0,0,0,.12)"/>
    <path d="M22 108c0-18 12-26 28-26s28 8 28 26z" fill="${outfit.shirt}" stroke="rgba(0,0,0,.08)"/>
    <path d="M40 84l10 9 10-9" fill="#fff"/>
    <circle cx="50" cy="52" r="30" fill="#F6C9A0"/>
    <circle cx="20" cy="54" r="6" fill="#F0B88C"/><circle cx="80" cy="54" r="6" fill="#F0B88C"/>
    <path d="M20 46c0-22 14-30 30-30s32 8 30 30c-6-10-16-14-24-14-4 6-14 10-22 8-6 0-10 2-14 6z" fill="#4A2C1D"/>
    ${mood === "sleepy" ? '<path d="M34 55q5 3 10 0M56 55q5 3 10 0" fill="none" stroke="#2B1A12" stroke-width="3" stroke-linecap="round"/>'
      : '<circle cx="39" cy="54" r="4.5" fill="#2B1A12"/><circle cx="61" cy="54" r="4.5" fill="#2B1A12"/><circle cx="40.5" cy="52.5" r="1.4" fill="#fff"/><circle cx="62.5" cy="52.5" r="1.4" fill="#fff"/>'}
    <circle cx="32" cy="64" r="5" fill="#FF9E9E" opacity=".55"/><circle cx="68" cy="64" r="5" fill="#FF9E9E" opacity=".55"/>
    ${mouth}
    ${outfit.hat ? HATS[outfit.hat] || "" : ""}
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
