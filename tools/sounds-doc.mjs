// docs/SOUNDS.md üretir: her ses dosyasının kaynağı ve lisansı (tools/voices-state.json + app/assets/audio).
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { buildManifest } from "./voice-manifest.mjs";

const ROOT = new URL("..", import.meta.url).pathname;
const AUDIO = process.env.KEREM_AUDIO_DIR || join(ROOT, "app/assets/audio");
const STATE = process.env.KEREM_VOICE_STATE || join(ROOT, "tools/voices-state.json");
const OUT = process.env.KEREM_SOUNDS_DOC || join(ROOT, "docs/SOUNDS.md");
const state = existsSync(STATE) ? JSON.parse(readFileSync(STATE, "utf8")) : { months: {}, files: {} };
const human = existsSync(join(ROOT, "tools/human-audio.json")) ? JSON.parse(readFileSync(join(ROOT, "tools/human-audio.json"), "utf8")) : {};
const m = buildManifest();
const GROUP = { letters: "Harfler", lines: "Avatar cümleleri", ui: "Menü, oyun, rozet", words: "Kelimeler", stories: "Hikâyeler", songs: "Şarkı sözleri" };
const src = (it) => {
  if (human[it.file]) return human[it.file];
  const s = state.files[it.file];
  if (s && existsSync(join(AUDIO, it.file))) return { kind: "azure", text: `Azure AI Speech, ${s.voice} (hız ${s.rate}), ${s.at}` };
  return { kind: "none", text: "Kayıt yok: cihazın Arapça sesi okur" };
};
const rows = m.map((it) => ({ ...it, src: src(it) }));
const count = (g, k) => rows.filter((r) => (!g || r.group === g) && r.src.kind === k).length;
const esc = (s) => s.replace(/\|/g, "\\|");

let md = `# Ses dosyaları: kaynak ve lisans

Bu dosya \`node tools/sounds-doc.mjs\` ile otomatik üretilir (ses üretiminden sonra kendiliğinden çalışır). Elle düzenlemeyin.

## Kaynaklar ve lisanslar

| Kaynak | Lisans ve koşullar |
|---|---|
| **Azure AI Speech** (Microsoft), hazır nöral sesler \`ar-SY-AmanyNeural\` (avatar, harfler, kelimeler, şarkı sözleri) ve \`ar-SY-LaithNeural\` (hikâye anlatıcısı). Ücretsiz F0 katmanı. | Creative Commons **değildir**. Kullanım Microsoft Ürün Koşulları ve Azure AI Speech koşullarına tabidir; hazır seslerle üretilen ses uygulamada kullanılabilir. Microsoft'un sorumlu yapay zekâ kuralı gereği seslerin yapay olduğu açıkça belirtilir (ebeveyn paneli → İçerik). Gerçek bir kişinin sesi taklit edilmez. |
| **Cihazın Arapça sesi** (iOS) | Dosya değildir; kayıt olmayan her metni cihaz okur. Hiçbir veri cihaz dışına gitmez. |
| İnsan kaydı (Wikimedia Commons / Lingua Libre) | Yalnızca CC0 veya CC BY lisansı ve kalitesi doğrulanırsa harfler için kullanılır. Şu an: ${Object.keys(human).length} dosya. |

Gizlilik: Azure'a yalnızca bu listedeki hazır metinler gönderildi. Aile bölümündeki isimler ve fotoğraflar hiçbir zaman gönderilmez; onları cihaz okur.

## Özet

| Grup | Dosya | Azure | İnsan kaydı | Kayıt yok (cihaz sesi) |
|---|---|---|---|---|
${Object.entries(GROUP).map(([g, t]) => `| ${t} | ${rows.filter((r) => r.group === g).length} | ${count(g, "azure")} | ${count(g, "human")} | ${count(g, "none")} |`).join("\n")}
| **Toplam** | **${rows.length}** | **${count(null, "azure")}** | **${count(null, "human")}** | **${count(null, "none")}** |

Azure karakter kullanımı (SSML etiketleri dahil sayılır): ${Object.entries(state.months).map(([k, v]) => `${k}: ${v}`).join(", ") || "henüz yok"}. Ücretsiz sınır ayda 500.000.

## Dosya listesi
`;
for (const [g, t] of Object.entries(GROUP)) {
  md += `\n<details><summary>${t} (${rows.filter((r) => r.group === g).length})</summary>\n\n| Dosya | Metin | Kaynak ve lisans |\n|---|---|---|\n`;
  md += rows.filter((r) => r.group === g).map((r) => `| \`${r.file}\` | ${esc(r.text)} | ${esc(r.src.text)} |`).join("\n") + "\n\n</details>\n";
}
writeFileSync(OUT, md);
console.log(`docs/SOUNDS.md: ${rows.length} dosya (Azure ${count(null, "azure")}, insan ${count(null, "human")}, kayıt yok ${count(null, "none")})`);
