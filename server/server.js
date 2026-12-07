/* Atout Libre — serveur de jeu en ligne.
   Sert les fichiers du jeu et arbitre les parties : le moteur tourne ici,
   chaque joueur ne reçoit que sa propre main. Les places vides sont tenues par des bots. */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const B = require('../engine.js');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT) || 8080;
const DELAY = { lent: 1150, normal: 750, rapide: 380 };
const BOT_NAMES = ['Inès', 'Hugo', 'Léa', 'Malik'];
const MAX_ROOMS = 500;
const IDLE_MS = 30 * 60 * 1000;
const PUBLIC = {
  '/index.html': 'text/html; charset=utf-8',
  '/engine.js': 'text/javascript; charset=utf-8',
  '/app.js': 'text/javascript; charset=utf-8',
  '/config.js': 'text/javascript; charset=utf-8',
  '/sw.js': 'text/javascript; charset=utf-8',
  '/manifest.webmanifest': 'application/manifest+json',
  '/icons/icon-192.png': 'image/png',
  '/icons/icon-512.png': 'image/png',
  '/icons/icon.svg': 'image/svg+xml'
};

/* ---------- Fichiers statiques ---------- */
const server = http.createServer((req, res) => {
  let u;
  try { u = new URL(req.url, 'http://x').pathname; } catch (e) { res.writeHead(400); res.end(); return; }
  if (u === '/health') { res.writeHead(200, { 'Content-Type': 'text/plain' }); res.end('ok'); return; }
  if (u === '/config.js') {
    res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-cache' });
    res.end('window.ATOUT_SAME_ORIGIN = true;');
    return;
  }
  if (u === '/') u = '/index.html';
  const type = PUBLIC[u];
  if (!type) { res.writeHead(404); res.end('Introuvable'); return; }
  fs.readFile(path.join(ROOT, u), (err, data) => {
    if (err) { res.writeHead(404); res.end('Introuvable'); return; }
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

/* ---------- Tables ---------- */
const rooms = new Map();
function newCode() {
  const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  for (;;) {
    let c = '';
    for (let i = 0; i < 4; i++) c += L[crypto.randomInt(L.length)];
    if (!rooms.has(c)) return c;
  }
}
const cleanName = n => String(n || '').replace(/[^\p{L}\p{N} _.\-]/gu, '').trim().slice(0, 16) || 'Joueur';
function cleanCfg(c) {
  c = c || {};
  return {
    mode: c.mode === 'classique' ? 'classique' : 'coinche',
    target: [501, 701, 1000, 1500, 2000].includes(Number(c.target)) ? Number(c.target) : 1000,
    level: ['facile', 'moyen', 'expert'].includes(c.level) ? c.level : 'moyen',
    annonces: c.annonces !== false,
    speed: ['lent', 'normal', 'rapide'].includes(c.speed) ? c.speed : 'normal',
    sound: true
  };
}
const humans = room => room.seats.filter(Boolean);
const isBot = (room, p) => !room.seats[p] || !room.seats[p].ws;

function send(ws, msg) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg)); }
function roomInfo(room, me) {
  return {
    t: 'room', code: room.code, me, started: !!room.G, cfg: room.cfg,
    host: room.seats[me] && room.seats[me].token === room.host,
    seats: room.seats.map((s, i) => s
      ? { name: s.name, bot: false, connected: !!s.ws, host: s.token === room.host, ready: !!s.ready }
      : { name: BOT_NAMES[i], bot: true, connected: true, host: false, ready: true })
  };
}

// Vue de la partie pour un joueur : sièges tournés pour qu'il soit en bas (0) et dans l'équipe 0,
// mains des autres masquées.
function viewFor(G0, me) {
  const G = JSON.parse(JSON.stringify(G0));
  const rot = p => (p === null || p === undefined ? p : (p - me + 4) % 4);
  const ft = t => (t === null || t === undefined ? t : me % 2 ? 1 - t : t);
  const sw = a => (me % 2 ? [a[1], a[0]] : a);
  const ra = a => [0, 1, 2, 3].map(i => a[(i + me) % 4]);
  G.scores = sw(G.scores);
  G.dealer = rot(G.dealer);
  G.winner = ft(G.winner);
  G.history = G.history.map(h => Object.assign({}, h, { add: sw(h.add), taker: rot(h.taker) }));
  const R = G.R;
  if (R) {
    R.hands = ra(R.hands).map((h, i) => (i === 0 ? h : h.map(() => 'XX')));
    R.deck = [];
    R.first = rot(R.first); R.turn = rot(R.turn); R.taker = rot(R.taker);
    R.belote = R.beloteSaid.length || R.result ? rot(R.belote) : null;
    R.voids = ra(R.voids);
    R.trick = R.trick.map(x => ({ p: rot(x.p), c: x.c }));
    R.won = sw(R.won); R.tricksWon = sw(R.tricksWon);
    R.annTeam = ft(R.annTeam); R.der = ft(R.der);
    R.ann = R.ann.map(a => Object.assign({}, a, { p: rot(a.p) }));
    if (R.lastTrick) R.lastTrick = Object.assign({}, R.lastTrick, { winner: rot(R.lastTrick.winner), trick: R.lastTrick.trick.map(x => ({ p: rot(x.p), c: x.c })) });
    const said = {};
    for (const k in R.said) said[rot(Number(k))] = R.said[k];
    R.said = said;
    R.log = R.log.map(l => ({ p: rot(l.p), text: l.text }));
    if (R.best) R.best = Object.assign({}, R.best, { seat: rot(R.best.seat) });
    if (R.result) {
      const r = R.result;
      R.result = Object.assign({}, r, { T: ft(r.T), D: ft(r.D), cards: sw(r.cards), ann: sw(r.ann), bel: sw(r.bel), tot: sw(r.tot), add: sw(r.add), capot: ft(r.capot), taker: rot(r.taker) });
    }
  }
  return G;
}
function broadcast(room) {
  room.seats.forEach((s, i) => {
    if (!s || !s.ws) return;
    send(s.ws, roomInfo(room, i));
    if (room.G) send(s.ws, { t: 'state', G: viewFor(room.G, i) });
  });
}

/* ---------- Déroulement ---------- */
function act(room, f) {
  try { f(); } catch (e) { console.error('[' + room.code + ']', e.message); }
  room.last = Date.now();
  if (room.G.phase === 'roundEnd' && room.endedRound !== room.G.roundNo) {
    room.endedRound = room.G.roundNo;
    room.seats.forEach(s => { if (s) s.ready = false; });
  }
  schedule(room);
  broadcast(room);
}
function schedule(room) {
  clearTimeout(room.timer);
  const G = room.G;
  if (!G) return;
  const R = G.R;
  const d = DELAY[G.cfg.speed] || 750;
  const slow = p => (room.seats[p] ? d * 2 : d); // joueur déconnecté : on lui laisse un peu de temps
  if (G.phase === 'bid' && isBot(room, R.turn)) {
    room.timer = setTimeout(() => act(room, () => { const p = R.turn; B.applyBid(G, p, B.botBid(G, p)); }), slow(R.turn));
  } else if (G.phase === 'play') {
    if (R.pending) room.timer = setTimeout(() => act(room, () => B.collectTrick(G)), d * 1.3);
    else if (isBot(room, R.turn)) {
      const first = R.tricks === 0 && R.trick.length === 0 && R.ann.length;
      room.timer = setTimeout(() => act(room, () => { const p = R.turn; B.playCard(G, p, B.botPlay(G, p)); }), first ? d * 2.2 : slow(R.turn));
    }
  } else if (G.phase === 'redeal') {
    room.timer = setTimeout(() => act(room, () => { G.roundNo--; B.startRound(G); }), 1700);
  } else if (G.phase === 'roundEnd') {
    const waiting = room.seats.filter(s => s && s.ws && !s.ready);
    if (!waiting.length) room.timer = setTimeout(() => act(room, () => B.startRound(G)), 300);
    else room.timer = setTimeout(() => act(room, () => B.startRound(G)), 60000); // on n'attend pas indéfiniment
  }
}
function startGame(room) {
  room.G = B.newGame(room.cfg);
  room.endedRound = null;
  act(room, () => B.startRound(room.G));
}

/* ---------- Messages ---------- */
function seatOf(room, ws) { return room.seats.findIndex(s => s && s.ws === ws); }
function leave(ws) {
  const room = ws.room;
  if (!room) return;
  const p = seatOf(room, ws);
  ws.room = null;
  if (p < 0) return;
  if (!room.G) {
    const tok = room.seats[p].token;
    room.seats[p] = null;
    if (room.host === tok) { const h = humans(room)[0]; room.host = h ? h.token : null; }
  } else room.seats[p].ws = null;
  if (!humans(room).some(s => s.ws)) { room.emptySince = Date.now(); }
  if (room.G) schedule(room);
  broadcast(room);
}
function join(ws, room, name, token) {
  let p = token ? room.seats.findIndex(s => s && s.token === token) : -1;
  if (p >= 0) {
    if (room.seats[p].ws && room.seats[p].ws !== ws) { const old = room.seats[p].ws; old.room = null; send(old, { t: 'kicked', msg: 'Connecté depuis un autre appareil.' }); old.close(); }
    room.seats[p].ws = ws;
    if (name) room.seats[p].name = cleanName(name);
  } else {
    p = [0, 2, 1, 3].find(i => !room.seats[i]);
    if (p === undefined) { send(ws, { t: 'error', msg: 'Cette table est complète.' }); return; }
    token = crypto.randomBytes(12).toString('hex');
    room.seats[p] = { name: cleanName(name), token, ws, ready: false };
    if (!room.host) room.host = token;
  }
  ws.room = room;
  room.emptySince = null;
  room.last = Date.now();
  send(ws, { t: 'joined', code: room.code, token });
  if (room.G) schedule(room);
  broadcast(room);
}
function handle(ws, msg) {
  if (!msg || typeof msg.t !== 'string') return;
  if (msg.t === 'ping') { send(ws, { t: 'pong' }); return; }
  if (msg.t === 'create') {
    if (rooms.size >= MAX_ROOMS) { send(ws, { t: 'error', msg: 'Trop de tables ouvertes, réessayez plus tard.' }); return; }
    leave(ws);
    const room = { code: newCode(), cfg: cleanCfg(msg.cfg), seats: [null, null, null, null], host: null, G: null, timer: null, last: Date.now() };
    rooms.set(room.code, room);
    join(ws, room, msg.name, null);
    return;
  }
  if (msg.t === 'join') {
    const room = rooms.get(String(msg.code || '').toUpperCase().trim());
    if (!room) { send(ws, { t: 'error', msg: 'Aucune table avec ce code.' }); return; }
    if (ws.room !== room) leave(ws);
    join(ws, room, msg.name, typeof msg.token === 'string' ? msg.token : null);
    return;
  }
  const room = ws.room;
  if (!room) return;
  const p = seatOf(room, ws);
  if (p < 0) return;
  const me = room.seats[p];
  room.last = Date.now();
  if (msg.t === 'leave') { leave(ws); if (room.G && room.seats[p]) { room.seats[p] = null; if (room.host === me.token) { const h = humans(room)[0]; room.host = h ? h.token : null; } schedule(room); broadcast(room); } return; }
  if (msg.t === 'sit' && !room.G) {
    const to = Number(msg.seat);
    if ([0, 1, 2, 3].includes(to) && !room.seats[to]) { room.seats[to] = me; room.seats[p] = null; broadcast(room); }
    return;
  }
  if (msg.t === 'start' && !room.G && me.token === room.host) { startGame(room); return; }
  if (msg.t === 'rematch' && room.G && room.G.phase === 'gameEnd' && me.token === room.host) { startGame(room); return; }
  if (!room.G) return;
  const G = room.G;
  if (msg.t === 'bid' && G.phase === 'bid' && G.R.turn === p) {
    const a = msg.act || {};
    act(room, () => B.applyBid(G, p, { type: String(a.type), suit: a.suit, value: Number(a.value) }));
    return;
  }
  if (msg.t === 'play' && G.phase === 'play' && G.R.turn === p && !G.R.pending) {
    act(room, () => B.playCard(G, p, String(msg.card)));
    return;
  }
  if (msg.t === 'next' && G.phase === 'roundEnd') { me.ready = true; schedule(room); broadcast(room); return; }
  if (msg.t === 'emote') {
    const e = String(msg.e || '').slice(0, 24);
    room.seats.forEach((s, i) => { if (s && s.ws) send(s.ws, { t: 'emote', p: (p - i + 4) % 4, e }); });
  }
}

/* ---------- WebSocket ---------- */
const wss = new WebSocketServer({ server, maxPayload: 4096 });
wss.on('connection', ws => {
  ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('message', data => {
    let msg;
    try { msg = JSON.parse(data); } catch (e) { return; }
    try { handle(ws, msg); } catch (e) { console.error(e); }
  });
  ws.on('close', () => leave(ws));
});
setInterval(() => {
  for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); }
  const now = Date.now();
  for (const [code, room] of rooms) {
    const empty = !humans(room).some(s => s.ws);
    if ((empty && room.emptySince && now - room.emptySince > 10 * 60 * 1000) || now - room.last > IDLE_MS * 4 || (!humans(room).length)) {
      clearTimeout(room.timer);
      rooms.delete(code);
    }
  }
}, 25000);

if (require.main === module) server.listen(PORT, () => console.log('Atout Libre en écoute sur le port ' + PORT));
module.exports = { server, rooms, viewFor };
