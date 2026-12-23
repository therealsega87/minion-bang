// Films play by themselves, without sound, and can always be stopped.
function wireFilm(film) {
  const video = film.querySelector("video");
  if (!video || film.querySelector("button")) return;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "film-button";
  const label = () => { button.textContent = video.paused ? "Play" : "Pause"; };
  button.addEventListener("click", () => { if (video.paused) video.play(); else video.pause(); });
  for (const event of ["play", "pause"]) video.addEventListener(event, label);
  film.append(button);
  label();
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) video.play().catch(label);
}

// The rule of Flee, Mortals!: the damage left over, divided by the hit points of a minion, rounded up.
function wireTally(form) {
  const read = name => Math.max(0, Math.floor(Number(form.querySelector(`[name="${name}"]`).value) || 0));
  const result = form.querySelector(".tally-result");
  const sum = form.querySelector(".tally-sum");
  const row = form.querySelector(".tally-row");
  const update = () => {
    const [damage, hp, near] = [read("damage"), Math.max(1, read("hp")), Math.min(40, read("near"))];
    const left = Math.max(0, damage - hp);
    const paid = Math.ceil(left / hp);
    const more = Math.min(paid, near);
    if (damage === 0) {
      result.textContent = "No damage: nobody falls.";
      sum.textContent = "";
    } else {
      result.textContent = more === 0 ? "Only the minion you hit falls." : `The minion you hit falls, and ${more} more.`;
      sum.textContent = left === 0
        ? "There is no damage left over."
        : `${damage} − ${hp} = ${left} left over. ${left} ÷ ${hp}, rounded up, is ${paid}.${paid > near ? ` Only ${near} in range.` : ""}`;
    }
    row.replaceChildren(...Array.from({ length: near + 1 }, (_, index) => {
      const minion = document.createElement("i");
      if (damage > 0 && index === 0) minion.className = "hit";
      else if (damage > 0 && index <= more) minion.className = "falls";
      return minion;
    }));
  };
  form.addEventListener("input", update);
  update();
}

function start() {
  document.querySelectorAll(".film").forEach(wireFilm);
  document.querySelectorAll(".tally").forEach(wireTally);
}

if (window.document$) window.document$.subscribe(start);
else document.addEventListener("DOMContentLoaded", start);
