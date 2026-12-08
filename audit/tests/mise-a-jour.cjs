// Simule une nouvelle version publiee et verifie le bandeau "Mettre a jour".
const { chromium, devices } = require('playwright');
const { donneesDeDepart, installer } = require('./fausse-base.cjs');
(async () => {
  const b = await chromium.launch();
  for (const appareil of ['Pixel 5', 'iPhone 13']) {
    const ctx = await b.newContext(devices[appareil]);
    await installer(ctx, donneesDeDepart());
    let enLigne = 'NOUVELLE-VERSION';
    await ctx.route('**/version.json*', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ version: enLigne }) }));
    const p = await ctx.newPage();
    await p.goto('http://localhost:4173/'); await p.waitForTimeout(3500);
    const visible = await p.isVisible('text=Nouvelle version de THT');
    await p.screenshot({ path: `audit/preuves/apres/${appareil.startsWith('Pixel') ? 'android' : 'iphone'}-mise-a-jour.png` });
    console.log(`${visible ? '✅' : '❌'} [${appareil}] Le bandeau « Nouvelle version de THT » apparaît`);
    // apres le clic, le serveur sert la nouvelle version : on simule que la page rechargee est a jour
    const versionReelle = await p.evaluate(async () => (await (await fetch('/version.json?x=1').catch(() => null))?.json?.()) || null).catch(() => null);
    enLigne = require('fs').existsSync('dist/version.json') ? JSON.parse(require('fs').readFileSync('dist/version.json')).version : 'x';
    const nav = p.waitForNavigation({ timeout: 10000 }).then(() => true).catch(() => false);
    await p.click('button:has-text("Mettre a jour")');
    const recharge = await nav; await p.waitForTimeout(3000);
    const encore = await p.isVisible('text=Nouvelle version de THT');
    console.log(`${recharge ? '✅' : '❌'} [${appareil}] Un appui sur « Mettre à jour » recharge l'application`);
    console.log(`${!encore ? '✅' : '❌'} [${appareil}] Après la mise à jour, le bandeau disparaît (version à jour)`);
    await ctx.close();
  }
  await b.close();
})();
