// Ses üretim hattının uçtan uca testi: sahte bir Azure sunucusu SSML'deki her metin için ton üretir
// (aralarına SSML'deki 1,5 sn sessizlik konur). Betik bölmeli, normalize etmeli, MP3 yazmalı, defteri tutmalı.
import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { spawnSync, execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { parseWav, activeDb } from "../tools/lib/audio-split.mjs";

const SR = 24000;
function wav(ssml, pauseInside) {
  const inner = ssml.replace(/^.*<prosody[^>]*>|<\/prosody>.*$/g, "");
  const texts = inner.split(/<break time="1500ms"\/>/);
  const parts = [["s", 300]];
  texts.forEach((t, i) => {
    if (i) parts.push(["s", 1500]);
    parts.push(["t", 300 + 25 * t.length]);
    if (pauseInside) parts.push(["s", 350], ["t", 200]); // virgül gibi kısa duraklama
  });
  parts.push(["s", 400]);
  const n = parts.reduce((s, [, ms]) => s + Math.round((ms * SR) / 1000), 0), pcm = Buffer.alloc(n * 2); let o = 0, amp = 3000;
  for (const [k, ms] of parts) { const len = Math.round((ms * SR) / 1000); if (k === "t") { amp = amp === 3000 ? 12000 : 3000; for (let i = 0; i < len; i++) pcm.writeInt16LE(Math.round(amp * Math.sin((2 * Math.PI * 300 * i) / SR)), (o + i) * 2); } o += len; }
  const h = Buffer.alloc(44); h.write("RIFF"); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

const hasFfmpeg = spawnSync("ffmpeg", ["-version"]).status === 0 && spawnSync("curl", ["--version"]).status === 0;
test("sahte Azure ile harfler: 196 dosya üretilir, normalize edilir, tekrar çalıştırınca istek gitmez", { skip: !hasFfmpeg && "ffmpeg/curl yok" }, async () => {
  const seen = { tts: 0, keys: new Set(), ssml: [] };
  const srv = http.createServer((req, res) => {
    seen.keys.add(req.headers["ocp-apim-subscription-key"]);
    if (req.url.endsWith("/voices/list")) { res.end(JSON.stringify([{ ShortName: "ar-SY-AmanyNeural" }, { ShortName: "ar-SY-LaithNeural" }])); return; }
    let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => { seen.tts++; seen.ssml.push(b); res.setHeader("Content-Type", "audio/wav"); res.end(wav(b, false)); });
  });
  await new Promise((r) => srv.listen(0, r));
  const dir = mkdtempSync(join(tmpdir(), "kerem-gen-")), state = join(dir, "state.json");
  const env = { ...process.env, AZURE_SPEECH_KEY: "test-key", AZURE_SPEECH_REGION: "test", AZURE_TTS_ENDPOINT: `http://127.0.0.1:${srv.address().port}`,
    KEREM_AUDIO_DIR: dir, KEREM_VOICE_STATE: state, KEREM_NO_BUILD: "1", KEREM_TTS_INTERVAL: "0", NO_PROXY: "127.0.0.1", no_proxy: "127.0.0.1" };
  delete env.NODE_TEST_CONTEXT; // alt süreç kendini test sanmasın
  const { spawn } = await import("node:child_process");
  const go = () => new Promise((res) => { let out = ""; const p = spawn("node", ["tools/gen-voices.mjs", "--only=letters"], { env }); p.stdout.on("data", (d) => { out += d; if (process.env.DEBUG_GEN) process.stderr.write(d); }); p.stderr.on("data", (d) => { out += d; if (process.env.DEBUG_GEN) process.stderr.write(d); }); p.on("close", (code) => res({ code, out })); });
  try {
  const r1 = await go();
  assert.equal(r1.code, 0, r1.out);
  assert.equal(seen.tts, 10, "20'şer klip, 10 istek");
  assert.deepEqual([...seen.keys], ["test-key"]);
  assert.ok(seen.ssml[0].includes('name="ar-SY-AmanyNeural"') && seen.ssml[0].includes('rate="-25%"'), "ses ve yavaş hız");
  const f = join(dir, "letters/L02-name.mp3");
  assert.ok(existsSync(f) && existsSync(join(dir, "letters/L28-sukun.mp3")));
  const probe = execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=sample_rate,channels:format=duration", "-of", "json", f], { encoding: "utf8" });
  const pj = JSON.parse(probe);
  assert.equal(pj.streams[0].sample_rate, "24000"); assert.equal(pj.streams[0].channels, 1);
  const st = JSON.parse(readFileSync(state, "utf8"));
  assert.equal(Object.keys(st.files).length, 196);
  const used = Object.values(st.months)[0];
  assert.equal(used, seen.ssml.reduce((s, x) => s + x.length, 0), "defter gönderilen SSML'nin tamamını sayar");
  // Ses yüksekliği: farklı genlikte üretilen klipler normalize sonrası birbirine yakın
  const mean = (file) => activeDb(parseWav(execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-i", file, "-f", "wav", "-ac", "1", "-ar", "24000", "-"])));
  const a = mean(join(dir, "letters/L02-name.mp3")), b = mean(join(dir, "letters/L02-sound.mp3"));
  assert.ok(Math.abs(a - b) < 1.5 && Math.abs(a + 19) < 1.5, `${a} / ${b} dB`);
  // İkinci çalıştırma: her şey güncel, istek yok
  const before = seen.tts; const r2 = await go();
  assert.equal(r2.code, 0); assert.equal(seen.tts, before); assert.match(r2.out, /üretilecek: 0 dosya/);
  } finally { srv.close(); rmSync(dir, { recursive: true, force: true }); }
});
