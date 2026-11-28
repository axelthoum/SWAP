import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto("https://swap-orientation.vercel.app/", { waitUntil: "networkidle" });
const info = await page.evaluate(() => {
  const cs = (sel) => { const e = document.querySelector(sel); if (!e) return null; const s = getComputedStyle(e); return { font: s.fontFamily, weight: s.fontWeight, color: s.color, bg: s.backgroundColor, size: s.fontSize, ls: s.letterSpacing }; };
  const fonts = [...document.fonts].map(f => `${f.family} ${f.weight} ${f.status}`);
  const root = getComputedStyle(document.documentElement);
  const vars = {};
  for (const sheet of document.styleSheets) { try { for (const r of sheet.cssRules) { if (r.selectorText && /:root|:host/.test(r.selectorText)) { for (const p of r.style) if (p.startsWith("--color") || p.startsWith("--font")) vars[p] = r.style.getPropertyValue(p).trim(); } } } catch {} }
  return { body: cs("body"), h1: cs("h1"), main: cs("main"), p: cs("main p"), fonts: [...new Set(fonts)], vars, links: [...document.querySelectorAll("link[rel=stylesheet], link[rel=preload]")].map(l => l.href) };
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
