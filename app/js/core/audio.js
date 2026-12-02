// Audio Manager: önce paketlenmiş ses dosyası, yoksa cihazın Arapça sesi, o da yoksa sessiz devam.
// Eksik dosyalar kaydedilir ve ebeveyn panelinde raporlanır. Uygulama asla ses yüzünden çökmez.
import { settings } from "./settings.js";

let available = new Set();      // content/audio-index.json içindeki mevcut dosyalar
const missing = new Map();      // dosya yolu -> metin
let current = null;
let arVoice = null;

function pickVoice() {
  if (!("speechSynthesis" in window)) return;
  const voices = speechSynthesis.getVoices();
  arVoice = voices.find((v) => /^ar/i.test(v.lang) && /premium|enhanced|natural|neural/i.test(v.name))
    || voices.find((v) => /^ar[-_]SY/i.test(v.lang))
    || voices.find((v) => /^ar/i.test(v.lang)) || null;
}

export const audio = {
  async init() {
    try {
      const r = await fetch("content/audio-index.json", { cache: "no-cache" });
      if (r.ok) available = new Set((await r.json()).files || []);
    } catch {}
    if ("speechSynthesis" in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  },
  /** clip: { file: "letters/L02-name.mp3", text: "بَاءْ" }  opts: { slow } */
  play(clip, { slow = false } = {}) {
    this.stop();
    const rate = (settings.get().voiceRate || 1) * (slow ? 0.7 : 1);
    if (clip.file && available.has(clip.file)) {
      const el = new Audio("assets/audio/" + clip.file);
      el.playbackRate = rate;
      el.preservesPitch = true; el.webkitPreservesPitch = true;
      current = el;
      return el.play().then(() => "file").catch(() => this.speak(clip.text, rate));
    }
    if (clip.file) missing.set(clip.file, clip.text || "");
    return Promise.resolve(this.speak(clip.text, rate));
  },
  speak(text, rate = 1) {
    if (!text || !arVoice) return "none";
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.voice = arVoice; u.lang = arVoice.lang; u.rate = 0.8 * rate;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
      return "device";
    } catch { return "none"; }
  },
  stop() {
    if (current) { try { current.pause(); } catch {} current = null; }
    try { if ("speechSynthesis" in window) speechSynthesis.cancel(); } catch {}
  },
  hasDeviceVoice: () => !!arVoice,
  deviceVoiceName: () => (arVoice ? `${arVoice.name} (${arVoice.lang})` : null),
  missing: () => [...missing.entries()],
  availableCount: () => available.size,
};
