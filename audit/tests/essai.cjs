const { chromium, devices } = require('playwright');
const { donneesDeDepart, installer } = require('./fausse-base.cjs');
(async()=>{
  const b=await chromium.launch(); const ctx=await b.newContext(devices['Pixel 5']);
  const db=donneesDeDepart(); const journal=await installer(ctx,db);
  const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto('http://localhost:4173/'); await p.waitForTimeout(3500);
  console.log((await p.innerText('body')).replace(/\n+/g,' | ').slice(0,500));
  await p.click('text=Tontine des Mamans'); await p.waitForTimeout(1500);
  console.log('---',(await p.innerText('body')).replace(/\n+/g,' | ').slice(0,900));
  await p.screenshot({path:'/tmp/claude-0/s/130326022574/scratchpad/essai.png'});
  console.log('ERRS',errs); await b.close();
})();
