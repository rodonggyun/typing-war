// 실제 접속으로 온라인 대전을 끝까지 확인한다: npm test
const { spawn } = require('child_process');
const WebSocket = require('ws'), S = require('../public/js/sim.js'), assert = require('assert');
const PORT = 3999, srv = spawn(process.execPath, [require('path').join(__dirname, '../server.js')], { env: { ...process.env, PORT } });
const wait = ms => new Promise(r => setTimeout(r, ms));
class C {
  constructor(name) { this.log = []; this.ws = new WebSocket('ws://localhost:' + PORT); this.ws.on('message', d => { const m = JSON.parse(d); this[m.t] = m; this.log.push(m.t); }); this.ready = new Promise(r => this.ws.on('open', () => { this.send({ t: 'hello', name }); r(); })); }
  send(m) { this.ws.send(JSON.stringify(m)); }
}
(async () => {
  await wait(700);
  const c = Array.from({ length: 9 }, (_, i) => new C('P' + i)); await Promise.all(c.map(x => x.ready));
  // 4대4: 8명 입장, 9번째는 거절
  c[0].send({ t: 'create', size: 4, fill: false }); await wait(150);
  const code = c[0].room.code;
  for (let i = 1; i < 9; i++) { c[i].send({ t: 'join', code: code.toLowerCase() }); await wait(30); }
  await wait(150);
  assert.equal(c[0].room.members.length, 8); assert.equal(c[0].room.members.filter(m => m.team).length, 4); assert.match(c[8].err.text, /가득/);
  c[3].send({ t: 'start' }); await wait(100); assert(!c[3].start, '방장이 아니면 시작 불가');
  c[0].send({ t: 'start' }); await wait(200); assert(c.slice(0, 8).every(x => x.start));
  c[0].send({ t: 'cmd', text: '병사' }); await wait(100); assert(!c[0].ack, '카운트다운 중 입력 무시');
  await wait(3100);
  c[1].send({ t: 'cmd', text: '병사' }); c[2].send({ t: 'cmd', text: '벙사' }); c[4].send({ t: 'cmd', text: S.UNITS[11].word }); await wait(300);
  assert(c[1].ack.r.ok); assert.equal(c[2].ack.r.reason, 'miss'); assert(c[4].ack.r.ok);
  assert.deepEqual(c[5].snap.s.u.map(u => u[1]).sort((a, b) => a - b), [0, 11]);
  for (let i = 0; i < 4; i++) c[4].send({ t: 'cmd', text: S.UNITS[11].word }); await wait(200); assert.equal(c[4].ack.r.reason, 'fast');
  c[1].ws.close(); await wait(300); assert.match(c[0].note.text, /P1/); assert.equal(c[0].snap.s.p[1][2], 1);
  console.log('4대4 방, 소환, 오타, 속도 제한, 이탈 처리 통과');
  // 빠른 대전 1대1 자동 시작
  const a = new C('A'), b = new C('B'); await Promise.all([a.ready, b.ready]);
  a.send({ t: 'quick', size: 1 }); await wait(100); b.send({ t: 'quick', size: 1 }); await wait(300);
  assert(a.start && b.start && a.start.team !== b.start.team); await wait(3000);
  const t0 = Date.now(); // A만 계속 소환해 성을 무너뜨린다
  while (!(a.snap && a.snap.s.over) && Date.now() - t0 < 120000) { a.send({ t: 'cmd', text: S.UNITS[11].word }); await wait(2500); }
  assert(a.snap.s.over && b.snap.s.over); assert.equal(a.snap.s.over.winner, a.start.team);
  await wait(200); assert.equal(a.log.at(-1) === 'room' || a.log.includes('room'), true);
  a.send({ t: 'start' }); await wait(200); assert.equal(a.log.filter(t => t === 'start').length, 2);
  console.log(`빠른 대전 자동 시작, 승패(${Math.round((Date.now() - t0) / 1000)}초), 재대결 통과`);
  // 잘못된 메시지에도 서버가 버틴다
  a.ws.send('garbage'); a.ws.send('null'); a.send({ t: 'create', size: 'x', diff: '__proto__' }); await wait(200); assert.equal(a.room.diff, 'normal');
  const r = await fetch(`http://localhost:${PORT}/..%2fserver.js`); assert(r.status >= 400);
  console.log('잘못된 입력 방어 통과');
  const h = await fetch(`http://localhost:${PORT}/healthz`); assert.equal(await h.text(), 'ok');
  const js = await fetch(`http://localhost:${PORT}/js/sim.js`); assert.equal(js.headers.get('content-encoding'), 'gzip'); assert.match(await js.text(), /병사/);
  assert.match(a.ws.extensions, /permessage-deflate/);
  console.log('상태 확인, 압축 통과');
  srv.kill(); process.exit(0);
})().catch(e => { console.error(e); srv.kill(); process.exit(1); });
