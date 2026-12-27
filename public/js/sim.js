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
  // gold/stone/big: 부르는 데 드는 골드/소환석/큰 소환석, castle: 건물에 주는 피해 배율, splash: 광역 반경
  const UNITS = [
    { id: 'soldier', word: '병사', role: '기본 보병', hp: 145, dmg: 15, cd: 0.9, range: 14, speed: 88, r: 15 },
    { id: 'archer', word: '궁수', role: '원거리', hp: 76, dmg: 16, cd: 1.25, range: 190, speed: 82, r: 14, shot: 'arrow' },
    { id: 'shield', word: '방패병', gold: 5, role: '단단한 방어', hp: 900, dmg: 28, cd: 1.1, range: 15, speed: 72, r: 18 },
    { id: 'mage', word: '불꽃 마법사', gold: 15, role: '광역 마법', hp: 435, dmg: 86, cd: 1.6, range: 210, speed: 74, r: 15, shot: 'fire', splash: 62 },
    { id: 'cavalry', word: '돌격 기마병', gold: 20, stone: 1, role: '빠른 돌파', hp: 790, dmg: 77, cd: 0.95, range: 22, speed: 150, r: 24 },
    { id: 'healer', word: '치유의 성직자', gold: 25, stone: 2, role: '아군 회복', hp: 830, dmg: 47, cd: 1.0, range: 170, speed: 78, r: 15, shot: 'holy', heal: 62 },
    { id: 'berserker', word: '넓적도끼 광전사', gold: 25, stone: 2, role: '주변 휩쓸기', hp: 1280, dmg: 101, cd: 1.0, range: 22, speed: 98, r: 20, splash: 46 },
    { id: 'catapult', word: '성벽을 부수는 투석기', gold: 35, stone: 3, role: '건물 공격 3배', hp: 835, dmg: 146, cd: 3.2, range: 330, speed: 50, r: 27, shot: 'rock', splash: 50, castle: 3 },
    { id: 'wolf', word: '핏빛 발톱을 번뜩이는 늑대인간', gold: 70, big: 1, role: '초고속 공격', hp: 1680, dmg: 98, cd: 0.5, range: 20, speed: 135, r: 23, castle: 1.2 },
    { id: 'blade', word: '번개처럼 꿰뚫는 흑철의 마검사', gold: 120, big: 2, role: '번개 광역', hp: 2595, dmg: 170, cd: 0.9, range: 120, speed: 100, r: 20, shot: 'bolt', splash: 38, castle: 1.2 },
    { id: 'golem', word: '긴 잠에서 깨어나 땅을 뒤흔드는 고대 골렘', gold: 200, big: 3, role: '초대형 방벽', hp: 5770, dmg: 266, cd: 1.7, range: 32, speed: 52, r: 40, splash: 55, castle: 1.6 },
    { id: 'dragon', word: '붉은 하늘을 찢고 내려온 불멸의 화염 드래곤', gold: 300, big: 4, role: '최강의 화염', hp: 4100, dmg: 236, cd: 1.35, range: 180, speed: 92, r: 42, shot: 'breath', splash: 78, castle: 1.3 }
  ];
  UNITS.forEach((u, i) => { u.index = i; u.keys = keys(u.word); u.strokes = strokes(u.word); });

  // ---------- 일꾼 (한 번 칠 때마다 한 명 늘고, every초마다 gives를 하나씩 벌어 온다. 병력에는 들어가지 않는다) ----------
  const ITEMS = [
    { id: 'worker', word: '일꾼아 돈가져와', gives: 'gold', every: 1 },
    { id: 'alchemist', word: '정답이다 연금술사', gives: 'stone', every: 10 },
    { id: 'wish', word: '자네가 무언가를 간절히 원할 때, 온 우주는 자네의 소망이 실현되도록 도와준다네', gives: 'big', every: 30 }
  ];
  ITEMS.forEach((t, i) => { t.index = i; t.keys = keys(t.word); t.strokes = strokes(t.word); });
  // u를 부르려면 다음에 무엇을 쳐야 하는지: 모자란 것 가운데 가장 오래 기다려야 하는 것의 일꾼을 늘린다. 곧 모이면 돈 버는 일꾼.
  function nextWord(p, u, reach, cost) {
    const c = cost || u; let slow = null, wait = 0;
    ITEMS.forEach((t, i) => {
      const lack = (c[t.gives] || 0) - p[t.gives], w = lack <= 0 ? 0 : p.jobs[i] ? lack * t.every / p.jobs[i] : 1e9 + i;
      if (w > wait) { wait = w; slow = t; }
    });
    return !slow ? u : wait < 8 || slow.strokes > (reach || 99) ? ITEMS[0] : slow;
  }

  // ---------- 증강 ----------
  const AUGS = [
    { id: 'hero', word: '병사 한 명을 조심하라고?', desc: '내 병사가 1000골드 + 큰 소환석 10개짜리 영웅이 됨. 체력과 공격력 1000배, 이동 속도 10분의 1. 한 번만 부를 수 있음' },
    { id: 'name', word: '키미노 나마에와', desc: '상대 한 명을 골라, 게임이 끝날 때까지 문장에서 글자를 빼앗음' },
    { id: 'stop', word: '생각하는 것을 그만두었다!', desc: '포잇 만 칠 수 있음. 칠 때마다 무작위 유닛이 공짜로 나오고 병력 제한이 없음. 능력치는 60%로 고정' },
    { id: 'score', word: '악보가 완성됐다!', desc: '세 주문을 내가 모두 쓴 뒤 드래곤을 부르면 15초 뒤 상대 건물 하나를 부수고 사라짐. 드래곤 3마리면 승리. 팀원이 주문을 쓰면 실패' },
    { id: 'lefty', word: '사실 나 왼손잡이야', desc: '유닛 이름을 거꾸로 쳐야 하는 대신 유닛 값이 절반. 내 유닛 능력치 +10%' },
    { id: 'why', word: '네가 왜 거기서 나와', desc: '내 유닛이 상대 건물 바로 앞에서 나오고 건물에 주는 피해가 5배. 대신 우리 성을 지킬 수 없음' },
    { id: 'fake', word: '진짜는 이 안에 있다', desc: '유닛을 부르면 한 대만 맞아도 사라지는 가짜 4마리가 함께 나옴' },
    { id: 'cat', word: '고양이가 키보드를 밟았다', desc: '20초마다 상대 한 명의 입력칸에 엉뚱한 글자 3개가 끼어듦. 60초마다 나에게도 끼어듦' },
    { id: 'bomb', word: '폭탄 돌리기', desc: '60초 뒤 터지는 폭탄을 상대에게 넘김. 문장을 치면 서로에게 넘어가고 시간은 계속 흐름. 터질 때 들고 있던 사람의 유닛이 모두 터짐' },
    { id: 'lotto', word: '로또 1등', desc: '로또 를 치면 100골드를 걸고 도박. 2배 25%, 5배 4%, 드래곤 5마리 1%' },
    { id: 'ally', word: '내 동료가 돼라', desc: '내 유닛을 죽인 적이 3% 확률로 우리 편이 됨 (영웅 제외). 내 유닛 능력치 -30%' },
    { id: 'cho', word: 'ㅊㅅㅁ ㅊㄷ ㄷ', desc: '유료 유닛과 일꾼, 연금술사, 우주 문장을 초성만 쳐도 됨. 유닛 값이 3.5배' }
  ];
  AUGS.forEach((a, i) => { a.index = i; });
  // 한 사람이 함께 가질 수 없는 증강: 포잇만 칠 수 있으면 다른 문장을 치는 증강은 쓸모가 없다
  const CLASH = { stop: ['hero', 'score', 'lefty', 'fake', 'lotto', 'cho'] };
  const BOT_SKIP = ['hero', 'score', 'lotto']; // 컴퓨터가 다루지 못하는 증강
  const HERO = { gold: 1000, stone: 0, big: 10 }, MOB_WORD = '포잇', MOB_CAP = 100, LOTTO_WORD = '로또', LOTTO = 100;
  // 포잇으로 나올 확률(%). 유닛 순서대로
  const MOB_ODDS = [32.5, 32.5, 16, 9, 5, 2.5, 1.5, 0.7, 0.15, 0.08, 0.04, 0.03];
  const LOTTO_ODDS = [70, 25, 4, 1]; // 꽝, 2배, 5배, 드래곤 5마리
  const SONG_TIME = 15, BOMB_TIME = 60, BOMB_REST = 60, BOMBS = ['이 폭탄은 제 것이 아닙니다', '빨간 선을 자를까 파란 선을 자를까', '침착하게 한 글자씩 치면 됩니다', '네 폭탄 내 폭탄 따지지 말자', '째깍째깍 소리가 들리시나요', '엄마 나 지금 조금 바빠', '이것만 치고 바로 잘게요', '폭탄에는 반품이 없습니다', '손가락아 제발 나를 살려 줘'];
  const CATS = 'ㅁㄴㅇㄹㅋㅎㅂㅈㄷㄱㅛㅕㅑㅐㅔㅗㅓㅏㅣ';
  const roll = odds => { let x = Math.random() * 100, i = 0; while (i < odds.length - 1 && (x -= odds[i]) >= 0) i++; return i; };

  const choOf = word => [...word].map(ch => { const c = ch.charCodeAt(0) - 0xac00; return c >= 0 && c < 11172 ? CHO[Math.floor(c / 588)] : ch; }).join('');
  // f: {cho, lefty, hero}. 증강에 따라 실제로 쳐야 하는 글과 드는 값
  function phraseOf(t, f) {
    const w = f.cho && (t.gold || !t.hp) ? choOf(t.word) : t.word;
    return f.lefty && t.hp ? [...w].reverse().join('') : w;
  }
  function costOf(u, f) {
    if (f.hero && u.id === 'soldier') return HERO;
    const k = (f.cho ? 3.5 : 1) * (f.lefty ? 0.5 : 1), c = n => Math.ceil((n || 0) * k);
    return { gold: c(u.gold), stone: c(u.stone), big: c(u.big) };
  }
  const BOOKS = {};
  function book(f) { // 친 글 → 유닛이나 일꾼
    const id = (f.cho ? 1 : 0) + (f.lefty ? 2 : 0);
    if (!BOOKS[id]) BOOKS[id] = new Map([...UNITS, ...ITEMS].map(t => { const w = phraseOf(t, f); return [keys(w), { t, n: strokes(w) }]; }));
    return BOOKS[id];
  }

  // 주문: '주문'을 치고 이름을 고른 뒤 긴 글을 끝까지 치면 발동한다
  const SPELL_WORD = '주문', SPELL_MAX = 3, DARK = 10; // 팀당 사용 횟수, 어둠이 이어지는 시간(초)
  const SPELLS = [
    { id: 'dark', word: '어둠', desc: '상대 팀의 시야를 10초 동안 가림', text: '태초의 밤이 아직 이름을 얻지 못하였을 때 빛조차 제 앞길을 더듬어야 했던 그 어둠의 이름을 부르노라\n깊은 심연에 잠든 그림자여 눈꺼풀 아래 고요히 웅크린 자여 나의 목소리를 따라 지상으로 올라와 저자의 두 눈에 너의 장막을 드리워라' },
    { id: 'doom', word: '종말', desc: '우리 편까지 필드 위 모든 유닛 제거', text: '태초에 빛이 있었고, 그 빛으로부터 만물이 태어났으니 이제 그 모든 것을 거두어들일 때가 되었도다 나는 시간의 끝이자 만물의 종착점이며 창조된 모든 것을 다시 무로 돌려보내는 자이니라 나는 죽음이요 세계의 종언이며 모든 존재가 마침내 마주할 피할 수 없는 운명이로다 하늘은 무너지고 대지는 침묵하리니 창조의 마지막 페이지에 나의 이름을 새기리라' },
    { id: 'greed', word: '재물', desc: '상대 팀의 골드와 소환석을 모두 0으로', text: '황금의 빛에 눈이 멀고 재물의 무게에 영혼을 저당 잡힌 자들이여 그대들은 끝없이 쌓아 올린 부가 영원하리라 믿었는가 탐욕은 그대들의 심장을 잠식하고 욕망은 그대들의 목을 조르리라 움켜쥔 재물은 무덤까지 가져갈 수 없으며 마지막 순간 그대들이 소유하게 될 것은 오직 후회와 공허뿐이리라 탐욕을 좇은 자여 그 탐욕에 삼켜져 죽으리라' }
  ];
  const SPELL_KEY = keys(SPELL_WORD), MOB_KEY = keys(MOB_WORD), LOTTO_KEY = keys(LOTTO_WORD);
  SPELLS.forEach((s, i) => { s.index = i; s.name = keys(s.word); s.keys = keys(s.text); s.strokes = strokes(s.text); });

  const AUG_WAIT = 30; // 증강 선택 시간(초). 다 고를 때까지 전투가 멈추고, 못 고르면 무작위로 정해진다

  const WORLD = { w: 3000, h: 1800 };
  const CASTLES = [{ x: 380, y: 400 }, { x: 2620, y: 1400 }]; // 11시, 5시
  const CASTLE_R = 105;
  // 부수는 순서대로. at: 자기 성에서 떨어진 거리, dmg: 주둔군 공격력(병사 체력 145), range: 주둔군 사거리
  const STRUCTS = [
    { id: 'wall', name: '방벽', at: 820, r: 22, hp: 9000, dmg: 75, cd: 2.6, range: 200, shot: 'arrow' },      // 병사 두 방
    { id: 'outpost', name: '전진기지', at: 440, r: 70, hp: 13000, dmg: 150, cd: 3.2, range: 200, shot: 'arrow' }, // 병사 한 방
    { id: 'castle', name: '성', at: 0, r: CASTLE_R, hp: 18000, dmg: 150, cd: 4, range: 230, shot: 'fire', splash: 90 } // 한 방, 광역
  ];
  const WALL_HALF = 210; // 방벽 길이의 절반
  const DX = CASTLES[1].x - CASTLES[0].x, DY = CASTLES[1].y - CASTLES[0].y;
  const LEN = Math.hypot(DX, DY), UX = DX / LEN, UY = DY / LEN;

  const CAP = 200;            // 한 팀이 동시에 거느릴 수 있는 유닛 수
  const FREE_CAP = 10;        // 그중 무료 유닛(병사+궁수)의 한도
  const ELITE_EVERY = 10;     // 연속 성공 10번마다 정예
  const SUDDEN = 720;         // 총공격 시작(초)
  const LIMIT = 1200;          // 제한 시간(초)
  const DIFF = {
    easy: { name: '쉬움', cpm: 90, err: 0.12, think: [1.2, 2.6] },
    normal: { name: '보통', cpm: 190, err: 0.08, think: [0.7, 1.5] },
    hard: { name: '어려움', cpm: 330, err: 0.05, think: [0.35, 0.8] },
    hell: { name: '지옥', cpm: 520, err: 0.03, think: [0.15, 0.4] }
  };
  const BOT_NAMES = ['타닥이', '엔터왕', '백스페이스', '스페이스바', '시프트', '캡스락', '쌍디귿', '받침요정'];

  const rnd = (a, b) => a + Math.random() * (b - a);
  const progress = (x, y) => (x - CASTLES[0].x) * UX + (y - CASTLES[0].y) * UY;
  const sideOf = (x, y) => -(x - CASTLES[0].x) * UY + (y - CASTLES[0].y) * UX;
  const ahead = (team, x, y) => (team ? LEN - progress(x, y) : progress(x, y)); // 자기 성에서 나아간 거리
  // 점에서 건물 겉면까지의 거리. 방벽은 길을 가로막는 긴 벽이다.
  function reach(st, x, y) {
    if (st.id !== 'wall') return Math.hypot(st.x - x, st.y - y) - st.r;
    return Math.hypot(progress(x, y) - progress(st.x, st.y), Math.max(0, Math.abs(sideOf(x, y)) - WALL_HALF)) - st.r;
  }
  // 건물을 칠 때 겨누는 곳
  function aim(st, x, y, dir) {
    if (st.id !== 'wall') return [st.x - UX * dir * st.r * 0.6, st.y - UY * dir * st.r * 0.6];
    const k = Math.max(-WALL_HALF, Math.min(WALL_HALF, sideOf(x, y)));
    return [st.x - UY * k, st.y + UX * k];
  }

  // 골드, 소환석, 유닛 수는 팀이 함께 쓴다. player.gold 등은 팀 값을 가리킨다.
  const BURST = 120; // 한꺼번에 받아 주는 타수. 가장 긴 문장(95타)보다 커야 한다
  const SHARED = ['gold', 'stone', 'big', 'count', 'free'];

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
      this.songs = [null, null]; // 팀마다 연주 중인 드래곤: {unit, at}
      this.pickLeft = 0;
      this.hits = 1 + 0.6 * (size - 1); // 인원이 많을수록 건물이 단단하다
      this.structs = [0, 1].map(team => STRUCTS.map((d, i) => {
        const p = team ? LEN - d.at : d.at, hp = Math.round(d.hp * this.hits);
        return { ...d, i, team, castle: true, x: CASTLES[0].x + UX * p, y: CASTLES[0].y + UY * p, hp, max: hp, cool: 0 };
      }));
      let b = Math.floor(Math.random() * BOT_NAMES.length);
      this.players = players.map((p, i) => ({
        index: i, name: p.name || BOT_NAMES[b++ % BOT_NAMES.length], team: p.team, bot: p.bot || null,
        strokes: 0, summons: 0, kills: 0, misses: 0, combo: 0, best: 0,
        budget: BURST, budgetAt: 0, jobs: [0, 0, 0], earn: [0, 0, 0], plan: null, goal: null, own: { gold: 0, stone: 0, big: 0 }, charged: false, augs: [], offer: null, owed: 1, botPick: 0, chant: null,
        hero: 0, blank: false, mob: 0, score: null, pickTo: null, bomb: null, bombAt: 0, catAt: 0, catMe: 0
      }));
      this.teams = [0, 1].map(() => ({ gold: 0, stone: 0, big: 0, count: 0, free: 0 }));
      this.spells = [SPELL_MAX, SPELL_MAX]; // 팀마다 남은 주문
      this.dark = [0, 0];                   // 이 시각까지 그 팀의 시야가 가려진다
      for (const p of this.players) for (const k of SHARED) {
        const t = this.teams[p.team];
        Object.defineProperty(p, k, { get: () => t[k], set: v => { t[k] = v; } });
      }
    }

    // 지금 공격받을 수 있는 건물: 방벽 → 전진기지 → 성
    front(team) { return this.structs[team].find(q => q.hp > 0) || this.structs[team][2]; }

    // 받을 증강이 있는 사람 모두에게 3장씩 보여 준다. 고르는 동안 전투는 멈춘다.
    offerAugs() {
      this.pickLeft = AUG_WAIT;
      for (const p of this.players) {
        if (!p.owed) continue;
        p.owed--;
        const pool = AUGS.filter(a => this.allowed(p, a)), out = [];
        while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
        p.offer = out; p.botPick = AUG_WAIT - rnd(1, 3);
      }
    }
    allowed(p, a) {
      if (p.augs.includes(a) || (p.bot && BOT_SKIP.includes(a.id))) return false;
      for (const k in CLASH) if ((a.id === k && p.augs.some(b => CLASH[k].includes(b.id))) || (this.has(p, k) && CLASH[k].includes(a.id))) return false;
      if (a.id === 'score') return this.spells[p.team] === SPELL_MAX;
      if (a.id === 'name') return this.players.some(q => q.team !== p.team && !q.blank);
      return true;
    }
    has(p, id) { return !!p && p.augs.some(a => a.id === id); }
    flags(p) { return { cho: this.has(p, 'cho'), lefty: this.has(p, 'lefty'), hero: p.hero === 1 && !p.bot }; }
    choosing() { return this.players.some(p => p.offer || p.pickTo); }
    // 아직 고르는 사람이 있으면 true (전투 정지)
    picking(dt) {
      if (!this.choosing()) {
        if (!this.players.some(p => p.owed)) return false;
        this.offerAugs();
      }
      this.pickLeft -= dt;
      for (const p of this.players) {
        if (this.pickLeft > (p.bot ? p.botPick : 0)) continue;
        if (p.offer) this.pickAug(p, p.offer[Math.floor(Math.random() * p.offer.length)]);
        else if (p.pickTo) this.steal(p, p.pickTo[Math.floor(Math.random() * p.pickTo.length)]);
      }
      return true;
    }
    // 화면에서 카드를 눌렀을 때. n: 몇 번째 카드인지
    choose(pi, n) {
      const p = this.players[pi];
      if (!p || this.over) return;
      if (p.offer) { if (p.offer[n]) this.pickAug(p, p.offer[n]); } else if (p.pickTo && p.pickTo[n] !== undefined) this.steal(p, p.pickTo[n]);
    }
    pickAug(p, a) {
      p.offer = null; p.augs.push(a);
      this.events.push(['g', p.index, a.index]);
      if (a.id === 'hero') p.hero = 1;
      if (a.id === 'score') p.score = [];
      if (a.id === 'cat') { p.catAt = this.time + 20; p.catMe = this.time + 60; }
      if (a.id === 'bomb') p.bombAt = this.time + 20;
      if (a.id === 'name') {
        const foes = this.players.filter(q => q.team !== p.team && !q.blank).map(q => q.index), human = foes.filter(i => !this.players[i].bot);
        if (foes.length === 1) this.steal(p, foes[0]);
        else if (foes.length) { p.pickTo = p.bot && human.length ? human : foes; this.pickLeft = Math.max(this.pickLeft, 10); }
      }
      for (const u of this.units) if (u.owner === p.index && u.hp > 0) this.refresh(u);
    }
    steal(p, i) { p.pickTo = null; this.players[i].blank = true; this.events.push(['n', p.index, i]); }
    cap() { return CAP; }
    freeCap() { return FREE_CAP; }
    // 정예 여부와 증강을 반영해 유닛의 실제 능력치를 다시 계산한다
    refresh(a) {
      const u = a.u, p = this.players[a.owner], m = { hp: a.elite ? 1.6 : 1, dmg: a.elite ? 1.4 : 1, rate: 1, speed: 1, range: 1 };
      const all = k => { for (const q in m) m[q] *= k; };
      if (a.hero) { m.hp = m.dmg = 1000; m.speed = 0.1; } else if (!a.turned) { // 넘어온 유닛은 원래 능력치 그대로
        if (this.has(p, 'lefty')) all(1.1);
        if (a.mob) all(this.has(p, 'ally') ? 0.42 : 0.6); else if (this.has(p, 'ally')) all(0.7);
      }
      const max = a.fake ? 1 : Math.max(1, Math.round(u.hp * m.hp));
      a.hp = a.maxHp ? a.hp * max / a.maxHp : max; a.maxHp = max; a.siege = (u.castle || 1) * (this.has(p, 'why') && !a.hero && !a.turned ? 5 : 1);
      a.power = a.fake ? 0 : m.dmg; a.dmg = u.dmg * a.power; a.cd = u.cd / m.rate; a.speed = u.speed * m.speed; a.range = u.range * m.range;
    }

    // 시간마다 일어나는 증강: 고양이, 폭탄, 악보
    tickAugs() {
      const t = this.time;
      for (const p of this.players) {
        const foes = () => this.players.filter(q => q.team !== p.team), any = a => a[Math.floor(Math.random() * a.length)];
        if (this.has(p, 'cat')) {
          if (t >= p.catAt) { p.catAt = t + 20; this.cat(any(foes())); }
          if (t >= p.catMe) { p.catMe = t + 60; this.cat(p); }
        }
        if (this.has(p, 'bomb') && t >= p.bombAt) {
          const to = foes().filter(q => !q.bomb);
          if (to.length && !this.players.some(q => q.bomb && q.bomb.owner === p.index)) this.giveBomb(any(to), p.index, p.index, t + BOMB_TIME);
        }
        const b = p.bomb;
        if (b && t >= b.until) {
          p.bomb = null; this.players[b.owner].bombAt = t + BOMB_REST; this.events.push(['z', p.index]);
          for (const a of this.units) if (a.owner === p.index && a.hp > 0 && !a.hero) { this.events.push(['x', Math.round(a.x), Math.round(a.y), 60]); this.kill(a); }
        } else if (b && t >= b.bot) this.passBomb(p);
      }
      this.songs.forEach((g, team) => {
        if (!g || this.over) return;
        if (g.unit.hp <= 0 || g.unit.team !== team) this.events.push(['o', team, 0]); // 죽거나 빼앗기면 멈춘다
        else if (t < g.at) return;
        else { // 건물 하나를 부수고 드래곤은 사라진다
          const q = this.front(1 - team); q.hp = 0; this.kill(g.unit);
          if (q.id === 'castle') return this.finish(team, 'song');
          this.events.push(['k', q.team, q.i, 1]);
        }
        this.songs[team] = null; this.play(team);
      });
    }
    // 연주를 기다리는 드래곤이 있으면 한 마리씩 차례로 연주한다
    play(team) {
      const a = !this.songs[team] && this.units.find(u => u.singer && u.hp > 0 && u.team === team);
      if (!a) return;
      a.singer = false; this.songs[team] = { unit: a, at: this.time + SONG_TIME }; this.events.push(['o', team, 1]);
    }
    cat(p) {
      let w = ''; while (w.length < 3) w += CATS[Math.floor(Math.random() * CATS.length)];
      this.events.push(['t', p.index, w]);
      if (p.bot && p.plan) p.plan.left += 1.5;
    }
    // 폭탄의 시간(until)은 누구에게 넘어가도 그대로 흐른다. owner: 폭탄 돌리기를 고른 사람
    giveBomb(p, from, owner, until, last) {
      const pool = BOMBS.filter(w => w !== last), text = pool[Math.floor(Math.random() * pool.length)], d = DIFF[p.bot], n = strokes(text), t = this.time;
      let bot = Infinity;
      if (d) { const w = n / (d.cpm / 60) * (Math.random() < d.err * 2 ? 2 : 1); bot = t + 0.7 + rnd(...d.think) + w; if (p.plan) p.plan.left += bot - t; }
      p.bomb = { owner, text, keys: keys(text), n, at: t, until, bot };
      this.events.push(['w', from, p.index]);
    }
    // 상대가 치면 주인에게, 주인이 치면 상대 아무에게나. 받을 사람이 다른 폭탄을 들고 있으면 서로 바꾼다
    passBomb(p) {
      const b = p.bomb, foes = this.players.filter(q => q.team !== p.team), free = foes.filter(q => !q.bomb), pool = free.length ? free : foes;
      const boss = this.players[b.owner], to = boss.team !== p.team && (!boss.bomb || !free.length) ? boss : pool[Math.floor(Math.random() * pool.length)], c = to.bomb;
      p.bomb = null; this.giveBomb(to, p.index, b.owner, b.until, b.text);
      if (c) this.giveBomb(p, to.index, c.owner, c.until, c.text);
    }

    // 플레이어가 엔터를 누른 문장
    command(pi, text) {
      const p = this.players[pi];
      if (!p || this.over) return { ok: false, reason: 'over' };
      const typed = keys(text).replace(/ $/, '');
      if (this.choosing()) return { ok: false, reason: 'pause', mine: !!(p.offer || p.pickTo), combo: p.combo };
      if (p.bomb && typed === p.bomb.keys) {
        const n = p.bomb.n;
        if (this.time - p.bomb.at < n / 25) return { ok: false, reason: 'fast', combo: p.combo };
        p.combo++; p.best = Math.max(p.best, p.combo); p.strokes += n; this.passBomb(p);
        return { ok: true, bomb: true, combo: p.combo, strokes: n };
      }
      const mob = this.has(p, 'stop'), lotto = !mob && this.has(p, 'lotto') && typed === LOTTO_KEY;
      if (p.bomb && !mob && typed === SPELL_KEY) return { ok: false, reason: 'bomb', combo: p.combo };
      const magic = !mob && this.spell(p, typed);
      if (magic) return magic;
      const f = this.flags(p), hit = mob ? (typed === MOB_KEY ? { t: UNITS[roll(MOB_ODDS)], n: 5 } : null) : lotto ? { t: null, n: 4 } : book(f).get(typed);
      if (!hit) {
        p.combo = 0; p.misses++;
        return { ok: false, reason: mob ? 'stop' : 'miss', combo: 0 };
      }
      const u = hit.t && hit.t.hp ? hit.t : null, item = hit.t && !u ? hit.t : null, hero = !!u && !mob && f.hero && u.id === 'soldier';
      const c = lotto ? { gold: LOTTO, stone: 0, big: 0 } : u && !mob ? costOf(u, f) : { gold: 0, stone: 0, big: 0 };
      if (p.gold < c.gold || p.stone < c.stone || p.big < c.big) {
        return { ok: false, reason: 'cost', gold: Math.max(0, c.gold - p.gold), stone: Math.max(0, c.stone - p.stone), big: Math.max(0, c.big - p.big), combo: p.combo };
      }
      if (mob && p.mob >= MOB_CAP) return { ok: false, reason: 'mob', combo: p.combo };
      if (u && !mob && !hero) {
        if (!u.gold && p.free >= this.freeCap()) return { ok: false, reason: 'free', combo: p.combo };
        if (p.count >= this.cap()) return { ok: false, reason: 'cap', combo: p.combo };
      }
      // 사람이 칠 수 없는 속도(분당 1500타 이상)는 막는다
      p.budget = Math.min(BURST, p.budget + (this.time - p.budgetAt) * 25);
      p.budgetAt = this.time;
      const n = hit.n;
      if (p.budget < n) return { ok: false, reason: 'fast', combo: p.combo };
      p.budget -= n; if (!p.bomb) p.chant = null;
      p.combo++; p.best = Math.max(p.best, p.combo);
      p.strokes += n;
      // 연속 기록을 채우면 다음에 부르는 유닛이 정예가 된다 (주머니를 치다가 채워도 날아가지 않게)
      if (p.combo % ELITE_EVERY === 0) p.charged = true;
      if (item) {
        p.jobs[item.index]++;
        return { ok: true, item: item.index, combo: p.combo, strokes: n };
      }
      for (const k in p.own) { p[k] -= c[k]; p.own[k] = Math.max(0, p.own[k] - c[k]); }
      if (lotto) return { ok: true, lotto: this.draw(p), combo: p.combo, strokes: n };
      p.summons++;
      if (mob) { this.spawn(u, p.team, pi, false, { mob: true }); if (u.gold) this.events.push(['b', pi, u.index]); return { ok: true, unit: u.index, mob: true, combo: p.combo, strokes: n }; }
      if (u.big || hero) this.events.push(['b', pi, u.index, hero ? 1 : 0]);
      const elite = p.charged && !hero; if (!hero) p.charged = false; else p.hero = 2;
      const a = this.spawn(u, p.team, pi, elite, { hero });
      if (this.has(p, 'fake')) for (let i = 0; i < 4; i++) this.spawn(u, p.team, pi, elite, { hero, fake: true });
      // 악보: 세 주문을 혼자 쓴 뒤 직접 부른 드래곤이 연주를 시작한다
      if (u.id === 'dragon' && p.score && p.score.length === 3) { a.singer = true; this.play(p.team); }
      return { ok: true, unit: u.index, elite, hero, combo: p.combo, strokes: n };
    }
    draw(p) {
      const i = roll(LOTTO_ODDS), win = [0, 2, 5, 0][i] * LOTTO;
      p.gold += win; p.own.gold += win;
      if (i === 3) for (let k = 0; k < 5; k++) this.spawn(UNITS[11], p.team, p.index, false, { nolimit: true });
      this.events.push(['l', p.index, i]);
      return i;
    }

    // 일꾼들이 벌어 온다
    work(dt) {
      for (const p of this.players) ITEMS.forEach((t, i) => {
        if (!p.jobs[i]) return;
        p.earn[i] += p.jobs[i] * dt / t.every;
        const n = Math.floor(p.earn[i] + 1e-6);
        if (n > 0) { p.earn[i] -= n; p[t.gives] += n; p.own[t.gives] += n; }
      });
    }

    // '주문' → 이름 → 긴 글 순서로 받는다. 주문과 상관없는 입력이면 null
    spell(p, typed) {
      const none = { ok: false, reason: 'spell', combo: p.combo };
      if (typed === SPELL_KEY) {
        if (!this.spells[p.team]) return none;
        p.chant = { i: -1 };
        return { ok: true, menu: true, combo: p.combo };
      }
      if (!p.chant) return null;
      if (p.chant.i < 0) {
        const s = SPELLS.find(q => q.name === typed);
        if (!s) return null;
        p.chant = { i: s.index, at: this.time };
        this.events.push(['c', p.index, s.index]);
        return { ok: true, chant: s.index, combo: p.combo };
      }
      const s = SPELLS[p.chant.i];
      if (typed !== s.keys) return null;
      if (!this.spells[p.team]) { p.chant = null; return none; }
      if (this.time - p.chant.at < s.strokes / 25) return { ok: false, reason: 'fast', combo: p.combo };
      p.combo++; p.best = Math.max(p.best, p.combo); p.strokes += s.strokes;
      this.cast(p, s.index);
      return { ok: true, cast: s.index, combo: p.combo, strokes: s.strokes };
    }
    cast(p, i) {
      const foe = 1 - p.team;
      p.chant = null; this.spells[p.team]--;
      this.events.push(['m', p.index, i]);
      for (const q of this.players) if (q.score && q.team === p.team) { // 남이 쓰거나 같은 주문을 또 쓰면 악보가 깨진다
        if (q !== p || q.score.includes(i)) { q.score = null; q.broken = true; } else { q.score.push(i); this.events.push(['q', q.index, q.score.length]); }
      }
      if (SPELLS[i].id === 'dark') this.dark[foe] = this.time + DARK;
      else if (SPELLS[i].id === 'greed') {
        for (const q of this.players) if (q.team === foe) for (const k in q.own) { q.own[k] = 0; q[k] = 0; }
      } else {
        for (const a of this.units) if (a.hp > 0) this.kill(a);
        this.units = []; this.pending = [];
      }
    }
    // 어려움과 지옥 컴퓨터가 지금 쓸 만한 주문. 외우는 동안 막아 줄 동료가 있는 3대3부터 쓴다. 같은 팀에 사람이 있으면 사람에게 맡긴다.
    wish(p) {
      if (this.size < 3 || !this.spells[p.team] || (p.bot !== 'hard' && p.bot !== 'hell') || this.players.some(q => q.team === p.team && !q.bot)) return -1;
      const foe = this.teams[1 - p.team], worth = t => this.units.reduce((n, a) => n + (a.team === t ? ((a.u.gold || 0) + 60 * (a.u.big || 0) + 8) * a.hp / a.maxHp : 0), 0);
      if (worth(1 - p.team) > worth(p.team) + 180) return 1;
      if (foe.gold >= 150 || foe.big >= 2) return 2;
      return this.players.some(q => !q.bot) && this.units.length > 5 && Math.random() < 0.1 ? 0 : -1;
    }

    // tag: hero 영웅, mob 포잇, fake 가짜, nolimit 병력 한도에 안 들어감
    spawn(u, team, owner, elite, tag = {}) {
      const dir = team ? -1 : 1, lane = rnd(-190, 190), p = this.players[owner];
      const near = this.has(p, 'why') && !tag.hero, goal = this.front(1 - team), at = near ? LEN - goal.at - goal.r - 60 : CASTLE_R + 25;
      const k = team ? LEN - at : at, side = lane * (near && goal.id === 'wall' ? 0.9 : 0.45);
      const unit = {
        id: this.nextId++, u, team, owner, elite: !!elite, lane, r: u.r * (elite ? 1.2 : 1),
        hero: !!tag.hero, mob: !!tag.mob, fake: !!tag.fake, turned: false, lim: !(tag.hero || tag.mob || tag.fake || tag.nolimit),
        x: CASTLES[0].x + UX * k - UY * side, y: CASTLES[0].y + UY * k + UX * side,
        hp: 0, maxHp: 0, cool: rnd(0, 0.3), target: null, look: rnd(0, 0.3), dir
      };
      this.refresh(unit);
      this.units.push(unit);
      if (p) { if (unit.lim) { p.count++; if (!u.gold) p.free++; } if (unit.mob) p.mob++; }
      return unit;
    }
    // 필드에서 빠질 때 주인의 병력 수를 되돌린다
    release(a) {
      const p = this.players[a.owner];
      if (p && a.lim) { p.count--; if (!a.u.gold) p.free--; }
      if (p && a.mob) p.mob--;
      a.lim = a.mob = false;
    }
    kill(a) {
      a.hp = 0; this.release(a);
      this.events.push(['d', a.u.index, a.team, Math.round(a.x), Math.round(a.y)]);
    }
    // 내 동료가 돼라: 죽인 적이 편을 바꾼다
    turn(a, owner) {
      this.release(a);
      a.owner = owner; a.team = this.players[owner].team; a.dir = a.team ? -1 : 1; a.turned = true; a.singer = false; a.target = null; a.look = 0;
      a.hp = Math.min(a.maxHp, a.hp + a.maxHp / 2);
      this.events.push(['v', Math.round(a.x), Math.round(a.y), owner, a.u.index]);
    }

    hurt(target, amount, owner, castleMul, by) {
      if (!amount) return;
      if (target.hp <= 0 || this.over) return;
      if (target.castle) {
        if (target !== this.front(target.team)) return;
        target.hp = Math.max(0, target.hp - amount * (castleMul || 1) * (this.time > SUDDEN ? 1.6 : 1));
        if (target.hp > 0) return;
        if (target.id === 'castle') return this.finish(1 - target.team, 'castle');
        this.events.push(['k', target.team, target.i]);
        for (const p of this.players) if (p.team === target.team) p.owed++; // 건물을 잃은 팀이 증강을 고른다
        return;
      }
      target.hp -= amount;
      if (target.hp <= 0) {
        this.kill(target);
        if (this.players[owner] && !target.fake) this.players[owner].kills++;
        if (by && by.hp > 0 && by.team !== target.team && !by.fake && !by.hero && !target.fake && this.has(this.players[target.owner], 'ally') && Math.random() < 0.03) this.turn(by, target.owner);
      }
    }

    finish(winner, why) {
      if (this.over) return;
      this.over = { winner, why };
    }

    // 도착 지점에 피해를 준다. 광역이면 중심은 100%, 나머지는 50%.
    impact(team, owner, target, x, y, dmg, splash, castleMul, from, full) {
      if (target.hp > 0) this.hurt(target, dmg, owner, castleMul, from);
      if (!splash) return;
      for (const e of this.units) {
        if (e.team === team || e === target || e.hp <= 0) continue;
        const dx = e.x - x, dy = e.y - y, R = splash + e.r;
        if (dx * dx + dy * dy < R * R) this.hurt(e, full ? dmg : dmg * 0.5, owner, 1, from);
      }
    }

    attack(a, t) {
      const u = a.u;
      a.cool = a.cd * rnd(0.93, 1.07);
      const [x, y] = t.castle ? aim(t, a.x, a.y, a.dir) : [t.x, t.y];
      this.events.push(['a', a.id]);
      if (u.shot) {
        const speed = u.shot === 'bolt' ? 3000 : u.shot === 'rock' ? 330 : u.shot === 'arrow' ? 620 : 480;
        const d = Math.max(0.06, Math.hypot(x - a.x, y - a.y) / speed);
        this.events.push(['s', u.shot, Math.round(a.x), Math.round(a.y), Math.round(x), Math.round(y), +d.toFixed(2), u.splash || 0]);
        this.pending.push({ at: this.time + d, team: a.team, owner: a.owner, t, x, y, dmg: a.dmg, splash: u.splash, castle: a.siege, from: a });
      } else {
        this.impact(a.team, a.owner, t, x, y, a.dmg, u.splash, a.siege, a);
        if (u.id === 'golem') this.events.push(['x', Math.round(a.x + a.dir * 30), Math.round(a.y), u.splash]);
      }
    }

    step(dt) {
      if (this.over || this.picking(dt)) return;
      this.time += dt;
      this.work(dt);
      this.tickAugs();
      if (this.over) return;
      for (const p of this.players) if (p.bot) this.think(p, dt);
      const units = this.units;

      // 날아가던 공격 도착
      if (this.pending.length) {
        const due = this.pending.filter(q => q.at <= this.time);
        if (due.length) {
          this.pending = this.pending.filter(q => q.at > this.time);
          for (const q of due) {
            const alive = q.t.hp > 0 && !q.t.castle;
            this.impact(q.team, q.owner, q.t, alive ? q.t.x : q.x, alive ? q.t.y : q.y, q.dmg, q.splash, q.castle, q.from, q.full);
          }
        }
      }

      for (const a of units) {
        if (a.hp <= 0) continue;
        a.cool -= dt; a.look -= dt;
        const goal = this.front(1 - a.team), walled = goal.id === 'wall' ? LEN - goal.at : Infinity;
        if (a.look <= 0 || (a.target && a.target.hp <= 0)) {
          a.look = 0.3;
          a.target = null;
          let best = Math.max(260, a.range + 60);
          for (const e of units) {
            if (e.team === a.team || e.hp <= 0) continue;
            const d = Math.hypot(e.x - a.x, e.y - a.y) - e.r;
            if (d > a.range + a.r && ahead(a.team, e.x, e.y) > walled) continue; // 방벽 너머라 닿지 않는다
            if (d < best) { best = d; a.target = e; }
          }
          const dc = reach(goal, a.x, a.y);
          // 투석기는 사거리에 건물이 들어오면 건물을 먼저 친다
          if (dc < best || (a.u.id === 'catapult' && dc < a.range)) a.target = goal;
        }
        if (a.u.heal && a.power && a.cool <= 0) {
          let worst = 0.98, who = null;
          for (const f of units) {
            if (f.team !== a.team || f === a || f.hp <= 0) continue;
            const q = f.hp / f.maxHp;
            if (q < worst && Math.hypot(f.x - a.x, f.y - a.y) < a.range) { worst = q; who = f; }
          }
          if (who) {
            who.hp = Math.min(who.maxHp, who.hp + a.u.heal * a.power);
            a.cool = a.cd;
            this.events.push(['a', a.id], ['h', Math.round(who.x), Math.round(who.y)]);
          }
        }
        const t = a.target;
        let gx, gy;
        if (t) {
          const [tx, ty] = t.castle ? aim(t, a.x, a.y, a.dir) : [t.x, t.y];
          const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy) || 1;
          if ((t.castle ? reach(t, a.x, a.y) : d - t.r) - a.r <= a.range) {
            if (a.cool <= 0) this.attack(a, t);
            continue;
          }
          gx = dx / d; gy = dy / d;
        } else {
          // 길 방향으로 전진하면서 자기 줄을 찾아간다
          const side = sideOf(a.x, a.y);
          const left = goal.id === 'wall' ? 500 : LEN - goal.at - ahead(a.team, a.x, a.y);
          const want = a.lane * Math.max(0, Math.min(1, left / 500)), fix = Math.max(-0.5, Math.min(0.5, (want - side) / 120));
          gx = UX * a.dir - UY * fix; gy = UY * a.dir + UX * fix;
          const g = Math.hypot(gx, gy); gx /= g; gy /= g;
        }
        a.x += gx * a.speed * dt; a.y += gy * a.speed * dt;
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

      // 적 방벽이 서 있으면 아무도 지나가지 못한다
      for (const a of units) {
        if (this.structs[1 - a.team][0].hp <= 0) continue;
        const over = ahead(a.team, a.x, a.y) - (LEN - STRUCTS[0].at - STRUCTS[0].r - a.r * 0.5);
        if (over > 0) { a.x -= UX * a.dir * over; a.y -= UY * a.dir * over; }
      }

      // 방벽, 전진기지, 성의 주둔군 사격. 총공격 시간에는 멈춘다.
      if (this.time < SUDDEN) for (const c of this.structs.flat()) {
        c.cool -= dt;
        if (c.hp <= 0 || c.cool > 0) continue;
        let best = c.range, t = null;
        for (const e of units) {
          if (e.team === c.team || e.hp <= 0) continue;
          const d = reach(c, e.x, e.y);
          if (d < best) { best = d; t = e; }
        }
        if (!t) continue;
        c.cool = c.cd / (1 + 0.3 * (this.size - 1));
        const from = c.id === 'wall' ? aim(c, t.x, t.y) : [c.x, c.y];
        this.events.push(['s', c.shot, Math.round(from[0]), Math.round(from[1] - (c.id === 'castle' ? 120 : 50)), Math.round(t.x), Math.round(t.y), 0.3, c.splash || 0]);
        this.pending.push({ at: this.time + 0.3, team: c.team, owner: -1, t, x: t.x, y: t.y, dmg: c.dmg, splash: c.splash, full: true });
      }

      this.units = units.filter(u => u.hp > 0);
      if (!this.over && this.time >= LIMIT) {
        // 남은 건물 수, 같으면 남은 체력 비율로 가린다
        const [a, b] = this.structs.map(t => t.reduce((n, q) => n + (q.hp > 0 ? 10 + q.hp / q.max : 0), 0));
        this.finish(Math.abs(a - b) < 0.001 ? -1 : a > b ? 0 : 1, 'time');
      }
    }

    // 컴퓨터도 사람처럼 정해진 타수로 문장을 '친다'
    think(p, dt) {
      const d = DIFF[p.bot] || DIFF.normal;
      if (!p.plan) {
        const s = this.wish(p);
        if (s >= 0 && Math.random() < 0.3 && !this.players.some(q => q.team === p.team && q.plan && q.plan.spell !== undefined)) p.plan = { spell: s, left: SPELLS[s].strokes / (d.cpm / 60) };
      }
      if (!p.plan) {
        if (this.has(p, 'stop')) p.plan = { word: MOB_WORD, miss: Math.random() < d.err, left: rnd(...d.think) * 0.4 + 6 / (d.cpm / 60) };
      }
      if (!p.plan) {
        const f = { ...this.flags(p), why: this.has(p, 'why') }, reach = { easy: 24, normal: 40, hard: 99, hell: 99 }[p.bot] || 40;
        // 컴퓨터는 자기가 번 만큼만 쓰고, 같은 팀에 사람이 있으면 무료 자리도 남겨 둔다
        const human = this.players.some(q => q.team === p.team && !q.bot), purse = { jobs: p.jobs };
        for (const k in p.own) purse[k] = p.own[k] = Math.min(p.own[k], p[k]);
        const room = p.free < this.freeCap(p.index) - (human ? 4 : 0);
        const pool = UNITS.filter(u => u.strokes <= reach && (u.gold || room));
        const hard = p.bot === 'hard' || p.bot === 'hell';
        // 적이 지키는 건물 가까이 오면 빨리 나오는 유닛을 고른다
        const danger = !f.why && this.time >= this.dark[p.team] && this.units.some(e => e.team !== p.team && ahead(p.team, e.x, e.y) < this.front(p.team).at + 200);
        const w = pool.map(u => (danger ? 1 / (1 + (u.gold || 0)) : u.gold ? 1 : 1.6) * (u.id === 'healer' ? 0.5 : 1) * (u.id === 'catapult' && this.time < 40 ? 0.3 : 1));
        let r = Math.random() * w.reduce((s, v) => s + v, 0), i = 0;
        while (i < pool.length - 1 && (r -= w[i]) > 0) i++;
        // 목표 유닛을 정해 두고 돈과 소환석을 모은다. 위험하거나 모으는 중간중간에는 무료 유닛으로 버틴다.
        if (!p.goal || (!p.goal.gold && !room)) p.goal = pool[i];
        let next = nextWord(purse, p.goal, reach, costOf(p.goal, f));
        // 기다리는 동안 지금 살 수 있는 다른 유닛도 부른다
        const can = next === p.goal ? [] : pool.filter(u => { const c = costOf(u, f); return u.gold && purse.gold >= c.gold && purse.stone >= c.stone && purse.big >= c.big; });
        if (can.length && Math.random() < (danger ? 0.8 : 0.3)) next = can[Math.floor(Math.random() * can.length)];
        else if (room && next !== p.goal && (danger ? Math.random() < 0.75 : Math.random() < (hard ? 0.35 : 0.4))) next = UNITS[Math.random() < 0.5 ? 0 : 1];
        const miss = Math.random() < d.err + (p.blank ? 0.08 : 0), word = phraseOf(next, f); // 글자를 빼앗기면 더 틀린다
        p.plan = { u: next, word, miss, left: rnd(...d.think) + (strokes(word) * (f.lefty && next.hp ? 2 : 1) + 1) / (d.cpm / 60) }; // 거꾸로 치면 두 배 걸린다
      }
      p.plan.left -= dt;
      if (p.plan.left > 0) return;
      if (p.plan.spell !== undefined) { // 다 외웠을 때도 쓸모가 있어야 쓴다
        const s = p.plan.spell; p.plan = null;
        if (this.spells[p.team] && (!s || this.wish(p) === s)) { p.strokes += SPELLS[s].strokes; this.cast(p, s); }
        return;
      }
      const r = this.command(p.index, p.plan.miss ? 'ㅋ' : p.plan.word);
      if (r.ok && p.plan.u && p.plan.u === p.goal) p.goal = null;
      p.plan = r.reason === 'cap' || r.reason === 'mob' ? { ...p.plan, miss: false, left: 0.5 } : null;
    }

    // 증강 때문에 생긴 상태. 없으면 0
    state(p) {
      const x = {};
      if (p.hero) x.h = p.hero;
      if (p.blank) x.b = 1;
      if (p.mob) x.m = p.mob;
      if (p.score || p.broken) x.q = p.score ? p.score.length : -1;
      if (p.bomb) x.z = [p.bomb.text, Math.max(0, Math.ceil(p.bomb.until - this.time))];
      if (p.pickTo) x.t = p.pickTo;
      return Object.keys(x).length ? x : 0;
    }
    snapshot() {
      const s = {
        time: +this.time.toFixed(1),
        st: this.structs.map(t => t.flatMap(q => [Math.ceil(q.hp), q.max])),
        sp: this.spells, dark: this.dark.map(t => Math.max(0, +(t - this.time).toFixed(1))),
        pause: this.choosing() ? Math.max(1, Math.ceil(this.pickLeft)) : 0, wait: this.players.filter(p => p.offer || p.pickTo).length,
        job: [0, 1].map(t => ITEMS.map((_, i) => this.players.reduce((n, p) => n + (p.team === t ? p.jobs[i] : 0), 0))),
        song: this.songs.map(g => (g ? Math.max(0, Math.ceil(g.at - this.time)) : -1)),
        u: this.units.map(a => [a.id, a.u.index, a.team, a.owner, Math.round(a.x), Math.round(a.y), Math.max(1, Math.round(a.hp / a.maxHp * 100)), (a.elite ? 1 : 0) + (a.hero ? 2 : 0) + (a.fake ? 4 : 0), a.target && a.target.x < a.x ? -1 : a.target ? 1 : a.dir]),
        p: this.players.map(p => [p.name, p.team, p.bot ? 1 : 0, p.strokes, p.summons, p.kills, p.best, p.count, p.misses, p.augs.map(a => a.index), p.offer ? p.offer.map(a => a.index) : 0, p.owed, this.cap(p.index), p.gold, p.stone, p.big, p.charged ? 1 : 0, p.free, this.freeCap(p.index), this.state(p)]),
        e: this.events, over: this.over
      };
      this.events = [];
      return s;
    }
  }

  return { Game, UNITS, ITEMS, SPELLS, SPELL_WORD, SPELL_MAX, nextWord, AUGS, phraseOf, costOf, choOf, HERO, MOB_WORD, MOB_CAP, MOB_ODDS, LOTTO_WORD, LOTTO, LOTTO_ODDS, BOMBS, AUG_WAIT, WORLD, CASTLES, CASTLE_R, STRUCTS, WALL_HALF, LEN, UX, UY, CAP, ELITE_EVERY, SUDDEN, LIMIT, FREE_CAP, DIFF, keys, strokes, jamo, progress };
});
