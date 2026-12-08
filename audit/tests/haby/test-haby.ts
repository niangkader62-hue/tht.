// Usage : deno run -A test-haby.ts <fichier index.ts a tester>
const src = await Deno.readTextFile(Deno.args[0]);
await Deno.writeTextFile("./copie.ts", src.replace('"npm:@supabase/supabase-js@2"', '"./faux-supabase.ts"'));
Deno.env.set("GEMINI_API_KEY", "cle-test");
let appelsGemini = 0; let derniereConsigne = "";
globalThis.fetch = (async (_u: string, o: any) => { appelsGemini++; derniereConsigne = JSON.parse(o.body).systemInstruction.parts[0].text; return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "Bonjour !" }] } }] })); }) as any;
let handler: any; (Deno as any).serve = (h: any) => { handler = h; };
await import("./copie.ts");
const appel = (jeton: string | null, system = "Tu es HABY") => handler(new Request("http://x", { method: "POST", headers: jeton ? { Authorization: "Bearer " + jeton } : {}, body: JSON.stringify({ system, messages: [{ role: "user", content: "Salut" }] }) }));
const ok = (nom: string, c: boolean, d: string) => console.log(`${c ? "✅ RÉUSSI" : "❌ ÉCHEC "} | ${nom} | ${d}`);

let r = await appel(null); let n0 = appelsGemini;
ok("Sans compte : HABY refuse", r.status === 401 && n0 === 0, `statut ${r.status}, appels à Google : ${n0}`);
r = await appel("cle-anon-publique"); 
ok("Avec la clé publique de l'app seulement : HABY refuse", r.status === 401 && appelsGemini === 0, `statut ${r.status}, appels à Google : ${appelsGemini}`);
r = await appel("jeton-valide");
ok("Personne connectée : HABY répond", r.status === 200 && (await r.json()).content[0].text === "Bonjour !", `statut ${r.status}`);
for (let i = 0; i < 20; i++) await appel("jeton-valide");
ok("Limite de 15 questions/jour respectée", appelsGemini === 15, `questions envoyées à Google : ${appelsGemini} sur 21 tentatives`);
