// Audio Manager: önce paketlenmiş ses dosyası, yoksa cihazın Arapça sesi, o da yoksa sessiz devam.
// Eksik dosyalar kaydedilir ve ebeveyn panelinde raporlanır. Uygulama asla ses yüzünden çökmez.
import { settings } from "./settings.js";

let available = new Set();      // content/audio-index.json içindeki mevcut dosyalar
const missing = new Map();      // dosya yolu -> metin
let current = null;
let arVoice = null;
let lastUtterance = null;
let seqToken = 0;               // sıralı çalma (ör. kelime + soru) stop() ile kesilir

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
    if (Array.isArray(clip)) { // sıralı: her parça kendi kaydıyla çalınır
      const tok = ++seqToken;
      return (async () => { for (const c of clip) { if (tok !== seqToken) return "stopped"; await this.playWait(c, { slow }); } return "seq"; })();
    }
    this.halt();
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
  /** Sesi çalar ve bitmesini bekler (hikâye ve şarkılar için). Bitiş olayı gelmezse metin uzunluğuna göre zaman aşımı. */
  playWait(clip, opts = {}) {
    const rate = (settings.get().voiceRate || 1) * (opts.slow ? 0.7 : 1);
    const guess = 900 + ((clip.text || "").length * 110) / rate;
    return new Promise((resolve) => {
      let done = false; const fin = () => { if (!done) { done = true; clearTimeout(t); resolve(); } };
      const t = setTimeout(fin, Math.min(guess, 20000));
      this.play(clip, opts).then((how) => {
        if (how === "file" && current) { current.addEventListener("ended", fin, { once: true }); current.addEventListener("pause", fin, { once: true }); }
        else if (how === "device" && lastUtterance) lastUtterance.onend = fin;
        else if (how === "none") setTimeout(fin, Math.min(guess, 2500));
      });
    });
  },
  speak(text, rate = 1) {
    if (!text || !arVoice) return "none";
    try {
      const u = new SpeechSynthesisUtterance(text);
      lastUtterance = u;
      u.voice = arVoice; u.lang = arVoice.lang; u.rate = 0.8 * rate;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
      return "device";
    } catch { return "none"; }
  },
  stop() { seqToken++; this.halt(); },
  halt() {
    if (current) { try { current.pause(); } catch {} current = null; }
    try { if ("speechSynthesis" in window) speechSynthesis.cancel(); } catch {}
  },
  hasDeviceVoice: () => !!arVoice,
  deviceVoiceName: () => (arVoice ? `${arVoice.name} (${arVoice.lang})` : null),
  missing: () => [...missing.entries()],
  availableCount: () => available.size,
};
