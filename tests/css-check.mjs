// CSS check for the Barovian Archive: every selector is styled in one place per file.
// Fails when a file has two rules with the same selector in the same place (both at the top
// level, or both inside the same @media query). Add the new lines to the rule that already
// exists instead of starting a second one lower down: a second copy quietly overrides the
// first, which is how a change "does nothing" or only half works.
// The same selector inside a different @media query (phone sizes, touch screens, reduced
// motion) is fine: that is a deliberate variant, not a copy.
// Run: npm test   (runs this first, then the smoke test)
import fs from "node:fs";
import path from "node:path";

const DIR = path.join(path.resolve(path.dirname(new URL(import.meta.url).pathname), ".."), "css");
const problems = [];

for (const file of fs
  .readdirSync(DIR)
  .filter((f) => f.endsWith(".css"))
  .sort()) {
  const src = fs.readFileSync(path.join(DIR, file), "utf8");
  const seen = new Map();
  const stack = []; // what each open "{" belongs to
  let buf = "",
    line = 1,
    startLine = 1;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === "/" && src[i + 1] === "*") {
      // skip comments
      const end = src.indexOf("*/", i + 2);
      const stop = end < 0 ? src.length : end + 2;
      line += (src.slice(i, stop).match(/\n/g) || []).length;
      i = stop - 1;
      continue;
    }
    if (c === '"' || c === "'") {
      // keep strings whole
      let j = i + 1;
      while (j < src.length && src[j] !== c) j += src[j] === "\\" ? 2 : 1;
      buf += src.slice(i, j + 1);
      i = j;
      continue;
    }
    if (c === "\n") line++;
    if (c === "{") {
      const head = buf.replace(/\s+/g, " ").trim();
      if (head.startsWith("@")) stack.push({ at: head });
      else {
        const inside = stack.map((s) => s.at || s.sel);
        const skip =
          inside.some((h) => /^@(-webkit-)?keyframes\b/.test(h)) ||
          inside.some((h) => h && !h.startsWith("@"));
        const sel = head.replace(/\s*([,>+~])\s*/g, "$1");
        if (!skip) {
          const key = inside.join(" | ") + " :: " + sel;
          if (seen.has(key)) {
            const where = inside.length ? ` inside ${inside.join(" ")}` : "";
            problems.push(
              `${file}:${startLine}  "${head}"${where} is already styled at line ${seen.get(key)}`
            );
          } else seen.set(key, startLine);
        }
        stack.push({ sel });
      }
      buf = "";
      continue;
    }
    if (c === "}") {
      stack.pop();
      buf = "";
      continue;
    }
    if (c === ";") {
      buf = "";
      continue;
    }
    if (!buf.trim() && /\S/.test(c)) startLine = line;
    buf += c;
  }
}

if (problems.length) {
  console.log(`CSS check: ${problems.length} selector(s) styled twice in the same file.`);
  console.log(
    "Move the new lines into the existing rule (the line number shown) and delete the copy:"
  );
  for (const p of problems) console.log("  ✗ " + p);
  process.exit(1);
}
console.log("CSS check: every selector is styled in one place per file.");
