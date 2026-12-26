/* 타자전쟁 - 전장 그리기. 그림 파일 없이 전부 코드로 그립니다. */
(function () {
  'use strict';
  const { WORLD, CASTLES, UNITS, UX, UY } = Sim;
  const INK = '#22301f';
  const TEAM = [
    { main: '#2d6cdf', dark: '#1b4596', light: '#8db8ff' },
    { main: '#e0452f', dark: '#96261a', light: '#ffab98' }
  ];
  const SKIN = '#f6cfa2', STEEL = '#cfd8dc', WOOD = '#8a5a33';
  const TAU = Math.PI * 2;

  // ---------- 도형 도우미 ----------
  function blob(c, fill, path, w) {
    c.beginPath(); path(c); c.fillStyle = fill; c.fill();
    if (w !== 0) { c.lineWidth = w || 2.4; c.strokeStyle = INK; c.stroke(); }
  }
  const circ = (x, y, r) => c => c.arc(x, y, r, 0, TAU);
  const ell = (x, y, a, b, rot) => c => c.ellipse(x, y, a, b, rot || 0, 0, TAU);
  const box = (x, y, w, h, r) => c => c.roundRect(x, y, w, h, r || 0);
  const poly = (...p) => c => { c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); };
  function line(c, col, w, ...p) {
    c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.lineWidth = w + 4; c.strokeStyle = INK; c.stroke(); c.lineWidth = w; c.strokeStyle = col; c.stroke();
  }
  function turned(c, x, y, a, f) { c.save(); c.translate(x, y); c.rotate(a); f(); c.restore(); }
  function eyes(c, x, y, col) { c.fillStyle = col || INK; c.beginPath(); c.arc(x, y, 1.9, 0, TAU); c.arc(x + 6, y, 1.9, 0, TAU); c.fill(); }

  // 두 발로 걷는 유닛의 공통 몸통. 발이 (0,0), 오른쪽을 본다.
  function person(c, T, w, o) {
    const s = Math.sin(w * 10) * 5;
    line(c, o.leg || '#4a4238', 5, -5, -14, -5 + s, -2);
    line(c, o.leg || '#4a4238', 5, 5, -14, 5 - s, -2);
    if (o.cape) blob(c, o.cape, poly(-6, -34, -20 - s * 0.5, -6, -2, -10));
    if (o.robe) blob(c, o.body || T.main, poly(-9, -34, 9, -34, 14, -4, -14, -4));
    else blob(c, o.body || T.main, box(-11, -35, 22, 24, 8));
    if (o.belt !== false) { c.fillStyle = o.belt || T.dark; c.fillRect(-10, -19, 20, 4); }
    blob(c, o.skin || SKIN, circ(1, -45, 12.5));
    eyes(c, 3, -45, o.eye);
  }
  const swing = a => (a > 0 ? Math.sin((1 - a) * Math.PI) : 0); // a: 1→0 공격 동작

  const ART = {
    soldier(c, T, w, a) {
      person(c, T, w, {});
      blob(c, T.dark, k => { k.arc(1, -47, 13.5, Math.PI, 0); k.closePath(); });
      turned(c, 10, -26, -0.5 + swing(a) * 1.7, () => { line(c, STEEL, 4, 0, 0, 0, -26); line(c, WOOD, 3, -5, -2, 5, -2); });
      blob(c, T.light, circ(-8, -22, 8)); blob(c, T.dark, circ(-8, -22, 2.5), 0);
    },
    archer(c, T, w, a) {
      person(c, T, w, { body: '#6b8f3a', belt: T.main });
      blob(c, T.main, k => { k.moveTo(-14, -42); k.quadraticCurveTo(-6, -64, 14, -52); k.quadraticCurveTo(2, -52, -14, -42); });
      const p = swing(a) * 7;
      c.beginPath(); c.arc(8, -26, 17, -1.25, 1.25); c.lineWidth = 6; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3; c.strokeStyle = WOOD; c.stroke();
      c.beginPath(); c.moveTo(13, -42); c.lineTo(10 - p, -26); c.lineTo(13, -10); c.lineWidth = 1.4; c.strokeStyle = '#fff'; c.stroke();
    },
    shield(c, T, w, a) {
      person(c, T, w, { body: '#7c8a91' });
      blob(c, STEEL, k => { k.arc(1, -47, 14, Math.PI * 0.95, Math.PI * 0.05); k.closePath(); });
      line(c, T.main, 3, 1, -61, -6, -66);
      const x = 8 + swing(a) * 9;
      blob(c, T.main, k => { k.moveTo(x, -44); k.lineTo(x + 20, -44); k.lineTo(x + 20, -20); k.quadraticCurveTo(x + 18, -6, x + 10, -2); k.quadraticCurveTo(x + 2, -6, x, -20); k.closePath(); }, 3);
      c.fillStyle = '#ffd84d'; c.fillRect(x + 8, -38, 4, 28); c.fillRect(x + 3, -31, 14, 4);
    },
    mage(c, T, w, a) {
      person(c, T, w, { robe: 1, belt: '#ffb52e' });
      blob(c, T.dark, k => { k.moveTo(-18, -50); k.lineTo(20, -52); k.lineTo(8, -57); k.lineTo(-8, -80); k.lineTo(-9, -55); k.closePath(); });
      line(c, WOOD, 3.5, 17, -4, 17, -46);
      flame(c, 17, -53, 8 + swing(a) * 8, w);
    },
    healer(c, T, w, a) {
      person(c, T, w, { robe: 1, body: '#fffdf2', belt: T.main });
      blob(c, T.main, k => { k.arc(0, -46, 15, Math.PI * 0.75, Math.PI * 1.85); k.quadraticCurveTo(4, -50, -4, -36); k.closePath(); });
      line(c, '#ffcf3f', 3.5, 17, -4, 17, -56); line(c, '#ffcf3f', 3.5, 11, -48, 23, -48);
      if (a > 0) { c.globalAlpha = a * 0.6; blob(c, '#fff3a8', circ(17, -50, 18), 0); c.globalAlpha = 1; }
    },
    berserker(c, T, w, a) {
      c.save(); c.scale(1.2, 1.2);
      person(c, T, w, { body: '#d79a66', belt: T.main });
      blob(c, '#c4571d', k => { k.moveTo(-9, -39); k.lineTo(0, -26); k.lineTo(13, -38); k.lineTo(8, -40); k.lineTo(-4, -38); k.closePath(); });
      blob(c, T.main, k => { k.arc(1, -48, 13, Math.PI, 0); k.closePath(); });
      blob(c, '#fff6df', poly(-11, -52, -20, -66, -5, -59)); blob(c, '#fff6df', poly(13, -52, 22, -66, 7, -59));
      turned(c, 10, -26, -0.7 + swing(a) * 2.4, () => {
        line(c, WOOD, 4, 0, 8, 0, -34);
        blob(c, STEEL, k => { k.moveTo(0, -38); k.quadraticCurveTo(20, -46, 20, -28); k.quadraticCurveTo(18, -14, 0, -20); k.closePath(); });
      });
      c.restore();
    },
    cavalry(c, T, w, a) {
      const s = Math.sin(w * 14) * 8;
      for (const [x, k] of [[-20, 1], [-12, -1], [14, -1], [21, 1]]) line(c, '#6e4526', 5, x, -18, x + s * k, -2);
      line(c, '#3d2616', 5, -28, -32, -38, -18 + s * 0.4);
      blob(c, '#94603a', ell(-2, -27, 28, 13));
      blob(c, '#94603a', poly(14, -34, 30, -56, 46, -46, 42, -39, 32, -40, 26, -20));
      line(c, '#3d2616', 4, 15, -38, 28, -56); eyes(c, 34, -48);
      blob(c, T.main, poly(-16, -40, 8, -40, 11, -22, -18, -22));
      c.save(); c.translate(-3, -22); person(c, T, 0, { body: '#7c8a91', leg: T.dark });
      blob(c, STEEL, k => { k.arc(1, -47, 14, Math.PI, 0); k.closePath(); }); line(c, T.main, 4, 0, -61, -12, -64); c.restore();
      turned(c, 8, -44, 0.08, () => { const p = swing(a) * 20; line(c, T.light, 4, -16 + p, 0, 48 + p, 0); blob(c, STEEL, poly(46 + p, -5, 62 + p, 0, 46 + p, 5)); });
    },
    catapult(c, T, w, a) {
      line(c, WOOD, 7, -30, -16, 32, -16);
      blob(c, T.main, poly(-24, -20, 26, -20, 18, -34, -14, -34));
      line(c, WOOD, 6, -12, -20, 4, -48); line(c, WOOD, 6, 20, -20, 4, -48);
      turned(c, 4, -42, -0.9 + swing(a) * 1.7, () => { line(c, '#a8713f', 6, 0, 18, 0, -36); blob(c, '#5b4029', ell(0, -40, 11, 6)); if (a <= 0) blob(c, '#8d9491', circ(0, -46, 8)); });
      for (const x of [-22, 24]) turned(c, x, -11, w * 4, () => { blob(c, '#a8713f', circ(0, 0, 12), 3); line(c, WOOD, 1.5, -8, 0, 8, 0); line(c, WOOD, 1.5, 0, -8, 0, 8); });
    },
    wolf(c, T, w, a) {
      const s = Math.sin(w * 13) * 8, F = '#5d6470';
      line(c, F, 8, -8, -20, -14 + s, -3); line(c, F, 8, 8, -20, 12 - s, -3);
      line(c, F, 7, -14, -26, -32, -34 + s * 0.4);
      blob(c, F, ell(0, -38, 19, 24, 0.35)); blob(c, '#aeb4bb', ell(6, -34, 9, 15, 0.35), 0);
      blob(c, T.main, poly(-14, -26, 14, -20, 10, -10, -14, -14));
      blob(c, F, poly(0, -72, 6, -86, 13, -72)); blob(c, F, poly(12, -72, 20, -84, 22, -68));
      blob(c, F, k => { k.moveTo(-3, -70); k.quadraticCurveTo(10, -80, 24, -68); k.lineTo(40, -60); k.lineTo(37, -52); k.lineTo(20, -48); k.quadraticCurveTo(-4, -48, -3, -70); });
      blob(c, '#fff', poly(26, -52, 29, -45, 32, -53), 0); c.fillStyle = '#ffdc3a'; c.beginPath(); c.arc(17, -64, 3, 0, TAU); c.fill();
      for (const d of [0, 1]) turned(c, 12 - d * 8, -44, 0.5 - swing(a) * (d ? 1.3 : 1.8), () => {
        line(c, F, 8, 0, 0, 24, 6); for (const k of [-5, 0, 5]) line(c, '#ff5a4a', 2, 26, 6 + k, 35, 8 + k * 1.5);
      });
    },
    blade(c, T, w, a) {
      c.save(); c.scale(1.18, 1.18);
      person(c, T, w, { body: '#2b2f3b', cape: T.main, belt: '#ffd84d', leg: '#2b2f3b' });
      blob(c, '#2b2f3b', k => { k.arc(1, -46, 14, Math.PI * 0.85, Math.PI * 0.05); k.lineTo(12, -42); k.lineTo(-10, -42); k.closePath(); });
      c.fillStyle = '#7df3ff'; c.fillRect(1, -46, 11, 3.5); line(c, T.main, 3, -4, -59, -16, -66);
      turned(c, 11, -26, -0.6 + swing(a) * 2, () => {
        blob(c, '#7df3ff', poly(-4, 0, 4, 0, 5, -38, 0, -50, -5, -38)); line(c, '#ffd84d', 3, -8, 0, 8, 0); line(c, '#3d2616', 3, 0, 2, 0, 9);
      });
      c.restore();
    },
    golem(c, T, w, a) {
      const s = Math.sin(w * 5) * 6, R = '#8b9187', D = '#6a7067', b = swing(a);
      blob(c, D, box(-28 + s, -26, 22, 26, 6), 3); blob(c, D, box(8 - s, -26, 22, 26, 6), 3);
      blob(c, D, box(-50, -78 - b * 40, 24, 56, 10), 3);
      blob(c, R, poly(-36, -88, -14, -104, 26, -100, 40, -78, 30, -24, -26, -22), 3);
      blob(c, '#6f9a45', poly(-34, -88, -14, -104, 16, -101, 6, -92, -10, -90, -22, -80), 0);
      blob(c, R, box(-6, -118, 36, 28, 8), 3);
      c.fillStyle = T.light; c.fillRect(6, -107, 7, 7); c.fillRect(19, -107, 7, 7);
      blob(c, T.main, poly(4, -72, 15, -58, 4, -44, -7, -58), 3);
      blob(c, R, box(30, -80 - b * 46, 27, 62, 11), 3);
    },
    dragon(c, T, w, a) {
      const f = Math.sin(w * 6) * 0.45, B = T.main;
      c.translate(0, -34 + Math.sin(w * 6) * 5);
      turned(c, -6, -48, f - 0.25, () => blob(c, T.dark, k => { k.moveTo(0, 0); k.lineTo(-26, -64); k.lineTo(-74, -48); k.quadraticCurveTo(-52, -34, -54, -20); k.quadraticCurveTo(-36, -22, -30, -4); k.closePath(); }, 3));
      blob(c, B, k => { k.moveTo(-20, -40); k.quadraticCurveTo(-64, -34, -84, -2); k.lineTo(-92, -10); k.lineTo(-90, 8); k.lineTo(-72, 4); k.quadraticCurveTo(-46, -14, -8, -16); k.closePath(); }, 3);
      blob(c, B, ell(0, -32, 34, 22, -0.15), 3); blob(c, '#ffd98a', ell(8, -24, 22, 12, -0.15), 0);
      line(c, B, 7, -12, -14, -16, 0); line(c, B, 7, 14, -14, 14, 0);
      blob(c, B, k => { k.moveTo(12, -46); k.quadraticCurveTo(22, -86, 46, -88); k.lineTo(80, -74); k.lineTo(76, -62); k.lineTo(52, -62); k.quadraticCurveTo(42, -56, 32, -22); k.closePath(); }, 3);
      blob(c, '#fff0c9', poly(44, -86, 26, -106, 54, -88)); c.fillStyle = '#ffe45c'; c.beginPath(); c.arc(56, -76, 3.6, 0, TAU); c.fill();
      turned(c, 2, -48, -f + 0.2, () => blob(c, T.light, k => { k.moveTo(0, 0); k.lineTo(-8, -72); k.lineTo(-62, -70); k.quadraticCurveTo(-42, -50, -48, -36); k.quadraticCurveTo(-28, -34, -26, -4); k.closePath(); }, 3));
      if (a > 0) flame(c, 88, -66, 18 * swing(a), w);
    }
  };
  function flame(c, x, y, r, w) {
    if (r < 1) return;
    const j = Math.sin(w * 20) * r * 0.2;
    blob(c, '#ff6a1f', k => { k.moveTo(x, y - r * 1.5 + j); k.quadraticCurveTo(x + r * 1.4, y, x, y + r); k.quadraticCurveTo(x - r * 1.4, y, x, y - r * 1.5 + j); }, 0);
    blob(c, '#ffe06b', circ(x, y + r * 0.3, r * 0.5), 0);
  }

  // ---------- 배경 ----------
  function seeded(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
  const side = (x, y) => -(x - CASTLES[0].x) * UY + (y - CASTLES[0].y) * UX;
  function tree(c, x, y, s, r) {
    c.save(); c.translate(x, y); c.scale(s, s);
    c.fillStyle = 'rgba(20,45,20,.22)'; c.beginPath(); c.ellipse(8, 2, 34, 12, 0, 0, TAU); c.fill();
    blob(c, '#7b5232', box(-6, -26, 12, 28, 3));
    if (r > 0.45) { for (const [k, q] of [[0, 34], [-20, 27], [-39, 19]]) blob(c, ['#2f6b3a', '#37793f', '#428a47'][q === 34 ? 0 : q === 27 ? 1 : 2], poly(-q, -18 + k, q, -18 + k, 0, -58 + k)); }
    else { blob(c, '#4c8f3c', circ(0, -50, 30)); blob(c, '#62a84a', circ(-8, -57, 15), 0); }
    c.restore();
  }
  function background() {
    const cv = document.createElement('canvas'); cv.width = WORLD.w; cv.height = WORLD.h;
    const c = cv.getContext('2d'), R = seeded(20261);
    c.fillStyle = '#86b956'; c.fillRect(0, 0, WORLD.w, WORLD.h);
    for (let i = 0; i < 90; i++) { c.fillStyle = i % 2 ? 'rgba(154,201,98,.5)' : 'rgba(108,163,70,.4)'; c.beginPath(); c.ellipse(R() * WORLD.w, R() * WORLD.h, 60 + R() * 170, 30 + R() * 80, 0, 0, TAU); c.fill(); }
    // 성과 성을 잇는 흙길
    const [A, B] = CASTLES;
    const road = (w, col) => { c.beginPath(); c.moveTo(A.x, A.y + 40); c.bezierCurveTo(A.x + 700, A.y + 60, B.x - 900, B.y - 260, B.x, B.y + 40); c.lineWidth = w; c.lineCap = 'round'; c.strokeStyle = col; c.stroke(); };
    road(250, '#729f49'); road(230, '#d9bd84'); road(180, '#e3cb95');
    for (let i = 0; i < 260; i++) { const t = R(), x = A.x + (B.x - A.x) * t + (R() - 0.5) * 300, y = A.y + (B.y - A.y) * t + (R() - 0.5) * 500; c.strokeStyle = 'rgba(70,120,45,.55)'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 5, y - 8); c.lineTo(x, y); c.lineTo(x + 5, y - 9); c.stroke(); }
    // 호수
    for (const [x, y, a, b] of [[2230, 330, 330, 150], [700, 1480, 300, 130]]) {
      blob(c, '#d9c48d', ell(x, y, a + 22, b + 18), 0); blob(c, '#4fa9c9', ell(x, y, a, b), 0); blob(c, '#73c4db', ell(x - 20, y - 14, a * 0.8, b * 0.68), 0);
      c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 5; c.lineCap = 'round';
      for (let i = 0; i < 9; i++) { const wx = x + (R() - 0.5) * a * 1.2, wy = y + (R() - 0.5) * b; c.beginPath(); c.moveTo(wx, wy); c.lineTo(wx + 34, wy); c.stroke(); }
    }
    // 나무, 바위, 마을: 싸움터(대각선)에서 떨어진 곳에만
    const items = [];
    for (let i = 0; i < 1000 && items.length < 230; i++) {
      const x = 30 + R() * (WORLD.w - 60), y = 70 + R() * (WORLD.h - 80);
      if (Math.abs(side(x, y)) < 330) continue;
      if (CASTLES.some(q => Math.hypot(q.x - x, q.y - y) < 330)) continue;
      if (((x - 2230) / 390) ** 2 + ((y - 330) / 215) ** 2 < 1 || ((x - 700) / 360) ** 2 + ((y - 1480) / 195) ** 2 < 1) continue;
      items.push({ x, y, s: 0.8 + R() * 0.7, r: R(), k: R() });
    }
    for (const [x, y] of [[1560, 320], [1680, 390], [1460, 420], [1330, 1480], [1460, 1560], [1210, 1570]]) items.push({ x, y, house: 1 });
    items.sort((p, q) => p.y - q.y);
    for (const t of items) {
      if (t.house) {
        c.save(); c.translate(t.x, t.y); blob(c, '#f1e3c4', box(-38, -46, 76, 46), 3); blob(c, '#c0704a', poly(-50, -44, -26, -84, 26, -84, 50, -44), 3); blob(c, '#7b5232', box(-10, -28, 20, 28), 3); c.restore();
      } else if (items.some(h => h.house && Math.hypot(h.x - t.x, h.y - t.y) < 95)) continue;
      else if (t.k > 0.9) { blob(c, '#98a09a', poly(t.x - 26, t.y, t.x - 18, t.y - 22, t.x + 6, t.y - 30, t.x + 26, t.y - 10, t.x + 24, t.y)); }
      else tree(c, t.x, t.y, t.s, t.r);
    }
    return cv;
  }

  // 건물 위치. n: 0 방벽, 1 전진기지, 2 성
  function spot(team, n) { const at = Sim.STRUCTS[n].at, p = team ? Sim.LEN - at : at; return { x: CASTLES[0].x + UX * p, y: CASTLES[0].y + UY * p }; }
  function castle(c, i, hp, shake, now) {
    const T = TEAM[i], { x, y } = CASTLES[i];
    c.save(); c.translate(x + (shake > 0 ? Math.sin(now * 70) * 5 * shake : 0), y + 60);
    if (i) c.scale(-1, 1);
    c.fillStyle = 'rgba(30,50,20,.28)'; c.beginPath(); c.ellipse(0, 0, 165, 46, 0, 0, TAU); c.fill();
    const wall = '#d5d3c6', dark = '#b2b0a3';
    const tower = (tx, w, h, roof) => {
      blob(c, wall, box(tx - w / 2, -h, w, h), 4); c.fillStyle = dark; c.fillRect(tx - w / 2 + 2, -h, w * 0.28, h - 2);
      blob(c, wall, box(tx - w / 2 - 7, -h - 16, w + 14, 20, 3), 4);
      blob(c, T.main, poly(tx - w / 2 - 12, -h - 16, tx + w / 2 + 12, -h - 16, tx, -h - 16 - roof), 4);
      blob(c, INK, box(tx - 5, -h + 18, 10, 22, 5), 0);
    };
    tower(0, 88, 172, 84); tower(-92, 56, 118, 62); tower(92, 56, 118, 62);
    blob(c, wall, box(-98, -82, 196, 82), 4);
    for (let k = -98; k < 90; k += 33) blob(c, wall, box(k, -98, 20, 20, 2), 4);
    c.strokeStyle = dark; c.lineWidth = 3; for (let k = 0; k < 12; k++) { c.beginPath(); const bx = -84 + (k * 61) % 160, by = -64 + (k % 4) * 17; c.moveTo(bx, by); c.lineTo(bx + 18, by); c.stroke(); }
    blob(c, '#6e4526', k => { k.moveTo(-26, 0); k.lineTo(-26, -40); k.arc(0, -40, 26, Math.PI, 0); k.lineTo(26, 0); k.closePath(); }, 4);
    line(c, WOOD, 3, 0, -270, 0, -318);
    const fw = Math.sin(now * 4) * 5; blob(c, T.main, k => { k.moveTo(2, -318); k.quadraticCurveTo(24, -326 + fw, 48, -312 + fw); k.lineTo(48, -290 + fw); k.quadraticCurveTo(24, -300 + fw, 2, -294); k.closePath(); }, 3);
    if (hp < 0.6) for (const [sx, sy] of hp < 0.3 ? [[-60, -90], [50, -100], [0, -190]] : [[50, -100]]) flame(c, sx, sy, 18, now + sx);
    c.restore();
  }

  // 방벽의 한 토막. 길을 가로질러 여러 개가 늘어선다.
  function wallPart(c, team, x, y, k, hp, shake, now) {
    c.save(); c.translate(x + (shake > 0 ? Math.sin(now * 70 + k) * 4 * shake : 0), y);
    c.fillStyle = 'rgba(30,50,20,.28)'; c.beginPath(); c.ellipse(0, 4, 40, 15, 0, 0, TAU); c.fill();
    if (hp <= 0) { blob(c, '#8d8b80', poly(-28, 6, -20, -8, -4, -12, 10, -5, 26, 6), 3); c.restore(); return; }
    const post = k % 8 === 0, h = post ? 84 : 58;
    blob(c, '#cfccbe', box(-25, -h, 50, h + 6), 4); c.fillStyle = '#aeac9f'; c.fillRect(-23, -h + 2, 13, h + 2);
    blob(c, '#dedccf', box(-29, -h - 12, 58, 15, 3), 4);
    for (const m of [-26, -6, 14]) blob(c, '#dedccf', box(m, -h - 23, 12, 13, 2), 3);
    if (post) { line(c, WOOD, 3, 0, -h - 18, 0, -h - 62); const f = Math.sin(now * 4 + k) * 3; blob(c, TEAM[team].main, poly(1, -h - 62, 30, -h - 52 + f, 1, -h - 40), 3); }
    if (hp < 0.6 && k % 3 === 1) { c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(-6, -h + 6); c.lineTo(5, -h + 20); c.lineTo(-3, -h + 32); c.stroke(); }
    if (hp < 0.35 && k % 5 === 2) flame(c, 4, -h, 13, now + k);
    c.restore();
  }
  function outpost(c, team, x, y, hp, shake, now) {
    c.save(); c.translate(x + (shake > 0 ? Math.sin(now * 70) * 5 * shake : 0), y + 34); if (team) c.scale(-1, 1);
    c.fillStyle = 'rgba(30,50,20,.28)'; c.beginPath(); c.ellipse(0, 0, 104, 32, 0, 0, TAU); c.fill();
    if (hp <= 0) { blob(c, '#6f5238', poly(-70, 2, -52, -22, -20, -14, 4, -30, 34, -12, 70, 2), 4); line(c, WOOD, 8, -30, -8, -8, -52); line(c, WOOD, 8, 22, -8, 40, -40); c.restore(); return; }
    for (let k = -78; k <= 78; k += 26) blob(c, '#a8764a', poly(k - 12, 2, k - 12, -46, k, -60, k + 12, -46, k + 12, 2), 3);
    line(c, WOOD, 8, -40, -40, -32, -128); line(c, WOOD, 8, 40, -40, 32, -128); line(c, WOOD, 5, -38, -52, 34, -112); line(c, WOOD, 5, 38, -52, -34, -112);
    blob(c, '#b98654', box(-50, -160, 100, 36, 3), 4); blob(c, TEAM[team].main, poly(-62, -172, 0, -218, 62, -172), 4);
    line(c, WOOD, 4, -40, -160, -40, -174); line(c, WOOD, 4, 40, -160, 40, -174);
    if (hp < 0.6) flame(c, 34, -56, 17, now); if (hp < 0.3) flame(c, -30, -150, 17, now + 2);
    c.restore();
  }

  // ---------- 전장 화면 ----------
  class View {
    constructor(canvas, mini) {
      this.cv = canvas; this.c = canvas.getContext('2d'); this.mini = mini;
      this.bg = background();
      this.cam = { x: 700, y: 560, z: 0.6 }; this.mode = 'front'; this.zoom = 1;
      this.reset(0, -1);
    }
    reset(team, me) {
      this.team = team; this.me = me; this.units = new Map(); this.fx = []; this.dead = []; this.hp = [[1, 1, 1], [1, 1, 1]]; this.shake = [[0, 0, 0], [0, 0, 0]]; this.players = [];
      this.jump = true; this.dark = false; this.flash = 0;
    }
    snap(s) {
      const seen = new Set();
      for (let [id, k, team, owner, x, y, hp, elite, dir] of s.u) {
        seen.add(id); const hero = elite & 2, fake = elite & 4; elite &= 1;
        let u = this.units.get(id);
        if (!u) { u = { id, k, team, owner, x, y, elite, hero, fake, walk: Math.random() * 9, atk: 0, born: 0, seed: Math.random() }; this.units.set(id, u); }
        u.tx = x; u.ty = y; u.hp = hp; u.dir = dir; u.team = team; u.owner = owner; // 편이 바뀔 수 있다
      }
      for (const id of this.units.keys()) if (!seen.has(id)) this.units.delete(id);
      s.st.forEach((t, i) => { for (let k = 0; k < 3; k++) { const f = t[k * 2] / t[k * 2 + 1]; if (f < this.hp[i][k] - 0.0001) this.shake[i][k] = Math.min(1, this.shake[i][k] + 0.35); this.hp[i][k] = f; } });
      this.dark = this.me >= 0 && s.dark[this.team] > 0;
      for (const e of s.e) {
        if (e[0] === 'm' && e[2] === 1) this.flash = 1;
        else if (e[0] === 'a') { const u = this.units.get(e[1]); if (u) u.atk = 1; }
        else if (e[0] === 's') this.fx.push({ k: e[1], x: e[2], y: e[3], x2: e[4], y2: e[5], t: 0, d: e[6], r: e[7] });
        else if (e[0] === 'x') this.fx.push({ k: 'dust', x: e[1], y: e[2], r: e[3], t: 0, d: 0.45 });
        else if (e[0] === 'k') { const q = spot(e[1], e[2]); for (const m of e[2] ? [0] : [-150, 0, 150]) this.fx.push({ k: 'dust', x: q.x - UY * m, y: q.y + UX * m, r: 130, t: 0, d: 0.8 }); }
        else if (e[0] === 'v') for (let i = 0; i < 3; i++) this.fx.push({ k: 'heal', x: e[1] + (i - 1) * 24, y: e[2], t: 0, d: 0.9 });
        else if (e[0] === 'h') this.fx.push({ k: 'heal', x: e[1], y: e[2], t: 0, d: 0.7 });
        else if (e[0] === 'd') this.dead.push({ k: e[1], team: e[2], x: e[3], y: e[4], t: 0 });
      }
      if (this.fx.length > 400) this.fx.splice(0, this.fx.length - 400);
    }
    // 카메라가 볼 곳: 양 팀 선두가 만나는 지점
    focus() {
      const W = this.cv.clientWidth, H = this.cv.clientHeight;
      const base = Math.max(0.42, Math.min(0.95, H / 900)) * this.zoom, fit = Math.min(W / WORLD.w, H / WORLD.h);
      if (this.dark) { const q = this.lead(); return { x: q.x, y: q.y - 20, z: Math.max(0.6, base) }; }
      if (this.mode === 'all') return { x: WORLD.w / 2, y: WORLD.h / 2, z: fit };
      if (this.mode === 'mine' || this.mode === 'enemy') { const q = CASTLES[this.mode === 'mine' ? this.team : 1 - this.team]; return { x: q.x, y: q.y - 60, z: base }; }
      if (this.mode === 'free') return { x: this.cam.x, y: this.cam.y, z: base };
      let a = null, b = null;
      for (const u of this.units.values()) { const p = Sim.progress(u.x, u.y); if (u.team === 0) { if (a === null || p > a) a = p; } else if (b === null || p < b) b = p; }
      let p = a === null && b === null ? (this.team ? Sim.LEN - 260 : 260) : a === null ? b : b === null ? a : (a + b) / 2;
      return { x: CASTLES[0].x + UX * p, y: CASTLES[0].y + UY * p - 20, z: base };
    }
    // 가장 앞선 아군. 없으면 우리 성
    lead() {
      let best = null, far = -1e9;
      for (const u of this.units.values()) if (u.team === this.team) { const p = Sim.progress(u.x, u.y) * (this.team ? -1 : 1); if (p > far) { far = p; best = u; } }
      return best || CASTLES[this.team];
    }
    clamp(W, H) {
      const m = this.cam, hw = W / 2 / m.z, hh = H / 2 / m.z;
      m.x = hw * 2 > WORLD.w ? WORLD.w / 2 : Math.max(hw, Math.min(WORLD.w - hw, m.x));
      m.y = hh * 2 > WORLD.h ? WORLD.h / 2 : Math.max(hh, Math.min(WORLD.h - hh, m.y));
    }
    frame(dt, now) {
      const cv = this.cv, c = this.c, dpr = Math.min(2, window.devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight;
      if (!W || !H) return;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      const f = this.focus(), k = this.jump ? 1 : 1 - Math.exp(-dt * 2.6), kz = this.jump ? 1 : 1 - Math.exp(-dt * 7);
      this.jump = false;
      this.cam.x += (f.x - this.cam.x) * k; this.cam.y += (f.y - this.cam.y) * k; this.cam.z += (f.z - this.cam.z) * kz;
      this.clamp(W, H);
      const m = this.cam;
      c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#4e7d3c'; c.fillRect(0, 0, cv.width, cv.height);
      const S = m.z * dpr; c.setTransform(S, 0, 0, S, cv.width / 2 - m.x * S, cv.height / 2 - m.y * S);
      c.drawImage(this.bg, 0, 0);
      const vis = (x, y) => Math.abs(x - m.x) < W / 2 / m.z + 130 && Math.abs(y - m.y) < H / 2 / m.z + 170;

      const list = [];
      for (const u of this.units.values()) {
        const q = 1 - Math.exp(-dt * 11), dx = u.tx - u.x, dy = u.ty - u.y;
        u.x += dx * q; u.y += dy * q; u.born += dt; u.atk = Math.max(0, u.atk - dt * 3);
        if (Math.hypot(dx, dy) > 1.5) u.walk += dt * (UNITS[u.k].speed / 90);
        else if (UNITS[u.k].id === 'dragon') u.walk += dt;
        if (vis(u.x, u.y)) list.push(u);
      }
      for (let i = 0; i < 2; i++) {
        this.shake[i] = this.shake[i].map(v => Math.max(0, v - dt * 2.5));
        const w = spot(i, 0), o = spot(i, 1);
        for (let k = 0; k < 17; k++) { const m = (k - 8) * 26, x = w.x - UY * m, y = w.y + UX * m; if (vis(x, y)) list.push({ wall: k, team: i, x, y }); }
        list.push({ post: i, x: o.x, y: o.y + 34 }, { castle: i, y: CASTLES[i].y + 55 });
      }
      for (const d of this.dead) { d.t += dt; if (vis(d.x, d.y)) list.push(d); }
      this.dead = this.dead.filter(d => d.t < 0.6);
      list.sort((a, b) => a.y - b.y);
      for (const u of list) {
        if (u.castle !== undefined) { castle(c, u.castle, this.hp[u.castle][2], this.shake[u.castle][2], now); continue; }
        if (u.wall !== undefined) { wallPart(c, u.team, u.x, u.y, u.wall, this.hp[u.team][0], this.shake[u.team][0], now); continue; }
        if (u.post !== undefined) { outpost(c, u.post, u.x, u.y - 34, this.hp[u.post][1], this.shake[u.post][1], now); continue; }
        if (u.t !== undefined) { this.corpse(c, u); continue; }
        this.unit(c, u);
      }
      for (let i = 0; i < 2; i++) { // 지금 부술 수 있는 건물에만 체력 막대
        const n = this.hp[i].findIndex(v => v > 0); if (n < 0) continue;
        const q = spot(i, n), y = q.y - [150, 212, 300][n]; c.fillStyle = INK; c.fillRect(q.x - 73, y - 3, 146, 18); c.fillStyle = TEAM[i].light; c.fillRect(q.x - 70, y, 140 * this.hp[i][n], 12);
      }
      this.effects(c, dt, now);
      if (this.dark) { // 맨 앞 아군 주변만 보인다. 아군이 없으면 아무것도 보이지 않는다
        const q = this.lead(), g = c.createRadialGradient(q.x, q.y - 20, 85, q.x, q.y - 20, 125); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, '#000');
        c.fillStyle = q.hp === undefined ? '#000' : g; c.fillRect(m.x - W / m.z, m.y - H / m.z, W * 2 / m.z, H * 2 / m.z);
      }
      if (this.flash > 0) { c.fillStyle = `rgba(255,240,220,${this.flash})`; c.fillRect(m.x - W / m.z, m.y - H / m.z, W * 2 / m.z, H * 2 / m.z); this.flash = Math.max(0, this.flash - dt * 0.9); }
      if (this.mini) this.minimap(W, H);
    }
    unit(c, u) {
      const U = UNITS[u.k], s = (u.hero ? 2.4 : u.elite ? 1.25 : 1) * Math.min(1, 0.3 + u.born * 4);
      c.save(); c.translate(u.x, u.y);
      if (u.fake && u.team === this.team) c.globalAlpha = 0.5; // 가짜는 우리 편에게만 흐리게 보인다
      if (u.hero) { c.fillStyle = 'rgba(255,214,64,.6)'; c.beginPath(); c.ellipse(0, 0, 70, 30, 0, 0, TAU); c.fill(); }
      c.fillStyle = 'rgba(30,50,20,.28)'; c.beginPath(); c.ellipse(0, 0, U.r * 1.25 * s, U.r * 0.5 * s, 0, 0, TAU); c.fill();
      if (u.owner === this.me) { c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.ellipse(0, 0, U.r * 1.4 * s, U.r * 0.6 * s, 0, 0, TAU); c.stroke(); }
      if (u.elite) { c.fillStyle = 'rgba(255,214,64,.55)'; c.beginPath(); c.ellipse(0, 0, U.r * 1.7, U.r * 0.75, 0, 0, TAU); c.fill(); }
      c.save(); c.scale(s * u.dir, s); ART[U.id](c, TEAM[u.team], u.walk, u.atk); c.restore();
      if (u.hp < 100 || u.elite || u.hero) {
        const top = { golem: -134, dragon: -152, cavalry: -96, wolf: -98, mage: -92, blade: -90, berserker: -92 }[U.id] || -72, w = Math.max(30, U.r * 1.7);
        c.fillStyle = INK; c.fillRect(-w / 2 - 2, top * s - 2, w + 4, 9);
        c.fillStyle = u.elite ? '#ffd640' : TEAM[u.team].light; c.fillRect(-w / 2, top * s, w * u.hp / 100, 5);
      }
      c.restore();
    }
    corpse(c, d) {
      c.save(); c.globalAlpha = 1 - d.t / 0.6; c.translate(d.x, d.y - d.t * 30); c.scale(d.team ? -1 : 1, 1); c.rotate(-d.t * 1.8);
      ART[UNITS[d.k].id](c, TEAM[d.team], 0, 0); c.restore();
    }
    effects(c, dt, now) {
      const add = [];
      for (const e of this.fx) {
        e.t += dt; const p = Math.min(1, e.t / e.d), x = e.x + (e.x2 - e.x) * p, y0 = e.y - 28, y1 = e.y2 - 24;
        if (e.k === 'arrow') {
          const y = y0 + (y1 - y0) * p - Math.sin(p * Math.PI) * 26;
          turned(c, x, y, Math.atan2(y1 - y0, e.x2 - e.x), () => { line(c, '#f4e6c1', 2, -12, 0, 8, 0); });
        } else if (e.k === 'fire' || e.k === 'breath') { flame(c, x, y0 + (y1 - y0) * p - (e.k === 'breath' ? 50 * (1 - p) : 10), e.k === 'fire' ? 10 : 20, now); }
        else if (e.k === 'holy') blob(c, '#fff3a8', circ(x, y0 + (y1 - y0) * p, 7));
        else if (e.k === 'rock') blob(c, '#8d9491', circ(x, y0 + (y1 - y0) * p - Math.sin(p * Math.PI) * 130, 13), 3);
        else if (e.k === 'bolt') {
          c.strokeStyle = '#c9fbff'; c.lineWidth = 6; c.beginPath(); c.moveTo(e.x, y0);
          for (let i = 1; i < 5; i++) c.lineTo(e.x + (e.x2 - e.x) * i / 5 + Math.sin(i * 9 + now * 50) * 10, y0 + (y1 - y0) * i / 5 + Math.cos(i * 7 + now * 50) * 12);
          c.lineTo(e.x2, y1); c.stroke();
        } else if (e.k === 'heal') { c.globalAlpha = 1 - p; c.fillStyle = '#eaffc2'; const y = e.y - 40 - p * 34; c.fillRect(e.x - 3, y - 10, 6, 20); c.fillRect(e.x - 10, y - 3, 20, 6); c.globalAlpha = 1; }
        else if (e.k === 'boom' || e.k === 'dust') {
          c.globalAlpha = 0.75 * (1 - p); blob(c, e.k === 'dust' ? '#e8d6a8' : e.cold ? '#a8f4ff' : '#ff9a3c', ell(e.x, e.y - 8, e.r * (0.4 + p * 0.7), e.r * 0.62 * (0.4 + p * 0.7)), 0);
          if (e.k === 'boom' && !e.cold) blob(c, '#ffe58a', ell(e.x, e.y - 12, e.r * 0.5 * p, e.r * 0.34 * p), 0); c.globalAlpha = 1;
        }
        if (e.t >= e.d && e.x2 !== undefined && e.r) add.push({ k: e.k === 'rock' ? 'dust' : 'boom', cold: e.k === 'bolt', x: e.x2, y: e.y2, r: e.r, t: 0, d: 0.38 });
      }
      this.fx = this.fx.filter(e => e.t < e.d).concat(add);
    }
    minimap(W, H) {
      const v = this.mini, c = v.getContext('2d'), k = v.width / WORLD.w;
      if (this.dark) { c.fillStyle = '#000'; c.fillRect(0, 0, v.width, v.height); return; }
      c.drawImage(this.bg, 0, 0, v.width, v.height);
      for (let i = 0; i < 2; i++) {
        const w = spot(i, 0), o = spot(i, 1), m = Sim.WALL_HALF;
        if (this.hp[i][0] > 0) for (const [col, lw] of [['#fff', 13], [TEAM[i].main, 8]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo((w.x + UY * m) * k, (w.y - UX * m) * k); c.lineTo((w.x - UY * m) * k, (w.y + UX * m) * k); c.stroke(); }
        if (this.hp[i][1] > 0) { c.fillStyle = TEAM[i].main; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.rect(o.x * k - 7, o.y * k - 7, 14, 14); c.fill(); c.stroke(); }
      }
      CASTLES.forEach((q, i) => { c.fillStyle = TEAM[i].main; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.rect(q.x * k - 11, q.y * k - 11, 22, 22); c.fill(); c.stroke(); });
      for (const u of this.units.values()) { c.fillStyle = TEAM[u.team].main; c.beginPath(); c.arc(u.x * k, u.y * k, UNITS[u.k].r > 30 ? 8 : 5, 0, TAU); c.fill(); if (u.owner === this.me) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); } }
      c.strokeStyle = '#fff'; c.lineWidth = 3; const m = this.cam; c.strokeRect((m.x - W / 2 / m.z) * k, (m.y - H / 2 / m.z) * k, W / m.z * k, H / m.z * k);
    }
  }
  function icon(cv, id, team) {
    const c = cv.getContext('2d'), big = { golem: 0.36, dragon: 0.3, cavalry: 0.5, catapult: 0.56, wolf: 0.52, blade: 0.56, berserker: 0.55, mage: 0.58 }[id] || 0.7;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
    const s = cv.width / 50 * big; c.setTransform(s, 0, 0, s, cv.width * 0.46, cv.height * 0.94);
    ART[id](c, TEAM[team], 0.05, 0);
  }
  window.View = View; window.drawIcon = icon;
})();
