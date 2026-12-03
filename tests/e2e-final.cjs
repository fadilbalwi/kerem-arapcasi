// Aşama 9 son kontrol: ilk kurulumdan itibaren Kerem'in yolculuğu; güvenlik politikası (CSP),
// dış istek yokluğu, erişilebilirlik (düğme adları, dokunma alanı), RTL ve ad.
const { chromium, devices } = require("playwright");
const { spawn } = require("child_process");
const path = require("path");

const PORT = 4195, URL = `http://localhost:${PORT}/`;
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); console.log(`${ok ? "✔" : "✘"} ${name}${detail ? " — " + detail : ""}`); };

(async () => {
  const server = spawn("node", [path.join(__dirname, "../tools/serve.mjs"), String(PORT)], { stdio: "ignore" });
  await new Promise((r) => setTimeout(r, 500));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices["iPhone SE"], reducedMotion: "reduce" });
  const page = await ctx.newPage();
  const errors = [], foreign = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("request", (r) => { if (!r.url().startsWith(URL) && !r.url().startsWith("data:") && !r.url().startsWith("blob:")) foreign.push(r.url()); });
  const closeRewards = async () => { for (let i = 0; i < 20 && (await page.$(".reward-overlay")); i++) await page.click(".reward-ok", { force: true }); };
  const tap = async (sel) => { await closeRewards(); return page.click(sel, { force: true }); };
  const K = (fn, arg) => page.evaluate(fn, arg);
  const hash = (h) => K((h) => (location.hash = h), h);

  try {
    await page.goto(URL);
    await K(() => { window.__csp = []; document.addEventListener("securitypolicyviolation", (e) => window.__csp.push(e.violatedDirective + " " + e.blockedURI)); });
    const head = await K(() => ({ lang: document.documentElement.lang, dir: document.documentElement.dir, title: document.title,
      apple: document.querySelector('meta[name="apple-mobile-web-app-title"]').content, csp: !!document.querySelector('meta[http-equiv="Content-Security-Policy"]') }));
    check("Arapça ve sağdan sola", head.lang.startsWith("ar") && head.dir === "rtl", `${head.lang}/${head.dir}`);
    check("Ana ekrandaki ad كرم", head.title === "كرم" && head.apple === "كرم");
    const mf = await K(async () => (await fetch("manifest.webmanifest")).json());
    check("Uygulama bildirimindeki ad كرم", mf.short_name === "كرم" && mf.name === "كرم");
    check("Güvenlik politikası (CSP) etkin", head.csp);
    const blocked = await K(async () => { try { await fetch("https://example.com/"); return false; } catch { return true; } });
    check("CSP dış adrese isteği engelliyor", blocked);

    // İlk kurulum yolculuğu (iPhone SE, en küçük ekran)
    await tap("#sp-start"); await page.waitForSelector(".menu-grid");
    const tiles = await page.$$eval(".menu-tile", (e) => e.length);
    check("Ana menüde 10 bölüm", tiles === 10);
    await tap('.menu-tile[data-id="letters"]'); await page.waitForSelector(".letter-tile");
    await tap('.letter-tile[data-id="L02"]'); await page.waitForSelector(".big-letter");
    await hash("lesson-1"); await page.waitForSelector('.lesson[data-phase="cards"]');
    for (let i = 0; i < 5; i++) await tap("#wc-next");
    await page.waitForSelector('.lesson[data-phase="quiz"] .game');
    for (let q = 0; q < 12 && (await page.$('.lesson[data-phase="quiz"] .game')); q++) {
      const t = await K(() => document.querySelector(".lesson .game")?.dataset.target);
      if (!t) break;
      await tap(`.lesson .opt[data-key="${t}"]`); await page.waitForTimeout(1300);
    }
    await page.waitForSelector(".celebrate, .lesson[data-phase=done]", { timeout: 8000 }).catch(() => {});
    await closeRewards();
    const learned = await K(async () => (await window.__kerem.db.allItems()).filter((i) => i.kind === "word" && i.correct > 0).length);
    check("İlk ders: 5 kelime doğru kaydedildi", learned === 5, String(learned));
    const stars = await K(() => window.__kerem.db.get("stars", 0));
    check("Yıldız kazanıldı", stars > 0, String(stars));

    // Erişilebilirlik: her düğmenin bir adı var, çocuk ekranlarında dokunma alanı ≥ 44 px
    const a11y = [];
    for (const r of ["home", "letters", "games", "journey", "city", "badges", "stories", "songs", "family", "play-listen", "play-memory", "stories-s01", "songs-m01"]) {
      await hash(r); await page.waitForTimeout(600); await closeRewards();
      const bad = await K(() => [...document.querySelectorAll("#app button, #app [role=button]")].filter((b) => b.offsetParent !== null).flatMap((b) => {
        const name = (b.getAttribute("aria-label") || b.textContent || b.title || "").trim();
        const r = b.getBoundingClientRect(); const out = [];
        if (!name && !b.querySelector("svg title, img[alt]")) out.push("adsız düğme " + b.className);
        if (r.width < 44 || r.height < 44) out.push(`küçük düğme ${b.className || b.id} ${Math.round(r.width)}×${Math.round(r.height)}`);
        return out;
      }));
      bad.forEach((b) => a11y.push(`${r}: ${b}`));
    }
    const unnamed = a11y.filter((x) => x.includes("adsız")), small = a11y.filter((x) => x.includes("küçük"));
    check("Çocuk ekranlarında adsız düğme yok", unnamed.length === 0, unnamed.slice(0, 4).join(" | "));
    check("Çocuk ekranlarında düğmeler en az 44 px", small.length === 0, small.slice(0, 4).join(" | "));
    const o = await K(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check("iPhone SE genişliğinde taşma yok", o <= 0, String(o));

    const csp = await K(() => window.__csp);
    check("CSP ihlali yok (uygulama kendi kuralına uyuyor)", csp.filter((c) => !c.includes("example.com")).length === 0, csp.join("; "));
    check("Hiçbir dış adrese istek gitmedi", foreign.filter((u) => !u.includes("example.com")).length === 0, foreign.join(", "));
    check("Konsol hatası yok", errors.filter((e) => !/example\.com|Content Security Policy/.test(e)).length === 0, errors.join("; "));
  } catch (e) {
    check("Test akışı tamamlandı", false, e.message.split("\n").slice(0, 3).join(" | "));
    await page.screenshot({ path: path.join(__dirname, "../.tmp-fail.png") }).catch(() => {});
  } finally {
    await browser.close(); server.kill();
    const n = results.filter((r) => !r.ok).length;
    console.log(`\n${results.length - n}/${results.length} kontrol geçti`);
    process.exit(n ? 1 : 0);
  }
})();
