// Deux navigateurs jouent ensemble via l'interface, contre le serveur local.
const { chromium } = require('playwright');
const { server } = require('../server/server.js');
const out = process.argv[2] || '/tmp';
(async () => {
  await new Promise(r => server.listen(0, r));
  const url = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch();
  const errors = [];
  const mk = async (vp) => {
    const ctx = await browser.newContext({ viewport: vp });
    const p = await ctx.newPage();
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await p.addInitScript(() => localStorage.setItem('atoutlibre.cfg', JSON.stringify({ sound: false, speed: 'rapide' })));
    await p.goto(url); await p.waitForTimeout(400);
    return p;
  };
  const A = await mk({ width: 1280, height: 800 });
  await A.screenshot({ path: out + '/server-home.png' });
  await A.click('[data-h="create"]');
  await A.fill('#oName', 'Alice');
  await A.selectOption('#oTarget', '501');
  await A.click('[data-m="ocreate"]');
  await A.waitForSelector('#oLink');
  const link = await A.inputValue('#oLink');
  const B = await mk({ width: 390, height: 844 });
  await B.goto(link); await B.waitForSelector('#oName');
  await B.fill('#oName', 'Bob');
  await B.click('[data-m="ojoin"]');
  await A.waitForFunction(() => document.querySelector('#modal').textContent.includes('Bob'));
  await A.screenshot({ path: out + '/online-lobby.png' });
  await A.click('[data-m="start"]');
  let rounds = 0, plays = 0, shot = false;
  for (let i = 0; i < 3000 && rounds < 4; i++) {
    for (const P of [A, B]) {
      const nx = await P.$('[data-m="next"]');
      if (nx) { await nx.click(); if (P === A) rounds++; continue; }
      const pass = await P.$('#panel [data-act="pass"]');
      const take = await P.$('#panel [data-act="take"], #panel [data-act="bid"]:not([disabled])');
      if (take && Math.random() < 0.3) { await take.click(); continue; }
      if (pass) { await pass.click(); continue; }
      const card = await P.$('.hand.my .card.ok');
      if (card) { await card.click(); plays++; if (plays === 6 && !shot) { shot = true; await A.screenshot({ path: out + '/online-A.png' }); await B.screenshot({ path: out + '/online-B.png' }); } }
    }
    await A.waitForTimeout(80);
  }
  console.log('fin :', await A.evaluate(() => document.querySelector('#modal h2') ? document.querySelector('#modal h2').textContent : 'aucune fenêtre'), '| scores', await A.textContent('#s0'), '-', await A.textContent('#s1'));
  console.log('donnes en ligne terminées :', rounds, '| cartes jouées par les humains :', plays);
  console.log('erreurs :', errors.length ? errors : 'aucune');
  await browser.close(); process.exit(0);
})();
