/* 타자전쟁 - 화면 전환, 타자 입력, 온라인 접속 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const { UNITS, ITEMS, DIFF, AUGS, SPELLS } = Sim;
  const store = { get: (k, d) => { try { return localStorage.getItem('tw_' + k) || d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('tw_' + k, v); } catch { /* 저장 불가 환경 */ } } };
  const view = new View($('field'), null);
  const input = $('type');

  let screen = 'home', opt = { size: +store.get('size', 1), diff: store.get('diff', 'easy') };
  let local = null;      // {game, acc, demo} 브라우저 안에서 도는 전투
  let online = false, room = null, me = -1, team = 0, startAt = 0, lastSnap = null, hot = false;
  let ws = null, retry = 0, speed = { keys: 0, ms: 0 }, typeFrom = 0;

  function show(s) {
    screen = s; document.body.dataset.screen = s;
    view.mini = s === 'game' ? $('mini') : null;
    if (s === 'game') input.focus();
  }
  let toastT;
  function toast(t) { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 3200); }

  // ---------- 소리 ----------
  let ac = null, muted = store.get('mute', '0') === '1';
  function beep(f, len, type, vol, slide) {
    if (muted || !ac) return;
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + len);
    g.gain.setValueAtTime(vol || 0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len);
  }
  const sfx = {
    key: () => beep(1500 + Math.random() * 300, 0.025, 'square', 0.015),
    ok: n => { beep(330 + n * 20, 0.1, 'triangle', 0.12); setTimeout(() => beep(500 + n * 30, 0.14, 'triangle', 0.12), 70); },
    elite: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.18, 'triangle', 0.13), i * 70)),
    bad: () => beep(170, 0.18, 'sawtooth', 0.05, 90),
    castle: () => beep(95, 0.25, 'sawtooth', 0.09, 45),
    tick: () => beep(440, 0.12, 'square', 0.05),
    go: () => beep(880, 0.35, 'square', 0.06),
    win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => beep(f, 0.3, 'triangle', 0.14), i * 130)),
    lose: () => [440, 370, 311, 233].forEach((f, i) => setTimeout(() => beep(f, 0.35, 'triangle', 0.13), i * 180))
  };
  addEventListener('pointerdown', audio, true); addEventListener('keydown', audio, true);
  function audio() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch { /* 소리 없이 진행 */ } }
  function paintMute() { $('mute').textContent = muted ? '소리 켜기' : '소리 끄기'; $('mute').setAttribute('aria-pressed', muted); }
  $('mute').onclick = () => { muted = !muted; store.set('mute', muted ? '1' : '0'); paintMute(); if (screen === 'game') refocus(); };
  paintMute();

  // ---------- 고르기 버튼 ----------
  function seg(id, get, set) {
    const paint = () => $(id).querySelectorAll('button').forEach(b => { const on = b.dataset.v === String(get()); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    $(id).onclick = e => { if (e.target.dataset.v) { set(e.target.dataset.v); paint(); } };
    paint(); return paint;
  }
  seg('segSize', () => opt.size, v => { opt.size = +v; store.set('size', v); });
  seg('segDiff', () => opt.diff, v => { opt.diff = v; store.set('diff', v); });
  const paintRoomDiff = seg('segRoomDiff', () => room && room.diff, v => net({ t: 'set', diff: v }));
  $('name').value = store.get('name', '타자왕' + (10 + Math.floor(Math.random() * 90)));
  $('name').onchange = () => { store.set('name', $('name').value.trim()); hello(); };
  const myName = () => $('name').value.trim() || '이름없음';

  // ---------- 유닛 목록 ----------
  const cards = UNITS.map(u => {
    const li = document.createElement('li'), cv = document.createElement('canvas'), w = document.createElement('span'), r = document.createElement('span'), c = document.createElement('span');
    c.className = 'c';
    cv.width = cv.height = 100; w.className = 'w'; w.textContent = u.word; r.className = 'r'; r.textContent = `${u.role} · ${u.strokes}타`;
    li.title = `체력 ${u.hp}, 공격력 ${u.dmg}, 골드 ${u.gold || 0}${u.stone ? ', 소환석 ' + u.stone : ''}${u.big ? ', 큰 소환석 ' + u.big : ''}`;
    li.append(cv, w, r, c); $('cards').append(li);
    return { u, li, cv, w, r, c };
  });
  const endsOf = word => { let n = 0; return [...word].map(ch => (n += Sim.jamo(ch).length)); };
  const spellCard = (() => {
    const li = document.createElement('li'), cv = document.createElement('canvas'), w = document.createElement('span'), r = document.createElement('span'), c = document.createElement('span'), x = cv.getContext('2d');
    li.className = 'magic'; w.className = 'w'; r.className = 'r'; r.textContent = '어둠, 종말, 재물'; c.className = 'c'; li.title = '주문을 치면 세 가지 가운데 하나를 고릅니다. 팀을 합쳐 세 번까지 쓸 수 있습니다.';
    cv.width = cv.height = 100; x.fillStyle = '#6a3fc0'; x.beginPath(); x.arc(50, 50, 32, 0, 7); x.fill(); x.fillStyle = '#eadfff'; x.beginPath(); x.arc(62, 42, 24, 0, 7); x.fill();
    li.append(cv, w, r, c); $('cards').insertBefore(li, $('cards').children[2]);
    return { word: Sim.SPELL_WORD, keys: Sim.keys(Sim.SPELL_WORD), blank: [], li, w, c, ends: endsOf(Sim.SPELL_WORD) };
  })();
  const gain = t => `${t.every}초마다 ${t.gives === 'gold' ? '1G' : t.gives === 'big' ? '큰 소환석 1' : '소환석 1'}`;
  const itemCards = ITEMS.map(u => {
    const li = document.createElement('li'), w = document.createElement('span'), b = document.createElement('b');
    li.className = u.gives === 'gold' ? '' : u.gives === 'big' ? 'st lg' : 'st'; w.className = 'w'; w.textContent = u.word; b.textContent = gain(u); li.title = `${u.strokes}타`;
    li.append(w, b); $('items').append(li);
    return { u, li, w };
  });
  // 증강이 있어야 보이는 문장: 포잇, 로또
  const [mobCard, lottoCard] = [Sim.MOB_WORD, Sim.LOTTO_WORD].map(word => {
    const li = document.createElement('li'), w = document.createElement('span'), b = document.createElement('b');
    li.className = 'extra'; li.hidden = true; w.className = 'w'; w.textContent = word; li.append(w, b); $('items').append(li);
    return { word, keys: Sim.keys(word), ends: endsOf(word), blank: [], li, w, b };
  });
  lottoCard.b.textContent = `-${Sim.LOTTO}G`;
  const all = [...itemCards, ...cards, spellCard, mobCard, lottoCard];
  // 증강에 따라 쳐야 하는 글과 값이 달라진다. 카드에는 늘 원래 이름이 보인다.
  let rules = {}, rulesKey = '';
  function setRules(p) {
    const has = id => !!p && p[9].some(i => AUGS[i].id === id), x = (p && p[19]) || {};
    const f = { cho: has('cho'), lefty: has('lefty'), hero: x.h === 1, stop: has('stop'), lotto: has('lotto'), blank: !!x.b }, key = JSON.stringify(f);
    if (key === rulesKey) return;
    rulesKey = key; rules = f; walletKey = '';
    for (const c of [...itemCards, ...cards]) {
      const t = Sim.phraseOf(c.u, f); c.word = c.u.word; c.keys = Sim.keys(t); c.ends = endsOf(t); c.rev = f.lefty && !!c.u.hp;
      if (!c.u.hp) { c.li.title = `${Sim.strokes(t)}타`; continue; }
      const q = c.cost = Sim.costOf(c.u, f); c.r.textContent = `${f.hero && c.u.id === 'soldier' ? '영웅, 단 한 명' : c.u.role} · ${Sim.strokes(t)}타`;
      if (!q.gold) continue;
      c.c.textContent = q.gold + 'G';
      for (const [n, k] of [[q.stone, 'gem'], [q.big, 'gem big']]) if (n) { const g = document.createElement('i'); g.className = k; c.c.append(' ', g, String(n)); }
    }
    mobCard.li.hidden = !f.stop; lottoCard.li.hidden = !f.lotto; $('top').classList.toggle('mob', f.stop);
    reblank(); hint();
  }
  // 이름을 빼앗기면 글자가 두세 개(다섯 글자까지는 하나) 빠져 보이고, 하나 칠 때마다 자리가 바뀐다
  function reblank() {
    for (const c of [...itemCards, ...cards]) {
      const at = [...c.word].map((ch, i) => (ch === ' ' ? -1 : i)).filter(i => i >= 0), n = at.length <= 5 ? 1 : 2 + Math.floor(Math.random() * 2);
      c.blank = []; if (rules.blank) while (c.blank.length < n) c.blank.push(at.splice(Math.floor(Math.random() * at.length), 1)[0]);
    }
  }
  // n타까지 친 만큼 밝게. 왼손잡이는 뒤에서부터 밝아진다
  function paintWord(c, n) {
    const real = [...c.word], seen = real.map((ch, i) => (c.blank.includes(i) ? '○' : ch)), k = c.ends.filter(e => e <= n).length, m = document.createElement('mark');
    if (c.rev) { m.textContent = real.slice(real.length - k).join(''); c.w.replaceChildren(seen.slice(0, real.length - k).join(''), m); } else { m.textContent = real.slice(0, k).join(''); c.w.replaceChildren(m, seen.slice(k).join('')); }
  }
  let walletKey = '';
  function paintWallet(gold, stone, big, charged, free, freeCap) {
    const key = [gold, stone, big, free, freeCap].join(); if (key === walletKey) return; walletKey = key;
    for (const [id, v] of [['gold', gold], ['stone', stone], ['big', big]]) {
      const el = $(id), was = +el.dataset.v || 0; if (was === v) continue;
      el.dataset.v = v; el.textContent = v.toLocaleString(); el.classList.remove('up', 'down'); void el.offsetWidth; if (v < was) el.classList.add('down'); else if (id !== 'gold' || v - was >= 100) el.classList.add('up'); // 골드는 늘 조금씩 늘어나니 깜빡이지 않는다
    }
    for (const c of cards) {
      const q = c.cost; if (!q.gold) c.c.textContent = `무료 ${free}/${freeCap}`;
      c.li.classList.toggle('poor', (!q.gold && free >= freeCap) || gold < q.gold || stone < q.stone || big < q.big);
    }
    lottoCard.li.classList.toggle('poor', gold < Sim.LOTTO);
  }
  // 우리 팀이 버는 속도
  function paintJobs(n) { ITEMS.forEach((t, i) => { const el = $(t.gives + 'Rate'), v = n[i] ? `+${n[i]}/${t.every > 1 ? t.every : ''}초` : ''; if (el.textContent !== v) el.textContent = v; }); }
  function paintArmy(n, cap) { $('army').textContent = `${n}/${cap}`; $('armyBar').style.transform = `scaleX(${Math.min(1, n / cap)})`; $('army').parentNode.classList.toggle('full', n >= cap); }
  const typedPart = (el, word, ends, n) => { const done = ends.filter(e => e <= n).length, m = document.createElement('mark'); m.textContent = word.slice(0, done); el.replaceChildren(m, word.slice(done)); };
  function hint() { paintHint(); followTab(); }
  function paintHint() {
    if (chant && !chant.hold) { paintChant(); return; }
    const raw = input.value, k = Sim.keys(raw); let any = false;
    for (const c of spellCards) {
      const hit = !!k && !$('spells').hidden && c.s.name.startsWith(k);
      any = any || hit; c.b.classList.toggle('hit', hit);
      if (hit) typedPart(c.t, c.s.word, c.ends, k.length); else c.t.textContent = c.s.word;
    }
    for (const c of all) {
      const hit = k && !c.li.hidden && (c.keys.startsWith(k) || k === c.keys + ' ');
      any = any || hit;
      c.li.classList.toggle('dim', !!k && !hit); c.li.classList.toggle('hit', !!hit);
      paintWord(c, hit ? k.length : 0);
    }
    if (bomb) { const hit = !!k && bomb.keys.startsWith(k); any = any || hit; typedPart($('bombText'), bomb.text, bomb.ends, hit ? k.length : 0); }
    if (k && !any) for (const c of all) c.li.classList.remove('dim');
    input.classList.toggle('bad', !!k && !any);
  }

  // ---------- 폭탄, 고양이, 악보 ----------
  let bomb = null; // {text, keys, ends}
  function paintBomb(z) {
    if ((z ? z[0] : '') !== (bomb ? bomb.text : '')) { bomb = z ? { text: z[0], keys: Sim.keys(z[0]), ends: endsOf(z[0]) } : null; $('bomb').hidden = !z; hint(); }
    if (z) { $('bombLeft').textContent = z[1] + '초'; $('bombWhy').textContent = '뒤에 터집니다! 치면 상대에게 넘깁니다'; $('bomb').classList.toggle('soon', z[1] <= 10); }
  }
  function catStep(w) { // 치던 글 사이에 엉뚱한 글자가 끼어든다. 주문은 커서를 옮길 수 없으니 끝에 붙는다
    if ((chant && chant.sent) || input.disabled) return;
    const v = [...input.value], at = chant && !chant.hold ? v.length : Math.floor(Math.random() * (v.length + 1));
    waitingCommit = false; v.splice(at, 0, w); setInput(v.join('')); hint(); sfx.bad(); feed('고양이가 키보드를 밟았습니다!', 'elite');
  }
  function say(t) { $('banner').textContent = t; bannerUntil = performance.now() + 2200; }
  function augEvents(s) {
    const who = i => (i === me ? '나' : s.p[i][0]), LOTTO = ['꽝', '200골드 당첨!', '500골드 당첨!', '1등! 드래곤 5마리!'];
    for (const e of s.e) {
      if (e[0] === 'n') { feed(`${s.p[e[2]][0]}: 문장에서 글자를 빼앗김`, 'elite'); if (e[2] === me) say('이름을 빼앗겼습니다'); } else if (e[0] === 't') { if (e[1] === me) catStep(e[2]); } else if (e[0] === 'w') { feed(`폭탄: ${who(e[1])} → ${who(e[2])}`); if (e[2] === me) sfx.castle(); } else if (e[0] === 'z') { feed(`${who(e[1])}: 폭탄이 터져 유닛 전멸`, 'elite'); sfx.castle(); if (e[1] === me) say('폭탄이 터졌습니다'); } else if (e[0] === 'q') { feed(`${s.p[e[1]][0]}: 악보 ${e[2]}/3`, 'elite'); if (e[2] === 3) say('악보가 완성됐다!'); } else if (e[0] === 'o') say(e[2] ? '연주가 시작됩니다' : '연주가 멈췄습니다'); else if (e[0] === 'l') { feed(`${who(e[1])}: 로또 ${LOTTO[e[2]]}`, e[2] ? 'elite' : ''); if (e[2] === 3) say('로또 1등!'); } else if (e[0] === 'v') feed(`${UNITS[e[4]].word}: ${s.p[e[3]][1] === team ? '우리 편이 되었습니다' : '상대 편이 되었습니다'}`, 'elite'); else if (e[0] === 'b' && e[3]) { say('영웅 병사 출격!'); sfx.elite(); } else if (e[0] === 'g' && AUGS[e[2]].id === 'hero') say('병사 한 명을 조심하라고?');
    }
    const songs = s.song.map((n, i) => (n < 0 ? '' : `♪ ${i === team ? '우리' : '상대'} 드래곤 연주 중, ${n}초 뒤 건물 파괴`)).filter(Boolean);
    $('song').hidden = !songs.length; $('song').textContent = songs.join('  /  ');
  }

  // ---------- 주문 ----------
  let chant = null; // {s, ends, saved, hold, sent}
  const spellCards = SPELLS.map(s => {
    const b = document.createElement('button'), t = document.createElement('strong'), d = document.createElement('span');
    b.type = 'button'; t.textContent = s.word; d.textContent = `${s.desc} · ${s.strokes}타`; b.append(t, d); $('spellCards').append(b);
    b.onclick = () => { input.value = ''; command(s.word, 0); input.focus(); };
    return { s, b, t, ends: endsOf(s.word) };
  });
  // 조합 중인 글자가 남지 않게 입력을 끝내고 칸을 바꾼다
  function setInput(v) { if (document.activeElement === input) { input.blur(); input.value = v; input.focus(); } else input.value = v; waitingCommit = false; }
  function openMenu() { $('spells').hidden = false; hint(); }
  function closeSpell() { const was = chant; chant = null; $('spells').hidden = $('chant').hidden = true; if (was) setInput(''); typeFrom = 0; hint(); }
  function openChant(i) {
    const s = SPELLS[i]; chant = { s, ends: endsOf(s.text), chars: [...s.text], saved: '', hold: false, sent: false };
    $('spells').hidden = true; $('chant').hidden = false; $('chantName').textContent = s.word; $('chant').scrollTop = 0; setInput(''); typeFrom = 0; hint();
  }
  // 회색 글 위에 친 만큼 덮어쓴다. 자판을 누른 순서로 견주므로 조합 중인 글자도 맞게 보인다.
  function paintChant() {
    const { s, ends, chars } = chant, raw = input.value, k = Sim.keys(raw);
    let n = 0; while (n < k.length && k[n] === s.keys[n]) n++;
    const done = ends.filter(e => e <= n).length, bad = k.length > n;
    const span = (cls, t) => { const e = document.createElement(cls === 'mark' ? 'mark' : 'span'); if (cls !== 'mark') e.className = cls; e.textContent = t; return e; };
    const out = [span('mark', chars.slice(0, done).join(''))], caret = document.createElement('i'); let next = done;
    if (bad) { const tail = [...raw.replace(/\s+/g, ' ')].slice(/[a-z]/i.test(raw) ? n : done); out.push(span('bad', tail.join('').replace(/ /g, '\u00a0') || '\u00a0')); next += tail.length; } else if (n > (ends[done - 1] || 0)) { out.push(span('part', chars[done])); next++; }
    out.push(caret, chars.slice(next).join(''));
    $('chantText').replaceChildren(...out); caret.scrollIntoView({ block: 'nearest' });
    $('chantLeft').textContent = bad ? '틀린 글자를 지우고 다시 치세요' : `${Math.floor(n / s.keys.length * 100)}%`;
    input.classList.remove('bad');
  }
  function tryCast() {
    if (!chant || chant.hold || chant.sent || Sim.keys(input.value).replace(/ $/, '') !== chant.s.keys) return false;
    const text = chant.s.text; chant.sent = true; command(text, chant.saved || !typeFrom ? 0 : performance.now() - typeFrom); return true;
  }
  // 증강을 고르는 동안에는 타자를 막는다. 치던 글은 그대로 두었다가 전투가 이어지면 계속 친다.
  function lockInput(on, mine) {
    input.placeholder = on ? (mine ? '타자 금지: 증강 카드를 눌러 고르세요' : '타자 금지: 다른 사람이 증강을 고르는 중') : '문장을 치고 엔터';
    if (on === input.disabled) return;
    if (on) input.blur();
    input.disabled = on;
    if (!on && screen === 'game') input.focus();
  }
  // 증강을 고르느라 전투가 멈추면 외우던 글을 맡아 두었다가 돌려준다
  function holdChant(on) {
    if (!chant || chant.hold === on) return;
    if (on) { chant.saved = input.value || ' '; chant.hold = true; $('chant').hidden = true; setInput(''); } else { chant.hold = false; $('chant').hidden = false; setInput(chant.saved.trimStart()); }
    hint();
  }
  document.querySelectorAll('#spells p button, #chant p button').forEach(b => { b.onclick = () => { closeSpell(); input.focus(); }; });
  $('chant').addEventListener('pointerdown', e => { if (e.target.tagName !== 'BUTTON') { e.preventDefault(); input.focus(); } });
  function spellText(e, s) { // 주문이 발동했을 때
    const mine = s.p[e[1]][1] === team, word = SPELLS[e[2]].word;
    $('banner').textContent = `${mine ? '우리 팀' : '상대 팀'}의 ${word}!`; bannerUntil = performance.now() + 2200;
    feed(`${s.p[e[1]][0]}: ${word} 발동`, 'elite'); if (mine) sfx.elite(); else sfx.castle();
  }

  // 왼쪽 위에 팀별로 이름을 보여 준다
  let rosterKey = '';
  function paintRoster(ps) {
    const key = JSON.stringify(ps.map(p => p.slice(0, 3))) + me; if (key === rosterKey) return; rosterKey = key;
    $('roster').replaceChildren(...[1, 0].map(t => {
      const row = document.createElement('div'), h = document.createElement('dt'), d = document.createElement('dd');
      row.className = t ? 'red' : 'blue'; h.textContent = (t ? '빨강팀' : '파랑팀') + (t === team ? ' (우리)' : '');
      ps.forEach((p, i) => { if (p[1] !== t) return; if (d.childNodes.length) d.append(', '); const n = document.createElement(i === me ? 'b' : 'span'); n.textContent = p[0]; d.append(n); });
      row.append(h, d); return row;
    }));
  }

  // ---------- 증강 ----------
  let offerKey = '', ownedKey = '', cap = Sim.CAP;
  function choose(n) { if (online) net({ t: 'pick', n }); else if (local) { local.game.choose(me, n); onSnap(local.game.snapshot()); } sfx.elite(); } // 누른 김에 바로 이어서 칠 수 있게
  function paintAugs(p, names) {
    const x = (p && p[19]) || {}, offer = (p && p[10]) || [], to = x.t || [], key = offer.join() + '/' + to.join();
    const owned = p ? [p[9].join(), x.q, x.h].join('/') : '';
    cap = p ? p[12] : Sim.CAP;
    if (key !== offerKey) {
      offerKey = key;
      const list = to.length ? to.map(i => [names[i], '이 사람의 문장에서 글자를 빼앗기']) : offer.map(i => [AUGS[i].word, AUGS[i].desc]);
      $('augAsk').textContent = to.length ? '누구의 이름을 빼앗을까요? 눌러 고르세요' : '전투 정지, 증강 카드를 눌러 고르세요';
      $('augCards').replaceChildren(...list.map(([word, desc], n) => {
        const b = document.createElement('button'), t = document.createElement('strong'), d = document.createElement('span');
        b.type = 'button'; t.textContent = word; d.textContent = desc; b.append(t, d); b.onclick = () => choose(n); return b;
      }));
      $('augs').hidden = !list.length;
      if (list.length) sfx.elite();
      hint();
    }
    if (owned !== ownedKey) {
      ownedKey = owned;
      const more = { score: x.q < 0 ? ' (악보가 깨졌다)' : ` ${x.q || 0}/3`, hero: x.h === 2 ? ' (사용함)' : '' };
      $('myAugs').replaceChildren(...(p ? p[9] : []).map(i => { const li = document.createElement('li'); li.textContent = AUGS[i].word + (more[AUGS[i].id] || ''); li.title = AUGS[i].desc; return li; }));
    }
  }

  // ---------- 타자 입력 ----------
  let waitingCommit = false, composing = false, sentKeys = [];
  input.addEventListener('compositionstart', () => { composing = true; });
  input.addEventListener('beforeinput', e => {
    if (/^insertFrom(Paste|Drop)/.test(e.inputType)) e.preventDefault();
    else if (/^insert(LineBreak|Paragraph)$/.test(e.inputType) && !waitingCommit) { e.preventDefault(); setTimeout(submit, 0); } // 엔터 키를 알려 주지 않는 휴대폰 자판
  });
  input.addEventListener('input', () => { if (!typeFrom && input.value) typeFrom = performance.now(); if (!input.value) typeFrom = 0; sfx.key(); hint(); advance(); tryCast(); });
  input.addEventListener('keydown', e => {
    if (e.key === 'Tab') { e.preventDefault(); const m = ['front', 'mine', 'enemy', 'all']; setCam(m[(m.indexOf(view.mode) + (e.shiftKey ? 3 : 1)) % 4]); return; }
    if (chant && !chant.hold && /^(Arrow(Left|Up|Right|Down)|Home|End|PageUp|PageDown)$/.test(e.key)) { e.preventDefault(); return; } // 커서는 늘 글 끝에 둔다
    if (e.key === 'Escape' && !(chant && chant.hold) && (chant || !$('spells').hidden)) { closeSpell(); return; }
    if (e.key === 'Escape') { input.value = ''; typeFrom = 0; hint(); return; }
    if (e.key !== 'Enter' && e.code !== 'Enter' && e.code !== 'NumpadEnter') return;
    // 한글은 마지막 글자가 조합 중일 때 엔터가 눌리므로 조합이 끝난 뒤에 보낸다
    if (e.isComposing || e.keyCode === 229) { waitingCommit = true; setTimeout(() => { if (waitingCommit) { waitingCommit = false; input.blur(); input.focus(); submit(); } }, 120); } else { e.preventDefault(); submit(); }
  });
  input.addEventListener('compositionend', () => { composing = false; if (waitingCommit) { waitingCommit = false; setTimeout(submit, 0); } });
  document.addEventListener('keydown', e => { if (screen === 'game' && document.activeElement !== input && !e.ctrlKey && !e.metaKey && !e.altKey && !(document.activeElement.tagName === 'BUTTON' && /^(Enter| |Tab)$/.test(e.key))) input.focus(); });

  function submit() {
    const text = input.value;
    if (chant && !chant.hold) { if (!tryCast() && !chant.sent) sfx.bad(); return; }
    if (!text.trim() || screen !== 'game') return;
    if (performance.now() < startAt) return;
    const ms = typeFrom ? performance.now() - typeFrom : 0;
    input.value = ''; typeFrom = 0; hint();
    command(text, ms);
  }
  function command(text, ms) {
    sentKeys.push(ms);
    if (online) net({ t: 'cmd', text }); else {
      advance();
      if (!local) { sentKeys.pop(); return; }
      ack(local.game.command(me, text)); onSnap(local.game.snapshot()); // 부른 유닛이 바로 보이게
    }
  }
  function ack(r) {
    const ms = sentKeys.shift() || 0;
    if (r.reason === 'pause') { sfx.bad(); feed(r.mine ? '먼저 증강 카드를 누르세요' : '증강을 고르는 동안에는 쉽니다'); return; }
    if (r.menu) { sfx.ok(1); openMenu(); return; }
    if (r.chant !== undefined) { sfx.ok(4); openChant(r.chant); return; }
    if (r.cast !== undefined) { if (ms > 60) { speed.keys += r.strokes; speed.ms += ms; $('cpm').textContent = Math.round(speed.keys / speed.ms * 60000); } $('combo').textContent = r.combo; closeSpell(); return; }
    if (chant && chant.sent) { chant.sent = false; if (r.reason === 'spell') closeSpell(); }
    if (r.ok && !$('spells').hidden) closeSpell();
    if (r.ok && (r.bomb || r.lotto !== undefined)) { if (r.lotto) sfx.elite(); else sfx.ok(4); $('combo').textContent = r.combo; return; }
    if (r.ok) {
      reblank(); hint();
      const c = r.item !== undefined ? itemCards[r.item] : cards[r.unit]; c.li.classList.remove('pop'); void c.li.offsetWidth; c.li.classList.add('pop');
      if (ms > 60) { speed.keys += r.strokes; speed.ms += ms; $('cpm').textContent = Math.round(speed.keys / speed.ms * 60000); }
      if (r.item !== undefined) { sfx.ok(Math.min(12, r.combo)); feed(`${['일꾼', '연금술사', '우주의 도움'][r.item]} +1 (${gain(c.u)})`); } else if (r.hero) sfx.elite(); else if (r.elite) { sfx.elite(); feed(`정예 ${c.u.word} 출격!`, 'elite'); } else { sfx.ok(Math.min(12, r.combo)); feed(`${c.u.word} 출격`); }
    } else if (r.reason !== 'over') {
      sfx.bad(); input.classList.remove('shake'); void input.offsetWidth; input.classList.add('shake');
      feed({ miss: '오타! 연속 기록이 끊겼습니다', stop: '포잇 만 칠 수 있습니다', mob: `포잇 유닛은 ${Sim.MOB_CAP}마리까지 나옵니다`, bomb: '폭탄부터 처리하세요', cap: `팀 병력이 가득 찼습니다 (${cap})`, cost: '팀 자원이 부족합니다: ' + [r.gold && `${r.gold}G`, r.stone && `소환석 ${r.stone}개`, r.big && `큰 소환석 ${r.big}개`].filter(Boolean).join(', '), free: '우리 팀의 병사와 궁수가 가득 찼습니다', spell: '우리 팀이 주문을 모두 썼습니다', fast: '너무 빠릅니다. 잠시 뒤 다시 치세요' }[r.reason] || '');
    }
    if (r.combo !== undefined) $('combo').textContent = r.combo;
  }
  function feed(t, cls) {
    const d = document.createElement('div'); d.textContent = t; if (cls) d.className = cls;
    $('feed').append(d); while ($('feed').children.length > 5) $('feed').firstChild.remove(); setTimeout(() => d.remove(), 3500);
  }

  // ---------- 휴대폰 ----------
  // 키보드가 올라오면 실제로 보이는 높이에 맞춰 화면을 다시 짠다. 아이폰은 키보드가 화면을 덮기만 해서 직접 재야 한다.
  const vv = window.visualViewport; let phone = false;
  function fit() {
    const W = vv ? vv.width * vv.scale : innerWidth, H = vv ? vv.height * vv.scale : innerHeight, b = document.body;
    phone = W <= 820 || (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) <= 600);
    b.classList.toggle('phone', phone); b.classList.toggle('low', phone && H < 520); b.classList.toggle('tiny', phone && H < 270);
    b.style.setProperty('--list', Math.max(60, Math.min(118, H - 212)) + 'px'); // 아주 작은 화면에서는 단어 목록을 줄여 전장을 남긴다
    b.style.setProperty('--vh', Math.round(H) + 'px'); b.style.setProperty('--vt', Math.round(vv ? vv.offsetTop : 0) + 'px');
  }
  if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }
  addEventListener('resize', fit);
  function setTab(t) { document.body.dataset.tab = t; document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t)); }
  $('tabs').onclick = e => { if (e.target.dataset.tab) setTab(e.target.dataset.tab); };
  for (const c of all) c.li.dataset.g = !c.u ? (c === spellCard ? 'low' : 'money') : !c.u.hp ? 'money' : c.u.big ? 'high' : c.u.stone ? 'mid' : 'low';
  // 치고 있는 단어가 다른 묶음에 있으면 그 묶음으로 넘어간다
  function followTab() {
    if (!phone || !input.value || (chant && !chant.hold)) return;
    const hit = all.filter(c => !c.li.hidden && c.li.classList.contains('hit'));
    if (hit.length && !hit.some(c => c.li.dataset.g === document.body.dataset.tab)) setTab(hit[0].li.dataset.g);
  }
  // 단어나 단추를 눌러도 키보드가 내려가지 않게 한다. 키보드를 내려 둔 휴대폰에서는 저절로 올리지 않는다.
  for (const id of ['top', 'cams', 'corner', 'field', 'send']) $(id).addEventListener('mousedown', e => e.preventDefault());
  function refocus() { if (!phone || document.activeElement === input) input.focus(); }
  $('send').onclick = () => { waitingCommit = false; if (composing) { input.blur(); input.focus(); } submit(); };

  // ---------- 카메라 ----------
  function setCam(m) { view.mode = m; document.querySelectorAll('#cams button').forEach(b => b.classList.toggle('on', b.dataset.cam === m)); }
  $('cams').onclick = e => { if (e.target.dataset.cam) { setCam(e.target.dataset.cam); refocus(); } };
  let drag = null;
  $('field').addEventListener('pointerdown', e => { if (screen !== 'game') return; drag = [e.clientX, e.clientY]; $('field').setPointerCapture(e.pointerId); e.preventDefault(); refocus(); });
  $('field').addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag[0], dy = e.clientY - drag[1];
    if (view.mode !== 'free' && Math.hypot(dx, dy) < 4) return;
    setCam('free'); view.cam.x -= dx / view.cam.z; view.cam.y -= dy / view.cam.z; drag = [e.clientX, e.clientY];
  });
  addEventListener('pointerup', () => { drag = null; }); addEventListener('pointercancel', () => { drag = null; });
  $('field').addEventListener('wheel', e => { if (screen !== 'game') return; e.preventDefault(); view.zoom = Math.max(0.5, Math.min(2.2, view.zoom * (e.deltaY > 0 ? 0.88 : 1.14))); }, { passive: false });
  const mini = e => { const b = $('mini').getBoundingClientRect(); setCam('free'); view.cam.x = (e.clientX - b.left) / b.width * Sim.WORLD.w; view.cam.y = (e.clientY - b.top) / b.height * Sim.WORLD.h; };
  $('mini').addEventListener('pointerdown', e => { e.preventDefault(); $('mini').setPointerCapture(e.pointerId); mini(e); refocus(); });
  $('mini').addEventListener('pointermove', e => { if (e.buttons) mini(e); });

  // ---------- 전투 ----------
  function enterGame(t, index, count) {
    lockInput(false);
    team = t; me = index; lastSnap = null; hot = false; speed = { keys: 0, ms: 0 }; sentKeys = []; typeFrom = 0;
    document.body.dataset.team = t; view.reset(t, index); view.zoom = 1; setCam('front');
    cards.forEach(c => drawIcon(c.cv, c.u.id, t));
    $('cpm').textContent = $('combo').textContent = '0'; paintArmy(0, Sim.CAP); paintJobs([0, 0, 0]); $('clock').textContent = '0:00'; $('clock').className = '';
    paintStructs([0, 1].map(() => Sim.STRUCTS.flatMap(q => [1, 1]))); ['A', 'B'].forEach(k => { $('num' + k).textContent = ''; });
    $('pause').hidden = $('dark').hidden = true; closeSpell(); spellCard.c.textContent = `무료 ${Sim.SPELL_MAX}/${Sim.SPELL_MAX}`; spellCard.li.classList.remove('poor'); paintAugs(null); setRules(null); paintBomb(null); $('song').hidden = true; $('roster').replaceChildren(); rosterKey = ''; document.body.classList.remove('blind'); paintWallet(0, 0, 0, 0, 0, Sim.FREE_CAP); $('feed').replaceChildren(); input.value = ''; hint(); show('game');
    startAt = performance.now() + count * 1000; bannerN = -1;
  }
  let bannerN = -1, bannerUntil = 0;
  function banner(now) {
    const left = Math.ceil((startAt - now) / 1000);
    if (left > 0) { if (left !== bannerN) { bannerN = left; $('banner').textContent = left; sfx.tick(); } } else if (bannerN > 0) { bannerN = 0; $('banner').textContent = '전투 시작!'; bannerUntil = now + 900; sfx.go(); } else if (bannerUntil && now > bannerUntil) { bannerUntil = 0; $('banner').textContent = ''; }
  }
  // 팀마다 방벽, 전진기지, 성의 체력과 지금 부술 차례인 건물
  const TEAM_NAME = ['파랑', '빨강'];
  function paintStructs(st) {
    st.forEach((q, i) => {
      const k = 'AB'[i], n = Math.max(0, [0, 1, 2].findIndex(j => q[j * 2] > 0));
      $('name' + k).textContent = `${TEAM_NAME[i]} ${Sim.STRUCTS[n].name}${i === team ? ' (우리)' : ''}`; $('num' + k).textContent = q[n * 2].toLocaleString();
      [...$('hp' + k).children].forEach((b, j) => { b.classList.toggle('now', j === n); b.firstChild.style.transform = `scaleX(${q[j * 2] / q[j * 2 + 1]})`; });
    });
  }
  let castleBeep = 0;
  function onSnap(s) {
    view.snap(s);
    if (screen !== 'game') return;
    if (lastSnap && s.st[team].some((v, i) => i % 2 === 0 && v < lastSnap.st[team][i]) && performance.now() - castleBeep > 700) { castleBeep = performance.now(); sfx.castle(); }
    lastSnap = s;
    paintStructs(s.st); paintRoster(s.p); document.body.classList.toggle('blind', s.dark[team] > 0);
    const sec = Math.floor(s.time); $('clock').textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    paintJobs(s.job[team]);
    if (s.p[me]) paintArmy(s.p[me][7], s.p[me][12]);
    const x = (s.p[me] && s.p[me][19]) || {}, mine = !!(s.p[me] && (s.p[me][10] || x.t));
    paintAugs(s.p[me], s.p.map(p => p[0])); setRules(s.p[me]); mobCard.b.textContent = `${x.m || 0}/${Sim.MOB_CAP}`;
    if (!s.pause) lockInput(false);
    holdChant(!!s.pause || !!x.z); paintBomb(x.z);
    if (s.pause) lockInput(true, mine);
    augEvents(s);
    spellCard.c.textContent = `무료 ${s.sp[team]}/${Sim.SPELL_MAX}`; spellCard.li.classList.toggle('poor', !s.sp[team]);
    $('dark').hidden = !s.dark[team] || !!s.pause; $('dark').textContent = `어둠이 시야를 가렸습니다 (${Math.ceil(s.dark[team])}초)`;
    for (const e of s.e) if (e[0] === 'm') spellText(e, s); else if (e[0] === 'c' && e[1] !== me && s.p[e[1]][1] === team) feed(`${s.p[e[1]][0]}: ${SPELLS[e[2]].word} 주문을 외우는 중`);
    $('augLeft').textContent = s.pause + '초';
    $('pause').hidden = !s.pause || mine; $('pause').textContent = `전투 정지: ${s.wait}명이 증강을 고르는 중 (${s.pause}초)`;
    if (s.p[me]) paintWallet(...s.p[me].slice(13, 19));
    for (const e of s.e) if (e[0] === 'b' && e[1] !== me && s.p[e[1]][1] === team) feed(`${s.p[e[1]][0]}: ${UNITS[e[2]].word} 출격`);
    for (const e of s.e) if (e[0] === 'k') {
      const won = e[1] !== team, n = Sim.STRUCTS[e[2]].name; if (won) sfx.elite(); else sfx.castle();
      $('banner').textContent = won ? `적 ${n} 파괴!` : `우리 ${n} 함락`; bannerUntil = performance.now() + 2200;
    }
    for (const e of s.e) if (e[0] === 'g') feed(`${e[1] === me ? '내' : s.p[e[1]][0]} 증강: ${AUGS[e[2]].word}`, e[1] === me ? 'elite' : '');
    if (!hot && s.time > Sim.SUDDEN) { hot = true; $('clock').className = 'hot'; $('banner').textContent = '총공격!'; bannerUntil = performance.now() + 2200; feed('주둔군이 사격을 멈추고 건물이 받는 피해가 커집니다', 'elite'); }
    if (s.over) finish(s);
  }
  function finish(s) {
    closeSpell(); paintBomb(null);
    const w = s.over.winner, win = w === team;
    $('verdict').textContent = w < 0 ? '무승부' : win ? '승리!' : '패배'; $('verdict').className = w < 0 ? '' : win ? 'win' : 'lose';
    $('why').textContent = s.over.why === 'time' ? '제한 시간이 끝나 남은 건물로 승부를 갈랐습니다.' : s.over.why === 'song' ? '악보가 끝까지 연주되어 성이 터졌습니다.' : win ? '상대 성을 무너뜨렸습니다.' : '우리 성이 무너졌습니다.';
    $('score').replaceChildren(...s.p.map((p, i) => ({ p, i })).sort((a, b) => a.p[1] - b.p[1] || b.p[3] - a.p[3]).map(({ p, i }) => {
      const tr = document.createElement('tr'); tr.className = (p[1] ? 'red' : '') + (i === me ? ' me' : '');
      for (const v of [p[0] + (p[2] ? ' (컴퓨터)' : ''), p[3], p[4], p[5], p[6]]) { const td = document.createElement('td'); td.textContent = typeof v === 'number' ? v.toLocaleString() : v; tr.append(td); }
      const au = document.createElement('td'); au.className = 'augs'; au.textContent = p[9].map(i => AUGS[i].word).join(', '); tr.append(au);
      return tr;
    }));
    const mine = s.p[me], cpm = speed.ms ? Math.round(speed.keys / speed.ms * 60000) : 0;
    $('mySpeed').textContent = mine ? `내 평균 속도 ${cpm}타/분, 오타 ${mine[8]}번` : '';
    $('again').textContent = online ? '대기실로' : '다시 하기';
    if (win) sfx.win(); else sfx.lose();
    show('result');
  }
  function solo() {
    leaveRoom(); online = false;
    const n = opt.size, players = [{ name: myName(), team: 0 }];
    for (let i = 1; i < n * 2; i++) players.push({ team: i < n ? 0 : 1, bot: opt.diff });
    local = { game: new Sim.Game(players, n), acc: 0 };
    enterGame(0, 0, 3);
  }
  function demo() { // 첫 화면 뒤에서 컴퓨터끼리 싸운다
    local = { game: new Sim.Game([...Array(4)].map((_, i) => ({ team: i % 2, bot: 'hard' })), 2), acc: 0, demo: true };
    for (let i = 0; i < 900; i++) local.game.step(0.05);
    local.game.events = []; view.reset(0, -1); view.mode = 'front';
  }
  function home() { leaveRoom(); online = false; demo(); show('home'); }
  function leaveRoom() { if (room) { net({ t: 'leave' }); room = null; } }

  // 전투 계산은 화면 그리기와 따로 돈다. 느린 기기에서도 게임 시간이 늘어지지 않는다.
  // 휴대폰은 키보드가 떠 있는 동안 타이머나 화면 갱신을 늦추기도 하므로, 글자를 칠 때와 화면을 그릴 때도 시간을 맞춘다.
  let last = performance.now(), ticks = 0, busy = false;
  function advance() { if (busy) return; busy = true; try { play(); } finally { busy = false; } if (performance.now() - prev > 100) draw(performance.now()); }
  function play() {
    const now = performance.now(), dt = Math.min(1, (now - last) / 1000); last = now;
    if (!local || !(local.demo || screen === 'game') || (!local.demo && now < startAt)) return;
    local.acc += dt;
    while (local && local.acc >= 0.05) {
      local.acc -= 0.05; const g = local.game; g.step(0.05);
      if (++ticks % 2 === 0 || g.over) {
        onSnap(g.snapshot());
        if (g.over) { if (local.demo) demo(); else local = null; break; }
      }
    }
  }
  let prev = performance.now();
  setInterval(advance, 50);
  function draw(now) {
    const dt = Math.max(0, Math.min(0.25, (now - prev) / 1000)); prev = now;
    if (screen === 'game') banner(now);
    view.frame(dt, now / 1000);
  }
  function loop(now) { requestAnimationFrame(loop); advance(); draw(Math.max(now, prev)); }

  // ---------- 온라인 ----------
  function net(m) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }
  // 대기실에서 기다리는 동안 무료 서버가 잠들지 않게 한다
  setInterval(() => { if (room) net({ t: 'alive' }); }, 60000);
  function hello() { net({ t: 'hello', name: myName() }); }
  function setNet(on, t) { $('online').classList.toggle('off', !on); $('net').textContent = t; }
  function connect() {
    if (!/^http/.test(location.protocol)) { setNet(false, '서버로 접속했을 때만 할 수 있습니다'); return; }
    setNet(false, '접속 중');
    ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
    ws.onopen = () => {
      retry = 0; setNet(true, ''); hello();
      const code = new URLSearchParams(location.search).get('room');
      if (code) { history.replaceState(null, '', location.pathname); net({ t: 'join', code }); }
    };
    ws.onclose = () => {
      setNet(false, '서버와 연결이 끊겨 다시 접속하는 중');
      if (room) { room = null; if (online || screen === 'lobby') { toast('서버와 연결이 끊겼습니다.'); online = false; home(); } }
      setTimeout(connect, Math.min(10000, 1000 * 2 ** retry++));
    };
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.t === 'rooms') paintRooms(m);
      else if (m.t === 'room') { room = m; paintLobby(); if (screen === 'home' || (screen === 'lobby')) show('lobby'); }
      else if (m.t === 'start') { online = true; local = null; enterGame(m.team, m.you, 3); }
      else if (m.t === 'snap') onSnap(m.s);
      else if (m.t === 'ack') ack(m.r);
      else if (m.t === 'note') feed(m.text);
      else if (m.t === 'err') toast(m.text);
    };
  }
  function paintRooms(m) {
    $('net').textContent = `접속 ${m.online}명`;
    $('rooms').replaceChildren(...m.list.map(r => {
      const li = document.createElement('li'), b = document.createElement('button'), a = document.createElement('span'), c = document.createElement('span');
      a.textContent = `${r.host}의 방`; c.textContent = `${r.size}:${r.size} · ${r.n}/${r.size * 2}명`; b.append(a, c); b.onclick = () => { hello(); net({ t: 'join', code: r.code }); };
      li.append(b); return li;
    }));
  }
  function paintLobby() {
    $('roomCode').textContent = room.code;
    [['teamA', 0], ['teamB', 1]].forEach(([id, t]) => {
      const list = room.members.map((m, i) => ({ ...m, i })).filter(m => m.team === t), out = [];
      for (let k = 0; k < room.size; k++) {
        const li = document.createElement('li'), m = list[k];
        li.textContent = m ? m.name + (m.i === 0 ? ' (방장)' : '') : room.fill ? `컴퓨터 (${DIFF[room.diff].name})` : '빈자리'; li.className = m ? (m.i === room.you ? 'me' : '') : 'empty'; out.push(li);
      }
      $(id).replaceChildren(...out);
    });
    $('hostOnly').hidden = !room.host; $('begin').hidden = !room.host; $('fill').checked = room.fill; paintRoomDiff();
    const need = room.size * 2 - room.members.length;
    $('waiting').textContent = room.auto && need ? `상대를 찾는 중입니다. ${need}명이 더 오면 자동으로 시작합니다.` : room.host ? '' : '방장이 시작하기를 기다리는 중입니다.';
  }
  $('solo').onclick = solo;
  $('quick').onclick = () => { hello(); net({ t: 'quick', size: opt.size }); };
  $('make').onclick = () => { hello(); net({ t: 'create', size: opt.size, diff: opt.diff }); };
  $('joinForm').onsubmit = e => { e.preventDefault(); if ($('code').value.trim()) { hello(); net({ t: 'join', code: $('code').value }); } };
  $('swap').onclick = () => net({ t: 'team' });
  $('fill').onchange = () => net({ t: 'set', fill: $('fill').checked });
  $('begin').onclick = () => net({ t: 'start' });
  $('leave').onclick = $('toHome').onclick = $('quit').onclick = home;
  $('again').onclick = () => { if (online && room) { online = false; demo(); paintLobby(); show('lobby'); } else if (online) home(); else solo(); };
  $('copy').onclick = async () => { const u = `${location.origin}${location.pathname}?room=${room.code}`; try { await navigator.clipboard.writeText(u); toast('초대 주소를 복사했습니다.'); } catch { prompt('이 주소를 복사하세요', u); } };

  fit(); setTab('low'); setRules(null); demo(); show('home'); connect(); requestAnimationFrame(loop);
})();
