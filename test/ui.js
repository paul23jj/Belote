// Joue des donnes complètes via l'interface et prend des captures.
const { chromium } = require('playwright');
const path = require('path');
const out = process.argv[2] || '/tmp';
(async () => {
  const browser = await chromium.launch();
  const errors = [];
  for (const mode of ['coinche', 'classique']) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    page.on('pageerror', e => errors.push(mode + ': ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(mode + ' console: ' + m.text()); });
    await page.addInitScript(m => { localStorage.setItem('atoutlibre.cfg', JSON.stringify({ mode: m, speed: 'rapide', level: 'expert', sound: false })); }, mode);
    await page.goto('file://' + path.resolve(__dirname, '../index.html'));
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${out}/${mode}-home.png` });
    await page.click('[data-h="play"]');
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}/${mode}-start.png` });
    let rounds = 0, shots = 0;
    for (let i = 0; i < 4000 && rounds < 3; i++) {
      const next = await page.$('[data-m="next"],[data-m="new"]');
      if (next) {
        if (rounds === 0) await page.screenshot({ path: `${out}/${mode}-result.png` });
        rounds++; await next.click(); continue;
      }
      const take = await page.$('#panel [data-act="take"]');
      const bid = await page.$('#panel [data-act="bid"]:not([disabled])');
      const pass = await page.$('#panel [data-act="pass"]');
      if (take && Math.random() < 0.5) { await take.click(); continue; }
      if (bid && Math.random() < 0.3) { await bid.click(); continue; }
      if (pass) { await pass.click(); continue; }
      const card = await page.$('.hand.my .card.ok');
      if (card) {
        if (!shots++) await page.screenshot({ path: `${out}/${mode}-play.png` });
        await card.click(); continue;
      }
      await page.waitForTimeout(150);
    }
    console.log(mode, 'donnes terminées:', rounds);
    await page.close();
  }
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  phone.on('pageerror', e => errors.push('phone: ' + e.message));
  await phone.addInitScript(() => { localStorage.setItem('atoutlibre.cfg', JSON.stringify({ mode: 'coinche', speed: 'rapide', sound: false })); });
  await phone.goto('file://' + path.resolve(__dirname, '../index.html'));
  await phone.waitForTimeout(400);
  await phone.screenshot({ path: `${out}/phone-home.png` });
  await phone.click('[data-h="play"]');
  for (let i = 0; i < 200; i++) {
    const card = await phone.$('.hand.my .card.ok');
    if (card) break;
    const pass = await phone.$('#panel [data-act="pass"]');
    if (pass && i > 0) { await phone.screenshot({ path: `${out}/phone-bid.png` }); await pass.click(); }
    await phone.waitForTimeout(200);
  }
  await phone.waitForTimeout(300);
  await phone.screenshot({ path: `${out}/phone-play.png` });
  console.log('erreurs:', errors.length ? errors : 'aucune');
  await browser.close();
})();
