// Yayın öncesi: ses dizinini ve service worker önbellek listesini üretir.
// Kullanım: node tools/build.mjs
import { readdirSync, statSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { createHash } from "node:crypto";

const APP = new URL("../app/", import.meta.url).pathname;
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const rel = (p) => relative(APP, p).split(sep).join("/");

// 1) Paketlenmiş ses dosyaları dizini
// Harf ve avatar kayıtları küçük ve her zaman gerekli: ilk açılışta önbelleğe alınır.
// Kelime, cümle, hikâye ve şarkı kayıtları büyük olabilir: "optional" listesine girer, panelden indirilir.
const audio = walk(join(APP, "assets/audio")).filter((p) => /\.(mp3|m4a|aac|wav)$/i.test(p)).map((p) => rel(p).replace(/^assets\/audio\//, "")).sort();
const OPTIONAL = /^(words|stories|songs)\//;
const optional = audio.filter((f) => OPTIONAL.test(f));
writeFileSync(join(APP, "content/audio-index.json"), JSON.stringify({ files: audio, optional }, null, 0) + "\n");

// 2) Önbellek listesi (sürüm = tüm dosyaların özeti)
const SKIP = new Set(["sw.js", "precache-manifest.js"]);
const files = walk(APP).map(rel).filter((f) => !SKIP.has(f) && !/(^|\/)(README|\.)/.test(f) && !/LICENSE/.test(f) && !/^content\/words\//.test(f) && !/^assets\/audio\/(words|stories|songs)\//.test(f)).sort();
const h = createHash("sha256");
for (const f of files) h.update(f).update(readFileSync(join(APP, f)));
h.update(readFileSync(join(APP, "sw.js")));
const version = h.digest("hex").slice(0, 12);
writeFileSync(join(APP, "precache-manifest.js"),
  `// Otomatik üretildi: node tools/build.mjs\nself.PRECACHE = ${JSON.stringify({ version, files: ["./", ...files] }, null, 1)};\n`);
const bytes = files.reduce((s, f) => s + statSync(join(APP, f)).size, 0);
const optBytes = optional.reduce((s, f) => s + statSync(join(APP, "assets/audio", f)).size, 0);
console.log(`precache: ${files.length} dosya, ${(bytes / 1024).toFixed(0)} KB, sürüm ${version}; ses dosyası: ${audio.length} (isteğe bağlı ${optional.length}, ${(optBytes / 1048576).toFixed(1)} MB)`);
// Boyut bütçesi: ilk açılışta indirilen paket iPhone'da hızlı kurulmalı.
const BUDGET = 3 * 1048576;
if (bytes > BUDGET) { console.error(`HATA: ilk açılış paketi ${(bytes / 1048576).toFixed(2)} MB; bütçe 3 MB. Büyük dosyaları isteğe bağlı pakete taşıyın.`); process.exit(1); }
