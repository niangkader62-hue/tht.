// Fait une capture de chaque ecran principal (Android) avec la base simulee.
// Usage : node audit/tests/tour-ecrans.cjs <dossier-sortie>
const { chromium, devices } = require('playwright');
const { donneesDeDepart, installer } = require('./fausse-base.cjs');
const out = process.argv[2] || 'audit/preuves/design';
require('fs').mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch();
  const errs = [];
  // 1) Sans compte : intro, connexion, inscription
  let ctx = await b.newContext({ ...devices['Pixel 5'], deviceScaleFactor: 1 });
  let p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:4173/'); await p.waitForTimeout(3000);
  await p.screenshot({ path: out + '/01-intro.png' });
  const suiv = async (txt) => { const l = p.getByText(txt, { exact: false }).first(); if (await l.count()) { await l.click(); await p.waitForTimeout(900); return true; } return false; };
  await suiv('Continuer'); await p.screenshot({ path: out + '/02-apres-intro.png' });
  for (let i = 0; i < 4; i++) { if (!(await suiv('Suivant')) && !(await suiv('Continuer'))) break; }
  await p.screenshot({ path: out + '/03-connexion.png' });
  await ctx.close();
  // 2) Avec compte (base simulee)
  ctx = await b.newContext({ ...devices['Pixel 5'], deviceScaleFactor: 1 });
  await installer(ctx, donneesDeDepart());
  p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:4173/'); await p.waitForTimeout(3500);
  await p.screenshot({ path: out + '/10-accueil.png' });
  await p.screenshot({ path: out + '/11-accueil-long.png', fullPage: true });
  await p.click('text=Tontine des Mamans'); await p.waitForTimeout(1500);
  await p.screenshot({ path: out + '/20-tontine.png', fullPage: true });
  const onglets = await p.$$eval('button', bs => bs.map(x => x.innerText.trim()).filter(Boolean));
  console.log('BOUTONS TONTINE:', onglets.slice(0, 40).join(' | '));
  await ctx.close();
  ctx = await b.newContext({ ...devices['Pixel 5'], deviceScaleFactor: 1 });
  await installer(ctx, donneesDeDepart());
  p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:4173/'); await p.waitForTimeout(3500);
  for (const [nom, f] of [['Cagnottes', '30-cagnottes'], ['Épargne', '40-epargne'], ['HABY', '50-haby'], ['Profil', '60-profil']]) {
    await p.locator('.tht-nav button', { hasText: nom }).first().click(); await p.waitForTimeout(1500);
    await p.screenshot({ path: out + '/' + f + '.png', fullPage: true });
  }
  console.log('ERREURS:', errs.length ? errs : 'aucune');
  await b.close();
})();
