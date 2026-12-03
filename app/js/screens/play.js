// Oyun oynatıcı: #play-<oyun>. Mekaniği seçer, ortak motorla çalıştırır, sonunda kutlar ve kaydeder.
import { content } from "../core/content.js";
import { audio } from "../core/audio.js";
import { GEN } from "../games/quizzes.js";
import * as Boards from "../games/boards.js";
import { makeContext, finishGame } from "../games/engine.js";
import { runQuiz, celebrate } from "../ui/quiz.js";
import { go, header } from "../ui/dom.js";

export async function render(root, { arg }) {
  const g = content.games.find((x) => x.id === arg);
  if (!g) return go("games");
  if (g.mech === "route") return go(g.route);
  const ctx = await makeContext(g.id);
  root.innerHTML = `${header({ title: g.label, back: "games" })}<div class="play" data-game="${g.id}" data-nopt="${ctx.nOpt}"></div>`;
  const box = root.querySelector(".play");
  root.querySelector("[data-say-title]").addEventListener("click", () => audio.play({ file: `games/${g.id}.mp3`, text: g.say }));
  const onDone = async (r) => {
    await finishGame(g.id, r);
    celebrate(box, { stars: r.score, onAgain: () => window.dispatchEvent(new HashChangeEvent("hashchange")), onHome: () => go("games") });
  };
  if (g.mech === "quiz") {
    const qs = GEN[g.id](ctx, g, { numerals: content.numerals });
    return runQuiz(box, qs, { game: g.id, skill: g.skill, onDone });
  }
  const fn = Boards[{ memory: "memory", pairs: "forms", float: "balloons", build: "build", sort: "sort" }[g.mech]];
  return fn(box, ctx, { onDone, game: g });
}
