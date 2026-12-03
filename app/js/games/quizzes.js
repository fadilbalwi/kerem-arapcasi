// Soru-cevap mekaniğiyle çalışan oyunların soru üreticileri (ui/quiz.js biçiminde).
// Saf fonksiyonlardır: bağlamdan (ctx) soru listesi üretir; test edilebilir.
import { letterClip, letterHarakat } from "../core/content.js";
import { wordClip, sentClip, whereClip } from "../core/vocab.js";
import { distractors, pictured } from "../engines/lesson.js";
import { priority } from "../engines/srs.js";
import { esc } from "../ui/dom.js";
import { ROUND, shuffle, pickOne, firstLetter } from "./engine.js";

const wOpt = (w) => ({ key: w.id, pic: w.emoji, label: w.ar, clip: wordClip(w) });
const lOpt = (l) => ({ key: l.id, pic: l.char, label: l.name_ar, clip: letterClip.name(l), style: "letter" });
/** Oyunun soru cümlesi: games/<oyun>-ask.mp3 (tools/voice-manifest.mjs ile aynı ad). */
const gameAsk = (game) => ({ file: `games/${game.id}-ask.mp3`, text: game.ask });

/** Tekrar önceliğine göre harf seçimi (rastgelelik eklenir). */
function pickLetters(ctx, n, filter = () => true) {
  return ctx.letters.filter(filter)
    .map((l) => ({ l, p: priority(ctx.lItems.get("letter:" + l.id), ctx.now) + Math.random() * 20 }))
    .sort((a, b) => b.p - a.p).slice(0, n).map((x) => x.l);
}
const otherLetters = (ctx, target, n, filter = () => true) => shuffle(ctx.letters.filter((l) => l.id !== target.id && filter(l))).slice(0, n);
const targets = (ctx, n = ROUND) => shuffle(ctx.pool.slice(0, Math.max(n * 2, 12))).slice(0, n);
const pools = (ctx, w) => [ctx.pool.filter((x) => x.cat === w.cat), ctx.pool, ctx.words];

export const GEN = {
  /** Kelimeyi dinle, resmi bul. */
  listen(ctx) {
    return targets(ctx).map((w) => ({ id: "word:" + w.id, kind: "word", answer: w.id, ask: whereClip(w),
      options: [w, ...distractors(w, pools(ctx, w), ctx.nOpt - 1)].map(wOpt) }));
  },
  /** Resmi gör, kelimenin ilk harfini bul. */
  first(ctx, game) {
    const ws = ctx.pool.filter((w) => firstLetter(w, ctx.letters));
    return shuffle(ws).slice(0, ROUND).map((w) => {
      const l = firstLetter(w, ctx.letters);
      return { id: "letter:" + l.id, kind: "letter", answer: l.id, ask: [wordClip(w), gameAsk(game)],
        show: `<div class="q-pic">${esc(w.emoji)}</div>`, options: [l, ...otherLetters(ctx, l, ctx.nOpt - 1)].map(lOpt) };
    });
  },
  /** Harfin sesini dinle (بَ), harfi bul. */
  sound(ctx) {
    return pickLetters(ctx, ROUND).map((l) => ({ id: "letter:" + l.id, kind: "letter", answer: l.id, ask: letterClip.sound(l),
      options: [l, ...otherLetters(ctx, l, ctx.nOpt - 1)].map(lOpt) }));
  },
  /** بَ بِ بُ: duyduğun harekeyi bul. */
  harakat(ctx) {
    const n = Math.min(Math.max(ctx.nOpt, 2), 3);
    return pickLetters(ctx, ROUND).map((l) => {
      const hs = letterHarakat(l).slice(0, 3); // fetha, kesra, damme
      const pick = shuffle(hs).slice(0, n), t = pickOne(pick);
      return { id: "letter:" + l.id, kind: "letter", answer: t.key, ask: t.clip,
        options: pick.map((h) => ({ key: h.key, pic: h.text, label: h.label, clip: h.clip, style: "letter" })) };
    });
  },
  /** Resimleri say, sayıyı bul. Sayı kelimeleri kelime listesinden gelir (sayılar kategorisi, 1️⃣…🔟). */
  count(ctx, game, extra) {
    const KEYCAP = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣", "9️⃣", "🔟"];
    const nums = KEYCAP.map((k, i) => ({ n: i + 1, w: ctx.words.find((w) => w.emoji === k) })).filter((x) => x.w);
    const max = ctx.nOpt === 2 ? 5 : ctx.nOpt === 3 ? 7 : 10;
    const avail = nums.filter((x) => x.n <= max);
    const COUNTABLE = new Set(["animals", "fruitveg", "food", "toys", "transport", "nature"]);
    const things = ctx.words.filter((w) => pictured(w) && COUNTABLE.has(w.cat) && w.lvl <= Math.max(ctx.level, 2));
    return shuffle(avail).slice(0, ROUND).map(({ n, w }) => {
      const thing = pickOne(things);
      const others = shuffle(avail.filter((x) => x.n !== n)).slice(0, ctx.nOpt - 1);
      return { id: "word:" + w.id, kind: "word", answer: String(n), ask: gameAsk(game),
        show: `<div class="q-count">${Array.from({ length: n }, () => `<span>${esc(thing.emoji)}</span>`).join("")}</div>`,
        options: [{ n, w }, ...others].map((x) => ({ key: String(x.n), pic: extra.numerals[x.n], label: x.w.ar, clip: wordClip(x.w), style: "num" })) };
    });
  },
  /** Üçü aynı gruptan, biri farklı: farklı olanı bul. */
  odd(ctx, game) {
    const n = Math.max(3, ctx.nOpt);
    const base = ctx.words.filter((w) => pictured(w) && w.lvl <= Math.max(ctx.level, 2));
    const byCat = new Map();
    base.forEach((w) => { if (!byCat.has(w.cat)) byCat.set(w.cat, []); byCat.get(w.cat).push(w); });
    const cats = [...byCat.keys()].filter((c) => byCat.get(c).length >= n);
    const qs = [];
    for (let i = 0; i < ROUND && cats.length >= 2; i++) {
      const [a, b] = shuffle(cats);
      const group = distractors({ id: "", emoji: "" }, [byCat.get(a)], n - 1);
      const odd = distractors({ id: "", emoji: "" }, [byCat.get(b).filter((w) => !group.some((g) => g.emoji === w.emoji))], 1)[0];
      if (group.length < n - 1 || !odd) continue;
      qs.push({ id: "word:" + odd.id, kind: "word", answer: odd.id, ask: gameAsk(game), options: [...group, odd].map(wOpt) });
    }
    return qs;
  },
  /** Örnek cümleyi dinle, resmi bul. */
  sentence(ctx) {
    return targets(ctx).map((w) => ({ id: "word:" + w.id, kind: "word", answer: w.id, ask: sentClip(w), skill: "comprehension",
      options: [w, ...distractors(w, pools(ctx, w), ctx.nOpt - 1)].map(wOpt) }));
  },
  /** Alfabe treni: iki harften sonra hangisi gelir? */
  train(ctx, game) {
    const starts = shuffle(Array.from({ length: 26 }, (_, i) => i)).slice(0, ROUND);
    return starts.map((i) => {
      const [a, b, t] = [ctx.letters[i], ctx.letters[i + 1], ctx.letters[i + 2]];
      return { id: "letter:" + t.id, kind: "letter", answer: t.id, skill: "alphabet",
        ask: { file: `games/train-${t.id}.mp3`, text: `${a.say_name}، ${b.say_name}… ${game.ask}` },
        show: `<div class="q-train"><span>${esc(a.char)}</span><span>${esc(b.char)}</span><span class="q-mark">؟</span></div>`,
        options: [t, ...otherLetters(ctx, t, ctx.nOpt - 1)].map(lOpt) };
    });
  },
  /** Kelimeyi duy, resme bak: doğru mu? */
  truefalse(ctx) {
    return targets(ctx).map((w) => {
      const same = Math.random() < 0.5;
      const shown = same ? w : distractors(w, pools(ctx, w), 1)[0] || w;
      const ok = shown.id === w.id;
      return { id: "word:" + w.id, kind: "word", answer: ok ? "yes" : "no", ask: wordClip(w), keepOrder: true,
        show: `<div class="q-pic">${esc(shown.emoji)}</div>`,
        options: [{ key: "yes", pic: "✅", label: "صح", clip: { file: "games/truefalse-yes.mp3", text: "صَحّ" } }, { key: "no", pic: "❌", label: "غلط", clip: { file: "games/truefalse-no.mp3", text: "غَلَط" } }] };
    });
  },
  /** Gölgeye bak, sahibini bul. */
  shadow(ctx, game) {
    return targets(ctx).map((w) => ({ id: "word:" + w.id, kind: "word", answer: w.id, skill: "visual", ask: gameAsk(game),
      show: `<div class="q-pic q-shadow" aria-hidden="true">${esc(w.emoji)}</div>`,
      options: [w, ...distractors(w, pools(ctx, w), ctx.nOpt - 1)].map(wOpt) }));
  },
  /** Resimleri gör, biri kaybolur: hangisi? */
  missing(ctx, game) {
    const k = ctx.nOpt + 1;
    const qs = [];
    for (let i = 0; i < 4; i++) {
      const set = distractors({ id: "", emoji: "" }, [shuffle(ctx.pool)], k);
      if (set.length < k) break;
      const gone = pickOne(set);
      const others = distractors({ id: "", emoji: "" }, [ctx.pool.filter((w) => !set.some((s) => s.emoji === w.emoji))], Math.max(1, ctx.nOpt - 1));
      qs.push({ id: "word:" + gone.id, kind: "word", answer: gone.id, skill: "memory", ask: gameAsk(game),
        preview: `<div class="q-row">${set.map((w, j) => `<button class="q-tile" data-clip="${j}" aria-label="${esc(w.ar)}">${esc(w.emoji)}</button>`).join("")}</div>`,
        previewClips: set.map(wordClip), previewAsk: { file: "games/missing-look.mp3", text: "شوف منيح!" },
        show: `<div class="q-row">${set.map((w) => `<span class="q-tile">${w === gone ? "❓" : esc(w.emoji)}</span>`).join("")}</div>`,
        options: [gone, ...others.slice(0, ctx.nOpt - 1)].map(wOpt) });
    }
    return qs;
  },
  /** Örüntü: 🍎🍌🍎🍌🍎 ? */
  pattern(ctx, game) {
    const PAT = [["A", "B"], ["A", "A", "B"], ["A", "B", "C"], ["A", "B", "B"]];
    const qs = [];
    for (let i = 0; i < ROUND; i++) {
      const pat = ctx.nOpt === 2 ? PAT[i % 2 === 0 ? 0 : 1] : pickOne(PAT);
      const ws = distractors({ id: "", emoji: "" }, [shuffle(ctx.pool)], 3);
      if (ws.length < 3) break;
      const m = { A: ws[0], B: ws[1], C: ws[2] };
      const seq = Array.from({ length: pat.length * 2 + 1 }, (_, j) => m[pat[j % pat.length]]);
      const ans = seq.pop();
      const used = [...new Set(pat)].map((x) => m[x]);
      const opts = [...new Set([ans, ...used, ws[2]])].slice(0, Math.max(2, Math.min(ctx.nOpt, 3)));
      if (!opts.includes(ans)) opts[0] = ans;
      qs.push({ id: "pattern", kind: "logic", record: false, answer: ans.id, ask: gameAsk(game),
        show: `<div class="q-row q-seq">${seq.map((w) => `<span class="q-tile">${esc(w.emoji)}</span>`).join("")}<span class="q-tile q-mark">؟</span></div>`,
        options: opts.map(wOpt) });
    }
    return qs;
  },
  /** Harfi duy, o harfle başlayan resmi bul. */
  startswith(ctx) {
    const byL = new Map();
    ctx.pool.concat(ctx.words.filter((w) => pictured(w) && w.lvl <= ctx.level + 1)).forEach((w) => {
      const l = firstLetter(w, ctx.letters); if (!l) return;
      if (!byL.has(l.id)) byL.set(l.id, []);
      if (!byL.get(l.id).includes(w)) byL.get(l.id).push(w);
    });
    const ls = pickLetters(ctx, 28, (l) => byL.has(l.id)).slice(0, ROUND);
    return ls.map((l) => {
      const w = pickOne(byL.get(l.id));
      const wrong = distractors(w, [ctx.pool.filter((x) => firstLetter(x, ctx.letters)?.id !== l.id)], ctx.nOpt - 1);
      return { id: "letter:" + l.id, kind: "letter", answer: w.id, skill: "phonics",
        ask: { file: `games/startswith-${l.id}.mp3`, text: `شو بيبَلِّش بْحَرْف ${l.say_name}؟` },
        show: `<div class="q-letter">${esc(l.char)}</div>`, options: [w, ...wrong].map(wOpt) };
    });
  },
};
