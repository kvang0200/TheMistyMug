/* The chronicle book on the Sessions tab.
   Scrolling down past the latest session lifts a leather-bound book out of the mist. Breaking its
   wax seal opens it and riffles to the newest chapter. Every session is a chapter: a two-page
   spread with the map of where it happened on the left and the story on the right (phones and
   upright tablets show one page at a time). Pages turn by dragging, tapping a side, the buttons
   or the arrow keys.
   Reads only data.js. A chapter's place comes from its title, else the places first visited that
   session, else the chapter before; a session's `part` (optional) names the part of the book it
   starts. Built once into #bookMount by renderSessions() in 03-views.js. */
const Book = (() => {
  const root = document.getElementById("bookMount");
  if (!root) return { openAt() {}, layout() {} };
  const q = (s) => root.querySelector(s);
  const snd = (f) => {
    try {
      Sound[f]();
    } catch (e) {}
  };

  /* ---------- chapters from the sessions ---------- */
  const roman = (n) => {
    let o = "";
    for (const [v, s] of [
      [10, "X"],
      [9, "IX"],
      [5, "V"],
      [4, "IV"],
      [1, "I"],
    ])
      while (n >= v) {
        o += s;
        n -= v;
      }
    return o;
  };
  const pinOf = (name) =>
    PINS.find((p) => p.key === name) || PINS.find((p) => p.places && p.places.includes(name));
  const titlePin = (t) =>
    PINS.find((p) => p.key === t || p.label === t) ||
    PINS.find((p) => p.places && p.places.includes(t)) ||
    PINS.find((p) => t.includes(p.key) || (p.label && t.includes(p.label)));
  /* parts of the book, until data.js names them with `part` on a session */
  const PART_OF = {
    "Death House": "Out of the Mists",
    "Gates of Barovia": "Out of the Mists",
    Vallaki: "Vallaki",
    "Lake Zarovich": "Vallaki",
    "The Winery": "Vallaki",
  };

  const chapters = [];
  let prevPins = [],
    prevPart = null;
  D.sessions.forEach((s, i) => {
    const places = D.places.filter((p) => String(p.s) === String(s.n));
    const tp = titlePin(s.t);
    const pins = [];
    [tp, ...places.map((p) => pinOf(p.n))].forEach((p) => p && !pins.includes(p) && pins.push(p));
    if (!pins.length) pins.push(...prevPins);
    prevPins = pins;
    const main = pins[0] || PINS[0];
    const part =
      s.part ||
      PART_OF[main.key] ||
      (prevPart === "Vallaki" ? "Vallaki" : "The Village of Barovia");
    prevPart = part;
    const npcs = (s.who || []).map((id) => npcById[id] && npcById[id].name).filter(Boolean);
    chapters.push({
      i,
      s,
      num: roman(i + 1),
      places,
      pins,
      main,
      part,
      npcs,
      latest: i === D.sessions.length - 1,
    });
  });
  const latestIdx = chapters.length - 1;

  /* ---------- how much of the trail the party had walked by each chapter ---------- */
  const NS = "http://www.w3.org/2000/svg";
  const probe = document.createElementNS(NS, "svg");
  probe.setAttribute("aria-hidden", "true");
  probe.style.cssText = "position:absolute;width:0;height:0;visibility:hidden";
  document.body.appendChild(probe);
  const P = [TRAIL_MAIN, TRAIL_LAKE, TRAIL_SIDE].filter(Boolean).map((d) => {
    const el = document.createElementNS(NS, "path");
    el.setAttribute("d", d);
    probe.appendChild(el);
    const total = el.getTotalLength(),
      pts = [];
    for (let l = 0; l <= total; l += 4) {
      const pt = el.getPointAtLength(l);
      pts.push([pt.x, pt.y, l]);
    }
    return { d, total, pts };
  });
  probe.remove();
  const near = (pa, x, y) => {
    let best = [1e12, 0];
    for (const [px, py, l] of pa.pts) {
      const dd = (px - x) ** 2 + (py - y) ** 2;
      if (dd < best[0]) best = [dd, l];
    }
    return [Math.sqrt(best[0]), best[1]];
  };
  const branchAt = P.map((pa, j) => (j ? near(P[0], pa.pts[0][0], pa.pts[0][1])[1] : 0));
  const walked = (pins) => {
    const out = P.map((pa) => {
      let m = 0;
      pins.forEach((p) => {
        const [d, l] = near(pa, p.x, p.y);
        if (d < 70) m = Math.max(m, l);
      });
      return m;
    });
    out.forEach((v, j) => {
      if (j && v > 0) out[0] = Math.max(out[0], branchAt[j]);
    });
    return out;
  };
  const seen = [];
  chapters.forEach((c) => {
    c.before = walked(seen);
    c.pins.forEach((p) => !seen.includes(p) && seen.push(p));
    c.seen = seen.slice();
    c.after = walked(seen);
  });

  /* ---------- the map, inked onto a page ---------- */
  function mapSVG({ pins, now, before, after, view, labels }) {
    const [vx, vy, vw, vh] = view;
    const big = vw > 1200,
      sw = vw / (big ? 220 : 120),
      r = vw / (big ? 130 : 75),
      fs = vw / (big ? 30 : 17);
    let s = `<svg viewBox="${vx} ${vy} ${vw} ${vh}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><image class="bk-mimg" href="img/barovia-map.webp" width="${MAP_W}" height="${MAP_H}"/>`;
    P.forEach((pa, j) => {
      if (after[j] > 0)
        s += `<path class="bk-trail" d="${pa.d}" stroke-width="${sw}" stroke-dasharray="${before[j]} ${pa.total + 50}" data-to="${after[j]}" data-total="${pa.total + 50}"/>`;
    });
    pins.forEach((p) => {
      if (!now.includes(p))
        s += `<circle class="bk-pin-old" cx="${p.x}" cy="${p.y}" r="${r * 0.6}" stroke-width="${sw * 0.5}"/>`;
    });
    now.forEach((p) => {
      s += `<circle class="bk-pin-ring" cx="${p.x}" cy="${p.y}" r="${r * 1.9}" stroke-width="${sw * 0.45}"/><circle class="bk-pin-now" cx="${p.x}" cy="${p.y}" r="${r}" stroke-width="${sw * 0.6}"/>`;
    });
    /* names go beside their pin, on whichever side is clearest of the page edge, the other pins
       and the names already placed */
    const boxes = [];
    const hit = (a, b) =>
      Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) *
      Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
    const named = labels || now;
    named.forEach((p) => {
      const name = p.label || p.key,
        w = fs * 0.46 * name.length,
        gap = r * 2.4,
        mid = p.y + fs * 0.35,
        up = p.y - gap - fs * 0.15,
        down = p.y + gap + fs * 0.75;
      let best = null;
      [
        ["start", p.x + gap, mid],
        ["end", p.x - gap, mid],
        ["middle", p.x, up],
        ["middle", p.x, down],
      ].forEach(([anchor, x, y]) => {
        const x0 = anchor === "start" ? x : anchor === "end" ? x - w : x - w / 2,
          b = [x0, y - fs * 0.8, x0 + w, y + fs * 0.25];
        let cost =
          (Math.max(0, vx + vw * 0.1 - b[0]) + Math.max(0, b[2] - (vx + vw * 0.9))) * fs * 3;
        boxes.forEach((o) => (cost += hit(b, o) * 4));
        named.forEach((o) => {
          if (o !== p) cost += hit(b, [o.x - r * 2, o.y - r * 2, o.x + r * 2, o.y + r * 2]) * 2;
        });
        if (!best || cost < best.cost - 1) best = { cost, anchor, x, y, b };
      });
      boxes.push(best.b);
      s += `<text class="bk-plabel" x="${best.x}" y="${best.y}" font-size="${fs}" stroke-width="${fs * 0.22}" text-anchor="${best.anchor}">${esc(name)}</text>`;
    });
    return s + "</svg>";
  }
  function cropFor(pins) {
    const xs = pins.map((p) => p.x),
      ys = pins.map((p) => p.y);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2,
      cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const span = Math.max(
      Math.max(...xs) - Math.min(...xs),
      (Math.max(...ys) - Math.min(...ys)) / 1.04
    );
    const vw = Math.min(Math.max(560, span + 380), MAP_H / 1.04),
      vh = vw * 1.04;
    return [
      Math.max(0, Math.min(MAP_W - vw, cx - vw / 2)),
      Math.max(0, Math.min(MAP_H - vh, cy - vh / 2)),
      vw,
      vh,
    ];
  }

  /* ---------- pages ---------- */
  /* the whole book front to back; a spread is pages 2s and 2s+1 */
  const FLAT = [{ t: "endpaper" }, { t: "title" }, { t: "contents" }, { t: "journey" }];
  chapters.forEach((c) => FLAT.push({ t: "map", c }, { t: "story", c }));
  const pageOfChapter = (k) => 4 + k * 2;
  const folio = (n) => `<span class="bk-folio">${n}</span>`;
  const plate = `<div class="bk-endpaper"><div class="bk-plate"><span class="bk-k">Ex libris</span><span class="bk-pt">The party,<br>in Barovia</span></div></div>`;

  function render(item, n) {
    if (!item) return `<div class="bk-paper"></div>`;
    const c = item.c;
    switch (item.t) {
      case "endpaper":
        return plate;
      case "ghost":
        return `<div class="bk-paper"><div class="bk-in">${'<div class="bk-gl"></div>'.repeat(14)}</div></div>`;
      case "title":
        return `<div class="bk-paper"><div class="bk-in bk-tp">
          <span class="bk-k">The Barovian Archive</span>
          <span class="bk-t1">The <i>Chronicle</i></span>
          <span class="bk-t2">being a true account of the party's passage through the land of Barovia</span>
          <div class="bk-orn"></div>
          <span class="bk-party">${PCS.map((p) => esc(p.n)).join("<br>")}</span>
        </div>${folio("i")}</div>`;
      case "contents": {
        let h = "",
          lastPart = null,
          pn = 0;
        chapters.forEach((ch) => {
          if (ch.part !== lastPart) {
            pn++;
            h += `<div class="bk-part">Part ${roman(pn)} — ${esc(ch.part)}</div>`;
            lastPart = ch.part;
          }
          h += `<button type="button" data-bk-go="${pageOfChapter(ch.i)}"><span class="bk-n">${ch.num}</span><span class="bk-tt">${esc(ch.s.t)}</span><span class="bk-dots"></span><span class="bk-pp">${pageOfChapter(ch.i) - 2}</span></button>`;
        });
        return `<div class="bk-paper"><div class="bk-in"><span class="bk-k">Contents</span><div class="bk-toc-h">Chapters</div><div class="bk-toc">${h}</div></div>${folio("ii")}</div>`;
      }
      case "journey": {
        const last = chapters[latestIdx];
        const labels = PINS.filter((p) => p.town && last.seen.includes(p));
        return `<div class="bk-paper"><div class="bk-in">
          <span class="bk-k">The road so far</span>
          <div class="bk-place">Barovia</div>
          <div class="bk-mapf" style="aspect-ratio:${MAP_W}/${MAP_H}">${mapSVG({ pins: last.seen, now: [], before: last.after, after: last.after, view: [0, 0, MAP_W, MAP_H], labels })}</div>
          <div class="bk-places"><b>Where we are now</b>${esc(D.location || last.main.key)}</div>
        </div>${folio("iii")}</div>`;
      }
      case "map":
        return `<div class="bk-paper"><div class="bk-in">
          <span class="bk-k">Chapter ${c.num} · The scene</span>
          <div class="bk-place">${esc(c.main.label || c.main.key)}</div>
          <div class="bk-mapf">${mapSVG({ pins: c.seen, now: c.pins, before: c.before, after: c.after, view: cropFor(c.pins) })}</div>
          ${c.places.length ? `<div class="bk-places"><b>Places in this chapter</b>${c.places.map((p) => esc(p.n)).join(" · ")}</div>` : ""}
          ${c.npcs.length ? `<div class="bk-places"><b>Who was there</b>${c.npcs.map(esc).join(" · ")}</div>` : ""}
        </div>${folio(n - 2)}</div>`;
      case "story": {
        const red = c.latest && /\[\[.+?\]\]/.test(c.s.s);
        const txt = (c.latest ? redacted(c.s.s) : esc(plain(c.s.s))).replace(
          /^([^\w<]*)(\w)/,
          '$1<span class="bk-cap">$2</span>'
        );
        return `<div class="bk-paper"><div class="bk-in">
          <span class="bk-k">Chapter</span>
          <div class="bk-num">${c.num}</div>
          <div class="bk-ttl">${esc(c.s.t)}</div>
          <div class="bk-meta">Session ${esc(c.s.n)} · ${esc(c.main.label || c.main.key)}${c.latest ? " · Latest" : ""}</div>
          <div class="bk-rule"></div>
          <div class="bk-body"><p>${txt}</p></div>
          ${red ? `<button type="button" class="bk-reveal" aria-pressed="false">Reveal the details</button>` : ""}
          ${c.latest ? `<div class="bk-tbc">To be continued…</div>` : ""}
        </div>${folio(n - 2)}</div>`;
      }
    }
    return `<div class="bk-paper"></div>`;
  }

  /* ---------- the scene ---------- */
  const L = chapters[latestIdx];
  root.innerHTML = `
  <section class="bk-scene" aria-label="Every session, as a book">
    <span class="bk-mark" id="sesslist" aria-hidden="true"></span>
    <div class="bk-pin">
      <div class="bk-glow" aria-hidden="true"></div>
      <div class="bk-mist bk-b1" aria-hidden="true"><i></i></div>
      <div class="bk-mist bk-b2" aria-hidden="true"><i></i></div>
      <div class="bk-head"><span class="kick">Every session</span><h3>Bound, <i>and under seal</i></h3></div>
      <div class="bk-stage">
        <div class="bk-lift">
          <div class="bk-book is-closed">
            <div class="bk-case bk-case-l" aria-hidden="true"></div>
            <div class="bk-case bk-case-r" aria-hidden="true"></div>
            <div class="bk-stack bk-stack-l" aria-hidden="true"></div>
            <div class="bk-stack bk-stack-r" aria-hidden="true"></div>
            <div class="bk-pg bk-pg-l bk-l"></div>
            <div class="bk-pg bk-pg-r bk-r"></div>
            <div class="bk-ribbon" aria-hidden="true"></div>
            <div class="bk-cover">
              <div class="bk-face bk-cover-front">
                <div class="bk-emboss">
                  <span class="bk-c-kick">Kept for the players</span>
                  <span class="bk-c-title">The <i>Chronicle</i></span>
                  <span class="bk-c-rule"></span>
                  <span class="bk-c-sub">of the Barovian Archive</span>
                  <button type="button" class="bk-seal" aria-label="Break the seal and open the book">${wax("key", 60)}</button>
                  <span class="bk-c-hint">Tap the seal to open</span>
                  <span class="bk-c-foot">Chapters I–${L.num} · Session ${esc(D.lastSession)}</span>
                </div>
              </div>
              <div class="bk-face bk-cover-back">${plate}</div>
            </div>
          </div>
        </div>
      </div>
      <div class="bk-mist bk-f1" aria-hidden="true"><i></i></div>
      <span class="bk-cue" aria-hidden="true">Keep scrolling</span>
      <nav class="bk-ctrl" aria-label="Book controls">
        <button type="button" class="bk-cbtn" data-bk="prev" aria-label="Previous page"><span aria-hidden="true">‹</span> Back</button>
        <button type="button" class="bk-cbtn" data-bk="toc">Contents</button>
        <span class="bk-where" aria-live="polite"></span>
        <button type="button" class="bk-cbtn" data-bk="latest">Latest</button>
        <button type="button" class="bk-cbtn" data-bk="next" aria-label="Next page">Turn <span aria-hidden="true">›</span></button>
        <button type="button" class="bk-cbtn bk-ghost" data-bk="close">Close book</button>
      </nav>
    </div>
  </section>`;
  const scene = q(".bk-scene"),
    pin = q(".bk-pin"),
    stage = q(".bk-stage"),
    lift = q(".bk-lift"),
    book = q(".bk-book"),
    pgL = q(".bk-pg-l"),
    pgR = q(".bk-pg-r"),
    cover = q(".bk-cover"),
    seal = q(".bk-seal"),
    ctrl = q(".bk-ctrl");
  /* the site's own wax seal, sized to the cover */
  seal.querySelector(".wax").style.setProperty("--w", "calc(var(--pw) * 0.22)");

  /* ---------- layout ---------- */
  let single = false,
    pw = 0;
  const state = { open: false, at: 0, busy: false };
  const firstAt = () => (single ? 1 : 0),
    lastAt = () => (single ? FLAT.length - 1 : FLAT.length - 2),
    step = () => (single ? 1 : 2);
  const left = (a) => FLAT[a],
    right = (a) => FLAT[a + 1];
  function layout() {
    const W = stage.clientWidth,
      H = stage.clientHeight;
    if (!W || !H) return;
    const was = single;
    single = W < 700 || (W < 1000 && W / H < 0.85);
    pw = Math.floor(
      single ? Math.min(W - 36, (H - 34) / 1.38, 560) : Math.min((W - 70) / 2, (H - 40) / 1.38, 600)
    );
    book.style.setProperty("--pw", pw + "px");
    /* the ribbon hangs into the gap under the book, and stops before it reaches the buttons */
    const gap = (H - pw * 1.38) / 2;
    book.style.setProperty("--rib", Math.round(Math.min(pw * 0.2, pw * 0.02 + gap + 4)) + "px");
    book.classList.toggle("is-single", single);
    if (was !== single && state.open) {
      state.at = single ? Math.max(1, state.at | 1) : state.at & ~1;
      paint();
    } else {
      [pgL, pgR].forEach(fit);
    }
  }

  function fill(el, item, n) {
    el.innerHTML = render(item, n);
    fit(el);
  }
  /* a long summary shrinks a little, then scrolls inside its page */
  function fit(el) {
    el.querySelectorAll(".bk-body,.bk-toc").forEach((b) => {
      let f = 1;
      b.style.setProperty("--fit", f);
      b.classList.remove("is-long");
      const more = b.nextElementSibling;
      if (more && more.classList.contains("bk-more")) more.remove();
      while (b.scrollHeight > b.clientHeight + 1 && f > 0.8) {
        f -= 0.04;
        b.style.setProperty("--fit", f);
      }
      if (b.scrollHeight > b.clientHeight + 1 && b.classList.contains("bk-body")) {
        b.style.setProperty("--fit", 0.88);
        b.classList.add("is-long");
        b.insertAdjacentHTML("afterend", '<div class="bk-more">Scroll for more ↓</div>');
      }
    });
  }
  function paint() {
    if (single) fill(pgR, FLAT[state.at], state.at);
    else {
      fill(pgL, left(state.at), state.at);
      fill(pgR, right(state.at), state.at + 1);
    }
    landed();
  }
  /* a page settles: ink in the new stretch of trail and pulse the pin */
  function landed() {
    if (!state.open) return;
    (single ? [pgR] : [pgL, pgR]).forEach((el) => {
      el.querySelectorAll(".bk-trail").forEach((p) => {
        const to = +p.dataset.to,
          tot = p.dataset.total,
          from = parseFloat(p.getAttribute("stroke-dasharray"));
        p.setAttribute("stroke-dasharray", `${to} ${tot}`);
        if (!reduced && to > from + 1)
          p.animate([{ strokeDasharray: `${from} ${tot}` }, { strokeDasharray: `${to} ${tot}` }], {
            duration: 1600,
            delay: 250,
            easing: "cubic-bezier(.45,0,.25,1)",
            fill: "backwards",
          });
      });
      if (!reduced)
        el.querySelectorAll(".bk-pin-ring").forEach((r) =>
          r.animate(
            [
              { transform: "scale(.4)", opacity: 0 },
              { transform: "scale(1)", opacity: 1, offset: 0.5 },
              { transform: "scale(1.5)", opacity: 0 },
            ],
            { duration: 1800, delay: 900, iterations: 2, easing: "ease-out" }
          )
        );
    });
    syncCtrl();
  }

  /* ---------- turning a leaf ---------- */
  const EASE = "cubic-bezier(.45,.05,.28,1)";
  function leafTurn(dir, frontItem, frontN, backItem, backN, { dur = 900, delay = 0 } = {}) {
    const fromRight = single || dir > 0;
    const leaf = document.createElement("div");
    leaf.className = "bk-leaf " + (fromRight ? "bk-from-r" : "bk-from-l");
    const fSide = single || fromRight ? "bk-r" : "bk-l",
      bSide = single ? "bk-r" : fromRight ? "bk-l" : "bk-r";
    if (single) backItem = { t: "blank" };
    leaf.innerHTML = `<div class="bk-face bk-f ${fSide}">${render(frontItem, frontN)}<i class="bk-shade"></i></div><div class="bk-face bk-b ${bSide}">${render(backItem, backN)}<i class="bk-shade"></i></div>`;
    book.appendChild(leaf);
    fit(leaf);
    const [from, to] = single ? (dir > 0 ? [0, -180] : [-180, 0]) : dir > 0 ? [0, -180] : [0, 180];
    const opts = { duration: dur, delay, easing: EASE, fill: "both" };
    const anims = [
      leaf.animate(
        [
          { transform: `rotateY(${from}deg)` },
          {
            transform: `rotateY(${(from + to) / 2}deg) translateZ(${pw * 0.04}px) scaleX(.985)`,
            offset: 0.5,
          },
          { transform: `rotateY(${to}deg)` },
        ],
        opts
      ),
    ];
    const [sf, sb] = leaf.querySelectorAll(".bk-shade");
    const out = Math.abs(to) > Math.abs(from);
    const lit = [{ opacity: 0 }, { opacity: 0.85, offset: 0.5 }, { opacity: 0.85 }],
      dim = [{ opacity: 0.85 }, { opacity: 0.85, offset: 0.5 }, { opacity: 0 }];
    anims.push(sf.animate(out ? lit : dim, opts), sb.animate(out ? dim : lit, opts));
    const cast = document.createElement("div");
    cast.className = "bk-cast " + (fromRight ? "bk-on-r" : "bk-on-l");
    book.appendChild(cast);
    anims.push(cast.animate([{ opacity: 0 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }], opts));
    return {
      leaf,
      done: Promise.all(anims.map((a) => a.finished)).catch(() => {}),
      remove() {
        leaf.remove();
        cast.remove();
      },
      seek(p) {
        anims.forEach((a) => {
          a.pause();
          a.currentTime = delay + p * dur;
        });
      },
      play(back) {
        anims.forEach((a) => {
          if (back) a.playbackRate = -1.6;
          a.play();
        });
      },
    };
  }

  async function go(to, { drag = null } = {}) {
    to = Math.max(firstAt(), Math.min(lastAt(), to));
    if (state.busy || to === state.at || !state.open) return;
    const from = state.at,
      dir = to > from ? 1 : -1;
    if (reduced) {
      state.at = to;
      paint();
      return;
    }
    state.busy = true;
    if (Math.abs(to - from) / step() > 1) {
      await riffle(from, to);
      state.at = to;
      state.busy = false;
      landed();
      return;
    }
    const h = single
      ? dir > 0
        ? leafTurn(1, FLAT[from], from)
        : leafTurn(-1, FLAT[to], to)
      : dir > 0
        ? leafTurn(1, right(from), from + 1, left(to), to)
        : leafTurn(-1, left(from), from, right(to), to + 1);
    const keepR = pgR.innerHTML,
      keepL = pgL.innerHTML;
    if (single) {
      if (dir > 0) fill(pgR, FLAT[to], to);
    } else if (dir > 0) fill(pgR, right(to), to + 1);
    else fill(pgL, left(to), to);
    if (drag) {
      h.seek(0);
      if (!(await drag(h))) {
        h.play(true);
        await h.done;
        pgR.innerHTML = keepR;
        pgL.innerHTML = keepL;
        h.remove();
        state.busy = false;
        return;
      }
      h.play();
    }
    snd("flip");
    await h.done;
    state.at = to;
    if (single) fill(pgR, FLAT[to], to);
    else if (dir > 0) fill(pgL, left(to), to);
    else fill(pgR, right(to), to + 1);
    h.remove();
    state.busy = false;
    landed();
  }
  /* several pages away: riffle through them */
  async function riffle(from, to) {
    const dir = to > from ? 1 : -1,
      n = Math.min(6, Math.abs(to - from) / step()),
      ghost = { t: "ghost" };
    if (single) {
      if (dir > 0) fill(pgR, FLAT[to], to);
    } else if (dir > 0) fill(pgR, right(to), to + 1);
    else fill(pgL, left(to), to);
    const hs = [];
    for (let i = 0; i < n; i++) {
      const first = i === 0,
        last = i === n - 1,
        o = { dur: 660, delay: i * 120 };
      const h = single
        ? leafTurn(
            dir,
            dir > 0 ? (first ? FLAT[from] : ghost) : last ? FLAT[to] : ghost,
            dir > 0 ? from : to,
            null,
            0,
            o
          )
        : dir > 0
          ? leafTurn(1, first ? right(from) : ghost, from + 1, last ? left(to) : ghost, to, o)
          : leafTurn(-1, first ? left(from) : ghost, from, last ? right(to) : ghost, to + 1, o);
      h.leaf.style.zIndex = 20 + (dir > 0 ? i : n - i);
      hs.push(h);
      setTimeout(() => snd("page"), i * 120);
    }
    await Promise.all(hs.map((h) => h.done));
    if (single) fill(pgR, FLAT[to], to);
    else if (dir > 0) fill(pgL, left(to), to);
    else fill(pgR, right(to), to + 1);
    hs.forEach((h) => h.remove());
  }

  /* ---------- opening and closing ---------- */
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const turnCover = (a, b) =>
    reduced
      ? Promise.resolve()
      : cover.animate(
          [
            { transform: `rotateY(${a}deg)` },
            { transform: `rotateY(-90deg) translateZ(${pw * 0.05}px)`, offset: 0.5 },
            { transform: `rotateY(${b}deg)` },
          ],
          { duration: 1150, easing: "cubic-bezier(.6,.04,.24,1)", fill: "forwards" }
        ).finished;
  async function open(target) {
    if (state.busy) return;
    if (state.open) {
      if (target != null) go(target);
      return;
    }
    if (rise < 0.97) {
      toBook();
      setTimeout(() => open(target), reduced ? 0 : 900);
      return;
    }
    state.busy = true;
    seal.classList.add("is-open");
    snd("crack");
    FX.sealBreak(seal.querySelector(".wax"));
    await wait(reduced ? 0 : 520);
    state.at = 0;
    fill(pgL, FLAT[0], 0);
    fill(pgR, FLAT[1], 1);
    book.classList.remove("is-closed");
    snd("open");
    await turnCover(0, -180);
    cover.style.visibility = "hidden";
    state.open = true;
    if (single) state.at = 1;
    state.busy = false;
    syncCtrl();
    await wait(reduced ? 0 : 180);
    await go(target != null ? target : pageOfChapter(latestIdx) + (single ? 1 : 0));
  }
  async function close() {
    if (!state.open || state.busy) return;
    state.busy = true;
    state.open = false;
    syncCtrl();
    if (!reduced && state.at > firstAt() + step()) await riffle(state.at, firstAt());
    state.at = 0;
    fill(pgR, FLAT[1], 1);
    cover.style.visibility = "";
    book.classList.add("is-closed");
    snd("close");
    await turnCover(-180, 0);
    cover.getAnimations().forEach((a) => a.cancel());
    seal.classList.remove("is-open");
    seal.classList.add("rewax");
    setTimeout(
      () => {
        seal.classList.remove("rewax");
        snd("reseal");
        FX.rewax(seal.querySelector(".wax"));
      },
      reduced ? 0 : 300
    );
    state.busy = false;
  }

  /* ---------- controls ---------- */
  const near1 = () => rise > 0.95 && state.open;
  function syncCtrl() {
    ctrl.classList.toggle("is-on", near1());
    q('[data-bk="prev"]').disabled = state.at <= firstAt();
    q('[data-bk="next"]').disabled = state.at >= lastAt();
    const it = FLAT[single ? state.at : state.at + 1];
    q(".bk-where").textContent = it && it.c ? `Chapter ${it.c.num} of ${L.num}` : "Front matter";
  }
  root.addEventListener("click", (e) => {
    const t = e.target;
    if (t.closest(".bk-seal") || (t.closest(".bk-cover") && !state.open)) {
      open();
      return;
    }
    const b = t.closest("[data-bk]");
    if (b) {
      const k = b.dataset.bk;
      if (k === "prev") go(state.at - step());
      if (k === "next") go(state.at + step());
      if (k === "toc") go(2);
      if (k === "latest") go(pageOfChapter(latestIdx) + (single ? 1 : 0));
      if (k === "close") close();
      return;
    }
    const g = t.closest("[data-bk-go]");
    if (g) {
      go(+g.dataset.bkGo);
      return;
    }
    const rv = t.closest(".bk-reveal");
    if (rv) {
      const paper = rv.closest(".bk-paper"),
        on = paper.classList.toggle("declassified");
      rv.setAttribute("aria-pressed", on);
      rv.textContent = on ? "Seal it again" : "Reveal the details";
      snd(on ? "tear" : "reseal");
    }
  });
  addEventListener("keydown", (e) => {
    if (!state.open || !document.getElementById("v-sessions").classList.contains("on")) return;
    if (
      document.querySelector(".modal.on") ||
      /INPUT|TEXTAREA/.test(document.activeElement.tagName)
    )
      return;
    if (e.key === "ArrowRight") go(state.at + step());
    if (e.key === "ArrowLeft") go(state.at - step());
  });

  /* drag a page to turn it (it follows the finger; let go early and it falls back), or tap a side */
  let down = null;
  stage.addEventListener("pointerdown", (e) => {
    if (!state.open || state.busy || e.target.closest("button")) return;
    down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, started: false };
  });
  addEventListener("pointermove", (e) => {
    if (!down || e.pointerId !== down.id) return;
    const dx = e.clientX - down.x;
    if (!down.started && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(e.clientY - down.y)) {
      const dir = dx < 0 ? 1 : -1,
        to = state.at + dir * step();
      if (to < firstAt() || to > lastAt() || reduced) {
        down = null;
        return;
      }
      down.started = true;
      down.dir = dir;
      const d = down;
      go(to, { drag: (h) => new Promise((res) => Object.assign(d, { h, res })) });
    }
    if (down && down.h) {
      down.p = Math.max(0, Math.min(1, (dx * -down.dir) / (single ? pw * 1.1 : pw * 1.6)));
      down.h.seek(down.p);
    }
  });
  const up = (e) => {
    if (!down || e.pointerId !== down.id) return;
    const d = down;
    down = null;
    if (d.started) {
      const v = (e.clientX - d.x) / (performance.now() - d.t);
      if (d.res) d.res((d.p || 0) > 0.28 || Math.abs(v) > 0.5);
      return;
    }
    if (
      e.type === "pointerup" &&
      Math.abs(e.clientX - d.x) < 8 &&
      Math.abs(e.clientY - d.y) < 8 &&
      !e.target.closest("button,a")
    ) {
      const r = book.getBoundingClientRect();
      go(state.at + ((e.clientX - r.left) / r.width > (single ? 0.4 : 0.5) ? step() : -step()));
    }
  };
  addEventListener("pointerup", up);
  addEventListener("pointercancel", up);

  /* ---------- scrolling: the book rises out of the mist ---------- */
  const clamp = (x) => Math.max(0, Math.min(1, x)),
    ease = (x) => 1 - Math.pow(1 - x, 3);
  let rise = reduced ? 1 : 0;
  const hdr = () =>
    parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--hdr")) || 66;
  const pageY = (el) => el.getBoundingClientRect().top + scrollY;
  const endY = () => pageY(q(".bk-mark")) - hdr();
  function toBook() {
    scrollTo({ top: endY(), behavior: reduced ? "auto" : "smooth" });
  }
  function onScroll() {
    if (!scene.offsetParent) return; // Sessions tab hidden
    const start = pageY(scene) - innerHeight,
      end = endY();
    const p = reduced ? 1 : clamp((scrollY - start) / (end - start));
    rise = ease(clamp((p - 0.3) / 0.7));
    const set = (k, v) => scene.style.setProperty(k, v.toFixed(4));
    set("--m1", ease(clamp((p - 0.2) / 0.6)));
    set("--m2", ease(clamp((p - 0.32) / 0.6)));
    set("--m3", ease(clamp((p - 0.62) / 0.38)));
    set("--hd", clamp((p - 0.15) / 0.2) * (1 - clamp((p - 0.55) / 0.25)));
    set("--cu", clamp((p - 0.18) / 0.12) * (1 - clamp((p - 0.34) / 0.1)));
    lift.style.transform =
      rise >= 1
        ? ""
        : `translateY(${(1 - rise) * 70}vh) rotateX(${(1 - rise) * 34}deg) scale(${0.78 + rise * 0.22})`;
    lift.style.opacity = Math.min(1, rise * 2.4).toFixed(3);
    scene.classList.toggle("is-up", rise > 0.97);
    syncCtrl();
  }
  let ticking = false;
  addEventListener(
    "scroll",
    () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        onScroll();
      });
    },
    { passive: true }
  );
  /* the Sessions tab can be hidden: lay out whenever the stage gets a size */
  let rt;
  new ResizeObserver(() => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      layout();
      onScroll();
    }, 60);
  }).observe(stage);
  fill(pgR, FLAT[1], 1);
  layout();
  onScroll();

  return {
    /* open the book at a session's chapter (search results, NPC files) */
    openAt(n) {
      const k = chapters.findIndex((c) => String(c.s.n) === String(n));
      if (k < 0) return;
      const target = pageOfChapter(k) + (single ? 1 : 0);
      toBook();
      setTimeout(() => open(target), reduced ? 0 : 900);
    },
    layout,
  };
})();
