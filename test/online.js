// Test du jeu en ligne : un serveur local, deux joueurs humains simulés et deux bots.
const assert = require('assert');
const WebSocket = require('ws');
const B = require('../engine.js');
const { server, rooms } = require('../server/server.js');

function client(port, name) {
  const ws = new WebSocket('ws://127.0.0.1:' + port);
  const c = { ws, name, msgs: [], G: null, room: null, rounds: 0, seenOther: false };
  ws.on('message', d => {
    const m = JSON.parse(d);
    if (m.t === 'room') c.room = m;
    if (m.t === 'joined') c.joined = m;
    if (m.t === 'error') c.error = m.msg;
    if (m.t === 'state') {
      c.G = m.G;
      // personne ne doit voir les cartes des autres
      for (let p = 1; p < 4; p++) if (m.G.R.hands[p].some(x => x !== 'XX')) c.seenOther = true;
      act(c);
    }
  });
  c.send = o => ws.send(JSON.stringify(o));
  return new Promise(r => ws.on('open', () => r(c)));
}
function act(c) {
  const G = c.G, R = G.R;
  if (G.phase === 'bid' && R.turn === 0) {
    const a = B.botBid(G, 0); // l'IA décide à partir de la vue du joueur
    setTimeout(() => c.send({ t: 'bid', act: a }), 5);
  } else if (G.phase === 'play' && R.turn === 0 && !R.pending) {
    const legal = B.legalCards(R.hands[0], R.trick, R.trump, 0);
    assert.ok(legal.length > 0);
    setTimeout(() => c.send({ t: 'play', card: legal[Math.floor(Math.random() * legal.length)] }), 5);
  } else if (G.phase === 'roundEnd' && c.lastNext !== G.roundNo) {
    c.lastNext = G.roundNo; c.rounds++;
    setTimeout(() => c.send({ t: 'next' }), 5);
  }
}
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  process.env.SPEED = 'rapide';
  await new Promise(r => server.listen(0, r));
  const port = server.address().port;
  const a = await client(port, 'Alice');
  a.send({ t: 'create', name: 'Alice<b>', cfg: { mode: 'coinche', target: 501, level: 'moyen', speed: 'rapide' } });
  await wait(100);
  assert.ok(a.joined && /^[A-Z]{4}$/.test(a.joined.code), 'table créée');
  assert.strictEqual(a.room.seats[0].name, 'Aliceb', 'pseudo nettoyé');
  const b = await client(port, 'Bob');
  b.send({ t: 'join', code: a.joined.code.toLowerCase(), name: 'Bob' });
  await wait(100);
  assert.strictEqual(b.room.me, 2, 'le deuxième joueur s’assoit en face');
  b.send({ t: 'sit', seat: 1 });
  await wait(100);
  assert.strictEqual(b.room.me, 1, 'changement de place');
  const x = await client(port, 'X');
  x.send({ t: 'join', code: 'ZZZZ', name: 'X' });
  await wait(100);
  assert.ok(x.error, 'code inconnu refusé');
  b.send({ t: 'start' }); // pas l'hôte : ignoré
  await wait(100);
  assert.ok(!b.G, 'seul l’hôte lance');
  a.send({ t: 'start' });
  // déconnexion puis reconnexion de Bob en cours de partie
  await wait(1500);
  b.ws.close();
  await wait(2500);
  const b2 = await client(port, 'Bob');
  b2.send({ t: 'join', code: a.joined.code, name: 'Bob', token: b.joined.token });
  await wait(300);
  assert.strictEqual(b2.room.me, 1, 'reprise de la même place');
  const t0 = Date.now();
  while (Date.now() - t0 < 240000 && !(a.G && a.G.phase === 'gameEnd')) await wait(200);
  assert.ok(a.G.phase === 'gameEnd', 'partie terminée');
  assert.ok(!a.seenOther && !b2.seenOther, 'mains adverses cachées');
  // les deux vues sont cohérentes : scores inversés pour l'équipe adverse
  assert.deepStrictEqual(a.G.scores, b2.G.scores.slice().reverse(), 'scores cohérents');
  console.log('en ligne OK : donnes jouées', a.rounds, '| scores', a.G.scores.join(' à '));
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
