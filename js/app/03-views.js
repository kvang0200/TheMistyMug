"use strict";
/* =====================================================================
   HOME
   ===================================================================== */
function latestBlock(onSessions = false) {
  const people = (latest.who || []).filter((id) => npcById[id]);
  const places = D.places.filter((p) => String(p.s) === LAST);
  const hasRedactions = /\[\[.+?\]\]/.test(latest.s);
  return `<div class="latest">
    <div class="left in">
      <span class="kick">The latest session</span>
      <h2 class="h2">Session ${esc(latest.n)}:<br><i>${esc(latest.t)}</i></h2>
      <dl class="dl">
        ${people.length ? `<dt>People</dt><dd>${people.map((id) => esc(npcById[id].name)).join(", ")}</dd>` : ""}
        ${places.length ? `<dt>Places</dt><dd>${places.map((p) => esc(p.n)).join(", ")}</dd>` : ""}
        <dt>Party level</dt><dd>${esc(D.level)}</dd>
      </dl>
    </div>
    <div class="right in">
      <p class="summary" id="latestText">${redacted(latest.s)}</p>
      ${people.length ? `<div class="chips">${people.map((id) => `<button type="button" class="chip" data-npc="${esc(id)}">${esc(npcById[id].name)}</button>`).join("")}</div>` : ""}
      <div style="display:flex;flex-wrap:wrap;gap:calc(12 * var(--u))">
        ${hasRedactions ? `<button type="button" class="btn dark" data-declass aria-pressed="false"><span>Reveal the details</span>${ICON.arrow}</button>` : ""}
        ${onSessions ? `<a class="btn ghost" href="#sessions" data-jump="sesslist">Previous sessions ↓</a>` : `<a class="btn ghost" href="#sessions">All sessions</a>`}
      </div>
    </div>
  </div>`;
}
function tarotCard(c, i) {
  const done = c.st === "done";
  return flipCard({
    key: "t" + i,
    i,
    cls: "tarot",
    frontParch: false,
    still: true,
    front: `<button type="button" class="sealed-btn" data-crack aria-label="Break the seal on Tarokka card ${ROMAN[i]}"><span class="roman">${ROMAN[i]}</span>${wax("eye", 90)}<span class="label">Break the seal</span></button>`,
    back: `<span class="label">Card ${ROMAN[i]}</span><span class="t">${esc(c.n)}</span><p>${esc(c.p)}</p>${done ? `<span class="stamp red"${isOpen("t" + i) ? "" : " data-later hidden"}>FULFILLED</span>` : ""}`,
  });
}
/* Home is one tall painting: the night sky fills the first screen, and scrolling down reaches the
   party around the campfire. Who sits where is in js/camp.js; how it behaves is in js/app/10-camp.js */
const campArt = (cls) =>
  `<img class="${cls}" src="img/campfire-1920.webp" srcset="img/campfire-1920.webp 1920w, img/campfire-3200.webp 3200w, img/campfire-4800.webp 4800w" sizes="max(100vw, 334vh)" width="3200" height="1800" alt="" draggable="false">`;
const pct = (v, of) => ((v / of) * 100).toFixed(3) + "%";
function campFolk() {
  return CAMP.map((c) => {
    const p = c.pc ? PCS.find((x) => x.n === c.pc) : npcById[c.npc];
    if (!p) return null;
    /* players show name, species, class and level; anyone else shows only a name */
    const sub = c.pc ? `${p.sp} · ${p.cl.replace(/ \d+$/, "")} · Level ${D.level}` : "";
    return { ...c, name: p.name, sub };
  }).filter(Boolean);
}
function renderHome() {
  const folk = campFolk();
  const mouse = matchMedia("(hover:hover)").matches;
  $("#v-home").innerHTML = `
  <section class="camp" id="camp">
    <div class="camp-sky" aria-hidden="true">${campArt("camp-img")}</div>
    <div class="camp-scene">
      ${campArt("camp-img")}
      <div class="camp-fire" aria-hidden="true"></div>
      <div class="camp-dim" aria-hidden="true"></div>
      ${folk
        .map(
          ({ key, box: [x, y, w, h] }) =>
            `<img class="camp-lit" data-lit="${key}" src="img/camp-${key}.webp" alt="" draggable="false" style="left:${pct(x, CAMP_W)};top:${pct(y, CAMP_H)};width:${pct(w, CAMP_W)};height:${pct(h, CAMP_H)}">`
        )
        .join("")}
      <div class="embers" aria-hidden="true">${"<i></i>".repeat(9)}</div>
      <svg class="camp-hits" viewBox="0 0 ${CAMP_W} ${CAMP_H}" role="group" aria-label="The party around the campfire">
        ${folk.map((c) => `<path d="${c.d}" data-camp="${c.key}" role="button" tabindex="0" aria-label="${esc(c.name)}${c.sub ? ", " + esc(c.sub) : ""}. Open file"/>`).join("")}
      </svg>
      <div class="camp-tag" id="campTag" aria-hidden="true"></div>
    </div>
    <div class="camp-title"><div class="wrap">
      <h1 class="camp-name" aria-label="Barovia">${letters("BAROVIA", 0.1)}</h1>
      <p class="camp-line snap" ${d(0.7)}>We hunt him. <i>He watches.</i></p>
      <a class="camp-last snap" ${d(0.85)} href="#sessions"><span class="label">Session ${esc(latest.n)}</span><span class="t">${esc(latest.t)}</span>${ICON.arrow}</a>
    </div></div>
    <a class="camp-down snap" ${d(1.1)} href="#home" data-jump="party"><span class="label">The party</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 5v13M6 13l6 6 6-6"/></svg></a>
    <div class="camp-party" id="party" aria-hidden="true"></div>
    <p class="camp-hint label">${mouse ? "Hover to see who it is · Click to open their file" : "Tap for a name · Tap again to open"}</p>
  </section>`;
}

/* =====================================================================
   SESSIONS
   ===================================================================== */
function renderSessions() {
  /* the page title on black, the latest session on parchment, then every session bound in a book
     that rises out of the mist (built by js/app/09-book.js into #bookMount) */
  $("#v-sessions").innerHTML = `
  <section class="section sess-top"><div class="mist" style="top:calc(-120 * var(--u))" aria-hidden="true"></div><div class="wrap" style="position:relative">
    ${head("Sessions", `The <i>chronicle</i>`, `<p>The latest session is open. Scroll down for the book of every session, under seal.</p>`)}
  </div></section>
  <section class="section light sess-mid"><div class="wrap">
    ${latestBlock(true).replace('id="latestText"', 'id="latestText2"')}
  </div></section>
  <div id="bookMount"></div>
`;
}

/* =====================================================================
   NPCS
   ===================================================================== */
const NPC_FILTERS = [
  ["all", "All"],
  ["ally", "Allies"],
  ["unsure", "Uncertain"],
  ["foe", "Foes"],
  ["fallen", "Fallen"],
];
let npcFilter = "all";
function npcCard(n, i) {
  const st = standing(n);
  return `<a href="#npcs" class="card npc in" data-npc="${esc(n.id)}" style="--tilt:${tilt(i)}deg" aria-label="Open ${esc(n.name)}">${isNew(n) ? `<span class="new">NEW</span>` : ""}<div class="shade"></div><article class="parch">
    <span class="label npc-kick">NPC</span>
    <div class="npc-top">
      <div class="npc-ph">${sil(n)}</div>
      <div class="npc-id"><span class="name">${esc(n.name)}</span><span class="npc-epi">${esc(n.epi || "")}</span></div>
    </div>
    ${n.d ? `<p class="npc-desc">${esc(n.d)}</p>` : ""}
    <dl class="dl"><dt>Status</dt><dd>${statusWord(n)}</dd><dt>First met</dt><dd>${esc(metLabel(n.met))}</dd><dt>Last seen</dt><dd>${esc(where(n))}</dd></dl>
    <span class="stamp ${st.tone} stamp-view" aria-hidden="true">${st.stamp}</span>
  </article></a>`;
}
const inGroup = (n, k) =>
  k === "all" || (k === "fallen" ? n.fate === "dead" : n.side === k && n.fate !== "dead");
function renderNpcs() {
  const list = D.npcs.filter((n) => inGroup(n, npcFilter));
  /* "All" is split into labelled groups (allies, uncertain, foes, fallen) so the long list is easy to scan */
  const groups =
    npcFilter === "all"
      ? NPC_FILTERS.slice(1)
          .map(([k, l]) => [l, D.npcs.filter((n) => inGroup(n, k))])
          .filter(([, g]) => g.length)
      : [[null, list]];
  const body = list.length
    ? groups
        .map(
          ([l, g]) =>
            `${l ? `<h3 class="npc-group"><span>${l}</span><span class="label muted">${g.length}</span></h3>` : ""}<div class="grid g-240 npc-grid">${g.map(npcCard).join("")}</div>`
        )
        .join("")
    : `<p class="empty">No one here yet.</p>`;
  $("#v-npcs").innerHTML = `
  <div class="mist" style="top:calc(160 * var(--u))" aria-hidden="true"></div>
  <section class="section"><div class="wrap" style="position:relative">
    ${head("NPCs", `Friends, foes, <i>and the fallen</i>`, `<p>Each card is stamped with where they stand with the party.</p>`)}
    <div class="stickybar"><div class="filters" role="group" aria-label="Show">${NPC_FILTERS.map(([k, l]) => `<button type="button" data-nf="${k}" aria-pressed="${k === npcFilter}">${l}</button>`).join("")}</div><span class="label muted">${list.length} ${list.length === 1 ? "NPC" : "NPCs"}</span></div>
    ${body}
  </div></section>`;
  SX.scan();
}

/* =====================================================================
   LOCATIONS (list; the map is built further down)
   ===================================================================== */
function placeCard(p, i) {
  const visited = p.s && p.s !== "—";
  return `<a href="#locations" class="card place in" data-place="${esc(p.n)}" style="--tilt:${tilt(i + 1)}deg" aria-label="Open ${esc(p.n)}">${isNew(p) ? `<span class="new">NEW</span>` : ""}<div class="shade"></div><article class="parch">
    <span class="label" style="color:var(--ink-muted)">${esc(p.r)}</span><span class="t name">${esc(p.n)}</span><p>${esc(p.p)}</p>
    <span class="stamp ${visited ? "ink" : "red"} stamp-view" aria-hidden="true">${visited ? "VISITED · SESSION " + esc(p.s) : "NOT VISITED"}</span>
  </article></a>`;
}
function renderLocList() {
  const regions = [...new Set(D.places.map((p) => p.r))];
  $("#locList").innerHTML = regions
    .map(
      (r) =>
        `<h3 class="region">${esc(r)}</h3><div class="grid g-260">${D.places
          .filter((p) => p.r === r)
          .map(placeCard)
          .join("")}</div>`
    )
    .join("");
  SX.scan();
}

/* =====================================================================
   QUESTS
   ===================================================================== */
const Q_FILTERS = [
  ["ongoing", "Ongoing"],
  ["done", "Completed"],
  ["all", "All"],
];
let questFilter = "ongoing";
const PIN_AT = [
  50, 34, 62, 44, 56, 38, 66,
]; /* notices hang straight; only where the pin went in varies */
function renderQuests() {
  $("#v-quests").innerHTML = `
  <section class="section" id="tarokka"><div class="mist red" style="top:0" aria-hidden="true"></div><div class="wrap" style="position:relative">
    ${head("Quests · The reading", `The Tarokka <i>reading</i>`, `<p>Madam Eva's reading from Session 5. Break a seal to turn a card, and tap Reseal to turn it back.</p>`)}
    <p class="jumps"><a class="link" href="#quests" data-fortune="list">Quest board ↓</a><a class="link" href="#quests" data-fortune="loose">Loose ends ↓</a></p>
    <div class="grid g-210 deal${reduced ? "" : " undealt"}">${D.tarokka.map(tarotCard).join("")}</div>
  </div></section>
  <div id="questList"></div>`;
  renderQuestList();
}
/* one notice pinned to the board */
function questNotice(q, i, done) {
  const no = String(D.quests.indexOf(q) + 1).padStart(2, "0");
  const kind = /main/i.test(q.t) ? "main" : /side/i.test(q.t) ? "side" : "town";
  return `<li class="qnote notice ${kind}${done ? " done" : ""} in" style="--pin:${PIN_AT[i % 7]}%">
    <div class="np parch">
      <span class="np-top"><span class="label np-kind">${esc(q.t)}${kind === "town" ? " notice" : " quest"}</span><span class="label np-no">Nº ${no}</span></span>
      <button type="button" class="qn" data-qnote aria-expanded="false"><span class="qt">${esc(q.n)}</span></button>
      <div class="qd-fold"><div class="qd-in"><p class="qd">${esc(q.p)}</p></div></div>
      ${done ? `<span class="stamp red stamp-view">COMPLETED</span>` : `<span class="np-foot label"><i class="np-dot" aria-hidden="true"></i>Open</span>`}
    </div>
  </li>`;
}
function renderQuestList() {
  const on = D.quests.filter((q) => q.st !== "done"),
    done = D.quests.filter((q) => q.st === "done");
  const showOn = questFilter !== "done",
    showDone = questFilter !== "ongoing";
  const notices = (list, isDone) =>
    `<ol class="qb-grid${isDone ? " qb-done" : ""}">${list.map((q, i) => questNotice(q, i, isDone)).join("")}</ol>`;
  $("#questList").innerHTML = `
  <section class="section light qboard-sec" id="list"><div class="wrap">
    ${head("Quests · The board", `The quest <i>board</i>`, `<p>Every job the party has taken on. Tap a notice to unfold it.</p>`)}
    <div class="stickybar light-bar"><div class="filters" role="group" aria-label="Show">${Q_FILTERS.map(([k, l]) => `<button type="button" data-qf="${k}" aria-pressed="${k === questFilter}">${l}</button>`).join("")}</div></div>
    <div class="qboard">
      <span class="qb-nail" aria-hidden="true"></span><span class="qb-nail" aria-hidden="true"></span><span class="qb-nail" aria-hidden="true"></span><span class="qb-nail" aria-hidden="true"></span>
      <header class="qb-plaque">
        <span class="label qb-where">Posted for the party · after Session ${esc(LAST)}</span>
        <span class="qb-tally"><span><b>${on.length}</b>Open</span><span><b>${done.length}</b>Done</span></span>
      </header>
      ${showOn ? (on.length ? notices(on, false) : `<p class="empty">Nothing open. Enjoy it while it lasts.</p>`) : ""}
      ${showOn && showDone ? `<h3 class="qb-sub"><span>Struck off</span></h3>` : ""}
      ${showDone ? (done.length ? notices(done, true) : `<p class="empty">Nothing finished yet.</p>`) : ""}
      <div class="qb-loose" id="loose">
        <h3 class="qb-sub"><span>Loose ends</span><span class="label">Unresolved. Some may become quests.</span></h3>
        <div class="board"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline class="string" pathLength="1" points="12,18 38,30 64,16 88,32 74,74 46,66 20,78 38,30" fill="none" stroke="var(--a)" stroke-width="1.4" vector-effect="non-scaling-stroke"/></svg>
          <ol class="grid g-240">${D.threads.map((t, i) => `<li class="scrap in" style="--pin:${PIN_AT[(i + 3) % 7]}%"><div class="sp"><span class="label">Loose end ${i + 1}</span><p>${esc(t)}</p></div></li>`).join("")}</ol>
        </div>
      </div>
    </div>
  </div></section>`;
  SX.scan();
}
