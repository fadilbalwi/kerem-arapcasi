// كلماتي: 20 kategori; kategoriye girince tüm kelimeler. Dokununca kelime ve cümle okunur.
// Çalışılmış kelimeler renkli, henüz derste görülmemiş kelimeler soluk gösterilir (yine de dinlenebilir).
import { audio } from "../core/audio.js";
import { vocab, wordsOfCat, wordClip, sentClip } from "../core/vocab.js";
import { progress } from "../engines/progress.js";
import { esc, go, header } from "../ui/dom.js";

export async function render(root, { arg }) {
  const items = new Map((await progress.itemsByKind("word")).map((i) => [i.id, i]));
  const known = (w) => items.get("word:" + w.id)?.correct > 0;
  const cat = vocab.catById.get(arg);
  if (!cat) {
    root.innerHTML = `${header({ title: "كلماتي" })}
      <div class="cat-grid">${vocab.cats.map((c) => { const ws = wordsOfCat(c.id); const k = ws.filter(known).length;
        return `<button class="cat-tile" data-cat="${esc(c.id)}" style="--tile:${esc(c.color)};--pct:${Math.round((k / Math.max(ws.length, 1)) * 100)}" aria-label="${esc(c.ar)}">
          <span class="cat-emoji" aria-hidden="true">${esc(c.emoji)}</span><span class="cat-name">${esc(c.ar)}</span>
          <span class="cat-meter"><i></i></span></button>`; }).join("")}</div>`;
    root.querySelector("[data-say-title]").addEventListener("click", () => audio.play({ file: "menu/words.mp3", text: "كَلِماتي" }));
    root.querySelectorAll("[data-cat]").forEach((b) => b.addEventListener("click", () => {
      const c = vocab.catById.get(b.dataset.cat);
      audio.play({ file: `cats/${c.id}.mp3`, text: c.ar });
      setTimeout(() => go("words-" + c.id), 450);
    }));
    return;
  }
  const ws = wordsOfCat(cat.id);
  root.innerHTML = `${header({ title: cat.ar, back: "words" })}
    <div class="word-grid" style="--tile:${esc(cat.color)}">${ws.map((w) => `<button class="word-tile ${known(w) ? "is-known" : ""}" data-id="${esc(w.id)}" aria-label="${esc(w.ar)}">
      <span class="wt-pic" aria-hidden="true">${esc(w.emoji || "💬")}</span><span class="wt-ar">${esc(w.vow || w.ar)}</span></button>`).join("")}</div>`;
  root.querySelector("[data-say-title]").addEventListener("click", () => audio.play({ file: `cats/${cat.id}.mp3`, text: cat.ar }));
  let lastTap = { id: null, t: 0 };
  root.querySelectorAll(".word-tile").forEach((b) => b.addEventListener("click", () => {
    const w = vocab.byId.get(b.dataset.id);
    // İlk dokunuş: kelime; aynı kelimeye tekrar dokunuş: örnek cümle.
    const again = lastTap.id === w.id && Date.now() - lastTap.t < 4000;
    audio.play(again ? sentClip(w) : wordClip(w));
    lastTap = { id: w.id, t: Date.now() };
    b.classList.remove("pressed"); void b.offsetWidth; b.classList.add("pressed");
    progress.seen("word:" + w.id, "word");
  }));
}
