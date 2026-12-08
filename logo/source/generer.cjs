// Genere toutes les images du logo depuis les dessins SVG. Usage : node logo/source/generer.cjs
const { chromium } = require('playwright'); const path = require('path');
const S = path.resolve(__dirname), L = path.resolve(__dirname, '..'), P = path.resolve(__dirname, '../../public');
const sorties = [
  ['canari.svg', 512, `${L}/play-store/icone-play-store-512.png`],
  ['canari.svg', 512, `${P}/icon-512-v3.png`],
  ['canari.svg', 192, `${P}/icon-192-v3.png`],
  ['canari.svg', 180, `${P}/apple-touch-icon-v3.png`],
  ['canari.svg', 48, `${P}/favicon-48-v3.png`],
  ['canari-maskable.svg', 512, `${P}/icon-maskable-512-v3.png`],
];
(async () => {
  const b = await chromium.launch();
  for (const [svg, t, out] of sorties) {
    const p = await b.newPage({ viewport: { width: t, height: t }, deviceScaleFactor: 1 });
    const code = require('fs').readFileSync(`${S}/${svg}`, 'utf8').replace(/<svg /, `<svg style="width:${t}px;height:${t}px;display:block" `); await p.setContent(`<html><body style="margin:0">${code}</body></html>`);
    await p.waitForTimeout(150); await p.screenshot({ path: out }); await p.close(); console.log('ok', out);
  }
  const p = await b.newPage({ viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1 });
  await p.goto(`file://${S}/feature-graphic.html`); await p.waitForTimeout(300);
  await p.screenshot({ path: `${L}/play-store/image-de-presentation-1024x500.png` }); console.log('ok feature');
  await b.close();
})();
