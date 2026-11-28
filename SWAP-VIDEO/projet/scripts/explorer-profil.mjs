// Repérage du questionnaire « Mon profil » (sans envoyer à l'IA).
import { chromium } from "playwright";
const OUT = process.argv[2];
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto("https://swap-orientation.vercel.app/mon-profil", { waitUntil: "networkidle" });
await page.getByRole("button", { name: /Commencer/ }).click();
for (let i = 1; i <= 14; i++) {
  await page.waitForTimeout(700);
  const txt = await page.evaluate(() => document.querySelector("main").innerText);
  const boutons = await page.evaluate(() => [...document.querySelectorAll("main button, main label, main input, main textarea")].map(e => `${e.tagName}:${(e.innerText || e.getAttribute("aria-label") || e.getAttribute("placeholder") || e.name || "").trim().slice(0, 60)}`).join(" | "));
  console.log(`\n===== ÉTAPE ${i} =====\n${txt.slice(0, 1500)}\n--- éléments: ${boutons.slice(0, 1500)}`);
  await page.screenshot({ path: `${OUT}/profil-${String(i).padStart(2, "0")}.png` });
  const suivant = page.getByRole("button", { name: /^(Suivant|Voir le texte|Continuer)/ });
  if (await page.getByRole("button", { name: /Envoyer/ }).count()) { console.log("-> bouton Envoyer atteint, arrêt"); break; }
  if (!(await suivant.count())) { console.log("-> pas de bouton Suivant"); break; }
  if (await suivant.first().isDisabled()) {
    // coche le premier choix possible pour débloquer
    const choix = page.locator("main input[type=radio], main input[type=checkbox]");
    if (await choix.count()) await choix.first().check({ force: true });
  }
  await suivant.first().click({ timeout: 5000 }).catch(e => console.log("clic suivant impossible:", e.message.split("\n")[0]));
}
await browser.close();
