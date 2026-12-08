// Page d'accueil : bouton Google (logo officiel) en premier, Android + iPhone,
// avec Google actif et pas encore actif dans Supabase.
const { chromium, devices } = require('playwright');
const out = process.argv[2] || 'audit/preuves/accueil';
require('fs').mkdirSync(out, { recursive: true });
let ok = 0, total = 0; const t = (c, m) => { total++; if (c) ok++; console.log((c ? '✅' : '❌') + ' ' + m); };
(async () => {
  const b = await chromium.launch();
  for (const [nomAppareil, dev] of [['android', devices['Pixel 5']], ['iphone', devices['iPhone 13']]]) {
    for (const actif of [true, false]) {
      const ctx = await b.newContext({ ...dev, deviceScaleFactor: 2 });
      await ctx.route('**/auth/v1/settings', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ external: { google: actif } }) }));
      let versGoogle = false;
      await ctx.route('**/auth/v1/authorize**', r => { versGoogle = true; r.fulfill({ status: 200, body: 'google' }); });
      const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
      await p.goto('http://localhost:4173/'); await p.waitForTimeout(2500);
      await p.getByText('Continuer', { exact: true }).first().click(); await p.waitForTimeout(1500);
      const g = p.getByRole('button', { name: /Continuer avec Google/ });
      t(await g.isVisible(), `[${nomAppareil}, Google ${actif ? 'actif' : 'pas actif'}] Le bouton « Continuer avec Google » est visible`);
      t(await g.locator('svg').count() === 1, `[${nomAppareil}] Le logo Google est sur le bouton`);
      const inscriptionNumero = await p.getByText('Créer un compte avec mon numéro').count();
      t(actif ? inscriptionNumero === 0 : inscriptionNumero === 1, `[${nomAppareil}] Inscription par numéro ${actif ? 'cachée (Google obligatoire)' : 'proposée en attendant Google'}`);
      t(await p.getByRole('button', { name: 'Se connecter' }).isVisible(), `[${nomAppareil}] Les anciens comptes peuvent toujours se connecter`);
      const largeur = await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
      t(largeur, `[${nomAppareil}] Rien ne dépasse de l'écran`);
      await p.screenshot({ path: `${out}/${nomAppareil}-google-${actif ? 'actif' : 'pas-actif'}.png` });
      await g.click(); await p.waitForTimeout(1500);
      if (actif) t(versGoogle, `[${nomAppareil}] Un appui ouvre la page Google`);
      else t(await p.getByText('sera activée très bientôt').isVisible(), `[${nomAppareil}] Message clair si Google n'est pas encore activé`);
      t(errs.length === 0, `[${nomAppareil}] Aucune erreur JavaScript`);
      await ctx.close();
    }
  }
  console.log(`\nBILAN : ${ok}/${total} tests réussis`); await b.close();
})();
