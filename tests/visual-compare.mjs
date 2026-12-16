// Visual comparison for the Barovian Archive: shows exactly which screens a change affects.
// Opens two copies of the site side by side (BEFORE and AFTER) at phone, tablet, desktop and
// big-screen size, walks both through the same screens (every tab at the top, middle and
// bottom, the pop-ups, a character sheet, an opened seal, search) with all animations frozen,
// and compares them pixel by pixel.
//
// Run: node tests/visual-compare.mjs <before-folder> [after-folder]
//   after-folder defaults to this copy of the site. On GitHub this runs for every change to
//   css/ (see .github/workflows/smoke-test.yml) against the version before the change.
// Results land in test-results/visual/: summary.md, plus before / after / diff pictures for
// every screen that changed (changed pixels in red). Unchanged screens are not saved.
// This never fails the build: a style change is supposed to change screens. Read the list
// and check that only the screens you meant to change are on it.
import { chromium } from "playwright";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { PNG } from "pngjs";
import pixelmatch from "pixelmatch";

const HERE = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
if (!process.argv[2]) {
  console.log("usage: node tests/visual-compare.mjs <before-folder> [after-folder]");
  process.exit(2);
}
const SITES = {
  before: path.resolve(process.argv[2]),
  after: path.resolve(process.argv[3] || HERE),
};
const OUT = path.join(HERE, "test-results", "visual");
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const TYPES = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};
const serve = (root) =>
  new Promise((ok) => {
    const s = http.createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
      if (p.endsWith("/")) p += "index.html";
      const f = path.join(root, p);
      if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
        res.writeHead(404);
        res.end();
        return;
      }
      res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
      fs.createReadStream(f).pipe(res);
    });
    s.listen(0, "127.0.0.1", () => ok(s));
  });

const VIEWPORTS = [
  { name: "phone", width: 390, height: 844, mobile: true },
  { name: "tablet", width: 820, height: 1180, mobile: true },
  { name: "desktop", width: 1280, height: 800, mobile: false },
  { name: "big-screen", width: 1920, height: 1080, mobile: false },
];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// the same screens, in the same order, for both copies
async function walk(page, shot) {
  const go = async (tab) => {
    await page.click(`#nav a[href="#${tab}"]`);
    await wait(1300);
  };
  await page.goto(page._base + "#home");
  await wait(2800);
  for (const tab of ["home", "sessions", "npcs", "locations", "quests"]) {
    await go(tab);
    for (const y of [0, 0.5, 1]) {
      await page.evaluate(
        (f) => scrollTo(0, Math.round((document.documentElement.scrollHeight - innerHeight) * f)),
        y
      );
      await wait(700);
      await shot(`${tab}-${["top", "middle", "bottom"][y * 2]}`);
    }
    await page.evaluate(() => scrollTo(0, 0));
    await wait(300);
  }
  await go("locations");
  await page.click('#mv [data-mv="list"]');
  await wait(900);
  await shot("locations-list");
  await page.click('#mv [data-mv="map"]');
  await wait(700);
  for (const [name, fn] of [
    ["npc", () => openNpc(D.npcs[0].id)],
    ["place", () => openPlace(Object.keys(placeByName)[0])],
  ]) {
    await page.evaluate(fn);
    await wait(2600);
    await shot(`popup-${name}`);
    await page.click("#modal [data-close]");
    await wait(1100);
  }
  await go("home");
  const card = page.locator("#v-home [data-pcard]").first();
  await card.scrollIntoViewIfNeeded();
  await wait(600);
  await card.click({ position: { x: 20, y: 20 } });
  await wait(2600);
  await shot("popup-player");
  await page.click("#modal [data-close]");
  await wait(1100);
  await page.evaluate(() => openNpc(D.npcs.find((n) => n.sheet).id));
  await wait(2400);
  // opened without a tap, so no button is left looking pressed on touch screens
  await page.evaluate(() => document.querySelector("#modal .cs-open").click());
  await wait(1400);
  await shot("character-sheet");
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press("Escape");
    await wait(700);
  }
  await go("quests");
  const seal = page.locator('#tarokka [data-seal="t1"]');
  await seal.scrollIntoViewIfNeeded();
  await wait(900);
  await seal.locator("[data-crack]").click();
  await wait(1900);
  await shot("seal-open");
  await page.evaluate(() => scrollTo(0, 0));
  await wait(400);
  const q = page.locator("#q");
  if (!(await q.isVisible())) {
    await page.click("#searchBtn");
    await wait(400);
  }
  await q.fill("Strahd");
  await wait(700);
  await shot("search");
}

const servers = {};
for (const k of Object.keys(SITES)) servers[k] = await serve(SITES[k]);
const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}
);
const pics = {}; // name -> { before, after } PNG buffers
for (const vp of VIEWPORTS) {
  for (const k of Object.keys(SITES)) {
    const ctx = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      isMobile: vp.mobile,
      hasTouch: vp.mobile,
      serviceWorkers: "block",
    });
    // same "random" numbers and the same clock in both copies
    await ctx.addInitScript(() => {
      // jump instead of gliding when the script scrolls, so every picture is of a settled page
      addEventListener(
        "DOMContentLoaded",
        () => (document.documentElement.style.scrollBehavior = "auto")
      );
      let s = 12345;
      Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
      crypto.getRandomValues = (arr) => {
        for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 4294967296);
        return arr;
      };
      const T0 = new Date("2026-01-01T12:00:00Z").getTime(),
        RD = Date;
      globalThis.Date = class extends RD {
        constructor(...a) {
          super(...(a.length ? a : [T0]));
        }
        static now() {
          return T0;
        }
      };
    });
    const page = await ctx.newPage();
    page._base = `http://127.0.0.1:${servers[k].address().port}/`;
    await walk(page, async (name) => {
      // park the mouse in the corner so nothing is half-hovered when the picture is taken
      if (!vp.mobile) {
        await page.mouse.move(0, 0);
        await wait(250);
      }
      // let the scroll motion catch up with where the page is, then freeze every animation:
      // finished ones at their end, endless ones (fog, grain) at their start
      await page.evaluate(() => {
        dispatchEvent(new Event("scroll"));
        return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      });
      await page.evaluate(() => {
        for (const a of document.getAnimations()) {
          try {
            if (a.effect.getComputedTiming().endTime === Infinity) {
              a.pause();
              a.currentTime = 0;
            } else a.finish();
          } catch (e) {
            a.pause();
            a.currentTime = 0;
          }
        }
      });
      await wait(60);
      const key = `${vp.name}-${name}`;
      (pics[key] ||= {})[k] = await page.screenshot();
    });
    await ctx.close();
  }
}
await browser.close();
Object.values(servers).forEach((s) => s.close());

// screens that differ in only a sliver (under 0.05% of the screen) are listed apart: map
// detail, the fog and the wax-seal sparks can shift a few dots between any two runs
const changed = [];
const tiny = [];
let same = 0;
for (const [key, { before, after }] of Object.entries(pics)) {
  const a = PNG.sync.read(before),
    b = PNG.sync.read(after);
  let n = -1;
  let diff = null;
  if (a.width === b.width && a.height === b.height) {
    diff = new PNG({ width: a.width, height: a.height });
    n = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold: 0.1 });
  }
  if (n >= 0 && n < 30) {
    same++; // a few pixels of font smoothing is not a change
    continue;
  }
  const pct = n < 0 ? 100 : (n / (a.width * a.height)) * 100;
  (pct < 0.05 ? tiny : changed).push([
    key,
    n < 0 ? "size changed" : `${pct.toFixed(2)}% of the screen`,
  ]);
  fs.writeFileSync(path.join(OUT, `${key}-before.png`), before);
  fs.writeFileSync(path.join(OUT, `${key}-after.png`), after);
  if (diff) fs.writeFileSync(path.join(OUT, `${key}-diff.png`), PNG.sync.write(diff));
}
const total = same + changed.length + tiny.length;
const lines = [
  `## Visual comparison`,
  ``,
  changed.length
    ? `${changed.length} of ${total} screens changed:`
    : `No screen changed (${total} compared).`,
  ``,
  ...changed.map(([k, why]) => `- **${k}**: ${why}`),
  ...(tiny.length
    ? [
        ``,
        `Tiny differences, usually just map detail, fog or seal sparks (pictures attached too):`,
        ``,
        ...tiny.map(([k, why]) => `- ${k}: ${why}`),
      ]
    : []),
];
fs.writeFileSync(path.join(OUT, "summary.md"), lines.join("\n") + "\n");
console.log(lines.join("\n"));
