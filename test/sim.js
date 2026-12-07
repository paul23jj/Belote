// Simulation bot contre bot : vérifie la légalité, la conservation des points et l'absence de blocage.
const B = require('../engine.js');
const assert = require('assert');
let seed = Number(process.argv[2] || 1);
const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function runGame(cfg, levels) {
  const G = B.newGame(cfg);
  let guard = 0;
  B.startRound(G, rng);
  const stats = { rounds: 0, redeals: 0, made: 0, capots: 0 };
  while (G.phase !== 'gameEnd') {
    if (++guard > 20000) throw new Error('boucle infinie');
    if (G.phase === 'redeal') { stats.redeals++; G.roundNo--; B.startRound(G, rng); continue; }
    if (G.phase === 'roundEnd') { B.startRound(G, rng); continue; }
    const R = G.R;
    if (G.phase === 'bid') {
      const p = R.turn;
      G.cfg.level = levels[p % 2];
      B.applyBid(G, p, B.botBid(G, p, rng));
      continue;
    }
    if (R.pending) {
      const w = B.collectTrick(G);
      if (G.phase !== 'play') {
        const r = G.R.result;
        stats.rounds++; if (r.made) stats.made++; if (r.capot !== null) stats.capots++;
        const raw = G.R.won[0] + G.R.won[1];
        assert.strictEqual(raw, 162, 'total des points de cartes');
        assert.ok(r.add[0] >= 0 && r.add[1] >= 0);
      }
      continue;
    }
    const p = R.turn;
    G.cfg.level = levels[p % 2];
    const legal = B.legalCards(R.hands[p], R.trick, R.trump, p);
    const c = B.botPlay(G, p, rng);
    assert.ok(legal.includes(c), 'carte légale');
    B.playCard(G, p, c);
  }
  return { G, stats };
}

// tests unitaires des règles
const t = 'H';
assert.deepStrictEqual(B.legalCards(['7S', 'JH', '9H'], [{ p: 1, c: 'AH' }], t, 2).sort(), ['9H', 'JH'], 'monter à l\'atout');
assert.deepStrictEqual(B.legalCards(['7S', '8H'], [{ p: 1, c: 'AH' }], t, 2), ['8H'], 'fournir atout même plus petit');
assert.deepStrictEqual(B.legalCards(['7S', '8H', 'AD'], [{ p: 1, c: 'AC' }], t, 2), ['8H'], 'obligation de couper');
assert.deepStrictEqual(B.legalCards(['7S', '8H', 'AD'], [{ p: 1, c: 'KC' }, { p: 2, c: 'AC' }], t, 0).sort(), ['7S', '8H', 'AD'].sort(), 'partenaire maître');
assert.deepStrictEqual(B.legalCards(['7S', '8H', 'JH'], [{ p: 1, c: 'KC' }, { p: 2, c: '9H' }], t, 3), ['JH'], 'surcouper');
assert.deepStrictEqual(B.legalCards(['7S', '8H'], [{ p: 1, c: 'KC' }, { p: 2, c: '9H' }], t, 3), ['8H'], 'sous-couper');
assert.strictEqual(B.trickWinner([{ p: 0, c: 'AS' }, { p: 1, c: '7H' }, { p: 2, c: 'TS' }, { p: 3, c: 'JS' }], t), 1);
const an = B.findAnnounces(['7S', '8S', '9S', 'JC', 'JD', 'JH', 'JS', 'AC']);
assert.ok(an.some(a => a.kind === 'carre' && a.rank === 'J'), 'carré de valets');
assert.ok(an.some(a => a.kind === 'tierce'), 'tierce');
console.log('règles OK');

const N = Number(process.argv[3] || 30);
for (const mode of ['classique', 'coinche']) {
  for (const pair of (process.env.PAIRS ? JSON.parse(process.env.PAIRS) : [['moyen', 'moyen'], ['expert', 'moyen'], ['moyen', 'facile']])) {
    let wins = 0, agg = { rounds: 0, made: 0, capots: 0, redeals: 0 };
    const t0 = Date.now();
    for (let i = 0; i < N; i++) {
      const { G, stats } = runGame({ mode, target: 1000, annonces: true }, pair);
      if (G.winner === 0) wins++;
      for (const k in agg) agg[k] += stats[k];
    }
    console.log(mode.padEnd(9), pair.join(' vs ').padEnd(16), 'victoires équipe 1:', wins + '/' + N,
      '| contrats réussis', Math.round(100 * agg.made / agg.rounds) + '%', '| donnes', agg.rounds, '| redonnes', agg.redeals, '| capots', agg.capots,
      '|', ((Date.now() - t0) / 1000).toFixed(1) + 's');
  }
}
