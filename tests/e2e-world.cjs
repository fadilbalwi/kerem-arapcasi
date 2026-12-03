// Aşama 5 uçtan uca testi: şehir, rozetler, kupalar, kıyafetler ve ödül kutlaması (gerçek kayıtlardan).
const { chromium, devices } = require("playwright");
const { spawn } = require("child_process");
const path = require("path");
const voiceCheck = require("./voice-check.cjs");

const PORT = 4196, URL = `http://localhost:${PORT}/`;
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
  const tap = (sel) => page.click(sel, { force: true });
  const K = (fn, arg) => page.evaluate(fn, arg);
  const hash = (h) => K((h) => (location.hash = h), h);

  try {
    await page.goto(URL);
    await tap("#sp-start");
    await page.waitForSelector(".menu-grid");
    const tiles = await page.$$eval(".menu-tile.is-soon", (els) => els.map((e) => e.dataset.id).sort());
    check("Şehir ve başarılar menüde açık", !tiles.includes("city") && !tiles.includes("badges"), "kilitli: " + tiles.join(","));

    // Başlangıç: hiçbir şey kazanılmamış
    await tap('.menu-tile[data-id="city"]'); await page.waitForSelector(".city-grid");
    check("Şehirde 20 yapı", (await page.$$(".lot")).length === 20);
    check("Başlangıçta tüm yapılar inşaat hâlinde", (await page.$$(".lot.stage-0")).length === 20);
    await hash("badges"); await page.waitForSelector(".badges");
    check("40 rozet, 10 kupa, 10 kıyafet", (await page.$$(".badge")).length === 40 && (await page.$$(".trophy")).length === 10 && (await page.$$(".outfit")).length === 10);
    check("Başlangıçta kazanılmış rozet/kupa yok", (await page.$$(".badge.on")).length === 0 && (await page.$$(".trophy.on")).length === 0);

    // Bir ders oyna (hepsi doğru) → ödül kutlaması
    await hash("lesson-1"); await page.waitForSelector('.lesson[data-phase="cards"]');
    for (let i = 0; i < 5; i++) await tap("#wc-next");
    await page.waitForSelector('.lesson[data-phase="quiz"]');
    for (;;) {
      const t = await K(() => { const g = document.querySelector(".lesson .game"); return g && !g.dataset.done ? { t: g.dataset.target, q: g.dataset.question } : null; });
      if (!t) break;
      await tap(`.lesson .opt[data-key="${t.t}"]`);
      await page.waitForFunction((q) => { const g = document.querySelector(".lesson .game"); return !g || g.dataset.done || g.dataset.question !== q; }, t.q, { timeout: 5000 });
    }
    await page.waitForSelector(".reward-overlay", { timeout: 8000 });
    const names = [];
    while (await page.$(".reward-overlay")) { names.push(await page.textContent(".reward-name")); await tap(".reward-ok"); await page.waitForTimeout(100); }
    check("Ders sonunda yeni rozetler kutlandı (ilk kelime, ilk ders)", names.length === 2, names.join(" | "));
    const earned = await K(() => window.__kerem.db.get("earned"));
    check("Kazanılan rozetler gerçek: ilk kelime, 5 kelime değil 10 değil", earned.badges.includes("words_1") && earned.badges.includes("lesson_1") && !earned.badges.includes("words_10"), earned.badges.join(","));
    // Aynı ödül ikinci kez kutlanmaz
    await hash("review"); await page.waitForTimeout(300);
    const again = await K(async () => { const m = await import("./js/core/world.js"); return m.checkNew(); });
    check("Aynı ödül ikinci kez kutlanmıyor", again.badges.length === 0 && again.trophies.length === 0);

    // Seviye 1'in tüm kelimelerini doğru kaydet → kupa 1 ve şehir büyür (gerçek SRS kaydı ile)
    await K(async () => {
      const k = window.__kerem; const ws = k.vocab.words.filter((w) => w.lvl === 1);
      for (const w of ws) { await k.progress.seen("word:" + w.id, "word"); await k.progress.answer("word:" + w.id, "word", { correct: true, game: "test", skill: "listening" }); }
      await k.progress.addStars(60);
    });
    await hash("journey"); await page.waitForSelector(".path");
    await hash("badges"); await page.waitForSelector(".badges");
    await hash("lesson-2"); await page.waitForSelector(".lesson");
    const nw = await K(async () => { const m = await import("./js/core/world.js"); return m.checkNew(); });
    check("Seviye 1 tamamlanınca kupa 1 kazanıldı", nw.trophies.includes(1), JSON.stringify(nw.trophies));
    check("Yıldızlarla yeni kıyafet açıldı", nw.outfits.includes("cap") && !nw.outfits.includes("party"), nw.outfits.join(","));
    await hash("city"); await page.waitForSelector(".city-grid");
    const stages = await page.$$eval(".lot", (els) => els.map((e) => e.className.match(/stage-(\d)/)[1] + ":" + e.dataset.cat));
    check("Kelime öğrenilen kategorilerin yapıları büyüdü", stages.filter((s) => !s.startsWith("0")).length >= 5, stages.filter((s) => !s.startsWith("0")).join(" "));
    // Yapıya iki dokunuş → kategori kelimeleri
    const someCat = stages.find((s) => !s.startsWith("0")).split(":")[1];
    await tap(`.lot[data-cat="${someCat}"]`); await tap(`.lot[data-cat="${someCat}"]`);
    await page.waitForFunction((c) => location.hash === "#words-" + c, someCat);
    check("Yapıya ikinci dokunuş kategoriyi açıyor", true);

    // Kıyafet seçimi
    await hash("badges"); await page.waitForSelector(".outfits");
    check("Kupa 1 parlıyor", (await page.$$(".trophy.on")).length === 1);
    await tap('.outfit[data-id="party"]');
    check("Kilitli kıyafet seçilemiyor", (await K(() => window.__kerem.db.get("outfit", "blue"))) === "blue");
    await tap('.outfit[data-id="cap"]');
    await page.waitForFunction(() => window.__kerem.db.get("outfit").then((o) => o === "cap"));
    await hash("home"); await page.waitForSelector("#home-av svg");
    check("Ana ekrandaki avatar şapkalı", await K(() => document.querySelector("#home-av svg").innerHTML.includes("#E5533D")));

    // Ebeveyn panelinde sahte değil, aynı sayılar
    for (const w of [320, 390]) {
      await page.setViewportSize({ width: w, height: 760 });
      const over = [];
      for (const h of ["city", "badges", "home"]) { await hash(h); await page.waitForTimeout(300); const o = await K(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); if (o > 0) over.push(`${h}:${o}`); }
      check(`${w}px genişlikte taşma yok`, over.length === 0, over.join(" "));
    }
    await page.setViewportSize({ width: 390, height: 844 });
    for (const h of ["city", "badges"]) { await hash(h); await page.waitForTimeout(400); await page.screenshot({ path: path.join(__dirname, `../.tmp-${h}.png`) }); }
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
