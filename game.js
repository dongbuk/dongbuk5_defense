// 찹쌀떡 토벌 — 화면, 입력, 소리. 규칙은 sim.js, 수치는 data.js에 있어요.
const $ = id => document.getElementById(id);
const ico = (id, cls = '') => id === 'coin' ? '<img class="ico" src="sprites/money-pouch.png" alt="보수">' : `<svg class="ico ${cls}"><use href="#i-${id}"/></svg>`;

const W_ = 896, H_ = 400, CELL = 80, LEFT = 96;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

let mathQuiz = null, socialDeck = [], noQuiz = false;   // noQuiz: 잠금 코드로 여는 퀴즈 없는 판
const MATH_WAVES = [1, 4, 6], MATH_UNTIL = 3;   // 지령 1~3의 웨이브 2·5·7 뒤에만 수학, 나머지 웨이브는 모두 사회
const MATH_PASS = 50, MATH_BONUS = 50, SOCIAL_EACH = 25;
const plain = text => String(text).normalize('NFKC').replace(/[\s'"‘’“”『』「」().,·!?~]/g, '');   // 띄어쓰기·문장부호는 채점에서 빼요
const isRight = (question, given) => question.slice(1).some(answer => plain(answer) === plain(given));

function shuffledMathChoices(values) {
  const choices = [...values];
  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }
  return choices;
}
const drawSocial = n => Array.from({ length: n }, () => {   // 한 판 안에서는 150문항을 다 돌 때까지 겹치지 않게
  if (!socialDeck.length) socialDeck = shuffledMathChoices(SOCIAL_QUESTIONS.map((_, i) => i));
  return SOCIAL_QUESTIONS[socialDeck.pop()];
});

function openMathQuiz(wave) {
  if (noQuiz) { R.coins += MATH_PASS; floatText(`+${MATH_PASS}`, 6.5, 2, '#ffd54a'); audio.sfx('coin'); return; }   // 노퀴즈: 기본 보수만 받고 바로 계속
  const math = R.stage.id <= MATH_UNTIL && MATH_WAVES.includes(wave);
  if (math) {
    const topic = MATH_TOPICS[(R.stage.id - 1 + MATH_WAVES.indexOf(wave)) % MATH_TOPICS.length];
    mathQuiz = { subject: '수학', topic: topic.title, source: topic, rule: `두 문제를 모두 맞혀야 통과해요 · 한 번에 맞히면 보너스 +${MATH_BONUS}` };
  } else {
    mathQuiz = { subject: '사회', topic: '우리 역사', typed: true, need: 2, rule: '세 문제 중 두 문제를 맞히면 통과해요' };
  }
  mathQuiz.round = 0;
  newRound();
  acc = 0;
  modal('mathModal', true);
  focusQuiz();
}

function newRound() {   // 통과 못 하면 새 문제로 다시
  const q = mathQuiz, choose = list => list[Math.floor(Math.random() * list.length)];
  q.round++; q.results = []; q.phase = 'basic';
  if (q.typed) q.pair = drawSocial(3);
  else { const others = q.source.pairs.filter(p => p !== q.pair); q.pair = choose(others.length ? others : q.source.pairs); q.challenge = choose(q.source.challenge); }
  $('mathAnswer').value = '';
  renderMathQuiz();
}

function focusQuiz() {
  const { phase } = mathQuiz;
  (phase === 'basic' || phase === 'challenge' ? (!$('mathForm').hidden ? $('mathAnswer') : $('mathOptions').querySelector('button')) : $('mathContinue'))?.focus();
}

function setPrompt(text, box = $('mathPrompt')) {   // (　　) 빈칸은 밑줄 칸으로
  box.replaceChildren();
  text.split(/\(\s+\)/).forEach((part, i) => {
    if (i) box.append(Object.assign(document.createElement('span'), { className: 'blank', ariaLabel: '빈칸' }));
    box.append(part);
  });
}

function renderMathQuiz() {
  const q = mathQuiz, basic = q.phase === 'basic', bonus = q.phase === 'challenge';
  const question = basic ? q.pair[q.results.length] : bonus ? q.challenge : null;
  $('mathSubject').textContent = q.subject;
  $('mathTitle').textContent = q.topic;
  $('mathProgress').textContent = basic ? `${q.results.length + 1} / ${q.pair.length}${q.round > 1 ? ` · ${q.round}번째 도전` : ''}` : bonus ? '선택 도전' : q.phase === 'retry' ? '다시 도전' : '통과';
  $('quizRule').textContent = q.rule;
  setPrompt(question?.[0] || '');
  $('mathPrompt').hidden = !question;
  $('mathForm').hidden = !(bonus || (basic && q.typed));
  $('mathAnswer').placeholder = q.typed ? '정답 쓰기 (띄어쓰기는 상관없어요)' : '예: 3/4 또는 1과 1/2';
  $('mathOptions').replaceChildren();
  $('mathOptions').hidden = !basic || q.typed;
  $('mathChallenge').hidden = q.phase !== 'review' || !q.challenge;
  $('mathContinue').hidden = basic;
  $('mathContinue').textContent = { challenge: '도전 건너뛰기', retry: '새 문제로 다시 풀기' }[q.phase] || '전투 준비';
  renderReview();
  if (basic && !q.typed) for (const option of shuffledMathChoices(question.slice(1))) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = option;
    button.onclick = () => { if (mathQuiz === q && q.phase === 'basic' && q.pair[q.results.length] === question) answerBasic(option === question[1], question, option); };
    $('mathOptions').append(button);
  }
}

function answerBasic(correct, question, given) {
  const q = mathQuiz;
  q.results.push({ correct, question: question[0], answer: question[1], given });
  if (q.results.length === q.pair.length) {
    const right = q.results.filter(result => result.correct).length;
    if (right < (q.need || q.pair.length)) q.phase = 'retry';
    else {
      q.phase = 'review';
      q.bonus = !q.typed && q.round === 1 ? MATH_BONUS : 0;
      q.reward = q.typed ? right * SOCIAL_EACH : MATH_PASS + q.bonus;
      R.coins += q.reward;
    }
  }
  $('mathAnswer').value = '';
  renderMathQuiz();
  focusQuiz();
}

function renderReview() {
  const q = mathQuiz, list = $('mathFeedback');
  list.replaceChildren();
  if (q.phase === 'basic' || q.phase === 'challenge') return;
  const row = (cls, head, ...rest) => {
    const li = document.createElement('li'); li.className = cls;
    li.append(Object.assign(document.createElement('b'), { textContent: head }));
    for (const [text, c = ''] of rest) li.append(Object.assign(document.createElement('span'), { textContent: text, className: c }));
    list.append(li);
  };
  q.results.forEach((r, i) => r.correct
    ? row('ok', `${i + 1}번 정답`, [r.answer])
    : row('no', `${i + 1}번 오답`, [`정답 ${r.answer}`], [`내 답 ${r.given}`], [r.question.replace(/\(\s+\)/g, '(    )'), 'q']));
  const right = q.results.filter(r => r.correct).length;
  if (q.phase === 'retry') row('retry', `${q.results.length}문제 중 ${right}문제 맞혔어요`, [q.typed ? '두 문제 이상 맞혀야 해요. 새 문제로 다시 풀어요.' : '두 문제 모두 맞혀야 해요. 새 문제로 다시 풀어요.']);
  else {
    row('reward', `통과 · 지원 보수 +${q.reward}`, ...(q.bonus ? [[`한 번에 성공 보너스 +${q.bonus} 포함`]] : []));
    if (q.bonusFeedback) row(q.bonusOk ? 'ok' : 'no', q.bonusFeedback);
  }
}

function mathValue(text) {
  const answer = text.normalize('NFKC').trim().replaceAll(',', '').replace(/\s*\/\s*/g, '/');
  const fraction = answer.match(/^(?:(\d+)(?:과\s*|\s+))?(\d+)\/(\d+)$/);
  if (fraction) return Number(fraction[1] || 0) + Number(fraction[2]) / Number(fraction[3]);
  if (/^\d+(?:\.\d+)?$/.test(answer)) return Number(answer);
  return NaN;
}

$('mathChallenge').onclick = () => {
  if (mathQuiz?.phase !== 'review') return;
  mathQuiz.phase = 'challenge';
  $('mathAnswer').value = '';
  renderMathQuiz();
  $('mathAnswer').focus();
};

$('mathForm').onsubmit = event => {
  event.preventDefault();
  const q = mathQuiz, given = $('mathAnswer').value.trim();
  if (!q || !given) return;
  if (q.phase === 'basic' && q.typed) {
    const question = q.pair[q.results.length];
    return answerBasic(isRight(question, given), question, given);
  }
  if (q.phase !== 'challenge') return;
  const expected = q.challenge[1];
  const target = mathValue(expected), entered = mathValue(given);
  const correct = Number.isFinite(target) && Number.isFinite(entered)
    ? Math.abs(target - entered) < 1e-10 : plain(given) === plain(expected);
  if (correct) R.mathCanCharge = true;
  q.bonusOk = correct;
  q.bonusFeedback = correct ? '도전 정답 · 깡통 굴리기 +1회' : `도전 오답 · 정답 ${expected}`;
  q.phase = 'done';
  renderMathQuiz();
  focusQuiz();
};

$('mathContinue').onclick = () => {
  if (!mathQuiz || mathQuiz.phase === 'basic') return;
  if (mathQuiz.phase === 'retry') { newRound(); return focusQuiz(); }
  mathQuiz = null;
  modal('mathModal', false);
};

// ---------- 입장 코드 ----------
const GATE_CODE = '동북초등학교';
$('gateHint').onclick = () => { $('gateMsg').className = ''; $('gateMsg').textContent = '힌트 · 우리 학교 이름은?'; $('gateCode').focus(); };
$('gateForm').onsubmit = event => {
  event.preventDefault();
  if (plain($('gateCode').value) === GATE_CODE) return show('title');
  $('gateMsg').className = 'no';
  $('gateMsg').textContent = $('gateCode').value.trim() ? '코드가 달라요. 힌트를 눌러 볼까요?' : '입장 코드를 써 주세요';
  const form = $('gateForm'); form.classList.remove('shake'); void form.offsetWidth; if (!reduceMotion) form.classList.add('shake');
  $('gateCode').select();
};
$('gateCode').focus();

// ---------- 설명서: 친구 능력과 강화(합체) 수치 ----------
function abilityOf(n) {
  const d = FRIENDS[n], stat = (label, value, unit = '', grows = true) => ({ label, value, unit, grows });
  if (d.gen) return [`${d.gen.every}초마다 보수 주머니를 만들어요.`, stat('보수', d.gen.amount)];
  if (d.shoot) return [`${d.shoot.every}초마다 콩알을 쏴요. 날아다니는 몬스터도 맞혀요.${d.shoot.slow ? ` 맞은 몬스터는 ${d.shoot.slow.time}초 동안 느려져요.` : ''}${d.shoot.freeze ? ` 맞은 몬스터를 ${d.shoot.freeze}초 동안 얼려요.` : ''}`, stat('공격력', d.shoot.dmg)];
  if (d.melee) return [`${d.melee.range}칸 앞까지 ${d.melee.every}초마다 휘둘러요. 냄비뚜껑 같은 방어구를 뚫어요.`, stat('공격력', d.melee.dmg)];
  if (d.splash) return [`${d.splash.every}초마다 국물을 던져 떨어진 곳 둘레를 함께 공격해요.`, stat('공격력', d.splash.dmg)];
  if (d.beam) return [`${d.beam.every}초마다 줄 전체를 꿰뚫는 별똥을 쏴요.`, stat('공격력', d.beam.dmg)];
  if (d.bomb) return [`놓고 ${d.bomb.delay}초 뒤 위아래 줄까지 터뜨려요. 보스에게는 절반만.`, stat('폭발', d.bomb.dmg)];
  if (d.boom) return [`${d.boom.every}초마다 부메랑을 던져 갈 때와 돌아올 때 모두 맞혀요.`, stat('공격력', d.boom.dmg)];
  if (d.twin) return [`${d.twin.every}초마다 앞과 뒤로 콩알을 쏴요.`, stat('공격력', d.twin.dmg)];
  if (d.fan) return [`${d.fan.every}초마다 바람으로 날아다니는 몬스터를 날려 보내고, 땅 위 몬스터는 밀어내요.`, stat('밀어내기', d.fan.push, '칸')];
  if (d.eat) return [`바로 앞 몬스터를 한입에 삼키고 ${d.eat.chew}초 동안 씹어요. 보스는 못 삼키고 큰 피해만 줘요.`, stat('보스 피해', d.eat.bossDmg)];
  if (d.zap) return [`${d.zap.every}초마다 번개를 쏘고, 가까운 ${d.zap.chain}마리에게 번개가 옮겨 가요.`, stat('공격력', d.zap.dmg), stat('옮겨 간 번개', d.zap.chainDmg)];
  if (d.torch) return [`앞을 지나가는 콩알이 불콩이 되어 공격력이 ${d.torch.mult}배가 돼요.`, stat('불콩', d.torch.mult, '배', false)];
  if (d.mine) return [`놓고 ${d.mine.arm}초 뒤부터 밟은 몬스터를 터뜨려요. 보스에게는 절반만.`, stat('폭발', d.mine.dmg, '', false)];
  if (d.spring) return [`${d.spring.every}초마다 닿은 몬스터를 뒤로 튕겨 보내요.`, stat('튕기기', d.spring.push, '칸')];
  return ['체력이 아주 높아서 몬스터를 오래 막아 줘요.'];
}
function guideCard(n) {
  const d = FRIENDS[n], [text, ...stats] = abilityOf(n), levels = d.bomb ? [1] : [1, 2, 3];
  const num = (v, lv, grows) => { const x = grows ? v * power({ lv }) : v; return Number.isInteger(x) ? x : Math.round(x * 10) / 10; };
  const card = document.createElement('article'); card.className = 'gcard';
  card.append(portrait(n));
  card.insertAdjacentHTML('beforeend', `<h3>${characterText(n)}<small>${d.role}</small><span>${ico('coin')}${d.cost}</span></h3><p></p><table><thead><tr><th>능력</th>${levels.map(lv => `<th>Lv${lv}</th>`).join('')}</tr></thead><tbody></tbody></table>`);
  card.querySelector('p').textContent = text;
  for (const s of [{ label: '체력', value: d.hp, unit: '', grows: true }, ...stats])
    card.querySelector('tbody').insertAdjacentHTML('beforeend', `<tr><td>${s.label}</td>${levels.map(lv => `<td class="${lv > 1 ? (s.grows ? 'up' : 'same') : ''}">${num(s.value, lv, s.grows)}${s.unit}</td>`).join('')}</tr>`);
  return card;
}
function openGuide(on) {
  if (on) $('guideList').replaceChildren(...R.team.map(guideCard));
  paused = on || $('pauseModal').classList.contains('on');
  modal('guideModal', on);
}
$('guide').onclick = () => openGuide(true);

// ---------- 공부만 할래요: 퀴즈 모드(별표) · 카드 모드(맞았어/틀렸어) ----------
const study = { pool: 'all', shuffle: true, mode: 'quiz', list: [], i: 0, ok: [], no: [], answered: false };
const POOL_NAME = { all: '전체 문제', star: '별표한 문제', wrong: '틀렸어 카드' };
const poolIds = pool => pool === 'all' ? SOCIAL_QUESTIONS.map((_, i) => i) : (pool === 'star' ? save.starred : save.cardWrong) || [];
const toggleIn = (key, id, on) => { const set = new Set(save[key] || []); on ? set.add(id) : set.delete(id); save[key] = [...set]; persist(); };

function openStudy() {
  if (!poolIds(study.pool).length) study.pool = 'all';
  for (const b of $('poolPick').children) {
    const n = poolIds(b.dataset.pool).length;
    b.querySelector('b').textContent = n;
    b.disabled = !n; b.setAttribute('aria-pressed', b.dataset.pool === study.pool);
  }
  $('studyShuffle').setAttribute('aria-pressed', study.shuffle);
  $('studyShuffle').querySelector('.state').textContent = study.shuffle ? '켜짐' : '꺼짐';
  show('study');
}
$('studyBtn').onclick = () => { audio.unlock(); ART.ready.then(openStudy); };
$('studyBack').onclick = () => show('title');
for (const b of $('poolPick').children) b.onclick = () => { study.pool = b.dataset.pool; openStudy(); };
$('studyShuffle').onclick = () => { study.shuffle = !study.shuffle; openStudy(); };
$('modeQuiz').onclick = () => startStudy('quiz', poolIds(study.pool));
$('modeCard').onclick = () => startStudy('card', poolIds(study.pool));

function startStudy(mode, ids, label = POOL_NAME[study.pool]) {
  Object.assign(study, { mode, list: study.shuffle ? shuffledMathChoices(ids) : [...ids].sort((a, b) => a - b), i: 0, ok: [], no: [], label });
  show('studyRun');
  renderStudy();
}

function renderStudy() {
  const done = study.i >= study.list.length, card = study.mode === 'card';
  $('srQuiz').hidden = done || card; $('srCards').hidden = done || !card; $('srDone').hidden = !done; $('srStar').hidden = done;
  $('srMode').textContent = `${card ? '카드' : '퀴즈'} 모드 · ${study.label}`;
  $('srCount').textContent = `${Math.min(study.i + 1, study.list.length)} / ${study.list.length}`;
  $('srNo').textContent = $('srNoQ').textContent = study.no.length;
  $('srOk').textContent = $('srOkQ').textContent = study.ok.length;
  if (done) return renderStudyDone();
  const id = study.list[study.i], [question, answer] = SOCIAL_QUESTIONS[id];
  $('srStar').setAttribute('aria-pressed', (save.starred || []).includes(id));
  if (card) {
    $('srFlip').classList.remove('flipped');
    setPrompt(question, $('cardQ'));
    $('cardA').textContent = answer;
    $('cardQ2').textContent = question.replace(/\(\s+\)/g, '(    )');
    $('srFlip').focus({ preventScroll: true });
  } else {
    study.answered = false;
    setPrompt(question, $('srPrompt'));
    $('srAnswer').value = ''; $('srAnswer').disabled = false;
    $('srForm').querySelector('button').disabled = false;
    $('srResult').replaceChildren(); $('srResult').className = 'sr-result';
    $('srNext').hidden = true; $('srPass').hidden = false;
    $('srAnswer').focus({ preventScroll: true });
  }
}

function renderStudyDone() {
  const card = study.mode === 'card', total = study.list.length;
  $('srDoneTitle').textContent = study.i < total ? '여기까지 했어요' : '다 풀었어요';
  $('srDoneText').textContent = `${total}문제 중 ${card ? '맞았어' : '맞힘'} ${study.ok.length}개 · ${card ? '틀렸어' : '틀림'} ${study.no.length}개` +
    (card && study.no.length ? '\n틀렸어 카드는 공부 메뉴의 "틀렸어 카드"에 모여 있어요.' : '') +
    (!card && (save.starred || []).length ? `\n별표한 문제 ${(save.starred || []).length}개는 공부 메뉴에서 따로 풀 수 있어요.` : '');
  $('srRetryWrong').hidden = !study.no.length;
  $('srRetryWrong').focus({ preventScroll: true });
}

function studyAnswer(given) {
  if (study.answered) return;
  const id = study.list[study.i], question = SOCIAL_QUESTIONS[id], right = given != null && isRight(question, given);
  study.answered = true;
  (right ? study.ok : study.no).push(id);
  const box = $('srResult');
  box.className = `sr-result ${right ? 'ok' : 'no'}`;
  box.replaceChildren(Object.assign(document.createElement('b'), { textContent: right ? '정답!' : given == null ? '정답을 확인해요' : '아쉬워요' }),
    Object.assign(document.createElement('span'), { textContent: `정답 ${question[1]}` }),
    ...(!right && given ? [Object.assign(document.createElement('small'), { textContent: `내 답 ${given}` })] : []),
    ...(!right && !(save.starred || []).includes(id) ? [Object.assign(document.createElement('small'), { textContent: '모르는 문제면 위의 별표를 눌러 두세요' })] : []));
  $('srAnswer').disabled = true; $('srForm').querySelector('button').disabled = true;
  $('srPass').hidden = true; $('srNext').hidden = false;
  $('srNoQ').textContent = study.no.length; $('srOkQ').textContent = study.ok.length;
  $('srNext').focus();
}
$('srForm').onsubmit = e => { e.preventDefault(); const v = $('srAnswer').value.trim(); if (v) studyAnswer(v); };
$('srPass').onclick = () => studyAnswer(null);
$('srNext').onclick = () => { study.i++; renderStudy(); };

const flipCard = () => $('srFlip').classList.toggle('flipped');
function judgeCard(ok) {
  if (study.mode !== 'card' || study.i >= study.list.length) return;
  const id = study.list[study.i];
  (ok ? study.ok : study.no).push(id);
  toggleIn('cardWrong', id, !ok);   // 틀렸어는 모아 두고, 나중에 맞았어면 빼요
  audio.sfx(ok ? 'coin' : 'nope');
  study.i++; renderStudy();
}
$('srFlip').onclick = flipCard;
$('cardNo').onclick = () => judgeCard(false);
$('cardOk').onclick = () => judgeCard(true);
$('srStar').onclick = () => {
  const id = study.list[study.i], on = !(save.starred || []).includes(id);
  toggleIn('starred', id, on); $('srStar').setAttribute('aria-pressed', on);
};
$('srQuit').onclick = () => { if (study.i < study.list.length && (study.ok.length || study.no.length)) { study.list = study.list.slice(0, study.i); return renderStudy(); } openStudy(); };
$('srMenu').onclick = openStudy;
$('srAgain').onclick = () => startStudy(study.mode, study.list.length ? study.list : poolIds(study.pool), study.label);
$('srRetryWrong').onclick = () => startStudy(study.mode, study.no, '틀린 문제');
addEventListener('keydown', e => {
  if (!$('studyRun').classList.contains('on') || study.mode !== 'card' || !$('srDone').hidden || e.target.tagName === 'INPUT') return;
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (e.target.closest?.('#srQuit, #srStar')) e.target.click(); else flipCard(); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); judgeCard(false); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); judgeCard(true); }
});

$('guideClose').onclick = () => openGuide(false);

// ---------- 저장 (기기 하나에 기록 하나) ----------
const SAVE_KEY = 'chapssal-save-v1', OLD_SAVE_KEY = 'mungjakgwi-save-v1';
const DEFAULT_SAVE = { starred: [], cardWrong: [], cleared: {}, fails: {}, seen: {}, tutorial: false, easy: false, bgm: true, sfx: true, shake: !reduceMotion, unlockAll: false };
let save = (() => { try { return { ...DEFAULT_SAVE, ...JSON.parse(localStorage.getItem(SAVE_KEY) || localStorage.getItem(OLD_SAVE_KEY) || '{}') }; } catch { return { ...DEFAULT_SAVE }; } })();
let saveWarned = false;
const persist = () => {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); }
  catch { if (!saveWarned) { saveWarned = true; say('이 기기에서는 기록이 저장되지 않아요. 게임은 계속할 수 있어요.', 4); } }
};
const unlocked = id => id === 1 || save.unlockAll || !!save.cleared[id - 1];

// ---------- 화면 전환 ----------
function show(id) {
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('on', s.id === id);
  $(id).querySelector('button:not(:disabled)')?.focus({ preventScroll: true });   // 열릴 때 버튼 하나에 초점
}
// 모달이 열리면 뒤 화면은 inert(초점·클릭 막힘), 닫히면 위에 남은 모달이나 화면으로 초점을 돌려줘요
function modal(id, on) {
  $(id).classList.toggle('on', on);
  const open = [...document.querySelectorAll('.modal.on')];
  for (const s of document.querySelectorAll('.screen, .modal')) s.inert = open.length > 0 && s !== open[open.length - 1];
  (open[open.length - 1] || document.querySelector('.screen.on'))?.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
}

// 제목 5번 누르기 = 선생님용 전체 열기
let logoTaps = 0, logoTimer;
$('logo').onclick = () => {
  clearTimeout(logoTimer); logoTimer = setTimeout(() => logoTaps = 0, 3000);
  if (++logoTaps >= 5) { logoTaps = 0; save.unlockAll = true; persist(); say('선생님 모드 · 모든 지령이 열렸어요', 2.5); }
};
$('startBtn').onclick = () => { noQuiz = false; audio.unlock(); ART.ready.then(openBoard); };

// 노퀴즈 모드: 잠금 코드를 맞히면 퀴즈 없이 시작
const NOQUIZ_CODE = '64';
$('noquizBtn').onclick = () => { $('nqCode').value = ''; $('nqMsg').className = ''; $('nqMsg').textContent = ''; show('noquiz'); $('nqCode').focus(); };
$('nqBack').onclick = () => show('title');
$('nqForm').onsubmit = event => {
  event.preventDefault();
  if (plain($('nqCode').value) === NOQUIZ_CODE) { noQuiz = true; audio.unlock(); return ART.ready.then(openBoard); }
  $('nqMsg').className = 'no';
  $('nqMsg').textContent = $('nqCode').value.trim() ? '잠금 코드가 달라요' : '잠금 코드를 써 주세요';
  $('nqCode').select();
};
$('backTitle').onclick = () => show('title');

let boardTheme = null;
function openBoard() {
  const lastOpen = Math.max(...STAGES.filter(st => unlocked(st.id)).map(st => st.id));
  boardTheme ??= themeOf(lastOpen).id;
  const tabs = $('themeTabs'); tabs.innerHTML = '';
  for (const t of THEMES) {   // 테마 탭: 이름 + 모은 별
    const ids = STAGES.filter(st => st.theme === t.id).map(st => st.id), got = ids.reduce((a, id) => a + (save.cleared[id] || 0), 0);
    const b = document.createElement('button'), open = unlocked(t.from);
    b.className = 'theme-tab' + (t.id === boardTheme ? ' on' : ''); b.disabled = !open; b.setAttribute('aria-pressed', t.id === boardTheme);
    b.innerHTML = `<span>${t.name}</span><small>${open ? `${ico('star', 'fill')}${got}/${ids.length * 3}` : ico('lock')}</small>`;
    b.onclick = () => { boardTheme = t.id; openBoard(); };
    tabs.append(b);
  }
  const rule = THEMES[boardTheme - 1].ruleText;
  $('themeRule').textContent = rule ? `지역 규칙 · ${rule}` : '';
  const grid = $('stageGrid'); grid.innerHTML = '';
  for (const st of STAGES.filter(st => st.theme === boardTheme)) {
    const b = document.createElement('button'), open = unlocked(st.id), s = save.cleared[st.id] || 0;
    b.className = 'quest'; b.disabled = !open;
    b.setAttribute('aria-label', `${st.id}번 지령 ${st.name}${open ? `, 별 ${s}개` : ', 잠김'}`);
    b.append(questThumb(st));
    b.insertAdjacentHTML('beforeend', `
      ${open ? '' : `<span class="lock">${ico('lock')}</span>`}
      <span class="q-body">
        <span class="q-num">지령 ${st.id}</span>
        <span class="q-name">${st.name}</span>
        ${open ? `<span class="q-stars">${[0, 1, 2].map(i => ico('star', i < s ? 'fill' : 'fill empty')).join('')}</span>` : '<span class="q-hint">앞 지령을 끝내면 열려요</span>'}
      </span>
      ${s ? '<span class="stamp">토벌<br>완료</span>' : ''}`);
    b.onclick = () => openBrief(st.id);
    grid.append(b);
  }
  show('stages');
}
// 게시판 그림: 그 장소의 바닥 + 처음 나오는 몬스터들
function questThumb(st) {
  const c = document.createElement('canvas'); c.width = 320; c.height = 200;
  const x = c.getContext('2d'), bg = ART.stageBackground(st, W_, H_, LEFT, CELL, RULES.rows, RULES.cols); x.imageSmoothingEnabled = false;
  x.drawImage(bg, LEFT * 2, 0, 320 * 2.2, 200 * 2.2, 0, 0, 320, 200);
  if (st.dark) { x.fillStyle = '#0b1d3a40'; x.fillRect(0, 0, 320, 200); }
  const types = [...new Set(st.waves.flatMap(w => w.groups.map(g => g[0])))].filter(t => !MONSTERS[t].boss);
  const boss = st.waves.at(-1).groups.map(g => g[0]).find(t => MONSTERS[t].boss);
  const fresh = types.slice(-2), bimg = ART.monsterSprite(boss, false), bs = 150 / bimg.h;
  x.drawImage(bimg, 320 - bimg.w * bs - 4, 200 - bimg.h * bs + 18, bimg.w * bs, bimg.h * bs);
  fresh.forEach((t, i) => { const m = ART.monsterSprite(t, false), k = 72 / m.h; x.drawImage(m, 24 + i * 78, 200 - m.h * k - 6 + (i % 2) * 8, m.w * k, m.h * k); });
  return c;
}

// ---------- 의뢰서 + 친구 고르기 ----------
let briefStage = 1, team = [];
function openBrief(id) {
  briefStage = id;
  const st = STAGES.find(s => s.id === id), all = friendsFor(id);
  $('briefNum').textContent = `지령 ${id}`; $('briefTitle').textContent = st.name;
  const [body, sign] = st.letter.split(' — ');
  $('briefLetter').innerHTML = ''; $('briefLetter').append(characterText(body)); if (sign) { const sg = document.createElement('span'); sg.className = 'sign'; sg.textContent = `— ${sign}`; $('briefLetter').append(sg); }
  const types = [...new Set(st.waves.flatMap(w => w.groups.map(g => g[0])))];
  $('briefMonsters').innerHTML = '';
  for (const t of types) {
    const chip = document.createElement('span'); chip.className = 'mchip' + (MONSTERS[t].boss ? ' boss' : '');
    const fresh = !STAGES.filter(o => o.id < id).some(o => o.waves.some(w => w.groups.some(g => g[0] === t)));
    if (fresh) chip.classList.add('new');
    const c = document.createElement('canvas'), img = ART.monsterSprite(t, false); c.width = c.height = 72;
    const k = 64 / Math.max(img.w, img.h), cx2 = c.getContext('2d'); cx2.imageSmoothingEnabled = false; cx2.drawImage(img, 36 - img.w * k / 2, 36 - img.h * k / 2, img.w * k, img.h * k);
    chip.append(c, characterText(t)); if (fresh) chip.insertAdjacentHTML('beforeend', '<em>새로</em>'); $('briefMonsters').append(chip);
  }
  const picking = all.length > TEAM_SIZE;
  $('teamBox').style.display = picking ? '' : 'none';
  team = picking ? all.slice(0, TEAM_SIZE) : all;
  if (picking) renderTeamPick(all);
  renderDiff();
  show('brief');
}
function renderTeamPick(all) {
  $('teamLabel').textContent = `데리고 갈 친구 ${TEAM_SIZE}명을 골라요 · ${team.length}/${TEAM_SIZE}`;
  const box = $('teamPick'); box.innerHTML = '';
  for (const n of all) {
    const b = document.createElement('button');
    b.className = team.includes(n) ? 'on' : ''; b.setAttribute('aria-pressed', team.includes(n));
    b.append(portrait(n)); b.append(characterText(n));
    const small = document.createElement('small'); small.textContent = FRIENDS[n].role; b.append(small);
    if (FRIENDS[n].stage === briefStage) b.insertAdjacentHTML('beforeend', '<em>새로</em>');   // 이번 지령에서 합류한 친구
    b.onclick = () => {
      if (team.includes(n)) team = team.filter(x => x !== n); else if (team.length < TEAM_SIZE) team.push(n);
      renderTeamPick(all);
    };
    box.append(b);
  }
  $('goBtn').disabled = team.length !== TEAM_SIZE;
}
function renderDiff() { $('diffBtn').innerHTML = `${ico('heart', 'fill')}난이도 ${save.easy ? '쉬움 · 하트 5' : '보통 · 하트 3'}`; $('diffBtn').setAttribute('aria-pressed', save.easy); }
$('diffBtn').onclick = () => { save.easy = !save.easy; persist(); renderDiff(); };
$('briefBack').onclick = openBoard;
$('goBtn').onclick = () => startRun(briefStage);

// ---------- 판 진행 ----------
let R = null, paused = false, speed = 1, acc = 0, last = 0;
let sel = null, retreatMode = false, drag = null, skillSel = null;
let fx = [], trauma = 0, shakeT = 0, hitStop = 0, kills = 0, tut = null, intro = null;

function startRun(id) {
  mathQuiz = null; socialDeck = [];
  modal('mathModal', false);
  R = newRun(id, { easy: save.easy, team: [...team] });
  paused = false; speed = 1; acc = 0; sel = null; retreatMode = false; skillSel = null; fx = []; kills = 0; intro = null;
  tut = id === 1 && !save.tutorial ? 0 : null;
  buildCards(); show('play'); fitField(); modal('resultModal', false); modal('easyModal', false);
  audio.bgmOn();
  if (tut !== null) showTutorial();
  else { const th = themeOf(id); if (th.ruleText && !(save.seenRule || {})[th.id]) { save.seenRule = { ...(save.seenRule || {}), [th.id]: true }; persist(); say(`${th.name} 규칙 · ${th.ruleText}`, 5); } }
}

function buildCards() {
  const box = $('cards'); box.innerHTML = '';
  for (const n of R.team) {
    const b = document.createElement('button');
    b.className = 'card'; b.dataset.name = n;
    b.setAttribute('aria-label', `${characterText(n)}, ${FRIENDS[n].role}, ${FRIENDS[n].cost}보수`);
    b.append(portrait(n));
    b.insertAdjacentHTML('beforeend', `<span>${characterText(n)}</span><span class="cost">${ico('coin')}${FRIENDS[n].cost}</span><div class="cd"></div><b class="sec"></b>`);
    b.onpointerdown = e => { b.wasSel = sel === n; if (b.disabled) return audio.sfx('nope'); sel = n; retreatMode = false; skillSel = null; drag = { name: n, x0: e.clientX, y0: e.clientY, moved: false }; };
    b.onclick = () => { if (b.wasSel) sel = null; };
    box.append(b);
  }
  const r = document.createElement('button');
  r.id = 'retreat'; r.className = 'card';
  r.innerHTML = `${ico('home')}<span>철수</span><span class="cost">절반 환불</span>`;
  r.onclick = () => { retreatMode = !retreatMode; sel = null; skillSel = null; };
  box.append(r);
  if (R.stage.id >= RULES.flour.fromStage) {   // 찹쌀가루: 꿀렁이가 떨어뜨린 걸 모아서 친구에게
    const f = document.createElement('button');
    f.className = 'skill flour'; f.id = 'flourBtn';
    f.setAttribute('aria-label', '찹쌀가루, 친구를 눌러 필살기');
    f.innerHTML = `<span class="sk-ico">${ico('flour')}</span><span>찹쌀가루 <b id="flourN">0</b></span>`;
    f.onclick = () => { if (!R.flour) { say('몬스터가 가끔 떨어뜨리는 찹쌀가루를 주워요', 2.5, '#flourBtn'); return audio.sfx('nope'); } skillSel = skillSel === 'flour' ? null : 'flour'; sel = null; retreatMode = false; if (skillSel) say('필살기를 쓸 친구를 눌러요', 2.5, '#flourBtn'); };
    box.append(f);
  }
  for (const [key, sk] of Object.entries(SKILLS)) {   // 반장님 기술 버튼 (둥글고 크게)
    if (R.stage.id < sk.stage) continue;
    const b = document.createElement('button');
    b.className = 'skill'; b.id = `skill-${key}`; b.dataset.key = key;
    b.setAttribute('aria-label', `${sk.name}, ${sk.hint}`);
    b.innerHTML = `<span class="sk-ico">${ico(key === 'can' ? 'can' : 'bait')}</span><span class="sk-label">${sk.name}</span><div class="cd"></div><b class="sec"></b>`;
    b.onclick = () => { if (b.disabled) return audio.sfx('nope'); skillSel = skillSel === key ? null : key; sel = null; retreatMode = false; if (skillSel) say(sk.hint, 2.5, `#skill-${key}`); };
    box.append(b);
  }
}

// 카드 끌어다 놓기
addEventListener('pointermove', e => {
  if (!drag) return;
  if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 15) drag.moved = true;
  drag.p = toCanvas(e);
});
addEventListener('pointerup', e => {
  if (drag && drag.moved) {
    const p = toCanvas(e), cell = cellAt(p);
    if (cell && tryPlace(drag.name, cell.row, cell.col)) sel = null;
  }
  drag = null;
});

function toCanvas(e) {
  const r = $('cv').getBoundingClientRect();
  return { x: (e.clientX - r.left) * W_ / r.width, y: (e.clientY - r.top) * H_ / r.height, inside: e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom };
}
function cellAt(p) {
  if (!p.inside) return null;
  const col = Math.floor((p.x - LEFT) / CELL), row = Math.floor(p.y / CELL);
  return col >= 0 && col < RULES.cols && row >= 0 && row < RULES.rows ? { row, col } : null;
}
function tryPlace(name, row, col) {
  const ok = place(R, name, row, col);
  if (!ok) audio.sfx('nope');
  return ok;
}

$('cv').addEventListener('pointerdown', e => {
  if (!R || R.over) return;
  audio.unlock();
  const p = toCanvas(e);
  const c = R.coinsOnField.find(c => Math.hypot(LEFT + c.x * CELL - p.x, c.row * CELL + CELL / 2 - 22 - p.y) < 34);
  if (c) return collect(R, c);
  const cell = cellAt(p);
  if (!cell) { skillSel = null; return; }
  const it = R.items.find(it => Math.hypot(LEFT + it.x * CELL - p.x, it.row * CELL + CELL / 2 - 22 - p.y) < 34);
  if (it) return collectItem(R, it);
  if (skillSel === 'flour') { if (useFlour(R, cell.row, cell.col)) skillSel = null; else audio.sfx('nope'); return; }
  if (skillSel) { if (useSkill(R, skillSel, cell.row, cell.col)) skillSel = null; else audio.sfx('nope'); return; }
  if (retreatMode) { if (retreat(R, cell.row, cell.col)) retreatMode = false; return; }
  if (sel && tryPlace(sel, cell.row, cell.col)) sel = null;
});

$('pause').onclick = () => setPause(true);
$('coachSkip').onclick = () => { if (tut === null) return; tut++; showTutorial(); };
$('resume').onclick = () => setPause(false);
$('quit').onclick = () => { setPause(false); R = null; audio.bgmOff(); openBoard(); };
$('speed').onclick = () => speed = speed === 1 ? 2 : 1;
$('call').onclick = () => { const b = callWave(R); if (b) floatText(`+${b}`, 4.5, -0.3, '#b77b00'); };
$('bgmBtn').onclick = () => { save.bgm = !save.bgm; persist(); save.bgm ? audio.bgmOn() : audio.bgmOff(); renderToggles(); };
$('sfxBtn').onclick = () => { save.sfx = !save.sfx; persist(); renderToggles(); };
function renderToggles() { for (const [id, on] of [['bgmBtn', save.bgm], ['sfxBtn', save.sfx], ['shakeBtn', save.shake]]) { $(id).setAttribute('aria-pressed', on); $(id).querySelector('.state').textContent = on ? '켜짐' : '꺼짐'; } }
$('shakeBtn').onclick = () => { save.shake = !save.shake; trauma = 0; persist(); renderToggles(); };
function setPause(on) { paused = on; renderToggles(); modal('pauseModal', on); }
addEventListener('keydown', e => { if (e.key !== 'Escape' || !R || R.over || mathQuiz) return; if ($('guideModal').classList.contains('on')) openGuide(false); else setPause(!paused); });
document.addEventListener('visibilitychange', () => { if (document.hidden && R && !R.over) setPause(true); });

// ---------- 튜토리얼과 새 몬스터 소개 ----------
let bubbleT = 0;
let bubbleTarget = null;
const rotateNeeded = matchMedia('(orientation: portrait) and (max-width: 600px)');   // 세로로 든 휴대폰: 돌려 달라고 하고 잠시 멈춰요
// 말풍선은 가리키는 것(카드) 바로 위에, 없으면 들판 위쪽 가운데에 띄워요. 상태 표시를 가리지 않게.
function say(text, secs, target) { $('bubble').textContent = characterText(text); $('bubble').classList.add('on'); bubbleT = secs ?? Infinity; bubbleTarget = target || null; placeBubble(); }
function hush() { $('bubble').classList.remove('on'); bubbleT = 0; bubbleTarget = null; }
function placeBubble() {
  const b = $('bubble'); if (!b.classList.contains('on')) return;
  const playing = $('play').classList.contains('on');
  const t = bubbleTarget && document.querySelector(bubbleTarget);
  const bw = b.offsetWidth, bh = b.offsetHeight, vw = innerWidth;
  let x, y, ax = bw / 2;
  const hudBottom = playing ? document.querySelector('.hud').getBoundingClientRect().bottom + 6 : 0;
  const r = t && playing ? t.getBoundingClientRect() : null;
  if (r && r.top - bh - 14 >= hudBottom) {   // 카드 위에 자리가 있을 때만 카드를 가리켜요
    const cx = r.left + r.width / 2;
    x = Math.min(vw - bw - 8, Math.max(8, cx - bw / 2)); y = r.top - bh - 14; ax = cx - x;
    b.classList.remove('no-am.row');
  } else {
    const f = (playing ? $('cv') : document.body).getBoundingClientRect();
    x = Math.max(8, f.left + f.width / 2 - bw / 2); y = f.top + 12;
    b.classList.add('no-am.row');
  }
  b.style.transform = `translate(${Math.round(x)}px,${Math.round(Math.max(8, y))}px)`; b.style.setProperty('--ax', `${ax}px`);
}
// 들판을 남는 공간에 꽉 맞게 (896:400 비율 유지)
function fitField() {
  const box = $('field'); if (!box.clientWidth) return;
  const s = Math.min(box.clientWidth / W_, box.clientHeight / H_);
  $('cv').style.width = `${Math.floor(W_ * s)}px`; $('cv').style.height = `${Math.floor(H_ * s)}px`;
}
new ResizeObserver(() => { fitField(); placeBubble(); }).observe(document.getElementById('field'));
let tutShown = false;
function showTutorial() {
  const s = TUTORIAL[tut];
  if (!s) { tut = null; hush(); return; }
  tutShown = !s.on;
  if (s.on) return hush();   // 그 사건이 올 때까지 기다려요
  sayStep(s);
}
function sayStep(s) {
  tutShown = true;
  say(s.say, s.until.startsWith('time:') ? +s.until.slice(5) : Infinity, s.skill ? `#skill-${s.skill}` : s.card ? `.card[data-name="${s.card}"]` : null);
}
function tutorialBlocks() { const s = tut !== null && TUTORIAL[tut]; return !!s && tutShown && /^(place|skill):/.test(s.until); }
function tutorialOn(ev) {   // 사건으로 시작하는 단계, 기술 쓰기 단계
  if (tut === null) return;
  const s = TUTORIAL[tut]; if (!s) return;
  if (!tutShown && s.on === `${ev.type}:${ev.wave}`) return sayStep(s);
  if (tutShown && ev.type === 'skill' && s.until === `skill:${ev.key}`) { tut++; showTutorial(); }
}
function advanceTutorial(ev) {
  if (tut === null) return;
  const u = TUTORIAL[tut].until;
  if (u === `place:${ev.who}` && ev.type === 'place') { tut++; showTutorial(); }
}

// ---------- 이벤트 → 효과·소리 ----------
function onEvent(ev) {
  const y = ev.row * CELL + CELL / 2;
  switch (ev.type) {
    case 'place': puff(ev.col + 0.5, ev.row); audio.sfx('place'); advanceTutorial(ev); break;
    case 'retreat': puff(ev.col + 0.5, ev.row); audio.sfx('place'); break;
    case 'shot': audio.sfx('shoot'); break;
    case 'impact':   // 콩알이 몸에 닿은 자리에서 톡 터져요
      fx.push({ k: 'burst', x: ev.x, row: ev.row, air: ev.air, sticky: ev.who === '끈끈이', t: 0.22, T: 0.22 });
      for (let i = 0; i < 4; i++) fx.push({ k: 'spark', x: ev.x, y: ev.row * CELL + CELL / 2 - 8 - (ev.air ? 18 : 0), vx: -Math.random() * 2.5, vy: -Math.random() * 2 - 0.5, t: 0.3, T: 0.3 });
      break;
    case 'lob': audio.sfx('swing'); break;
    case 'canHit': addShake(0.2); hitStop = Math.max(hitStop, 0.04); audio.sfx('thud'); fx.push({ k: 'burst', x: ev.x, row: ev.row, big: true, t: 0.3, T: 0.3 }); break;
    case 'melee': fx.push({ k: 'swing', row: ev.row, x: ev.x2, t: 0.15, T: 0.15 }); audio.sfx('swing'); break;
    case 'splash': fx.push({ k: 'ring', row: ev.row, x: ev.x2, t: 0.35, T: 0.35 }); audio.sfx('splash'); break;
    case 'beam': fx.push({ k: 'beam', row: ev.row, x: ev.x1, t: 0.3, T: 0.3 }); addShake(0.15); audio.sfx('beam'); break;
    case 'hit': break;   // 맞는 소리는 impact(닿는 순간)에서
    case 'pop':
      kills++;
      for (let i = 0; i < (ev.boss ? 24 : 8); i++) fx.push({ k: 'spark', x: ev.x, y, vx: (Math.random() - 0.5) * 3, vy: -Math.random() * 3 - 1, t: 0.6, T: 0.6 });
      floatText('펑!', ev.x, ev.row, '#fff');
      if (ev.boss) { addShake(0.9); hitStop = 0.12; }
      audio.sfx(ev.boss ? 'bossPop' : 'pop'); break;
    case 'coin': floatText(`+${ev.amount}`, ev.x, ev.row - 0.3, '#ffd54a'); audio.sfx('coin'); break;
    case 'leak': addShake(0.45); fx.push({ k: 'leak', row: ev.row, t: 0.6, T: 0.6 }); audio.sfx('leak'); break;
    case 'slam': addShake(0.35); hitStop = Math.max(hitStop, 0.05); audio.sfx('thud'); break;
    case 'ko': floatText('히잉!', ev.col + 0.5, ev.row - 0.3, '#ff6b6b'); audio.sfx('ko'); break;
    case 'summon': addShake(0.4); floatText('부하 소환', 6, ev.row - 0.5, '#ff6b6b'); audio.sfx('leak'); break;
    case 'waveEnd':
      openMathQuiz(ev.wave);   // 웨이브가 끝날 때마다 문제
      break;
    case 'waveStart':
      if (ev.march) { banner(R.wave === R.stage.waves.length - 1 ? '대행진 · 보스 등장' : '대행진', true); addShake(0.4); audio.sfx('thud'); marchT = 4; }
      else banner(`웨이브 ${ev.wave + 1}`);
      audio.sfx('wave'); tutorialOn(ev); break;
    case 'marchSoon': marchT = RULES.marchWarn + 1; floatText('큰 무리가 와요', 6.5, 2, '#ff6b6b'); audio.sfx('leak'); tutorialOn(ev); break;
    case 'merge': puff(ev.col + 0.5, ev.row); floatText(`합체 Lv${ev.lv}`, ev.col + 0.5, ev.row - 0.4, '#ffd54a'); audio.sfx('win'); addShake(0.1); tutorialOn(ev); break;
    case 'skill': audio.sfx(ev.key === 'can' ? 'swing' : 'place'); tutorialOn(ev);
      if (ev.key === 'bait') floatText('냠냠', ev.col + 0.5, ev.row - 0.4, '#fff'); break;
    case 'bomb':
      for (let i = 0; i < 40; i++) fx.push({ k: 'spark', x: ev.col + 0.5, y: ev.row * CELL + CELL / 2, vx: (Math.random() - 0.5) * 8, vy: -Math.random() * 6 - 1, t: 0.8, T: 0.8 });
      fx.push({ k: 'boom', x: ev.col + 0.5, row: ev.row, t: 0.45, T: 0.45 });
      floatText('뻥!', ev.col + 0.5, ev.row - 0.2, '#fff'); addShake(0.8); hitStop = Math.max(hitStop, 0.08); audio.sfx('bossPop'); audio.sfx('thud'); break;
    case 'block': audio.sfx('hit'); if (ev.broke) { floatText('쨍그랑!', ev.x, ev.row - 0.3, '#d0ebff'); audio.sfx('splash'); } else fx.push({ k: 'ting', x: ev.x - 0.3, row: ev.row, t: 0.15, T: 0.15 }); break;
    case 'jump': floatText('통!', ev.x, ev.row - 0.4, '#ffd8a8'); audio.sfx('ko'); break;
    case 'fan': fx.push({ k: 'gust', row: ev.row, x: ev.x, t: 0.5, T: 0.5 }); audio.sfx('swing'); break;
    case 'blown': floatText('휘잉', ev.x, ev.row - 0.6, '#d0ebff'); break;
    case 'eat': floatText('냠', ev.x, ev.row - 0.4, '#fff'); audio.sfx('pop'); addShake(0.15); break;
    case 'zap': fx.push({ k: 'zap', from: ev.from, pts: ev.pts, t: 0.25, T: 0.25 }); audio.sfx('beam'); break;
    case 'spring': floatText('뿅', ev.col + 0.5, ev.row - 0.4, '#ffe066'); audio.sfx('place'); break;
    case 'mine': fx.push({ k: 'boom', x: ev.col + 0.5, row: ev.row, t: 0.4, T: 0.4 }); floatText('깜짝!', ev.col + 0.5, ev.row - 0.2, '#fff'); addShake(0.5); audio.sfx('bossPop'); break;
    case 'freeze': floatText('꽁꽁', ev.col + 0.5, ev.row - 0.4, '#a5d8ff'); audio.sfx('splash'); break;
    case 'rowFreeze': fx.push({ k: 'frostRow', row: ev.row, t: 0.8, T: 0.8 }); banner('줄이 얼었어요'); audio.sfx('splash'); break;
    case 'hex': floatText('떡이 됐다', ev.col + 0.5, ev.row - 0.4, '#e5dbff'); audio.sfx('ko'); break;
    case 'dance': floatText('춤 시작', ev.x, ev.row - 0.5, '#ffc9e3'); audio.sfx('wave'); break;
    case 'toss': floatText('던졌다', ev.x, ev.row - 0.6, '#ff6b6b'); addShake(0.3); break;
    case 'steal': floatText(`-${ev.amount}`, ev.x, ev.row - 0.5, '#ff6b6b'); audio.sfx('nope'); break;
    case 'surface': puff(ev.x, ev.row); floatText('불쑥', ev.x, ev.row - 0.4, '#ffd8a8'); audio.sfx('thud'); break;
    case 'flourDrop': audio.sfx('coin'); break;
    case 'flour': floatText('+찹쌀가루', ev.x, ev.row - 0.3, '#fff3d6'); audio.sfx('win'); break;
    case 'super': floatText('필살기', ev.col + 0.5, ev.row - 0.5, '#ffe066'); addShake(0.2); audio.sfx('bossPop'); break;
    case 'beatSoon': floatText('큰북이 울려요', 6, 0.2, '#ffc9e3'); break;
    case 'beat': banner('쿵 쿵 · 빨라져요'); addShake(0.3); audio.sfx('thud'); break;
    case 'newMonster': {
      const m = MONSTERS[ev.who];
      if (m.tip && !save.seen[ev.who]) {
        save.seen[ev.who] = true; persist();
        const helper = R.team.includes(m.counter) ? ` ${m.counter}가 잘 막아!` : '';
        intro = { t: 2, counter: m.counter };
        say(`새 몬스터 ${ev.who}. ${m.tip}${helper}`, 3.5, helper ? `.card[data-name="${m.counter}"]` : null);
      }
      break;
    }
    case 'win': case 'lose': endRun(ev.type === 'win'); break;
  }
}
function puff(x, row) { for (let i = 0; i < 6; i++) fx.push({ k: 'dust', x, y: row * CELL + CELL / 2 + 20, vx: (Math.random() - 0.5) * 2, vy: -Math.random(), t: 0.4, T: 0.4 }); }
function floatText(text, x, row, color) { fx.push({ k: 'text', text, x, y: row * CELL + CELL / 2, color, t: 0.9, T: 0.9 }); }
function banner(text, big) { fx.push({ k: 'banner', text, big, t: big ? 2 : 1.2, T: big ? 2 : 1.2 }); }
let marchT = 0;   // 대행진 경고: 화면 가장자리가 붉게 깜빡여요
// 흔들림: trauma를 더하고(덮어쓰지 않음) 실제 시간으로 줄여요. 화면 오프셋 = trauma² × 부드러운 사인파
function addShake(a) { if (save.shake) trauma = Math.min(1, trauma + a); }

function endRun(won) {
  const id = R.stage.id, st = stars(R);
  audio.bgmOff(); audio.sfx(won ? 'win' : 'lose');
  if (won) {
    save.cleared[id] = Math.max(save.cleared[id] || 0, st); save.fails[id] = 0;
    if (id === 1) save.tutorial = true;
  } else save.fails[id] = (save.fails[id] || 0) + 1;
  persist();
  setTimeout(() => {
    $('resultTitle').textContent = won ? '토벌 성공!' : '잠깐 쉬었다 가자';
    $('resultStamp').classList.toggle('fail', !won);
    const max = R.easy ? 2 : 3;
    $('resultStars').innerHTML = won ? Array.from({ length: max }, (_, i) => ico('star', i < st ? 'fill' : 'fill empty')).join('') : '';
    [...$('resultStars').children].forEach((el, i) => setTimeout(() => { el.classList.add('pop'); if (i < st) audio.sfx('coin'); }, 380 + i * 220));
    const rows = R.leakRows.reduce((a, r) => (a[r] = (a[r] || 0) + 1, a), {});
    const worst = Object.entries(rows).sort((a, b) => b[1] - a[1])[0];
    $('resultText').textContent = won
      ? `토벌 갑옷씨: "수고했어. 돌아가서 맛있는 것 먹자." 토벌한 몬스터 ${kills}마리, 남은 하트 ${R.hearts}개`
      : `조금 쉬고 다시 해 보자. ${R.wave + 1}번째 무리에서 길이 뚫렸어.${worst ? ` ${+worst[0] + 1}번째 줄로 가장 많이 들어왔어요.` : ''}`;
    $('next').style.display = won && id < STAGES.length ? '' : 'none';
    modal('resultModal', true);
    if (!won && !save.easy && save.fails[id] >= RULES.suggestEasyAfterFails) modal('easyModal', true);
  }, won ? 900 : 600);
}
$('retry').onclick = () => startRun(R.stage.id);
$('toBoard').onclick = () => { modal('resultModal', false); openBoard(); };
$('next').onclick = () => { modal('resultModal', false); openBrief(R.stage.id + 1); };
$('easyYes').onclick = () => { save.easy = true; persist(); modal('easyModal', false); };
$('easyNo').onclick = () => modal('easyModal', false);

// ---------- 그리기 ----------
const cv = $('cv'), g = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
cv.width = W_ * dpr; cv.height = H_ * dpr;

function circle(c, x, y, r, fill, stroke, lw = 2) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = fill; c.fill(); if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); } }
function label(c, t, x, y, size, color = '#24311f', stroke) {
  c.font = `800 ${size}px "Apple SD Gothic Neo","Noto Sans KR",system-ui`; c.textAlign = 'center'; c.textBaseline = 'middle';
  if (stroke) { c.lineWidth = 4; c.strokeStyle = stroke; c.strokeText(t, x, y); }
  c.fillStyle = color; c.fillText(t, x, y);
}
function bar(x, y, w, p, color) { g.fillStyle = '#0004'; g.fillRect(x, y, w, 6); g.fillStyle = color; g.fillRect(x, y, w * Math.max(0, p), 6); }

// 오리지널 친구 그림 (art.js에서 한 번 그려 둔 그림을 움직여요)
// s: 크기, anim: 공격 순간(0~0.3), seed: 숨쉬기·눈 깜빡임 박자를 친구마다 다르게
function drawFriend(c, name, x, y, s = 1, anim = 0, seed = 0, hurt = 0, swinging = false, variant = 0) {
  const t = clock + seed * 1.37;
  const blink = (t % 3.6) < 0.12;
  const breathe = 1 + Math.sin(t * 2.4) * 0.025;
  const sq = 1 + anim * 0.9;
  let img = ART.friendSprite(name, blink, swinging, variant);
  if (hurt > 0) img = ART.tintOf(img, 'rgba(255,80,80,.55)');
  c.imageSmoothingEnabled = false;
  c.fillStyle = 'rgba(30,40,20,.22)'; c.beginPath(); c.ellipse(x, y + 30 * s, 24 * s, 6 * s, 0, 0, Math.PI * 2); c.fill();   // 바닥 그림자
  c.save(); c.translate(x + anim * 10, y + 30 * s); c.rotate(swinging ? anim * 1.2 : anim * 0.25); c.scale(s * sq / breathe, s * breathe / sq);
  c.drawImage(img, -img.w / 2, -img.h / 2 - 30 - 6 + 6, img.w, img.h);
  c.restore();
}
function portrait(name) {
  const p = document.createElement('canvas'); p.width = 88; p.height = 88;
  const c = p.getContext('2d'), img = ART.friendSprite(name, false); c.imageSmoothingEnabled = false;
  c.drawImage(img, -4, -2, 96, 96);
  return p;
}

function drawMonster(m, t) {
  if (m.under) {   // 땅굴: 흙더미만 보여요
    const x = LEFT + m.x * CELL, y = m.row * CELL + CELL / 2 + 18; g.fillStyle = '#8a6a3e'; g.beginPath(); g.ellipse(x, y, 18, 8 + Math.sin(t * 10 + m.x) * 1.5, 0, Math.PI, 0); g.fill(); g.strokeStyle = '#3d2b25'; g.lineWidth = 2; g.stroke();
    if (Math.random() < 0.3) fx.push({ k: 'dust', x: m.x + 0.2, y: y - 4, vx: 0.4, vy: -0.5, t: 0.3, T: 0.3 }); return;
  }
  const SCL = RULES.spriteScale, rr = m.r * SCL;   // 그림 크기 = 판정 크기
  const x = LEFT + m.x * CELL, ph = t * 7 + m.x * 2.3;
  let y = m.row * CELL + CELL / 2, rot = 0, sx = 1, sy = 1;
  const k = m.look.kind;
  if (m.air) y += -18 + Math.sin(t * 5 + m.x) * 5;
  else if (k === 'hopper') { y -= Math.abs(Math.sin(ph * 1.3)) * 12; sy = 1 + Math.sin(ph * 2.6) * 0.08; sx = 2 - sy; }
  else if (k === 'otter') { rot = Math.sin(ph * 2) * 0.05; y += Math.sin(ph * 4) * 1.5; }
  else { rot = Math.sin(ph) * 0.07; sy = 1 + Math.sin(ph * 2) * 0.04; sx = 2 - sy; }   // 뒤뚱뒤뚱
  if (m.stopT > 0) { rot = 0; sx = sy = 1; }
  let drawX = x;
  if (m.jumpT > 0) { m.jumpT -= 1 / 60; const p = 1 - m.jumpT / 0.35; drawX = LEFT + (m.jumpFrom + (m.x - m.jumpFrom) * p) * CELL; y -= Math.sin(p * Math.PI) * 40; }   // 통! 뛰어넘는 포물선
  let img = ART.monsterSprite(m.type, (t + m.x) % 4 < 0.12);
  if (m.flash > 0.03) img = ART.tintOf(img, 'rgba(255,255,255,.75)');
  else if (m.warnT > 0 && Math.floor(t * 10) % 2) img = ART.tintOf(img, 'rgba(255,40,40,.6)');
  if (!m.air) { g.fillStyle = 'rgba(30,30,20,.22)'; g.beginPath(); g.ellipse(x, m.row * CELL + CELL / 2 + rr * 0.95, rr, rr * 0.22, 0, 0, Math.PI * 2); g.fill(); }
  g.save(); g.translate(drawX, y + rr); g.rotate(rot); g.scale(sx, sy);
  g.drawImage(img, -img.w * SCL / 2, -img.h * SCL / 2 - rr, img.w * SCL, img.h * SCL);
  if (m.shield > 0) { const t = ART.traySprite(); g.drawImage(t, -rr - 11, -rr - 20, 22, 33); }   // 쟁반은 앞(왼쪽)에
  if (m.eating) label(g, '냠', 0, -rr * 2 - 6, 14, '#fff', '#3d2b25');
  g.restore();
  if (m.slowT > 0) for (let i = 0; i < 3; i++) { const a = t * 3 + i * 2.1; g.fillStyle = '#5d2e1f'; g.beginPath(); g.ellipse(x + Math.cos(a) * rr * 0.7, y - rr * 0.2 + ((t * 20 + i * 9) % 18), 3, 4, 0, 0, Math.PI * 2); g.fill(); }
  if (!m.boss && m.hp < m.maxHp) bar(x - rr, y - rr - 14, rr * 2, m.hp / m.maxHp, '#e03131');
  if (m.regen && !m.boss && Math.floor(t * 2) % 2) label(g, '+', x + rr, y - rr, 18, '#2f9e44', '#fff');
}

let clock = 0;
function draw(dtReal) {
  clock += dtReal;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.imageSmoothingEnabled = false;
  if (trauma > 0) { const k = trauma * trauma; g.translate(12 * k * Math.sin(shakeT * 51), 8 * k * Math.sin(shakeT * 69)); }
  const st = R.stage, bg = ART.stageBackground(st, W_, H_, LEFT, CELL, RULES.rows, RULES.cols);
  g.drawImage(bg, 0, 0, W_, H_);
  if (sel || drag) {   // 놓을 수 있는 칸: 빈 칸은 흰색, 합체할 수 있는 친구는 금색 테두리
    const who = drag ? drag.name : sel, hov = drag && drag.p && cellAt(drag.p);
    for (let r = 0; r < RULES.rows; r++) for (let c = 0; c < RULES.cols; c++) {
      const f = friendAt(R, r, c);
      if (!f) { g.fillStyle = hov && hov.row === r && hov.col === c ? '#fff9' : '#ffffff40'; g.fillRect(LEFT + c * CELL + 4, r * CELL + 4, CELL - 8, CELL - 8); }
      else if (canMerge(f, who)) { g.strokeStyle = '#ffd54a'; g.lineWidth = 4; g.strokeRect(LEFT + c * CELL + 4, r * CELL + 4, CELL - 8, CELL - 8); label(g, '합체', LEFT + c * CELL + CELL / 2, r * CELL + 12, 12, '#fff', '#b77b00'); }
    }
  }
  if (skillSel) {   // 기술 고르는 중: 깡통은 줄 전체, 미끼는 칸
    for (let r = 0; r < RULES.rows; r++) { g.fillStyle = `rgba(255,224,138,${0.18 + 0.1 * Math.sin(clock * 6 + r)})`; g.fillRect(LEFT, r * CELL + 3, RULES.cols * CELL, CELL - 6); }
    label(g, skillSel === 'can' ? '깡통을 굴릴 줄을 눌러요' : '미끼를 놓을 칸을 눌러요', W_ / 2, H_ - 14, 15, '#fff', '#3d2b25');
  }
  for (let i = 0; i < R.maxHearts; i++) heart(LEFT / 2 - 4, 22 + i * 30, i < R.hearts);
  for (const e of fx) if (e.k === 'leak') { g.fillStyle = `rgba(255,60,60,${e.t / e.T * 0.45})`; g.fillRect(0, e.row * CELL, W_, CELL); }

  for (const f of [...R.friends].sort((a, b) => a.row - b.row)) {
    const x = LEFT + f.col * CELL + CELL / 2, y = f.row * CELL + CELL / 2;
    if (f.lastHp !== undefined && f.hp < f.lastHp - 0.5) f.hurtT = 0.12;
    f.lastHp = f.hp; f.hurtT = Math.max(0, (f.hurtT || 0) - dtReal);
    f.seed ??= Math.random() * 10;
    const d = FRIENDS[f.type];
    const inflate = d.bomb ? 1 + Math.min(1, f.t / d.bomb.delay) * 0.35 : 1;   // 뻥튀기: 점점 부풀어요
    const atk = d.shoot || d.melee || d.splash || d.beam, wait = f.next - f.t;
    const windup = atk && wait > 0 && wait < 0.22 && firstTarget(R, f.row, f.col + 0.5, { air: !!(d.shoot && d.shoot.air) }) ? (1 - wait / 0.22) : 0;   // 쏘기 직전: 뒤로 당겨요
    drawFriend(g, f.type, x, y, RULES.spriteScale * (1 + 0.08 * (f.lv - 1)) * inflate, f.anim > 0 ? f.anim : -0.14 * windup, f.seed, d.bomb && f.t > d.bomb.delay * 0.6 && Math.floor(clock * 12) % 2 ? 1 : f.hurtT, d.melee && wait > d.melee.every - 0.15, f.spriteVariant || 0);
    if (f.lv > 1) { const bd = ART.badgeSprite(f.lv); g.drawImage(bd, x + 8, y - 34, 24, 24); }
    if (f.frozenT > 0) { g.fillStyle = 'rgba(190,230,255,.55)'; g.fillRect(x - 26, y - 26, 52, 54); g.strokeStyle = '#74c0fc'; g.lineWidth = 2; g.strokeRect(x - 26, y - 26, 52, 54); }   // 얼음에 갇힘
    if (f.hexT > 0) { g.fillStyle = '#f8f4ec'; g.beginPath(); g.roundRect(x - 22, y - 10, 44, 30, 10); g.fill(); g.strokeStyle = '#3d2b25'; g.lineWidth = 2; g.stroke(); label(g, '떡', x, y + 5, 14, '#3d2b25'); }   // 떡으로 변신
    if (f.superT > 0) { g.strokeStyle = `rgba(255,213,74,${0.5 + 0.4 * Math.sin(clock * 14)})`; g.lineWidth = 4; g.beginPath(); g.arc(x, y + 2, 32, 0, Math.PI * 2); g.stroke(); }   // 필살기
    if (FRIENDS[f.type].mine && !f.armed) label(g, Math.ceil(FRIENDS[f.type].mine.arm - f.t), x, y - 20, 13, '#fff', '#3d2b25');   // 합체 표시: 픽셀 별(Lv2)·왕관(Lv3)
    const max = maxHp(f);
    if (f.hp < max) bar(x - 22, y + 26, 44, f.hp / max, '#5cb85c');
    if (retreatMode) { g.strokeStyle = '#d9534f'; g.lineWidth = 4; g.setLineDash([8, 6]); g.strokeRect(x - 36, y - 36, 72, 72); g.setLineDash([]);
      label(g, `+${Math.floor(f.spent * RULES.refund)}`, x, y - 30, 15, '#fff', '#d9534f'); }
  }
  for (const gd of R.gold) {   // 모래 장터: 금화 칸
    const gx = LEFT + gd.col * CELL, gy = gd.row * CELL; g.fillStyle = `rgba(255,213,74,${0.28 + 0.08 * Math.sin(clock * 3 + gd.col)})`; g.fillRect(gx + 4, gy + 4, CELL - 8, CELL - 8);
    g.strokeStyle = '#c9a227'; g.lineWidth = 2; g.setLineDash([6, 4]); g.strokeRect(gx + 6, gy + 6, CELL - 12, CELL - 12); g.setLineDash([]);
  }
  for (const it of R.items) {   // 찹쌀가루 자루
    const img = ART.flourSprite(), x = LEFT + it.x * CELL, y = it.row * CELL + CELL / 2 - 22 + Math.sin(clock * 4 + it.x) * 3;
    if (RULES.coinAuto - it.t < 1.5) g.globalAlpha = 0.55 + 0.45 * Math.abs(Math.sin(clock * 10));
    g.drawImage(img, x - 16, y - 16, 32, 32); g.globalAlpha = 1;
  }
  for (const b of R.baits) { const img = ART.baitSprite(); g.globalAlpha = Math.min(1, b.t); g.drawImage(img, LEFT + b.x * CELL - 22, b.row * CELL + CELL / 2 + 4, 44, 36); g.globalAlpha = 1; }
  for (const m of [...R.monsters].sort((a, b) => a.row - b.row)) drawMonster(m, clock);
  for (const c of R.cans) {   // 깡통: 그 줄 바닥을 따라 굴러가요
    const img = ART.canSprite(), x = LEFT + c.x * CELL, y = c.row * CELL + CELL / 2 + 14;
    g.fillStyle = 'rgba(30,30,20,.25)'; g.beginPath(); g.ellipse(x, y + 18, 18, 5, 0, 0, Math.PI * 2); g.fill();
    g.save(); g.translate(x, y); g.rotate(c.x * 5); g.drawImage(img, -22, -22, 44, 44); g.restore();
    if (Math.random() < 0.5) fx.push({ k: 'dust', x: c.x - 0.25, y: y + 14, vx: -0.6, vy: -0.4, t: 0.35, T: 0.35 });
  }
  for (const sh of R.shots) {   // 콩알: 줄을 따라 날아가요 (작은 꼬리)
    const kind = sh.fire ? 'fire' : sh.who === '끈끈이' ? 'sticky' : sh.who === '얼음떡' ? 'ice' : sh.boom ? 'boom' : 'bean';
    const img = ART.pelletSprite(kind), x = LEFT + sh.x * CELL, y = sh.row * CELL + CELL / 2 - 8, back = sh.speed < 0 ? -1 : 1;
    g.globalAlpha = 0.35; g.drawImage(img, x - 12 - 14 * back, y - 12, 24, 24); g.globalAlpha = 0.6; g.drawImage(img, x - 12 - 7 * back, y - 12, 24, 24); g.globalAlpha = 1;
    if (sh.boom) { g.save(); g.translate(x, y); g.rotate(clock * 14); g.drawImage(img, -12, -12, 24, 24); g.restore(); } else g.drawImage(img, x - 12, y - 12, 24, 24);
  }
  for (const l of R.lobs) {   // 국물: 포물선으로 날아가요, 떨어질 자리에 그림자
    const p = Math.min(1, l.t / l.T), x = LEFT + (l.x0 + (l.x1 - l.x0) * p) * CELL, y = l.row * CELL + CELL / 2 - Math.sin(p * Math.PI) * 60;
    g.fillStyle = `rgba(30,30,20,${0.12 + 0.2 * p})`; g.beginPath(); g.ellipse(LEFT + l.x1 * CELL, l.row * CELL + CELL / 2 + 22, 16 + 20 * p, 5 + 3 * p, 0, 0, Math.PI * 2); g.fill();
    const img = ART.pelletSprite('soup'); g.drawImage(img, x - 14, y - 14, 28, 28);
  }

  for (const e of fx) {
    const p = 1 - e.t / e.T, y = e.row * CELL + CELL / 2;
    if (e.k === 'burst') { const bx = LEFT + e.x * CELL, by = y - 8 - (e.air ? 18 : 0), rr = (e.big ? 14 : 6) + p * (e.big ? 26 : 14);
      g.strokeStyle = e.sticky ? `rgba(120,60,30,${1 - p})` : `rgba(255,255,255,${1 - p})`; g.lineWidth = e.big ? 5 : 3; g.beginPath(); g.arc(bx, by, rr, 0, Math.PI * 2); g.stroke(); }
    if (e.k === 'swing') { g.strokeStyle = '#fff'; g.lineWidth = 6; g.globalAlpha = 1 - p; g.beginPath(); g.arc(LEFT + e.x * CELL - 20, y, 28, -1.2 + p * 1.5, 0.4 + p * 1.5); g.stroke(); g.globalAlpha = 1; }
    if (e.k === 'ring') { const cx = LEFT + e.x * CELL;
      g.fillStyle = `rgba(255,170,90,${0.35 * (1 - p)})`; g.beginPath(); g.ellipse(cx, y + 10, 10 + p * CELL, 8 + p * 20, 0, 0, Math.PI * 2); g.fill();
      for (let i = 0; i < 6; i++) { const a = i * 1.05; circle(g, cx + Math.cos(a) * p * 60, y - Math.sin(p * Math.PI) * 30 + Math.sin(a) * 10, 4 * (1 - p) + 1, '#fff3d6'); } }
    if (e.k === 'beam') { const bx = LEFT + e.x * CELL, gr = g.createLinearGradient(0, y - 14, 0, y + 14);
      gr.addColorStop(0, 'rgba(255,214,90,0)'); gr.addColorStop(0.5, `rgba(255,250,220,${1 - p})`); gr.addColorStop(1, 'rgba(255,214,90,0)');
      g.fillStyle = gr; g.fillRect(bx, y - 14, W_, 28);
      for (let i = 0; i < 8; i++) circle(g, bx + ((i * 97 + p * 400) % (W_ - bx)), y + Math.sin(i * 3 + p * 20) * 8, 2.5, `rgba(255,255,255,${1 - p})`); }
    if (e.k === 'spark' || e.k === 'dust') { e.x += e.vx * dtReal; e.y += e.vy * 60 * dtReal; e.vy += 6 * dtReal;
      circle(g, LEFT + e.x * CELL, e.y, e.k === 'spark' ? 4 * (1 - p) + 1 : 6 * (1 - p), e.k === 'spark' ? '#fff3bf' : '#ffffffaa'); }
    if (e.k === 'text') label(g, e.text, LEFT + e.x * CELL, e.y - 30 - p * 30, 18, e.color, '#24311f');
    if (e.k === 'banner') { g.globalAlpha = Math.min(1, e.t * 2); const sz = e.big ? 52 + Math.sin(p * 20) * 3 : 40; label(g, e.text, W_ / 2, H_ / 2, sz, e.big ? '#ffe066' : '#fff7d6', '#3d2b25'); g.globalAlpha = 1; }
    if (e.k === 'gust') { g.strokeStyle = `rgba(220,240,255,${1 - p})`; g.lineWidth = 3; for (let i = 0; i < 3; i++) { const gx = LEFT + (e.x + p * 6) * CELL; g.beginPath(); g.arc(gx, y - 14 + i * 12, 10 + i * 4, -0.6, 0.6); g.stroke(); } }
    if (e.k === 'zap') { g.strokeStyle = `rgba(255,236,120,${1 - p})`; g.lineWidth = 4; g.beginPath(); let px = LEFT + e.from.x * CELL, py = e.from.row * CELL + CELL / 2 - 10; g.moveTo(px, py);
      for (const q of e.pts) { const qx = LEFT + q.x * CELL, qy = q.row * CELL + CELL / 2 - 10; g.lineTo((px + qx) / 2 + (Math.random() - 0.5) * 14, (py + qy) / 2 + (Math.random() - 0.5) * 14); g.lineTo(qx, qy); px = qx; py = qy; } g.stroke(); }
    if (e.k === 'frostRow') { g.fillStyle = `rgba(190,230,255,${0.5 * (1 - p)})`; g.fillRect(LEFT, e.row * CELL, W_, CELL); }
    if (e.k === 'boom') { const cx = LEFT + e.x * CELL; g.fillStyle = `rgba(255,236,170,${0.8 * (1 - p)})`; g.beginPath(); g.ellipse(cx, y, 30 + p * 140, 20 + p * 100, 0, 0, Math.PI * 2); g.fill(); }
    if (e.k === 'ting') { g.strokeStyle = `rgba(255,255,255,${1 - p})`; g.lineWidth = 3; g.beginPath(); g.arc(LEFT + e.x * CELL, y - 4, 6 + p * 10, 0, Math.PI * 2); g.stroke(); }
  }
  for (const c of R.coinsOnField) {
    const x = LEFT + c.x * CELL, y = c.row * CELL + CELL / 2 - 22 + Math.sin(clock * 5 + c.x) * 3;
    const coin = ART.coinSprite(), spin = 0.9 + 0.1 * Math.sin(clock * 3 + c.x);   // 빙글빙글 도는 코인
    if (RULES.coinAuto - c.t < 1.5) g.globalAlpha = 0.55 + 0.45 * Math.abs(Math.sin(clock * 10));
    g.drawImage(coin, x - 20 * (0.35 + 0.65 * spin), y - 20, 40 * (0.35 + 0.65 * spin), 40);
    g.globalAlpha = 1; label(g, c.amount, x, y + 22, 12, '#fff', '#8a5a00');
  }
  const boss = R.monsters.find(m => m.boss);
  if (boss) { bar(W_ / 2 - 150, 8, 300, boss.hp / boss.maxHp, '#c92a2a'); label(g, boss.type, W_ / 2, 26, 14, '#fff', '#24311f'); }
  if (drag && drag.moved && drag.p && drag.p.inside) { g.globalAlpha = 0.7; drawFriend(g, drag.name, drag.p.x, drag.p.y, RULES.spriteScale); g.globalAlpha = 1; }
  if (R.stage.dark) { g.fillStyle = '#0b1d3a40'; g.fillRect(0, 0, W_, H_); }
  ambient(dtReal);
  if (R.beatOn > 0) { g.fillStyle = `rgba(200,80,180,${0.12 + 0.08 * Math.sin(clock * 16)})`; g.fillRect(0, 0, W_, H_); }   // 큰북 박자 중
  if (tutorialBlocks()) { g.fillStyle = 'rgba(25,18,10,.32)'; g.fillRect(0, 0, W_, H_); }   // 멈춤: 들판을 살짝 어둡게
  else if (sel && !skillSel) label(g, '놓을 칸을 눌러요 · 같은 친구 위에 놓으면 합체', W_ / 2, H_ - 14, 15, '#fff', '#3d2b25');
  else if (retreatMode) label(g, '철수할 친구를 눌러요', W_ / 2, H_ - 14, 15, '#fff', '#3d2b25');
  else if (skillSel === 'flour') label(g, '필살기를 쓸 친구를 눌러요', W_ / 2, H_ - 14, 15, '#fff', '#3d2b25');
  if (marchT > 0) {   // 대행진 경고: 가장자리가 붉게 (초당 2번, 깜빡임 제한 안쪽)
    marchT -= dtReal; const a = 0.25 + 0.2 * Math.sin(clock * 12.5);
    const gr = g.createRadialGradient(W_ / 2, H_ / 2, H_ * 0.35, W_ / 2, H_ / 2, W_ * 0.6);
    gr.addColorStop(0, 'rgba(220,40,30,0)'); gr.addColorStop(1, `rgba(220,40,30,${a})`); g.fillStyle = gr; g.fillRect(0, 0, W_, H_);
  }
  if (R.hearts === 1 && !R.over) { g.strokeStyle = `rgba(240,62,62,${0.35 + 0.2 * Math.sin(clock * 6)})`; g.lineWidth = 10; g.strokeRect(5, 5, W_ - 10, H_ - 10); }   // 하트 1개: 위기
}

// 하트 그림
function heart(x, y, full) {
  g.save(); g.translate(x, y); g.beginPath(); g.moveTo(0, 6);
  g.bezierCurveTo(-12, -3, -7, -13, 0, -6); g.bezierCurveTo(7, -13, 12, -3, 0, 6);
  g.fillStyle = full ? '#f03e3e' : '#ffffff88'; g.fill(); g.strokeStyle = '#3d2b25'; g.lineWidth = 2; g.stroke();
  if (full) { g.fillStyle = '#fff9'; g.beginPath(); g.ellipse(-4, -5, 2.5, 1.5, -0.6, 0, Math.PI * 2); g.fill(); }
  g.restore();
}
// 떠다니는 꽃가루, 밤에는 반딧불이 (꾸밈용 난수라 판에는 영향 없음)
let motes = [];
function ambient(dt) {
  const night = R.stage.dark, want = night ? 18 : 10;
  while (motes.length < want) motes.push({ x: LEFT + Math.random() * (W_ - LEFT), y: Math.random() * H_, vx: (Math.random() - 0.5) * 8, vy: -4 - Math.random() * 6, ph: Math.random() * 6 });
  for (const m of motes) {
    m.x += m.vx * dt + Math.sin(clock + m.ph) * 0.2; m.y += m.vy * dt;
    if (m.y < -5) { m.y = H_ + 5; m.x = LEFT + Math.random() * (W_ - LEFT); }
    const a = night ? 0.4 + 0.6 * Math.abs(Math.sin(clock * 2 + m.ph)) : 0.5;
    circle(g, m.x, m.y, night ? 2.6 : 1.8, night ? `rgba(255,240,140,${a})` : `rgba(255,255,255,${a})`);
  }
}

let hudCoins = -1;
const buildCount = w => R.stage.waves[w].groups.reduce((a, g) => a + g[1], 0);
function hud() {
  if (R.coins !== hudCoins) { const el = $('coins').parentElement; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); hudCoins = R.coins; }
  $('coins').textContent = R.coins;
  const total = R.stage.waves.length, inWave = R.phase === 'wave' ? 1 - (R.queue.length + R.monsters.length) / Math.max(1, buildCount(R.wave)) : 0;
  $('waveFill').style.width = `${Math.min(100, (R.wave + Math.max(0, inWave)) / total * 100)}%`;
  $('hearts').innerHTML = `${R.hearts}<small>/${R.maxHearts}</small>`;
  $('waveTxt').innerHTML = `${R.wave + 1}<small>/${R.stage.waves.length}</small>`;
  const prep = R.phase === 'prep';
  $('call').disabled = !prep || tutorialBlocks();
  $('callTxt').textContent = prep ? `부르기 +${Math.ceil(R.prep) * RULES.callBonus}` : '진행 중';
  $('speedTxt').textContent = speed === 2 ? '2배속' : '1배속'; $('speed').setAttribute('aria-pressed', speed === 2);
  const next = R.stage.waves[R.wave].groups.map(([t, n]) => `${characterText(t)} ×${n}${MONSTERS[t].boss ? ' (가운데 줄!)' : ''}`).join(', ');
  $('previewTxt').textContent = prep ? `${Math.ceil(R.prep)}초 뒤 · ${next}` : `남은 몬스터 ${R.queue.length + R.monsters.length}`;
  for (const b of $('cards').querySelectorAll('.card[data-name]')) {
    const n = b.dataset.name, d = FRIENDS[n], cd = Math.max(0, R.cooldown[n] || 0);
    b.disabled = !canAfford(R, n); b.classList.toggle('sel', sel === n);
    b.classList.toggle('cooling', cd > 0); b.classList.toggle('poor', !(cd > 0) && R.coins < d.cost);
    b.querySelector('.cd').style.setProperty('--p', `${cd / d.cd * 360}deg`); b.querySelector('.sec').textContent = cd > 0 ? Math.ceil(cd) : '';
    const hint = (tut !== null && tutShown && TUTORIAL[tut] && TUTORIAL[tut].card === n) || (intro && intro.counter === n);
    b.classList.toggle('hint', !!hint);
  }
  $('retreat').classList.toggle('sel', retreatMode);
  if ($('flourBtn')) { $('flourN').textContent = R.flour; $('flourBtn').classList.toggle('sel', skillSel === 'flour'); $('flourBtn').classList.toggle('empty', !R.flour); }
  const coach = tutorialBlocks(); $('coach').hidden = !coach;   // 튜토리얼로 멈춘 이유를 보여 줘요
  for (const b of $('cards').querySelectorAll('.skill[data-key]')) {
    const k = b.dataset.key, bonus = k === 'can' && R.mathCanCharge;
    const cd = bonus ? 0 : R.skillCd[k], was = b.disabled;
    b.querySelector('.sk-label').textContent = bonus ? `${SKILLS[k].name} +1` : SKILLS[k].name;
    b.disabled = cd > 0; b.classList.toggle('sel', skillSel === k);
    b.querySelector('.cd').style.setProperty('--p', `${cd / SKILLS[k].cd * 360}deg`); b.querySelector('.sec').textContent = cd > 0 ? Math.ceil(cd) : '';
    if (was && !b.disabled) { b.classList.remove('ready'); void b.offsetWidth; b.classList.add('ready'); }   // 다시 쓸 수 있으면 통 튀어요
    const hint = tut !== null && tutShown && TUTORIAL[tut] && TUTORIAL[tut].skill === k; b.classList.toggle('hint', !!hint);
  }
}

// ---------- 루프: 고정 간격(1/60초) 시뮬레이션, 2배속은 게임 시계만 빠르게 ----------
function frame(now) {
  const dt = Math.min(0.25, (now - last) / 1000 || 0); last = now;
  if (bubbleT !== Infinity && bubbleT > 0 && (bubbleT -= dt) <= 0) { hush(); if (tut !== null && tutShown && TUTORIAL[tut]?.until.startsWith('time:')) { tut++; showTutorial(); } }
  if (R) {
    if (intro && (intro.t -= dt) <= 0) intro = null;
    if (hitStop > 0) hitStop -= dt;   // 보스 처치·내려찍기에서 아주 잠깐 멈춤 (실제 시간 기준)
    const running = !paused && !mathQuiz && !R.over && !intro && !tutorialBlocks() && hitStop <= 0 && !rotateNeeded.matches;
    if (running) {
      acc += dt * speed;
      while (acc >= TICK && !R.over && !mathQuiz) { step(R, TICK); acc -= TICK; for (const ev of R.events.splice(0)) onEvent(ev); }
    } else for (const ev of R.events.splice(0)) onEvent(ev);   // 멈춘 동안 놓기·줍기 이벤트
    trauma = Math.max(0, trauma - dt * 1.2); shakeT += dt;
    for (const e of fx) e.t -= dt;
    fx = fx.filter(e => e.t > 0);
    if ($('play').classList.contains('on')) { draw(dt); hud(); if (bubbleTarget) placeBubble(); }
  }
  const menu = !$('play').classList.contains('on');
  tcv.style.display = menu ? '' : 'none'; tcv.classList.toggle('dim', !$('title').classList.contains('on'));
  if (menu) { clock += dt; drawTitle(dt); }
  requestAnimationFrame(frame);
}
ART.ready.then(() => requestAnimationFrame(frame));

// ---------- 제목 화면: 들판에서 친구들이 몬스터를 막는 장면 ----------
const tcv = $('scene'), tg = tcv.getContext('2d');
function drawTitle(dt) {
  const w = tcv.clientWidth, h = tcv.clientHeight; if (!w) return;
  if (tcv.width !== Math.round(w * dpr)) { tcv.width = Math.round(w * dpr); tcv.height = Math.round(h * dpr); }
  const bg = ART.stageBackground(STAGES[0], W_, H_, LEFT, CELL, RULES.rows, RULES.cols), s = Math.max(w / W_, h / H_);
  tg.setTransform(dpr * s, 0, 0, dpr * s, (w - W_ * s) / 2 * dpr, (h - H_ * s) / 2 * dpr); tg.imageSmoothingEnabled = false;
  tg.drawImage(bg, 0, 0, W_, H_);
  const names = Object.keys(FRIENDS);
  names.forEach((n, i) => { const hop = Math.abs(Math.sin(clock * 3 + i)) * 10; drawFriend(tg, n, 120 + i * 62, 350 - hop - (i % 2) * 22, 0.85, 0, i); });
  ['꼬물이', '깡총이', '냄비뚜껑 꿀렁이', '파닥이'].forEach((t, i) => { const img = ART.monsterSprite(t, false), x = 700 + Math.sin(clock * 0.8 + i) * 30, y = 90 + i * 70 + Math.sin(clock * 4 + i) * 4; tg.drawImage(img, x - img.w / 2, y - img.h / 2, img.w, img.h); });
}

// ---------- 소리: 파일 없이 브라우저에서 만들어요 (기본 음량 50%) ----------
const audio = (() => {
  let ac, master, bgmTimer, lastPlay = {}, step16 = 0;
  const unlock = () => { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination); } if (ac.state === 'suspended') ac.resume(); };
  function tone(f, dur, type = 'sine', vol = 0.15, slide = 0, when = 0) {
    if (!ac) return;
    const t = ac.currentTime + when, o = ac.createOscillator(), gn = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + dur);
    gn.gain.setValueAtTime(vol, t); gn.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(gn).connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  const SFX = {
    place: () => tone(440, 0.09, 'triangle', 0.2, 220), nope: () => tone(160, 0.12, 'square', 0.08),
    shoot: () => tone(900, 0.05, 'triangle', 0.05, -300), swing: () => tone(300, 0.08, 'sawtooth', 0.06, -150),
    splash: () => tone(200, 0.25, 'sine', 0.12, -120), beam: () => tone(1200, 0.3, 'sawtooth', 0.08, -900),
    hit: () => tone(240, 0.04, 'square', 0.03), pop: () => { tone(700, 0.08, 'sine', 0.12, 400); tone(1100, 0.06, 'sine', 0.06, 0, 0.05); },
    bossPop: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, 'triangle', 0.15, 0, i * 0.08)),
    coin: () => { tone(988, 0.06, 'square', 0.05); tone(1319, 0.1, 'square', 0.05, 0, 0.05); },
    leak: () => tone(330, 0.35, 'sawtooth', 0.1, -200), thud: () => tone(90, 0.2, 'sine', 0.25, -40),
    ko: () => tone(600, 0.25, 'triangle', 0.08, -350), wave: () => { tone(523, 0.1, 'triangle', 0.1); tone(784, 0.15, 'triangle', 0.1, 0, 0.1); },
    win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.15, 0, i * 0.12)),
    lose: () => [392, 330, 262].forEach((f, i) => tone(f, 0.3, 'triangle', 0.12, 0, i * 0.2)),
  };
  // 실제 녹음 효과음 (Pixabay, AUDIO.md 참고). start/max(초)로 앞 무음·긴 꼬리를 자르고, t(dBFS)에 맞춰 음량을 정해요.
  // peak은 원본 파일에서 잰 최대 음량. 파일을 못 읽으면 위의 신스 소리로 대신해요.
  const FILES = {
    place: { f: ['place1', 'place2'], start: .03, max: .45, t: -6, peak: [-0.1, -0.7] },
    nope: { f: ['nope'], start: .03, max: .6, t: -8, peak: [-6.1] },
    shoot: { f: ['shoot1', 'shoot2'], start: .05, max: .5, t: -12, peak: [1.1, -3.9], jitter: true },
    swing: { f: ['swing1', 'swing2'], start: .04, max: .45, t: -9, peak: [-6, -12.3], jitter: true },
    splash: { f: ['splash1', 'splash2'], start: .04, max: .6, t: -7, peak: [-1.2, 0], jitter: true },
    beam: { f: ['beam'], start: .1, max: .8, t: -5, peak: [-0.9] },
    hit: { f: ['hit1', 'hit2'], start: .04, max: .3, t: -16, peak: [0.3, -1], jitter: true },
    pop: { f: ['pop1', 'pop2', 'pop3'], start: .1, max: .25, t: -8, peak: [-4, -3.4, -3.8], jitter: true },
    bossPop: { f: ['bossPop'], start: .45, max: .5, t: -1, peak: [-10.1] },
    coin: { f: ['coin1', 'coin2'], start: .02, max: .5, t: -11, peak: [-0.9, -8.8], jitter: true },
    leak: { f: ['leak'], start: .05, max: 1.3, t: -4, peak: [-3.9] },
    thud: { f: ['thud'], start: .1, max: .9, t: -3, peak: [0.1] },
    ko: { f: ['ko'], start: .02, max: .8, t: -8, peak: [-2.4] },
    wave: { f: ['wave'], start: .2, max: .4, t: -4, peak: [-10.5] },
    win: { f: ['win'], start: .05, max: 2.1, t: -3, peak: [-0.1] },
    lose: { f: ['lose'], start: .05, max: 2.5, t: -4, peak: [-6.9] },
    click: { f: ['click'], start: .2, max: .25, t: -8, peak: [-13.7] },
  };
  const els = {}, MASTER = 0.5, MAX_VOICES = 10;
  let voices = 0;
  for (const def of Object.values(FILES)) for (const f of def.f) {
    const el = new Audio(`audio/${f}.mp3`); el.preload = 'auto';
    el.addEventListener('error', () => el.failed = true);
    els[f] = el;
  }
  function playFile(name) {
    const def = FILES[name]; if (!def) return false;
    const i = Math.floor(Math.random() * def.f.length), base = els[def.f[i]];
    if (!base || base.failed || voices >= MAX_VOICES) return !!base && !base.failed;
    const a = base.cloneNode();
    a.volume = Math.min(1, 10 ** ((def.t - def.peak[i]) / 20)) * MASTER;   // 소리를 키울 수는 없어서 최대 1
    if (def.jitter) { a.preservesPitch = false; a.playbackRate = 0.93 + Math.random() * 0.14; }   // 반복해도 똑같이 들리지 않게
    a.currentTime = def.start;
    voices++;
    const stop = () => { if (a.stopped) return; a.stopped = true; a.pause(); voices--; };
    a.play().then(() => setTimeout(stop, def.max * 1000 / a.playbackRate)).catch(() => { stop(); SFX[name]?.(); });
    return true;
  }
  const sfx = name => {
    if (!save.sfx) return;
    const now = performance.now(); if (now - (lastPlay[name] || 0) < 45) return;   // 같은 소리가 겹쳐서 시끄러워지지 않게
    lastPlay[name] = now;
    if (!playFile(name) && ac) SFX[name]?.();
  };
  const MELODY = [523, 0, 659, 0, 784, 659, 587, 0, 523, 0, 440, 0, 392, 440, 523, 0];
  const bgmOn = () => {
    if (!save.bgm || bgmTimer || !ac) return;
    bgmTimer = setInterval(() => {
      if (paused || !R || R.over) return;
      const f = MELODY[step16++ % 16]; if (f) tone(f, 0.25, 'sine', 0.035);
      if (step16 % 4 === 1) tone(f ? f / 4 : 131, 0.3, 'triangle', 0.03);
    }, 260);
  };
  const bgmOff = () => { clearInterval(bgmTimer); bgmTimer = null; };
  return { unlock, sfx, bgmOn, bgmOff };
})();
renderToggles();
document.addEventListener('click', e => { if (e.target.closest('button') && !e.target.closest('.card[data-name]')) audio.sfx('click'); });

// ---------- 오류가 나도 멈추지 않게: 친절한 카드 + 다시 하기 (저장은 그대로) ----------
function crash(msg) {
  if ($('errorModal').classList.contains('on')) return;
  paused = true; $('errorText').textContent = String(msg).slice(0, 200);
  modal('errorModal', true);
}
addEventListener('error', e => crash(e.message));
addEventListener('unhandledrejection', e => crash(e.reason));
$('errRetry').onclick = () => { modal('errorModal', false); if (R) startRun(R.stage.id); else show('title'); };
$('errBoard').onclick = () => { modal('errorModal', false); paused = false; R = null; audio.bgmOff(); openBoard(); };
$('errCopy').onclick = () => navigator.clipboard?.writeText(`${$('errorText').textContent}\nstage=${R?.stage.id} wave=${R?.wave} seed=${R?.seed}`);
