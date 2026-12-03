import { CONFIG } from "./config.js";
import { db, requestPersistence } from "./core/db.js";
import { settings } from "./core/settings.js";
import { audio } from "./core/audio.js";
import { content, loadContent } from "./core/content.js";
import { progress } from "./engines/progress.js";
import { ICONS } from "./ui/icons.js";
import * as Home from "./screens/home.js";
import * as Letters from "./screens/letters.js";
import * as Letter from "./screens/letter.js";
import * as Games from "./screens/games.js";
import * as Hunt from "./screens/hunt.js";
import * as Trace from "./screens/trace.js";
import * as Parent from "./screens/parent.js";
import * as Splash from "./screens/splash.js";
import * as Journey from "./screens/journey.js";
import * as Lesson from "./screens/lesson.js";
import * as Words from "./screens/words.js";
import * as Review from "./screens/review.js";
import * as Placement from "./screens/placement.js";
import * as Play from "./screens/play.js";
import * as City from "./screens/city.js";
import * as Badges from "./screens/badges.js";
import * as Stories from "./screens/stories.js";
import * as Songs from "./screens/songs.js";
import * as Family from "./screens/family.js";
import { world, loadWorld } from "./core/world.js";
import { setOutfit } from "./ui/avatar.js";
import { vocab, loadVocab } from "./core/vocab.js";

const ROUTES = { home: Home, letters: Letters, letter: Letter, games: Games, hunt: Hunt, trace: Trace, parent: Parent,
  journey: Journey, lesson: Lesson, words: Words, review: Review, placement: Placement, play: Play, city: City, badges: Badges, stories: Stories, songs: Songs, family: Family };
const root = document.getElementById("app");
let cleanup = null;
let started = false;

function parse() {
  const h = decodeURIComponent(location.hash.slice(1)) || "home";
  const i = h.indexOf("-");
  return i < 0 ? { name: h, arg: "" } : { name: h.slice(0, i), arg: h.slice(i + 1) };
}

let renderSeq = 0;
let updateReady = false;
async function render() {
  const { name, arg } = parse();
  const screen = ROUTES[name] || Home;
  if (updateReady && started && screen === Home) { location.reload(); return; }
  const seq = ++renderSeq;
  if (typeof cleanup === "function") { try { cleanup(); } catch {} }
  cleanup = null;
  // Her ekran kendi kabına çizilir. Kullanıcı bu arada başka ekrana geçerse geç biten
  // (ör. dosya yükleyen) ekran, belgeden ayrılmış kaba yazar ve yeni ekranı bozmaz.
  const view = document.createElement("div");
  view.className = "view";
  root.replaceChildren(view);
  root.className = "screen screen-" + name;
  if (!started && name !== "parent") {
    cleanup = Splash.render(view, { onStart: () => { started = true; render(); } });
    return;
  }
  let c;
  try {
    c = await screen.render(view, { arg });
  } catch (e) {
    console.error(e);
    if (seq === renderSeq) {
      view.innerHTML = `<div class="error-box"><p>حدث خطأ صغير</p><button class="big-btn" id="err-home" aria-label="الرئيسية">🏠</button></div>`;
      view.querySelector("#err-home").addEventListener("click", () => (location.hash = "home"));
    }
  }
  if (seq !== renderSeq) { if (typeof c === "function") { try { c(); } catch {} } return; }
  cleanup = c;
  // Ortak ikonlar ve geri tuşu
  view.querySelectorAll(".i-back").forEach((el) => (el.outerHTML = ICONS.back));
  view.querySelectorAll(".i-speaker").forEach((el) => (el.outerHTML = ICONS.speaker));
  view.querySelectorAll("[data-back]").forEach((b) => b.addEventListener("click", () => (location.hash = b.dataset.back)));
  window.scrollTo(0, 0);
}

function registerSW() {
  if (!("serviceWorker" in navigator) || location.protocol === "file:") return;
  navigator.serviceWorker.register("sw.js").catch((e) => console.warn("Service worker kaydedilemedi", e));
  // Güncelleme: yeni sürüm etkinleşince sayfa eski ve yeni dosyaları karıştırmasın diye yeniden yüklenir.
  // Oyunun veya hikâyenin ortasında değil, çocuk ana ekrana döndüğünde yapılır.
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (hadController) updateReady = true; });
}

async function boot() {
  await settings.load();
  await Promise.all([loadContent(), loadVocab(), loadWorld()]);
  const outfitId = await db.get("outfit", "blue");
  setOutfit(world.outfits.find((o) => o.id === outfitId));
  await audio.init();
  requestPersistence();
  registerSW();
  window.addEventListener("hashchange", () => { audio.stop(); render(); });
  // Uygulamanın kullanım süresi: görünür olduğu süre ölçülür (ebeveyn paneli için gerçek veri).
  let visibleSince = document.visibilityState === "visible" ? Date.now() : null;
  const flush = () => { if (visibleSince) { const ms = Date.now() - visibleSince; if (ms > 1000) progress.event("usage", { ms }); visibleSince = null; } };
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") visibleSince = Date.now(); else flush(); });
  setInterval(() => { if (visibleSince) { flush(); visibleSince = Date.now(); } }, 60000);
  await render();
}

// Testler ve hata ayıklama için (kişisel veri içermez).
window.__kerem = { CONFIG, db, content, vocab, world, progress, audio, settings };
boot();
