/* 타자전쟁 - 전투 규칙. 서버와 브라우저(혼자하기)가 같은 파일을 씁니다. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Sim = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- 한글 → 자판 입력 순서 ----------
  const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  const JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
  const JONG = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];
  const SPLIT = {
    'ㅘ': 'ㅗㅏ', 'ㅙ': 'ㅗㅐ', 'ㅚ': 'ㅗㅣ', 'ㅝ': 'ㅜㅓ', 'ㅞ': 'ㅜㅔ', 'ㅟ': 'ㅜㅣ', 'ㅢ': 'ㅡㅣ',
    'ㄳ': 'ㄱㅅ', 'ㄵ': 'ㄴㅈ', 'ㄶ': 'ㄴㅎ', 'ㄺ': 'ㄹㄱ', 'ㄻ': 'ㄹㅁ', 'ㄼ': 'ㄹㅂ', 'ㄽ': 'ㄹㅅ',
    'ㄾ': 'ㄹㅌ', 'ㄿ': 'ㄹㅍ', 'ㅀ': 'ㄹㅎ', 'ㅄ': 'ㅂㅅ'
  };
  const SHIFTED = 'ㄲㄸㅃㅆㅉㅒㅖ';
  // 영문 상태로 쳐도 두벌식 자판 위치대로 알아듣는다 (qudtk = 병사)
  const QWERTY = {
    q: 'ㅂ', w: 'ㅈ', e: 'ㄷ', r: 'ㄱ', t: 'ㅅ', y: 'ㅛ', u: 'ㅕ', i: 'ㅑ', o: 'ㅐ', p: 'ㅔ',
    a: 'ㅁ', s: 'ㄴ', d: 'ㅇ', f: 'ㄹ', g: 'ㅎ', h: 'ㅗ', j: 'ㅓ', k: 'ㅏ', l: 'ㅣ',
    z: 'ㅋ', x: 'ㅌ', c: 'ㅊ', v: 'ㅍ', b: 'ㅠ', n: 'ㅜ', m: 'ㅡ',
    Q: 'ㅃ', W: 'ㅉ', E: 'ㄸ', R: 'ㄲ', T: 'ㅆ', O: 'ㅒ', P: 'ㅖ'
  };
  function jamo(ch) {
    const c = ch.charCodeAt(0) - 0xac00;
    if (c >= 0 && c < 11172) {
      const v = JUNG[Math.floor((c % 588) / 28)], t = JONG[c % 28];
      return CHO[Math.floor(c / 588)] + (SPLIT[v] || v) + (SPLIT[t] || t);
    }
    if (SPLIT[ch]) return SPLIT[ch];
    return QWERTY[ch] || QWERTY[ch.toLowerCase()] || ch;
  }
  function keys(text) {
    let s = '';
    for (const ch of String(text).normalize('NFC').replace(/\s+/g, ' ').replace(/^ /, '')) s += jamo(ch);
    return s;
  }
  function strokes(text) {
    let n = 0;
    for (const k of keys(text)) n += SHIFTED.includes(k) ? 2 : 1;
    return n;
  }

  // ---------- 유닛 ----------
  // castle: 성에 주는 피해 배율, splash: 광역 반경
  const UNITS = [
    { id: 'soldier', word: '병사', role: '기본 보병', hp: 145, dmg: 15, cd: 0.9, range: 14, speed: 88, r: 15 },
    { id: 'archer', word: '궁수', role: '원거리', hp: 76, dmg: 16, cd: 1.25, range: 190, speed: 82, r: 14, shot: 'arrow' },
    { id: 'shield', word: '방패병', role: '단단한 방어', hp: 310, dmg: 12, cd: 1.1, range: 15, speed: 72, r: 18 },
    { id: 'mage', word: '불꽃 마법사', role: '광역 마법', hp: 125, dmg: 24, cd: 1.6, range: 210, speed: 74, r: 15, shot: 'fire', splash: 62 },
    { id: 'cavalry', word: '돌격 기마병', role: '빠른 돌파', hp: 250, dmg: 25, cd: 0.95, range: 22, speed: 150, r: 24 },
    { id: 'healer', word: '치유의 성직자', role: '아군 회복', hp: 190, dmg: 9, cd: 1.0, range: 170, speed: 78, r: 15, shot: 'holy', heal: 34 },
    { id: 'berserker', word: '넓적도끼 광전사', role: '주변 휩쓸기', hp: 430, dmg: 38, cd: 1.0, range: 22, speed: 98, r: 20, splash: 46 },
    { id: 'catapult', word: '성벽을 부수는 투석기', role: '성 공격 3배', hp: 230, dmg: 44, cd: 3.2, range: 330, speed: 50, r: 27, shot: 'rock', splash: 50, castle: 3 },
    { id: 'wolf', word: '핏빛 발톱을 번뜩이는 늑대인간', role: '초고속 공격', hp: 620, dmg: 36, cd: 0.5, range: 20, speed: 135, r: 23, castle: 1.5 },
    { id: 'blade', word: '번개처럼 꿰뚫는 흑철의 마검사', role: '번개 광역', hp: 560, dmg: 37, cd: 0.9, range: 120, speed: 100, r: 20, shot: 'bolt', splash: 38, castle: 1.5 },
    { id: 'golem', word: '긴 잠에서 깨어나 땅을 뒤흔드는 고대 골렘', role: '초대형 방벽', hp: 1000, dmg: 45, cd: 1.7, range: 32, speed: 52, r: 40, splash: 42, castle: 3 },
    { id: 'dragon', word: '붉은 하늘을 찢고 내려온 불멸의 화염 드래곤', role: '최강의 화염', hp: 690, dmg: 43, cd: 1.35, range: 180, speed: 92, r: 42, shot: 'breath', splash: 38, castle: 2.5 }
  ];
  UNITS.forEach((u, i) => { u.index = i; u.keys = keys(u.word); u.strokes = strokes(u.word); });
  const BY_KEYS = new Map(UNITS.map(u => [u.keys, u]));

  const WORLD = { w: 3000, h: 1800 };
  const CASTLES = [{ x: 380, y: 400 }, { x: 2620, y: 1400 }]; // 11시, 5시
  const CASTLE_R = 105;
  const DX = CASTLES[1].x - CASTLES[0].x, DY = CASTLES[1].y - CASTLES[0].y;
  const LEN = Math.hypot(DX, DY), UX = DX / LEN, UY = DY / LEN;

  const CAP = 30;             // 한 사람이 동시에 거느릴 수 있는 유닛 수
  const ELITE_EVERY = 10;     // 연속 성공 10번마다 정예
  const SUDDEN = 300;         // 총공격 시작(초)
  const LIMIT = 600;          // 제한 시간(초)
  const DIFF = {
    easy: { name: '쉬움', cpm: 90, err: 0.12, think: [1.2, 2.6] },
    normal: { name: '보통', cpm: 190, err: 0.08, think: [0.7, 1.5] },
    hard: { name: '어려움', cpm: 330, err: 0.05, think: [0.35, 0.8] },
    hell: { name: '지옥', cpm: 520, err: 0.03, think: [0.15, 0.4] }
  };
  const BOT_NAMES = ['타닥이', '엔터왕', '백스페이스', '스페이스바', '시프트', '캡스락', '쌍디귿', '받침요정'];

  const rnd = (a, b) => a + Math.random() * (b - a);
  const progress = (x, y) => (x - CASTLES[0].x) * UX + (y - CASTLES[0].y) * UY;

  class Game {
    // players: [{name, team, bot: null | 난이도}]
    constructor(players, size) {
      this.size = size;
      this.time = 0;
      this.nextId = 1;
      this.units = [];
      this.pending = [];
      this.events = [];
      this.over = null;
      this.maxHp = 3200 + 2400 * (size - 1);
      this.castles = [0, 1].map(team => ({ team, castle: true, x: CASTLES[team].x, y: CASTLES[team].y, r: CASTLE_R, hp: this.maxHp, cool: 0 }));
      let b = Math.floor(Math.random() * BOT_NAMES.length);
      this.players = players.map((p, i) => ({
        index: i, name: p.name || BOT_NAMES[b++ % BOT_NAMES.length], team: p.team, bot: p.bot || null,
        strokes: 0, summons: 0, kills: 0, misses: 0, combo: 0, best: 0, count: 0,
        budget: 90, budgetAt: 0, plan: null
      }));
    }

    // 플레이어가 엔터를 누른 문장
    command(pi, text) {
      const p = this.players[pi];
      if (!p || this.over) return { ok: false, reason: 'over' };
      const u = BY_KEYS.get(keys(text).replace(/ $/, ''));
      if (!u) {
        p.combo = 0; p.misses++;
        return { ok: false, reason: 'miss', combo: 0 };
      }
      if (p.count >= CAP) return { ok: false, reason: 'cap', combo: p.combo };
      // 사람이 칠 수 없는 속도(분당 1500타 이상)는 막는다
      p.budget = Math.min(90, p.budget + (this.time - p.budgetAt) * 25);
      p.budgetAt = this.time;
      if (p.budget < u.strokes) return { ok: false, reason: 'fast', combo: p.combo };
      p.budget -= u.strokes;
      p.combo++; p.best = Math.max(p.best, p.combo);
      p.strokes += u.strokes; p.summons++;
      const elite = p.combo % ELITE_EVERY === 0;
      this.spawn(u, p.team, pi, elite);
      return { ok: true, unit: u.index, elite, combo: p.combo, strokes: u.strokes };
    }

    spawn(u, team, owner, elite) {
      const dir = team ? -1 : 1, lane = rnd(-190, 190), c = CASTLES[team], out = CASTLE_R + 25;
      const hp = Math.round(u.hp * (elite ? 1.6 : 1));
      const unit = {
        id: this.nextId++, u, team, owner, elite: !!elite, lane, r: u.r * (elite ? 1.2 : 1),
        x: c.x + UX * out * dir - UY * lane * 0.45, y: c.y + UY * out * dir + UX * lane * 0.45,
        hp, maxHp: hp, dmg: u.dmg * (elite ? 1.4 : 1), cool: rnd(0, 0.3), target: null, look: rnd(0, 0.3), dir
      };
      this.units.push(unit);
      if (this.players[owner]) this.players[owner].count++;
      return unit;
    }

    hurt(target, amount, owner, castleMul) {
      if (target.hp <= 0 || this.over) return;
      if (target.castle) {
        target.hp = Math.max(0, target.hp - amount * (castleMul || 1) * (this.time > SUDDEN ? 1.6 : 1));
        if (target.hp <= 0) this.finish(1 - target.team, 'castle');
        return;
      }
      target.hp -= amount;
      if (target.hp <= 0) {
        this.events.push(['d', target.u.index, target.team, Math.round(target.x), Math.round(target.y)]);
        if (this.players[target.owner]) this.players[target.owner].count--;
        if (this.players[owner]) this.players[owner].kills++;
      }
    }

    finish(winner, why) {
      if (this.over) return;
      this.over = { winner, why };
    }

    // 도착 지점에 피해를 준다. 광역이면 중심은 100%, 나머지는 50%.
    impact(team, owner, target, x, y, dmg, splash, castleMul) {
      if (target.hp > 0) this.hurt(target, dmg, owner, castleMul);
      if (!splash) return;
      for (const e of this.units) {
        if (e.team === team || e === target || e.hp <= 0) continue;
        const dx = e.x - x, dy = e.y - y, R = splash + e.r;
        if (dx * dx + dy * dy < R * R) this.hurt(e, dmg * 0.5, owner);
      }
    }

    attack(a, t) {
      const u = a.u;
      a.cool = u.cd * rnd(0.93, 1.07);
      const x = t.castle ? t.x - UX * a.dir * CASTLE_R * 0.6 : t.x, y = t.castle ? t.y - UY * a.dir * CASTLE_R * 0.6 : t.y;
      this.events.push(['a', a.id]);
      if (u.shot) {
        const speed = u.shot === 'bolt' ? 3000 : u.shot === 'rock' ? 330 : u.shot === 'arrow' ? 620 : 480;
        const d = Math.max(0.06, Math.hypot(x - a.x, y - a.y) / speed);
        this.events.push(['s', u.shot, Math.round(a.x), Math.round(a.y), Math.round(x), Math.round(y), +d.toFixed(2), u.splash || 0]);
        this.pending.push({ at: this.time + d, team: a.team, owner: a.owner, t, x, y, dmg: a.dmg, splash: u.splash, castle: u.castle });
      } else {
        this.impact(a.team, a.owner, t, x, y, a.dmg, u.splash, u.castle);
        if (u.id === 'golem') this.events.push(['x', Math.round(a.x + a.dir * 30), Math.round(a.y), u.splash]);
      }
    }

    step(dt) {
      if (this.over) return;
      this.time += dt;
      const units = this.units;
      for (const p of this.players) if (p.bot) this.think(p, dt);

      // 날아가던 공격 도착
      if (this.pending.length) {
        const due = this.pending.filter(q => q.at <= this.time);
        if (due.length) {
          this.pending = this.pending.filter(q => q.at > this.time);
          for (const q of due) {
            const alive = q.t.hp > 0 && !q.t.castle;
            this.impact(q.team, q.owner, q.t, alive ? q.t.x : q.x, alive ? q.t.y : q.y, q.dmg, q.splash, q.castle);
          }
        }
      }

      for (const a of units) {
        if (a.hp <= 0) continue;
        a.cool -= dt; a.look -= dt;
        const enemyCastle = this.castles[1 - a.team];
        if (a.look <= 0 || (a.target && a.target.hp <= 0)) {
          a.look = 0.3;
          a.target = null;
          let best = Math.max(260, a.u.range + 60);
          for (const e of units) {
            if (e.team === a.team || e.hp <= 0) continue;
            const d = Math.hypot(e.x - a.x, e.y - a.y) - e.r;
            if (d < best) { best = d; a.target = e; }
          }
          const dc = Math.hypot(enemyCastle.x - a.x, enemyCastle.y - a.y) - CASTLE_R;
          // 투석기는 사거리에 성이 들어오면 성을 먼저 친다
          if (dc < best || (a.u.id === 'catapult' && dc < a.u.range)) a.target = enemyCastle;
        }
        if (a.u.heal && a.cool <= 0) {
          let worst = 0.98, who = null;
          for (const f of units) {
            if (f.team !== a.team || f === a || f.hp <= 0) continue;
            const q = f.hp / f.maxHp;
            if (q < worst && Math.hypot(f.x - a.x, f.y - a.y) < a.u.range) { worst = q; who = f; }
          }
          if (who) {
            who.hp = Math.min(who.maxHp, who.hp + a.u.heal * (a.elite ? 1.4 : 1));
            a.cool = a.u.cd;
            this.events.push(['a', a.id], ['h', Math.round(who.x), Math.round(who.y)]);
          }
        }
        const t = a.target;
        let gx, gy;
        if (t) {
          const dx = t.x - a.x, dy = t.y - a.y, d = Math.hypot(dx, dy) || 1;
          if (d - t.r - a.r <= a.u.range) {
            if (a.cool <= 0) this.attack(a, t);
            continue;
          }
          gx = dx / d; gy = dy / d;
        } else {
          // 길 방향으로 전진하면서 자기 줄을 찾아간다
          const side = -(a.x - CASTLES[0].x) * UY + (a.y - CASTLES[0].y) * UX;
          const left = a.team ? progress(a.x, a.y) : LEN - progress(a.x, a.y);
          const want = a.lane * Math.min(1, left / 500), fix = Math.max(-0.5, Math.min(0.5, (want - side) / 120));
          gx = UX * a.dir - UY * fix; gy = UY * a.dir + UX * fix;
          const g = Math.hypot(gx, gy); gx /= g; gy /= g;
        }
        a.x += gx * a.u.speed * dt; a.y += gy * a.u.speed * dt;
      }

      // 같은 편끼리 겹치지 않게 밀어낸다
      for (let i = 0; i < units.length; i++) {
        const a = units[i];
        for (let j = i + 1; j < units.length; j++) {
          const b = units[j];
          if (a.team !== b.team) continue;
          const R = (a.r + b.r) * 0.85, dx = b.x - a.x, dy = b.y - a.y;
          if (dx > R || dx < -R || dy > R || dy < -R) continue;
          const d = Math.hypot(dx, dy) || 0.01;
          if (d >= R) continue;
          const push = Math.min(R - d, 60 * dt), wb = a.r / (a.r + b.r);
          a.x -= dx / d * push * (1 - wb); a.y -= dy / d * push * (1 - wb);
          b.x += dx / d * push * wb; b.y += dy / d * push * wb;
        }
      }

      // 성의 방어 사격. 총공격 시간에는 멈춘다.
      if (this.time < SUDDEN) for (const c of this.castles) {
        c.cool -= dt;
        if (c.cool > 0) continue;
        let best = 400, t = null;
        for (const e of units) {
          if (e.team === c.team || e.hp <= 0) continue;
          const d = Math.hypot(e.x - c.x, e.y - c.y);
          if (d < best) { best = d; t = e; }
        }
        if (!t) continue;
        c.cool = 0.8 / this.size;
        this.events.push(['s', 'arrow', c.x, c.y - 120, Math.round(t.x), Math.round(t.y), 0.3, 0]);
        this.pending.push({ at: this.time + 0.3, team: c.team, owner: -1, t, x: t.x, y: t.y, dmg: 26 });
      }

      this.units = units.filter(u => u.hp > 0);
      if (!this.over && this.time >= LIMIT) {
        const [a, b] = this.castles;
        this.finish(Math.abs(a.hp - b.hp) < 1 ? -1 : a.hp > b.hp ? 0 : 1, 'time');
      }
    }

    // 컴퓨터도 사람처럼 정해진 타수로 문장을 '친다'
    think(p, dt) {
      const d = DIFF[p.bot] || DIFF.normal;
      if (!p.plan) {
        const reach = { easy: 24, normal: 40, hard: 99, hell: 99 }[p.bot] || 40;
        const pool = UNITS.filter(u => u.strokes <= reach);
        // 적이 성 가까이 오면 빨리 나오는 유닛을 고른다
        const danger = this.units.some(e => e.team !== p.team && Math.hypot(e.x - CASTLES[p.team].x, e.y - CASTLES[p.team].y) < 650);
        const w = pool.map(u => (danger ? 30 / (u.strokes + 6) : 1) * (u.id === 'healer' ? 0.5 : 1) * (u.id === 'catapult' && this.time < 40 ? 0.3 : 1));
        let r = Math.random() * w.reduce((s, v) => s + v, 0), i = 0;
        while (i < pool.length - 1 && (r -= w[i]) > 0) i++;
        const miss = Math.random() < d.err;
        p.plan = { u: pool[i], miss, left: rnd(...d.think) + (pool[i].strokes + 1) / (d.cpm / 60) };
      }
      p.plan.left -= dt;
      if (p.plan.left > 0) return;
      const r = this.command(p.index, p.plan.miss ? 'ㅋ' : p.plan.u.word);
      p.plan = r.reason === 'cap' ? { u: p.plan.u, miss: false, left: 0.5 } : null;
    }

    snapshot() {
      const s = {
        time: +this.time.toFixed(1),
        hp: this.castles.map(c => Math.ceil(c.hp)), max: this.maxHp,
        u: this.units.map(a => [a.id, a.u.index, a.team, a.owner, Math.round(a.x), Math.round(a.y), Math.max(1, Math.round(a.hp / a.maxHp * 100)), a.elite ? 1 : 0, a.target && a.target.x < a.x ? -1 : a.target ? 1 : a.dir]),
        p: this.players.map(p => [p.name, p.team, p.bot ? 1 : 0, p.strokes, p.summons, p.kills, p.best, p.count, p.misses]),
        e: this.events, over: this.over
      };
      this.events = [];
      return s;
    }
  }

  return { Game, UNITS, WORLD, CASTLES, CASTLE_R, LEN, UX, UY, CAP, ELITE_EVERY, SUDDEN, LIMIT, DIFF, keys, strokes, jamo, progress };
});
