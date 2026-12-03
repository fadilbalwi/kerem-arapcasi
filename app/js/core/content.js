// İçerik yükleyici: tüm eğitim içeriği JSON dosyalarından gelir, arayüz koduna gömülmez.
import { CONFIG } from "../config.js";

export const content = { letters: [], menu: [], lines: {}, praise: [], encourage: [], games: [], numerals: [], problems: [] };

async function load(path) {
  const r = await fetch(path);
  if (!r.ok) throw new Error(`${path} yüklenemedi (${r.status})`);
  return r.json();
}

export async function loadContent() {
  const [L, M, V, G] = await Promise.all([
    load("content/letters.json"), load("content/menu.json"), load("content/voice-lines.json"), load("content/games.json"),
  ]);
  content.games = G.games; content.numerals = G.numerals;
  content.letters = L.letters.map((l, i) => ({ ...l, index: i }));
  content.menu = M.items;
  content.lines = V.lines; content.praise = V.praise; content.encourage = V.encourage;
  content.problems = validate();
  return content;
}

function validate() {
  const p = [];
  const ids = new Set();
  content.letters.forEach((l) => {
    if (ids.has(l.id)) p.push(`Tekrarlanan harf kimliği: ${l.id}`);
    ids.add(l.id);
    for (const f of ["char", "name_ar", "say_name", "sound"]) if (!l[f]) p.push(`${l.id}: '${f}' eksik`);
    if (!l.word?.ar || !l.word?.emoji) p.push(`${l.id}: örnek kelime eksik`);
    else if (!l.word.ar.startsWith(l.char) && !(l.char === "ا" && /^[أإآا]/.test(l.word.ar))) p.push(`${l.id}: örnek kelime ${l.char} ile başlamıyor`);
  });
  if (content.letters.length !== 28) p.push(`Harf sayısı 28 değil: ${content.letters.length}`);
  return p;
}

/** Avatar cümlesi: metin + ses dosyası */
export function line(key, vars = {}) {
  const l = content.lines[key];
  if (!l) return { text: "", file: null };
  const fill = (s) => s.replace("{name}", CONFIG.childNameAr).replace("{letter}", vars.letter ?? "");
  const file = vars.letterId ? `lines/${key}-${vars.letterId}.mp3` : `lines/${key}.mp3`;
  return { text: fill(l.text), say: fill(l.say || l.text), file };
}

export const letterClip = {
  name: (l) => ({ file: `letters/${l.id}-name.mp3`, text: l.say_name }),
  sound: (l) => ({ file: `letters/${l.id}-sound.mp3`, text: l.sound }),
  word: (l) => ({ file: `letters/${l.id}-word.mp3`, text: l.word.vowelled }),
};

export const TATWEEL = "ـ";
/** Harfin dört yazılışı. Bağlanmayan harflerde baş ve orta biçim yoktur. */
export function letterForms(l) {
  return [
    { key: "isolated", label: "لحالو", text: l.char, ok: true },
    { key: "initial", label: "بالأول", text: l.char + TATWEEL, ok: l.joins },
    { key: "medial", label: "بالنص", text: TATWEEL + l.char + TATWEEL, ok: l.joins },
    { key: "final", label: "بالآخر", text: TATWEEL + l.char, ok: true },
  ];
}

/** Harekeler: fetha, kesra, damme, sükûn. Elif için hemze taşıyıcısı kullanılır. */
export const HARAKAT = [
  { key: "fatha", mark: "َ", label: "فتحة" },
  { key: "kasra", mark: "ِ", label: "كسرة" },
  { key: "damma", mark: "ُ", label: "ضمة" },
  { key: "sukun", mark: "ْ", label: "سكون" },
];
export function letterHarakat(l) {
  return HARAKAT.map((h) => {
    const base = l.char === "ا" ? (h.key === "kasra" ? "إ" : "أ") : l.char;
    const text = base + h.mark;
    return { ...h, text, clip: { file: `letters/${l.id}-${h.key}.mp3`, text: h.key === "sukun" ? "اَ" + text : text } };
  });
}
