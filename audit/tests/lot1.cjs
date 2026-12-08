// Test automatique du Lot 1. Usage : node lot1.cjs <url> <dossier-captures>
const { chromium, devices } = require('playwright');
const { donneesDeDepart, installer } = require('./fausse-base.cjs');
const URL_APP = process.argv[2] || 'http://localhost:4173/';
const DOSSIER = process.argv[3] || '/tmp';
const resultats = [];
const note = (nom, ok, detail) => { resultats.push({ nom, ok, detail }); console.log(`${ok ? '✅ RÉUSSI' : '❌ ÉCHEC '} | ${nom} | ${detail}`); };

async function ouvrir(b, appareil) {
  const ctx = await b.newContext(devices[appareil]);
  const db = donneesDeDepart(); const journal = await installer(ctx, db);
  const p = await ctx.newPage(); p.__errs = []; p.on('pageerror', e => p.__errs.push(e.message));
  await p.goto(URL_APP); await p.waitForTimeout(3000);
  await p.click('text=Tontine des Mamans'); await p.waitForTimeout(1200);
  return { ctx, p, db, journal };
}

(async () => {
  const b = await chromium.launch();
  for (const appareil of ['Pixel 5', 'iPhone 13']) {
    const tag = appareil === 'Pixel 5' ? 'android' : 'iphone';
    console.log(`\n===== ${appareil} =====`);

    // 1.8 Deja collecte = somme reellement versee (10 000 + acompte 4 000 + 15 000 = 29 000)
    let { ctx, p, db } = await ouvrir(b, appareil);
    const txt = await p.innerText('body');
    const m = txt.match(/Déjà collecté\s*\n?\s*([\d\s ]+FCFA)/);
    const val = m ? m[1].replace(/\s| /g, '') : '?';
    note(`[${tag}] 1.8 « Déjà collecté » compte les acomptes`, val === '29000FCFA', `affiché : ${m ? m[1].trim() : 'introuvable'} (attendu 29 000 FCFA)`);
    await p.screenshot({ path: `${DOSSIER}/${tag}-1.8-deja-collecte.png` });

    // 1.1 Modifier la tontine : champs pre-remplis + enregistrement sans rien effacer
    await p.click('button:has-text("Modifier")'); await p.waitForTimeout(600);
    const om = await p.inputValue('input[placeholder="Ex: 70123456"] >> nth=0').catch(() => '');
    note(`[${tag}] 1.1a La fenêtre « Modifier » affiche le n° Orange Money`, om === '70111111', `champ Orange Money : « ${om} »`);
    await p.screenshot({ path: `${DOSSIER}/${tag}-1.1-fenetre-modifier.png` });
    await p.click('button:has-text("Enregistrer")'); await p.waitForTimeout(1500);
    const g = db.groupes[0]; const corps = await p.innerText('body');
    const bloque = /Enregistrement\.\.\./.test(corps);
    note(`[${tag}] 1.1b « Enregistrer » ne reste pas bloqué`, !bloque && /Tontine modifiée/.test(corps), bloque ? 'bouton figé sur « Enregistrement... »' : 'message « Tontine modifiée ! » affiché');
    note(`[${tag}] 1.1c Rien n'est effacé (date, lien Wave, QR)`, g.date_echeance === '2027-01-05' && g.lien_wave === 'https://pay.wave.com/m/test' && g.qr_paiement_url === 'https://exemple.test/qr.jpg', `date=${g.date_echeance}, lien Wave=${g.lien_wave}, QR=${g.qr_paiement_url}`);
    await p.screenshot({ path: `${DOSSIER}/${tag}-1.1-apres-enregistrer.png` });
    await ctx.close();

    // 1.4 Marquer paye : Awa a deja verse 4 000 sur 10 000 -> on ne doit ajouter que 6 000
    ({ ctx, p, db } = await ouvrir(b, appareil));
    await p.click('button:has-text("Marquer paye ce cycle")'); await p.waitForTimeout(1200);
    const awa = () => db.membres.find(x => x.id === 'm1');
    const v1 = awa().versements; const txAjout = db.transactions.filter(t => t.membre_id === 'm1' && t.statut === 'paye');
    note(`[${tag}] 1.4a Cocher « payé » n'ajoute que ce qui manque`, v1 === 10000, `versé par Awa : ${v1} FCFA (attendu 10 000, pas 14 000)`);
    // decocher : la pastille verte "v" d'Awa
    const pastilles = p.locator('div:text-is("v")'); await pastilles.nth(1).click(); await p.waitForTimeout(1200);
    const v2 = awa().versements; const reste = db.transactions.filter(t => t.membre_id === 'm1' && t.statut === 'paye').length;
    note(`[${tag}] 1.4b Décocher annule bien le paiement`, v2 === 4000, `versé par Awa : ${v2} FCFA (attendu 4 000)`);
    note(`[${tag}] 1.4c Plus de faux « payé » dans l'historique`, reste === 0, `lignes « payé » restantes : ${reste} (ajoutées : ${txAjout.length})`);
    await p.screenshot({ path: `${DOSSIER}/${tag}-1.4-paye-annule.png` });
    await ctx.close();

    // 1.2 Retirer un membre : confirmation obligatoire ; si on refuse, rien n'est supprime
    ({ ctx, p, db } = await ouvrir(b, appareil));
    let message = null; p.once('dialog', async d => { message = d.message(); await d.dismiss(); });
    await p.locator('button:text-is("Retirer")').nth(1).click(); await p.waitForTimeout(1000);
    note(`[${tag}] 1.2a Une confirmation est demandée avant de retirer`, !!message, message ? `question posée : « ${message.replace(/\n+/g, ' ')} »` : 'aucune question, suppression directe');
    note(`[${tag}] 1.2b Si on répond « Annuler », personne n'est supprimé`, db.membres.length === 3, `${db.membres.length} membres encore présents`);
    await ctx.close();

    // 1.9 Retirer un evenement (Awa a "Bapteme le 12")
    ({ ctx, p, db } = await ouvrir(b, appareil));
    await p.click('button:has-text("Plus")'); await p.waitForTimeout(500);
    await p.locator('button:has-text("vénements"), button:has-text("venements")').first().click(); await p.waitForTimeout(600);
    await p.locator('button:text-is("Modifier")').last().click(); await p.waitForTimeout(600);
    await p.locator('button:text-is("Retirer")').last().click({timeout:5000}).catch(()=>{}); await p.waitForTimeout(1200);
    const ev = db.membres.find(x => x.id === 'm1').evenement;
    note(`[${tag}] 1.9 Le bouton « Retirer » efface l'événement`, ev === null, `événement d'Awa après clic : ${JSON.stringify(ev)}`);
    await p.screenshot({ path: `${DOSSIER}/${tag}-1.9-evenement.png` });
    await ctx.close();

    // 1.7 Onglet Rapport : montant perso de Binta (15 000 x 2 cycles = 30 000) et x/6 cycles
    ({ ctx, p, db } = await ouvrir(b, appareil));
    await p.click('button:has-text("Rapport")'); await p.waitForTimeout(800);
    const rap = await p.innerText('body');
    note(`[${tag}] 1.7 Rapport : bon nombre de cycles (sur 6)`, /2\/6 cycles/.test(rap) && !/2\/5 cycles/.test(rap), (rap.match(/\d+\/\d+ cycles/g) || []).join(', '));
    await p.screenshot({ path: `${DOSSIER}/${tag}-1.7-rapport.png`, fullPage: true });
    note(`[${tag}] Aucune erreur JavaScript`, p.__errs.length === 0, p.__errs.join(' ; ') || 'console propre');
    await ctx.close();
  }
  await b.close();
  const ok = resultats.filter(r => r.ok).length;
  console.log(`\nBILAN : ${ok}/${resultats.length} tests réussis`);
})();
