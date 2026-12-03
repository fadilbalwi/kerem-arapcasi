// Toplu üretilen sesi aradaki uzun sessizliklerden kliplere böler (tools/gen-voices.mjs).
// Kural: -48 dBFS altı ve en az 800 ms süren sessizlik iki klibi ayırır; kısa duraklamalar (virgül) bölmez.
export function parseWav(b) { // 16 bit mono WAV (Buffer) → Int16Array
  let o = 12;
  while (o < b.length) { const id = b.toString("ascii", o, o + 4), n = b.readUInt32LE(o + 4); if (id === "data") return new Int16Array(b.buffer.slice(b.byteOffset + o + 8, b.byteOffset + o + 8 + n)); o += 8 + n + (n & 1); }
  throw new Error("WAV verisi yok");
}
/** Uzun sessizliklerden böler: [başlangıç, bitiş] örnek indeksleri. */
export function split(pcm, sr = 24000) {
  const F = sr / 100, frames = Math.floor(pcm.length / F), loud = [];
  for (let i = 0; i < frames; i++) { let s = 0; for (let j = i * F; j < (i + 1) * F; j++) s += pcm[j] * pcm[j]; loud.push(20 * Math.log10(Math.sqrt(s / F) / 32768 + 1e-9) > -48); }
  const segs = []; let start = -1, quiet = 0;
  for (let i = 0; i <= frames; i++) {
    const on = i < frames && loud[i];
    if (on) { if (start < 0) start = i; quiet = 0; }
    else if (start >= 0 && (++quiet >= 80 || i === frames)) { segs.push([start, i - quiet + 1]); start = -1; quiet = 0; } // ≥ 800 ms sessizlik
  }
  return segs.map(([a, b]) => [Math.max(0, (a - 6) * F), Math.min(pcm.length, (b + 12) * F)]); // 60 ms önce, 120 ms sonra pay
}

/** Klibin konuşma kısmının (sessiz kareler hariç) ortalama gücünü hedefe getirir; tepe -1 dBFS'yi geçmez. */
export function normalize(pcm, targetDb = -19, peakDb = -1, sr = 24000) {
  const F = sr / 100; let sum = 0, n = 0, peak = 1;
  for (let i = 0; i + F <= pcm.length; i += F) {
    let s = 0; for (let j = i; j < i + F; j++) s += pcm[j] * pcm[j];
    if (20 * Math.log10(Math.sqrt(s / F) / 32768 + 1e-9) > -48) { sum += s; n += F; }
  }
  for (let i = 0; i < pcm.length; i++) peak = Math.max(peak, Math.abs(pcm[i]));
  if (!n) return pcm;
  const rmsDb = 20 * Math.log10(Math.sqrt(sum / n) / 32768);
  const gain = Math.min(10 ** ((targetDb - rmsDb) / 20), (32767 * 10 ** (peakDb / 20)) / peak);
  return Int16Array.from(pcm, (v) => Math.max(-32768, Math.min(32767, Math.round(v * gain))));
}
export const activeDb = (pcm, sr = 24000) => { // test ve rapor için: konuşma kısmının gücü (dBFS)
  const F = sr / 100; let sum = 0, n = 0;
  for (let i = 0; i + F <= pcm.length; i += F) { let s = 0; for (let j = i; j < i + F; j++) s += pcm[j] * pcm[j]; if (20 * Math.log10(Math.sqrt(s / F) / 32768 + 1e-9) > -48) { sum += s; n += F; } }
  return n ? 20 * Math.log10(Math.sqrt(sum / n) / 32768) : -Infinity;
};
