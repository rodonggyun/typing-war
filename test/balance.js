// 같은 타수로 한 유닛만 뽑았을 때의 승률을 비교한다: node test/balance.js
const S = require('../public/js/sim.js');
const CPM = 250, DT = 0.05, N = 14;

function duel(a, b) { // a, b: UNITS 배열(섞어 뽑기 가능)
  const g = new S.Game([{ name: 'a', team: 0 }, { name: 'b', team: 1 }], 1);
  const next = [0, 1].map(() => 0), pick = [a, b].map(p => p[Math.floor(Math.random() * p.length)]);
  [0, 1].forEach(i => { next[i] = (pick[i].strokes + 1) / (CPM / 60); });
  while (!g.over) {
    [0, 1].forEach(i => {
      if (g.time < next[i]) return;
      const r = g.command(i, pick[i].word);
      if (!r.ok) return;
      pick[i] = [a, b][i][Math.floor(Math.random() * [a, b][i].length)];
      next[i] = g.time + (pick[i].strokes + 1) / (CPM / 60) + 0.25;
    });
    g.step(DT);
  }
  return { w: g.over.winner, t: g.time };
}
const mix = S.UNITS;
console.log('유닛'.padEnd(12), '타수', ' vs병사', ' vs섞기', ' 평균시간');
for (const u of S.UNITS) {
  const rate = foe => { let w = 0, t = 0; for (let i = 0; i < N; i++) { const r = i % 2 ? duel([u], foe) : duel(foe, [u]); if (r.w === (i % 2 ? 0 : 1)) w++; t += r.t; } return [Math.round(w / N * 100), Math.round(t / N)]; };
  const [a] = rate([S.UNITS[0]]), [b, t] = rate(mix);
  console.log(u.id.padEnd(12), String(u.strokes).padStart(4), String(a).padStart(7) + '%', String(b).padStart(6) + '%', String(t).padStart(6) + '초');
}
for (const n of [1, 2, 4]) for (const d of Object.keys(S.DIFF)) {
  let t = 0; const win = [0, 0, 0];
  for (let i = 0; i < 6; i++) {
    const g = new S.Game([...Array(n * 2)].map((_, k) => ({ team: k % 2, bot: d })), n);
    while (!g.over) g.step(DT);
    t += g.time; win[g.over.winner < 0 ? 2 : g.over.winner]++;
  }
  console.log(`${n}대${n} ${S.DIFF[d].name}: 평균 ${Math.round(t / 6)}초, 승 ${win.join('/')}`);
}
