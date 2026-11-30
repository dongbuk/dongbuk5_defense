// 규칙 점검: node game/verify.js   (모두 통과하면 마지막 줄에 "모두 통과"가 나와요)
const fs = require('fs'), vm = require('vm'), path = require('path');
const ctx = { console, Math, JSON }; vm.createContext(ctx);
for (const f of ['data.js', 'sim.js', 'bot.js'])
  vm.runInContext(fs.readFileSync(path.join(__dirname, f), 'utf8')
    .replace(/^if \(typeof module !== 'undefined'\) module\.exports.*$/m, '')
    .replace(/^if \(typeof module !== 'undefined' && require\.main[\s\S]*$/m, ''), ctx);
const G = vm.runInContext('({ THEMES, useFlour, collectItem, drumMult, RULES, SKILLS, FRIENDS, MONSTERS, STAGES, newRun, step, place, retreat, collect, callWave, firstTarget, spawn, stars, runBot, useSkill, friendAt, TICK })', ctx);

let pass = 0, fail = 0;
const check = (name, ok, detail = '') => { ok ? pass++ : fail++; console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : '  → ' + detail}`); };
const run = (id = 1, opt = {}) => { const R = G.newRun(id, { seed: 7, ...opt }); R.coins = 9999; return R; };
const wave = R => { R.phase = 'wave'; R.queue = [{ t: 1e9, type: '꼬물이' }]; };
const tick = (R, s) => { for (let t = 0; t < s; t += G.TICK) { G.step(R, G.TICK); R.events.length = 0; } };

// 날아가는 공격과 판정
{ const R = run(); G.place(R, '퐁퐁이', 2, 1); wave(R); const m = G.spawn(R, '꼬물이', 2, 6); m.speed = 0;
  tick(R, 0.2); check('콩알은 쏘는 순간이 아니라 닿을 때 맞음', m.hp === m.maxHp);
  tick(R, 0.6); check('콩알이 몸 앞쪽에 닿으면 20 피해', m.maxHp - m.hp === 20, m.maxHp - m.hp); }
{ const R = run(); G.place(R, '퐁퐁이', 2, 1); wave(R); const a = G.spawn(R, '꼬물이', 2, 4), b = G.spawn(R, '꼬물이', 2, 7); a.speed = b.speed = 0;
  tick(R, 1.0); check('콩알은 처음 닿는 몬스터만 맞힘', a.hp < a.maxHp && b.hp === b.maxHp); }
{ const R = run(2); G.place(R, '후루룩', 2, 1); wave(R); const a = G.spawn(R, '꼬물이', 2, 5), b = G.spawn(R, '꼬물이', 2, 5.8); a.speed = b.speed = 0;
  tick(R, 0.3); check('국물은 날아가는 동안 안 맞음', a.hp === a.maxHp);
  tick(R, 0.4); check('국물이 떨어진 자리 주변 둘 다 맞음', a.hp < a.maxHp && b.hp < b.maxHp); }
{ const R = run(); G.place(R, '말랑이', 1, 3); wave(R); const big = G.spawn(R, '대왕 꿀렁이', 1, 6); tick(R, 30);
  const sc = G.RULES.spriteScale; check('큰 보스도 몸 가장자리에서 멈춰 겹치지 않음', big.x - 38 * sc / 80 >= 3.5 + 0.38 * sc - 0.02, big.x); }

// 이동과 대상
{ const R = run(); wave(R); const m = G.spawn(R, '깡총이', 0, 9); let t = 0; while (R.monsters.length) { G.step(R, G.TICK); t += G.TICK; }
  check('깡총이는 9칸을 9/속도 초에 지나감 (±1.5틱)', Math.abs(t - 9 / m.speed) <= G.TICK * 1.5, t); }
{ const R = run(); R.monsters.push({ row: 2, x: 7 }, { row: 2, x: 4 }, { row: 1, x: 3 });
  check('원거리는 집에 가장 가까운 몬스터를 노림', G.firstTarget(R, 2, 1.5).x === 4); }

// 피해 공식
{ const R = run(); wave(R); const m = G.spawn(R, '냄비뚜껑 꿀렁이', 0, 5); m.speed = 0; G.place(R, '퐁퐁이', 0, 1); tick(R, 1.0);
  check('장갑 12: 퐁퐁이 20 → 8 피해', m.maxHp - m.hp === 8, m.maxHp - m.hp); }
{ const R = run(); wave(R); const m = G.spawn(R, '냄비뚜껑 꿀렁이', 0, 2.2); G.place(R, '휘두리', 0, 1); tick(R, 0.05);
  check('휘두리는 장갑 무시 (60 피해)', m.maxHp - m.hp === 60, m.maxHp - m.hp); }
{ const R = run(3); wave(R); const m = G.spawn(R, '쌩쌩 수달', 0, 8); m.slowT = 2.4; const x0 = m.x; tick(R, 1);
  check('감속: 속도 × 0.6', Math.abs((x0 - m.x) - m.speed * 0.6) < 0.01, x0 - m.x); }
{ const R = run(4); wave(R); const m = G.spawn(R, '재생 버섯', 0, 8); m.hp = 100; tick(R, 1);
  check('재생: 1초에 15 회복', Math.abs(m.hp - 115) < 0.5, m.hp); }

// 공중 몬스터
{ const R = run(2); G.place(R, '말랑이', 1, 3); G.place(R, '휘두리', 1, 2); wave(R); const b = G.spawn(R, '파닥이', 1, 4.2); tick(R, 5);
  check('파닥이는 말랑이에게 막히지 않음', b.x < 3, b.x); check('휘두리는 파닥이를 못 때림', b.hp === b.maxHp, b.hp); }

// 보스
{ const R = run(5); wave(R); const k = G.spawn(R, '꿀렁이 대장'); k.hp = k.maxHp * 0.49; tick(R, 1.2);
  check('꿀렁이 대장은 50%에서 줄마다 2마리 소환', R.monsters.length === 11, R.monsters.length);
  const x = k.x; tick(R, 2); check('소환 뒤 3초 멈춤', k.x === x);
  k.hp = k.maxHp * 0.2; tick(R, 0.1); check('소환은 한 번만', R.monsters.length === 11, R.monsters.length); }
{ const R = run(); wave(R); const bs = G.spawn(R, '대왕 꿀렁이', null, 0.05); tick(R, 0.5);
  check('보스가 집에 닿으면 하트 −3 → 실패', R.over && !R.won); check('보스는 항상 가운데 줄', bs.row === 2); }

// 경제와 놓기
{ const R = G.newRun(1, { seed: 1 }); check('시작 코인 150 / 하트 3', R.coins === 150 && R.hearts === 3); }
{ const R = G.newRun(1, { seed: 1, easy: true }); check('쉬움: 하트 5, 코인 +50', R.hearts === 5 && R.coins === 200); }
{ const R = G.newRun(2, { seed: 1 }); check('스테이지 2 시작 코인 200', R.coins === 200); }
{ const R = run(); check('놓기 성공', G.place(R, '퐁퐁이', 0, 0)); check('같은 칸에는 못 놓음', !G.place(R, '말랑이', 0, 0));
  check('재배치 대기 중에는 못 놓음', !G.place(R, '퐁퐁이', 1, 0)); check('팀에 없는 친구는 못 놓음', !G.place(R, '별똥이', 2, 0));
  const c = R.coins; G.retreat(R, 0, 0); check('철수 50% 환불', R.coins - c === 50, R.coins - c); }
{ const R = G.newRun(1, { seed: 1 }); R.prep = 7.2; const c = R.coins; G.callWave(R);
  check('부르기 보너스 = 올림(남은 초) × 3', R.coins - c === 24 && R.phase === 'wave', R.coins - c); }
{ const R = run(); const c = { x: 1, row: 0, amount: 25, t: 0 }; R.coinsOnField.push(c); const before = R.coins;
  G.collect(R, c); G.collect(R, c); check('코인은 한 번만 들어옴', R.coins - before === 25); }
{ const R = run(); R.coinsOnField.push({ x: 1, row: 0, amount: 25, t: 0 }); const before = R.coins; tick(R, 6.1);
  check('코인은 6초 뒤 자동으로 들어옴', R.coins - before === 25, R.coins - before); }
{ const R = run(); G.place(R, '말랑이', 0, 3); wave(R); G.spawn(R, '꼬물이', 0, 3.6); tick(R, 0.2);
  check('몬스터가 서 있는 칸에도 놓을 수 있고 바로 막힘', R.friends[0].hp < 2000); }

// 별
{ const R = G.newRun(1, { seed: 1 }); R.won = true; R.hearts = 3; const a = G.stars(R); R.hearts = 1; const b = G.stars(R);
  const E = G.newRun(1, { seed: 1, easy: true }); E.won = true; E.hearts = 5; const c = G.stars(E); E.hearts = 2; const d = G.stars(E);
  check('별: 보통 하트3→★3, 하트1→★1, 쉬움 최대 ★2', a === 3 && b === 1 && c === 2 && d === 1, [a, b, c, d]); }

// 같은 시드 = 같은 판
{ const once = () => { const R = G.newRun(1, { seed: 42 }); const rows = []; R.phase = 'wave'; R.queue = [];
    for (let i = 0; i < 20; i++) rows.push(G.spawn(R, '꼬물이').row); return rows.join(''); };
  check('같은 시드면 같은 줄에 나옴', once() === once()); }

// 합체
{ const R = run(); G.place(R, '퐁퐁이', 1, 1); R.cooldown['퐁퐁이'] = 0; const ok = G.place(R, '퐁퐁이', 1, 1); const f = G.friendAt(R, 1, 1);
  check('같은 친구를 겹치면 Lv2', ok && f.lv === 2 && f.hp === Math.round(300 * 1.6), f && f.lv);
  R.cooldown['퐁퐁이'] = 0; G.place(R, '퐁퐁이', 1, 1); R.cooldown['퐁퐁이'] = 0;
  check('Lv3 위에는 더 합체 안 됨', !G.place(R, '퐁퐁이', 1, 1) && f.lv === 3);
  check('다른 친구 위에는 못 놓음', !G.place(R, '말랑이', 1, 1));
  const c = R.coins; G.retreat(R, 1, 1); check('합체 철수는 낸 코인 전체의 절반 (300 → 150)', R.coins - c === 150, R.coins - c); }
{ const R = run(); G.place(R, '퐁퐁이', 0, 1); R.cooldown['퐁퐁이'] = 0; G.place(R, '퐁퐁이', 0, 1); wave(R);
  const m = G.spawn(R, '꼬물이', 0, 6); m.speed = 0; tick(R, 1.0); check('Lv2 퐁퐁이는 20×1.6 = 32 피해', m.maxHp - m.hp === 32, m.maxHp - m.hp); }
// 뻥튀기
{ const R = run(); wave(R); const near = [G.spawn(R, '꼬물이', 2, 4.2), G.spawn(R, '꼬물이', 1, 3.6), G.spawn(R, '꼬물이', 3, 5.4)], far = G.spawn(R, '꼬물이', 2, 7.5);
  near.forEach(m => m.speed = far.speed = 0); G.place(R, '뻥튀기', 2, 4); tick(R, 1.0);
  check('뻥튀기는 1.2초 전에는 안 터짐', R.friends.length === 1 && near.every(m => m.hp === m.maxHp));
  tick(R, 0.3); check('뻥튀기: 3×3칸 안은 400 피해, 밖은 그대로, 친구는 사라짐', near.every(m => m.dead || m.hp <= m.maxHp - 400) && far.hp === far.maxHp && R.friends.length === 0); }
{ const R = run(); wave(R); const b = G.spawn(R, '대왕 꿀렁이', 2, 4.5); b.speed = 0; G.place(R, '뻥튀기', 2, 4); tick(R, 1.3);
  check('뻥튀기는 보스에게 절반(200)', b.maxHp - b.hp === 200, b.maxHp - b.hp); }
{ const R = run(); G.place(R, '뻥튀기', 0, 0); R.cooldown['뻥튀기'] = 0; check('뻥튀기는 합체 안 됨', !G.place(R, '뻥튀기', 0, 0)); }
// 반장님 기술
{ const R = run(); wave(R); const m = G.spawn(R, '꼬물이', 3, 5); m.speed = 0;
  check('깡통 굴리기 사용', G.useSkill(R, 'can', 3)); check('쿨다운 중에는 못 씀', !G.useSkill(R, 'can', 1));
  tick(R, 1.5); check('깡통: 몸에 닿으면 150 피해 + 0.6칸 미끄러지듯 밀기', m.maxHp - m.hp === 150 && Math.abs(m.x - 5.6) < 0.01, [m.maxHp - m.hp, m.x]);
  tick(R, 25); check('25초 뒤 다시 쓸 수 있음', G.useSkill(R, 'can', 0)); }
{ const R = run(1); check('간식 미끼는 스테이지 1에서 못 씀', !G.useSkill(R, 'bait', 2, 3)); }
{ const R = run(2); wave(R); const m = G.spawn(R, '꼬물이', 2, 5.4); G.useSkill(R, 'bait', 2, 4); const x = m.x; tick(R, 3);
  check('간식 미끼: 근처 몬스터가 멈춰서 먹음', Math.abs(m.x - x) < 0.01 && m.eating); tick(R, 1.5); check('4초 뒤 다시 걸어감', m.x < x); }
// 새 몬스터
{ const R = run(2); G.place(R, '퐁퐁이', 0, 1); wave(R); const m = G.spawn(R, '쟁반 꿀렁이', 0, 6); m.speed = 0; tick(R, 1.3);
  check('쟁반: 콩알은 쟁반이 먼저 받음', m.hp === m.maxHp && m.shield < 200); }
{ const R = run(2); G.place(R, '휘두리', 0, 4); wave(R); const m = G.spawn(R, '쟁반 꿀렁이', 0, 5.2); m.speed = 0; tick(R, 0.05);
  check('쟁반: 근접(휘두리)은 몸에 들어감', m.hp < m.maxHp && m.shield === 200); }
{ const R = run(3); G.place(R, '말랑이', 0, 5); wave(R); const m = G.spawn(R, '통통볼 꿀렁이', 0, 6.4); tick(R, 3);
  check('통통볼: 처음 친구를 뛰어넘음', m.jumped && m.x < 5); }
{ const R = run(3); G.place(R, '말랑이', 0, 5); G.place(R, '휘두리', 0, 3); wave(R); const m = G.spawn(R, '통통볼 꿀렁이', 0, 6.4); tick(R, 6);
  check('통통볼: 두 번째 친구에게는 막힘', m.x > 3.5 && m.x < 4.2, m.x); }
// 대행진
{ const R = G.newRun(1, { seed: 3 }); let warned = null; R.wave = 3; R.phase = 'prep'; R.prep = 4;
  for (let t = 0; t < 4.2; t += G.TICK) { G.step(R, G.TICK); for (const e of R.events.splice(0)) if (e.type === 'marchSoon') warned = R.prep; }
  check('대행진 3초 전에 경고', warned !== null && warned <= 3 && warned > 2.9, warned); }
check('모든 스테이지: 웨이브 8개, 대행진 2번, 마지막 웨이브에 보스', G.STAGES.every(s => s.waves.length === 8 && s.waves.filter(w => w.march).length === 2 && s.waves[7].groups.some(g => G.MONSTERS[g[0]].boss)));

// 테마 2~4 새 규칙
{ const R = run(7); G.place(R, '양쪽이', 2, 3); wave(R); const a = G.spawn(R, '꼬물이', 2, 6), b = G.spawn(R, '꼬물이', 2, 1.5); a.speed = b.speed = 0;
  tick(R, 1.2); check('양쪽이: 앞뒤 둘 다 맞힘', a.hp < a.maxHp && b.hp < b.maxHp); }
{ const R = run(6); G.place(R, '부메랑이', 2, 1); wave(R); const a = G.spawn(R, '꼬물이', 2, 4), b = G.spawn(R, '꼬물이', 2, 6); a.speed = b.speed = 0; a.hp = a.maxHp = b.hp = b.maxHp = 999;
  tick(R, 0.1); R.friends[0].next = 999; tick(R, 2.6); check('부메랑이: 지나가며 둘 다, 돌아오며 한 번 더 (각 40)', a.maxHp - a.hp === 40 && b.maxHp - b.hp === 40, [a.maxHp - a.hp, b.maxHp - b.hp]); }
{ const R = run(8); G.place(R, '말랑이', 2, 6); wave(R); const m = G.spawn(R, '땅굴 꿀렁이', 2, 8); tick(R, 6.5);
  check('땅굴: 땅속에서는 벽에 안 막히고, 가운데서 나옴', m.x < 5 && !m.under, [m.x, m.under]); }
{ const R = run(7); G.place(R, '후루룩', 2, 1); wave(R); const m = G.spawn(R, '우산 꿀렁이', 2, 5); m.speed = 0; tick(R, 2.5);
  check('우산: 국물을 막음', m.hp === m.maxHp); }
{ const R = run(6); R.coins = 100; wave(R); const m = G.spawn(R, '동전 도둑', 2, 8); m.speed = 0; tick(R, 3.1);
  check('동전 도둑: 3초마다 15 훔침, 잡으면 돌려줌', R.coins === 85 && m.stolen === 15); }
{ const R = run(11); G.place(R, '퐁퐁이', 2, 1); wave(R); const m = G.spawn(R, '얼음 사냥꾼', 2, 4.5); m.speed = 0; tick(R, 4.1);
  check('얼음 사냥꾼: 앞의 친구를 얼림', R.friends[0].frozenT > 0); }
{ const R = run(12); G.place(R, '퐁퐁이', 2, 1); wave(R); const m = G.spawn(R, '얼음덩이 꿀렁이', 2, 5); m.speed = 0; tick(R, 1);
  check('얼음덩이: 공격을 먼저 받음', m.hp === m.maxHp && m.block < 320); }
{ const R = run(13); G.place(R, '퐁퐁이', 2, 1); wave(R); const m = G.spawn(R, '눈사람 꿀렁이', 2, 5); m.speed = 0; m.hp = 1; tick(R, 0.8);
  check('눈사람: 쓰러지면 셋으로 나뉨', R.monsters.filter(o => o.type === '꼬마 눈덩이').length === 3); }
{ const R = run(11); G.place(R, '냠냠이', 2, 3); wave(R); const m = G.spawn(R, '냄비뚜껑 꿀렁이', 2, 4.5); m.speed = 0; tick(R, 0.2);
  check('냠냠이: 앞의 한 마리를 한입에', m.dead || !R.monsters.includes(m)); }
{ const R = run(12); G.place(R, '얼음떡', 2, 1); wave(R); const m = G.spawn(R, '꼬물이', 2, 5); tick(R, 1); const x = m.x; tick(R, 0.5);
  check('얼음떡: 맞으면 잠깐 꽁꽁', Math.abs(m.x - x) < 0.01); }
{ const R = run(13); G.place(R, '튕김이', 2, 3); wave(R); const m = G.spawn(R, '꼬물이', 2, 4.2); tick(R, 1.5);
  check('튕김이: 닿은 꿀렁이를 멀리 튕김', m.x > 5.5, m.x); }
{ const R = run(16); G.place(R, '번쩍이', 2, 1); wave(R); const a = G.spawn(R, '쟁반 꿀렁이', 2, 5), b = G.spawn(R, '꼬물이', 3, 5.5); a.speed = b.speed = 0; tick(R, 0.1);
  check('번쩍이: 쟁반 무시 + 옆 줄로 번개가 옮겨 감', a.hp < a.maxHp && b.hp < b.maxHp); }
{ const R = run(17); G.place(R, '퐁퐁이', 2, 1); G.place(R, '화로떡', 2, 2); wave(R); const m = G.spawn(R, '꼬물이', 2, 6); m.speed = 0; tick(R, 1.0);
  check('화로떡: 지나간 콩알은 두 배 (40)', m.maxHp - m.hp === 40, m.maxHp - m.hp); }
{ const R = run(18); G.place(R, '깜짝떡', 2, 3); wave(R); const m = G.spawn(R, '꼬물이', 2, 4.3); m.speed = 0; tick(R, 7); const early = R.friends.length;
  m.speed = 0.5; tick(R, 1.5); check('깜짝떡: 8초 뒤부터 밟으면 펑', early === 1 && (m.dead || !R.monsters.includes(m))); }
{ const R = run(16); wave(R); const m = G.spawn(R, '춤꾼 꿀렁이', 2, 7.2); tick(R, 1); check('춤꾼: 백댄서 넷을 부름', R.monsters.filter(o => o.type === '백댄서').length === 4); }
{ const R = run(18); wave(R); G.spawn(R, '북치기 꿀렁이', 1, 8); check('북치기: 꿀렁이가 30% 빨라짐', Math.abs(G.drumMult(R) - 1.3) < 1e-9); }
{ const R = run(6); G.place(R, '퐁퐁이', 2, 1); R.flour = 1; check('찹쌀가루: 친구에게 쓰면 필살기', G.useFlour(R, 2, 1) && R.friends[0].superT > 0 && R.flour === 0); }
check('스테이지 20개, 테마 4개 (5개씩)', G.STAGES.length === 20 && [1, 6, 11, 16].every((id, i) => G.THEMES[i].from === id));

// 밸런스 봇: 손을 쓰는 봇(3초)은 대부분 이기고, 손을 안 쓰면 훨씬 자주 져야 해요 (기술이 의미 있다는 뜻)
for (const s of G.STAGES) {
  const a = G.runBot(s.id, 16, 3, true, true), b = G.runBot(s.id, 16, 3, true, false);
  const wa = +a.win.split('/')[0] / 16, wb = +b.win.split('/')[0] / 16;
  const ok = s.id <= 5 ? wa >= 0.6 && wb <= wa - 0.15 && a.winAvgMin <= 7.5 : wa >= 0.6 && a.winAvgMin <= 9;   // 테마 2~4는 새 친구 없이도 손을 쓰면 이길 수 있는지만
  check(`봇 스테이지 ${s.id}: 손 씀 ${a.win} / 안 씀 ${b.win}, 평균 ${a.winAvgMin}분`, ok, JSON.stringify([a, b]));
}

console.log(`\n${pass}개 통과, ${fail}개 실패${fail ? '' : ' — 모두 통과'}`);
process.exitCode = fail ? 1 : 0;
