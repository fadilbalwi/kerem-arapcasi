// Ortak kontrol: testte uygulamanın çalmak istediği her kayıt tools/voice-manifest.mjs listesinde ve metni aynı mı?
const { execFileSync } = require("child_process");
const path = require("path");
let manifest;
module.exports = async function voiceCheck(page, check) {
  manifest ??= new Map(JSON.parse(execFileSync("node", [path.join(__dirname, "../tools/voice-manifest.mjs"), "--json"], { encoding: "utf8" })).map((x) => [x.file, x.text]));
  const asked = await page.evaluate(() => window.__kerem.audio.missing());
  const notListed = asked.filter(([f]) => !manifest.has(f)).map(([f]) => f);
  const diff = asked.filter(([f, t]) => manifest.has(f) && manifest.get(f) !== t.trim()).map(([f, t]) => `${f}: "${t}" ≠ "${manifest.get(f)}"`);
  check(`Seslendirme listesi: istenen ${asked.length} kaydın hepsi listede, metinler aynı`, !notListed.length && !diff.length, [...notListed.slice(0, 5), ...diff.slice(0, 3)].join(" | "));
};
