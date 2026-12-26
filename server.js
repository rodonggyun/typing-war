// 타자전쟁 서버: 홈페이지 파일 제공 + 실시간 대전방
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { WebSocketServer } = require('ws');
const Sim = require('./public/js/sim.js');

const PORT = process.env.PORT || 3000;
const ROOT = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png' };
const TICK = 50, SNAP_EVERY = 2, MAX_ROOMS = 200;

const server = http.createServer((req, res) => {
  let p;
  try { p = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400); return res.end(); }
  if (p === '/healthz') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
  if (p === '/') p = '/index.html';
  const file = path.normalize(path.join(ROOT, p));
  if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('페이지를 찾을 수 없습니다.'); }
    const head = { 'Content-Type': (TYPES[path.extname(file)] || 'application/octet-stream') + '; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', Vary: 'Accept-Encoding' };
    if (!/\bgzip\b/.test(req.headers['accept-encoding'] || '')) { res.writeHead(200, head); return res.end(data); }
    zlib.gzip(data, (e, zipped) => { if (!e) head['Content-Encoding'] = 'gzip'; res.writeHead(200, head); res.end(e ? data : zipped); });
  });
});

const rooms = new Map();
const wss = new WebSocketServer({
  server, maxPayload: 4096,
  // 전투 화면 데이터는 비슷한 내용이 반복돼 압축하면 약 1/7로 줄어든다 (호스팅 전송량 절약)
  perMessageDeflate: { threshold: 256, serverMaxWindowBits: 13, zlibDeflateOptions: { level: 4, memLevel: 7 } }
});
const send = (ws, m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
const cleanName = n => String(n || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 10) || '이름없음';
const validSize = n => Math.max(1, Math.min(4, parseInt(n, 10) || 1));
const validDiff = d => (Object.hasOwn(Sim.DIFF, d) ? d : 'normal');

class Room {
  constructor(code, opt) {
    this.code = code;
    this.size = validSize(opt.size);
    this.open = opt.open !== false;   // 방 목록에 공개
    this.fill = opt.fill !== false;   // 빈자리를 컴퓨터로 채움
    this.diff = validDiff(opt.diff);
    this.auto = !!opt.auto;           // 빠른 대전: 자리가 차면 자동 시작
    this.members = [];                // {ws, name, team}
    this.game = null;
  }
  count(team) { return this.members.filter(m => m.team === team).length; }
  broadcast(m) { const s = JSON.stringify(m); for (const x of this.members) if (x.ws.readyState === 1) x.ws.send(s); }
  state() {
    return { t: 'room', code: this.code, size: this.size, open: this.open, fill: this.fill, diff: this.diff, auto: this.auto,
      members: this.members.map(m => ({ name: m.name, team: m.team })) };
  }
  sync() { const s = this.state(); this.members.forEach((m, i) => send(m.ws, { ...s, you: i, host: i === 0 })); }
  add(ws) {
    if (this.game) return '이미 전투가 시작된 방입니다.';
    if (this.members.length >= this.size * 2) return '방이 가득 찼습니다.';
    this.members.push({ ws, name: ws.name, team: this.count(0) <= this.count(1) && this.count(0) < this.size ? 0 : 1 });
    ws.room = this;
    this.sync(); pushRooms();
    if (this.auto && this.members.length === this.size * 2) this.start();
    return null;
  }
  remove(ws) {
    const i = this.members.findIndex(m => m.ws === ws);
    if (i < 0) return;
    const [m] = this.members.splice(i, 1);
    ws.room = null;
    if (this.game && m.index != null) { // 전투 중에 나가면 컴퓨터가 이어받는다
      const p = this.game.players[m.index];
      p.bot = this.diff; p.plan = null;
      this.broadcast({ t: 'note', text: `${m.name} 님이 나가서 컴퓨터가 이어받았습니다.` });
    }
    if (!this.members.length) { this.stop(); rooms.delete(this.code); } else if (!this.game) this.sync();
    pushRooms();
  }
  start() {
    if (this.game) return null;
    if (!this.fill && !(this.count(0) && this.count(1))) return '양 팀에 한 명 이상 있어야 시작할 수 있습니다.';
    const players = [];
    for (const m of this.members) { m.index = players.length; players.push({ name: m.name, team: m.team }); }
    if (this.fill) for (const team of [0, 1]) for (let k = this.count(team); k < this.size; k++) players.push({ team, bot: this.diff });
    this.game = new Sim.Game(players, this.size);
    this.members.forEach(m => send(m.ws, { t: 'start', you: m.index, team: m.team, size: this.size }));
    let n = 0, last = Date.now() + 3000, acc = 0; // 3초 카운트다운
    this.timer = setInterval(() => {
      const now = Date.now();
      if (now < last) return;
      acc = Math.min(acc + now - last, 500); last = now;
      while (acc >= TICK && !this.game.over) { this.game.step(TICK / 1000); acc -= TICK; n++; }
      if (n >= SNAP_EVERY || this.game.over) { n = 0; this.broadcast({ t: 'snap', s: this.game.snapshot() }); }
      if (this.game.over) { this.stop(); this.auto = false; this.sync(); pushRooms(); }
    }, TICK / 2);
    this.began = Date.now() + 3000;
    pushRooms();
    return null;
  }
  stop() { clearInterval(this.timer); this.game = null; this.members.forEach(m => { m.index = null; }); }
}

function roomList() {
  return [...rooms.values()].filter(r => r.open && !r.game && r.members.length < r.size * 2).slice(0, 30)
    .map(r => ({ code: r.code, size: r.size, host: r.members[0] ? r.members[0].name : '', n: r.members.length }));
}
function pushRooms() {
  const m = { t: 'rooms', list: roomList(), online: wss.clients.size };
  for (const ws of wss.clients) if (!ws.room) send(ws, m);
}
function newRoom(opt) {
  if (rooms.size >= MAX_ROOMS) return null;
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let code;
  do code = Array.from({ length: 4 }, () => abc[Math.floor(Math.random() * abc.length)]).join(''); while (rooms.has(code));
  const r = new Room(code, opt);
  rooms.set(code, r);
  return r;
}

wss.on('connection', ws => {
  ws.name = '이름없음'; ws.alive = true; ws.rate = 0; ws.room = null;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('error', () => {});
  ws.on('close', () => { if (ws.room) ws.room.remove(ws); else pushRooms(); });
  ws.on('message', raw => {
    if (++ws.rate > 60) return; // 초당 메시지 제한
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    const room = ws.room, host = room && room.members[0].ws === ws;
    const enter = r => {
      if (!r) return send(ws, { t: 'err', text: '방을 찾을 수 없습니다. 코드를 확인해 주세요.' });
      if (room) room.remove(ws);
      const e = r.add(ws);
      if (e) send(ws, { t: 'err', text: e });
    };
    switch (m.t) {
      case 'hello': ws.name = cleanName(m.name); if (!room) send(ws, { t: 'rooms', list: roomList(), online: wss.clients.size }); break;
      case 'create': {
        if (room) room.remove(ws);
        const r = newRoom(m);
        if (r) r.add(ws); else send(ws, { t: 'err', text: '지금은 방이 너무 많습니다. 잠시 뒤 다시 시도해 주세요.' });
        break;
      }
      case 'join': enter(rooms.get(String(m.code || '').toUpperCase().trim())); break;
      case 'quick': {
        const size = validSize(m.size);
        enter([...rooms.values()].find(r => r !== room && r.open && r.auto && !r.game && r.size === size && r.members.length < size * 2)
          || newRoom({ size, open: true, fill: true, auto: true, diff: 'normal' }));
        break;
      }
      case 'team': {
        const me = room && !room.game && room.members.find(x => x.ws === ws);
        if (!me) break;
        if (room.count(1 - me.team) >= room.size) { send(ws, { t: 'err', text: '상대 팀 자리가 가득 찼습니다.' }); break; }
        me.team = 1 - me.team; room.sync();
        break;
      }
      case 'set':
        if (!host || room.game) break;
        if ('fill' in m) room.fill = !!m.fill;
        if ('diff' in m) room.diff = validDiff(m.diff);
        room.sync();
        break;
      case 'start': if (host) { const e = room.start(); if (e) send(ws, { t: 'err', text: e }); } break;
      case 'leave': if (room) room.remove(ws); send(ws, { t: 'rooms', list: roomList(), online: wss.clients.size }); break;
      case 'pick': { // 증강 카드를 눌렀을 때
        const me = room && room.game && Date.now() >= room.began && room.members.find(x => x.ws === ws);
        if (me && me.index != null) room.game.choose(me.index, m.n | 0);
        break;
      }
      case 'cmd': {
        const me = room && room.game && Date.now() >= room.began && room.members.find(x => x.ws === ws);
        if (me && me.index != null) send(ws, { t: 'ack', r: room.game.command(me.index, String(m.text || '').slice(0, 800)) });
        break;
      }
    }
  });
  pushRooms();
});
setInterval(() => { for (const ws of wss.clients) ws.rate = 0; }, 1000);
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 25000);

// 호스팅이 새 버전으로 바꾸거나 재시작할 때 접속을 정리하고 끝낸다
process.on('SIGTERM', () => {
  for (const ws of wss.clients) ws.close(1001);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
});

server.listen(PORT, () => console.log(`타자전쟁 서버가 켜졌습니다: http://localhost:${PORT}`));
