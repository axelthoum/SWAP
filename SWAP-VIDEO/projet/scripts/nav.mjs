import { chromium } from "playwright";
import fs from "node:fs";
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1280, height: 760 }, deviceScaleFactor: 1 });
const out = {};
for (const p of ["/", "/barometre", "/pros"]) {
  await page.goto("https://swap-orientation.vercel.app" + p, { waitUntil: "networkidle" });
  const r = await page.evaluate(() => {
    const b = (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };
    const o = {};
    for (const a of document.querySelectorAll("header a, body > div a, a")) {
      const t = a.innerText.trim();
      if (["Mon profil", "Baromètre", "Pros", "Profs", "tes données"].includes(t) && a.getBoundingClientRect().y < 120) o[t] = b(a);
    }
    return o;
  });
  out[p] = r;
}
console.log(JSON.stringify(out));
fs.writeFileSync("src/nav.json", JSON.stringify(out["/barometre"], null, 1));
await browser.close();
