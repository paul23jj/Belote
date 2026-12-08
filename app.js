/* Atout Libre — interface */
{
  const B = window.Belote;
  // Symboles dessinés : pique en feuille pointue, trèfle en trois boules bien séparées
  const SUIT_PATH = {
    S: 'M50 3C38 20 8 38 8 61c0 17 15 27 30 20 4-2 7-5 9-8-1 11-6 18-15 23h36c-9-5-14-12-15-23 2 3 5 6 9 8 15 7 30-3 30-20C92 38 62 20 50 3Z',
    H: 'M50 94C34 78 6 58 6 33 6 17 18 6 32 6c8 0 14 4 18 11 4-7 10-11 18-11 14 0 26 11 26 27 0 25-28 45-44 61Z',
    D: 'M50 2 88 50 50 98 12 50Z',
    C: 'M50 5a21 21 0 0 1 17 33 21 21 0 1 1-12 34c1 9 5 16 13 21H32c8-5 12-12 13-21a21 21 0 1 1-12-34A21 21 0 0 1 50 5Z'
  };
  const SY = {};
  for (const k in SUIT_PATH) SY[k] = `<svg class="su" viewBox="0 0 100 100" aria-hidden="true"><path d="${SUIT_PATH[k]}"/></svg>`;
  const SN = { S: 'pique', H: 'cœur', D: 'carreau', C: 'trèfle' };
  const RL = { 7: '7', 8: '8', 9: '9', T: '10', J: 'V', Q: 'D', K: 'R', A: 'A' };
  const LOCAL_NAMES = ['Vous', 'Hugo', 'Léa', 'Malik'];
  let NAMES = LOCAL_NAMES.slice();
  const ROLE = ['', 'adversaire', 'partenaire', 'adversaire'];
  const AVC = ['#9fe0b6', '#f3a7a7', '#9fe0b6', '#f3a7a7'];
  const FROM = { 0: ['0px', '240px'], 1: ['280px', '0px'], 2: ['0px', '-240px'], 3: ['-280px', '0px'] };
  const DELAY = { lent: 1150, normal: 750, rapide: 380 };
  const CARRE = { J: 'valets', 9: 'neuf', A: 'as', T: 'dix', K: 'rois', Q: 'dames' };
  const isRed = s => s === 'H' || s === 'D';
  const $ = id => document.getElementById(id);
  const esc = v => String(v).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* stockage indisponible */ } };
  const STATS0 = { games: 0, wins: 0, rounds: 0, taken: 0, takenMade: 0, capots: 0, best: 0 };

  let online = null, modalKind = null, homeOpen = false;
  let G = null, timer = null, hint = null, animKey = null, sel = { key: null, v: null, s: null };
  let stats = Object.assign({}, STATS0, load('atoutlibre.stats', {}));

  const suitH = s => `<span class="${isRed(s) ? 'r ' : ''}su-${s}">${SY[s]}</span>`;
  /* ---------- Dessin des cartes : figures et points ---------- */
  const INK = '#1d1a16', SKIN = '#f4d3a8', GOLD = '#e8b931', REDC = '#c8102e', BLUE = '#2c4a9a';
  const PAL = {
    S: { robe: BLUE, alt: REDC, trim: GOLD, hair: '#3b2a1a' },
    H: { robe: REDC, alt: BLUE, trim: GOLD, hair: '#7a4a22' },
    D: { robe: '#d9a21e', alt: REDC, trim: BLUE, hair: '#a0602a' },
    C: { robe: '#2e7d4f', alt: GOLD, trim: REDC, hair: '#2b2018' }
  };
  const ln = (w) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"`;
  function figHalf(r, s) {
    const p = PAL[s];
    let g = '';
    // attribut tenu derrière l'épaule
    if (r === 'K') g += `<path d="M77 70 L81 26" stroke="${GOLD}" stroke-width="3.2"/><path d="M77 70 L81 26" stroke="${INK}" stroke-width=".8" fill="none"/><circle cx="81.4" cy="23" r="4" fill="${GOLD}" ${ln(1.1)}/><path d="M81.4 15 V19 M79.4 17 H83.4" ${ln(1.4)}/>`;
    if (r === 'J') g += `<path d="M80 70 V6" stroke="#7a4a22" stroke-width="2.6"/><path d="M80 9 C88 9 93 13 93 19 C88 17 84 18 80 21 Z" fill="#cfd6dc" ${ln(1.1)}/><path d="M80 9 C74 10 71 13 71 16 C74 15 77 15.5 80 17 Z" fill="#cfd6dc" ${ln(1.1)}/><path d="M80 2 L82 9 L78 9 Z" fill="#cfd6dc" ${ln(1)}/>`;
    // longue chevelure de la dame
    if (r === 'Q') g += `<path d="M37 24 C32 38 33 48 30 56 L70 56 C67 48 68 38 63 24 Z" fill="${p.hair}" ${ln(1.2)}/>`;
    // buste et robe
    g += `<path d="M20 70 C21 60 25 50 36 45 L64 45 C75 50 79 60 80 70 Z" fill="${p.robe}" ${ln(1.6)}/>`;
    g += `<path d="M27 70 C28 62 30 55 35 51 M73 70 C72 62 70 55 65 51" fill="none" stroke="${p.trim}" stroke-width="2.4"/>`;
    g += `<path d="M43 45 L57 45 L60 70 L40 70 Z" fill="${p.alt}" ${ln(1.2)}/>`;
    g += [53, 59, 65].map(y => `<path d="M50 ${y - 2.2} L52.2 ${y} L50 ${y + 2.2} L47.8 ${y} Z" fill="${p.trim}"/>`).join('');
    // col
    if (r === 'K') g += `<path d="M31 45 C40 54 60 54 69 45 L64 43 C56 49 44 49 36 43 Z" fill="#fffdf7" ${ln(1.1)}/>` + [38, 44, 50, 56, 62].map(x => `<path d="M${x} 48.5 v2.4" stroke="${INK}" stroke-width="1.3"/>`).join('');
    if (r === 'Q') g += `<path d="M33 45 q3 5 6 0 q3 5 6 0 q2.5 5 5 0 q2.5 5 5 0 q3 5 6 0 q3 5 6 0 L64 43 L36 43 Z" fill="#fffdf7" ${ln(1)}/>`;
    if (r === 'J') g += `<path d="M36 44 L50 52 L64 44" fill="none" stroke="${p.trim}" stroke-width="2.6"/>`;
    // cou et tête
    g += `<path d="M45 37 h10 v8 h-10 Z" fill="${SKIN}" ${ln(1.1)}/>`;
    g += `<ellipse cx="50" cy="29" rx="10" ry="12" fill="${SKIN}" ${ln(1.4)}/>`;
    if (r === 'K') g += `<path d="M40 30 C39 43 45 47 50 47 C55 47 61 43 60 30 C58 36 54 37.5 50 37.5 C46 37.5 42 36 40 30 Z" fill="#8c8c8c" ${ln(1.1)}/><path d="M44.5 34.5 C47 33 49 33.5 50 34.6 C51 33.5 53 33 55.5 34.5" fill="none" ${ln(1.2)}/>`;
    g += `<circle cx="46" cy="27.5" r="1.15" fill="${INK}"/><circle cx="54" cy="27.5" r="1.15" fill="${INK}"/><path d="M43.5 24.8 q2.5 -1.4 4.6 0 M51.9 24.8 q2.5 -1.4 4.6 0" fill="none" stroke="${INK}" stroke-width=".8"/><path d="M50 28.5 L48.8 32.6 L50.8 32.6" fill="none" stroke="${INK}" stroke-width=".9"/>`;
    if (r !== 'K') g += `<path d="M47 35.6 Q50 37.4 53 35.6" fill="none" stroke="#a8323a" stroke-width="1.2"/><circle cx="45" cy="32" r="1.6" fill="#e9a08a" opacity=".7"/><circle cx="55" cy="32" r="1.6" fill="#e9a08a" opacity=".7"/>`;
    // coiffes
    if (r === 'K') g += `<path d="M38.5 21 L38 8 L43.2 14 L46.6 5 L50 13 L53.4 5 L56.8 14 L62 8 L61.5 21 Z" fill="${GOLD}" ${ln(1.2)}/><path d="M38 18.5 h24 v4.5 h-24 Z" fill="${p.alt}" ${ln(1.1)}/><circle cx="50" cy="20.7" r="1.4" fill="${GOLD}"/><circle cx="44" cy="20.7" r="1" fill="#fffdf7"/><circle cx="56" cy="20.7" r="1" fill="#fffdf7"/>`;
    if (r === 'Q') g += `<path d="M39.5 21.5 C41 16 45 13.5 50 13.5 C55 13.5 59 16 60.5 21.5 C56 19.5 44 19.5 39.5 21.5 Z" fill="${p.hair}" ${ln(1)}/><path d="M40 19 L42 11 L46 15 L50 8 L54 15 L58 11 L60 19 C55 17.5 45 17.5 40 19 Z" fill="${GOLD}" ${ln(1.1)}/>` + [42, 50, 58].map((x, i) => `<circle cx="${x}" cy="${[11, 8, 11][i]}" r="1.5" fill="#fffdf7" ${ln(.7)}/>`).join('');
    if (r === 'J') g += `<path d="M40 22 Q50 27 60 22 L60.5 19 Q50 23 39.5 19 Z" fill="${p.hair}"/><path d="M35 21 C35 11 63 8 67 19 C59 16.5 44 17 35 21 Z" fill="${p.alt}" ${ln(1.2)}/><path d="M61 15 C68 4 78 5 83 1 C80 10 72 15 63 18 Z" fill="${GOLD}" ${ln(1)}/><path d="M63 16.5 C70 10 76 8 81 4" fill="none" stroke="${INK}" stroke-width=".7"/>`;
    // fleur de la dame, tenue devant
    if (r === 'Q') g += `<path d="M25 70 C26 60 25 50 27 41" fill="none" stroke="#2e7d4f" stroke-width="1.8"/><path d="M26 54 C21 52 20 49 20 47 C24 48 26 50 26 54 Z" fill="#2e7d4f"/>` + [0, 72, 144, 216, 288].map(a => `<ellipse cx="27" cy="36" rx="2.6" ry="4.2" fill="${p.alt === GOLD ? REDC : p.alt}" transform="rotate(${a} 27 40)" ${ln(.6)}/>`).join('') + `<circle cx="27" cy="40" r="2.2" fill="${GOLD}" ${ln(.6)}/><ellipse cx="27" cy="58" rx="3.4" ry="2.6" fill="${SKIN}" ${ln(.9)}/>`;
    return g;
  }
  const figCache = {};
  function figureSVG(r, s) {
    const k = r + s;
    if (figCache[k]) return figCache[k];
    const col = 'currentColor';
    const half = `<g transform="translate(-7.5 19.5) scale(1.15)">${figHalf(r, s)}</g><path d="${SUIT_PATH[s]}" transform="translate(7.5 8) scale(.16)" fill="currentColor"/><text x="85" y="22" font-size="14" font-weight="800" font-family="Alegreya SC,serif" text-anchor="middle" fill="${col}">${RL[r]}</text>`;
    figCache[k] = `<svg class="fig" viewBox="0 0 100 200" aria-hidden="true"><rect x="1" y="1" width="98" height="198" rx="5" fill="#fffdf7" stroke="${col}" stroke-width="2"/><clipPath id="cf${k}"><rect x="1" y="1" width="98" height="99"/></clipPath><g clip-path="url(#cf${k})">${half}</g><g transform="rotate(180 50 100)"><g clip-path="url(#cf${k})">${half}</g></g><path d="M3 100 H97" stroke="${col}" stroke-width="1.2"/></svg>`;
    return figCache[k];
  }
  const PIPS = {
    7: [[25, 10], [75, 10], [50, 30], [25, 50], [75, 50], [25, 90], [75, 90]],
    8: [[25, 10], [75, 10], [50, 30], [25, 50], [75, 50], [50, 70], [25, 90], [75, 90]],
    9: [[25, 10], [75, 10], [25, 36], [75, 36], [50, 50], [25, 64], [75, 64], [25, 90], [75, 90]],
    T: [[25, 10], [75, 10], [50, 23], [25, 36], [75, 36], [25, 64], [75, 64], [50, 77], [25, 90], [75, 90]]
  };
  function middle(r, s) {
    if ('JQK'.includes(r)) return figureSVG(r, s);
    if (r === 'A') return `<span class="ace">${SY[s]}</span>`;
    return `<span class="pips">${PIPS[r].map(([x, y]) => `<i style="left:${x}%;top:${y}%"${y > 50 ? ' class="d"' : ''}>${SY[s]}</i>`).join('')}</span>`;
  }
  function cardH(c, o) {
    o = o || {};
    const r = c[0], s = c[1];
    const tag = o.button ? 'button' : 'div';
    const mid = middle(r, s);
    const ix = `<b>${RL[r]}</b><i>${SY[s]}</i>`;
    return `<${tag} class="card s-${s}${isRed(s) ? ' red' : ''}${o.trump === s ? ' trump' : ''} ${o.cls || ''}" data-c="${c}" ${o.attrs || ''} aria-label="${RL[r] === 'V' ? 'Valet' : RL[r] === 'D' ? 'Dame' : RL[r] === 'R' ? 'Roi' : RL[r] === 'A' ? 'As' : RL[r]} de ${SN[s]}"><span class="ix">${ix}</span>${mid}<span class="ix b">${ix}</span></${tag}>`;
  }
  function annName(a) {
    if (a.kind === 'carre') return 'Carré de ' + CARRE[a.rank];
    return { tierce: 'Tierce', cinquante: 'Cinquante', cent: 'Cent' }[a.kind];
  }
  function fmtSay(t) {
    if (t === 'Prend') return 'Prend ' + suitH(G.R.trump);
    const m = /^(\d+|Capot) ([SHDC])$/.exec(t);
    if (m) return m[1] + ' ' + suitH(m[2]);
    return esc(t);
  }

  /* ---------- Sons ---------- */
  let ac = null;
  function sfx(kind) {
    if (!G || !(online ? load('atoutlibre.cfg', {}).sound !== false : G.cfg.sound)) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      const t = ac.currentTime;
      if (kind === 'card') {
        const n = ac.sampleRate * 0.07, buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
        const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
        f.type = 'bandpass'; f.frequency.value = 2400; g.gain.value = 0.6;
        src.buffer = buf; src.connect(f).connect(g).connect(ac.destination); src.start(t);
        return;
      }
      const notes = { win: [660, 880], lose: [330, 262], bid: [520], good: [523, 659, 784], bad: [392, 311, 262] }[kind] || [440];
      notes.forEach((fq, i) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'triangle'; o.frequency.value = fq;
        g.gain.setValueAtTime(0.0001, t + i * 0.11);
        g.gain.exponentialRampToValueAtTime(0.18, t + i * 0.11 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.11 + 0.22);
        o.connect(g).connect(ac.destination); o.start(t + i * 0.11); o.stop(t + i * 0.11 + 0.25);
      });
    } catch (e) { /* audio indisponible */ }
  }

  /* ---------- Rendu ---------- */
  function seatH(p) {
    const R = G.R;
    const turn = (G.phase === 'bid' || (G.phase === 'play' && !R.pending)) && R.turn === p;
    let h = '';
    if (p !== 0) {
      h += `<div class="who${turn ? ' turn' : ''}"><span class="av" style="background:${AVC[p]}">${NAMES[p][0]}</span><span><b>${NAMES[p]}</b> <small>${ROLE[p]}${online && online.bots && online.bots[p] ? ' · bot' : ''}${online && online.off && online.off[p] ? ' · déconnecté' : ''}</small></span>${G.dealer === p ? '<span class="dl" title="Donneur">D</span>' : ''}</div>`;
      h += `<div class="backs">${R.hands[p].map(() => '<div class="back"></div>').join('')}</div>`;
    }
    let bub = R.said[p] ? fmtSay(R.said[p]) : '';
    if (!bub && G.phase === 'play' && R.tricks === 0 && !R.trick.some(x => x.p === p)) {
      const a = R.ann.filter(x => x.p === p);
      if (a.length) bub = a.map(annName).join(' + ');
    }
    if (bub) h += `<div class="bubble">${bub}</div>`;
    if (p === 0) {
      const myTurn = G.phase === 'play' && !R.pending && R.turn === 0;
      const legal = myTurn ? B.legalCards(R.hands[0], R.trick, R.trump, 0) : null;
      h += `<div class="hand${myTurn ? ' my' : ''}">${R.hands[0].map(c => {
        const cls = legal ? (legal.includes(c) ? 'ok' : 'no') : '';
        return cardH(c, { button: true, trump: R.trump, cls: cls + (hint === c ? ' hint' : ''), attrs: legal && !legal.includes(c) ? 'aria-disabled="true"' : '' });
      }).join('')}</div>`;
    }
    return h;
  }
  function statusText() {
    const R = G.R;
    if (G.phase === 'redeal') return 'Tout le monde passe : nouvelle donne';
    if (G.phase === 'bid') {
      if (R.turn !== 0) return NAMES[R.turn] + ' réfléchit…';
      if (G.cfg.mode === 'classique') return R.bidRound === 1 ? 'Premier tour : prenez-vous ?' : 'Deuxième tour : choisissez un atout ou passez';
      return R.surWait ? 'Vous êtes coinchés' : 'À vous d’annoncer';
    }
    if (G.phase === 'play') {
      if (R.pending) return (B.trickWinner(R.trick, R.trump) === 0 ? 'Vous remportez' : NAMES[B.trickWinner(R.trick, R.trump)] + ' remporte') + ' le pli';
      if (R.tricks === 0 && R.trick.length === 0 && R.annTeam !== null) {
        const sum = R.ann.filter(a => a.p % 2 === R.annTeam).reduce((s, a) => s + a.pts, 0);
        return `Annonces : ${R.annTeam === 0 ? 'nous marquons' : 'ils marquent'} ${sum}`;
      }
      return R.turn === 0 ? 'À vous de jouer' : 'Au tour de ' + NAMES[R.turn];
    }
    if (G.phase === 'roundEnd' && online) return 'En attente des autres joueurs…';
    return '';
  }
  function contractH() {
    const R = G.R;
    if (!R || !R.trump) {
      if (R && G.phase === 'bid' && R.best) return `Enchère : <b>${R.best.value === 250 ? 'Capot' : R.best.value}</b> <span class="suit">${suitH(R.best.suit)}</span> ${NAMES[R.best.seat]}${R.mult > 1 ? ' · <b>coinché</b>' : ''}`;
      return G.cfg.mode === 'coinche' ? 'Coinche' : 'Belote classique';
    }
    const v = G.cfg.mode === 'coinche' ? `<b>${R.contract === 250 ? 'Capot' : R.contract}</b> ` : 'Atout ';
    const m = R.mult === 4 ? ' · <b>surcoinché</b>' : R.mult === 2 ? ' · <b>coinché</b>' : '';
    return `${v}<span class="suit">${suitH(R.trump)}</span> pris par ${R.taker === 0 ? 'vous' : NAMES[R.taker]}${m}`;
  }
  function panelH() {
    const R = G.R;
    if (G.phase !== 'bid' || R.turn !== 0) return '';
    const o = B.bidOptions(G, 0);
    if (o.mode === 'classique') {
      if (o.round === 1) {
        const s = o.suits[0];
        return `<p>Atout proposé : <b>${suitH(s)} ${SN[s]}</b></p><div class="row"><button class="btn gold" data-act="take" data-s="${s}">Prendre à ${SN[s]}</button><button class="btn" data-act="pass">Passer</button></div>`;
      }
      return `<p>Choisissez un autre atout, ou passez.</p><div class="row">${o.suits.map(s => `<button class="chip suit su-${s}${isRed(s) ? ' r' : ''}" data-act="take" data-s="${s}" aria-label="Prendre à ${SN[s]}">${SY[s]}</button>`).join('')}<button class="btn" data-act="pass">Passer</button></div>`;
    }
    if (o.canSur) return `<p>${NAMES[(R.log.slice().reverse().find(l => l.text === 'Coinche !') || { p: 1 }).p]} vous coinche sur <b>${R.best.value === 250 ? 'Capot' : R.best.value} ${suitH(R.best.suit)}</b>.</p><div class="row"><button class="btn gold" data-act="sur">Surcoincher</button><button class="btn" data-act="pass">Passer</button></div>`;
    const key = R.log.length + ':' + G.roundNo;
    if (sel.key !== key) {
      let bs = 'S', bv = -1;
      for (const s of B.SUITS) { const v = B.strength(R.hands[0], s); if (v > bv) { bv = v; bs = s; } }
      sel = { key, v: o.values[0], s: R.best && R.best.seat === 2 ? R.best.suit : bs };
    }
    const cur = R.best ? `Enchère en cours : <b>${R.best.value === 250 ? 'Capot' : R.best.value} ${suitH(R.best.suit)}</b> (${NAMES[R.best.seat]})` : 'Aucune enchère pour l’instant.';
    return `<p>${cur}</p>
      <div class="row vals">${o.values.map(v => `<button class="chip${sel.v === v ? ' on' : ''}" data-act="val" data-v="${v}">${v === 250 ? 'Capot' : v}</button>`).join('')}</div>
      <div class="row">${B.SUITS.map(s => `<button class="chip suit su-${s}${isRed(s) ? ' r' : ''}${sel.s === s ? ' on' : ''}" data-act="suit" data-s="${s}" aria-label="${SN[s]}">${SY[s]}</button>`).join('')}</div>
      <div class="row"><button class="btn gold" data-act="bid"${o.values.length ? '' : ' disabled'}>Annoncer ${sel.v === 250 ? 'Capot' : sel.v || ''} ${sel.s ? SY[sel.s] : ''}</button><button class="btn" data-act="pass">Passer</button>${o.canCoinche ? '<button class="btn" data-act="coinche">Coincher</button>' : ''}</div>`;
  }
  function render() {
    const R = G.R;
    $('s0').textContent = G.scores[0];
    $('s1').textContent = G.scores[1];
    $('tgt').textContent = 'sur ' + G.cfg.target;
    $('contract').innerHTML = contractH();
    for (let p = 0; p < 4; p++) $('seat' + p).innerHTML = seatH(p);
    const tr = $('trick');
    tr.className = 'trick';
    tr.innerHTML = R.trick.map((x, i) => {
      const isNew = animKey === R.played.length && i === R.trick.length - 1;
      const f = FROM[x.p];
      return cardH(x.c, { cls: 'p' + x.p + (isNew ? ' in' : ''), trump: R.trump, attrs: isNew ? `style="--fx:${f[0]};--fy:${f[1]}"` : '' });
    }).join('');
    animKey = null;
    $('turned').innerHTML = G.phase === 'bid' && G.cfg.mode === 'classique' && R.turned ? cardH(R.turned) + '<span>Carte retournée</span>' : '';
    $('msg').textContent = statusText();
    $('panel').innerHTML = panelH();
    $('bLast').disabled = !R.lastTrick;
    $('bHint').disabled = !((G.phase === 'play' && R.turn === 0 && !R.pending) || (G.phase === 'bid' && R.turn === 0));
  }

  /* ---------- Boucle de jeu ---------- */
  function persist() { if (!online) save('atoutlibre.game', G); }
  function step() {
    clearTimeout(timer);
    if (online || homeOpen) { render(); return; }
    render();
    persist();
    const R = G.R, d = DELAY[G.cfg.speed] || 750;
    if (G.phase === 'bid' && R.turn !== 0) {
      timer = setTimeout(() => { const p = R.turn; B.applyBid(G, p, B.botBid(G, p)); sfx('bid'); step(); }, d);
    } else if (G.phase === 'play') {
      if (R.pending) timer = setTimeout(collect, d * 1.3);
      else if (R.turn !== 0) timer = setTimeout(() => { const p = R.turn; play(p, B.botPlay(G, p)); }, R.tricks === 0 && R.trick.length === 0 && R.ann.length ? d * 2.2 : d);
    } else if (G.phase === 'redeal') {
      timer = setTimeout(() => { G.roundNo--; B.startRound(G); step(); }, 1700);
    } else if (G.phase === 'roundEnd' || G.phase === 'gameEnd') showResult();
  }
  function play(p, c) {
    B.playCard(G, p, c);
    animKey = G.R.played.length;
    hint = null;
    sfx('card');
    step();
  }
  function collect() {
    const w = B.trickWinner(G.R.trick, G.R.trump);
    $('trick').className = 'trick p' + w;
    sfx(w % 2 === 0 ? 'win' : 'lose');
    timer = setTimeout(() => {
      B.collectTrick(G);
      if (G.phase !== 'play') onRoundEnd();
      step();
    }, 420);
  }
  function onRoundEnd() {
    const r = G.R.result;
    stats.rounds++;
    if (r.T === 0) { stats.taken++; if (r.made) stats.takenMade++; }
    if (r.capot === 0) stats.capots++;
    stats.best = Math.max(stats.best, r.add[0]);
    if (G.phase === 'gameEnd') { stats.games++; if (G.winner === 0) stats.wins++; }
    save('atoutlibre.stats', stats);
    sfx(r.add[0] >= r.add[1] ? 'good' : 'bad');
  }
  function newGame(cfg) {
    G = B.newGame(cfg || load('atoutlibre.cfg', {}));
    B.startRound(G);
    hint = null;
    closeModal();
    step();
  }

  /* ---------- Fenêtres ---------- */
  function openModal(html, kind) { modalKind = kind || null; $('modal').innerHTML = html; $('ov').hidden = false; const b = $('modal').querySelector('.btn'); if (b) b.focus(); }
  function closeModal() { modalKind = null; $('ov').hidden = true; $('modal').innerHTML = ''; }
  function showResult() {
    const r = G.R.result;
    if (!r) return;
    const who = r.taker === 0 ? 'vous' : NAMES[r.taker];
    const lead = G.cfg.mode === 'coinche'
      ? `Contrat ${r.contract === 250 ? 'Capot' : r.contract} ${suitH(r.trump)} annoncé par ${who}${r.mult === 4 ? ', surcoinché' : r.mult === 2 ? ', coinché' : ''}.`
      : `Atout ${suitH(r.trump)}, pris par ${who}.`;
    const row = (l, a, b, c) => `<tr${c ? ' class="tot"' : ''}><td>${l}</td><td>${a}</td><td>${b}</td></tr>`;
    let h = `<h2>${esc(r.note)}</h2><p class="lead">${lead}</p><table><thead><tr><th></th><th>Nous</th><th>Eux</th></tr></thead><tbody>`;
    h += row('Points des plis' + (r.capot !== null ? ' (capot)' : ''), r.cards[0], r.cards[1]);
    if (r.ann[0] || r.ann[1]) h += row('Annonces', r.ann[0], r.ann[1]);
    if (r.bel[0] || r.bel[1]) h += row('Belote-rebelote', r.bel[0], r.bel[1]);
    h += row('Marqué cette donne', '+' + r.add[0], '+' + r.add[1], true);
    h += row('Score de la partie', G.scores[0], G.scores[1]);
    h += '</tbody></table>';
    if (G.phase === 'gameEnd') {
      h = `<h2>${G.winner === 0 ? 'Victoire !' : 'Défaite'}</h2><p class="lead">${G.winner === 0 ? NAMES[2] + ' et vous remportez' : NAMES[1] + ' et ' + NAMES[3] + ' remportent'} la partie ${Math.max(...G.scores)} à ${Math.min(...G.scores)}.</p>` + h.replace('<h2>', '<h3>').replace('</h2>', '</h3>');
      if (online) h += online.host ? `<div class="acts"><button class="btn ghost" data-m="oleave">Quitter la table</button><button class="btn" data-m="rematch">Revanche</button></div>` : `<p>L’hôte de la table peut lancer une revanche.</p><div class="acts"><button class="btn ghost" data-m="oleave">Quitter la table</button></div>`;
      else h += `<div class="acts"><button class="btn" data-m="new">Nouvelle partie</button></div>`;
    } else h += `<div class="acts"><button class="btn" data-m="next">Donne suivante</button></div>`;
    openModal(h, 'result');
  }
  function showLast() {
    const L = G.R.lastTrick;
    if (!L) return;
    openModal(`<h2>Dernier pli</h2><p class="lead">${L.winner === 0 ? 'Vous l’avez remporté' : NAMES[L.winner] + ' l’a remporté'} : ${L.pts} points.</p><div class="minitrick">${L.trick.map(x => `<div style="text-align:center">${cardH(x.c, { trump: G.R.trump })}<div style="font-size:14px;margin-top:4px">${NAMES[x.p]}</div></div>`).join('')}</div><div class="acts"><button class="btn" data-m="close">Fermer</button></div>`);
  }
  function showStats() {
    const s = stats;
    const pc = (a, b) => (b ? Math.round((100 * a) / b) + ' %' : '–');
    const hist = G.history.slice(-8).reverse().map(x => `<tr><td>Donne ${x.n} · ${x.taker === 0 ? 'vous' : NAMES[x.taker]} ${suitH(x.trump)}${x.contract ? ' ' + (x.contract === 250 ? 'capot' : x.contract) : ''}</td><td>+${x.add[0]}</td><td>+${x.add[1]}</td></tr>`).join('');
    openModal(`<h2>Statistiques</h2><div class="stats">
      <div><b>${s.games}</b><span>parties terminées</span></div>
      <div><b>${pc(s.wins, s.games)}</b><span>de victoires (${s.wins})</span></div>
      <div><b>${s.rounds}</b><span>donnes jouées</span></div>
      <div><b>${pc(s.takenMade, s.taken)}</b><span>de contrats réussis quand votre équipe prend (${s.takenMade}/${s.taken})</span></div>
      <div><b>${s.capots}</b><span>capots réalisés</span></div>
      <div><b>${s.best}</b><span>meilleure donne</span></div></div>
      ${hist ? `<h3>Partie en cours</h3><table><thead><tr><th>Donne</th><th>Nous</th><th>Eux</th></tr></thead><tbody>${hist}</tbody></table>` : ''}
      <p style="font-size:14px;color:#5b5346">Les statistiques restent sur cet appareil, dans ce navigateur.</p>
      <div class="acts"><button class="btn ghost" data-m="reset">Remettre à zéro</button><button class="btn" data-m="close">Fermer</button></div>`);
  }
  function showSettings() {
    const c = G.cfg;
    if (online) {
      const snd = load('atoutlibre.cfg', {}).sound !== false;
      openModal(`<h2>Réglages</h2><p class="lead">Table ${esc(online.code)} : ${c.mode === 'coinche' ? 'coinche' : 'belote classique'} en ${c.target} points.</p>
        <div class="field"><label for="fSound">Sons</label><input type="checkbox" id="fSound"${snd ? ' checked' : ''}></div>
        <div class="field"><label for="fFour">Jeu 4 couleurs (trèfle vert, carreau bleu)</label><input type="checkbox" id="fFour"${load('atoutlibre.cfg', {}).quatre ? ' checked' : ''}></div>
        <p style="font-size:14px;color:#5b5346">La variante, le score et le niveau des bots sont choisis par l’hôte à la création de la table.</p>
        <div class="acts"><button class="btn ghost" data-m="close">Annuler</button><button class="btn" data-m="saveset">Enregistrer</button></div>`);
      return;
    }
    const opt = (v, l, cur) => `<option value="${v}"${String(cur) === String(v) ? ' selected' : ''}>${l}</option>`;
    openModal(`<h2>Réglages</h2>
      <div class="field"><label for="fMode">Variante</label><select id="fMode">${opt('coinche', 'Coinche', c.mode)}${opt('classique', 'Belote classique', c.mode)}</select></div>
      <div class="field"><label for="fTarget">Partie en</label><select id="fTarget">${[501, 701, 1000, 1500, 2000].map(v => opt(v, v + ' points', c.target)).join('')}</select></div>
      <div class="field"><label for="fLevel">Niveau des bots</label><select id="fLevel">${opt('facile', 'Débutant', c.level)}${opt('moyen', 'Moyen', c.level)}${opt('expert', 'Expert', c.level)}</select></div>
      <div class="field"><label for="fSpeed">Vitesse</label><select id="fSpeed">${opt('lent', 'Lente', c.speed)}${opt('normal', 'Normale', c.speed)}${opt('rapide', 'Rapide', c.speed)}</select></div>
      <div class="field"><label for="fAnn">Annonces (tierce, cinquante, cent, carrés)</label><input type="checkbox" id="fAnn"${c.annonces ? ' checked' : ''}></div>
      <div class="field"><label for="fSound">Sons</label><input type="checkbox" id="fSound"${c.sound ? ' checked' : ''}></div>
      <div class="field"><label for="fFour">Jeu 4 couleurs (trèfle vert, carreau bleu)</label><input type="checkbox" id="fFour"${load('atoutlibre.cfg', {}).quatre ? ' checked' : ''}></div>
      <p style="font-size:14px;color:#5b5346">Changer de variante ou de score à atteindre lance une nouvelle partie. Les autres réglages s’appliquent tout de suite.</p>
      <div class="acts"><button class="btn ghost" data-m="close">Annuler</button><button class="btn" data-m="saveset">Enregistrer</button></div>`);
  }
  function saveSettings() {
    const quatre = $('fFour').checked;
    applyFour(quatre);
    if (online) { save('atoutlibre.cfg', Object.assign(load('atoutlibre.cfg', {}), { sound: $('fSound').checked, quatre })); closeModal(); return; }
    const n = { quatre, mode: $('fMode').value, target: Number($('fTarget').value), level: $('fLevel').value, speed: $('fSpeed').value, annonces: $('fAnn').checked, sound: $('fSound').checked };
    save('atoutlibre.cfg', n);
    if (n.mode !== G.cfg.mode || n.target !== G.cfg.target) { newGame(n); return; }
    Object.assign(G.cfg, n);
    closeModal();
    step();
  }
  function showRules() {
    openModal(`<h2>Règles</h2>
      <p class="lead">Deux équipes de deux : vous et votre partenaire, assis en face, contre les deux autres. On joue dans le sens inverse des aiguilles d’une montre.</p>
      <h3>Valeur des cartes</h3>
      <table><thead><tr><th>Carte</th><th>Atout</th><th>Autre couleur</th></tr></thead><tbody>
      <tr><td>Valet</td><td>20</td><td>2</td></tr><tr><td>9</td><td>14</td><td>0</td></tr><tr><td>As</td><td>11</td><td>11</td></tr>
      <tr><td>10</td><td>10</td><td>10</td></tr><tr><td>Roi</td><td>4</td><td>4</td></tr><tr><td>Dame</td><td>3</td><td>3</td></tr><tr><td>8 et 7</td><td>0</td><td>0</td></tr></tbody></table>
      <p>162 points par donne, dix de der compris. Belote-rebelote (roi et dame d’atout dans la même main) : 20 points, toujours gardés par l’équipe qui l’a.</p>
      <h3>Jeu de la carte</h3>
      <ul><li>Il faut fournir la couleur demandée.</li><li>À l’atout, il faut monter si on peut.</li><li>Sans la couleur, il faut couper, sauf si le partenaire est maître du pli.</li><li>Si un adversaire a coupé, il faut surcouper, ou à défaut sous-couper.</li></ul>
      <h3>Belote classique</h3>
      <p>5 cartes chacun et une carte retournée. Premier tour : prendre à la couleur retournée ou passer. Deuxième tour : choisir une autre couleur. Le preneur reçoit la carte retournée. Son équipe doit faire plus de points que l’autre, sinon elle est dedans : l’autre équipe marque 162 et toutes les annonces. Capot (tous les plis) : 250.</p>
      <h3>Coinche</h3>
      <p>8 cartes chacun. On annonce de 80 à 160, ou Capot, dans une couleur. Trois passes après une annonce terminent les enchères. Un adversaire peut coincher (×2), le preneur peut surcoincher (×4).</p>
      <p>Contrat rempli (points des plis + annonces + belote ≥ contrat, et plus que la défense) : le preneur marque contrat + ses points, la défense ses points. Coinché et rempli : le preneur marque 160 + contrat × multiplicateur. Chuté : la défense marque 160 + contrat × multiplicateur.</p>
      <h3>Annonces</h3>
      <p>Tierce 20, cinquante 50, cent 100, carré de valets 200, de 9 150, d’as, de 10, de rois ou de dames 100. Seule l’équipe qui a la plus forte annonce marque les siennes. Elles sont déclarées automatiquement.</p>
      <div class="acts"><button class="btn" data-m="close">Fermer</button></div>`);
  }

  /* ---------- Événements ---------- */
  $('seat0').addEventListener('click', e => {
    const el = e.target.closest('.card');
    if (!el) return;
    const R = G.R, c = el.dataset.c;
    if (G.phase !== 'play' || R.pending || R.turn !== 0) return;
    if (online && online.sentPlay === R.played.length + ':' + G.roundNo) return;
    if (!B.legalCards(R.hands[0], R.trick, R.trump, 0).includes(c)) {
      $('msg').textContent = R.trick.length && R.hands[0].some(x => x[1] === R.trick[0].c[1]) ? 'Vous devez fournir à la couleur demandée' : 'Cette carte n’est pas autorisée ici';
      return;
    }
    if (online) { online.sentPlay = R.played.length + ':' + G.roundNo; osend({ t: 'play', card: c }); return; }
    play(0, c);
  });
  $('panel').addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b || G.phase !== 'bid' || G.R.turn !== 0) return;
    const a = b.dataset.act;
    if (a === 'val') { sel.v = Number(b.dataset.v); $('panel').innerHTML = panelH(); return; }
    if (a === 'suit') { sel.s = b.dataset.s; $('panel').innerHTML = panelH(); return; }
    let act;
    if (a === 'take') act = { type: 'take', suit: b.dataset.s };
    else if (a === 'pass') act = { type: 'pass' };
    else if (a === 'coinche') act = { type: 'coinche' };
    else if (a === 'sur') act = { type: 'surcoinche' };
    else if (a === 'bid') act = { type: 'bid', value: sel.v, suit: sel.s };
    if (online) { osend({ t: 'bid', act }); $('panel').innerHTML = ''; return; }
    try { B.applyBid(G, 0, act); sfx('bid'); hint = null; step(); } catch (err) { $('msg').textContent = 'Enchère impossible'; }
  });
  $('modal').addEventListener('click', e => {
    const b = e.target.closest('[data-m]');
    if (!b) return;
    const m = b.dataset.m;
    if (m === 'close') closeModal();
    else if (m === 'next' && online) { closeModal(); osend({ t: 'next' }); render(); }
    else if (m === 'next') { closeModal(); B.startRound(G); step(); }
    else if (m === 'new' && online) { closeModal(); leaveOnline(); }
    else if (m === 'new') newGame(G.cfg);
    else if (onlineAction(m, b)) return;
    else if (m === 'saveset') saveSettings();
    else if (m === 'reset') { stats = Object.assign({}, STATS0); save('atoutlibre.stats', stats); showStats(); }
  });
  const canClose = () => modalKind !== 'lobby' && modalKind !== 'result';
  $('ov').addEventListener('click', e => { if (e.target === $('ov') && canClose()) closeModal(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('ov').hidden && canClose()) closeModal(); });
  $('bOnline').addEventListener('click', () => (online && online.code ? (online.started ? openModal(`<h2>Table ${esc(online.code)}</h2><p class="lead">Vous jouez en ligne.</p><div class="acts"><button class="btn ghost" data-m="close">Continuer</button><button class="btn" data-m="oleave">Quitter la table</button></div>`) : showLobby()) : showOnline()));
  $('bMenu').addEventListener('click', () => showHome());
  $('bRules').addEventListener('click', showRules);
  $('bStats').addEventListener('click', showStats);
  $('bSet').addEventListener('click', showSettings);
  $('bLast').addEventListener('click', showLast);
  $('bHint').addEventListener('click', () => {
    const R = G.R;
    if (G.phase === 'play' && R.turn === 0 && !R.pending) { hint = B.expertPlay(R, 0); render(); return; }
    if (G.phase === 'bid' && R.turn === 0) {
      const lvl = G.cfg.level; G.cfg.level = 'expert';
      const a = B.botBid(G, 0); G.cfg.level = lvl;
      $('msg').innerHTML = 'Conseil : ' + (a.type === 'pass' ? 'passer' : a.type === 'take' ? 'prendre à ' + suitH(a.suit) : a.type === 'bid' ? 'annoncer ' + (a.value === 250 ? 'Capot' : a.value) + ' ' + suitH(a.suit) : a.type === 'coinche' ? 'coincher' : 'surcoincher');
    }
  });

  /* ---------- Appli installable (seulement hors du lecteur claude.ai) ---------- */
  try {
    if (window.top === window && location.protocol === 'https:' && 'serviceWorker' in navigator) {
      const l = document.createElement('link'); l.rel = 'manifest'; l.href = 'manifest.webmanifest'; document.head.appendChild(l);
      const i = document.createElement('link'); i.rel = 'apple-touch-icon'; i.href = 'icons/icon-192.png'; document.head.appendChild(i);
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  } catch (e) { /* cadre isolé : pas d'installation */ }


  /* ---------- Jeu en ligne ---------- */
  function serverURL() {
    if (window.ATOUT_SERVER) return window.ATOUT_SERVER;
    if (window.ATOUT_SAME_ORIGIN && /^https?:$/.test(location.protocol)) return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host;
    return null;
  }
  const myName = () => (load('atoutlibre.name', '') || 'Joueur');
  function osend(m) { if (online && online.ws && online.ws.readyState === 1) online.ws.send(JSON.stringify(m)); }
  function connect(first) {
    const url = serverURL();
    if (!url) return;
    clearTimeout(timer);
    if (!online) online = { retry: 0 };
    if (online.ws) { online.closing = true; try { online.ws.close(); } catch (e) { /* déjà fermé */ } }
    online.closing = false;
    let ws;
    try { ws = new WebSocket(url); } catch (e) { onlineError('Impossible de joindre le serveur de jeu.'); return; }
    online.ws = ws;
    ws.onopen = () => { if (online && online.ws === ws) { online.retry = 0; ws.send(JSON.stringify(first())); } };
    ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (online && online.ws === ws) onMsg(m); };
    ws.onclose = () => {
      if (!online || online.ws !== ws || online.closing) return;
      online.ws = null;
      if (online.code) {
        $('msg').textContent = 'Connexion perdue, reconnexion…';
        online.retry = Math.min((online.retry || 0) + 1, 5);
        setTimeout(() => { if (online && !online.ws && online.code) connect(() => ({ t: 'join', code: online.code, token: online.token, name: myName() })); }, 1000 * 2 ** online.retry);
      } else { onlineError('Impossible de joindre le serveur de jeu. Réessayez dans un instant : le serveur gratuit met parfois une minute à se réveiller.'); online = null; }
    };
  }
  function onlineError(msg) {
    if (modalKind === 'online' && $('oErr')) $('oErr').textContent = msg;
    else $('msg').textContent = msg;
    if (online && !online.code) {
      const o = online; online = null;
      if (o.ws) { o.closing = true; o.ws.close(); }
      if (modalKind !== 'online') save('atoutlibre.online', null);
      if (modalKind === 'online') { NAMES = LOCAL_NAMES.slice(); const sv = load('atoutlibre.game', null); if (valid(sv)) G = sv; } else restoreLocal();
    }
  }
  function setNames() {
    const s = online.seats, me = online.me;
    NAMES = [0, 1, 2, 3].map(i => (i === 0 ? 'Vous' : esc(s[(i + me) % 4].name)));
    online.bots = [0, 1, 2, 3].map(i => s[(i + me) % 4].bot);
    online.off = [0, 1, 2, 3].map(i => !s[(i + me) % 4].connected);
  }
  function onMsg(m) {
    if (m.t === 'joined') { online.code = m.code; online.token = m.token; save('atoutlibre.online', { code: m.code, token: m.token }); }
    else if (m.t === 'room') {
      Object.assign(online, { me: m.me, host: m.host, seats: m.seats, started: m.started, cfg: m.cfg });
      setNames();
      $('bOnline').textContent = 'Table ' + m.code;
      $('bOnline').hidden = false;
      hideHome();
      if (!m.started) showLobby();
      else if (modalKind === 'lobby' || modalKind === 'online') closeModal();
      if (G && online.live) render();
    } else if (m.t === 'state') onState(m.G);
    else if (m.t === 'error') onlineError(m.msg);
    else if (m.t === 'kicked') leaveOnline(m.msg);
  }
  function onState(ng) {
    const prev = online.live ? G : null;
    clearTimeout(timer);
    if (prev && prev.R && ng.R && prev.roundNo === ng.roundNo && ng.R.tricks > prev.R.tricks && prev.R.trick.length === 4) {
      const w = B.trickWinner(prev.R.trick, prev.R.trump);
      $('trick').className = 'trick p' + w;
      sfx(w % 2 === 0 ? 'win' : 'lose');
      timer = setTimeout(() => applyState(ng, prev), 420);
      return;
    }
    applyState(ng, prev);
  }
  function applyState(ng, prev) {
    const same = prev && prev.R && ng.R && prev.roundNo === ng.roundNo && prev.v === ng.v;
    G = ng;
    online.live = true;
    if (same && ng.R.played.length > prev.R.played.length) { animKey = ng.R.played.length; sfx('card'); hint = null; }
    else if (same && ng.R.log.length > prev.R.log.length && ng.phase === 'bid') sfx('bid');
    if (!same) hint = null;
    if (modalKind === 'lobby' || modalKind === 'online') closeModal();
    render();
    const key = online.code + ':' + ng.roundNo + ':' + ng.phase + ':' + ng.scores.join(',');
    if ((ng.phase === 'roundEnd' || ng.phase === 'gameEnd') && online.shown !== key) {
      online.shown = key;
      if (prev && prev.phase === 'play') onRoundEnd();
      showResult();
    } else if (ng.phase !== 'roundEnd' && ng.phase !== 'gameEnd' && modalKind === 'result') closeModal();
  }
  function restoreLocal() {
    NAMES = LOCAL_NAMES.slice();
    $('bOnline').hidden = true;
    const saved = load('atoutlibre.game', null);
    if (valid(saved)) { G = saved; step(); } else newGame();
  }
  function leaveOnline(msg) {
    if (online) { osend({ t: 'leave' }); online.closing = true; if (online.ws) online.ws.close(); }
    online = null;
    save('atoutlibre.online', null);
    clearTimeout(timer);
    closeModal();
    restoreLocal();
    if (msg) $('msg').textContent = msg;
  }
  const lvlName = { facile: 'débutants', moyen: 'moyens', expert: 'experts' };
  function showOnline(code, focus) {
    if (!serverURL()) {
      openModal(`<h2>Jouer en ligne</h2><p class="lead">Le jeu en ligne passe par le serveur d’Atout Libre.</p><p>Ouvrez la version hébergée du jeu (l’adresse de votre serveur) pour créer une table ou en rejoindre une. Ici, vous pouvez continuer à jouer contre les bots.</p><div class="acts"><button class="btn" data-m="close">Fermer</button></div>`);
      return;
    }
    const c = load('atoutlibre.cfg', {});
    const opt = (v, l, cur) => `<option value="${v}"${String(cur) === String(v) ? ' selected' : ''}>${l}</option>`;
    openModal(`<h2>Jouer en ligne</h2>
      <p class="lead">Jouez avec vos amis : jusqu’à quatre joueurs, les places libres sont tenues par des bots.</p>
      <div class="field"><label for="oName">Votre pseudo</label><input id="oName" type="text" maxlength="16" value="${esc(load('atoutlibre.name', ''))}" autocomplete="nickname"></div>
      <h3>Rejoindre une table</h3>
      <div class="field"><label for="oCode">Code à 4 lettres</label><input id="oCode" type="text" maxlength="4" value="${esc(code || '')}" autocomplete="off" autocapitalize="characters" style="text-transform:uppercase;width:7em"></div>
      <div class="acts"><button class="btn" data-m="ojoin">Rejoindre</button></div>
      <h3>Ou créer une table</h3>
      <div class="field"><label for="oMode">Variante</label><select id="oMode">${opt('coinche', 'Coinche', c.mode)}${opt('classique', 'Belote classique', c.mode)}</select></div>
      <div class="field"><label for="oTarget">Partie en</label><select id="oTarget">${[501, 701, 1000, 1500, 2000].map(v => opt(v, v + ' points', c.target || 1000)).join('')}</select></div>
      <div class="field"><label for="oLevel">Bots des places libres</label><select id="oLevel">${opt('facile', 'Débutants', c.level)}${opt('moyen', 'Moyens', c.level || 'moyen')}${opt('expert', 'Experts', c.level)}</select></div>
      <p id="oErr" style="color:#b3261e;font-weight:600;min-height:1.4em"></p>
      <div class="acts"><button class="btn ghost" data-m="close">Annuler</button><button class="btn" data-m="ocreate">Créer une table</button></div>`, 'online');
    if (!$('oName').value) $('oName').focus();
    else if (focus === 'create') $('oMode').focus();
    else $('oCode').focus();
  }
  function shareLink() { return location.origin + location.pathname + '?table=' + online.code; }
  function showLobby() {
    const o = online;
    const pos = ['Vous', 'À droite', 'En face (partenaire)', 'À gauche'];
    const rows = [0, 2, 1, 3].map(i => {
      const sv = (i + o.me) % 4, s = o.seats[sv];
      const who = s.bot ? `<span style="color:#5b5346">Bot ${esc(s.name)} (place libre)</span>` : `<b>${esc(s.name)}</b>${s.host ? ' · hôte' : ''}${s.connected ? '' : ' · déconnecté'}`;
      return `<tr><td>${pos[i]}</td><td style="text-align:left">${who}</td><td>${s.bot ? `<button class="btn ghost" data-m="sit" data-seat="${sv}">S’asseoir ici</button>` : ''}</td></tr>`;
    }).join('');
    const c = o.cfg;
    openModal(`<h2>Table ${esc(o.code)}</h2>
      <p class="lead">Donnez ce code à vos amis, ou envoyez-leur le lien.</p>
      <div class="field"><input id="oLink" type="text" readonly value="${esc(shareLink())}" style="flex:1"><button class="btn" data-m="copy">Copier</button></div>
      <p>${c.mode === 'coinche' ? 'Coinche' : 'Belote classique'} en ${c.target} points, bots ${lvlName[c.level] || 'moyens'}.</p>
      <table><tbody>${rows}</tbody></table>
      ${o.host ? '<p>Lancez la partie quand tout le monde est là. Les places libres seront tenues par des bots.</p>' : '<p>En attente du lancement par l’hôte…</p>'}
      <div class="acts"><button class="btn ghost" data-m="oleave">Quitter</button>${o.host ? '<button class="btn" data-m="start">Lancer la partie</button>' : ''}</div>`, 'lobby');
  }
  function onlineAction(m, b) {
    if (m === 'ojoin' || m === 'ocreate') {
      const name = $('oName').value.trim();
      if (!name) { $('oErr').textContent = 'Choisissez un pseudo.'; $('oName').focus(); return true; }
      save('atoutlibre.name', name);
      if (m === 'ojoin') {
        const code = $('oCode').value.trim().toUpperCase();
        if (!/^[A-Z]{4}$/.test(code)) { $('oErr').textContent = 'Le code fait 4 lettres.'; $('oCode').focus(); return true; }
        const sv = load('atoutlibre.online', null);
        const token = sv && sv.code === code ? sv.token : null;
        $('oErr').textContent = 'Connexion…';
        connect(() => ({ t: 'join', code, name, token }));
      } else {
        const cfg = { mode: $('oMode').value, target: Number($('oTarget').value), level: $('oLevel').value, annonces: true, speed: 'normal' };
        $('oErr').textContent = 'Connexion…';
        connect(() => ({ t: 'create', name, cfg }));
      }
      return true;
    }
    if (m === 'sit') { osend({ t: 'sit', seat: Number(b.dataset.seat) }); return true; }
    if (m === 'start') { osend({ t: 'start' }); return true; }
    if (m === 'rematch') { closeModal(); osend({ t: 'rematch' }); return true; }
    if (m === 'oleave') { leaveOnline(); return true; }
    if (m === 'copy') {
      const inp = $('oLink');
      const done = () => { b.textContent = 'Lien copié'; };
      try { navigator.clipboard.writeText(inp.value).then(done, () => { inp.select(); }); } catch (e) { inp.select(); }
      return true;
    }
    return false;
  }

  function applyFour(on) { document.documentElement.classList.toggle('four', !!on); }
  applyFour(load('atoutlibre.cfg', {}).quatre);


  /* ---------- Menu d'accueil ---------- */
  const c0 = load('atoutlibre.cfg', {});
  const homeSel = { mode: c0.mode || 'coinche', level: c0.level || 'moyen', target: c0.target || 1000 };
  function homeH() {
    const seg = (key, opts) => `<div class="seg" role="group">${opts.map(([v, l]) => `<button type="button" data-h="set" data-k="${key}" data-v="${v}" aria-pressed="${String(homeSel[key]) === String(v)}">${l}</button>`).join('')}</div>`;
    let resume = '';
    if (online && online.code && online.started) resume = `<div class="resume"><span>Vous êtes assis à la table <b>${esc(online.code)}</b>.</span><span class="row"><button class="btn" data-h="leave">Quitter la table</button><button class="btn gold" data-h="resume">Revenir à la table</button></span></div>`;
    else if (!online && G && G.R && G.phase !== 'gameEnd' && (G.roundNo > 1 || G.R.played.length > 0)) resume = `<div class="resume"><span>Partie en cours contre les bots : ${G.cfg.mode === 'coinche' ? 'coinche' : 'belote classique'}, nous <b>${G.scores[0]}</b>, eux <b>${G.scores[1]}</b>, en ${G.cfg.target} points.</span><button class="btn gold" data-h="resume">Reprendre la partie</button></div>`;
    const friends = serverURL()
      ? `<div class="go"><button class="btn" data-h="create">Créer une table</button><button class="btn ghost" data-h="join">Rejoindre avec un code</button></div>`
      : `<p>Le jeu en ligne se lance depuis la version hébergée : <a href="https://atout-libre.onrender.com/">atout-libre.onrender.com</a></p>`;
    return `<div class="hin">
      <div class="htop"><div class="fan" aria-hidden="true">${['JH', 'JS', 'JD', 'JC'].map((c, i) => cardH(c, { attrs: `style="--r:${(i - 1.5) * 10}deg"` })).join('')}</div>
        <div><h1>Atout Libre</h1><p class="tag">La belote et la coinche, sans pièces ni limites.</p></div></div>
      ${resume}
      <div class="modes">
        <section class="mode"><h2>Contre les bots</h2><p>Vous faites équipe avec le bot assis en face, contre les deux autres.</p>
          <div class="lbl">Variante</div>${seg('mode', [['coinche', 'Coinche'], ['classique', 'Belote classique']])}
          <div class="lbl">Niveau des bots</div>${seg('level', [['facile', 'Débutant'], ['moyen', 'Moyen'], ['expert', 'Expert']])}
          <div class="lbl">Partie en</div>${seg('target', [[501, '501'], [1000, '1000'], [1500, '1500'], [2000, '2000']])}
          <div class="go"><button class="btn" data-h="play">Nouvelle partie</button></div></section>
        <section class="mode"><h2>Entre amis, en ligne</h2><p>Jusqu’à quatre joueurs ; les places libres sont tenues par des bots.</p><ol class="steps"><li>Créez une table et choisissez la variante.</li><li>Envoyez le code à 4 lettres ou le lien à vos amis.</li><li>Choisissez vos places, puis lancez la partie.</li></ol><p class="note">Une coupure ? Un bot joue pour vous jusqu’à votre retour.</p>${friends}</section>
      </div>
      <div class="hfoot"><button class="btn" data-h="rules">Règles</button><button class="btn" data-h="stats">Statistiques</button></div></div>`;
  }
  function showHome() {
    clearTimeout(timer);
    homeOpen = true;
    if (modalKind !== 'online') closeModal();
    $('home').innerHTML = homeH();
    $('home').hidden = false;
  }
  function hideHome() { homeOpen = false; $('home').hidden = true; }
  $('home').addEventListener('click', e => {
    const b = e.target.closest('[data-h]');
    if (!b) return;
    const h = b.dataset.h;
    if (h === 'set') {
      homeSel[b.dataset.k] = b.dataset.k === 'target' ? Number(b.dataset.v) : b.dataset.v;
      b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    } else if (h === 'play') {
      const cfg = Object.assign(load('atoutlibre.cfg', {}), homeSel);
      save('atoutlibre.cfg', cfg);
      if (online) leaveOnline();
      hideHome();
      newGame(cfg);
    } else if (h === 'resume') {
      hideHome();
      if (online) { render(); if (G.phase === 'roundEnd' || G.phase === 'gameEnd') showResult(); }
      else step();
    } else if (h === 'leave') { leaveOnline(); showHome(); }
    else if (h === 'create' || h === 'join') showOnline(null, h);
    else if (h === 'rules') showRules();
    else if (h === 'stats') showStats();
  });

  /* ---------- Démarrage ---------- */
  function valid(d) { return d && d.v === 1 && d.R && Array.isArray(d.scores) && d.cfg; }
  function start(data) {
    const saved = load('atoutlibre.game', null);
    if (valid(data)) G = data;
    else if (valid(saved)) G = saved;
    if (!G) { G = B.newGame(load('atoutlibre.cfg', {})); B.startRound(G); }
    showHome();
    render();
    // lien d'invitation ?table=CODE, ou reprise d'une table en cours
    let code = null;
    try { code = new URLSearchParams(location.search).get('table'); } catch (e) { /* pas d'adresse */ }
    const sv = load('atoutlibre.online', null);
    if (code && /^[A-Za-z]{4}$/.test(code)) {
      code = code.toUpperCase();
      if (sv && sv.code === code && serverURL()) connect(() => ({ t: 'join', code, token: sv.token, name: myName() }));
      else showOnline(code);
    } else if (sv && sv.code && serverURL()) {
      online = { retry: 0, token: sv.token };
      connect(() => ({ t: 'join', code: sv.code, token: sv.token, name: myName() }));
    }
  }
  if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(() => (online ? null : G));
  if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(start);
  else start(window.claude && window.claude.hot ? window.claude.hot.data : null);
}
