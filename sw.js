/* The Barovian Archive — offline cache.
   - The page and js/data.js are fetched fresh when online (so session updates show up right away)
     and fall back to the cache when offline.
   - Everything else (styles, scripts, fonts, images) is served from the cache instantly and
     refreshed in the background.
   VERSION is stamped automatically (.github/workflows/stamp-cache-version.yml) whenever
   css/, js/app/, js/sound.js, fonts/, img/ or index.html change on main, so every player's
   device drops its old copies on its next visit. No need to edit it by hand. */
const VERSION = "2026-12-17-d464e57";
const CACHE = "barovia-" + VERSION;
const CORE = [
  "./",
  "index.html",
  "css/01-base.css",
  "css/02-header.css",
  "css/03-home.css",
  "css/04-sessions.css",
  "css/05-npcs.css",
  "css/06-locations.css",
  "css/07-quests.css",
  "css/08-popups.css",
  "css/09-character-sheet.css",
  "css/10-book.css",
  "css/11-camp.css",
  "js/data.js",
  "js/camp.js",
  "js/sound.js",
  "js/app/01-core.js",
  "js/app/02-motion.js",
  "js/app/03-views.js",
  "js/app/04-popups.js",
  "js/app/05-dice.js",
  "js/app/06-interactions.js",
  "js/app/07-map.js",
  "js/app/08-start.js",
  "js/app/09-book.js",
  "js/app/10-camp.js",
  "fonts/bodoni-moda.woff2",
  "fonts/bodoni-moda-italic.woff2",
  "fonts/inter.woff2",
  "fonts/plex-mono-400.woff2",
  "fonts/plex-mono-600.woff2",
  "img/grain.webp",
  "img/parchment.webp",
  "img/leather.webp",
  "img/mist-a.webp",
  "img/mist-b.webp",
  "img/icon-192.png",
  "manifest.webmanifest",
];
const FRESH_FIRST = [/\/$/, /index\.html$/, /js\/data\.js$/];

self.addEventListener("install", (e) => {
  // cache:"reload" skips the browser's own HTTP cache, which GitHub Pages lets keep a
  // file for 10 minutes; without it a new version could be filled with the old CSS/JS
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith("barovia-") && k !== CACHE).map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  const freshFirst = req.mode === "navigate" || FRESH_FIRST.some((r) => r.test(url.pathname));
  if (freshFirst) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() =>
          caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match("index.html"))
        )
    );
    return;
  }

  e.respondWith(
    caches.open(CACHE).then((cache) =>
      cache.match(req).then((hit) => {
        const net = fetch(req, { cache: "no-cache" })
          .then((res) => {
            if (res.ok) cache.put(req, res.clone());
            return res;
          })
          .catch(() => hit);
        return hit || net;
      })
    )
  );
});
