// Capture de l'application EN LIGNE (lecture seule, sauf 2 vrais appels à l'IA via « Mon profil »).
// Chaque « photo » est une capture pleine page (Retina ×2) ; chaque action (clic, saisie) note la
// position de sa cible en coordonnées de page, pour animer le curseur dans la vidéo. Les « repères »
// notent les zones à surligner en jaune dans la vidéo.
// Usage : node scripts/captures.mjs [scènes…]   (accueil, profil, barometre, pros, profs, donnees)
import { chromium } from "playwright";
import fs from "node:fs";

const BASE = process.env.SWAP_URL ?? "https://swap-orientation.vercel.app";
const OUT = "public/captures";
const W = 1280, H = 760, DPR = 2;
fs.mkdirSync(OUT, { recursive: true });

// Le parcours filmé : Inès, élève FICTIVE de seconde (aucune donnée réelle).
const INES = {
  matieres: ["Mathématiques", "Numérique (SNT, NSI)"],
  loisirs: "Les escape games, les jeux d'énigmes et l'aide aux devoirs bénévole le mercredi",
  motivations: ["Résoudre des problèmes", "Comprendre comment les choses marchent", "Aider les autres"],
  qui: "Ma cousine, développeuse",
  pourquoi: "Elle a appris à coder et a créé une appli pour son association.",
  reussite: "En SNT, j'ai codé un petit quiz de maths pour les élèves que j'aide.",
  lieu: "Dans un bureau",
  avec: ["Des personnes", "Des données"],
  libre: "Le numérique me plaît : coder, comprendre l'IA, protéger les données. J'aimerais que ça aide les gens.",
};
// La question de suivi est choisie APRÈS avoir lu les 5 pistes (pour qu'elle découle du profil) :
// le script écrit les pistes dans public/captures/pistes.txt, puis attend public/captures/choix.json
// { "carte": <n° de la piste dont on ouvre « Les études possibles », 1 à 5>, "question": "…" } (10 min au plus).
const CHOIX = "public/captures/choix.json";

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
  courant = { nom: slug, fichier: `captures/${fichier}`, hauteur, scrollY: y, actions: [], reperes: {} };
  scenes[scene].push(courant);
  console.log(`  photo ${fichier} (h=${hauteur})`);
}
async function boite(loc) {
  await loc.first().waitFor({ state: "visible", timeout: 15000 });
  return loc.first().evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: r.height }; });
}
// Repère : une zone (une ou plusieurs boîtes) de la dernière photo, à surligner dans la vidéo.
async function repere(nom, loc) {
  try { courant.reperes[nom] = [await boite(loc)]; } catch { console.log(`  repère introuvable : ${nom}`); }
}
// Repère sur un bout de texte (une boîte par ligne). Fonctionne aussi dans un textarea.
async function repereTexte(nom, texte, racine = "main") {
  const r = await page.evaluate(({ texte, racine }) => {
    const el = document.querySelector(racine);
    if (!el) return null;
    const rects = (rg) => [...rg.getClientRects()].map((q) => ({ x: q.x + scrollX, y: q.y + scrollY, w: q.width, h: q.height }));
    if (el.tagName === "TEXTAREA" || el.tagName === "INPUT") {
      // un textarea n'a pas de nœud texte : on mesure une copie (div) identique posée au même endroit
      const cs = getComputedStyle(el), d = document.createElement("div"), b = el.getBoundingClientRect();
      for (const k of ["fontFamily", "fontSize", "fontWeight", "letterSpacing", "lineHeight", "paddingTop", "paddingLeft", "paddingRight", "borderTopWidth", "borderLeftWidth", "borderRightWidth", "borderStyle", "boxSizing", "wordSpacing"]) d.style[k] = cs[k];
      Object.assign(d.style, { position: "absolute", left: b.x + scrollX + "px", top: b.y + scrollY + "px", width: b.width + "px", whiteSpace: "pre-wrap", overflowWrap: "break-word", visibility: "hidden", margin: "0" });
      d.textContent = el.value;
      document.body.appendChild(d);
      const i = el.value.replace(/[  ]/g, " ").indexOf(texte);
      if (i < 0) { d.remove(); return null; }
      const rg = document.createRange(); rg.setStart(d.firstChild, i); rg.setEnd(d.firstChild, i + texte.length);
      const out = rects(rg); d.remove(); return out;
    }
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const i = w.currentNode.textContent.replace(/[  ]/g, " ").indexOf(texte);
      if (i >= 0) { const rg = document.createRange(); rg.setStart(w.currentNode, i); rg.setEnd(w.currentNode, i + texte.length); return rects(rg); }
    }
    return null;
  }, { texte, racine });
  if (!r) { console.log(`  repère introuvable : ${nom} (« ${texte} »)`); return; }
  courant.reperes[nom] = r;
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
await repereTexte("prenom", "Léa", "main");
await repereTexte("sur4", "Résultat sur 4 IA");

}
if (actif("profil")) {
// ---------- Mon profil : le parcours d'Inès ----------
debut("profil");
await page.goto(BASE + "/mon-profil", { waitUntil: "networkidle" });
await photo("intro", 1200);
await cliquer(page.getByRole("button", { name: /Commencer/ }), "Commencer");
await photo("q1");
await cliquer(chip("Seconde"));
await photo("q1-ok", 500);
await cliquer(suivant(), "Suivant");
await photo("q2");
for (const m of INES.matieres) { await cliquer(chip(m)); await photo("q2-" + m, 400); }
for (const m of INES.matieres) {
  await cliquer(page.getByRole("group", { name: m + " : ça se passe comment ?" }).locator("label").filter({ hasText: "aise" }));
  await photo("q2-aise-" + m, 400);
}
for (const [i, m] of INES.matieres.entries()) {
  await repere(`chip-${i}`, chip(m));
  await repere(`aise-${i}`, page.getByRole("group", { name: m + " : ça se passe comment ?" }).locator("label").filter({ hasText: "aise" }));
}
await cliquer(suivant(), "Suivant");
await photo("q3");
await saisir(page.getByLabel("Tes loisirs, en quelques mots"), INES.loisirs);
await photo("q3-ok", 400);
await repereTexte("loisir-cle", "Les escape games, les jeux d'énigmes", "main input");
await repereTexte("loisir-aide", "l'aide aux devoirs bénévole", "main input");
await cliquer(suivant(), "Suivant");
await photo("q4");
for (const m of INES.motivations) { await cliquer(chip(m)); await photo("q4-" + m, 400); }
for (const [i, m] of INES.motivations.entries()) await repere(`motiv-${i}`, chip(m));
await cliquer(suivant(), "Suivant");
await photo("q5");
await cliquer(chip("En équipe")); await photo("q5-equipe", 400);
await cliquer(chip(INES.lieu)); await photo("q5-lieu", 400);
for (const a of INES.avec) { await cliquer(chip(a)); await photo("q5-" + a, 400); }
for (const [k, m] of [["equipe", "En équipe"], ["lieu", INES.lieu], ...INES.avec.map((x, i) => [`avec-${i}`, x])]) await repere(`q5-${k}`, chip(m));
await cliquer(suivant(), "Suivant");
await photo("q6");
await saisir(page.getByLabel("Qui ?"), INES.qui);
await photo("q6-qui", 400);
await saisir(page.getByLabel("Pourquoi ?"), INES.pourquoi);
await photo("q6-pourquoi", 400);
await cliquer(suivant(), "Suivant");
await photo("q7");
await saisir(page.getByLabel("Raconte en une ou deux phrases"), INES.reussite);
await photo("q7-ok", 400);
await cliquer(suivant(), "Suivant");
await photo("q8");
await cliquer(chip("Je ne sais pas encore")); await photo("q8-duree", 400);
await cliquer(chip("Peu importe")); await photo("q8-lieu", 400);
await cliquer(suivant(), "Suivant");
await photo("q9");
await saisir(page.getByLabel("Champ libre"), INES.libre);
await photo("q9-ok", 400);
await repereTexte("sans-genre", "fille ou garçon");
await cliquer(suivant(), "Voir le texte");
await photo("apercu", 1200);
await repere("ia-texte", page.locator("#texte-ia"));
for (const [nom, t] of [["ia-classe", "seconde"], ["ia-maths", "Mathématiques et Numérique"], ["ia-benevolat", "aide aux devoirs"], ["ia-aider", "aider les autres"], ["ia-travail", "en équipe ; dans un bureau ; avec des personnes et des données"], ["ia-inspire", "Ma cousine, développeuse"], ["ia-fierte", "j'ai codé un petit quiz de maths"], ["ia-libre", "Le numérique me plaît : coder, comprendre l'IA, protéger les données"]])
  await repereTexte(nom, t, "#texte-ia");
fs.writeFileSync("public/captures/apercu.txt", await page.locator("#texte-ia").inputValue());
await cliquer(page.getByRole("button", { name: /Envoyer à l'IA/ }), "Envoyer à l'IA");
await photo("attente", 1500);
const t0 = Date.now();
await page.waitForFunction(() => !document.querySelector('[role="status"]'), null, { timeout: 120_000 });
console.log(`  réponse de l'IA en ${Math.round((Date.now() - t0) / 1000)} s`);
await page.evaluate(() => window.scrollTo(0, 0));
await photo("resultats", 1500);
const cartes = page.locator("main ol > li");
for (let i = 0; i < 5; i++) {
  await repere(`piste${i + 1}`, cartes.nth(i));
  await repere(`piste${i + 1}-titre`, cartes.nth(i).locator("h3"));
  await repere(`piste${i + 1}-raison`, cartes.nth(i).locator("p.mt-2").first());
  await repere(`piste${i + 1}-pas`, cartes.nth(i).locator("p.font-bold").last());
}
await repereTexte("modele", "Réponse de");
fs.writeFileSync("public/captures/resultats.txt", await page.evaluate(() => document.querySelector("main").innerText));
fs.writeFileSync("public/captures/pistes.txt", (await cartes.allInnerTexts()).map((t, i) => `--- piste ${i + 1}\n${t}`).join("\n\n"));
if (fs.existsSync(CHOIX)) fs.unlinkSync(CHOIX);
console.log("  pistes écrites dans public/captures/pistes.txt ; en attente de " + CHOIX);
const t1 = Date.now();
while (!fs.existsSync(CHOIX) && Date.now() - t1 < 600_000) await pause(2000);
const choix = JSON.parse(fs.readFileSync(CHOIX, "utf8"));

// Les études possibles de la piste choisie
const carte = cartes.nth(choix.carte - 1);
await carte.scrollIntoViewIfNeeded();
await photo("resultats-avant-etudes", 600);
await cliquer(carte.getByText("Les études possibles"), "Les études possibles");
await photo("etudes", 800);
await repere("etudes-carte", carte);
await repere("etudes-volet", carte.locator("dl"));

// Continuer la discussion
await saisir(page.locator("main textarea").last(), choix.question);
await photo("discussion-question", 500);
await repereTexte("se-souvient", "L'IA se souvient de ton profil.");
await cliquer(page.locator("main button").filter({ hasText: /Envoyer/ }).last(), "Envoyer");
await pause(2500);
await page.waitForFunction(() => !document.querySelector('[role="status"]'), null, { timeout: 120_000 });
await photo("discussion-reponse", 1500);
const fil = page.locator('ol[aria-label="Discussion avec l\'IA"] > li');
await repere("question", fil.nth(0));
await repere("reponse", fil.nth(1));
for (const [i, t] of (choix.surligner ?? []).entries()) await repereTexte(`rep-${i}`, t, 'ol[aria-label="Discussion avec l\'IA"]');
fs.writeFileSync("public/captures/discussion.txt", await page.locator('ol[aria-label="Discussion avec l\'IA"]').innerText());

}
if (actif("barometre")) {
// ---------- Baromètre ----------
debut("barometre");
await page.goto(BASE + "/barometre", { waitUntil: "networkidle" });
await photo("page", 1500);
await repereTexte("sur4", "4 IA");

}
if (actif("pros")) {
// ---------- Pros ----------
debut("pros");
await page.goto(BASE + "/pros", { waitUntil: "networkidle" });
await photo("page", 1500);
await repereTexte("fictifs", "Profils fictifs");
try {
  await cliquer(page.getByRole("button", { name: "Aider les autres", exact: true }).or(chip("Aider les autres")), "Aider les autres");
  await photo("filtre", 800);
  await repere("camille", page.getByRole("heading", { name: "Analyste en cybersécurité" }));
  await repereTexte("camille-citation", "Si tu aimes les énigmes et les escape games, tu as déjà le bon réflexe.");
  await cliquer(page.getByText("Ce que je fais vraiment").nth(0), "Ce que je fais vraiment");
  await photo("detail", 800);
  await repere("camille", page.getByRole("heading", { name: "Analyste en cybersécurité" }));
  await repereTexte("camille-citation", "Si tu aimes les énigmes et les escape games");
  await repereTexte("camille-vraiment", "Je surveille les réseaux d'un hôpital");
  await repereTexte("camille-parcours", "BTS SIO (cybersécurité)");
} catch (e) { console.log("  pros : interaction non capturée :", e.message.split("\n")[0]); }

}
if (actif("profs")) {
// ---------- Profs : la professeure demande un atelier ----------
debut("profs");
await page.goto(BASE + "/profs", { waitUntil: "networkidle" });
await photo("page", 1500);
try {
  await repereTexte("atelier", "Atelier d'1 heure");
  await repereTexte("breda", "28 % plus souvent");
  await cliquer(page.getByText("Voir le déroulé").nth(1), "Voir le déroulé");
  await photo("deroule", 800);
  await repereTexte("atelier", "Atelier d'1 heure");
  await saisir(page.getByLabel("Établissement"), "Lycée Ada Lovelace");
  await photo("form-etab", 300);
  await saisir(page.getByLabel("Ville"), "Lyon");
  await photo("form-ville", 300);
  const niveau = page.getByLabel("Niveau");
  courant.actions.push({ type: "clic", label: "Niveau", ...(await boite(niveau)) });
  await niveau.selectOption("Seconde");
  await photo("form-niveau", 300);
  await repere("format", page.locator("fieldset").filter({ hasText: "Format souhaité" }));
  await saisir(page.getByLabel("Nombre d'élèves"), "32");
  await photo("form-eleves", 300);
  await repere("format", page.locator("fieldset").filter({ hasText: "Format souhaité" }));
  await saisir(page.getByLabel("Période souhaitée"), "semaine du 9 février");
  await photo("form-periode", 300);
  await cliquer(page.getByRole("button", { name: /Demander un atelier \(démonstration\)/ }), "Demander un atelier");
  await photo("envoye", 1000);
  await repere("merci", page.getByRole("status"));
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
