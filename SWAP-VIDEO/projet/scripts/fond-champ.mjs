import { chromium } from "playwright";
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({ viewport: { width: 1280, height: 760 } });
await p.goto("https://swap-orientation.vercel.app/profs", { waitUntil: "networkidle" });
console.log(await p.evaluate(() => { const i = document.querySelector("form input[type=text], form input:not([type])"); const t = document.querySelector("form textarea"); const s = (e) => { const c = getComputedStyle(e); return { bg: c.backgroundColor, border: c.borderWidth, pad: c.paddingLeft, font: c.fontSize }; }; return { input: s(i), textarea: s(t) }; }));
await b.close();
