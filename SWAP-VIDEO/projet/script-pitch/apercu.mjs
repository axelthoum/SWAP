// Rend chaque page d'un PDF en image (pdf.js dans Chrome) pour la relecture.
import { chromium } from "playwright";
import fs from "node:fs";
const [pdf, prefixe] = process.argv.slice(2);
const b64 = fs.readFileSync(pdf).toString("base64");
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1000, height: 1400 } });
await page.setContent(`<html><body style="margin:0;background:#888"><script src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"></script></body></html>`);
await page.waitForFunction(() => window.pdfjsLib);
const n = await page.evaluate(async (b64) => {
  pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  const doc = await pdfjsLib.getDocument({ data: Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)) }).promise;
  for (let i = 1; i <= doc.numPages; i++) {
    const p = await doc.getPage(i);
    const v = p.getViewport({ scale: 1.6 });
    const c = document.createElement("canvas"); c.width = v.width; c.height = v.height; c.id = "p" + i; c.style.display = "block"; c.style.marginBottom = "10px";
    document.body.appendChild(c);
    await p.render({ canvasContext: c.getContext("2d"), viewport: v }).promise;
  }
  return doc.numPages;
}, b64);
for (let i = 1; i <= n; i++) await page.locator("#p" + i).screenshot({ path: `${prefixe}-${i}.png` });
console.log(n, "pages");
await browser.close();
