// أغانيّ: 20 özgün şarkı. Her satır önce okunur, sonra melodisi çalar (karaoke gibi vurgulanır).
// Şarkı söylenmiş gerçek kayıt eklenirse (assets/audio/songs/<id>.mp3) o çalınır.
import { audio } from "../core/audio.js";
import { db } from "../core/db.js";
import { library, loadLibrary } from "../core/library.js";
import { melody } from "../core/melody.js";
import { progress } from "../engines/progress.js";
import { celebrateRewards } from "../ui/rewards.js";
import { ICONS } from "../ui/icons.js";
import { esc, go, header } from "../ui/dom.js";

export async function render(root, { arg }) {
  await loadLibrary();
  const song = library.songs.find((s) => s.id === arg);
  if (song) return player(root, song);
  const heard = new Set((await db.allEvents()).filter((e) => e.type === "song_done").map((e) => e.id));
  root.innerHTML = `${header({ title: "أغانيّ" })}
    <div class="song-list">${library.songs.map((s) => `<button class="song-card ${heard.has(s.id) ? "is-heard" : ""}" data-id="${esc(s.id)}" aria-label="${esc(s.title)}">
      <span class="song-pic" aria-hidden="true">${esc(s.pic)}</span><span class="song-title">${esc(s.title)}</span>
      <span class="song-play">${heard.has(s.id) ? ICONS.star : ICONS.play}</span></button>`).join("")}</div>`;
  root.querySelector("[data-say-title]").addEventListener("click", () => audio.play({ file: "menu/songs.mp3", text: "أَغانِيّ" }));
  root.querySelectorAll(".song-card").forEach((b) => b.addEventListener("click", () => go("songs-" + b.dataset.id)));
}

function player(root, s) {
  let playing = false, alive = true, run = 0;
  root.innerHTML = `${header({ title: s.title, back: "songs" })}
    <div class="karaoke" data-song="${esc(s.id)}">
      <div class="k-pic" aria-hidden="true">${esc(s.pic)}</div>
      <ol class="k-lines">${s.lines.map((l, i) => `<li data-i="${i}"><span class="k-emo" aria-hidden="true">${esc(l.pic)}</span><span class="k-ar">${esc(l.ar)}</span></li>`).join("")}</ol>
      <div class="sound-row"><button class="round-btn big primary" id="k-play" aria-label="شغّل">${ICONS.play}</button></div>
    </div>`;
  const box = root.querySelector(".karaoke"), btn = root.querySelector("#k-play");
  root.querySelector("[data-say-title]").addEventListener("click", () => audio.play({ file: `songs/${s.id}-title.mp3`, text: s.title }));
  const mark = (i) => box.querySelectorAll(".k-lines li").forEach((li) => { li.classList.toggle("now", +li.dataset.i === i); li.classList.toggle("done", +li.dataset.i < i); });
  async function play() {
    const my = ++run; playing = true; btn.innerHTML = ICONS.repeat; box.dataset.state = "playing";
    for (let i = 0; i < s.lines.length; i++) {
      if (!alive || my !== run) return;
      mark(i); box.dataset.line = i;
      box.querySelector(`li[data-i="${i}"]`).scrollIntoView({ block: "nearest", behavior: "smooth" });
      await audio.playWait({ file: `songs/${s.id}-${i + 1}.mp3`, text: s.lines[i].ar });
      if (!alive || my !== run) return;
      await melody.play(s.lines[i].notes, s.bpm);
    }
    if (!alive || my !== run) return;
    mark(s.lines.length); playing = false; btn.innerHTML = ICONS.play; box.dataset.state = "done";
    await progress.event("song_done", { id: s.id });
    celebrateRewards().catch(() => {});
  }
  btn.addEventListener("click", () => { melody.stop(); audio.stop(); play(); });
  box.querySelectorAll(".k-lines li").forEach((li) => li.addEventListener("click", () => { if (!playing) audio.play({ file: `songs/${s.id}-${+li.dataset.i + 1}.mp3`, text: s.lines[+li.dataset.i].ar }); }));
  return () => { alive = false; melody.stop(); };
}
