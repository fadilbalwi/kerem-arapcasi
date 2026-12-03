// Ebeveyn paneli: çocuk arayüzünden ayrı, PIN korumalı, Türkçe. Tüm sayılar gerçek kullanım verisidir.
import { backupStatus, optionalAudio, cachedCount, downloadAudio } from "../core/offline.js";
import { CONFIG } from "../config.js";
import { db } from "../core/db.js";
import { audio } from "../core/audio.js";
import { settings } from "../core/settings.js";
import { content } from "../core/content.js";
import { statusOf, STATUS } from "../engines/srs.js";
import { vocab, wordsOfLevel, wordsOfCat } from "../core/vocab.js";
import { levelStats, dueWords } from "../engines/lesson.js";
import { makeBackup, shareBackupFile, shareFile, validateBackup, restoreBackup } from "../core/backup.js";
import { dailySeries, periodSummary, gameTable, skillTable, hardestWords, toCSV } from "../engines/reports.js";
import { barChart } from "../ui/chart.js";
import { esc, go } from "../ui/dom.js";
import { family, resizePhoto, CALL_SUGGESTIONS } from "../core/family.js";

async function hashPin(pin, salt) {
  const data = new TextEncoder().encode(salt + ":" + pin);
  if (crypto?.subtle) {
    const buf = await crypto.subtle.digest("SHA-256", data);
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  return "plain:" + salt + pin; // yalnızca güvenli olmayan bağlamda (geliştirme)
}

let unlockedUntil = 0; // panel kilidi 5 dakika açık kalır

export async function render(root) {
  root.setAttribute("dir", "ltr"); root.setAttribute("lang", "tr");
  const cleanup = () => { root.removeAttribute("dir"); root.removeAttribute("lang"); };
  const stored = await db.get("parentPin", null);
  if (Date.now() < unlockedUntil) await panel(root); else pinScreen(root, stored);
  return cleanup;
}

function pinScreen(root, stored) {
  const setting = !stored;
  let first = null, entry = "";
  root.innerHTML = `<div class="pin">
    <h1>Ebeveyn paneli</h1>
    <p id="pin-msg">${setting ? "4 haneli bir ebeveyn PIN'i belirleyin." : "PIN'inizi girin."}</p>
    <div class="pin-dots">${"<i></i>".repeat(4)}</div>
    <div class="pin-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, "", 0, "⌫"].map((k) => k === "" ? "<span></span>" : `<button data-k="${k}">${k}</button>`).join("")}</div>
    <p class="pin-note">PIN yalnızca bu cihazda saklanır. Unutursanız uygulama verisini silmeniz gerekir; önce yedek almayı unutmayın.</p>
    <button class="link-btn" id="pin-exit">Çocuk ekranına dön</button>
  </div>`;
  const msg = root.querySelector("#pin-msg");
  const dots = () => root.querySelectorAll(".pin-dots i").forEach((d, i) => d.classList.toggle("on", i < entry.length));
  root.querySelector("#pin-exit").addEventListener("click", () => go("home"));
  root.querySelectorAll(".pin-pad button").forEach((b) => b.addEventListener("click", async () => {
    const k = b.dataset.k;
    if (k === "⌫") entry = entry.slice(0, -1); else if (entry.length < 4) entry += k;
    dots();
    if (entry.length < 4) return;
    if (setting) {
      if (!first) { first = entry; entry = ""; dots(); msg.textContent = "Aynı PIN'i tekrar girin."; return; }
      if (first !== entry) { first = null; entry = ""; dots(); msg.textContent = "PIN'ler eşleşmedi. Baştan girin."; return; }
      const salt = Math.random().toString(36).slice(2);
      await db.set("parentPin", { salt, hash: await hashPin(entry, salt) });
    } else if ((await hashPin(entry, stored.salt)) !== stored.hash) {
      entry = ""; dots(); msg.textContent = "PIN yanlış. Tekrar deneyin."; return;
    }
    unlockedUntil = Date.now() + 5 * 60 * 1000;
    panel(root);
  }));
}

const fmtDate = (t) => t ? new Date(t).toLocaleString("tr-TR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—";
const fmtMin = (ms) => { const m = Math.round(ms / 60000); return m < 60 ? `${m} dk` : `${Math.floor(m / 60)} sa ${m % 60} dk`; };

async function panel(root) {
  const now = Date.now();
  const [items, events] = [await db.allItems(), await db.allEvents()];
  const letterItems = new Map(items.filter((i) => i.kind === "letter").map((i) => [i.id, i]));
  const counts = Object.fromEntries(Object.keys(STATUS).map((k) => [k, 0]));
  content.letters.forEach((l) => counts[statusOf(letterItems.get("letter:" + l.id), now)]++);
  const wordItems = new Map(items.filter((i) => i.kind === "word").map((i) => [i.id, i]));
  const wc = Object.fromEntries(Object.keys(STATUS).map((k) => [k, 0]));
  vocab.words.forEach((w) => wc[statusOf(wordItems.get("word:" + w.id), now)]++);
  const wordLearned = vocab.words.filter((w) => wordItems.get("word:" + w.id)?.correct > 0).length;
  const vLevel = await db.get("vocabLevel", 1), placed = await db.get("placedLevel", 0);
  const placement = events.filter((e) => e.type === "placement").pop();
  const lessons = events.filter((e) => e.type === "lesson_done").length;
  const answers = events.filter((e) => e.type === "answer");
  const correct = answers.filter((e) => e.correct).length;
  const usage = (days) => events.filter((e) => e.type === "usage" && e.t > now - days * 864e5).reduce((s, e) => s + e.ms, 0);
  const games = events.filter((e) => e.type === "game_done").length;
  const traces = events.filter((e) => e.type === "trace").length;
  const s = settings.get();
  const disabledGames = await db.get("disabledGames", []);
  let persisted = null, est = null;
  try { persisted = await navigator.storage?.persisted?.(); est = await navigator.storage?.estimate?.(); } catch {}
  const missing = audio.missing();
  const lastBackupAt = await db.get("lastBackupAt", null);
  const bk = backupStatus(lastBackupAt, answers.length + events.filter((e) => e.type === "usage").length, now);
  const optAudio = await optionalAudio();
  const optReady = await cachedCount(optAudio);

  root.innerHTML = `<div class="parent">
    <header class="parent-head"><h1>Ebeveyn paneli</h1><button class="btn" id="p-exit">Çocuk ekranına dön</button></header>
    <nav class="tabs" role="tablist">
      ${[["Özet", 0], ["Raporlar", 7], ["Harfler", 1], ["Kelimeler", 5], ["Aile", 6], ["Ayarlar", 2], [bk.due ? "Yedek •" : "Yedek", 3], ["İçerik", 4]].map(([t, i]) => `<button role="tab" data-tab="${i}" aria-selected="${i === 0}">${t}</button>`).join("")}
    </nav>

    <section data-panel="0">
      ${bk.due ? `<div class="banner warn-banner" id="bk-due" role="status"><p>${bk.days == null ? "Henüz hiç yedek alınmadı." : `Son yedek ${bk.days} gün önce alındı.`} Telefon kaybolur veya Safari verileri silinirse ilerleme kaybolabilir.</p><button class="btn primary" id="bk-go">Şimdi yedek al</button></div>` : ""}
      <div class="kpis">
        <div class="kpi"><b>${28 - counts.unseen}/28</b><span>Görülen harf</span></div>
        <div class="kpi"><b>${counts.good + counts.mastered}</b><span>İyi bilinen harf</span></div>
        <div class="kpi"><b>${counts.review}</b><span>Tekrar gereken</span></div>
        <div class="kpi"><b>${wordLearned}/${vocab.words.length}</b><span>En az bir kez doğru bilinen kelime</span></div>
        <div class="kpi"><b>${vLevel}/${vocab.levels}</b><span>Kelime seviyesi</span></div>
        <div class="kpi"><b>${answers.length ? Math.round((correct / answers.length) * 100) + "%" : "—"}</b><span>Doğru cevap oranı (${correct}/${answers.length})</span></div>
      </div>
      <h2>Harflerin durumu</h2>
      <div class="bars">${Object.entries(STATUS).map(([k, label]) => `<div class="bar-row"><span>${label}</span><div class="bar"><i class="st-${k}" style="width:${(counts[k] / 28) * 100}%"></i></div><b>${counts[k]}</b></div>`).join("")}</div>
      <h2>Kullanım</h2>
      <table class="tbl"><tr><td>Bugün</td><td>${fmtMin(usage(1))}</td></tr><tr><td>Son 7 gün</td><td>${fmtMin(usage(7))}</td></tr><tr><td>Son 30 gün</td><td>${fmtMin(usage(30))}</td></tr>
        <tr><td>Tamamlanan oyun</td><td>${games}</td></tr><tr><td>Harf çizme</td><td>${traces}</td></tr><tr><td>Tamamlanan kelime dersi</td><td>${lessons}</td></tr></table>
      <p class="note">Kullanım süresi, uygulama ekranda açıkken ölçülür. Haftalık ve aylık ayrıntı "Raporlar" sekmesindedir.</p>
    </section>

    <section data-panel="1" hidden>
      <div class="tbl-wrap"><table class="tbl letters-tbl">
        <thead><tr><th>Harf</th><th>Durum</th><th>Gösterim</th><th>Doğru</th><th>Yanlış</th><th>Son çalışma</th><th>Sonraki tekrar</th></tr></thead>
        <tbody>${content.letters.map((l) => { const it = letterItems.get("letter:" + l.id); const st = statusOf(it, now);
          return `<tr><td><span class="ar">${esc(l.char)}</span> ${esc(l.name_tr)}</td><td><span class="pill st-${st}">${STATUS[st]}</span></td><td>${it?.shown ?? 0}</td><td>${it?.correct ?? 0}</td><td>${it?.wrong ?? 0}</td><td>${fmtDate(it?.last)}</td><td>${it?.correct ? fmtDate(it.next) : "—"}</td></tr>`; }).join("")}</tbody>
      </table></div>
      <p class="note">"İyi biliniyor" için en az 2 farklı günde ve 2 farklı oyun türünde doğru cevap gerekir.</p>
    </section>

    <section data-panel="5" hidden>
      <p>Şu anki seviye: <b>${vLevel}</b>. ${placement ? `Seviye testi: ${fmtDate(placement.t)} → seviye ${placement.level}.` : "Seviye testi henüz yapılmadı."}
        ${placed ? `Seviye 1–${placed} test sonucuna göre atlandı; bu seviyelerdeki kelimeler <b>öğrenildi sayılmaz</b>, yalnızca çalışıldıkça sayılır.` : ""}</p>
      <button class="btn primary" id="w-place">Seviye testini başlat (çocukla birlikte)</button>
      <label class="row">Seviyeyi elle ayarla <select id="w-level">${Array.from({ length: vocab.levels }, (_, i) => `<option value="${i + 1}" ${vLevel === i + 1 ? "selected" : ""}>${i + 1}</option>`).join("")}</select></label>
      <h2>Kelimelerin durumu</h2>
      <div class="bars">${Object.entries(STATUS).map(([k, label]) => `<div class="bar-row"><span>${label}</span><div class="bar"><i class="st-${k}" style="width:${(wc[k] / Math.max(vocab.words.length, 1)) * 100}%"></i></div><b>${wc[k]}</b></div>`).join("")}</div>
      <h2>Seviyeler</h2>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Seviye</th><th>Derste çalışılan</th><th>Doğru bilinen</th><th>İyi/kalıcı</th><th>Tekrar gereken</th></tr></thead>
        <tbody>${Array.from({ length: vocab.levels }, (_, i) => { const st = levelStats(wordsOfLevel(i + 1), wordItems, now);
          return `<tr><td>${i + 1}${st.done ? " ✓" : ""}</td><td>${st.studied}/${st.total}</td><td>${st.learned}</td><td>${st.good}</td><td>${st.review}</td></tr>`; }).join("")}</tbody></table></div>
      <h2>Kategoriler</h2>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Kategori</th><th>Doğru bilinen</th><th>Tekrar gereken</th></tr></thead>
        <tbody>${vocab.cats.map((c) => { const ws = wordsOfCat(c.id);
          return `<tr><td>${esc(c.emoji)} ${esc(c.tr)}</td><td>${ws.filter((w) => wordItems.get("word:" + w.id)?.correct > 0).length}/${ws.length}</td><td>${dueWords(ws, wordItems, now, 999).length}</td></tr>`; }).join("")}</tbody></table></div>
      <p class="note">Seviye, o seviyedeki kelimelerin tamamı derste çalışılıp %80'i en az bir kez doğru bilinince otomatik ilerler. Resmi (emojisi) olmayan kelimeler kartta öğretilir ama resimli sorulara girmez.</p>
      <p class="status" id="w-msg" role="status"></p>
    </section>

    <section data-panel="7" hidden>
      <div class="seg" role="group" aria-label="Dönem"><button data-period="7" aria-pressed="true">Son 7 gün</button><button data-period="30" aria-pressed="false">Son 30 gün</button></div>
      <div id="report"></div>
      <h2>Dışa aktar</h2>
      <p>Excel'de açılabilen CSV dosyaları. Dosyalar yalnızca sizin seçtiğiniz yere kaydedilir.</p>
      <button class="btn" id="csv-words">Kelime ve harf raporu (CSV)</button> <button class="btn" id="csv-events">Olay günlüğü (CSV)</button>
      <p class="status" id="csv-msg" role="status"></p>
    </section>

    <section data-panel="6" hidden>
      <p>Aile üyelerini ve fotoğraflarını ekleyin. Fotoğraflar <b>yalnızca bu iPhone'da</b> saklanır, internete gönderilmez. Konum bilgisi silinir ve fotoğraf küçültülür. Yedek dosyası aile fotoğraflarını da içerir; dosyayı güvenli bir yerde saklayın.</p>
      <div class="fam-admin" id="fam-list"></div>
      <h2>Yeni kişi</h2>
      <label class="row">Kerem ona nasıl sesleniyor? (Arapça)<input id="fam-call" dir="rtl" lang="ar" maxlength="30" placeholder="بابا"></label>
      <div class="chips">${CALL_SUGGESTIONS.map((c) => `<button class="chip" data-call="${esc(c)}">${esc(c)}</button>`).join("")}</div>
      <label class="btn file-btn">Fotoğraf seç<input type="file" id="fam-photo" accept="image/*" hidden></label> <span id="fam-prev"></span>
      <button class="btn primary" id="fam-add">Ekle</button>
      <p class="status" id="fam-msg" role="status"></p>
    </section>

    <section data-panel="2" hidden>
      <label class="row">Ses hızı
        <select id="set-rate">${[[0.8, "Yavaş"], [1, "Normal"], [1.15, "Hızlı"]].map(([v, t]) => `<option value="${v}" ${s.voiceRate == v ? "selected" : ""}>${t}</option>`).join("")}</select></label>
      <label class="row">Efekt sesleri <input type="checkbox" id="set-sfx" ${s.sfx ? "checked" : ""}></label>
      <label class="row">Animasyonları azalt <input type="checkbox" id="set-motion" ${s.reduceMotion ? "checked" : ""}></label>
      <label class="row">Önce tekrar (derslerde zamanı gelen 5 tekrar sorusu yeni kelimelerden önce gelir) <input type="checkbox" id="set-review" ${s.reviewFirst ? "checked" : ""}></label>
      <h2>Odak kategorileri</h2>
      <p class="note">Seçilen kategoriler oyunlarda daha sık çıkar. Hiçbiri seçili değilse tüm kategoriler kullanılır.</p>
      <div class="checks">${vocab.cats.map((c) => `<label><input type="checkbox" data-focus="${esc(c.id)}" ${(s.focusCats || []).includes(c.id) ? "checked" : ""}> ${esc(c.emoji)} ${esc(c.tr)}</label>`).join("")}</div>
      <h2>Oyunlar</h2>
      <p class="note">Kapatılan oyunlar çocuğun oyun listesinde görünmez.</p>
      <div class="checks">${content.games.map((g) => `<label><input type="checkbox" data-game="${esc(g.id)}" ${disabledGames.includes(g.id) ? "" : "checked"}> ${esc(g.emoji)} ${esc(g.tr)}</label>`).join("")}</div>
      <p class="note">Hatırlatıcı bildirimler: iPhone'da ana ekrana eklenmiş bir web uygulaması, internet ve sunucu olmadan zamanlanmış bildirim gönderemez. Bu yüzden uygulamada hatırlatıcı yok; iPhone'un Saat veya Anımsatıcılar uygulamasını kullanabilirsiniz.</p>
      <button class="btn" id="set-pin">PIN'i değiştir</button>
      <p class="status" id="set-msg" role="status"></p>
    </section>

    <section data-panel="3" hidden>
      <p>Yedek dosyası tüm ilerlemeyi içerir ve yalnızca sizin seçtiğiniz yere kaydedilir. iPhone'da "Dosyalar'a Kaydet"i seçin. Haftada bir yedek almanızı öneririm.</p>
      <p>Son yedek: <b id="last-backup">${fmtDate(lastBackupAt)}</b></p>
      <button class="btn primary" id="bk-save">Yedek al</button>
      <label class="btn file-btn">Yedekten geri yükle<input type="file" id="bk-file" accept="application/json,.json" hidden></label>
      <div id="bk-confirm" hidden class="confirm"></div>
      <hr>
      <button class="btn danger" id="wipe">Tüm öğrenme verilerini sil</button>
      <div id="wipe-confirm" hidden class="confirm"><p>Tüm ilerleme, yıldızlar, ayarlar ve PIN silinecek. Bu geri alınamaz.</p><button class="btn danger" id="wipe-yes">Evet, hepsini sil</button> <button class="btn" id="wipe-no">Vazgeç</button></div>
      <p class="status" id="bk-msg" role="status"></p>
    </section>

    <section data-panel="4" hidden>
      <table class="tbl">
        <tr><td>Uygulama sürümü</td><td>${esc(CONFIG.appVersion)}</td></tr>
        <tr><td>Harf sayısı</td><td>${content.letters.length}</td></tr>
        <tr><td>Kelime / seviye / kategori</td><td>${vocab.words.length} / ${vocab.levels} / ${vocab.cats.length}</td></tr>
        <tr><td>Resmi (emojisi) olmayan kelime</td><td>${vocab.words.filter((w) => !w.emoji).length}</td></tr>
        <tr><td>İçerik doğrulama</td><td>${content.problems.length ? `<span class="warn">${content.problems.length} sorun</span><ul>${content.problems.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : "Sorun yok"}</td></tr>
        <tr><td>Uzman onayı bekleyen harf içeriği</td><td>${content.letters.filter((l) => l.review === "needs_native_review").length}/28</td></tr>
        <tr><td>Paketlenmiş ses dosyası</td><td>${audio.availableCount()}${audio.availableCount() ? '<p class="note" id="ai-voice">Kayıtlı seslerin çoğu yapay zekâ ile üretildi: Microsoft Azure, Suriye Arapçası sesleri Amany ve Laith (hikâye anlatıcısı). Gerçek bir kişinin sesi değildir. Kaynak listesi: docs/SOUNDS.md.</p>' : ""}</td></tr>
        <tr><td>Kelime, hikâye ve şarkı kayıtları (internetsiz)</td><td id="aud-state">${optAudio.length ? `${optReady}/${optAudio.length} cihazda hazır ${optReady < optAudio.length ? '<button class="btn" id="aud-dl">İnternetsiz kullanım için indir</button>' : ""}` : "Henüz kayıt yok: cihazın Arapça sesi kullanılıyor."}</td></tr>
        <tr><td>Bu oturumda eksik bulunan ses</td><td>${missing.length}${missing.length ? `<details><summary>Listeyi göster</summary><ul>${missing.map(([f, t]) => `<li><code>${esc(f)}</code> <span class="ar">${esc(t)}</span></li>`).join("")}</ul></details>` : ""}</td></tr>
        <tr><td>Cihazdaki Arapça yedek ses</td><td>${esc(audio.deviceVoiceName() || "Yok")}</td></tr>
        <tr><td>Çevrimdışı hazır</td><td>${navigator.serviceWorker?.controller ? "Evet" : "Hayır (ilk açılıştan sonra hazır olur)"}</td></tr>
        <tr><td>Kalıcı depolama</td><td>${persisted === true ? "Verildi" : persisted === false ? "Verilmedi: düzenli yedek alın" : "Bilinmiyor"}</td></tr>
        <tr><td>Kullanılan alan</td><td>${est?.usage != null ? (est.usage / 1048576).toFixed(1) + " MB" : "—"}</td></tr>
        <tr><td>Veri deposu</td><td>${db.isPersistentStore ? "IndexedDB" : '<span class="warn">Geçici bellek: ilerleme kaydedilmiyor</span>'}</td></tr>
      </table>
    </section>
  </div>`;

  const $ = (sel) => root.querySelector(sel);
  $("#p-exit").addEventListener("click", () => { unlockedUntil = 0; go("home"); });
  root.querySelectorAll("[data-tab]").forEach((t) => t.addEventListener("click", () => {
    root.querySelectorAll("[data-tab]").forEach((x) => x.setAttribute("aria-selected", x === t));
    root.querySelectorAll("[data-panel]").forEach((p) => (p.hidden = p.dataset.panel !== t.dataset.tab));
  }));
  const saved = (m = "Kaydedildi.") => { $("#set-msg").textContent = m; };
  $("#set-rate").addEventListener("change", (e) => settings.update({ voiceRate: +e.target.value }).then(() => saved()));
  $("#set-sfx").addEventListener("change", (e) => settings.update({ sfx: e.target.checked }).then(() => saved()));
  $("#set-motion").addEventListener("change", (e) => settings.update({ reduceMotion: e.target.checked }).then(() => saved()));
  $("#set-review").addEventListener("change", (e) => settings.update({ reviewFirst: e.target.checked }).then(() => saved()));
  root.querySelectorAll("[data-focus]").forEach((c) => c.addEventListener("change", () =>
    settings.update({ focusCats: [...root.querySelectorAll("[data-focus]:checked")].map((x) => x.dataset.focus) }).then(() => saved())));
  root.querySelectorAll("[data-game]").forEach((c) => c.addEventListener("change", async () => {
    const off = [...root.querySelectorAll("[data-game]")].filter((x) => !x.checked).map((x) => x.dataset.game);
    await db.set("disabledGames", off); saved(off.length ? `${off.length} oyun kapalı.` : "Tüm oyunlar açık.");
  }));

  // Raporlar
  const GAME_NAME = Object.fromEntries(content.games.map((g) => [g.id, g.tr]));
  Object.assign(GAME_NAME, { review: "Tekrar", "lesson-pick": "Ders kontrolü", placement: "Seviye testi", story: "Hikâye soruları", "family-find": "Aile: kim nerede?", "family-memory": "Aile hafıza", test: "Test" });
  const SKILL = { listening: "Dinleme", phonics: "Ses bilgisi", reading: "Okuma", spelling: "Heceleme", vocabulary: "Kelime ve kategori", comprehension: "Anlama", memory: "Hafıza", visual: "Görsel", numbers: "Sayılar", alphabet: "Alfabe", writing: "Yazma", logic: "Mantık" };
  const delta = (a, b) => (b === null || a === null || a === b ? "" : `<small class="${a > b ? "up" : "down"}">${a > b ? "▲" : "▼"} ${Math.abs(a - b)}</small>`);
  const report = (days) => {
    const ds = dailySeries(events, days, now), { cur, prev } = periodSummary(items, events, days, now);
    const fmtD = (t) => new Date(t).toLocaleDateString("tr-TR", { day: "numeric", month: "short" });
    const every = days > 7 ? 5 : 1;
    const gt = gameTable(events, days, now), sk = skillTable(items), hw = hardestWords(items);
    $("#report").innerHTML = `
      <div class="kpis">
        <div class="kpi"><b>${fmtMin(cur.minutes * 60000)}</b><span>Kullanım ${delta(cur.minutes, prev.minutes)}</span></div>
        <div class="kpi"><b>${cur.activeDays}</b><span>Aktif gün ${delta(cur.activeDays, prev.activeDays)}</span></div>
        <div class="kpi"><b>${cur.newWords}</b><span>İlk kez doğru bilinen kelime ${delta(cur.newWords, prev.newWords)}</span></div>
        <div class="kpi"><b>${cur.accuracy === null ? "—" : cur.accuracy + "%"}</b><span>İlk deneme doğruluğu (${cur.correct}/${cur.answers})</span></div>
      </div>
      <p class="note">Oklar bir önceki ${days} günle karşılaştırır.</p>
      <table class="tbl"><tr><td>Yeni harf (ilk doğru)</td><td>${cur.newLetters}</td></tr><tr><td>Ders</td><td>${cur.lessons}</td></tr><tr><td>Oyun</td><td>${cur.games}</td></tr>
        <tr><td>Tekrar</td><td>${cur.reviews}</td></tr><tr><td>Hikâye</td><td>${cur.stories}</td></tr><tr><td>Şarkı</td><td>${cur.songs}</td></tr></table>
      <h2>Günlük kullanım (dakika)</h2>
      ${barChart({ series: [{ name: "Dakika", color: "#3D8BFF" }], rows: ds.map((d) => ({ label: fmtD(d.t), values: [d.min], tip: `${fmtD(d.t)}: ${d.min} dk` })), labelEvery: every, unit: "dakika" })}
      <h2>Günlük cevaplar</h2>
      ${barChart({ series: [{ name: "Doğru", color: "#22A96B" }, { name: "Yanlış", color: "#E5533D" }], rows: ds.map((d) => ({ label: fmtD(d.t), values: [d.ok, d.bad], tip: `${fmtD(d.t)}: ${d.ok} doğru, ${d.bad} yanlış` })), labelEvery: every })}
      <details><summary>Tablo olarak göster</summary><table class="tbl"><thead><tr><th>Gün</th><th>Dakika</th><th>Doğru</th><th>Yanlış</th></tr></thead>
        <tbody>${ds.map((d) => `<tr><td>${fmtD(d.t)}</td><td>${d.min}</td><td>${d.ok}</td><td>${d.bad}</td></tr>`).join("")}</tbody></table></details>
      <h2>Oyun analizi</h2>
      ${gt.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Oyun</th><th>Bitirilen</th><th>Cevap</th><th>Doğruluk</th><th>Son</th></tr></thead>
        <tbody>${gt.map((g) => `<tr><td>${esc(GAME_NAME[g.id] || g.id)}</td><td>${g.played}</td><td>${g.answers}</td><td>${g.answers ? Math.round((g.correct / g.answers) * 100) + "%" : "—"}</td><td>${g.last ? fmtDate(g.last) : "—"}</td></tr>`).join("")}</tbody></table></div>` : "<p>Bu dönemde oyun yok.</p>"}
      <h2>Beceriler (tüm zamanlar)</h2>
      ${sk.length ? `<table class="tbl"><thead><tr><th>Beceri</th><th>Cevap</th><th>Doğruluk</th></tr></thead><tbody>${sk.map((x) => `<tr><td>${esc(SKILL[x.skill] || x.skill)}</td><td>${x.total}</td><td>${x.accuracy}%</td></tr>`).join("")}</tbody></table>` : "<p>Henüz veri yok.</p>"}
      <h2>En çok zorlanılan kelimeler</h2>
      ${hw.length ? `<table class="tbl"><thead><tr><th>Kelime</th><th>Doğru</th><th>Yanlış</th></tr></thead><tbody>${hw.map((i) => { const w = vocab.byId.get(i.id.slice(5)); return `<tr><td><span class="ar">${esc(w?.ar || i.id)}</span> ${esc(w?.tr || "")}</td><td>${i.correct}</td><td>${i.wrong}</td></tr>`; }).join("")}</tbody></table>` : "<p>En az 2 kez yanlış bilinen kelime yok.</p>"}`;
  };
  report(7);
  root.querySelectorAll("[data-period]").forEach((b) => b.addEventListener("click", () => {
    root.querySelectorAll("[data-period]").forEach((x) => x.setAttribute("aria-pressed", x === b)); report(+b.dataset.period);
  }));
  const stamp = new Date().toISOString().slice(0, 10);
  $("#csv-words").addEventListener("click", async () => {
    const rows = [["Tür", "Kimlik", "Arapça", "Türkçe", "Kategori", "Seviye", "Durum", "Gösterim", "Doğru", "Yanlış", "Son çalışma", "Sonraki tekrar"]];
    const byId = new Map(items.map((i) => [i.id, i]));
    const iso = (t) => (t ? new Date(t).toISOString().slice(0, 16).replace("T", " ") : "");
    content.letters.forEach((l) => { const it = byId.get("letter:" + l.id); rows.push(["harf", l.id, l.char, l.name_tr, "", "", STATUS[statusOf(it, now)], it?.shown ?? 0, it?.correct ?? 0, it?.wrong ?? 0, iso(it?.last), it?.correct ? iso(it.next) : ""]); });
    vocab.words.forEach((w) => { const it = byId.get("word:" + w.id); rows.push(["kelime", w.id, w.ar, w.tr, w.cat, w.lvl, STATUS[statusOf(it, now)], it?.shown ?? 0, it?.correct ?? 0, it?.wrong ?? 0, iso(it?.last), it?.correct ? iso(it.next) : ""]); });
    await shareFile(`kerem-kelimeler-${stamp}.csv`, toCSV(rows), "text/csv"); $("#csv-msg").textContent = `${rows.length - 1} satır hazırlandı.`;
  });
  $("#csv-events").addEventListener("click", async () => {
    const rows = [["Zaman", "Olay", "Öğe", "Oyun", "Doğru", "Süre (sn)"]];
    events.forEach((e) => rows.push([new Date(e.t).toISOString().slice(0, 19).replace("T", " "), e.type, e.id || "", e.game || "", e.correct === undefined ? "" : e.correct ? "evet" : "hayır", e.ms ? Math.round(e.ms / 1000) : ""]));
    await shareFile(`kerem-olaylar-${stamp}.csv`, toCSV(rows), "text/csv"); $("#csv-msg").textContent = `${rows.length - 1} olay hazırlandı.`;
  });

  $("#set-pin").addEventListener("click", async () => { await db.del("parentPin"); unlockedUntil = 0; pinScreen(root, null); });

  // Aile
  let famPhoto = null;
  const famList = async () => {
    const l = await family.list();
    $("#fam-list").innerHTML = l.length ? l.map((m) => `<div class="fam-row"><img src="${esc(m.photo)}" alt=""><span class="ar">${esc(m.call)}</span><button class="btn danger" data-del="${esc(m.id)}">Sil</button></div>`).join("") : "<p>Henüz kimse eklenmedi.</p>";
    $("#fam-list").querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", async () => {
      if (b.dataset.sure) { await family.remove(b.dataset.del); famList(); } else { b.dataset.sure = "1"; b.textContent = "Emin misiniz? Silmek için tekrar dokunun"; }
    }));
  };
  famList();
  root.querySelectorAll("[data-call]").forEach((c) => c.addEventListener("click", () => { $("#fam-call").value = c.dataset.call; }));
  $("#fam-photo").addEventListener("change", async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { famPhoto = await resizePhoto(f); $("#fam-prev").innerHTML = `<img class="fam-thumb" src="${famPhoto}" alt="">`; } catch { $("#fam-msg").textContent = "Fotoğraf okunamadı."; }
  });
  $("#fam-add").addEventListener("click", async () => {
    const call = $("#fam-call").value.trim();
    if (!call || !famPhoto) { $("#fam-msg").textContent = "Lütfen hem seslenişi hem fotoğrafı girin."; return; }
    await family.add({ call, photo: famPhoto }); famPhoto = null; $("#fam-call").value = ""; $("#fam-prev").innerHTML = ""; e_reset();
    $("#fam-msg").textContent = call + " eklendi."; famList();
  });
  const e_reset = () => { $("#fam-photo").value = ""; };

  $("#w-place").addEventListener("click", () => go("placement"));
  $("#w-level").addEventListener("change", async (e) => { await db.set("vocabLevel", +e.target.value); await db.addEvent({ t: Date.now(), type: "level_set", level: +e.target.value }); $("#w-msg").textContent = "Seviye " + e.target.value + " olarak ayarlandı."; });

  const bkMsg = (m) => { $("#bk-msg").textContent = m; };
  $("#bk-go")?.addEventListener("click", () => root.querySelector('[data-tab="3"]').click());
  $("#aud-dl")?.addEventListener("click", async (e) => {
    e.target.disabled = true;
    const r = await downloadAudio(optAudio, (d, n) => { e.target.textContent = `İndiriliyor… ${d}/${n}`; });
    $("#aud-state").textContent = `${await cachedCount(optAudio)}/${optAudio.length} cihazda hazır` + (r.failed ? ` (${r.failed} dosya indirilemedi; internet bağlantısını kontrol edip tekrar deneyin)` : "");
  });
  $("#bk-save").addEventListener("click", async () => {
    const b = await makeBackup();
    const r = await shareBackupFile(b);
    if (r !== "cancelled") { await db.set("lastBackupAt", Date.now()); $("#last-backup").textContent = fmtDate(Date.now()); $("#bk-due")?.remove(); root.querySelector('[data-tab="3"]').textContent = "Yedek"; bkMsg("Yedek hazırlandı: " + b.data.items.length + " kayıt, " + b.data.events.length + " olay."); }
  });
  $("#bk-file").addEventListener("change", async (e) => {
    const f = e.target.files[0]; if (!f) return;
    let obj; try { obj = JSON.parse(await f.text()); } catch { bkMsg("Dosya okunamadı: geçerli bir yedek dosyası seçin."); return; }
    const err = validateBackup(obj); if (err) { bkMsg(err); return; }
    const c = $("#bk-confirm"); c.hidden = false;
    c.innerHTML = `<p>${esc(fmtDate(Date.parse(obj.exportedAt)))} tarihli yedek: ${obj.data.items.length} kayıt, ${obj.data.events.length} olay. Mevcut veriler bu yedekle değiştirilecek.</p><button class="btn primary" id="bk-yes">Geri yükle</button> <button class="btn" id="bk-no">Vazgeç</button>`;
    c.querySelector("#bk-no").onclick = () => { c.hidden = true; e.target.value = ""; };
    c.querySelector("#bk-yes").onclick = async () => { await restoreBackup(obj); await settings.load(); c.hidden = true; bkMsg("Yedek geri yüklendi."); setTimeout(() => panel(root), 600); };
  });
  $("#wipe").addEventListener("click", () => { $("#wipe-confirm").hidden = false; });
  $("#wipe-no").addEventListener("click", () => { $("#wipe-confirm").hidden = true; });
  $("#wipe-yes").addEventListener("click", async () => { await db.clearAll(); await settings.load(); unlockedUntil = 0; bkMsg("Tüm veriler silindi."); setTimeout(() => go("home"), 600); });
}
