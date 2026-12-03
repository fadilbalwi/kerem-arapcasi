// Aşama 3 uçtan uca testi: yolculuk, ders, tekrar, kelimeler, seviye testi, harekeler, ebeveyn kelime sekmesi.
const { chromium, devices } = require("playwright");
const { spawn } = require("child_process");
const path = require("path");
const voiceCheck = require("./voice-check.cjs");

const PORT = 4198, URL = `http://localhost:${PORT}/`;
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); console.log(`${ok ? "✔" : "✘"} ${name}${detail ? " — " + detail : ""}`); };

(async () => {
  const server = spawn("node", [path.join(__dirname, "../tools/serve.mjs"), String(PORT)], { stdio: "ignore" });
  await new Promise((r) => setTimeout(r, 500));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices["iPhone 13"], reducedMotion: "reduce" });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  // Ödül kutlaması açıksa önce kapatılır (çocuk da "تمام" ile kapatır).
  const closeRewards = async () => { for (let i = 0; i < 20 && (await page.$(".reward-overlay")); i++) await page.click(".reward-ok", { force: true }); };
  const tap = async (sel) => { await closeRewards(); return page.click(sel, { force: true }); };
  const K = (fn, arg) => page.evaluate(fn, arg);
  const hash = (h) => K((h) => (location.hash = h), h);
  const wordItems = () => K(async () => (await window.__kerem.db.allItems()).filter((i) => i.kind === "word"));

  // Soruları cevapla. wrongFirst: ilk soruda önce yanlış seçenek.
  async function answerQuiz(sel, { wrongFirst = false, wrongAt = () => false } = {}) {
    for (let i = 0; ; i++) {
      const st = await page.waitForFunction((sel) => { const g = document.querySelector(sel + " .game"); if (!g) return { done: true };
        if (g.dataset.done) return { done: true }; return g.querySelector(".opt:not(.ok):not(.chosen)") ? { q: g.dataset.question, t: g.dataset.target } : null; }, sel).then((h) => h.jsonValue());
      if (st.done) return;
      if ((wrongFirst && i === 0) || wrongAt(i)) await tap(`${sel} .opt:not([data-key="${st.t}"])`);
      if (!(await K((sel) => document.querySelector(sel + " .game")?.dataset.done, sel)) && !(await page.$(`${sel} .opt.chosen`))) await tap(`${sel} .opt[data-key="${st.t}"]`);
      await page.waitForFunction(([sel, q]) => { const g = document.querySelector(sel + " .game"); return !g || g.dataset.done || g.dataset.question !== q; }, [sel, st.q], { timeout: 5000 });
    }
  }

  try {
    await page.goto(URL);
    await tap("#sp-start");
    await page.waitForSelector(".menu-grid");
    const V = await K(() => ({ n: window.__kerem.vocab.words.length, levels: window.__kerem.vocab.levels, cats: window.__kerem.vocab.cats.length }));
    check("Kelime listesi yüklendi", V.n >= 100 && V.levels >= 1, `${V.n} kelime, ${V.levels} seviye`);

    // Yolculuk
    await tap('.menu-tile[data-id="journey"]');
    await page.waitForSelector(".path");
    check("Yolculukta seviye sayısı kadar taş", (await page.$$(".stone")).length === V.levels);
    check("Başlangıç seviyesi 1", await K(() => document.querySelector(".stone-now [data-level]")?.dataset.level === "1"));

    // Ders 1
    await tap(".stone-now button");
    await page.waitForSelector('.lesson[data-phase="cards"]');
    const cardIds = [];
    for (let i = 0; i < 5; i++) {
      cardIds.push(await K(() => document.querySelector(".lesson").dataset.word));
      check(`Kart ${i + 1}: resim/kelime ve cümle var`, await K(() => document.querySelector(".word-big-ar").textContent.length > 0 && document.querySelector(".sent-card span").textContent.length > 3));
      await tap("#wc-next");
    }
    const expected = await K(() => window.__kerem.vocab.words.filter((w) => w.lvl === 1).sort((a, b) => a.ord - b.ord).slice(0, 5).map((w) => w.id));
    check("İlk ders seviye sırasındaki ilk 5 kelime", JSON.stringify(cardIds) === JSON.stringify(expected), cardIds.join(","));
    await page.waitForSelector('.lesson[data-phase="quiz"]');
    const nPictured = await K((ids) => ids.filter((id) => window.__kerem.vocab.byId.get(id).emoji).length, cardIds);
    check("Kontrol: resimli her kelime için bir soru", (await page.$$(".lesson .progress-dots i")).length === nPictured, String(nPictured));
    check("Başlangıçta 2 seçenek", (await page.$$(".lesson .opt")).length === 2);
    const firstTarget = await K(() => document.querySelector(".lesson .game").dataset.target);
    const starsBefore = await K(() => window.__kerem.progress.stars());
    await answerQuiz(".lesson", { wrongFirst: true });
    await page.waitForSelector(".celebrate");
    const items = await wordItems();
    const it = (id) => items.find((x) => x.id === "word:" + id);
    check("Yanlış ilk deneme yanlış olarak kaydedildi", it(firstTarget)?.wrong === 1 && it(firstTarget)?.correct === 0);
    const okCount = cardIds.filter((id) => it(id)?.correct === 1).length;
    check("Diğer resimli kelimeler doğru kaydedildi", okCount === nPictured - 1, `${okCount}`);
    check("Yıldız = ilk denemede doğru sayısı", (await K(() => window.__kerem.progress.stars())) - starsBefore === nPictured - 1);
    check("Ders olayı kaydedildi", await K(async () => (await window.__kerem.db.allEvents()).filter((e) => e.type === "lesson_done").length === 1));

    // Ders 2: sonraki kelimeler (emojisiz kelimeler cevapsız kaldığı için yeniden gelebilir)
    await hash("journey"); await page.waitForSelector(".path");
    await tap(".stone-now button");
    await page.waitForSelector('.lesson[data-phase="cards"]');
    const next = await K(() => document.querySelector(".lesson").dataset.word);
    const answeredIds = new Set(items.filter((i) => i.correct + i.wrong > 0).map((i) => i.id.slice(5)));
    check("Ders 2 çalışılmamış kelimeyle başlıyor", !answeredIds.has(next), next);

    // Tekrar: yanlış bilinen kelime sorulur
    await hash("review"); await page.waitForSelector(".review .game");
    check("Tekrar modu: zamanı gelen", await K(() => document.querySelector(".review").dataset.mode === "due"));
    const targets = [];
    for (;;) { const t = await K(() => { const g = document.querySelector(".review .game"); return g && !g.dataset.done ? g.dataset.target : null; }); if (!t) break; targets.push(t);
      await tap(`.review .opt[data-key="${t}"]`); await page.waitForFunction((n) => { const g = document.querySelector(".review .game"); return !g || g.dataset.done || +g.dataset.question >= n; }, targets.length, { timeout: 5000 }); }
    check("Yanlış bilinen kelime tekrarda soruldu", targets.includes(firstTarget), targets.join(","));
    await page.waitForSelector(".celebrate");

    // Kelimelerim
    await hash("words"); await page.waitForSelector(".cat-grid");
    check("20 kategori", (await page.$$(".cat-tile")).length === V.cats);
    const fam = await K(() => window.__kerem.vocab.words.filter((w) => w.cat === "family").length);
    await tap('.cat-tile[data-cat="family"]'); await page.waitForSelector(".word-grid");
    check("Aile kategorisinde tüm kelimeler", (await page.$$(".word-tile")).length === fam, String(fam));
    await tap(".word-tile"); await tap(".word-tile");
    check("Kelimeye dokunmak hata vermiyor", errors.length === 0, errors.join("; "));

    // Harekeler
    await hash("letter-L02"); await page.waitForSelector(".harakat");
    const hs = await page.$$eval(".haraka-char", (e) => e.map((x) => x.textContent));
    check("Be harekeleri: بَ بِ بُ بْ", hs.join(" ") === "بَ بِ بُ بْ", hs.join(" "));
    await closeRewards();
    for (const b of await page.$$(".haraka")) await b.click({ force: true });
    await hash("letter-L01"); await page.waitForFunction(() => document.querySelector(".big-letter")?.textContent === "ا");
    check("Elif harekeleri hemzeli", (await page.$$eval(".haraka-char", (e) => e.map((x) => x.textContent))).join(" ") === "أَ إِ أُ أْ");

    // Seviye testi: 1 ve 2 geçilir, 3'te kalınır
    if (V.levels >= 3) {
      await hash("placement"); await page.waitForSelector(".placement .game");
      for (;;) {
        const st = await K(() => { const g = document.querySelector(".placement .game"); return g && !g.dataset.done ? { lvl: +document.querySelector(".placement").dataset.level, t: g.dataset.target, q: g.dataset.question } : null; });
        if (!st) break;
        await tap(st.lvl >= 3 ? `.placement .opt:not([data-key="${st.t}"])` : `.placement .opt[data-key="${st.t}"]`);
        await page.waitForFunction((st) => { const g = document.querySelector(".placement .game"); return !g || g.dataset.done || g.dataset.question !== st.q || +document.querySelector(".placement").dataset.level !== st.lvl; }, st, { timeout: 5000 });
      }
      await page.waitForSelector(".celebrate");
      const lv = await K(async () => [await window.__kerem.db.get("vocabLevel"), await window.__kerem.db.get("placedLevel")]);
      check("Seviye testi: 3. seviyeden başlar", lv[0] === 3 && lv[1] === 2, lv.join("/"));
      await hash("journey"); await page.waitForSelector(".path");
      check("Atlanan seviyeler ayrı gösteriliyor", await K(() => document.querySelector('[data-level="3"]').closest(".stone").classList.contains("stone-now") && document.querySelector('[data-level="1"]').closest(".stone").classList.contains("stone-skipped")));
    }

    // Ebeveyn kelime sekmesi
    await hash("parent"); await page.waitForSelector(".pin-pad");
    for (const d of "12341234") await tap(`.pin-pad [data-k="${d}"]`);
    await page.waitForSelector(".parent");
    await tap('[data-tab="5"]');
    const txt = await page.textContent('[data-panel="5"]');
    check("Ebeveyn: kelime sekmesi seviyeyi ve tabloları gösteriyor", txt.includes("Şu anki seviye") && (await page.$$('[data-panel="5"] tbody tr')).length === V.levels + V.cats);
    check("Ebeveyn: atlanan seviyeler öğrenildi sayılmıyor", txt.includes("öğrenildi sayılmaz") || V.levels < 3);
    await page.selectOption("#w-level", "2");
    await page.waitForFunction(() => document.querySelector("#w-msg").textContent.length > 0);
    check("Ebeveyn seviyeyi elle değiştirebiliyor", (await K(() => window.__kerem.db.get("vocabLevel"))) === 2);
    await tap("#p-exit");

    // Taşma
    for (const w of [320, 390]) {
      await page.setViewportSize({ width: w, height: 760 });
      const over = [];
      for (const h of ["journey", "lesson-1", "words", "words-animals", "review", "letter-L28"]) {
        await hash(h); await page.waitForTimeout(300);
        const o = await K(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (o > 0) over.push(`${h}:${o}px`);
      }
      check(`${w}px genişlikte yatay taşma yok`, over.length === 0, over.join(" "));
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await hash("journey"); await page.waitForSelector(".path"); await page.screenshot({ path: path.join(__dirname, "../.tmp-journey.png") });
    await hash("lesson-2"); await page.waitForSelector(".word-big"); await page.screenshot({ path: path.join(__dirname, "../.tmp-lesson.png") });
    await hash("words"); await page.waitForSelector(".cat-grid"); await page.screenshot({ path: path.join(__dirname, "../.tmp-words.png") });
    await voiceCheck(page, check);
    check("Konsol hatası yok", errors.length === 0, errors.join("; "));
  } catch (e) {
    check("Test akışı tamamlandı", false, e.message.split("\n").slice(0, 3).join(" | "));
    await page.screenshot({ path: path.join(__dirname, "../.tmp-fail.png") }).catch(() => {});
  } finally {
    await browser.close(); server.kill();
    const failed = results.filter((r) => !r.ok).length;
    console.log(`\n${results.length - failed}/${results.length} kontrol geçti`);
    process.exit(failed ? 1 : 0);
  }
})();
