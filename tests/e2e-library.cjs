// Aşama 6 uçtan uca testi: hikâyeler, şarkılar, aile bölümü (fotoğraflar yalnızca cihazda).
const { chromium, devices } = require("playwright");
const { spawn } = require("child_process");
const path = require("path");
const voiceCheck = require("./voice-check.cjs");

const PORT = 4195, URL = `http://localhost:${PORT}/`;
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); console.log(`${ok ? "✔" : "✘"} ${name}${detail ? " — " + detail : ""}`); };

(async () => {
  const server = spawn("node", [path.join(__dirname, "../tools/serve.mjs"), String(PORT)], { stdio: "ignore" });
  await new Promise((r) => setTimeout(r, 500));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices["iPhone 13"], reducedMotion: "reduce" });
  const page = await ctx.newPage();
  const errors = [], external = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("request", (r) => { if (!r.url().startsWith(URL) && !r.url().startsWith("data:") && !r.url().startsWith("blob:")) external.push(r.url()); });
  const closeRewards = async () => { for (let i = 0; i < 20 && (await page.$(".reward-overlay")); i++) await page.click(".reward-ok", { force: true }); };
  const tap = async (sel) => { await closeRewards(); return page.click(sel, { force: true }); };
  const K = (fn, arg) => page.evaluate(fn, arg);
  const hash = (h) => K((h) => (location.hash = h), h);

  try {
    await page.goto(URL);
    await tap("#sp-start");
    await page.waitForSelector(".menu-grid");
    check("Ana menüde 10 bölümün hepsi açık", (await page.$$(".menu-tile.is-soon")).length === 0);

    // Hikâyeler
    await tap('.menu-tile[data-id="stories"]'); await page.waitForSelector(".shelf");
    check("50 hikâye rafta", (await page.$$(".book")).length === 50);
    await tap('.book[data-id="s01"]'); await page.waitForSelector('.reader[data-story="s01"]');
    const nScenes = await K(() => document.querySelectorAll(".reader .progress-dots i").length);
    for (let i = 0; i < nScenes; i++) {
      await page.waitForFunction((i) => document.querySelector(".reader")?.dataset.scene === String(i), i);
      if (i === 0) check("Sahne metni ve resmi gösteriliyor", await K(() => document.querySelector(".scene-text").textContent.length > 5 && document.querySelector(".scene-pic").textContent.length > 0));
      await tap("#st-next");
    }
    await page.waitForSelector('.reader[data-phase="quiz"] .game');
    for (;;) {
      const st = await K(() => { const g = document.querySelector(".reader .game"); return g && !g.dataset.done ? { t: g.dataset.target, q: g.dataset.question } : null; });
      if (!st) break;
      await tap(`.reader .opt[data-key="${st.t}"]`);
      await page.waitForFunction((q) => { const g = document.querySelector(".reader .game"); return !g || g.dataset.done || g.dataset.question !== q; }, st.q, { timeout: 5000 });
    }
    await page.waitForSelector(".celebrate");
    const sd = await K(async () => (await window.__kerem.db.allEvents()).filter((e) => e.type === "story_done"));
    check("Hikâye bitince kaydedildi (sorular doğru)", sd.length === 1 && sd[0].id === "s01" && sd[0].score === sd[0].total, JSON.stringify(sd[0]));
    await page.waitForSelector(".reward-overlay", { timeout: 6000 }).catch(() => {});
    const rn = []; while (await page.$(".reward-overlay")) { rn.push(await page.textContent(".reward-name")); await page.click(".reward-ok", { force: true }); }
    check("'أول قصة' rozeti kutlandı", rn.includes("أول قصة"), rn.join(" | "));
    await hash("stories"); await page.waitForSelector(".shelf");
    check("Dinlenen hikâye işaretli", await K(() => document.querySelector('.book[data-id="s01"]').classList.contains("is-heard")));

    // Şarkılar: en kısa şarkıyı baştan sona çal
    await hash("songs"); await page.waitForSelector(".song-list");
    check("20 şarkı listede", (await page.$$(".song-card")).length === 20);
    const shortest = await K(async () => { const m = await import("./js/core/library.js"); const mel = await import("./js/core/melody.js");
      return m.library.songs.map((s) => ({ id: s.id, t: s.lines.reduce((a, l) => a + mel.lineSeconds(l.notes, s.bpm), 0) })).sort((a, b) => a.t - b.t)[0]; });
    await tap(`.song-card[data-id="${shortest.id}"]`); await page.waitForSelector(".karaoke");
    await tap("#k-play");
    await page.waitForFunction(() => document.querySelector(".karaoke").dataset.line === "1", null, { timeout: 20000 });
    check("Karaoke satırları sırayla vurgulanıyor", await K(() => document.querySelector('.k-lines li[data-i="1"]').classList.contains("now") && document.querySelector('.k-lines li[data-i="0"]').classList.contains("done")));
    await page.waitForFunction(() => document.querySelector(".karaoke").dataset.state === "done", null, { timeout: 120000 });
    check("Şarkı sonuna kadar çaldı ve kaydedildi", await K(async () => (await window.__kerem.db.allEvents()).some((e) => e.type === "song_done")), `${shortest.id}, ~${Math.round(shortest.t)} sn melodi`);
    await closeRewards();

    // Aile: boşken
    await hash("family"); await page.waitForSelector(".fam");
    check("Aile boşken ebeveyne yönlendiren mesaj", (await page.$$(".fam-card")).length === 0 && !!(await page.$("#f-av")));
    // Ebeveyn panelinden 3 kişi ekle (test fotoğrafları tarayıcıda üretilir)
    const pngs = await K(() => ["#E5533D", "#3D8BFF", "#22A96B"].map((c) => { const cv = document.createElement("canvas"); cv.width = 1200; cv.height = 900; const g = cv.getContext("2d"); g.fillStyle = c; g.fillRect(0, 0, 1200, 900); return cv.toDataURL("image/png").split(",")[1]; }));
    await hash("parent"); await page.waitForSelector(".pin-pad");
    for (const d of "12341234") await tap(`.pin-pad [data-k="${d}"]`);
    await page.waitForSelector(".parent"); await tap('[data-tab="6"]');
    const calls = ["بابا", "ماما", "تيتا"];
    for (let i = 0; i < 3; i++) {
      await tap(`.chip[data-call="${calls[i]}"]`);
      await page.setInputFiles("#fam-photo", { name: `p${i}.png`, mimeType: "image/png", buffer: Buffer.from(pngs[i], "base64") });
      await page.waitForSelector("#fam-prev img");
      await tap("#fam-add");
      await page.waitForFunction((n) => document.querySelectorAll(".fam-row").length === n, i + 1);
    }
    const fam = await K(() => window.__kerem.db.get("family"));
    check("3 aile üyesi kaydedildi", fam.length === 3 && fam.map((m) => m.call).join() === calls.join());
    const dims = await K((src) => new Promise((r) => { const i = new Image(); i.onload = () => r([i.width, i.height]); i.src = src; }), fam[0].photo);
    check("Fotoğraf küçültüldü ve JPEG'e çevrildi", fam[0].photo.startsWith("data:image/jpeg") && Math.max(...dims) === 640, dims.join("x"));
    await tap("#p-exit");

    await hash("family"); await page.waitForSelector(".fam-grid");
    check("Çocuk ekranında 3 fotoğraf", (await page.$$(".fam-card")).length === 3);
    await tap("#f-find"); await page.waitForSelector('.play[data-game="family-find"] .game');
    check("'وين…؟' seçenekleri fotoğraf", (await page.$$(".play .opt-img img")).length >= 2);
    for (;;) {
      const st = await K(() => { const g = document.querySelector(".play .game"); return g && !g.dataset.done ? { t: g.dataset.target, q: g.dataset.question } : null; });
      if (!st) break;
      await tap(`.play .opt[data-key="${st.t}"]`);
      await page.waitForFunction((q) => { const g = document.querySelector(".play .game"); return !g || g.dataset.done || g.dataset.question !== q; }, st.q, { timeout: 5000 });
    }
    await page.waitForSelector(".celebrate");
    check("Aile bulma oyunu bitti ve kaydedildi", await K(async () => (await window.__kerem.db.get("gameStats", {}))["family-find"]?.played === 1));
    await hash("family-memory"); await page.waitForSelector(".mem-card img", { state: "attached" });
    await closeRewards();
    const ids = await K(() => [...new Set([...document.querySelectorAll(".mem-card")].map((b) => b.dataset.id))]);
    for (const id of ids) { const bs = await page.$$(`.mem-card[data-id="${id}"]`); await bs[0].click({ force: true }); await bs[1].click({ force: true }); }
    await page.waitForSelector(".celebrate");
    check("Aile hafıza oyunu fotoğraflarla oynandı", ids.length === 3);

    // Silme onaylı
    await closeRewards();
    await hash("parent"); await page.waitForSelector(".pin-pad");
    for (const d of "1234") await tap(`.pin-pad [data-k="${d}"]`);
    await page.waitForSelector(".parent"); await tap('[data-tab="6"]');
    await page.waitForSelector(".fam-row");
    await tap('[data-del]');
    check("Silme önce onay istiyor", (await K(() => window.__kerem.db.get("family"))).length === 3);
    await tap('[data-del][data-sure]');
    await page.waitForFunction(() => document.querySelectorAll(".fam-row").length === 2);
    check("Onaydan sonra silindi", (await K(() => window.__kerem.db.get("family"))).length === 2);
    await tap("#p-exit");

    // Hızlı geçiş: geç yüklenen ekran yeni ekranın üstüne yazmamalı
    await page.goto(URL + "?r=" + Date.now()); await tap("#sp-start"); await page.waitForSelector(".menu-grid");
    await K(() => { location.hash = "stories"; setTimeout(() => (location.hash = "home"), 5); });
    await page.waitForTimeout(1500);
    check("Hızlı ekran geçişinde son ekran kalıyor", await K(() => location.hash === "#home" && !!document.querySelector(".menu-grid") && !document.querySelector(".shelf")));
    check("Hiçbir dış adrese istek yok (fotoğraflar dahil her şey yerel)", external.length === 0, external.slice(0, 3).join(" "));
    for (const w of [320, 390]) {
      await page.setViewportSize({ width: w, height: 760 });
      const over = [];
      for (const h of ["stories", "stories-s30", "songs", "songs-m05", "family", "family-find"]) { await hash(h); await page.waitForTimeout(350); const o = await K(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); if (o > 0) over.push(`${h}:${o}`); }
      check(`${w}px genişlikte taşma yok`, over.length === 0, over.join(" "));
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await closeRewards();
    for (const h of ["stories", "stories-s01", "songs-m01", "family"]) { await hash(h); await page.waitForTimeout(500); await page.screenshot({ path: path.join(__dirname, `../.tmp-${h}.png`) }); }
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
