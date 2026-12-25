"use strict";
/* =====================================================================
   HOME: the party around the campfire
   Mouse: hovering lights a figure and shows their label; a click opens their file.
   Touch: the first tap lights them and shows the label, the second opens the file.
   Keyboard: Tab moves between figures, Enter opens.
   Who sits where is in js/camp.js; the looks are in css/11-camp.css.
   ===================================================================== */
(() => {
  const camp = $("#camp"),
    tag = $("#campTag"),
    folk = Object.fromEntries(campFolk().map((c) => [c.key, c]));
  let lit = null,
    touch = false;

  function light(key) {
    if (key === lit) return;
    lit = key;
    camp.classList.toggle("has-lit", !!key);
    $$("#camp [data-lit]").forEach((im) => im.classList.toggle("on", im.dataset.lit === key));
    tag.classList.remove("on");
    if (!key) return;
    const c = folk[key],
      [x, y, way] = c.tag;
    tag.innerHTML = `<b>${esc(c.name)}</b>${c.sub ? `<span>${esc(c.sub)}</span>` : ""}`;
    tag.classList.toggle("down", way === "down");
    tag.style.left = pct(x, CAMP_W);
    tag.style.top = pct(y, CAMP_H);
    /* keep the whole label on screen when its figure sits near an edge */
    tag.style.setProperty("--nudge", "0px");
    const r = tag.getBoundingClientRect(),
      vw = document.documentElement.clientWidth,
      gap = 12;
    const push = r.left < gap ? gap - r.left : r.right > vw - gap ? vw - gap - r.right : 0;
    tag.style.setProperty("--nudge", Math.round(push) + "px");
    tag.classList.add("on");
    Sound.tick();
  }
  function open(key) {
    const c = folk[key];
    light(null);
    if (c.pc) openPc("pc-" + slug(c.pc));
    else openNpc(c.npc);
  }
  const keyOf = (e) => {
    const h = e.target.closest && e.target.closest("[data-camp]");
    return h ? h.dataset.camp : null;
  };

  /* the title fades once the campfire is mostly in view */
  const party = $("#party");
  const place = () =>
    camp.classList.toggle("at-fire", party.getBoundingClientRect().top < innerHeight * 0.45);
  addEventListener("scroll", place, { passive: true });
  addEventListener("resize", () => {
    light(null);
    place();
  });

  addEventListener("pointerdown", (e) => (touch = e.pointerType === "touch"), true);
  camp.addEventListener("pointerover", (e) => {
    if (e.pointerType !== "touch") light(keyOf(e));
  });
  camp.addEventListener("pointerleave", (e) => {
    if (e.pointerType !== "touch") light(null);
  });
  camp.addEventListener("click", (e) => {
    const key = keyOf(e);
    if (!key) {
      light(null);
      return;
    }
    if (touch && lit !== key) light(key);
    else open(key);
  });
  camp.addEventListener("keydown", (e) => {
    const key = keyOf(e);
    if (key && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      open(key);
    }
  });
  camp.addEventListener("focusin", (e) => {
    if (keyOf(e) && e.target.matches(":focus-visible")) light(keyOf(e));
  });
  camp.addEventListener("focusout", (e) => {
    if (keyOf(e) && !touch) light(null);
  });
})();
