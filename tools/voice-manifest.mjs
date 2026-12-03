// Seslendirme listesi: uygulamanın çaldığı her kayıt dosyası ve okunacak metin.
// Dosya adları uygulamadaki adlandırmanın aynısıdır (core/content.js, core/vocab.js, games/, screens/).
// tests/e2e-offline.cjs, uygulamanın çalışırken istediği her dosyanın bu listede olduğunu doğrular.
// Kullanım: node tools/voice-manifest.mjs  → karakter özeti;  --json → tüm liste
import { readFileSync } from "node:fs";

const C = new URL("../app/content/", import.meta.url).pathname;
const J = (f) => JSON.parse(readFileSync(C + f, "utf8"));
const CHILD = readFileSync(new URL("../app/js/config.js", import.meta.url), "utf8").match(/childNameAr:\s*"([^"]+)"/)[1];
const arr = (o, k) => (Array.isArray(o) ? o : o[k]);

// Ses seçimi (Azure, Suriye Arapçası). Hikâye anlatıcısı erkek ses, diğer her şey avatarın sesi.
export const VOICES = { avatar: "ar-SY-AmanyNeural", narrator: "ar-SY-LaithNeural" };
const HARAKAT = [["fatha", "َ"], ["kasra", "ِ"], ["damma", "ُ"], ["sukun", "ْ"]];

export function buildManifest() {
  const out = [];
  const add = (group, file, text, voice = "avatar") => { if (text && String(text).trim()) out.push({ group, file, text: String(text).trim(), voice }); };
  const letters = arr(J("letters.json"), "letters");
  const vl = J("voice-lines.json");
  const fill = (s, letter = "") => s.replace("{name}", CHILD).replace("{letter}", letter);

  // 1) Harfler
  for (const l of letters) {
    add("letters", `letters/${l.id}-name.mp3`, l.say_name);
    add("letters", `letters/${l.id}-sound.mp3`, l.sound);
    add("letters", `letters/${l.id}-word.mp3`, l.word.vowelled);
    for (const [k, m] of HARAKAT) {
      const t = (l.char === "ا" ? (k === "kasra" ? "إ" : "أ") : l.char) + m;
      add("letters", `letters/${l.id}-${k}.mp3`, k === "sukun" ? "اَ" + t : t);
    }
  }
  // 2) Avatar cümleleri ve harfe özel sorular
  for (const [key, l] of Object.entries(vl.lines)) {
    if ((l.say || l.text).includes("{letter}")) continue;
    add("lines", `lines/${key}.mp3`, fill(l.say || l.text));
  }
  const dl = vl.lines.draw_letter;
  for (const l of letters) {
    add("lines", `lines/where_letter-${l.id}.mp3`, `وين حَرْف ${l.say_name}؟`);
    if (dl) add("lines", `lines/draw_letter-${l.id}.mp3`, fill(dl.say || dl.text, l.say_name));
  }
  // 3) Menü, oyunlar, kategoriler, şehir
  for (const m of arr(J("menu.json"), "items")) add("ui", `menu/${m.id}.mp3`, m.say);
  const games = J("games.json").games;
  for (const g of games) { add("ui", `games/${g.id}.mp3`, g.say); add("ui", `games/${g.id}-ask.mp3`, g.ask); }
  add("ui", "games/truefalse-yes.mp3", "صَحّ");
  add("ui", "games/truefalse-no.mp3", "غَلَط");
  add("ui", "games/missing-look.mp3", "شوف منيح!");
  const world = J("world.json");
  for (const b of world.badges) add("ui", `badges/${b.id}.mp3`, b.ar);
  for (const t of world.trophies) add("ui", `trophies/${t.level}.mp3`, t.ar);
  for (const o of world.outfits) add("ui", `outfits/${o.id}.mp3`, o.ar);
  add("ui", "games/memory-ask.mp3", "دَوِّر عَ الصّور المِتْشابْهة");
  add("ui", "games/forms-ask.mp3", "وَصِّل كُل حَرْف بْشَكْلو");
  const train = games.find((g) => g.id === "train");
  // Tren: iki harf okunur, cevap üçüncüsüdür; dosya cevabın adını taşır (games/quizzes.js → train).
  for (let i = 0; i + 2 < letters.length; i++) add("ui", `games/train-${letters[i + 2].id}.mp3`, `${letters[i].say_name}، ${letters[i + 1].say_name}… ${train?.ask || ""}`.trim());
  for (const l of letters) add("ui", `games/startswith-${l.id}.mp3`, `شو بيبَلِّش بْحَرْف ${l.say_name}؟`);
  for (const c of arr(J("categories.json"), "categories")) add("ui", `cats/${c.id}.mp3`, c.ar);
  for (const b of J("world.json").buildings) add("ui", `city/${b.cat}.mp3`, b.ar);
  // 4) Kelimeler: kelime, örnek cümle, "وين ...؟" sorusu
  for (const w of J("vocab.json").words) {
    add("words", `words/${w.id}.mp3`, w.vow || w.ar);
    add("words", `words/${w.id}-s.mp3`, w.sent);
    add("words", `words/${w.id}-q.mp3`, `وين ${w.vow || w.ar}؟`);
  }
  // 5) Hikâyeler (anlatıcı)
  for (const f of ["stories/stories-a.json", "stories/stories-b.json"]) for (const s of arr(J(f), "stories")) {
    add("stories", `stories/${s.id}-title.mp3`, s.title, "narrator");
    s.scenes.forEach((sc, i) => add("stories", `stories/${s.id}-${i + 1}.mp3`, sc.text, "narrator"));
    (s.questions || []).forEach((q, k) => {
      add("stories", `stories/${s.id}-q${k + 1}.mp3`, q.q, "narrator");
      q.options.forEach((o, j) => add("stories", `stories/${s.id}-q${k + 1}-o${j + 1}.mp3`, o.ar, "narrator"));
    });
  }
  // 6) Şarkı sözleri (okunuş; melodi uygulamada çalar)
  for (const s of arr(J("songs/songs.json"), "songs")) {
    add("songs", `songs/${s.id}-title.mp3`, s.title);
    s.lines.forEach((ln, i) => add("songs", `songs/${s.id}-${i + 1}.mp3`, ln.ar));
  }
  return out;
}

// Azure karakter sayımı: metindeki her karakter (harekeler dahil) sayılır. SSML etiketlerinin
// sayılıp sayılmadığından emin olmadığımız için plan, etiketler dahil üst sınırla da hesaplanır.
export const chars = (s) => [...s].length;

if (import.meta.url === `file://${process.argv[1]}`) {
  const m = buildManifest();
  if (process.argv.includes("--json")) process.stdout.write(JSON.stringify(m) + "\n"); // process.exit yok: büyük çıktı yarıda kesilmesin
  else report(m);
}
function report(m) {
  const files = new Set(m.map((x) => x.file));
  if (files.size !== m.length) { console.error("Aynı dosya adı iki kez var"); process.exit(1); }
  const by = {};
  for (const x of m) { const g = (by[x.group] ??= { n: 0, c: 0, voice: x.voice }); g.n++; g.c += chars(x.text); }
  let N = 0, T = 0;
  for (const [g, v] of Object.entries(by)) { console.log(`${g.padEnd(8)} ${String(v.n).padStart(5)} dosya ${String(v.c).padStart(7)} karakter  (${VOICES[v.voice]})`); N += v.n; T += v.c; }
  console.log(`TOPLAM   ${String(N).padStart(5)} dosya ${String(T).padStart(7)} karakter`);
}
