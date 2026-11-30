// 밸런스 봇: 몬스터가 많은 줄부터 맞는 친구로 막는 단순한 플레이어.
// 브라우저 콘솔: runBot(1)   /   터미널: node game/bot.js [스테이지] [판 수] [행동 간격 초]

const BOT_TEAMS = { 3: ['뽑뽑이', '퐁퐁이', '휘두리', '말랑이', '끈끈이', '뻥튀기'], 4: ['뽑뽑이', '퐁퐁이', '휘두리', '말랑이', '후루룩', '뻥튀기'],
  5: ['뽑뽑이', '퐁퐁이', '휘두리', '말랑이', '별똥이', '뻥튀기'] };

// 손 쓰기: 위험한 줄에 깡통, 집 가까운 몬스터 앞에 미끼, 몰린 곳에 뻥튀기
function botHands(R) {
  if (R.flour > 0) {   // 찹쌀가루: 가장 위험한 줄의 공격 친구에게
    const busy = R.monsters.filter(m => m.x < 6).sort((a, b) => a.x - b.x)[0];
    const f = busy && R.friends.filter(f => f.row === busy.row && !FRIENDS[f.type].gen).sort((a, b) => b.col - a.col)[0];
    if (f && useFlour(R, f.row, f.col)) return true;
  }
  const near = R.monsters.filter(m => !m.air && m.x < 3.5).sort((a, b) => a.x - b.x)[0];
  if (near && skillReady(R, 'can') && useSkill(R, 'can', near.row)) return true;
  if (near && skillReady(R, 'bait') && useSkill(R, 'bait', near.row, Math.max(0, Math.floor(near.x) - 1))) return true;
  if (R.team.includes('뻥튀기') && canAfford(R, '뻥튀기')) {
    let best = null;
    for (const m of R.monsters) {
      if (m.x > 7 || m.air) continue;
      const n = R.monsters.filter(o => Math.abs(o.row - m.row) <= 1 && Math.abs(o.x - m.x) <= 1.5).length;
      if (n >= 6 && (!best || n > best.n)) best = { n, row: m.row, col: Math.min(8, Math.floor(m.x)) };
    }
    if (best && !friendAt(R, best.row, best.col) && place(R, '뻥튀기', best.row, best.col)) return true;
  }
  return false;
}

function botAct(R, hands = true) {
  if (hands && botHands(R)) return;
  const has = (ty, r) => R.friends.filter(f => f.type === ty && (r == null || f.row === r)).length;
  const put = (ty, r, cols) => R.team.includes(ty) && cols.some(c => place(R, ty, r, c));
  const rows = [0, 1, 2, 3, 4].map(r => {
    const ms = R.monsters.filter(m => m.row === r);
    return { r, ms, threat: ms.reduce((a, m) => a + m.hp + (m.boss ? 1e5 : 0), 0) };
  }).sort((a, b) => b.threat - a.threat);
  for (const { r, ms, threat } of rows) {
    if (!threat) continue;
    if (ms.some(m => m.dig) && !has('양쪽이', r) && put('양쪽이', r, [1, 0])) return;   // 땅굴 대비
    if (ms.some(m => m.frost || m.hex || m.drum) && !has('번쩍이', r) && put('번쩍이', r, [2, 3])) return;
    if (ms.some(m => m.slam && !m.boss) && !has('깜짝떡', r) && put('깜짝떡', r, [6, 5])) return;
    if (ms.some(m => m.air) && !has('휘리릭', r) && put('휘리릭', r, [2, 3])) return;
    if (threat > 600 && !has('냠냠이', r) && put('냠냠이', r, [5, 4])) return;
    if (ms.some(m => m.boss || m.regen) && !has('별똥이', r) && put('별똥이', r, [2, 3])) return;
    if (ms.some(m => m.air) && has('퐁퐁이', r) < 2 && put('퐁퐁이', r, [1, 2, 3, 4])) return;
    if ((has('퐁퐁이', r) + has('부메랑이', r)) * 300 < threat / 2 + 1 && (put('퐁퐁이', r, [1, 2, 3, 4]) || put('부메랑이', r, [1, 2, 3, 4]))) return;
    if (ms.filter(m => m.type === '꼬마 꼬물이 떼').length >= 4 && !has('후루룩', r) && put('후루룩', r, [3, 4])) return;
    if (ms.some(m => m.speed >= 0.7) && !has('끈끈이', r) && put('끈끈이', r, [4, 3])) return;
    if (ms.some(m => m.armor >= 12 || m.boss || m.regen) && !has('휘두리', r) && put('휘두리', r, [5])) return;
    if (threat > 300 && !has('말랑이', r) && put('말랑이', r, [6])) return;
  }
  if (has('뽑뽑이') < 7) for (const c of [0, 1]) for (let r = 0; r < 5; r++) if (put('뽑뽑이', r, [c])) return;
  for (let c = 1; c <= 4; c++) for (let r = 0; r < 5; r++) if (put('퐁퐁이', r, [c])) return;
  if (hands) {   // 칸이 다 찼으면 합체로 키워요
    const f = R.friends.filter(f => f.type === '퐁퐁이' && canMerge(f, '퐁퐁이')).sort((a, b) => a.lv - b.lv)[0];
    if (f) place(R, '퐁퐁이', f.row, f.col);
  }
}

function runBot(stageId, runs = 20, actEvery = 3, quiet, hands = true) {
  const res = [];
  for (let k = 0; k < runs; k++) {
    const R = newRun(stageId, { team: BOT_TEAMS[stageId], seed: 1000 + k });
    let next = 0;
    while (!R.over && R.t < 1500) {
      if (R.t >= next) { botAct(R, hands); next = R.t + actEvery; }
      R.events.length = 0; step(R, TICK);
    }
    res.push({ won: R.won, wave: R.wave + 1, hearts: R.hearts, min: R.t / 60 });
  }
  const wins = res.filter(r => r.won), h = [0, 0, 0, 0];
  res.forEach(r => h[Math.min(3, r.hearts)]++);
  const sum = { stage: stageId, act: actEvery, hands, win: `${wins.length}/${runs}`, hearts0to3: h.join('/'),
    winAvgMin: +(wins.reduce((a, r) => a + r.min, 0) / Math.max(1, wins.length)).toFixed(1),
    maxMin: +Math.max(...res.map(r => r.min)).toFixed(1), lostAt: res.filter(r => !r.won).map(r => r.wave).join(',') };
  if (!quiet) console.log(JSON.stringify(sum));
  return sum;
}

if (typeof module !== 'undefined' && require.main === module) {
  const fs = require('fs'), vm = require('vm'), path = require('path');
  const ctx = { console, Math, JSON }; vm.createContext(ctx);
  for (const f of ['data.js', 'sim.js', 'bot.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, f), 'utf8').replace(/^if \(typeof module !== 'undefined'\) module\.exports.*$/m, ''), ctx);
  const [stage, runs = 20, act] = process.argv.slice(2).map(Number);
  const stagesToRun = stage ? [stage] : [1, 2, 3, 4, 5];
  for (const s of stagesToRun) for (const a of act ? [act] : [1, 3, 5]) ctx.runBot(s, runs, a);
}
