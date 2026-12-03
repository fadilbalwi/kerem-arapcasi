// Aşama 7 uçtan uca testi: raporlar (grafik + gerçek sayılar), oyun kapatma, odak kategorisi, önce tekrar, CSV.
const { chromium, devices } = require("playwright");
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");

const PORT = 4193, URL = `http://localhost:${PORT}/`;
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); console.log(`${ok ? "✔" : "✘"} ${name}${detail ? " — " + detail : ""}`); };

(async () => {
  const server = spawn("node", [path.join(__dirname, "../tools/serve.mjs"), String(PORT)], { stdio: "ignore" });
  await new Promise((r) => setTimeout(r, 500));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices["iPhone 13"], reducedMotion: "reduce", acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  const closeRewards = async () => { for (let i = 0; i < 20 && (await page.$(".reward-overlay")); i++) await page.click(".reward-ok", { force: true }); };
  const tap = async (sel) => { await closeRewards(); return page.click(sel, { force: true }); };
  const K = (fn, arg) => page.evaluate(fn, arg);
  const hash = (h) => K((h) => (location.hash = h), h);
  const openParent = async (tab) => {
    await hash("parent"); await page.waitForSelector(".pin-pad, .parent");
    if (await page.$(".pin-pad")) { const first = !(await K(() => window.__kerem.db.get("parentPin"))); for (const d of first ? "12341234" : "1234") await tap(`.pin-pad [data-k="${d}"]`); }
    await page.waitForSelector(".parent"); if (tab !== undefined) await tap(`[data-tab="${tab}"]`);
  };

  try {
    await page.goto(URL);
    await tap("#sp-start"); await page.waitForSelector(".menu-grid");
    // Bilinen geçmiş: bugün 5 dk + 3 cevap (2 doğru), 3 gün önce 12 dk + 1 doğru, 20 gün önce 40 dk
    await K(async () => {
      const db = window.__kerem.db, D = 864e5, n = Date.now();
      const add = (e) => db.addEvent(e);
      await add({ t: n - 60000, type: "usage", ms: 5 * 60000 });
      await add({ t: n - 50000, type: "answer", id: "word:animals-001", game: "listen", correct: true });
      await add({ t: n - 40000, type: "answer", id: "word:animals-002", game: "listen", correct: true });
      await add({ t: n - 30000, type: "answer", id: "word:animals-003", game: "listen", correct: false });
      await add({ t: n - 20000, type: "game_done", game: "listen", score: 2, total: 3 });
      await add({ t: n - 3 * D, type: "usage", ms: 12 * 60000 });
      await add({ t: n - 3 * D, type: "answer", id: "letter:L02", game: "letter-hunt", correct: true });
      await add({ t: n - 20 * D, type: "usage", ms: 40 * 60000 });
    });
    await openParent(7);
    await page.waitForSelector("#report svg.chart");
    const kpi = await page.$$eval("#report .kpi b", (e) => e.map((x) => x.textContent));
    check("7 günlük kullanım gerçek veriyle aynı (17 dk)", kpi[0] === "17 dk", kpi.join(" | "));
    check("7 günlük doğruluk 75% (3/4)", kpi[3] === "75%", kpi[3]);
    check("İki grafik, 7'şer sütun", (await page.$$("#report svg.chart")).length === 2 && (await page.$$eval("#report svg.chart:first-of-type .ch-col", (e) => e.length)) === 7);
    check("Yığılı grafikte lejant var (Doğru/Yanlış)", (await page.textContent("#report .ch-legend")).includes("Doğru"));
    const tip = await K(() => [...document.querySelectorAll("#report svg.chart")[1].querySelectorAll(".ch-col title")].pop().textContent);
    check("Sütun ipucu bugünün sayılarını veriyor", tip.includes("2 doğru, 1 yanlış"), tip);
    await tap('[data-period="30"]');
    await page.waitForFunction(() => document.querySelectorAll("#report svg.chart .ch-col").length === 60);
    check("30 günlük görünüm: 57 dk ve 30 sütun", (await page.$eval("#report .kpi b", (e) => e.textContent)) === "57 dk");
    check("Oyun analizi tablosunda dinleme oyunu", (await page.textContent("#report")).includes("Resmi bul"));
    // CSV
    const [dl] = await Promise.all([page.waitForEvent("download"), tap("#csv-words")]);
    const csv = fs.readFileSync(await dl.path(), "utf8");
    const lines = csv.trim().split(/\r\n/);
    check("CSV: başlık + 28 harf + 1000 kelime", lines.length === 1 + 28 + 1000 && csv.startsWith("﻿"), String(lines.length));
    const [dl2] = await Promise.all([page.waitForEvent("download"), tap("#csv-events")]);
    check("Olay CSV'si indirildi", fs.readFileSync(await dl2.path(), "utf8").includes("answer"));

    // Ayarlar: oyun kapat, odak kategori, önce tekrar
    await tap('[data-tab="2"]');
    await tap('[data-game="balloons"]'); await tap('[data-game="memory"]');
    await page.waitForFunction(() => window.__kerem.db.get("disabledGames").then((g) => g && g.length === 2));
    await tap('[data-focus="animals"]');
    await page.waitForFunction(() => (window.__kerem.settings.get().focusCats || []).join() === "animals");
    await tap("#set-review");
    await page.waitForFunction(() => window.__kerem.settings.get().reviewFirst === true);
    check("Hatırlatıcı notu açıkça yazıyor", (await page.textContent('[data-panel="2"]')).includes("zamanlanmış bildirim gönderemez"));
    await tap("#p-exit");
    await hash("games"); await page.waitForSelector(".game-list");
    const shown = await page.$$eval(".game-card", (e) => e.map((x) => x.dataset.id));
    check("Kapatılan 2 oyun listede yok", shown.length === 18 && !shown.includes("balloons") && !shown.includes("memory"));
    await hash("play-listen"); await page.waitForSelector(".play .game");
    const pool = await K(async () => { const m = await import("./js/games/engine.js"); const c = await m.makeContext("listen"); return [...new Set(c.pool.map((w) => w.cat))]; });
    check("Odak kategorisi: oyun havuzu yalnızca hayvanlar", pool.join() === "animals", pool.join());
    const opts = await page.$$eval(".play .opt", (e) => e.map((x) => x.dataset.key));
    check("Oyundaki doğru cevap odak kategorisinden", (await K(() => document.querySelector(".play .game").dataset.target)).startsWith("animals-"), opts.join());

    // Önce tekrar: yanlış bilinen kelime dersin ilk sorusu olur
    await K(async () => { const p = window.__kerem.progress; await p.seen("word:family-001", "word"); await p.answer("word:family-001", "word", { correct: false, game: "test" }); });
    await hash("lesson-1"); await page.waitForSelector('.lesson[data-phase="cards"]');
    for (let i = 0; i < 5; i++) await tap("#wc-next");
    await page.waitForSelector('.lesson[data-phase="quiz"] .game');
    check("Önce tekrar: ilk soru tekrar kelimesi", (await K(() => document.querySelector(".lesson .game").dataset.target)) === "family-001");

    for (const w of [320, 390]) {
      await page.setViewportSize({ width: w, height: 760 });
      await openParent(7); await page.waitForSelector("#report svg");
      const o = await K(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      check(`${w}px: rapor sekmesinde taşma yok`, o <= 0, String(o));
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: path.join(__dirname, "../.tmp-report.png"), fullPage: true });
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
