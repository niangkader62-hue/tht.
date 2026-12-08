// Fausse base de donnees pour tester THT dans un navigateur SANS toucher a la vraie base.
// Toutes les requetes vers Supabase sont interceptees et servies depuis la memoire.
const REF = 'tgcltyibsorhotoiogeu';
const UID = '11111111-1111-1111-1111-111111111111';

function donneesDeDepart() {
  return {
    users: [{ id: UID, prenom: 'Aminata', telephone: '+22370000000', plan: 'premium', role: 'user', langue: 'fr', parrain_code: 'ABC12345' }],
    groupes: [{ id: 'g1', user_id: UID, owner_id: UID, nom: 'Tontine des Mamans', montant: 10000, frequence: 'Mensuel', couleur: '#E8B04B',
      cycle: 2, total_cycles: 6, date_echeance: '2027-01-05', caisse_sociale: 5000, montant_initial: 0,
      numero_orange_money: '70111111', numero_wave: '70222222', numero_moov_money: null,
      lien_wave: 'https://pay.wave.com/m/test', lien_orange: null, qr_paiement_url: 'https://exemple.test/qr.jpg', created_at: '2026-01-01T00:00:00Z' }],
    membres: [
      { id: 'm0', groupe_id: 'g1', user_id: UID, prenom: 'Aminata (moi)', tel: '+22370000000', paye: true, score: 80, versements: 10000, cycles_paies: 2, ordre: 0, montant_perso: null, dette: 0, evenement: null },
      { id: 'm1', groupe_id: 'g1', user_id: null, prenom: 'Awa', tel: '+22371111111', paye: false, score: 80, versements: 4000, cycles_paies: 1, ordre: 1, montant_perso: null, dette: 0, evenement: 'Bapteme le 12' },
      { id: 'm2', groupe_id: 'g1', user_id: null, prenom: 'Binta', tel: '+22372222222', paye: true, score: 85, versements: 15000, cycles_paies: 2, ordre: 2, montant_perso: 15000, dette: 0, evenement: null },
    ],
    transactions: [
      { id: 't1', groupe_id: 'g1', membre_id: 'm1', montant: 4000, cycle: 2, statut: 'partiel', photo_url: 'https://exemple.test/p.jpg', created_at: '2026-12-01T10:00:00Z' },
    ],
  };
}

function jwt() {
  const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  return b({ alg: 'HS256', typ: 'JWT' }) + '.' + b({ sub: UID, role: 'authenticated', exp: 4102444800, aud: 'authenticated' }) + '.signature';
}

function filtrer(rows, params) {
  let out = rows;
  for (const [k, v] of params) {
    if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k)) continue;
    const i = v.indexOf('.'); const op = v.slice(0, i); const val = decodeURIComponent(v.slice(i + 1));
    out = out.filter((r) => {
      const x = r[k];
      if (op === 'eq') return String(x) === val;
      if (op === 'neq') return String(x) !== val;
      if (op === 'is') return val === 'null' ? x == null : String(x) === val;
      if (op === 'in') return val.replace(/[()"]/g, '').split(',').includes(String(x));
      if (op === 'gt') return String(x) > val;
      if (op === 'gte') return String(x) >= val;
      if (op === 'lt') return String(x) < val;
      return true;
    });
  }
  const order = params.get('order');
  if (order) { const [c, dir] = order.split('.'); out = [...out].sort((a, b) => (String(a[c]) > String(b[c]) ? 1 : -1) * (dir === 'desc' ? -1 : 1)); }
  const limit = params.get('limit'); if (limit) out = out.slice(0, Number(limit));
  return out;
}

async function installer(context, db) {
  const journal = [];
  await context.addInitScript(([ref, tok, uid]) => {
    localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({ access_token: tok, refresh_token: 'r', token_type: 'bearer', expires_in: 360000, expires_at: 4102444800, user: { id: uid, aud: 'authenticated', role: 'authenticated', app_metadata: { provider: 'email' }, user_metadata: {} } }));
    localStorage.setItem('tht-intro-vue', '1');
  }, [REF, jwt(), UID]);
  await context.route(`https://${REF}.supabase.co/**`, async (route) => {
    const req = route.request(); const url = new URL(req.url()); const m = req.method();
    const json = (body, status = 200, headers = {}) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': 'content-range', ...headers }, body: JSON.stringify(body) });
    if (m === 'OPTIONS') return json({});
    if (url.pathname.startsWith('/auth/v1/user')) return json({ id: UID, aud: 'authenticated', role: 'authenticated', app_metadata: { provider: 'email' } });
    if (url.pathname.startsWith('/auth/')) return json({});
    if (url.pathname.startsWith('/realtime/')) return route.abort();
    if (url.pathname.startsWith('/functions/') || url.pathname.startsWith('/storage/')) return json({});
    if (url.pathname.startsWith('/rest/v1/rpc/')) return json(null);
    const table = url.pathname.replace('/rest/v1/', '');
    db[table] = db[table] || [];
    const p = url.searchParams; const single = (req.headers()['accept'] || '').includes('vnd.pgrst.object');
    const rep = (rows) => single ? (rows.length ? json(rows[0]) : json({ code: 'PGRST116', message: 'no rows' }, 406)) : json(rows, 200, { 'content-range': `0-${rows.length}/${rows.length}` });
    if (m === 'GET' || m === 'HEAD') return rep(filtrer(db[table], p));
    let body = {}; try { body = JSON.parse(req.postData() || '{}'); } catch {}
    if (m === 'POST') {
      const arr = (Array.isArray(body) ? body : [body]).map((r, i) => ({ id: `${table}-${Date.now()}-${i}`, created_at: new Date().toISOString(), ...r }));
      db[table].push(...arr); journal.push({ action: 'ajout', table, lignes: arr }); return rep(arr);
    }
    if (m === 'PATCH') {
      const rows = filtrer(db[table], p); rows.forEach((r) => Object.assign(r, body)); journal.push({ action: 'modif', table, ids: rows.map((r) => r.id), body }); return rep(rows);
    }
    if (m === 'DELETE') {
      const rows = filtrer(db[table], p); db[table] = db[table].filter((r) => !rows.includes(r)); journal.push({ action: 'suppression', table, ids: rows.map((r) => r.id) }); return rep(rows);
    }
    return json({});
  });
  return journal;
}

module.exports = { donneesDeDepart, installer };
