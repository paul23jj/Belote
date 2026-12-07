/* Atout Libre — moteur de belote (règles, scores, bots). Fonctionne dans le navigateur et sous Node. */
(function (root) {
  'use strict';
  const SUITS = ['S', 'H', 'D', 'C'];
  const RANKS = ['7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
  const TRUMP_ORDER = ['7', '8', 'Q', 'K', 'T', 'A', '9', 'J'];
  const PLAIN_ORDER = ['7', '8', '9', 'J', 'Q', 'K', 'T', 'A'];
  const SEQ_ORDER = ['7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
  const TRUMP_PTS = { J: 20, 9: 14, A: 11, T: 10, K: 4, Q: 3, 8: 0, 7: 0 };
  const PLAIN_PTS = { A: 11, T: 10, K: 4, Q: 3, J: 2, 9: 0, 8: 0, 7: 0 };
  const ALL = [];
  for (const su of SUITS) for (const ra of RANKS) ALL.push(ra + su);
  const BID_VALUES = [80, 90, 100, 110, 120, 130, 140, 150, 160, 250];

  const rk = c => c[0];
  const st = c => c[1];
  const team = p => p % 2;
  const pts = (c, t) => (st(c) === t ? TRUMP_PTS[rk(c)] : PLAIN_PTS[rk(c)]);
  const ord = (c, t) => (st(c) === t ? TRUMP_ORDER : PLAIN_ORDER).indexOf(rk(c));
  function power(c, t, led) {
    if (st(c) === t) return 100 + TRUMP_ORDER.indexOf(rk(c));
    if (st(c) === led) return PLAIN_ORDER.indexOf(rk(c));
    return -1;
  }
  function shuffle(a, rng) {
    rng = rng || Math.random;
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const x = a[i]; a[i] = a[j]; a[j] = x;
    }
    return a;
  }
  function sortHand(h, t) {
    const order = t ? [t].concat(SUITS.filter(s => s !== t)) : SUITS;
    const alt = order.slice();
    // alterner rouges et noires quand c'est possible
    const red = s => s === 'H' || s === 'D';
    for (let i = 1; i < alt.length - 1; i++) {
      if (red(alt[i]) === red(alt[i - 1])) {
        const j = alt.findIndex((s, k) => k > i && red(s) !== red(alt[i - 1]));
        if (j > 0) { const x = alt[i]; alt[i] = alt[j]; alt[j] = x; }
      }
    }
    return h.sort((a, b) => alt.indexOf(st(a)) - alt.indexOf(st(b)) || ord(b, t) - ord(a, t));
  }
  function trickWinner(trick, t) {
    const led = st(trick[0].c);
    let best = trick[0];
    for (const x of trick) if (power(x.c, t, led) > power(best.c, t, led)) best = x;
    return best.p;
  }
  function legalCards(hand, trick, t, seat) {
    if (!trick.length) return hand.slice();
    const led = st(trick[0].c);
    const follow = hand.filter(c => st(c) === led);
    const trumps = hand.filter(c => st(c) === t);
    let top = -1;
    for (const x of trick) if (st(x.c) === t) top = Math.max(top, TRUMP_ORDER.indexOf(rk(x.c)));
    const over = trumps.filter(c => TRUMP_ORDER.indexOf(rk(c)) > top);
    if (led === t) {
      if (!trumps.length) return hand.slice();
      return over.length ? over : trumps;
    }
    if (follow.length) return follow;
    if (!trumps.length) return hand.slice();
    if (team(trickWinner(trick, t)) === team(seat)) return hand.slice(); // partenaire maître
    return over.length ? over : trumps; // couper, surcouper, sinon sous-couper
  }

  /* ---------- Annonces ---------- */
  const CARRE_PTS = { J: 200, 9: 150, A: 100, T: 100, K: 100, Q: 100 };
  function findAnnounces(hand) {
    const res = [];
    const used = new Set();
    for (const ra of ['J', '9', 'A', 'T', 'K', 'Q']) {
      const cs = hand.filter(c => rk(c) === ra);
      if (cs.length === 4) {
        res.push({ kind: 'carre', rank: ra, pts: CARRE_PTS[ra], cards: cs, top: SEQ_ORDER.indexOf(ra), suit: null });
        cs.forEach(c => used.add(c));
      }
    }
    for (const su of SUITS) {
      const idx = hand.filter(c => st(c) === su && !used.has(c)).map(c => SEQ_ORDER.indexOf(rk(c))).sort((a, b) => a - b);
      let i = 0;
      while (i < idx.length) {
        let j = i;
        while (j + 1 < idx.length && idx[j + 1] === idx[j] + 1) j++;
        const len = j - i + 1;
        if (len >= 3) {
          res.push({
            kind: len === 3 ? 'tierce' : len === 4 ? 'cinquante' : 'cent',
            pts: len === 3 ? 20 : len === 4 ? 50 : 100,
            cards: idx.slice(i, j + 1).map(k => SEQ_ORDER[k] + su),
            top: idx[j], suit: su
          });
        }
        i = j + 1;
      }
    }
    return res;
  }
  function annKey(a, t) {
    return a.pts * 1000 + (a.kind === 'carre' ? 500 : 0) + a.top * 10 + (a.suit === t ? 5 : 0);
  }

  /* ---------- Partie ---------- */
  function defaultCfg() {
    return { mode: 'coinche', target: 1000, level: 'moyen', annonces: true, sound: true, speed: 'normal' };
  }
  function newGame(cfg) {
    return { v: 1, cfg: Object.assign(defaultCfg(), cfg || {}), scores: [0, 0], dealer: 3, roundNo: 0, phase: 'idle', history: [], winner: null, R: null };
  }
  function startRound(G, rng) {
    G.roundNo++;
    G.dealer = (G.dealer + 1) % 4;
    const deck = shuffle(ALL.slice(), rng);
    const first = (G.dealer + 1) % 4;
    const R = {
      deck, hands: [[], [], [], []], first, turn: first, trump: null, taker: null, contract: null, mult: 1,
      trick: [], pending: false, tricks: 0, played: [], voids: [[], [], [], []], won: [0, 0], tricksWon: [0, 0],
      belote: null, beloteSaid: [], ann: [], annTeam: null, lastTrick: null, log: [], said: {}, der: null
    };
    const give = (p, n) => { for (let i = 0; i < n; i++) R.hands[p].push(R.deck.shift()); };
    const order = [0, 1, 2, 3].map(i => (first + i) % 4);
    if (G.cfg.mode === 'classique') {
      order.forEach(p => give(p, 3));
      order.forEach(p => give(p, 2));
      R.turned = R.deck.shift();
      R.bidRound = 1;
      R.passes = 0;
    } else {
      order.forEach(p => give(p, 3));
      order.forEach(p => give(p, 3));
      order.forEach(p => give(p, 2));
      R.best = null;
      R.passes = 0;
      R.surWait = false;
    }
    R.hands.forEach(h => sortHand(h, null));
    G.R = R;
    G.phase = 'bid';
    return G;
  }
  function say(R, p, text) { R.said[p] = text; R.log.push({ p, text }); }

  function bidOptions(G, seat) {
    const R = G.R;
    if (G.phase !== 'bid' || R.turn !== seat) return null;
    if (G.cfg.mode === 'classique') {
      if (R.bidRound === 1) return { mode: 'classique', round: 1, suits: [st(R.turned)] };
      return { mode: 'classique', round: 2, suits: SUITS.filter(s => s !== st(R.turned)) };
    }
    if (R.surWait) return { mode: 'coinche', values: [], canCoinche: false, canSur: true };
    const cur = R.best ? R.best.value : 70;
    return {
      mode: 'coinche',
      values: BID_VALUES.filter(v => v > cur),
      canCoinche: !!R.best && team(R.best.seat) !== team(seat) && R.mult === 1,
      canSur: false
    };
  }

  function applyBid(G, seat, a) {
    const R = G.R;
    if (G.phase !== 'bid' || R.turn !== seat) throw new Error('pas votre tour');
    if (G.cfg.mode === 'classique') {
      if (a.type === 'take') {
        const ok = R.bidRound === 1 ? a.suit === st(R.turned) : a.suit !== st(R.turned);
        if (!ok) throw new Error('atout invalide');
        say(R, seat, 'Prend');
        R.trump = a.suit; R.taker = seat;
        R.hands[seat].push(R.turned);
        const order = [0, 1, 2, 3].map(i => (R.first + i) % 4);
        order.forEach(p => { const n = p === seat ? 2 : 3; for (let i = 0; i < n; i++) R.hands[p].push(R.deck.shift()); });
        beginPlay(G);
        return;
      }
      say(R, seat, 'Passe');
      R.passes++;
      R.turn = (seat + 1) % 4;
      if (R.passes === 4) {
        if (R.bidRound === 1) { R.bidRound = 2; R.passes = 0; R.turn = R.first; }
        else G.phase = 'redeal';
      }
      return;
    }
    // coinche
    if (R.surWait) {
      if (a.type === 'surcoinche') { R.mult = 4; say(R, seat, 'Surcoinche !'); }
      else say(R, seat, 'Passe');
      endBidding(G);
      return;
    }
    if (a.type === 'bid') {
      const cur = R.best ? R.best.value : 70;
      if (!(BID_VALUES.includes(a.value) && a.value > cur && SUITS.includes(a.suit))) throw new Error('enchère invalide');
      R.best = { value: a.value, suit: a.suit, seat };
      R.passes = 0;
      say(R, seat, (a.value === 250 ? 'Capot' : a.value) + ' ' + a.suit);
      R.turn = (seat + 1) % 4;
      return;
    }
    if (a.type === 'coinche') {
      if (!R.best || team(R.best.seat) === team(seat) || R.mult !== 1) throw new Error('coinche impossible');
      R.mult = 2;
      say(R, seat, 'Coinche !');
      R.surWait = true;
      R.turn = R.best.seat;
      return;
    }
    say(R, seat, 'Passe');
    R.passes++;
    R.turn = (seat + 1) % 4;
    if (!R.best && R.passes === 4) G.phase = 'redeal';
    else if (R.best && R.passes === 3) endBidding(G);
  }
  function endBidding(G) {
    const R = G.R;
    R.surWait = false;
    R.trump = R.best.suit; R.taker = R.best.seat; R.contract = R.best.value;
    beginPlay(G);
  }
  function beginPlay(G) {
    const R = G.R;
    const t = R.trump;
    R.hands.forEach(h => sortHand(h, t));
    R.belote = null;
    for (let p = 0; p < 4; p++) if (R.hands[p].includes('K' + t) && R.hands[p].includes('Q' + t)) R.belote = p;
    R.ann = [];
    R.annTeam = null;
    if (G.cfg.annonces) {
      let best = null;
      for (let i = 0; i < 4; i++) {
        const p = (R.first + i) % 4;
        for (const a of findAnnounces(R.hands[p])) {
          R.ann.push(Object.assign({ p }, a));
          const k = annKey(a, t);
          if (!best || k > best.k) best = { k, p };
        }
      }
      if (best) R.annTeam = team(best.p);
    }
    R.turn = R.first;
    R.said = {};
    G.phase = 'play';
  }

  function playCard(G, seat, card) {
    const R = G.R;
    if (G.phase !== 'play' || R.pending || R.turn !== seat) throw new Error('pas votre tour');
    const legal = legalCards(R.hands[seat], R.trick, R.trump, seat);
    if (!legal.includes(card)) throw new Error('carte interdite');
    const t = R.trump;
    if (R.trick.length) {
      const led = st(R.trick[0].c);
      if (st(card) !== led) {
        if (!R.voids[seat].includes(led)) R.voids[seat].push(led);
        const partnerMaster = team(trickWinner(R.trick, t)) === team(seat);
        if (led !== t && st(card) !== t && !partnerMaster && !R.voids[seat].includes(t)) R.voids[seat].push(t);
      }
    }
    R.hands[seat].splice(R.hands[seat].indexOf(card), 1);
    R.trick.push({ p: seat, c: card });
    R.played.push(card);
    if (R.belote === seat && (card === 'K' + t || card === 'Q' + t)) {
      const txt = R.beloteSaid.length ? 'Rebelote !' : 'Belote !';
      R.beloteSaid.push(card);
      say(R, seat, txt);
    }
    if (R.trick.length === 4) { R.pending = true; R.turn = null; }
    else R.turn = (seat + 1) % 4;
  }
  function collectTrick(G) {
    const R = G.R;
    const t = R.trump;
    const w = trickWinner(R.trick, t);
    let p = R.trick.reduce((s, x) => s + pts(x.c, t), 0);
    R.tricks++;
    if (R.tricks === 8) { p += 10; R.der = team(w); }
    R.won[team(w)] += p;
    R.tricksWon[team(w)]++;
    R.lastTrick = { trick: R.trick, winner: w, pts: p };
    R.trick = [];
    R.pending = false;
    R.said = {};
    if (R.tricks === 8) { endRound(G); return w; }
    R.turn = w;
    return w;
  }

  function scoreRound(G) {
    const R = G.R;
    const T = team(R.taker), D = 1 - T;
    const capot = R.tricksWon[0] === 8 ? 0 : R.tricksWon[1] === 8 ? 1 : null;
    const cards = R.won.slice();
    if (capot !== null) { cards[capot] = 250; cards[1 - capot] = 0; }
    const ann = [0, 0];
    if (R.annTeam !== null) for (const a of R.ann) if (team(a.p) === R.annTeam) ann[R.annTeam] += a.pts;
    const bel = [0, 0];
    if (R.belote !== null) bel[team(R.belote)] = 20;
    const tot = [0, 1].map(i => cards[i] + ann[i] + bel[i]);
    const add = [0, 0];
    let made, note;
    if (G.cfg.mode === 'classique') {
      made = tot[T] > tot[D];
      if (made) { add[T] = tot[T]; add[D] = tot[D]; note = capot === T ? 'Capot !' : 'Contrat rempli'; }
      else {
        add[D] = (capot === D ? 250 : 162) + ann[0] + ann[1] + bel[D];
        add[T] = bel[T];
        note = tot[T] === tot[D] ? 'Litige : le preneur est dedans' : 'Dedans !';
      }
    } else {
      const V = R.contract, m = R.mult;
      made = V === 250 ? capot === T : (cards[T] + ann[T] + bel[T] >= V && tot[T] > tot[D]);
      if (made) {
        if (m === 1) { add[T] = V + cards[T] + ann[T] + bel[T]; add[D] = cards[D] + ann[D] + bel[D]; }
        else { add[T] = V * m + 160 + ann[T] + bel[T]; add[D] = bel[D]; }
        note = V === 250 ? 'Capot réussi !' : 'Contrat rempli';
      } else {
        add[D] = 160 + V * m + ann[0] + ann[1] + bel[D];
        add[T] = bel[T];
        note = 'Chuté !';
      }
    }
    return { T, made, capot, cards, ann, bel, tot, add, note, contract: R.contract, mult: R.mult, trump: R.trump, taker: R.taker };
  }
  function endRound(G) {
    const res = scoreRound(G);
    G.scores[0] += res.add[0];
    G.scores[1] += res.add[1];
    G.R.result = res;
    G.history.push({ n: G.roundNo, add: res.add, made: res.made, taker: res.taker, trump: res.trump, contract: res.contract });
    const tgt = G.cfg.target;
    if ((G.scores[0] >= tgt || G.scores[1] >= tgt) && G.scores[0] !== G.scores[1]) {
      G.phase = 'gameEnd';
      G.winner = G.scores[0] > G.scores[1] ? 0 : 1;
    } else G.phase = 'roundEnd';
  }

  /* ---------- Bots : enchères ---------- */
  function strength(hand, suit) {
    let sc = 0;
    const tr = hand.filter(c => st(c) === suit);
    const has = x => tr.some(c => rk(c) === x);
    if (has('J')) sc += 4;
    if (has('9')) sc += (has('J') || tr.length >= 3) ? 3 : 2;
    if (has('A')) sc += 2;
    if (has('T')) sc += 1.5;
    sc += tr.filter(c => '78QK'.includes(rk(c))).length;
    if (tr.length >= 4) sc += 1;
    if (tr.length >= 5) sc += 1;
    for (const su of SUITS) {
      if (su === suit) continue;
      const cs = hand.filter(c => st(c) === su);
      const a = cs.some(c => rk(c) === 'A');
      if (a) sc += 2;
      if (cs.some(c => rk(c) === 'T')) sc += a ? 1.5 : (cs.length >= 3 ? 0.5 : 0);
      if (!cs.length && tr.length >= 3) sc += 0.7;
    }
    return sc;
  }
  const LVL = { facile: { cls: 7.5, noise: 2 }, moyen: { cls: 6.5, noise: 0.6 }, expert: { cls: 6.5, noise: 0 }, ancien: { cls: 6.5, noise: 0.6 } };
  function botBid(G, seat, rng) {
    const lv = G.cfg.level;
    if (MC[lv]) return mcBid(G, seat, rng || Math.random, MC[lv]);
    return heuristicBid(G, seat, rng);
  }
  function heuristicBid(G, seat, rng) {
    rng = rng || Math.random;
    const R = G.R;
    const L = LVL[G.cfg.level] || LVL.moyen;
    const h = R.hands[seat];
    const noise = () => (rng() - 0.5) * L.noise;
    if (G.cfg.mode === 'classique') {
      const full = h.concat([R.turned]);
      const trumpsOk = s => { const tr = full.filter(c => st(c) === s); return tr.some(c => rk(c) === 'J') || (tr.some(c => rk(c) === '9') && tr.length >= 3) || tr.length >= 4; };
      if (R.bidRound === 1) {
        const s = st(R.turned);
        if (trumpsOk(s) && strength(full, s) + noise() >= L.cls) return { type: 'take', suit: s };
        return { type: 'pass' };
      }
      let best = null;
      for (const s of SUITS) {
        if (s === st(R.turned) || !trumpsOk(s)) continue;
        const v = strength(full, s);
        if (!best || v > best.v) best = { s, v };
      }
      if (best && best.v + noise() >= L.cls + 0.5) return { type: 'take', suit: best.s };
      return { type: 'pass' };
    }
    const opt = bidOptions(G, seat);
    if (R.surWait) {
      const v = 40 + 5 * strength(h, R.best.suit);
      return (G.cfg.level === 'expert' && v >= R.best.value + 30) ? { type: 'surcoinche' } : { type: 'pass' };
    }
    const cur = R.best ? R.best.value : 70;
    const round10 = v => Math.floor(v / 10) * 10;
    let mine = null;
    for (const s of SUITS) {
      const v = 40 + 5 * (strength(h, s) + noise());
      if (!mine || v > mine.v) mine = { s, v };
    }
    if (R.best && team(R.best.seat) === team(seat) && R.best.seat !== seat) {
      // soutien du partenaire
      const X = R.best.suit;
      let sup = 0;
      for (const su of SUITS) if (su !== X && h.includes('A' + su)) sup += 10;
      if (h.includes('J' + X)) sup += 20;
      if (h.includes('9' + X)) sup += 10;
      const v = Math.min(160, round10(R.best.value + sup * 0.8));
      if (v > cur && v >= cur + 10 && sup >= 20) return { type: 'bid', value: v, suit: X };
      if (mine.s !== X && round10(mine.v) > cur + 20 && round10(mine.v) >= 100) return { type: 'bid', value: Math.min(160, round10(mine.v)), suit: mine.s };
      return { type: 'pass' };
    }
    if (R.best && team(R.best.seat) !== team(seat) && opt.canCoinche && G.cfg.level !== 'facile') {
      const X = R.best.suit;
      let d = 0;
      if (h.includes('J' + X)) d += 3;
      if (h.includes('9' + X)) d += 2;
      if (h.includes('A' + X)) d += 1;
      if (h.filter(c => st(c) === X).length >= 3) d += 2;
      for (const su of SUITS) if (su !== X && h.includes('A' + su)) d += 1;
      if (R.best.value >= 110 && d >= 6) return { type: 'coinche' };
      if (R.best.value >= 90 && d >= 8) return { type: 'coinche' };
    }
    const v = Math.min(160, round10(mine.v));
    if (v >= 80 && v > cur) return { type: 'bid', value: v, suit: mine.s };
    return { type: 'pass' };
  }

  /* ---------- Bots : enchères par simulation ---------- */
  // Le bot distribue au hasard les cartes qu'il ne voit pas (en tenant compte des enchères déjà faites),
  // joue la donne jusqu'au bout, et annonce le plus haut contrat qu'il réussit assez souvent.
  const MC = { moyen: { n: 32, margin: 0, cmargin: -15, raise: 15, coin: 0.72, sur: 0.92 }, expert: { n: 64, margin: 0, cmargin: -15, raise: 10, coin: 0.66, sur: 0.85 } };
  function rollout(hands, trump, taker, leader) {
    const R = { hands: hands.map(h => h.slice()), trick: [], played: [], voids: [[], [], [], []], trump, taker, tricks: 0, won: [0, 0], tw: [0, 0] };
    let p = leader;
    for (;;) {
      const known = new Set(R.played.concat(R.hands[p]));
      const c = mediumPlay(R, p, ALL.filter(x => !known.has(x)));
      if (R.trick.length) {
        const led = st(R.trick[0].c);
        if (st(c) !== led && !R.voids[p].includes(led)) R.voids[p].push(led);
      }
      R.hands[p].splice(R.hands[p].indexOf(c), 1);
      R.trick.push({ p, c });
      R.played.push(c);
      if (R.trick.length === 4) {
        const w = trickWinner(R.trick, trump);
        let sc = R.trick.reduce((a, x) => a + pts(x.c, trump), 0);
        R.tricks++;
        if (R.tricks === 8) sc += 10;
        R.won[team(w)] += sc;
        R.tw[team(w)]++;
        R.trick = [];
        if (R.tricks === 8) break;
        p = w;
      } else p = (p + 1) % 4;
    }
    return R;
  }
  function bidConstraints(G, seat) {
    const c = {};
    for (const l of G.R.log) {
      const m = /^(\d+|Capot) ([SHDC])$/.exec(l.text);
      if (m && l.p !== seat) c[l.p] = { suit: m[2], v: m[1] === 'Capot' ? 250 : +m[1] };
    }
    return c;
  }
  function sampleDeal(G, seat, taker, rng, cons) {
    const R = G.R;
    const mine = R.hands[seat];
    const classic = G.cfg.mode === 'classique';
    const pool = ALL.filter(c => !mine.includes(c) && !(classic && c === R.turned));
    let hands = null;
    for (let tries = 0; tries < 30; tries++) {
      shuffle(pool, rng);
      hands = [[], [], [], []];
      hands[seat] = mine.slice();
      if (classic) hands[taker].push(R.turned);
      let k = 0;
      for (let p = 0; p < 4; p++) while (hands[p].length < 8) hands[p].push(pool[k++]);
      let ok = true;
      for (const p in cons) {
        const need = Math.min(14, Math.max(5, (cons[p].v - 40) / 5 - 4));
        if (strength(hands[p], cons[p].suit) < need) { ok = false; break; }
      }
      if (ok) break;
    }
    return hands;
  }
  function evalContract(G, seat, taker, trump, n, rng) {
    const cons = G.cfg.mode === 'coinche' ? bidConstraints(G, seat) : {};
    const T = team(taker), D = 1 - T;
    const out = [];
    for (let i = 0; i < n; i++) {
      const hands = sampleDeal(G, seat, taker, rng, cons);
      const r = rollout(hands, trump, taker, G.R.first);
      const cards = r.won.slice();
      if (r.tw[T] === 8) { cards[T] = 250; cards[D] = 0; }
      if (r.tw[D] === 8) { cards[D] = 250; cards[T] = 0; }
      const bel = [0, 0], ann = [0, 0];
      for (let p = 0; p < 4; p++) if (hands[p].includes('K' + trump) && hands[p].includes('Q' + trump)) bel[team(p)] = 20;
      if (G.cfg.annonces) {
        let best = null;
        const all = [];
        for (let k = 0; k < 4; k++) {
          const p = (G.R.first + k) % 4;
          for (const a of findAnnounces(hands[p])) { all.push({ p, a }); const key = annKey(a, trump); if (!best || key > best.k) best = { k: key, p }; }
        }
        if (best) for (const x of all) if (team(x.p) === team(best.p)) ann[team(x.p)] += x.a.pts;
      }
      out.push({ mine: cards[T] + ann[T] + bel[T], tot: [0, 1].map(t => cards[t] + ann[t] + bel[t]), cards, ann, bel, capot: r.tw[T] === 8, T, D });
    }
    return out;
  }
  function madeRate(samples, v, classic) {
    let ok = 0;
    for (const s of samples) {
      const made = classic ? s.tot[s.T] > s.tot[s.D] : v === 250 ? s.capot : (s.mine >= v && s.tot[s.T] > s.tot[s.D]);
      if (made) ok++;
    }
    return ok / samples.length;
  }
  // Écart de score moyen (équipe du preneur moins défense) si l'on joue ce contrat
  function expected(samples, v, classic) {
    let sum = 0;
    for (const s of samples) {
      const T = s.T, D = s.D;
      const made = classic ? s.tot[T] > s.tot[D] : v === 250 ? s.capot : (s.mine >= v && s.tot[T] > s.tot[D]);
      if (classic) sum += made ? s.tot[T] - s.tot[D] : -(162 + s.ann[0] + s.ann[1] + s.bel[D]) + s.bel[T];
      else sum += made ? v + s.mine - s.tot[D] : -(160 + v + s.ann[0] + s.ann[1] + s.bel[D]) + s.bel[T];
    }
    return sum / samples.length;
  }
  function bestBid(samples, above) {
    let best = null;
    for (const v of BID_VALUES) {
      if (v <= above) continue;
      const e = expected(samples, v, false);
      if (!best || e > best.e) best = { v, e };
    }
    return best;
  }
  function mcBid(G, seat, rng, P) {
    const R = G.R;
    if (G.cfg.mode === 'classique') {
      const turnedSuit = st(R.turned);
      if (R.bidRound === 1) {
        const e = expected(evalContract(G, seat, seat, turnedSuit, P.n, rng), 0, true);
        return e > P.cmargin ? { type: 'take', suit: turnedSuit } : { type: 'pass' };
      }
      let best = null;
      for (const s of SUITS) {
        if (s === turnedSuit || R.hands[seat].filter(c => st(c) === s).length < 2) continue;
        const e = expected(evalContract(G, seat, seat, s, P.n, rng), 0, true);
        if (!best || e > best.e) best = { s, e };
      }
      return best && best.e > P.cmargin ? { type: 'take', suit: best.s } : { type: 'pass' };
    }
    if (R.surWait) {
      const rate = madeRate(evalContract(G, seat, seat, R.best.suit, P.n, rng), R.best.value, false);
      return rate >= P.sur ? { type: 'surcoinche' } : { type: 'pass' };
    }
    const cur = R.best ? R.best.value : 70;
    const partnerHolds = R.best && team(R.best.seat) === team(seat);
    let mine = null;
    for (const s of SUITS) {
      const tr = R.hands[seat].filter(c => st(c) === s);
      if (tr.length < 2 && !(partnerHolds && R.best.suit === s)) continue;
      const b = bestBid(evalContract(G, seat, seat, s, P.n, rng), Math.max(cur, 70));
      if (b && (!mine || b.e > mine.e)) mine = { s, v: b.v, e: b.e };
    }
    if (partnerHolds) {
      const keep = expected(evalContract(G, seat, R.best.seat, R.best.suit, P.n, rng), R.best.value, false);
      if (mine && mine.e > Math.max(keep, 0) + P.raise) return { type: 'bid', value: mine.v, suit: mine.s };
      return { type: 'pass' };
    }
    if (mine && mine.e > P.margin) return { type: 'bid', value: mine.v, suit: mine.s };
    if (R.best && R.mult === 1) {
      const fail = 1 - madeRate(evalContract(G, seat, R.best.seat, R.best.suit, P.n, rng), R.best.value, false);
      if (fail >= P.coin) return { type: 'coinche' };
    }
    return { type: 'pass' };
  }

  /* ---------- Bots : jeu de la carte ---------- */
  function unseenFor(R, seat) {
    const known = new Set(R.played.concat(R.hands[seat]));
    return ALL.filter(c => !known.has(c));
  }
  function mediumPlay(R, seat, unseen) {
    const t = R.trump;
    const hand = R.hands[seat];
    const legal = legalCards(hand, R.trick, t, seat);
    if (legal.length === 1) return legal[0];
    unseen = unseen || unseenFor(R, seat);
    const my = team(seat);
    const attack = team(R.taker) === my;
    const isMaster = c => { const i = ord(c, t); return !unseen.some(u => st(u) === st(c) && ord(u, t) > i); };
    const trumpsOut = unseen.some(u => st(u) === t);
    const minBy = (a, f) => a.reduce((b, x) => (f(x) < f(b) ? x : b));
    const maxBy = (a, f) => a.reduce((b, x) => (f(x) > f(b) ? x : b));
    const cheap = c => pts(c, t) + (st(c) === t ? 15 + ord(c, t) : 0) + (isMaster(c) ? 12 : 0) + ord(c, t) * 0.1;

    if (!R.trick.length) {
      const myTr = legal.filter(c => st(c) === t);
      if (attack && myTr.length && trumpsOut) {
        const m = myTr.find(isMaster);
        if (m) return m;
        if (seat === R.taker && myTr.length >= 3) return minBy(myTr, c => ord(c, t));
      }
      const side = legal.filter(c => st(c) !== t);
      const masters = side.filter(isMaster);
      if (masters.length) return maxBy(masters, c => pts(c, t));
      const pool = side.length ? side : legal;
      const safe = pool.filter(c => !(hand.includes('T' + st(c)) && !R.played.includes('A' + st(c)) && !hand.includes('A' + st(c))));
      const p2 = safe.length ? safe : pool;
      // jouer dans la couleur où le partenaire a coupé ? on reste simple : petite carte de la couleur la plus longue
      const len = s => hand.filter(c => st(c) === s).length;
      return minBy(p2, c => pts(c, t) * 2 - len(st(c)) + ord(c, t) * 0.1);
    }

    const led = st(R.trick[0].c);
    const wSeat = trickWinner(R.trick, t);
    const wCard = R.trick.find(x => x.p === wSeat).c;
    const last = R.trick.length === 3;
    const trickPts = R.trick.reduce((s, x) => s + pts(x.c, t), 0);
    const beats = c => power(c, t, led) > power(wCard, t, led);
    if (team(wSeat) === my) {
      const nextOpp = (seat + 1) % 4;
      const safe = last || (isMaster(wCard) && (st(wCard) === t || !R.voids[nextOpp].includes(led) || !trumpsOut));
      if (safe) {
        const side = legal.filter(c => st(c) !== t);
        if (side.length) return maxBy(side, c => pts(c, t) - (rk(c) === 'A' && isMaster(c) && st(c) !== led ? 8 : 0));
      }
      return minBy(legal, cheap);
    }
    const winners = legal.filter(beats);
    if (winners.length) {
      const side = winners.filter(c => st(c) !== t);
      if (last) {
        if (side.length) return maxBy(side, c => pts(c, t));
        if (trickPts >= 4 || attack) return minBy(winners, c => ord(c, t));
        return minBy(legal, cheap);
      }
      const nextOpp = (seat + 1) % 4;
      const mw = winners.filter(c => isMaster(c) && (st(c) === t || !R.voids[nextOpp].includes(led) || !trumpsOut));
      if (mw.length) {
        const ms = mw.filter(c => st(c) !== t);
        return ms.length ? maxBy(ms, c => pts(c, t)) : minBy(mw, c => ord(c, t));
      }
      if (trickPts >= 10 || (attack && trickPts > 0)) {
        const tw = winners.filter(c => st(c) === t);
        if (tw.length) return minBy(tw, c => ord(c, t));
      }
      return minBy(legal, cheap);
    }
    return minBy(legal, cheap);
  }

  // Échantillonnage des mains cachées compatible avec les défausses observées
  function sampleHands(R, seat, rng) {
    const unseen = unseenFor(R, seat);
    const fixed = {};
    if (R.turned && R.taker !== seat && !R.played.includes(R.turned) && R.hands[R.taker].includes(R.turned)) fixed[R.turned] = R.taker;
    for (let attempt = 0; attempt < 40; attempt++) {
      const hands = R.hands.map((h, p) => (p === seat ? h.slice() : []));
      const room = R.hands.map((h, p) => (p === seat ? 0 : h.length));
      let ok = true;
      for (const c in fixed) { hands[fixed[c]].push(c); room[fixed[c]]--; }
      const pool = shuffle(unseen.filter(c => !(c in fixed)), rng);
      // placer d'abord les cartes les plus contraintes
      pool.sort((a, b) => elig(a).length - elig(b).length);
      function elig(c) { return [0, 1, 2, 3].filter(p => p !== seat && room[p] > 0 && !R.voids[p].includes(st(c))); }
      for (const c of pool) {
        const e = elig(c);
        if (!e.length) { ok = attempt >= 39; if (!ok) break; const any = [0, 1, 2, 3].filter(p => p !== seat && room[p] > 0); e.push(any[0]); }
        let tot = e.reduce((s, p) => s + room[p], 0), x = rng() * tot, pick = e[0];
        for (const p of e) { x -= room[p]; if (x < 0) { pick = p; break; } }
        hands[pick].push(c); room[pick]--;
      }
      if (ok) return hands;
    }
    return null;
  }
  function simulate(R0, seat, first, hands, rng) {
    const R = {
      hands: hands.map(h => h.slice()), trick: R0.trick.slice(), played: R0.played.slice(),
      voids: R0.voids.map(v => v.slice()), trump: R0.trump, taker: R0.taker, tricks: R0.tricks, won: [0, 0]
    };
    const t = R.trump;
    const play = (p, c) => {
      R.hands[p].splice(R.hands[p].indexOf(c), 1);
      R.trick.push({ p, c }); R.played.push(c);
    };
    let p = seat;
    play(p, first);
    for (;;) {
      if (R.trick.length === 4) {
        const w = trickWinner(R.trick, t);
        let s = R.trick.reduce((a, x) => a + pts(x.c, t), 0);
        R.tricks++;
        if (R.tricks === 8) s += 10;
        R.won[team(w)] += s;
        R.trick = [];
        if (R.tricks === 8) break;
        p = w;
      } else p = (p + 1) % 4;
      const known = new Set(R.played.concat(R.hands[p]));
      play(p, mediumPlay(R, p, ALL.filter(c => !known.has(c))));
    }
    return R.won[team(seat)] - R.won[1 - team(seat)];
  }
  function expertPlay(R, seat, rng, samples) {
    rng = rng || Math.random;
    const legal = legalCards(R.hands[seat], R.trick, R.trump, seat);
    if (legal.length === 1) return legal[0];
    const score = legal.map(() => 0);
    const n = samples || 28;
    for (let i = 0; i < n; i++) {
      const hands = sampleHands(R, seat, rng);
      if (!hands) continue;
      legal.forEach((c, k) => { score[k] += simulate(R, seat, c, hands, rng); });
    }
    let bi = 0;
    for (let k = 1; k < legal.length; k++) if (score[k] > score[bi]) bi = k;
    return legal[bi];
  }
  function botPlay(G, seat, rng) {
    rng = rng || Math.random;
    const R = G.R;
    const lvl = G.cfg.level;
    if (lvl === 'facile' && rng() < 0.4) {
      const legal = legalCards(R.hands[seat], R.trick, R.trump, seat);
      return legal[Math.floor(rng() * legal.length)];
    }
    if (lvl === 'expert') return expertPlay(R, seat, rng);
    return mediumPlay(R, seat);
  }

  const api = {
    SUITS, RANKS, ALL, BID_VALUES, pts, power, team, rk, st, shuffle, sortHand, trickWinner, legalCards, findAnnounces,
    defaultCfg, newGame, startRound, bidOptions, applyBid, playCard, collectTrick, scoreRound,
    botBid, botPlay, mediumPlay, expertPlay, strength
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Belote = api;
})(typeof window !== 'undefined' ? window : this);
