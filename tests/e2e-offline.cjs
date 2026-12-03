// Aşama 8 uçtan uca testi: internetsiz tam gezinti, isteğe bağlı ses kayıtlarının indirilmesi,
// güncellemede kayıtların korunması, güvenli güncelleme ve yedek hatırlatması.
const { chromium, devices } = require("playwright");
const { spawn, execFileSync } = require("child_process");
const path = require("path");
const fs = require("fs");

const ROOT = path.join(__dirname, ".."), APP = path.join(ROOT, "app");
const PORT = 4194, URL = `http://localhost:${PORT}/`;
const FAKE = ["words/__test-a.mp3", "stories/__test-b.mp3"];
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); console.log(`${ok ? "✔" : "✘"} ${name}${detail ? " — " + detail : ""}`); };
const build = () => execFileSync("node", [path.join(ROOT, "tools/build.mjs")], { encoding: "utf8" });

(async () => {
  // Test için iki küçük "kayıt" (gerçek ses değil; yalnızca önbellek davranışı ölçülür).
  for (const f of FAKE) { fs.mkdirSync(path.dirname(path.join(APP, "assets/audio", f)), { recursive: true }); fs.writeFileSync(path.join(APP, "assets/audio", f), Buffer.alloc(2048, 1)); }
  build();
  const manifest = fs.readFileSync(path.join(APP, "precache-manifest.js"), "utf8");
  const index = JSON.parse(fs.readFileSync(path.join(APP, "content/audio-index.json"), "utf8"));
  check("Büyük kayıtlar ilk açılış paketine girmiyor", !manifest.includes("__test-"));
  check("Kayıtlar isteğe bağlı listede", FAKE.every((f) => index.optional.includes(f)));

  const server = spawn("node", [path.join(ROOT, "tools/serve.mjs"), String(PORT)], { stdio: "ignore" });
  await new Promise((r) => setTimeout(r, 500));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices["iPhone 13"], reducedMotion: "reduce", acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [], failed = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("requestfailed", (r) => failed.push(r.url()));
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
    await K(() => navigator.serviceWorker.ready);
    await page.reload(); await K(() => navigator.serviceWorker.ready);
    await tap("#sp-start"); await page.waitForSelector(".menu-grid");

    // Yedek hatırlatması
    await openParent(0);
    check("Etkinlik yokken yedek uyarısı yok", !(await page.$("#bk-due")));
    await K(() => window.__kerem.progress.answer("letter:L02", "letter", { correct: true, game: "hunt" }));
    await tap("#p-exit"); await openParent(0);
    check("Etkinlik varken yedek uyarısı çıkıyor", (await page.textContent("#bk-due")).includes("hiç yedek"));
    check("Yedek sekmesinde işaret var", (await page.textContent('[data-tab="3"]')).includes("•"));
    await tap("#bk-go");
    check("Uyarı düğmesi Yedek sekmesini açıyor", await page.isVisible("#bk-save"));
    const [dl] = await Promise.all([page.waitForEvent("download"), tap("#bk-save")]);
    await dl.path();
    await page.waitForFunction(() => !document.querySelector("#bk-due"));
    check("Yedek alınınca uyarı kalkıyor", (await page.textContent('[data-tab="3"]')) === "Yedek");
    await K(async () => window.__kerem.db.set("lastBackupAt", Date.now() - 9 * 864e5));
    await tap("#p-exit"); await openParent(0);
    check("9 günlük yedek için uyarı", (await page.textContent("#bk-due")).includes("9 gün"));

    // İsteğe bağlı kayıtları indir
    await tap('[data-tab="4"]');
    check("Kayıt durumu 0/2", (await page.textContent("#aud-state")).startsWith("0/2"));
    await tap("#aud-dl");
    await page.waitForFunction(() => document.querySelector("#aud-state").textContent.startsWith("2/2"));
    check("Kayıtlar indirildi: 2/2 cihazda hazır", true);
    check("Kayıtlar kalıcı önbellekte", (await K(async () => (await (await caches.open("kerem-media")).keys()).length)) === 2);
    await tap("#p-exit");

    // İnternetsiz: tüm ekranlar
    await ctx.setOffline(true);
    const t0 = Date.now();
    await page.reload(); await page.waitForSelector("#sp-start");
    const coldMs = Date.now() - t0;
    check("İnternetsiz açılış süresi ölçüldü", coldMs < 3000, `${coldMs} ms (Chromium, masaüstü işlemci)`);
    await tap("#sp-start"); await page.waitForSelector(".menu-grid");
    const games = JSON.parse(fs.readFileSync(path.join(APP, "content/games.json"), "utf8")).games.filter((g) => g.mech !== "route").map((g) => "play-" + g.id);
    const routes = ["home", "letters", "letter-L05", "hunt", "trace", "journey", "lesson-1", "words", "review", "placement", "games", ...games,
      "city", "badges", "stories", "stories-s01", "stories-s50", "songs", "songs-m01", "songs-m20", "family"];
    const bad = [];
    for (const r of routes) {
      await hash(r);
      await page.waitForFunction(() => document.querySelector("#app .view")?.children.length > 0, null, { timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(250);
      if (await page.$("#app .error-box") || !(await K(() => document.querySelector("#app .view")?.children.length))) bad.push(r);
      await closeRewards();
    }
    check(`İnternetsiz ${routes.length} ekranın hepsi açılıyor`, bad.length === 0, bad.join(", "));
    // Seslendirme listesi uygulamayla uyumlu mu: çalınmak istenen her kayıt listede ve metni aynı
    const asked = await K(() => window.__kerem.audio.missing());
    const manifest = new Map(JSON.parse(execFileSync("node", [path.join(ROOT, "tools/voice-manifest.mjs"), "--json"], { encoding: "utf8" })).map((x) => [x.file, x.text]));
    const notListed = asked.filter(([f]) => !manifest.has(f)).map(([f]) => f);
    const textDiff = asked.filter(([f, t]) => manifest.has(f) && manifest.get(f) !== t.trim()).map(([f, t]) => `${f}: "${t}" ≠ "${manifest.get(f)}"`);
    check(`Uygulamanın istediği ${asked.length} kayıt seslendirme listesinde`, notListed.length === 0, notListed.slice(0, 6).join(", "));
    check("Kayıt metinleri uygulamadaki metinle aynı", textDiff.length === 0, textDiff.slice(0, 3).join(" | "));
    const audioOk = await K(async () => (await fetch("assets/audio/words/__test-a.mp3")).ok);
    check("İndirilen kayıt internetsiz çalınabilir", audioOk);
    const fonts = await K(async () => (await document.fonts.load('700 40px "Baloo Bhaijaan 2"', "كرم")).length > 0);
    check("İnternetsiz yazı tipleri yüklü", fonts);
    const own = failed.filter((u) => u.startsWith(URL));
    check("İnternetsiz hiçbir istek başarısız olmadı", own.length === 0, own.slice(0, 5).join(", "));
    await ctx.setOffline(false);

    // Güncelleme: yeni sürüm gelince kayıtlar korunuyor ve sayfa ana ekranda yenileniyor
    await hash("games"); await page.waitForSelector(".game-list");
    await K(() => (window.__marker = 1));
    for (const f of FAKE) fs.unlinkSync(path.join(APP, "assets/audio", f));
    build();
    await K(() => new Promise((res) => { navigator.serviceWorker.addEventListener("controllerchange", res, { once: true }); navigator.serviceWorker.getRegistration().then((r) => r.update()); }));
    check("Oyun ekranındayken sayfa yenilenmedi", (await K(() => window.__marker)) === 1);
    await Promise.all([page.waitForEvent("load"), hash("home")]);
    check("Ana ekrana dönünce yeni sürüm yüklendi", (await K(() => window.__marker)) === undefined);
    const keys = await K(async () => ({ caches: await caches.keys(), media: (await (await caches.open("kerem-media")).keys()).length }));
    check("Güncellemeden sonra eski sürüm önbelleği silindi", keys.caches.filter((k) => k !== "kerem-media").length === 1, keys.caches.join(", "));
    check("Güncellemeden sonra indirilen kayıtlar korundu", keys.media === 2);
    check("Konsol hatası yok", errors.length === 0, errors.slice(0, 3).join("; "));
  } catch (e) {
    check("Test akışı tamamlandı", false, e.message.split("\n").slice(0, 3).join(" | "));
    await page.screenshot({ path: path.join(ROOT, ".tmp-fail.png") }).catch(() => {});
  } finally {
    for (const f of FAKE) try { fs.unlinkSync(path.join(APP, "assets/audio", f)); } catch {}
    for (const d of ["words", "stories"]) try { fs.rmdirSync(path.join(APP, "assets/audio", d)); } catch {}
    build();
    await browser.close(); server.kill();
    const n = results.filter((r) => !r.ok).length;
    console.log(`\n${results.length - n}/${results.length} kontrol geçti`);
    process.exit(n ? 1 : 0);
  }
})();
