// 찹쌀떡 토벌 — 게임 규칙 (화면·소리 없음). game.js와 bot.js가 같이 써요.
// 위치: 친구는 칸(col) 단위, 몬스터 x는 칸 단위 실수(0 = 집, 9 = 들판 오른쪽 끝).
const START_X = 9.3, TICK = 1 / 60, CELL_PX = 80;
// 판정은 몸 가장자리 기준이에요: 몬스터 반폭 = r(px) / 80칸, 친구 반폭 = 0.38칸
const SC = () => RULES.spriteScale || 1;
const halfW = m => (m.r || 0) * SC() / CELL_PX, KNOCK_SPEED = 4;
const FRIEND_HW_BASE = 0.38;
// 시드가 있는 난수: 같은 시드 + 같은 입력이면 같은 판이 나와요 (봇·검사용). 꾸밈용 난수는 game.js의 Math.random.
function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function newRun(stageId, opt = {}) {
  const stage = STAGES.find(s => s.id === stageId);
  const easy = !!opt.easy, seed = opt.seed ?? (Date.now() >>> 0);
  return setupTheme({
    stage, easy, seed, rng: mulberry32(seed), team: opt.team || friendsFor(stageId),
    coins: (stage.startCoins || RULES.startCoins) + (easy ? RULES.easy.coins : 0),
    hearts: easy ? RULES.easy.hearts : RULES.hearts,
    maxHearts: easy ? RULES.easy.hearts : RULES.hearts,
    wave: 0, phase: 'prep', prep: RULES.firstPrep, queue: [], qt: 0, t: 0,
    friends: [], monsters: [], coinsOnField: [], cooldown: {}, seen: {},
    skillCd: { can: 0, bait: 0 }, mathCanCharge: false, cans: [], baits: [], shots: [], lobs: [], marchWarned: -1,
    events: [], over: false, won: false, leakRows: [], pending: [],
    flour: 0, items: [], gold: [], beatT: RULES.drum.every, beatOn: 0, beatWarned: false,
  });
}
// 테마 규칙 준비: 모래 장터는 금화 칸을 시드로 정해요
function setupTheme(R) {
  if (themeOf(R.stage.id).rule === 'gold') while (R.gold.length < RULES.gold.tiles) {
    const c = { row: Math.floor(R.rng() * RULES.rows), col: 1 + Math.floor(R.rng() * 6) };
    if (!R.gold.some(g => g.row === c.row && g.col === c.col)) R.gold.push(c);
  }
  return R;
}
const onGold = (R, f) => R.gold.some(g => g.row === f.row && g.col === f.col);
const drumMult = R => Math.max(1, ...R.monsters.filter(m => m.drum && !m.dead).map(m => m.drum)) * (R.beatOn > 0 ? RULES.drum.speed : 1);

const friendsFor = stageId => Object.keys(FRIENDS).filter(n => FRIENDS[n].stage <= stageId);
const friendAt = (R, row, col) => R.friends.find(f => f.row === row && f.col === col);
const canAfford = (R, type) => R.coins >= FRIENDS[type].cost && !(R.cooldown[type] > 0);
const power = f => 1 + RULES.merge.step * (f.lv - 1);   // 합체 레벨마다 +60%
const canUseFlour = (R, row, col) => R.flour > 0 && !!friendAt(R, row, col);
const maxHp = f => Math.round(FRIENDS[f.type].hp * power(f));
const canMerge = (f, type) => f.type === type && !FRIENDS[type].bomb && f.lv < RULES.merge.max;
const skillReady = (R, key) => R.stage.id >= SKILLS[key].stage && (R.skillCd[key] <= 0 || (key === 'can' && R.mathCanCharge));

// 반장님 기술: 깡통 굴리기(줄), 간식 미끼(칸)
function useSkill(R, key, row, col) {
  const s = SKILLS[key];
  if (!s || R.over || !skillReady(R, key) || row < 0 || row >= RULES.rows) return false;
  if (key === 'can') R.cans.push({ row, x: 0, hits: [] });   // 집 문 앞에서 출발
  if (key === 'bait') { if (col < 0 || col >= RULES.cols) return false; R.baits.push({ row, x: col + 0.5, t: s.time }); }
  if (key === 'can' && R.mathCanCharge) R.mathCanCharge = false;
  else R.skillCd[key] = s.cd;
  R.events.push({ type: 'skill', key, row, col });
  return true;
}

function place(R, type, row, col) {
  const d = FRIENDS[type];
  if (!d || !R.team.includes(type) || R.over || !canAfford(R, type)) return false;
  if (row < 0 || row >= RULES.rows || col < 0 || col >= RULES.cols) return false;
  const here = friendAt(R, row, col);
  if (here) {   // 합체: 같은 친구 위에 놓으면 레벨 업 (뻥튀기는 안 돼요)
    if (!canMerge(here, type)) return false;
    R.coins -= d.cost; R.cooldown[type] = d.cd;
    here.lv++; here.spent += d.cost; here.hp = maxHp(here); here.anim = 0.3;
    R.events.push({ type: 'merge', row, col, who: type, lv: here.lv });
    return true;
  }
  R.coins -= d.cost; R.cooldown[type] = d.cd;
  R.friends.push({ spriteVariant: d.mine ? Math.floor(Math.random() * 3) : 0, type, row, col, hp: d.hp, t: 0, next: d.gen ? d.gen.first : 0, anim: 0, lv: 1, spent: d.cost });
  R.events.push({ type: 'place', row, col, who: type });
  return true;
}

function retreat(R, row, col) {
  const f = friendAt(R, row, col);
  if (!f) return false;
  R.coins += Math.floor(f.spent * RULES.refund);   // 합체했으면 낸 코인 전체의 절반
  R.friends.splice(R.friends.indexOf(f), 1);
  R.events.push({ type: 'retreat', row, col });
  return true;
}

function collect(R, c) {
  if (c.taken) return;
  c.taken = true; R.coins += c.amount;
  R.events.push({ type: 'coin', amount: c.amount, x: c.x, row: c.row });
}

function callWave(R) {
  if (R.phase !== 'prep' || R.over) return 0;
  const bonus = Math.ceil(R.prep) * RULES.callBonus;
  R.coins += bonus; startWave(R);
  return bonus;
}

// 원거리 대상: 같은 줄에서 내 앞쪽, 집에 가장 가까운 몬스터
function firstTarget(R, row, x, { range = Infinity, air = true, ground = true } = {}) {
  let best = null;
  for (const m of R.monsters) {
    if (m.row !== row || m.dead || m.under || m.x >= RULES.cols || m.x <= x - 0.5 || m.x - halfW(m) - x > range) continue;
    if (m.air ? !air : !ground) continue;
    if (!best || m.x < best.x) best = m;
  }
  return best;
}

function hit(R, m, dmg, pierce, ranged) {
  if (m.dead) return;
  if (ranged && m.shield > 0) {   // 쟁반: 원거리 공격은 쟁반이 먼저 받아요
    m.shield -= dmg; m.flash = 0.05;
    R.events.push({ type: 'block', x: m.x, row: m.row, broke: m.shield <= 0 });
    return;
  }
  if (m.block > 0) {   // 얼음덩이: 모든 공격을 먼저 받아요
    m.block -= dmg; m.flash = 0.05;
    R.events.push({ type: 'block', x: m.x, row: m.row, broke: m.block <= 0, ice: true });
    return;
  }
  m.hp -= pierce ? dmg : Math.max(1, dmg - (m.armor || 0));
  m.flash = 0.08;
  R.events.push({ type: 'hit', x: m.x, row: m.row, boss: !!m.boss });
  if (m.hp <= 0) {
    m.dead = true;
    R.coinsOnField.push({ x: m.x, row: m.row, amount: m.bounty + (m.stolen || 0), t: 0 });   // 훔친 동전도 돌려받아요
    R.events.push({ type: 'pop', x: m.x, row: m.row, who: m.type, boss: !!m.boss });
    if (m.split) for (let i = 0; i < m.split.count; i++) R.pending.push({ type: m.split.type, row: m.row, x: m.x + (i - 1) * 0.35 });
    if (!m.boss && R.stage.id >= RULES.flour.fromStage && R.rng() < RULES.flour.chance) { R.items.push({ kind: 'flour', x: m.x, row: m.row, t: 0 }); R.events.push({ type: 'flourDrop', x: m.x, row: m.row }); }
  }
}

function spawn(R, type, row, x = START_X) {
  const d = MONSTERS[type];
  if (!R.seen[type]) { R.seen[type] = true; R.events.push({ type: 'newMonster', who: type }); }
  const hp = d.boss ? d.hp : Math.round(d.hp * (R.stage.hp || 1));   // 스테이지별 몬스터 체력 배율
  const m = { ...d, type, hp, maxHp: hp, x, row: row ?? d.row ?? Math.floor(R.rng() * RULES.rows), slowT: 0, st: 0, flash: 0, under: !!d.dig, t: 0 };
  R.monsters.push(m);
  if (m.mermaids) for (let i = 0; i < m.mermaids.count; i++) spawn(R, '강가 대왕 꿀렁이', (m.row + i) % RULES.rows, x + i * 0.4);
  return m;
}

function buildQueue(w) {
  let t = 0; const q = [];
  for (const [type, count, gap] of w.groups) for (let i = 0; i < count; i++) { q.push({ t, type }); t += gap; }
  return q;
}
function startWave(R) {
  R.phase = 'wave'; R.queue = buildQueue(R.stage.waves[R.wave]); R.qt = 0;
  R.events.push({ type: 'waveStart', wave: R.wave, march: !!R.stage.waves[R.wave].march });
}
function endWave(R) {
  R.mathCanCharge = false;
  R.coins += R.stage.waves[R.wave].bonus;
  if (R.wave === R.stage.waves.length - 1) return finish(R, true);
  R.wave++; R.phase = 'prep'; R.prep = RULES.prep;
  R.events.push({ type: 'waveEnd', wave: R.wave - 1 });
}
function finish(R, won) {
  if (R.over) return;
  R.over = true; R.won = won;
  R.events.push({ type: won ? 'win' : 'lose' });
}
function stars(R) {
  if (!R.won) return 0;
  if (R.easy) return R.hearts >= 4 ? 2 : 1;
  return Math.max(1, Math.min(3, R.hearts));
}

function step(R, dt) {
  if (R.over) return;
  R.t += dt;
  if (R.phase === 'prep') {
    if (R.stage.waves[R.wave].march && R.prep <= RULES.marchWarn && R.marchWarned !== R.wave) { R.marchWarned = R.wave; R.events.push({ type: 'marchSoon', wave: R.wave }); }
    if ((R.prep -= dt) <= 0) startWave(R);
  }
  else {
    R.qt += dt;
    while (R.queue.length && R.queue[0].t <= R.qt) spawn(R, R.queue.shift().type);
    if (!R.queue.length && !R.monsters.length) endWave(R);
  }

  // 테마 4: 큰북 박자
  if (themeOf(R.stage.id).rule === 'drum' && R.phase === 'wave') {
    R.beatT -= dt;
    if (R.beatT <= 2 && !R.beatWarned) { R.beatWarned = true; R.events.push({ type: 'beatSoon' }); }
    if (R.beatT <= 0) { R.beatT = RULES.drum.every; R.beatOn = RULES.drum.time; R.beatWarned = false; R.events.push({ type: 'beat' }); }
  }
  R.beatOn = Math.max(0, R.beatOn - dt);

  for (const f of R.friends) {
    const d = FRIENDS[f.type], cx = f.col + 0.5;
    f.t += dt; f.anim = Math.max(0, f.anim - dt);
    if (f.frozenT > 0) { f.frozenT -= dt; f.next += dt; continue; }   // 얼었거나 떡이 되면 멈춰요
    if (f.hexT > 0) { f.hexT -= dt; f.next += dt; continue; }
    f.superT = Math.max(0, (f.superT || 0) - dt);
    const fast = f.superT > 0 ? 4 : 1;   // 찹쌀가루 필살기: 4배 빨리
    if (d.bomb) {   // 뻥튀기: 부풀었다가 한 번 터지고 사라져요
      if (f.t >= d.bomb.delay && !f.exploded) {
        f.exploded = true; f.hp = 0;
        for (const o of R.monsters) if (!o.under && Math.abs(o.row - f.row) <= 1 && Math.abs(o.x - cx) <= d.bomb.reach) { o.block = 0; hit(R, o, d.bomb.dmg * (o.boss ? d.bomb.bossMult : 1), true); }
        R.events.push({ type: 'bomb', row: f.row, col: f.col });
      }
      continue;
    }
    if (d.mine || d.torch || d.spring || !(d.gen || d.shoot || d.melee || d.splash || d.beam || d.boom || d.twin || d.fan || d.eat || d.zap)) { f.armed = d.mine ? f.t >= d.mine.arm : true; continue; }   // 지뢰·화로·튕김·벽: 몬스터 쪽에서 처리
    if (f.t < f.next) continue;
    const pw = power(f) * (onGold(R, f) ? RULES.gold.power : 1);
    if (d.gen) {
      f.next += d.gen.every / fast; f.anim = 0.3;
      R.coinsOnField.push({ x: cx, row: f.row, amount: Math.round(d.gen.amount * pw), t: 0 });
    } else if (d.shoot) {
      if (!firstTarget(R, f.row, cx, { air: d.shoot.air })) continue;
      f.next = f.t + d.shoot.every / fast; f.anim = 0.15;
      R.shots.push({ row: f.row, x: cx + 0.35, speed: d.shoot.speed, dmg: d.shoot.dmg * pw, air: d.shoot.air, slow: d.shoot.slow, freeze: d.shoot.freeze, who: f.type });   // 콩알이 실제로 날아가요
      R.events.push({ type: 'shot', row: f.row, x: cx, who: f.type });
    } else if (d.boom) {   // 부메랑이: 끝까지 갔다가 돌아오며 다시 맞혀요
      if (!firstTarget(R, f.row, cx)) continue;
      f.next = f.t + d.boom.every / fast; f.anim = 0.2;
      R.shots.push({ row: f.row, x: cx + 0.35, x0: cx, speed: d.boom.speed, dmg: d.boom.dmg * pw, air: true, boom: true, hits: [], who: f.type });
      R.events.push({ type: 'shot', row: f.row, x: cx, who: f.type });
    } else if (d.twin) {   // 양쪽이: 앞뒤로 쏴요 (뒤에서 나타난 땅굴 꿀렁이도)
      const behind = R.monsters.some(m => m.row === f.row && !m.dead && !m.under && m.x < cx);
      if (!firstTarget(R, f.row, cx) && !behind) continue;
      f.next = f.t + d.twin.every / fast; f.anim = 0.15;
      R.shots.push({ row: f.row, x: cx + 0.35, speed: d.twin.speed, dmg: d.twin.dmg * pw, air: true, who: f.type });
      R.shots.push({ row: f.row, x: cx - 0.35, speed: -d.twin.speed, dmg: d.twin.dmg * pw, air: true, who: f.type });
      R.events.push({ type: 'shot', row: f.row, x: cx, who: f.type });
    } else if (d.fan) {   // 휘리릭: 줄의 날아다니는 꿀렁이를 날려 보내고, 땅 위 꿀렁이는 밀어내요
      if (!R.monsters.some(m => m.row === f.row && !m.dead && !m.under && m.x < RULES.cols && m.x > cx)) continue;
      f.next = f.t + d.fan.every / fast; f.anim = 0.3;
      for (const m of R.monsters) if (m.row === f.row && !m.dead && !m.under && m.x > cx && m.x < RULES.cols) {
        if (m.air && !m.boss) { m.dead = true; R.coinsOnField.push({ x: m.x, row: m.row, amount: m.bounty, t: 0 }); R.events.push({ type: 'blown', x: m.x, row: m.row }); }
        else if (!m.boss) m.kb = Math.max(m.kb || 0, d.fan.push * pw);
      }
      R.events.push({ type: 'fan', row: f.row, x: cx });
    } else if (d.eat) {   // 냠냠이: 바로 앞 한 마리를 한입에 (보스는 큰 피해만)
      const m = firstTarget(R, f.row, cx, { range: d.eat.reach, air: false });
      if (!m) continue;
      f.next = f.t + d.eat.chew / fast; f.anim = 0.3;
      if (m.boss) hit(R, m, d.eat.bossDmg * pw, true); else { m.block = 0; m.shield = 0; hit(R, m, 99999, true); }
      R.events.push({ type: 'eat', row: f.row, x: m.x, col: f.col });
    } else if (d.zap) {   // 번쩍이: 한 마리를 지지고 가까운 둘에게 번개가 옮겨 가요 (쟁반·얼음 무시)
      const m = firstTarget(R, f.row, cx);
      if (!m) continue;
      f.next = f.t + d.zap.every / fast; f.anim = 0.2;
      const pts = [{ x: m.x, row: m.row }], hitSet = [m];
      const keep = { s: m.shield, b: m.block }; m.shield = 0; m.block = 0; hit(R, m, d.zap.dmg * pw); if (!m.dead) { m.shield = keep.s; m.block = keep.b; }
      let from = m;
      for (let k = 0; k < d.zap.chain; k++) {
        let next = null, best = Infinity;
        for (const o of R.monsters) if (!o.dead && !o.under && !hitSet.includes(o)) { const dd = Math.hypot(o.x - from.x, o.row - from.row); if (dd <= d.zap.reach && dd < best) { best = dd; next = o; } }
        if (!next) break;
        hitSet.push(next); pts.push({ x: next.x, row: next.row }); hit(R, next, d.zap.chainDmg * pw, true); from = next;
      }
      R.events.push({ type: 'zap', from: { x: cx, row: f.row }, pts });
    } else if (d.melee) {
      const m = firstTarget(R, f.row, cx, { range: d.melee.range, air: false });
      if (!m) continue;
      f.next = f.t + d.melee.every / fast; f.anim = 0.15;
      hit(R, m, d.melee.dmg * pw, d.pierce);
      R.events.push({ type: 'melee', row: f.row, x1: cx, x2: m.x });
    } else if (d.splash) {
      const m = firstTarget(R, f.row, cx, { air: false });
      if (!m) continue;
      f.next = f.t + d.splash.every / fast; f.anim = 0.2;
      const land = Math.max(cx + 0.5, m.x - m.speed * d.splash.flight);   // 몬스터가 걸어올 자리에 던져요
      R.lobs.push({ row: f.row, x0: cx, x1: land, t: 0, T: d.splash.flight, dmg: d.splash.dmg * pw, radius: d.splash.radius, pierce: d.pierce });
      R.events.push({ type: 'lob', row: f.row, x: cx });
    } else if (d.beam) {
      if (!firstTarget(R, f.row, cx)) continue;
      f.next = f.t + d.beam.every / fast; f.anim = 0.3;
      for (const o of R.monsters) if (o.row === f.row && !o.under && o.x > cx - 0.5 && o.x < RULES.cols) hit(R, o, d.beam.dmg * pw, true);
      R.events.push({ type: 'beam', row: f.row, x1: cx });
    }
  }

  for (const s of R.shots) {   // 날아가는 것: 처음 닿는 몬스터의 몸 가장자리에서 맞아요 (부메랑은 지나가며 여러 마리)
    const from = s.x; s.x += s.speed * dt;
    const lo = Math.min(from, s.x), hi = Math.max(from, s.x);
    if (!s.fire && s.who !== '번쩍이') for (const t of R.friends) if (t.row === s.row && FRIENDS[t.type].torch && t.col <= s.x && s.x < t.col + 1) { s.fire = true; s.dmg *= FRIENDS[t.type].torch.mult; }   // 화로떡을 지나면 불콩
    const hits = [];
    for (const m of R.monsters) {
      if (m.row !== s.row || m.dead || m.under || (m.air && !s.air) || (s.hits && s.hits.includes(m))) continue;
      if (m.x - halfW(m) <= hi && m.x + halfW(m) >= lo) hits.push(m);
    }
    hits.sort((a, b) => s.speed > 0 ? a.x - b.x : b.x - a.x);
    for (const target of s.boom ? hits : hits.slice(0, 1)) {
      if (s.boom) s.hits.push(target); else s.done = true;
      hit(R, target, s.dmg, false, true);
      if (s.slow) target.slowT = s.slow.time;
      if (s.freeze) target.freezeT = s.freeze;
      R.events.push({ type: 'impact', row: s.row, x: target.x - halfW(target) * Math.sign(s.speed), who: s.who, air: !!target.air, fire: !!s.fire });
    }
    if (s.boom && !s.back && s.x >= RULES.cols + 0.2) { s.back = true; s.speed = -Math.abs(s.speed); s.hits = []; }
    if (s.boom && s.back && s.x <= s.x0) s.done = true;
  }
  R.shots = R.shots.filter(s => !s.done && s.x < RULES.cols + 0.5 && s.x > -0.5);
  for (const l of R.lobs) {   // 국물: 포물선으로 날아가 떨어진 자리 주변을 데워요
    if ((l.t += dt) < l.T) continue;
    l.done = true;
    for (const o of R.monsters) if (o.row === l.row && !o.air && !o.under && !o.umbrella && Math.abs(o.x - l.x1) <= l.radius + halfW(o)) hit(R, o, l.dmg, l.pierce);   // 우산 꿀렁이는 막아요
    R.events.push({ type: 'splash', row: l.row, x2: l.x1 });
  }
  R.lobs = R.lobs.filter(l => !l.done);
  for (const c of R.cans) {   // 깡통: 문 앞에서 바닥을 따라 굴러가며, 몸에 닿은 지상 몬스터를 한 번씩 치고 밀어내요
    c.x += SKILLS.can.speed * dt;
    for (const m of R.monsters) if (m.row === c.row && !m.air && !m.dead && !m.under && !c.hits.includes(m) && m.x - halfW(m) <= c.x + 0.3 && m.x + halfW(m) >= c.x - 0.3) {
      c.hits.push(m); m.shield = 0; m.block = 0; hit(R, m, SKILLS.can.dmg, true);
      if (!m.boss) m.kb = SKILLS.can.push;   // 밀려나는 건 순간이동이 아니라 미끄러지듯
      R.events.push({ type: 'canHit', row: m.row, x: m.x - halfW(m) });
    }
  }
  R.cans = R.cans.filter(c => c.x < RULES.cols + 0.5);
  for (const b of R.baits) b.t -= dt;
  R.baits = R.baits.filter(b => b.t > 0);

  for (const m of R.monsters) {
    if (m.dead) continue;
    m.flash = Math.max(0, m.flash - dt);
    if (m.regen) m.hp = Math.min(m.maxHp, m.hp + m.regen * dt);
    m.t += dt;
    if (m.mermaids && (m.mermaidT = (m.mermaidT || 0) + dt) >= m.mermaids.every) {
      m.mermaidT = 0;
      for (let i = 0; i < m.mermaids.count; i++) R.pending.push({ type: '강가 대왕 꿀렁이', row: (m.row + i) % RULES.rows, x: Math.min(START_X, m.x + 0.5 + i * 0.3) });
    }
    if (m.freezeT > 0) { m.freezeT -= dt; continue; }   // 얼음떡에 맞으면 잠깐 꽁꽁
    if (m.under && m.x <= m.dig) { m.under = false; R.events.push({ type: 'surface', row: m.row, x: m.x }); }   // 땅굴: 창고 앞에서 튀어나와요
    if (m.steal && !m.under && (m.stealT = (m.stealT || 0) + dt) >= m.steal.every) {   // 동전 도둑
      m.stealT = 0; const take = Math.min(R.coins, m.steal.amount);
      if (take > 0) { R.coins -= take; m.stolen = (m.stolen || 0) + take; R.events.push({ type: 'steal', row: m.row, x: m.x, amount: take }); }
    }
    if (m.frost && m.x < RULES.cols && (m.frostT = (m.frostT || 0) + dt) >= m.frost.every) {   // 얼음 사냥꾼: 앞의 친구 얼리기
      const tgt = R.friends.filter(f => f.row === m.row && f.col + 0.5 < m.x && m.x - (f.col + 0.5) <= m.frost.reach).sort((a, b) => b.col - a.col)[0];
      if (tgt) { m.frostT = 0; tgt.frozenT = m.frost.time; R.events.push({ type: 'freeze', row: tgt.row, col: tgt.col, from: m.x }); }
    }
    if (m.rowFreeze && m.x < RULES.cols && (m.rfT = (m.rfT || 0) + dt) >= m.rowFreeze.every) {   // 얼음 대왕·황제: 줄 전체 얼리기
      m.rfT = 0; for (const f of R.friends) if (f.row === m.row) f.frozenT = m.rowFreeze.time;
      R.events.push({ type: 'rowFreeze', row: m.row });
    }
    if (m.hex && m.x < RULES.cols && (m.hexT2 = (m.hexT2 || 0) + dt) >= m.hex.every) {   // 마술사: 앞의 친구를 떡으로
      const tgt = R.friends.filter(f => f.row === m.row && f.col + 0.5 < m.x && m.x - (f.col + 0.5) <= m.hex.reach).sort((a, b) => b.col - a.col)[0];
      if (tgt) { m.hexT2 = 0; tgt.hexT = m.hex.time; R.events.push({ type: 'hex', row: tgt.row, col: tgt.col }); }
    }
    if (m.dance && !m.danced && m.x <= m.dance.at) {   // 춤꾼: 백댄서 부르기
      m.danced = true; m.stopT = 1.2;
      const spots = [[m.row - 1, m.x], [m.row + 1, m.x], [m.row, m.x + 0.7], [m.row, m.x - 0.7]].filter(([r]) => r >= 0 && r < RULES.rows).slice(0, m.dance.count);
      for (const [r, x] of spots) R.pending.push({ type: m.dance.type, row: r, x });
      R.events.push({ type: 'dance', row: m.row, x: m.x });
    }
    if (m.toss && !m.tossed && m.hp <= m.maxHp * m.toss.at) {   // 거대 꿀렁이: 꼬마를 앞쪽으로 던지기
      m.tossed = true; R.pending.push({ type: m.toss.type, row: m.row, x: Math.max(0.8, m.x - m.toss.ahead) });
      R.events.push({ type: 'toss', row: m.row, x: m.x });
    }
    if (m.summon && !m.summoned && m.hp <= m.maxHp * m.summon.at) {   // 보스 소환: 한 번만
      m.summoned = true;
      if (m.summon.warn) { m.warnT = m.summon.warn; m.stopT = m.summon.warn + m.summon.stop; }
      else doSummon(R, m);
    }
    if (m.warnT > 0) { m.warnT -= dt; if (m.warnT <= 0) doSummon(R, m); }
    if (m.stopT > 0) { m.stopT -= dt; continue; }
    if (m.kb > 0) { const mv = Math.min(m.kb, KNOCK_SPEED * dt); m.x = Math.min(START_X, m.x + mv); m.kb -= mv; continue; }
    const speed = m.speed * (m.slowT > 0 ? 0.6 : 1) * drumMult(R);
    m.slowT = Math.max(0, m.slowT - dt);
    // 앞을 막는 친구: 같은 줄에서 집 쪽으로 가장 가까운 친구 (공중 몬스터는 안 막혀요)
    if (m.under) { m.x -= speed * dt; continue; }   // 땅속에서는 아무도 못 막아요
    const bait = !m.air && !m.boss && R.baits.find(b => b.row === m.row && m.x >= b.x - 0.3 && m.x - b.x <= SKILLS.bait.reach);
    if (bait) { m.eating = true; continue; }   // 간식 미끼를 먹느라 멈춰요
    m.eating = false;
    let block = null;
    if (!m.air) for (const f of R.friends) if (f.row === m.row && f.col + 0.5 < m.x + 0.5 && (!block || f.col > block.col)) block = f;
    const touching = block && m.x - halfW(m) <= block.col + 0.5 + (FRIEND_HW_BASE * SC());   // 몸끼리 닿았을 때 멈춰요
    if (touching && m.jump && !m.jumped) {   // 통통볼: 처음 만난 친구를 한 번 뛰어넘어요
      m.jumped = true; m.jumpFrom = m.x; m.x = block.col + 0.5 - (FRIEND_HW_BASE * SC()) - halfW(m); m.jumpT = 0.35;
      R.events.push({ type: 'jump', row: m.row, x: m.x });
      continue;
    }
    const bd = touching && FRIENDS[block.type];
    if (touching && bd.spring && block.t >= block.next && !m.boss && !block.frozenT && !block.hexT) {   // 튕김이: 닿은 꿀렁이를 멀리 튕겨요
      block.next = block.t + bd.spring.every; block.anim = 0.3; m.kb = bd.spring.push * power(block);
      R.events.push({ type: 'spring', row: m.row, col: block.col }); continue;
    }
    if (touching && bd.mine && block.armed && !block.exploded) {   // 깜짝떡: 밟으면 펑
      block.exploded = true; block.hp = 0;
      for (const o of R.monsters) if (o.row === block.row && !o.under && Math.abs(o.x - (block.col + 0.5)) <= bd.mine.reach + halfW(o)) { o.block = 0; hit(R, o, bd.mine.dmg * (o.boss ? 0.5 : 1), true); }
      R.events.push({ type: 'mine', row: block.row, col: block.col }); continue;
    }
    if (touching) {
      if (m.slam) { if ((m.st += dt) >= m.slam.every) { m.st = 0; block.hp -= m.slam.dmg; R.events.push({ type: 'slam', row: m.row, x: m.x }); } }
      else block.hp -= m.dps * dt;
    } else m.x -= speed * dt;
    if (m.x <= 0) {
      m.dead = true; R.hearts -= m.leak || (m.boss ? 3 : 1); R.leakRows.push(m.row);
      R.events.push({ type: 'leak', row: m.row, boss: !!m.boss });
    }
  }

  for (const f of R.friends) if (f.hp <= 0 && !f.exploded) {
    R.cooldown[f.type] = Math.max(R.cooldown[f.type] || 0, 0) + RULES.koCooldown;   // 다치면 집으로 도망, 대기 +5초
    R.events.push({ type: 'ko', row: f.row, col: f.col, who: f.type });
  }
  R.friends = R.friends.filter(f => f.hp > 0);
  R.monsters = R.monsters.filter(m => !m.dead);
  for (const p of R.pending.splice(0)) spawn(R, p.type, p.row, p.x);   // 눈사람이 나뉘는 등 나중에 나오는 꿀렁이
  for (const it of R.items) if ((it.t += dt) >= RULES.coinAuto) collectItem(R, it);
  R.items = R.items.filter(it => !it.taken);
  for (const c of R.coinsOnField) if ((c.t += dt) >= RULES.coinAuto) collect(R, c);
  R.coinsOnField = R.coinsOnField.filter(c => !c.taken);
  for (const k in R.cooldown) R.cooldown[k] -= dt;
  for (const k in R.skillCd) R.skillCd[k] = Math.max(0, R.skillCd[k] - dt);
  if (R.hearts <= 0) { R.hearts = 0; finish(R, false); }   // 하트 확인이 보스 처치보다 먼저
}

// 찹쌀가루: 주우면 주머니에 (최대 3), 친구에게 주면 4초 필살기
function collectItem(R, it) {
  if (it.taken) return; it.taken = true;
  if (it.kind === 'flour') { R.flour = Math.min(RULES.flour.max, R.flour + 1); R.events.push({ type: 'flour', x: it.x, row: it.row }); }
}
function useFlour(R, row, col) {
  const f = friendAt(R, row, col);
  if (!f || R.flour <= 0 || R.over) return false;
  const d = FRIENDS[f.type];
  R.flour--; f.superT = RULES.flour.time; f.frozenT = 0; f.hexT = 0; f.anim = 0.3;
  if (d.gen) for (let i = 0; i < 3; i++) R.coinsOnField.push({ x: f.col + 0.5 + (i - 1) * 0.3, row: f.row, amount: Math.round(d.gen.amount * power(f)), t: 0 });   // 동전 폭포
  if (!(d.gen || d.shoot || d.melee || d.splash || d.beam || d.boom || d.twin || d.fan || d.eat || d.zap)) f.hp = maxHp(f);   // 벽은 체력 가득
  f.next = Math.min(f.next, f.t);   // 바로 행동
  R.events.push({ type: 'super', row, col, who: f.type });
  return true;
}

function doSummon(R, m) {
  const s = m.summon;
  if (s.perRow) for (let r = 0; r < RULES.rows; r++) for (let i = 0; i < s.perRow; i++) spawn(R, s.type, r, START_X + i * 0.6);
  else for (let i = 0; i < s.count; i++) spawn(R, s.type, m.row, m.x + 0.5 + i * 0.3);
  R.events.push({ type: 'summon', row: m.row, x: m.x });
}

if (typeof module !== 'undefined') module.exports = { mulberry32, setupTheme, collectItem, useFlour, canUseFlour, drumMult, onGold, newRun, step, place, retreat, useSkill, skillReady, canMerge, power, maxHp, collect, callWave, firstTarget, friendAt, canAfford, stars, friendsFor, spawn, TICK, START_X };
