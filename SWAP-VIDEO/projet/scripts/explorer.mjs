// Repérage : capture pleine page de chaque rubrique de l'app en ligne (lecture seule).
import { chromium } from "playwright";
const BASE = "https://swap-orientation.vercel.app";
const OUT = process.argv[2];
const pages = ["/", "/barometre", "/mon-profil", "/pros", "/profs", "/tes-donnees"];
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
for (const p of pages) {
  await page.goto(BASE + p, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  const nom = p === "/" ? "accueil" : p.slice(1);
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.screenshot({ path: `${OUT}/${nom}.png`, fullPage: true });
  const texte = await page.evaluate(() => document.querySelector("main")?.innerText ?? document.body.innerText);
  console.log(`\n===== ${p} (hauteur ${h}px) =====\n` + texte.slice(0, 2500));
}
await browser.close();
