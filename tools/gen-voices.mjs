// Azure AI Speech (ücretsiz F0 katmanı) ile tüm seslendirmeleri üretir, normalize eder ve uygulamaya koyar.
//
//   AZURE_SPEECH_KEY=... AZURE_SPEECH_REGION=westeurope node tools/gen-voices.mjs [seçenekler]
//
// Seçenekler:
//   --dry-run          İstek göndermeden planı ve karakter sayısını gösterir.
//   --only=letters,lines,ui,words,stories,songs   Yalnızca bu gruplar.
//   --max=N            En fazla N dosya üret (deneme için).
//   --limit=450000     Bu ay için karakter tavanı (F0: ayda 500.000; güvenlik payı bırakılır).
//   --force            Var olan dosyaları da yeniden üret.
//
// Nasıl çalışır:
//   - Metinler tools/voice-manifest.mjs'den gelir (uygulamanın çaldığı dosya adlarının aynısı).
//   - F0 dakikada 20 istekle sınırlı. Bu yüzden 20'ye kadar klip tek istekte, aralarına 1,5 sn sessizlik
//     konarak üretilir; ses sessizliklerden bölünür. Parça sayısı tutmazsa o grup tek tek üretilir.
//   - Ses yüksekliği her klip için ayrı ayarlanır (konuşma gücü -19 dBFS, tepe ≤ -1 dBFS); MP3 24 kHz mono 48 kbps.
//   - Her istek gönderilmeden önce SSML'nin TAMAMI (etiketler dahil) sayılır ve aylık deftere yazılır
//     (tools/voices-state.json). Tavan aşılacaksa istek gönderilmez.
//   - Kaldığı yerden devam eder: metni ve sesi değişmeyen dosyalar yeniden üretilmez.
//   - Gereken araçlar: curl ve ffmpeg.
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync, mkdtempSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { buildManifest, VOICES } from "./voice-manifest.mjs";
import { parseWav, split, normalize } from "./lib/audio-split.mjs";

const ROOT = new URL("..", import.meta.url).pathname;
const AUDIO = process.env.KEREM_AUDIO_DIR || join(ROOT, "app/assets/audio");
const STATE = process.env.KEREM_VOICE_STATE || join(ROOT, "tools/voices-state.json");
// İnsan kaydı olan dosyalar (tools/human-audio.json) Azure ile üzerine yazılmaz.
const HUMAN = existsSync(join(ROOT, "tools/human-audio.json")) ? JSON.parse(readFileSync(join(ROOT, "tools/human-audio.json"), "utf8")) : {};
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.split("=")[1] : d; };
const flag = (k) => process.argv.includes(`--${k}`);
const DRY = flag("dry-run"), FORCE = flag("force");
const ONLY = arg("only", "").split(",").filter(Boolean);
const MAX = +arg("max", Infinity);
const LIMIT = +arg("limit", 450000);

// Çocuk için yavaş ve net konuşma: gruba göre hız.
const RATE = { letters: "-25%", words: "-15%", lines: "-10%", ui: "-10%", stories: "-12%", songs: "-12%" };
const GAP_MS = 1500, BATCH_ITEMS = 20, BATCH_CHARS = 1400, MIN_INTERVAL_MS = +(process.env.KEREM_TTS_INTERVAL ?? 3500);

const state = existsSync(STATE) ? JSON.parse(readFileSync(STATE, "utf8")) : { months: {}, files: {} };
const save = () => writeFileSync(STATE, JSON.stringify(state, null, 1) + "\n");
const month = () => new Date().toISOString().slice(0, 7);
const used = () => state.months[month()] || 0;
const hashOf = (it) => createHash("sha1").update(`${it.voice}|${RATE[it.group]}|${it.text}`).digest("hex").slice(0, 12);
const xml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const ssml = (voice, rate, texts) => `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="ar-SY"><voice name="${voice}"><prosody rate="${rate}">${texts.map(xml).join(`<break time="${GAP_MS}ms"/>`)}</prosody></voice></speak>`;

// ---------- iş listesi ----------
const all = buildManifest().filter((it) => (!ONLY.length || ONLY.includes(it.group)) && !HUMAN[it.file]);
const todo = all.filter((it) => FORCE || !existsSync(join(AUDIO, it.file)) || state.files[it.file]?.h !== hashOf(it)).slice(0, MAX);
const batches = [];
for (const it of todo) {
  const b = batches.at(-1);
  if (b && b.voice === it.voice && b.group === it.group && b.items.length < BATCH_ITEMS && b.chars + it.text.length <= BATCH_CHARS) { b.items.push(it); b.chars += it.text.length; }
  else batches.push({ voice: it.voice, group: it.group, items: [it], chars: it.text.length });
}
const cost = (b) => ssml(VOICES[b.voice], RATE[b.group], b.items.map((i) => i.text)).length;
const planned = batches.reduce((s, b) => s + cost(b), 0);
console.log(`Liste: ${all.length} dosya; üretilecek: ${todo.length} dosya, ${batches.length} istek.`);
console.log(`Karakter (SSML etiketleri dahil, en kötü durum): ${planned}. Bu ay kullanılan: ${used()} / tavan ${LIMIT}.`);
console.log(`Tahmini süre: ~${Math.ceil((batches.length * MIN_INTERVAL_MS) / 60000)} dk.`);
if (DRY || !todo.length) process.exit(0);
if (used() + planned > LIMIT) { console.error(`DUR: bu ay ${used() + planned} karakter olur; tavan ${LIMIT}. --only veya --max ile bölün ya da gelecek ay devam edin.`); process.exit(2); }

const KEY = process.env.AZURE_SPEECH_KEY, REGION = process.env.AZURE_SPEECH_REGION;
if (!KEY || !REGION) { console.error("AZURE_SPEECH_KEY ve AZURE_SPEECH_REGION gerekli."); process.exit(1); }
for (const [t, v] of [["curl", "--version"], ["ffmpeg", "-version"]]) if (spawnSync(t, [v]).status !== 0) { console.error(`${t} bulunamadı.`); process.exit(1); }
const HOST = process.env.AZURE_TTS_ENDPOINT || `https://${REGION}.tts.speech.microsoft.com`; // ENDPOINT yalnızca testte
const TMP = mkdtempSync(join(tmpdir(), "kerem-tts-"));

// ---------- HTTP (curl: vekil sunucu ve sertifika ayarlarını kendisi kullanır; anahtar komut satırında görünmez) ----------
let lastReq = 0;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function http(path, { body, out, headers = [] } = {}) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const gap = lastReq + MIN_INTERVAL_MS - Date.now(); if (gap > 0) await wait(gap);
    lastReq = Date.now();
    const hdr = join(TMP, "h.txt");
    const cfg = [`url = "${HOST}${path}"`, `header = "Ocp-Apim-Subscription-Key: ${KEY}"`, `header = "User-Agent: kerem-voices"`, ...headers.map((h) => `header = "${h}"`),
      `output = "${out}"`, `dump-header = "${hdr}"`, `write-out = "%{http_code}"`, "silent", "show-error", `max-time = 120`];
    if (body) { writeFileSync(join(TMP, "body.xml"), body); cfg.push(`request = "POST"`, `data-binary = "@${join(TMP, "body.xml")}"`); }
    const r = spawnSync("curl", ["-K", "-"], { input: cfg.join("\n"), encoding: "utf8" });
    const code = +r.stdout;
    if (code === 200) return true;
    const retry = +((existsSync(hdr) ? readFileSync(hdr, "utf8") : "").match(/retry-after:\s*(\d+)/i)?.[1] || 0);
    if (code === 429 || code >= 500 || !code) { const w = Math.max(retry * 1000, 5000 * (attempt + 1)); console.warn(`  HTTP ${code || r.stderr.trim()}; ${w / 1000} sn bekleniyor`); await wait(w); continue; }
    const msg = existsSync(out) ? readFileSync(out, "utf8").slice(0, 300) : r.stderr;
    throw new Error(`HTTP ${code}: ${msg}`);
  }
  throw new Error("Çok fazla yeniden deneme");
}

// ---------- ses işleme ----------
function writeMp3(pcm, a, b, file) {
  const seg = normalize(pcm.subarray(a, b)); // her klip ayrı: konuşma gücü -19 dBFS, tepe en fazla -1 dBFS
  const raw = join(TMP, "seg.raw"); writeFileSync(raw, Buffer.from(seg.buffer, seg.byteOffset, seg.byteLength));
  mkdirSync(dirname(file), { recursive: true });
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-f", "s16le", "-ar", "24000", "-ac", "1", "-i", raw,
    "-af", "afade=t=in:d=0.01,areverse,afade=t=in:d=0.03,areverse,apad=pad_dur=0.05", "-c:a", "libmp3lame", "-b:a", "48k", "-ar", "24000", "-ac", "1", file]);
}

async function synth(voice, group, items) {
  const body = ssml(VOICES[voice], RATE[group], items.map((i) => i.text));
  if (used() + body.length > LIMIT) throw new Error(`Aylık tavan (${LIMIT}) aşılacak; durduruldu.`);
  const wav = join(TMP, "in.wav");
  await http("/cognitiveservices/v1", { body, out: wav, headers: ["Content-Type: application/ssml+xml", "X-Microsoft-OutputFormat: riff-24khz-16bit-mono-pcm"] });
  state.months[month()] = used() + body.length; save();
  const pcm = parseWav(readFileSync(wav)), segs = split(pcm);
  if (segs.length !== items.length) return false;
  items.forEach((it, k) => {
    writeMp3(pcm, segs[k][0], segs[k][1], join(AUDIO, it.file));
    state.files[it.file] = { h: hashOf(it), voice: VOICES[it.voice], rate: RATE[it.group], at: new Date().toISOString().slice(0, 10) };
  });
  save();
  return true;
}

// ---------- çalıştır ----------
try {
  await http("/cognitiveservices/voices/list", { out: join(TMP, "voices.json") });
  const names = JSON.parse(readFileSync(join(TMP, "voices.json"), "utf8")).map((v) => v.ShortName);
  for (const v of Object.values(VOICES)) if (!names.includes(v)) throw new Error(`${v} bu bölgede yok`);
  let done = 0, singles = 0;
  for (const [n, b] of batches.entries()) {
    if (!(await synth(b.voice, b.group, b.items))) { // bölme tutmadı: tek tek üret
      for (const it of b.items) { singles++; if (!(await synth(it.voice, it.group, [it]))) throw new Error(`${it.file} sessizlikten bölünemedi`); }
    }
    done += b.items.length;
    process.stdout.write(`\r${n + 1}/${batches.length} istek, ${done}/${todo.length} dosya, bu ay ${used()} karakter   `);
  }
  console.log(`\nBitti. Tek tek üretilen: ${singles}. Bu ay toplam ${used()} karakter.`);
} catch (e) {
  console.error("\nHATA:", e.message, "\nÜretilen dosyalar kaydedildi; komutu yeniden çalıştırınca kaldığı yerden devam eder.");
  process.exitCode = 1;
} finally {
  rmSync(TMP, { recursive: true, force: true });
  if (!process.env.KEREM_NO_BUILD) {
    execFileSync("node", [join(ROOT, "tools/build.mjs")], { stdio: "inherit" });
    execFileSync("node", [join(ROOT, "tools/sounds-doc.mjs")], { stdio: "inherit" });
  }
}
