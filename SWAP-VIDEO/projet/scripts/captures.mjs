// Capture de l'application EN LIGNE (lecture seule, sauf 2 vrais appels à l'IA via « Mon profil »).
// Chaque « photo » est une capture pleine page (Retina ×2) ; chaque action (clic, saisie) note la
// position de sa cible en coordonnées de page, pour animer le curseur dans la vidéo.
import { chromium } from "playwright";
import fs from "node:fs";

const BASE = "https://swap-orientation.vercel.app";
const OUT = "public/captures";
const W = 1280, H = 760, DPR = 2;
fs.mkdirSync(OUT, { recursive: true });

const SEULES = process.argv.slice(2);
const ancien = fs.existsSync("src/captures.json") ? JSON.parse(fs.readFileSync("src/captures.json", "utf8")).scenes : {};
const scenes = { ...ancien };
const actif = (n) => SEULES.length === 0 || SEULES.includes(n);
let scene = null, courant = null;
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: DPR, locale: "fr-FR" });

const pause = (ms) => page.waitForTimeout(ms);
const debut = (nom) => { scene = nom; scenes[nom] = []; for (const f of fs.readdirSync(OUT)) if (f.startsWith(nom + "-")) fs.unlinkSync(OUT + "/" + f); };
async function photo(nom, attente = 800) {
  await page.mouse.move(2, H - 2);
  await pause(attente);
  await page.evaluate(() => document.fonts.ready);
  const y = await page.evaluate(() => window.scrollY);
  const hauteur = await page.evaluate(() => document.documentElement.scrollHeight);
  const slug = nom.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const fichier = `${scene}-${String(scenes[scene].length).padStart(2, "0")}-${slug}.jpg`;
  await page.screenshot({ path: `${OUT}/${fichier}`, fullPage: true, type: "jpeg", quality: 92 });
  courant = { nom, fichier: `captures/${fichier}`, hauteur, scrollY: y, actions: [] };
  scenes[scene].push(courant);
  console.log(`  photo ${fichier} (h=${hauteur})`);
}
async function boite(loc) {
  await loc.first().waitFor({ state: "visible", timeout: 15000 });
  return loc.first().evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: r.height }; });
}
async function cliquer(loc, label = "") {
  const b = await boite(loc);
  courant.actions.push({ type: "clic", label, ...b });
  await loc.first().click();
}
async function saisir(loc, texte) {
  const b = await boite(loc);
  courant.actions.push({ type: "saisie", texte, ...b });
  await loc.first().fill(texte);
}
const suivant = () => page.getByRole("button", { name: /^(Suivant|Voir le texte)/ });
const echapper = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const chip = (texte) => page.locator("label").filter({ hasText: new RegExp(`^\\s*${echapper(texte)}\\s*$`) });
const nav = (texte) => page.locator("header").getByRole("link", { name: texte, exact: true });

if (actif("accueil")) {
// ---------- Accueil ----------
debut("accueil");
await page.goto(BASE + "/", { waitUntil: "networkidle" });
await photo("lucas", 1500);
courant.nav = {};
for (const t of ["Mon profil", "Baromètre", "Pros", "Profs"]) courant.nav[t] = await boite(nav(t));
await cliquer(page.getByRole("button", { name: /changer le prénom/ }), "Échanger le prénom");
await photo("lea", 1200);

}
if (actif("profil")) {
// ---------- Mon profil ----------
debut("profil");
await page.goto(BASE + "/mon-profil", { waitUntil: "networkidle" });
await photo("intro", 1200);
await cliquer(page.getByRole("button", { name: /Commencer/ }), "Commencer");
await photo("q1");
await cliquer(chip("Seconde"));
await photo("q1-ok", 500);
await cliquer(suivant(), "Suivant");
await photo("q2");
for (const m of ["Mathématiques", "SVT", "Arts plastiques"]) { await cliquer(chip(m)); await photo("q2-" + m.slice(0, 5), 400); }
for (const m of ["Mathématiques", "SVT"]) { await cliquer(page.getByRole("group", { name: m + " : ça se passe comment ?" }).locator("label").filter({ hasText: "aise" })); await photo("q2-aise-" + m.slice(0, 5), 400); }
await cliquer(suivant(), "Suivant");
await photo("q3");
await saisir(page.getByLabel("Tes loisirs, en quelques mots"), "le basket, les jeux vidéo, dessiner des mangas");
await photo("q3-ok", 400);
await cliquer(suivant(), "Suivant");
await photo("q4");
for (const m of ["Comprendre comment les choses marchent", "Créer", "Aider les autres"]) { await cliquer(chip(m)); await photo("q4-" + m.slice(0, 5), 400); }
await cliquer(suivant(), "Suivant");
await photo("q5");
await cliquer(chip("En équipe")); await photo("q5-a", 400);
await cliquer(page.locator("label", { has: page.locator('input[name="lieu"]') }).filter({ hasText: "Les deux" })); await photo("q5-b", 400);
await cliquer(chip("Des personnes")); await photo("q5-c", 400);
await cliquer(chip("Des idées")); await photo("q5-d", 400);
await cliquer(suivant(), "Suivant");
await photo("q6");
await saisir(page.getByLabel("Qui ?"), "Ma prof de SVT");
await photo("q6-a", 400);
await saisir(page.getByLabel("Pourquoi ?"), "Elle rend tout passionnant, même la génétique.");
await photo("q6-b", 400);
await cliquer(suivant(), "Suivant");
await photo("q7");
await saisir(page.getByLabel("Raconte en une ou deux phrases"), "J'ai créé un petit jeu vidéo avec des amis pendant les vacances.");
await photo("q7-ok", 400);
await cliquer(suivant(), "Suivant");
await photo("q8");
await cliquer(chip("Plutôt longues (5 ans ou plus)")); await photo("q8-a", 400);
await cliquer(chip("Partir, ça ne me gêne pas")); await photo("q8-b", 400);
await cliquer(suivant(), "Suivant");
await photo("q9");
await saisir(page.getByLabel("Champ libre"), "La santé m'intéresse, mais pas forcément pour devenir médecin.");
await photo("q9-ok", 400);
await cliquer(suivant(), "Voir le texte");
await photo("apercu", 1200);
await cliquer(page.getByRole("button", { name: /Envoyer à l'IA/ }), "Envoyer à l'IA");
await photo("attente", 1500);
const t0 = Date.now();
await page.waitForFunction(() => !document.querySelector('[role="status"]'), null, { timeout: 120_000 });
console.log(`  réponse de l'IA en ${Math.round((Date.now() - t0) / 1000)} s`);
await page.evaluate(() => window.scrollTo(0, 0));
await photo("resultats", 1500);
const texteRes = await page.evaluate(() => document.querySelector("main").innerText);
const formes = await page.evaluate(() => [...document.querySelectorAll("main button, main textarea, main input")].map((e) => `${e.tagName}:${(e.innerText || e.getAttribute("aria-label") || e.getAttribute("placeholder") || "").trim().slice(0, 70)}`));
fs.writeFileSync("public/captures/resultats.txt", texteRes + "\n\n--- éléments ---\n" + formes.join("\n"));
console.log(formes.join(" | "));

// Continuer la discussion (si l'interface est trouvée)
try {
  const champ = page.locator("main textarea, main input[type=text]").last();
  await saisir(champ, "Quelles études pour la première piste ?");
  await photo("discussion-question", 500);
  const envoyer = page.locator("main button").filter({ hasText: /Envoyer|Demander|Poser/ }).last();
  await cliquer(envoyer, "Envoyer");
  await pause(2500);
  await page.waitForFunction(() => !document.querySelector('[role="status"]'), null, { timeout: 120_000 });
  await photo("discussion-reponse", 1500);
  fs.writeFileSync("public/captures/discussion.txt", await page.evaluate(() => document.querySelector("main").innerText));
} catch (e) { console.log("  discussion non capturée :", e.message.split("\n")[0]); }

}
if (actif("barometre")) {
// ---------- Baromètre ----------
debut("barometre");
await page.goto(BASE + "/barometre", { waitUntil: "networkidle" });
await photo("page", 1500);

}
if (actif("pros")) {
// ---------- Pros ----------
debut("pros");
await page.goto(BASE + "/pros", { waitUntil: "networkidle" });
await photo("page", 1500);
try {
  await cliquer(page.getByRole("button", { name: "Aider les autres", exact: true }).or(chip("Aider les autres")), "Aider les autres");
  await photo("filtre", 800);
  await cliquer(page.getByText("Ce que je fais vraiment").first(), "Ce que je fais vraiment");
  await photo("detail", 800);
} catch (e) { console.log("  pros : interaction non capturée :", e.message.split("\n")[0]); }

}
if (actif("profs")) {
// ---------- Profs ----------
debut("profs");
await page.goto(BASE + "/profs", { waitUntil: "networkidle" });
await photo("page", 1500);
try {
  await cliquer(page.getByText("Voir le déroulé").first(), "Voir le déroulé");
  await photo("deroule", 800);
  await saisir(page.getByLabel("Établissement"), "Lycée Marie Curie");
  await photo("form-a", 300);
  await saisir(page.getByLabel("Ville"), "Versailles");
  await photo("form-b", 300);
  await cliquer(page.getByRole("button", { name: /Demander un atelier \(démonstration\)/ }), "Demander un atelier");
  await photo("envoye", 1000);
} catch (e) { console.log("  profs : interaction non capturée :", e.message.split("\n")[0]); }

}
if (actif("donnees")) {
// ---------- Tes données ----------
debut("donnees");
await page.goto(BASE + "/tes-donnees", { waitUntil: "networkidle" });
await photo("page", 1500);

}
fs.writeFileSync("src/captures.json", JSON.stringify({ viewport: { w: W, h: H, dpr: DPR }, scenes }, null, 1));
await browser.close();
console.log("OK");
