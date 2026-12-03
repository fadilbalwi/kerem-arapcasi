// Soru-cevap dışındaki oyun mekanikleri: hafıza kartları, eşleştirme, balonlar, kelime kurma, sepetlere ayırma.
// Ortak kurallar: süre yok, ceza yok; yanlışta nazik ses ve teşvik; yalnızca ilk deneme kaydedilir.
import { audio } from "../core/audio.js";
import { sfx } from "../core/sfx.js";
import { letterClip, letterForms } from "../core/content.js";
import { wordClip } from "../core/vocab.js";
import { progress } from "../engines/progress.js";
import { distractors, pictured } from "../engines/lesson.js";
import { settings } from "../core/settings.js";
import { mountAvatar } from "../ui/avatar.js";
import { ICONS } from "../ui/icons.js";
import { esc } from "../ui/dom.js";
import { ROUND, shuffle, pickOne, toLetters } from "./engine.js";

const EMPTY = { id: "", emoji: "" };
function shell(el, title = "") {
  el.innerHTML = `<div class="game board" data-question="0">
    <div class="game-prompt"><div class="b-av"></div>${title}</div><div class="b-area"></div></div>`;
  return { game: el.querySelector(".game"), area: el.querySelector(".b-area"), av: mountAvatar(el.querySelector(".b-av"), { compact: true }) };
}
const wiggle = (b) => { b.classList.remove("no"); void b.offsetWidth; b.classList.add("no"); sfx.gentle(); };

/** Hafıza kartları: aynı resmin iki kartını bul. Kayıt: eşleşen kelimeler "görüldü" sayılır. */
export function memory(el, ctx, { onDone, items }) {
  const pairs = ctx.nOpt === 2 ? 3 : ctx.nOpt === 3 ? 4 : 6;
  // items verilirse (aile fotoğrafları) onlar kullanılır: { id, img, clip }
  const ws = items ? items.slice(0, Math.max(2, Math.min(items.length, pairs + 1))) : distractors(EMPTY, [shuffle(ctx.pool)], pairs);
  const cards = shuffle([...ws, ...ws].map((w, i) => ({ w, i })));
  const { game, area, av } = shell(el);
  area.innerHTML = `<div class="mem mem-${cards.length}">${cards.map((c) => `<button class="mem-card" data-id="${esc(c.w.id)}" aria-label="بطاقة"><span class="mem-face">${c.w.img ? `<img src="${esc(c.w.img)}" alt="">` : esc(c.w.emoji)}</span><span class="mem-back">${ICONS.star}</span></button>`).join("")}</div>`;
  let open = [], found = 0, busy = false, t;
  area.querySelectorAll(".mem-card").forEach((b) => b.addEventListener("click", () => {
    if (busy || b.classList.contains("up")) return;
    b.classList.add("up"); open.push(b); sfx.tap();
    const w = ws.find((x) => x.id === b.dataset.id); audio.play(w.clip || wordClip(w));
    if (open.length < 2) return;
    const [a, c] = open; open = [];
    if (a.dataset.id === c.dataset.id) {
      a.classList.add("ok"); c.classList.add("ok"); found++; sfx.correct();
      if (!items) progress.seen("word:" + w.id, "word");
      game.dataset.found = found;
      if (found === ws.length) { av.praise(); game.dataset.done = "1"; t = setTimeout(() => onDone({ score: found, total: found }), 1200); }
    } else { busy = true; t = setTimeout(() => { a.classList.remove("up"); c.classList.remove("up"); busy = false; }, 1000); }
  }));
  setTimeout(() => audio.play({ file: "games/memory-ask.mp3", text: "دَوِّر عَ الصّور المِتْشابْهة" }), 250);
  return () => clearTimeout(t);
}

/** Eşleştirme: harfin tek başına biçimi ↔ kelime içindeki biçimi. Önce soldan, sonra sağdan seç. */
export function forms(el, ctx, { onDone }) {
  const n = Math.max(3, ctx.nOpt);
  const boards = [shuffle(ctx.letters).slice(0, n), shuffle(ctx.letters).slice(0, n)];
  const { game, area, av } = shell(el);
  let bi = 0, score = 0, total = 0;
  function board() {
    const ls = boards[bi];
    const right = shuffle(ls.map((l) => { const f = letterForms(l).filter((x) => x.ok && x.key !== "isolated"); return { l, f: pickOne(f) }; }));
    area.innerHTML = `<div class="pairs"><div class="pair-col">${ls.map((l) => `<button class="pair" data-side="a" data-id="${l.id}" aria-label="${esc(l.name_ar)}">${esc(l.char)}</button>`).join("")}</div>
      <div class="pair-col">${right.map((r) => `<button class="pair" data-side="b" data-id="${r.l.id}" aria-label="${esc(r.l.name_ar)}">${esc(r.f.text)}</button>`).join("")}</div></div>`;
    game.dataset.question = bi;
    let sel = null, left = ls.length;
    const tried = new Set();
    area.querySelectorAll(".pair").forEach((b) => b.addEventListener("click", () => {
      if (b.classList.contains("ok")) return;
      if (b.dataset.side === "a") { area.querySelectorAll('[data-side="a"]').forEach((x) => x.classList.remove("sel")); b.classList.add("sel"); sel = b; sfx.tap();
        audio.play(letterClip.name(ctx.letters.find((l) => l.id === b.dataset.id))); return; }
      if (!sel) { wiggle(b); return; }
      const id = sel.dataset.id, first = !tried.has(id);
      tried.add(id);
      if (b.dataset.id === id) {
        sel.classList.add("ok"); b.classList.add("ok"); sel.classList.remove("sel"); sel = null; sfx.correct();
        if (first) { score++; progress.answer("letter:" + id, "letter", { correct: true, game: "forms", skill: "reading" }); }
        total++;
        if (--left === 0) { av.praise(); bi++; setTimeout(() => (bi < boards.length ? board() : (game.dataset.done = "1", onDone({ score, total }))), 1200); }
      } else {
        if (first) progress.answer("letter:" + id, "letter", { correct: false, game: "forms", skill: "reading" });
        wiggle(b); setTimeout(() => av.encourage(), 700);
      }
    }));
  }
  board();
  setTimeout(() => audio.play({ file: "games/forms-ask.mp3", text: "وَصِّل كُل حَرْف بْشَكْلو" }), 250);
}

/** Balonlar: söylenen harfin balonunu patlat. Balonlar yavaşça yükselir ve döner; süre sınırı yoktur. */
export function balloons(el, ctx, { onDone }) {
  const order = shuffle(ctx.letters).slice(0, ROUND);
  const { game, area, av } = shell(el, `<button class="round-btn big b-repeat" aria-label="اسمع مرة تانية">${ICONS.speaker}</button>`);
  const calm = settings.get().reduceMotion || matchMedia("(prefers-reduced-motion: reduce)").matches;
  let q = 0, score = 0, t;
  const ask = () => audio.play({ file: `lines/where_letter-${order[q].id}.mp3`, text: `وين حَرْف ${order[q].say_name}؟` });
  el.querySelector(".b-repeat").addEventListener("click", ask);
  function round() {
    const target = order[q];
    game.dataset.question = q; game.dataset.target = target.id;
    const ls = shuffle([target, ...shuffle(ctx.letters.filter((l) => l.id !== target.id)).slice(0, ctx.nOpt + 1)]);
    const COLORS = ["#FF6B4A", "#3D8BFF", "#22A96B", "#FFC23D", "#8C5CF2", "#F25C9A"];
    area.innerHTML = `<div class="sky ${calm ? "calm" : ""}">${ls.map((l, i) => `<button class="balloon" data-id="${l.id}" aria-label="${esc(l.name_ar)}"
      style="--x:${(i + 0.5) * (100 / ls.length)}%;--c:${COLORS[i % COLORS.length]};--d:${9 + (i % 3) * 2}s;--delay:-${(i * 2.3) % 9}s">${esc(l.char)}</button>`).join("")}</div>`;
    let first = true, locked = false;
    area.querySelectorAll(".balloon").forEach((b) => b.addEventListener("click", () => {
      if (locked) return;
      if (b.dataset.id === target.id) {
        locked = true; b.classList.add("pop"); sfx.correct(); av.praise();
        if (first) score++;
        const saved = first ? progress.answer("letter:" + target.id, "letter", { correct: true, game: "balloons", skill: "listening" }) : Promise.resolve();
        t = setTimeout(() => saved.then(() => { q++; q < order.length ? (round(), ask()) : (game.dataset.done = "1", onDone({ score, total: order.length })); }), 1200);
      } else {
        if (first) progress.answer("letter:" + target.id, "letter", { correct: false, game: "balloons", skill: "listening" });
        first = false; wiggle(b); audio.play(letterClip.name(ctx.letters.find((l) => l.id === b.dataset.id)));
      }
    }));
  }
  round(); setTimeout(ask, 250);
  return () => clearTimeout(t);
}

/** Kelime kur: resmin kelimesini harf harf diz (sağdan sola). Harf sayısı zorlukla artar. */
export function build(el, ctx, { onDone }) {
  const maxLen = ctx.nOpt === 2 ? 3 : ctx.nOpt === 3 ? 4 : 5;
  const cands = shuffle(ctx.pool.concat(ctx.levelWords.filter(pictured)))
    .map((w) => ({ w, ls: toLetters(w.ar, ctx.letters) })).filter((x) => x.ls && x.ls.length >= 2 && x.ls.length <= maxLen);
  const seen = new Set(), list = [];
  for (const c of cands) if (!seen.has(c.w.id) && list.length < 4) { seen.add(c.w.id); list.push(c); }
  const { game, area, av } = shell(el, `<button class="round-btn big b-repeat" aria-label="اسمع">${ICONS.speaker}</button>`);
  let q = 0, score = 0, t;
  const say = () => audio.play(wordClip(list[q].w));
  el.querySelector(".b-repeat").addEventListener("click", say);
  function round() {
    const { w, ls } = list[q];
    game.dataset.question = q; game.dataset.target = w.id; game.dataset.answer = ls.map((l) => l.id).join(",");
    const extra = shuffle(ctx.letters.filter((l) => !ls.includes(l))).slice(0, Math.max(0, ctx.nOpt - 2));
    const tiles = shuffle([...ls.map((l, i) => ({ l, i })), ...extra.map((l) => ({ l, i: -1 }))]);
    area.innerHTML = `<div class="q-pic">${esc(w.emoji)}</div>
      <div class="slots">${ls.map(() => `<span class="slot"></span>`).join("")}</div>
      <div class="tiles">${tiles.map((x, k) => `<button class="tile" data-k="${k}" data-id="${x.l.id}" aria-label="${esc(x.l.name_ar)}">${esc(x.l.char)}</button>`).join("")}</div>`;
    let pos = 0, clean = true;
    const slots = area.querySelectorAll(".slot");
    area.querySelectorAll(".tile").forEach((b) => b.addEventListener("click", () => {
      if (b.disabled || pos >= ls.length) return;
      if (b.dataset.id === ls[pos].id) {
        b.disabled = true; b.classList.add("used"); slots[pos].textContent = ls[pos].char; slots[pos].classList.add("ok"); sfx.tap();
        audio.play(letterClip.sound(ls[pos])); pos++;
        if (pos === ls.length) {
          area.querySelector(".slots").innerHTML = `<span class="built">${esc(w.vow || w.ar)}</span>`;
          sfx.correct(); av.praise(); if (clean) score++;
          const saved = progress.answer("word:" + w.id, "word", { correct: clean, game: "build", skill: "spelling" });
          t = setTimeout(() => { say(); t = setTimeout(() => saved.then(() => { q++; q < list.length ? (round(), say()) : (game.dataset.done = "1", onDone({ score, total: list.length })); }), 1500); }, 300);
        }
      } else { clean = false; wiggle(b); }
    }));
  }
  if (!list.length) { game.dataset.done = "1"; onDone({ score: 0, total: 0 }); return; }
  round(); setTimeout(say, 250);
  return () => clearTimeout(t);
}

/** Sepetlere ayır: resim hangi gruba ait? */
export function sort(el, ctx, { onDone, game: g }) {
  const base = ctx.words.filter((w) => pictured(w) && w.lvl <= Math.max(ctx.level, 2));
  const byCat = new Map();
  base.forEach((w) => { if (!byCat.has(w.cat)) byCat.set(w.cat, []); byCat.get(w.cat).push(w); });
  const ok = [...byCat.keys()].filter((c) => byCat.get(c).length >= 3);
  const [ca, cb] = shuffle(ok).map((id) => ctx.cats.find((c) => c.id === id));
  const items = shuffle([...distractors(EMPTY, [shuffle(byCat.get(ca.id))], 3), ...distractors(EMPTY, [shuffle(byCat.get(cb.id))], 3)]);
  const { game, area, av } = shell(el);
  let q = 0, score = 0, t;
  area.innerHTML = `<div class="sort-item"></div><div class="baskets">${[ca, cb].map((c) => `<button class="basket" data-cat="${c.id}" style="--tile:${esc(c.color)}" aria-label="${esc(c.ar)}"><span class="cat-emoji">${esc(c.emoji)}</span><span>🧺</span></button>`).join("")}</div>`;
  const itemEl = area.querySelector(".sort-item");
  function show() {
    const w = items[q]; game.dataset.question = q; game.dataset.target = w.cat;
    itemEl.innerHTML = `<button class="q-pic" aria-label="${esc(w.ar)}">${esc(w.emoji)}</button>`;
    itemEl.querySelector("button").addEventListener("click", () => audio.play(wordClip(w)));
    audio.play(wordClip(w));
  }
  let first = true, locked = false;
  area.querySelectorAll(".basket").forEach((b) => b.addEventListener("click", () => {
    if (locked) return;
    const w = items[q];
    audio.play({ file: `cats/${b.dataset.cat}.mp3`, text: ctx.cats.find((c) => c.id === b.dataset.cat).ar });
    if (b.dataset.cat === w.cat) {
      locked = true; b.classList.add("ok"); sfx.correct(); if (first) score++;
      const saved = progress.answer("word:" + w.id, "word", { correct: first, game: "sort", skill: "vocabulary" });
      t = setTimeout(() => saved.then(() => { b.classList.remove("ok"); q++; first = true; locked = false; q < items.length ? show() : (game.dataset.done = "1", onDone({ score, total: items.length })); }), 900);
    } else { first = false; wiggle(b); setTimeout(() => av.encourage(), 600); }
  }));
  show();
  return () => clearTimeout(t);
}
