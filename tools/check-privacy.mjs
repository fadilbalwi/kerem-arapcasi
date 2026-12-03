// Gizlilik ve güvenlik denetimi: uygulama kodunda dış adres, izleme, uzaktan kod ve satır içi betik olmamalı.
// Kullanım: node tools/check-privacy.mjs  (npm run check içinde çalışır)
import { readdirSync, statSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const APP = new URL("../app/", import.meta.url).pathname;
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = walk(APP).filter((p) => /\.(js|mjs|html|json|css|webmanifest)$/.test(p));
const RULES = [
  [/https?:\/\/(?!www\.w3\.org\/2000\/svg)/, "dış adres"],
  [/\b(eval\(|new Function\()/, "uzaktan/dinamik kod"],
  [/\b(sendBeacon|XMLHttpRequest|WebSocket|EventSource)\b/, "veri gönderme API'si"],
  [/\b(gtag|analytics|firebase|sentry|mixpanel|amplitude|facebook|adsbygoogle)\b/i, "izleme/reklam"],
  [/\son(click|load|error|submit|change)=/i, "satır içi olay işleyici (CSP engeller)"],
  [/<a\s[^>]*href=/i, "bağlantı (çocuk ekranında dış bağlantı yasak)"],
];
const problems = [];
for (const f of files) {
  const lines = readFileSync(f, "utf8").split("\n");
  lines.forEach((l, i) => { for (const [re, what] of RULES) if (re.test(l)) problems.push(`${relative(APP, f)}:${i + 1} ${what}`); });
}
const html = readFileSync(join(APP, "index.html"), "utf8");
if (!/Content-Security-Policy[^>]*connect-src 'self'/.test(html)) problems.push("index.html: CSP (connect-src 'self') eksik");
if (/<script(?![^>]*\bsrc=)/.test(html)) problems.push("index.html: satır içi betik");
if (problems.length) { console.error("Gizlilik denetimi BAŞARISIZ:\n" + problems.join("\n")); process.exit(1); }
console.log(`Gizlilik denetimi: ${files.length} dosya, sorun yok (dış adres, izleme, reklam, uzaktan kod yok; CSP var)`);
