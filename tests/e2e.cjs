// Uçtan uca test: node tests/e2e.cjs   (önce: node tools/build.mjs)
// iPhone 13 ekranı, gerçek tarayıcı, gerçek IndexedDB ve service worker ile çalışır.
const { chromium, devices } = require("playwright");
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");

const PORT = 4199, URL = `http://localhost:${PORT}/`;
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
  // Ödül kutlaması açıksa önce kapatılır (çocuk da "تمام" ile kapatır).
  const closeRewards = async () => { for (let i = 0; i < 20 && (await page.$(".reward-overlay")); i++) await page.click(".reward-ok", { force: true }); };
  const tap = async (sel) => { await closeRewards(); return page.click(sel, { force: true }); };
  const idb = (fn) => page.evaluate(fn);

  try {
    await page.goto(URL);
    await page.waitForSelector("#sp-start");
    check("Sayfa Arapça ve sağdan sola", await page.evaluate(() => document.documentElement.dir === "rtl" && document.documentElement.lang === "ar"));
    await tap("#sp-start");
    await page.waitForSelector(".menu-grid");
    const tiles = await page.$$eval(".menu-tile", (els) => els.map((e) => ({ id: e.dataset.id, soon: e.classList.contains("is-soon") })));
    check("Ana menüde 10 bölüm", tiles.length === 10, tiles.map((t) => t.id).join(","));
    check("Açık bölümler: yolculuk, şehir, oyunlar, harfler, kelimeler, başarılar, tekrar", tiles.filter((t) => !t.soon).map((t) => t.id).sort().join() === "badges,city,games,journey,letters,review,words");
    const fontsOk = await page.evaluate(async () => (await document.fonts.load('700 40px "Noto Naskh Arabic"', "ب")).length > 0 && (await document.fonts.load('800 20px "Baloo Bhaijaan 2"', "ب")).length > 0);
    check("Arapça yazı tipleri yerel dosyadan yüklendi", fontsOk);

    // Kilitli bölüm: çocuğa "قريباً" der, ekran değişmez
    await tap('.menu-tile[data-id="stories"]');
    await page.waitForSelector(".bubble:not([hidden])");
    check("Kilitli bölüm 'قريباً' diyor", (await page.textContent(".bubble span")).includes("قريباً") && (await page.evaluate(() => location.hash)) !== "#stories");

    // Harfler
    await tap('.menu-tile[data-id="letters"]');
    await page.waitForSelector(".letter-tile");
    check("28 harf gösteriliyor", (await page.$$(".letter-tile")).length === 28);
    await tap('.letter-tile[data-id="L01"]');
    await page.waitForSelector(".big-letter");
    const alifForms = await page.$$eval(".form-box", (els) => els.map((e) => !e.classList.contains("is-off")));
    check("Elif: bağlanmayan harf (2 biçim)", JSON.stringify(alifForms) === "[true,false,false,true]");
    await page.evaluate(() => (location.hash = "letter-L02"));
    await page.waitForFunction(() => document.querySelector(".big-letter")?.textContent === "ب");
    const baForms = await page.$$eval(".form-char", (els) => els.map((e) => e.textContent));
    check("Be: dört biçim doğru (ب بـ ـبـ ـب)", JSON.stringify(baForms) === JSON.stringify(["ب", "بـ", "ـبـ", "ـب"]), baForms.join(" "));
    for (const b of ["#lp-say", "#lp-slow", "#lp-sound", "#lp-word"]) await tap(b);
    check("Ses düğmeleri ses dosyası yokken çökmüyor", errors.length === 0, errors.join("; "));
    await tap("#lp-next");
    await page.waitForFunction(() => document.querySelector(".big-letter")?.textContent === "ت");
    check("Sonraki harfe geçiş", true);

    // Harf avı: 8 soru, ilk 2 soruda yanlış + doğru, diğerleri doğru
    await page.evaluate(() => (location.hash = "hunt"));
    await page.waitForSelector(".opt");
    const nOpt = (await page.$$(".opt")).length;
    check("Başlangıç zorluğu: 2 seçenek", nOpt === 2, `${nOpt} seçenek`);
    const plan = [];
    for (let q = 0; q < 8; q++) {
      await page.waitForFunction((q) => document.querySelector(".game")?.dataset.question == String(q), q);
      const target = await page.$eval(".game", (g) => g.dataset.target);
      if (q < 2) {
        await tap(`.opt:not([data-id="${target}"])`);
        await tap(`.opt:not([data-id="${target}"])`);
        check(`Soru ${q + 1}: iki yanlıştan sonra ipucu`, !!(await page.waitForSelector(`.opt.hint[data-id="${target}"]`, { timeout: 3000 }).catch(() => null)));
      }
      await tap(`.opt[data-id="${target}"]`);
      plan.push({ target, firstTry: q >= 2 });
    }
    await page.waitForSelector(".game[data-done='1']");
    check("Oyun sonu kutlaması", !!(await page.$(".celebrate .earned svg")));

    // Kayıtlar gerçek cevaplarla birebir uyuşuyor mu?
    const items = await idb(() => window.__kerem.db.allItems());
    const byId = Object.fromEntries(items.map((i) => [i.id, i]));
    let match = true;
    const exp = {};
    for (const p of plan) { const k = "letter:" + p.target; exp[k] = exp[k] || { c: 0, w: 0 }; p.firstTry ? exp[k].c++ : exp[k].w++; }
    for (const [k, e] of Object.entries(exp)) { const it = byId[k]; if (!it || it.correct !== e.c || it.wrong !== e.w) match = false; }
    check("Doğru/yanlış sayıları cevaplarla birebir", match, JSON.stringify(exp));
    const stars = await idb(() => window.__kerem.db.get("stars", 0));
    check("Yıldız = ilk denemede doğru sayısı (6)", stars === 6, `yıldız ${stars}`);

    // Kalıcılık: yeniden yüklemeden sonra veriler duruyor
    await page.evaluate(() => (location.hash = "home"));
    await page.reload();
    await tap("#sp-start");
    await page.waitForSelector(".star-chip b");
    check("Yeniden açılınca ilerleme korunuyor", (await page.textContent(".star-chip b")) === "6");
    check("'Kaldığın yer' kartı son harfi gösteriyor", (await page.textContent(".continue-letter")) === "ت");

    // Ebeveyn paneli: uzun basma + PIN
    await closeRewards(); const gear = await page.$("#gear"); await gear.scrollIntoViewIfNeeded(); const box = await gear.boundingBox();
    await page.mouse.move(box.x + 20, box.y + 20); await page.mouse.down(); await page.waitForTimeout(400); await page.mouse.up();
    await page.waitForTimeout(1500);
    check("Kısa dokunuş ebeveyn panelini açmıyor", (await page.evaluate(() => location.hash)) !== "#parent");
    await page.mouse.down(); await page.waitForTimeout(1700); await page.mouse.up();
    await page.waitForSelector(".pin-pad");
    for (const d of "12341234") await tap(`.pin-pad [data-k="${d}"]`);
    await page.waitForSelector(".kpis");
    check("PIN belirlenip panel açıldı", true);
    const kpi = await page.$$eval(".kpi b", (els) => els.map((e) => e.textContent));
    const seenLetters = new Set(["L01", "L02", "L03", ...plan.map((p) => p.target)]).size;
    check("Panel: görülen harf sayısı gerçek veriyle aynı", kpi[0] === `${seenLetters}/28`, kpi[0]);
    const total = plan.length, ok = 6; // her soruda yalnızca ilk deneme kaydedilir
    check("Panel: doğru oranı gerçek veriyle aynı", kpi[5] === Math.round((ok / total) * 100) + "%", kpi[5]);

    // Yedek al → sil → geri yükle
    await tap('[data-tab="3"]');
    const [dl] = await Promise.all([page.waitForEvent("download"), tap("#bk-save")]);
    const file = path.join(__dirname, "../.tmp-backup.json"); await dl.saveAs(file);
    const backup = JSON.parse(fs.readFileSync(file, "utf8"));
    const dbCount = await idb(async () => (await window.__kerem.db.allItems()).length);
    check("Yedek dosyası geçerli ve eksiksiz", backup.format === "kerem-arabic-backup" && backup.data.items.length === dbCount && backup.data.kv.some(([k, v]) => k === "stars" && v === 6), `${backup.data.items.length} kayıt`);
    await tap("#wipe"); await tap("#wipe-yes");
    await page.waitForFunction(() => location.hash === "#home");
    const afterWipe = await idb(async () => ({ items: (await window.__kerem.db.allItems()).length, stars: await window.__kerem.db.get("stars", 0), pin: await window.__kerem.db.get("parentPin", null) }));
    check("Tüm veriler silindi", afterWipe.items === 0 && afterWipe.stars === 0 && afterWipe.pin === null);
    await page.evaluate(() => (location.hash = "parent"));
    await page.waitForSelector(".pin-pad");
    for (const d of "55665566") await tap(`.pin-pad [data-k="${d}"]`);
    await page.waitForSelector(".kpis");
    await tap('[data-tab="3"]');
    await page.setInputFiles("#bk-file", file);
    await page.waitForSelector("#bk-yes"); await tap("#bk-yes");
    await page.waitForTimeout(1200);
    const restored = await idb(async () => ({ items: (await window.__kerem.db.allItems()).length, stars: await window.__kerem.db.get("stars", 0) }));
    check("Yedekten geri yükleme", restored.stars === 6 && restored.items === backup.data.items.length, JSON.stringify(restored));
    await page.setInputFiles("#bk-file", { name: "bozuk.json", mimeType: "application/json", buffer: Buffer.from('{"x":1}') });
    await page.waitForFunction(() => document.querySelector("#bk-msg").textContent.length > 0);
    check("Bozuk yedek reddediliyor", (await page.textContent("#bk-msg")).includes("yedeği değil"));
    fs.unlinkSync(file);

    // İnternetsiz çalışma
    await page.evaluate(() => (location.hash = "home"));
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload(); await page.evaluate(() => navigator.serviceWorker.ready);
    check("Service worker sayfayı kontrol ediyor", await page.evaluate(() => !!navigator.serviceWorker.controller));
    await ctx.setOffline(true);
    await page.reload();
    await tap("#sp-start");
    await page.waitForSelector(".menu-grid");
    await tap('.menu-tile[data-id="letters"]');
    await page.waitForSelector(".letter-tile");
    await tap('.letter-tile[data-id="L05"]');
    await page.waitForFunction(() => document.querySelector(".big-letter")?.textContent === "ج");
    await page.evaluate(() => (location.hash = "trace")); await page.waitForSelector("#cv");
    check("İnternet yokken uygulama ve harfler çalışıyor", true);
    check("İnternet yokken yazı tipleri yüklü", await page.evaluate(async () => (await document.fonts.load('700 40px "Noto Naskh Arabic"', "ج")).length > 0));
    await ctx.setOffline(false);

    // Ekran taşması: farklı iPhone genişlikleri
    for (const w of [320, 375, 390, 430]) {
      await page.setViewportSize({ width: w, height: 800 });
      let over = [];
      for (const h of ["home", "letters", "letter-L13", "hunt", "trace", "games"]) {
        await page.evaluate((h) => (location.hash = h), h); await page.waitForTimeout(250);
        const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (o > 0) over.push(`${h}:${o}px`);
      }
      check(`${w}px genişlikte yatay taşma yok`, over.length === 0, over.join(" "));
    }
    // Dokunma alanları en az 44px
    await page.setViewportSize({ width: 375, height: 800 });
    await page.evaluate(() => (location.hash = "letter-L02")); await page.waitForSelector(".big-letter");
    const small = await page.$$eval("button", (bs) => bs.filter((b) => { const r = b.getBoundingClientRect(); return r.width && (r.width < 44 || r.height < 44); }).map((b) => b.id || b.className));
    check("Çocuk ekranında tüm düğmeler ≥ 44px", small.length === 0, small.join(","));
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
