// Aşama 4 uçtan uca testi: 20 oyunun her biri baştan sona oynanır (iPhone 13, 320px taşma kontrolü dahil).
const { chromium, devices } = require("playwright");
const { spawn } = require("child_process");
const path = require("path");
const voiceCheck = require("./voice-check.cjs");

const PORT = 4197, URL = `http://localhost:${PORT}/`;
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
  const done = () => K(() => !!document.querySelector(".celebrate"));
  const until = async (fn, arg) => page.waitForFunction(fn, arg, { timeout: 6000 });

  async function playQuiz() {
    for (let guard = 0; guard < 40 && !(await done()); guard++) {
      const st = await K(() => { const g = document.querySelector(".play .game"); if (!g) return null; return { q: g.dataset.question, t: g.dataset.target, ph: g.dataset.phase }; });
      if (!st) { await page.waitForTimeout(150); continue; }
      if (st.ph === "preview") { await tap(".quiz-go"); await until(() => document.querySelector(".play .game")?.dataset.phase === "ask"); continue; }
      await tap(`.play .opt[data-key="${st.t}"]`);
      await until((q) => { const g = document.querySelector(".play .game"); return !!document.querySelector(".celebrate") || (g && (g.dataset.question !== q || g.dataset.phase === "preview")); }, st.q);
    }
  }
  async function playMemory() {
    const ids = await K(() => [...new Set([...document.querySelectorAll(".mem-card")].map((b) => b.dataset.id))]);
    await closeRewards();
    for (const id of ids) { const bs = await page.$$(`.mem-card[data-id="${id}"]`); await bs[0].click({ force: true }); await bs[1].click({ force: true }); await page.waitForTimeout(80); }
  }
  async function playForms() {
    for (let b = 0; b < 2; b++) {
      await until((b) => document.querySelector(".play .game")?.dataset.question === String(b), b);
      const ids = await K(() => [...document.querySelectorAll('.pair[data-side="a"]')].map((x) => x.dataset.id));
      for (const id of ids) { await tap(`.pair[data-side="a"][data-id="${id}"]`); await tap(`.pair[data-side="b"][data-id="${id}"]`); }
      await page.waitForTimeout(1300);
    }
  }
  async function playBalloons() {
    for (let guard = 0; guard < 10 && !(await done()); guard++) {
      const st = await K(() => { const g = document.querySelector(".play .game"); return g?.dataset.done ? null : { q: g.dataset.question, t: g.dataset.target }; });
      if (!st) break;
      await tap(`.balloon[data-id="${st.t}"]`);
      await until((q) => !!document.querySelector(".celebrate") || document.querySelector(".play .game")?.dataset.question !== q, st.q);
    }
  }
  async function playBuild() {
    for (let guard = 0; guard < 10 && !(await done()); guard++) {
      const st = await K(() => { const g = document.querySelector(".play .game"); return g?.dataset.done ? null : { q: g.dataset.question, a: g.dataset.answer.split(",") }; });
      if (!st) break;
      for (const id of st.a) await tap(`.tile[data-id="${id}"]:not([disabled])`);
      await until((q) => !!document.querySelector(".celebrate") || document.querySelector(".play .game")?.dataset.question !== q, st.q);
    }
  }
  async function playSort() {
    for (let guard = 0; guard < 10 && !(await done()); guard++) {
      const st = await K(() => { const g = document.querySelector(".play .game"); return g?.dataset.done ? null : { q: g.dataset.question, t: g.dataset.target }; });
      if (!st) break;
      await tap(`.basket[data-cat="${st.t}"]`);
      await until((q) => !!document.querySelector(".celebrate") || document.querySelector(".play .game")?.dataset.question !== q, st.q);
    }
  }
  const PLAY = { quiz: playQuiz, memory: playMemory, pairs: playForms, float: playBalloons, build: playBuild, sort: playSort };

  try {
    await page.goto(URL);
    await tap("#sp-start");
    await page.waitForSelector(".menu-grid");
    await tap('.menu-tile[data-id="games"]');
    await page.waitForSelector(".game-list");
    const games = await K(() => window.__kerem.content.games);
    check("Oyun listesinde 20 oyun", (await page.$$(".game-card")).length === 20);
    for (const g of games) {
      if (g.mech === "route") continue;
      const before = errors.length;
      await hash("play-" + g.id);
      await page.waitForSelector(`.play[data-game="${g.id}"] .game, .play[data-game="${g.id}"] .celebrate`);
      const t0 = Date.now();
      try { await PLAY[g.mech](); await page.waitForSelector(".celebrate", { timeout: 8000 }); } catch (e) { errors.push(`${g.id}: ${e.message.split("\n")[0]}`); }
      const st = await K((id) => window.__kerem.db.get("gameStats", {}).then((s) => s[id]), g.id);
      check(`${g.label} (${g.id}) sonuna kadar oynandı ve kaydedildi`, !!st && st.played >= 1 && st.total > 0 && errors.length === before, `${st ? `${st.correct}/${st.total}` : "kayıt yok"}, ${Date.now() - t0} ms ${errors.slice(before).join("; ")}`);
    }
    // Kayıtlar gerçek: tüm doğru sayısı = toplam (test hep doğru seçti), yıldızlar arttı
    const stars = await K(() => window.__kerem.progress.stars());
    check("Yıldızlar kazanıldı", stars > 20, String(stars));
    const sk = await K(async () => { const it = await window.__kerem.db.allItems(); const s = new Set(); it.forEach((i) => Object.keys(i.skills || {}).forEach((k) => s.add(k))); return [...s].sort(); });
    check("Beceriler ayrı ayrı izleniyor", sk.length >= 6, sk.join(","));

    // Zorluk: 40 doğrudan sonra 4 seçenek
    await K(async () => { const s = await window.__kerem.db.get("gameStats", {}); s.listen = { played: 9, correct: 45, total: 50 }; await window.__kerem.db.set("gameStats", s); });
    await hash("play-listen"); await page.waitForSelector(".play .game .opt");
    check("Deneyimle seçenek sayısı 4'e çıkıyor", (await page.$$(".play .opt")).length === 4);
    // Yanlış dokunuş: ceza yok, yanlış kaydedilir, ikinci yanlışta ipucu
    const t = await K(() => document.querySelector(".play .game").dataset.target);
    const wrongs = await page.$$(`.play .opt:not([data-key="${t}"])`);
    await closeRewards(); await wrongs[0].click({ force: true }); await wrongs[1].click({ force: true });
    check("İki yanlıştan sonra doğru cevap ipucuyla parlıyor", await K((t) => document.querySelector(`.play .opt[data-key="${t}"]`).classList.contains("hint"), t));

    // Ekran taşması (320px) ve ekran görüntüleri
    await page.setViewportSize({ width: 320, height: 700 });
    const over = [];
    for (const g of games) {
      await hash(g.mech === "route" ? g.route : "play-" + g.id); await page.waitForTimeout(350);
      const o = await K(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (o > 0) over.push(`${g.id}:${o}px`);
    }
    await hash("games"); await page.waitForTimeout(300);
    check("320px genişlikte hiçbir oyunda yatay taşma yok", over.length === 0, over.join(" "));
    await page.setViewportSize({ width: 390, height: 844 });
    for (const id of ["games", "play-memory", "play-build", "play-count", "play-balloons"]) {
      await hash(id); await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(__dirname, `../.tmp-${id}.png`) });
    }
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
