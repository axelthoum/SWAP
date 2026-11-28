// Transforme script.html en PDF A4 (Chrome installé, via Playwright).
import { chromium } from "playwright";
import path from "node:path";
import { pathToFileURL } from "node:url";
const [entree, sortie] = process.argv.slice(2);
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage();
await page.goto(pathToFileURL(path.resolve(entree)).href, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
const polices = await page.evaluate(() => [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family));
console.log("polices chargées :", [...new Set(polices)].join(", "));
await page.pdf({ path: sortie, format: "A4", printBackground: true, preferCSSPageSize: true });
await browser.close();
console.log("PDF :", sortie);
