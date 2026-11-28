import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
for (const p of ["/", "/barometre", "/pros", "/profs", "/tes-donnees"]) {
  await page.goto("https://swap-orientation.vercel.app" + p, { waitUntil: "networkidle" });
  const r = await page.evaluate(() => [...document.querySelectorAll("main h1, main h2, main h3, main section, main figure, main ol, main form, main aside")].map(e => { const b = e.getBoundingClientRect(); return `${e.tagName} y=${Math.round(b.y + scrollY)} h=${Math.round(b.height)} x=${Math.round(b.x)} w=${Math.round(b.width)} « ${(e.innerText||"").replace(/\s+/g," ").slice(0,45)} »`; }));
  console.log("\n== " + p + "\n" + r.join("\n"));
}
await browser.close();
