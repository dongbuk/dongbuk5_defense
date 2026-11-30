// 찹쌀떡 토벌 — 모든 수치와 글은 이 파일 하나에 있어요. 밸런스는 여기만 고치면 돼요.
// 단위: 거리 = 칸, 속도 = 칸/초, 시간 = 초 (게임 시계 기준).
// 설정: 욕심쟁이 꿀렁이들이 간식 창고를 노려요. 찹쌀떡 친구들이 깡통 반장님의 지령을 받고 간식을 지켜요.
// 캐릭터 이름·대사·그림(look)은 모두 이 게임의 오리지널이에요.

const RULES = {
  rows: 5, cols: 9,
  startCoins: 150, hearts: 3,
  firstPrep: 10, prep: 4,
  coinAuto: 6, callBonus: 3, refund: 0.5, koCooldown: 5,
  easy: { hearts: 5, coins: 50 },
  suggestEasyAfterFails: 2,
  merge: { max: 3, step: 0.6 },   // 합체: Lv3까지, 레벨마다 +60%
  marchWarn: 3,                   // 대행진 몇 초 전에 경고할지
  spriteScale: 0.78,              // 캐릭터를 칸보다 작게 (그림과 판정이 같은 크기)
  flour: { chance: 0.06, max: 3, time: 4, fromStage: 6 },   // 찹쌀가루: 꿀렁이가 가끔 떨어뜨리고, 친구에게 주면 4초 필살기
  gold: { tiles: 4, power: 1.3 },  // 테마 2: 금화 칸 위 친구는 30% 강해요
  drum: { every: 20, time: 4, speed: 1.4 },   // 테마 4: 20초마다 4초 동안 몬스터가 빨라져요
};

// 반장님 기술 (코인 없음, 쿨다운만)
const SKILLS = {
  can:  { name: '깡통 굴리기', cd: 25, target: 'row',  dmg: 150, push: 0.6, speed: 6, stage: 1, hint: '줄을 골라요' },
  bait: { name: '간식 미끼',   cd: 30, target: 'cell', time: 4, reach: 2, stage: 2, hint: '칸을 골라요' },
};

const FRIENDS = {
  뽑뽑이: { role: '생산', cost: 50,  hp: 300,  cd: 6,  gen: { every: 8, first: 4, amount: 25 }, stage: 1,
             look: { body: '#fbf8f2', cheek: '#ffa8b8', hat: 'sprout', hatColor: '#8ccf6a', item: 'leaf', mouth: 'open' }, line: '잡초는 내 운명. 뽑으면 동전이 나와' },
  퐁퐁이: { role: '원거리', cost: 100, hp: 300,  cd: 6,  shoot: { dmg: 20, every: 1.2, air: true, speed: 7 }, stage: 1,
             look: { body: '#fbf8f2', cheek: '#ffa8b8', hat: 'cap', hatColor: '#ffcf3f', item: 'sling', mouth: 'wink' }, line: '퐁! 퐁! 콩알 배달 왔습니다' },
  휘두리:   { role: '근접', cost: 125, hp: 400,  cd: 8,  melee: { dmg: 60, every: 0.8, range: 1.5 }, pierce: true, stage: 1,
             look: { body: '#fbf8f2', cheek: '#ffa8b8', hat: 'band', hatColor: '#e8483b', item: 'stick', mouth: 'grin' }, line: '냄비뚜껑? 그거 그냥 모자 아니야?' },
  말랑이:   { role: '벽', cost: 50,  hp: 2000, cd: 20, stage: 1,
             look: { body: '#fbf8f2', cheek: '#ffa8b8', hat: 'beanie', hatColor: '#a98bd6', mouth: 'smile' }, line: '나 귀엽지? 그러니까 여기서 멈춰' },
  후루룩:     { role: '범위', cost: 175, hp: 300,  cd: 8,  splash: { dmg: 30, every: 2, radius: 1, flight: 0.55 }, stage: 2,
             look: { body: '#fbf8f2', cheek: '#ffa8b8', hat: 'kerchief', hatColor: '#f08c2a', item: 'bowl', mouth: 'open' }, line: '국물 한 사발 쏟으면 다 같이 뜨거워' },
  끈끈이:   { role: '감속', cost: 75,  hp: 300,  cd: 6,  shoot: { dmg: 10, every: 1.6, air: true, speed: 6, slow: { mult: 0.6, time: 2.4 } }, stage: 3,
             look: { body: '#fbf8f2', cheek: '#ffa8b8', hat: 'acorn', hatColor: '#9a6a3f', item: 'spoon', mouth: 'grin' }, line: '끈적끈적. 발 떼기 힘들걸?' },
  별똥이:     { role: '관통', cost: 325, hp: 300,  cd: 24, beam: { dmg: 300, every: 3.2 }, pierce: true, stage: 5,
             look: { body: '#fbf8f2', cheek: '#ffa8b8', hat: 'starcap', hatColor: '#4f7fd8', item: 'wand', mouth: 'smile' }, line: '소원 빌 시간 없어. 별똥 발사' },
  뻥튀기:   { role: '폭발', cost: 150, hp: 300, cd: 30, bomb: { delay: 1.2, dmg: 400, reach: 1.5, bossMult: 0.5 }, stage: 1,
             look: { body: '#f3dfb4', cheek: '#ffa8b8', speckle: true, mouth: 'open' }, line: '부풀... 부풀... 뻥이요!' },
  부메랑이: { role: '왕복', cost: 125, hp: 300, cd: 7, boom: { dmg: 20, every: 1.8, speed: 7 }, stage: 6,
             look: { body: '#fbf8f2', cheek: '#ffa8b8', hat: 'band', hatColor: '#2fa37a', item: 'boomerang', mouth: 'grin' }, line: '갔다가 돌아오면서 한 번 더' },
  양쪽이:   { role: '앞뒤', cost: 125, hp: 300, cd: 7, twin: { dmg: 20, every: 1.4, speed: 7 }, stage: 7,
             look: { body: '#fbf8f2', cheek: '#ffa8b8', hat: 'buns', hatColor: '#f59fb6', item: 'sling2', mouth: 'smile' }, line: '뒤에서 오는 것도 다 보여' },
  휘리릭:   { role: '바람', cost: 100, hp: 300, cd: 10, fan: { every: 6, push: 0.8 }, stage: 8,
             look: { body: '#fbf8f2', cheek: '#ffa8b8', hat: 'pinwheel', hatColor: '#5ec8e6', mouth: 'open' }, line: '날아다니는 건 바람에 실어 보내' },
  냠냠이:   { role: '한입', cost: 150, hp: 400, cd: 10, eat: { reach: 1.1, chew: 12, bossDmg: 300 }, stage: 11,
             look: { body: '#fbf8f2', cheek: '#ffa8b8', hat: 'bib', hatColor: '#ffd54a', mouth: 'big' }, line: '한 입에 쏙. 꼭꼭 씹는 중' },
  얼음떡:   { role: '얼리기', cost: 125, hp: 300, cd: 7, shoot: { dmg: 12, every: 1.6, air: true, speed: 6, freeze: 1.2 }, stage: 12,
             look: { body: '#fbf8f2', cheek: '#9fd3ff', hat: 'hood', hatColor: '#9fd8f5', item: 'icicle', mouth: 'smile' }, line: '차가운 떡 맛 좀 봐' },
  튕김이:   { role: '튕기기', cost: 100, hp: 500, cd: 12, spring: { push: 2.5, every: 7 }, stage: 13,
             look: { body: '#fbf8f2', cheek: '#ffa8b8', hat: 'helmet', hatColor: '#f08c2a', item: 'spring', mouth: 'grin' }, line: '뿅! 저 멀리 가 버려' },
  번쩍이:   { role: '번개', cost: 200, hp: 300, cd: 10, zap: { dmg: 40, chainDmg: 25, chain: 2, reach: 1.6, every: 2 }, stage: 16,
             look: { body: '#fbf8f2', cheek: '#ffa8b8', hat: 'bolt', hatColor: '#ffd54a', mouth: 'open' }, line: '찌릿찌릿, 옆 친구한테도 전해 줘' },
  화로떡:   { role: '불붙이기', cost: 175, hp: 300, cd: 10, torch: { mult: 2 }, stage: 17,
             look: { body: '#fbf8f2', cheek: '#ffa8b8', hat: 'pot', hatColor: '#c0392b', mouth: 'smile' }, line: '내 앞을 지나는 콩알은 따끈따끈' },
  깜짝떡:   { role: '지뢰', cost: 25, hp: 200, cd: 20, mine: { arm: 8, dmg: 500, reach: 1 }, stage: 18,
             look: { body: '#f3dfb4', cheek: '#ffa8b8', hat: 'sprout', hatColor: '#8ccf6a', mouth: 'smile', small: true }, line: '밟으면 깜짝 놀랄걸' }
};

const MONSTERS = {
  꼬물이:        { hp: 100, speed: 0.31, dps: 31, bounty: 10, r: 24, look: { body: '#7b5ea7', kind: 'slime' } },
  깡총이:        { hp: 60,  speed: 0.75, dps: 19, bounty: 8,  r: 20, look: { body: '#e0703a', kind: 'hopper' },
                   tip: '깡총이는 간식 냄새만 맡으면 뛰어와요', counter: '말랑이' },
  '냄비뚜껑 꿀렁이': { hp: 400, speed: 0.25, dps: 31, bounty: 20, r: 28, armor: 12, look: { body: '#6f7580', kind: 'lid' },
                   tip: '냄비뚜껑을 쓰고 와서 콩알이 튕겨 나가요', counter: '휘두리' },
  '꼬마 꼬물이 떼': { hp: 40,  speed: 0.375, dps: 12, bounty: 4, r: 15, look: { body: '#9a7fc6', kind: 'slime' },
                   tip: '꼬마들이 줄 서서 과자를 받으러 와요', counter: '후루룩' },
  파닥이:        { hp: 120, speed: 0.44, dps: 0, bounty: 12, r: 20, air: true, look: { body: '#3f6b78', kind: 'bat' },
                   tip: '날아서 친구들 머리 위로 지나가요. 휘두리의 칼은 안 닿아요', counter: '퐁퐁이' },
  '쌩쌩 수달':   { hp: 150, speed: 1.1, dps: 25, bounty: 14, r: 24, look: { body: '#7a5536', kind: 'otter' },
                   tip: '튀김 냄새를 맡고 미끄러지듯 달려와요', counter: '끈끈이' },
  '통통볼 꿀렁이': { hp: 150, speed: 0.42, dps: 25, bounty: 14, r: 22, jump: true, look: { body: '#e8832a', kind: 'ball' },
                   tip: '처음 만난 친구를 통! 하고 뛰어넘어요. 뒤에도 친구를 두세요', counter: '퐁퐁이' },
  '쟁반 꿀렁이':   { hp: 180, speed: 0.28, dps: 28, bounty: 18, r: 26, shield: 200, look: { body: '#5f7590', kind: 'tray' },
                   tip: '쟁반으로 콩알을 막아요. 국물이나 칼, 깡통으로 깨요', counter: '후루룩' },
  '재생 버섯':     { hp: 600, speed: 0.25, dps: 31, bounty: 30, r: 28, regen: 15, look: { body: '#8a6a58', kind: 'mushroom' },
                   tip: '맞아도 금방 다시 부풀어요. 한꺼번에 세게', counter: '별똥이' },
  '대왕 꿀렁이':   { hp: 4000, speed: 0.15, bounty: 100, r: 38, armor: 4, boss: true, row: 2, slam: { dmg: 200, every: 2.4 },
                   look: { body: '#5b3a29', kind: 'boss' }, tip: '창고 문을 통째로 먹으러 가운데 줄로 와요', counter: '말랑이' },
  '풀숲 대왕 꿀렁이': { hp: 5000, speed: 0.15, bounty: 100, r: 38, armor: 4, boss: true, row: 2, slam: { dmg: 200, every: 2.4 },
                   summon: { at: 0.5, type: '꼬마 꼬물이 떼', count: 6 }, look: { body: '#3f6b2f', kind: 'boss' },
                   tip: '배고프면 꼬마들을 불러 모아요', counter: '후루룩' },
  '강가 대왕 꿀렁이': { hp: 5500, speed: 0.22, bounty: 100, r: 38, armor: 4, boss: true, row: 2, slam: { dmg: 200, every: 2.4 },
                   look: { body: '#2f5d7c', kind: 'boss' }, tip: '수영 대회 1등이라 엄청 빨라요', counter: '끈끈이' },
  '밤의 대왕 꿀렁이': { hp: 6000, speed: 0.15, bounty: 100, r: 38, armor: 4, boss: true, row: 2, regen: 8, slam: { dmg: 200, every: 2.4 },
                   look: { body: '#2b2d42', kind: 'boss' }, tip: '밤참을 먹으면서 와서 계속 회복해요', counter: '휘두리' },
  '꿀렁이 대장':   { hp: 9000, speed: 0.15, bounty: 200, r: 44, armor: 4, boss: true, row: 2, slam: { dmg: 200, every: 2.4 },
                   summon: { at: 0.5, type: '꼬물이', perRow: 2, warn: 1, stop: 3 }, look: { body: '#4a1942', kind: 'king' },
                   tip: '마지막 보스. 반쯤 맞으면 빨개져서 부하들을 불러요', counter: '별똥이' },

  // ---- 테마 2: 모래 장터 ----
  '동전 도둑':     { hp: 120, speed: 0.55, dps: 15, bounty: 12, r: 22, steal: { every: 3, amount: 15 }, look: { body: '#c08a3e', kind: 'thief' },
                   tip: '살아 있는 동안 동전을 훔쳐 가요. 잡으면 돌려줘요', counter: '퐁퐁이' },
  '우산 꿀렁이':   { hp: 220, speed: 0.3, dps: 28, bounty: 18, r: 24, umbrella: true, look: { body: '#4f8a7a', kind: 'umbrella' },
                   tip: '우산으로 던지는 국물을 막아요. 콩알로 쏘세요', counter: '퐁퐁이' },
  '땅굴 꿀렁이':   { hp: 140, speed: 0.6, dps: 30, bounty: 16, r: 22, dig: 4.5, look: { body: '#8a6a3e', kind: 'digger' },
                   tip: '땅속으로 벽을 지나 들판 가운데에서 튀어나와요. 뒤쪽 친구들로 쏘세요', counter: '양쪽이' },
  '모래 대왕 꿀렁이': { hp: 6500, speed: 0.15, bounty: 120, r: 40, armor: 4, boss: true, row: 2, slam: { dmg: 200, every: 2.4 },
                   summon: { at: 0.5, type: '땅굴 꿀렁이', perRow: 1 }, look: { body: '#9a6a2a', kind: 'boss' },
                   tip: '반쯤 맞으면 땅굴 꿀렁이를 줄마다 불러요', counter: '양쪽이' },
  // ---- 테마 3: 얼음 계곡 ----
  '얼음 사냥꾼':   { hp: 220, speed: 0.3, dps: 25, bounty: 18, r: 24, frost: { every: 4, time: 3, reach: 4 }, look: { body: '#3f7fa8', kind: 'hunter' },
                   tip: '눈뭉치로 앞의 친구를 3초 동안 얼려요. 빨리 잡아요', counter: '번쩍이' },
  '얼음덩이 꿀렁이': { hp: 160, speed: 0.22, dps: 25, bounty: 20, r: 24, block: 320, look: { body: '#5a8fb0', kind: 'icepush' },
                   tip: '얼음덩이를 밀고 와서 모든 공격을 먼저 받아요. 깡통이나 뻥튀기가 좋아요', counter: '휘두리' },
  '눈사람 꿀렁이': { hp: 260, speed: 0.28, dps: 25, bounty: 14, r: 26, split: { type: '꼬마 눈덩이', count: 3 }, look: { body: '#dfe9f2', kind: 'snowman' },
                   tip: '쓰러지면 꼬마 눈덩이 셋으로 나뉘어요', counter: '후루룩' },
  '꼬마 눈덩이':   { hp: 45, speed: 0.55, dps: 12, bounty: 3, r: 14, look: { body: '#e8f0f7', kind: 'snowball' } },
  '얼음 대왕 꿀렁이': { hp: 7500, speed: 0.15, bounty: 120, r: 40, armor: 4, boss: true, row: 2, slam: { dmg: 200, every: 2.4 },
                   rowFreeze: { every: 8, time: 3 }, look: { body: '#2f6f9a', kind: 'boss' },
                   tip: '8초마다 자기 줄 친구들을 모두 얼려요', counter: '번쩍이' },
  // ---- 테마 4: 밤 축제 ----
  '춤꾼 꿀렁이':   { hp: 240, speed: 0.4, dps: 25, bounty: 18, r: 24, dance: { at: 7, type: '백댄서', count: 4 }, look: { body: '#c0479a', kind: 'dancer' },
                   tip: '들판 가운데에 오면 백댄서 넷을 불러요', counter: '후루룩' },
  '백댄서':        { hp: 90, speed: 0.4, dps: 20, bounty: 6, r: 18, look: { body: '#d47ab4', kind: 'slime' } },
  '마술사 꿀렁이': { hp: 260, speed: 0.28, dps: 20, bounty: 22, r: 24, hex: { every: 6, time: 5, reach: 3 }, look: { body: '#5b3f9a', kind: 'wizard' },
                   tip: '앞의 친구를 5초 동안 떡으로 바꿔 멈춰 놓아요', counter: '번쩍이' },
  '북치기 꿀렁이': { hp: 300, speed: 0.25, dps: 20, bounty: 24, r: 26, drum: 1.3, look: { body: '#a8452f', kind: 'drummer' },
                   tip: '살아 있는 동안 모든 꿀렁이가 30% 빨라져요. 먼저 잡아요', counter: '별똥이' },
  '거대 꿀렁이':   { hp: 1600, speed: 0.18, bounty: 60, r: 36, armor: 6, leak: 2, slam: { dmg: 999, every: 2.2 },
                   toss: { at: 0.5, type: '꼬마 꼬물이 떼', ahead: 3.5 }, look: { body: '#4f4a6a', kind: 'giant' },
                   tip: '친구를 한 번에 눌러요. 반쯤 맞으면 꼬마를 앞쪽으로 던져요', counter: '깜짝떡' },
  '꿀렁이 황제':   { hp: 12000, speed: 0.15, bounty: 300, r: 46, armor: 6, boss: true, row: 2, slam: { dmg: 300, every: 2.4 },
                   summon: { at: 0.5, type: '백댄서', perRow: 2, warn: 1, stop: 3 }, rowFreeze: { every: 10, time: 3 }, drum: 1.15,
                   look: { body: '#3a1f5c', kind: 'king' }, tip: '마지막 황제. 줄을 얼리고, 북을 치고, 반쯤 맞으면 부하를 불러요', counter: '별똥이' },
};

// 웨이브: [몬스터, 마리 수, 간격(초)] 그룹을 차례로 내보내요.
const W = (bonus, ...groups) => ({ bonus, groups });
const M = (bonus, ...groups) => ({ bonus, groups, march: true });   // 대행진: 경고 뒤에 크게 몰려와요
const STAGES = [
  { id: 1, hp: 1.7, name: '집 앞 들판', ground: ['#c4e6a6', '#b5db92'], house: '#f2c38b',
    letter: '풀 뽑기 일을 하던 치이카와가 낯선 발소리를 들었어. 하치와레와 함께 집 앞을 지켜 보자. 첫 토벌은 천천히 해도 괜찮아. — 토벌 갑옷씨',
    waves: [
      W(50, ['꼬물이', 2, 4.4]),
      W(60, ['꼬물이', 5, 2.4]),
      W(80, ['꼬물이', 6, 2], ['깡총이', 3, 1.4]),
      M(100, ['꼬물이', 16, 0.5], ['깡총이', 4, 0.6]),
      W(100, ['꼬물이', 7, 1.5], ['냄비뚜껑 꿀렁이', 3, 2]),
      W(100, ['꼬물이', 12, 0.9], ['깡총이', 6, 0.7]),
      W(100, ['꼬물이', 14, 0.7], ['냄비뚜껑 꿀렁이', 5, 1.4]),
      M(0, ['꼬물이', 26, 0.4], ['냄비뚜껑 꿀렁이', 4, 1], ['대왕 꿀렁이', 1, 0]),
    ] },
  { id: 2, hp: 2.4, startCoins: 200, name: '풀숲', ground: ['#9fd08a', '#8cc477'], house: '#e8b77d',
    letter: '풀숲 너머에서 작은 녀석들이 몰려와. 시사도 일을 마치고 도우러 왔어. 위에서 날아오는 거대한 새도 살펴봐. — 토벌 갑옷씨',
    waves: [
      W(50, ['꼬물이', 3, 3.5]),
      W(60, ['꼬물이', 5, 2], ['깡총이', 2, 1.5]),
      W(80, ['쟁반 꿀렁이', 2, 4], ['꼬물이', 4, 2]),
      M(100, ['꼬마 꼬물이 떼', 18, 0.25], ['꼬물이', 8, 0.6], ['파닥이', 2, 1]),
      W(100, ['쟁반 꿀렁이', 3, 2.5], ['파닥이', 3, 1.5], ['꼬물이', 6, 1.2]),
      W(100, ['꼬마 꼬물이 떼', 16, 0.25], ['냄비뚜껑 꿀렁이', 3, 2], ['쟁반 꿀렁이', 3, 2]),
      W(100, ['꼬물이', 14, 0.7], ['파닥이', 5, 1], ['쟁반 꿀렁이', 3, 2]),
      M(0, ['꼬물이', 20, 0.4], ['꼬마 꼬물이 떼', 14, 0.2], ['쟁반 꿀렁이', 3, 1], ['풀숲 대왕 꿀렁이', 1, 0]),
    ] },
  { id: 3, hp: 1.6, startCoins: 200, name: '강가', ground: ['#a8dcc0', '#93cfae'], house: '#e3b47f',
    letter: '강가에서 세이렌의 노래가 들려. 인어들이 함께 몰려오니 섬아저씨와 친구들의 힘을 모아 길을 지키자. — 토벌 갑옷씨',
    waves: [
      W(50, ['꼬물이', 3, 3.5]),
      W(60, ['꼬물이', 5, 2], ['통통볼 꿀렁이', 2, 3]),
      W(80, ['쌩쌩 수달', 3, 2.5], ['꼬물이', 4, 2]),
      M(100, ['꼬물이', 14, 0.5], ['통통볼 꿀렁이', 4, 0.8], ['깡총이', 5, 0.6]),
      W(100, ['쟁반 꿀렁이', 3, 2], ['쌩쌩 수달', 3, 1.5], ['통통볼 꿀렁이', 3, 1.5]),
      W(100, ['꼬마 꼬물이 떼', 16, 0.25], ['파닥이', 4, 1], ['통통볼 꿀렁이', 4, 1.2]),
      W(100, ['쌩쌩 수달', 5, 1], ['냄비뚜껑 꿀렁이', 4, 1.5], ['꼬물이', 10, 0.8]),
      M(0, ['꼬물이', 20, 0.4], ['통통볼 꿀렁이', 5, 0.8], ['쌩쌩 수달', 4, 0.8], ['밤의 대왕 꿀렁이', 1, 0]),
    ] },
  { id: 4, hp: 1.6, startCoins: 225, name: '밤의 숲', ground: ['#5f8a6e', '#547d62'], house: '#c99a66', dark: true,
    letter: '해가 지고 숲이 조용해졌어. 그런데 쓰러뜨린 줄 알았던 적이 다시 힘을 내고 있어. 랏코와 함께 침착하게 토벌하자. — 토벌 갑옷씨',
    waves: [
      W(50, ['꼬물이', 3, 3.5]),
      W(60, ['꼬물이', 6, 2], ['파닥이', 2, 2]),
      W(80, ['재생 버섯', 2, 3.5], ['쟁반 꿀렁이', 2, 3]),
      M(100, ['꼬물이', 14, 0.5], ['통통볼 꿀렁이', 4, 0.8], ['재생 버섯', 2, 2]),
      W(100, ['재생 버섯', 3, 2.5], ['쌩쌩 수달', 3, 1.5], ['깡총이', 4, 1]),
      W(100, ['꼬마 꼬물이 떼', 18, 0.25], ['쟁반 꿀렁이', 3, 2], ['냄비뚜껑 꿀렁이', 3, 2]),
      W(100, ['재생 버섯', 4, 2], ['파닥이', 5, 1], ['통통볼 꿀렁이', 4, 1]),
      M(0, ['꼬물이', 20, 0.4], ['재생 버섯', 3, 1.5], ['쟁반 꿀렁이', 3, 1], ['밤의 대왕 꿀렁이', 1, 0]),
    ] },
  { id: 5, hp: 1.6, startCoins: 250, name: '꿀렁이 소굴', ground: ['#b9a3c9', '#a991bd'], house: '#d9a877',
    letter: '오늘의 마지막 의뢰야. 인사를 원하는 몬스터가 길을 막고 있어. 랏코의 자동차까지 도착했으니, 함께 마무리하고 돌아가자. — 토벌 갑옷씨',
    waves: [
      W(50, ['꼬물이', 4, 3]),
      W(60, ['꼬물이', 6, 1.8], ['깡총이', 4, 1], ['통통볼 꿀렁이', 2, 2]),
      W(80, ['쟁반 꿀렁이', 3, 2], ['꼬마 꼬물이 떼', 12, 0.3], ['파닥이', 3, 1.5]),
      M(100, ['꼬물이', 16, 0.45], ['통통볼 꿀렁이', 5, 0.7], ['쌩쌩 수달', 4, 0.8]),
      W(100, ['재생 버섯', 3, 2], ['냄비뚜껑 꿀렁이', 4, 1.5], ['쟁반 꿀렁이', 3, 2]),
      W(100, ['꼬마 꼬물이 떼', 18, 0.25], ['파닥이', 5, 1], ['쌩쌩 수달', 4, 1]),
      W(100, ['꼬물이', 16, 0.6], ['재생 버섯', 3, 2], ['통통볼 꿀렁이', 4, 1], ['쟁반 꿀렁이', 3, 1.5]),
      M(0, ['꼬물이', 24, 0.35], ['통통볼 꿀렁이', 5, 0.7], ['쟁반 꿀렁이', 4, 1], ['꿀렁이 대장', 1, 0]),
    ] },
];


// ---------- 테마 2~4: 스테이지 6~20 (5개마다 테마가 바뀌어요) ----------
const THEMES = [
  { id: 1, name: '들판 마을', from: 1, rule: null },
  { id: 2, name: '모래 장터', from: 6, rule: 'gold', ruleText: '반짝이는 금화 칸 위의 친구는 30% 더 세요',
    ground: ['#ecd9a4', '#e2cc92'], house: '#d7a66a', pool: ['꼬물이', '깡총이', '쟁반 꿀렁이', '통통볼 꿀렁이', '동전 도둑', '우산 꿀렁이', '땅굴 꿀렁이'],
    boss: '모래 대왕 꿀렁이', names: ['모래 언덕', '낙타 시장', '오아시스', '선인장 길', '오데의 천막'],
    news: ['동전 도둑', '우산 꿀렁이', '땅굴 꿀렁이', null, null] },
  { id: 3, name: '얼음 계곡', from: 11, rule: 'ice', ruleText: '얼음 사냥꾼과 대왕이 친구를 얼려요. 얼어붙은 친구는 잠시 멈춰요',
    ground: ['#e3eef6', '#d4e4ef'], house: '#b9c9d8', pool: ['꼬물이', '냄비뚜껑 꿀렁이', '쌩쌩 수달', '파닥이', '얼음 사냥꾼', '얼음덩이 꿀렁이', '눈사람 꿀렁이'],
    boss: '얼음 대왕 꿀렁이', names: ['눈 쌓인 길', '고드름 다리', '얼음 호수', '눈보라 고개', '거대한 새의 동굴'],
    news: ['얼음 사냥꾼', '얼음덩이 꿀렁이', '눈사람 꿀렁이', null, null] },
  { id: 4, name: '밤 축제', from: 16, rule: 'drum', ruleText: '20초마다 큰북이 울리면 4초 동안 몬스터가 빨라져요',
    ground: ['#6c5a8a', '#615080'], house: '#c79a6a', dark: true, pool: ['꼬물이', '통통볼 꿀렁이', '재생 버섯', '쟁반 꿀렁이', '춤꾼 꿀렁이', '마술사 꿀렁이', '북치기 꿀렁이', '거대 꿀렁이'],
    boss: '꿀렁이 황제', names: ['등불 골목', '풍등 광장', '불꽃 무대', '퍼레이드 길', '마지막 토벌 무대'],
    news: ['춤꾼 꿀렁이', '마술사 꿀렁이', '북치기 꿀렁이', '거대 꿀렁이', null] },
];
const themeOf = id => [...THEMES].reverse().find(t => id >= t.from);

// 테마의 k번째(0~4) 스테이지 웨이브: 1·2 쉬움 → 3 새 꿀렁이 소개 → 4 대행진 → 5~7 섞기 → 8 대행진 + 보스
function themeWaves(t, k) {
  const known = t.pool.filter(m => !t.news.includes(m) || t.news.indexOf(m) <= k);
  const fresh = t.news[k] || known[known.length - 1];
  const heavy = ['거대 꿀렁이', '북치기 꿀렁이'];   // 무거운 꿀렁이는 뒤쪽 웨이브에만
  const tough = known.filter(m => m !== '꼬물이' && m !== '깡총이' && !heavy.includes(m));
  const late = known.filter(m => heavy.includes(m));
  const pick = i => tough[(i * 3 + k) % tough.length];
  const lateOr = i => late.length ? late[i % late.length] : pick(i);
  const n = 1 + k * 0.15;   // 테마 안에서 뒤로 갈수록 조금씩 많아져요
  const c = x => Math.max(1, Math.round(x * n));
  const boss = k === 4 ? t.boss : t.boss;
  return [
    W(50, ['꼬물이', c(3), 3.5]),
    W(60, ['꼬물이', c(5), 2], [pick(0), c(2), 2.5]),
    W(80, [fresh, heavy.includes(fresh) ? 1 : c(3), 2.5], ['꼬물이', c(4), 1.6]),
    M(100, ['꼬물이', c(14), 0.5], [pick(1), c(4), 0.8], [heavy.includes(fresh) ? pick(8) : fresh, c(3), 1]),
    W(100, [pick(2), c(3), 2], [fresh, heavy.includes(fresh) ? 1 : c(3), 1.6], ['깡총이', c(4), 1]),
    W(100, [pick(3), c(4), 1.5], [pick(4), c(3), 1.5], ['꼬물이', c(8), 0.8]),
    W(100, ['꼬물이', c(12), 0.7], [fresh, c(4), 1.2], [lateOr(0), late.length ? 1 : c(4), 1.2]),
    M(0, ['꼬물이', c(18), 0.4], [pick(6), c(4), 0.9], [fresh === '거대 꿀렁이' ? pick(7) : fresh, c(3), 1], [lateOr(1), 1, 1], [boss, 1, 0]),
  ];
}
const LETTERS = {
  "2": [
    "토벌 게시판에 모래 장터 의뢰가 붙었어. 보수를 챙겨 친구들을 부르고, 반짝이는 칸에서 힘을 모아 보자. — 토벌 갑옷씨",
    "장터 위로 검은 별똥별이 나타났어. 국물 공격을 막아 내는 상대야. 하치와레의 공격으로 빈틈을 찾아보자. — 토벌 갑옷씨",
    "발밑에서 바스락 소리가 나. 풍뎅이가 땅속을 지나 뒤쪽에 나타날 거야. 카니와 함께 앞뒤를 살펴봐. — 토벌 갑옷씨",
    "선인장 길에 몬스터들이 모였어. 친구들이 지치기 전에 찹쌀가루로 힘을 북돋아 주자. — 토벌 갑옷씨",
    "화가 난 오데가 천막에서 나왔어. 풍뎅이까지 부르기 전에 모두 자리를 잡자. 끝나면 장터에서 따뜻한 것을 먹자. — 토벌 갑옷씨"
  ],
  "3": [
    "눈 쌓인 길에서 세이렌과 마주쳤어. 친구들이 얼어붙을 수 있으니 인어들과 함께 다가오는 모습을 잘 살펴봐. — 토벌 갑옷씨",
    "오데가 커다란 얼음덩이를 밀고 와. 앞을 막은 얼음을 깨고, 친구들이 지나갈 길을 지키자. — 토벌 갑옷씨",
    "얼음 호수에 아노코가 나타났어. 쓰러진 자리에서 작은 데카츠요들이 나오니 시사도 준비해 줘. — 토벌 갑옷씨",
    "눈보라 때문에 앞이 잘 보이지 않아. 서로 가까이 서서 여러 줄로 다가오는 적을 막아 보자. — 토벌 갑옷씨",
    "동굴 입구에 거대한 새가 기다리고 있어. 한 줄의 친구들이 얼어붙어도 다른 줄에서 도울 수 있도록 준비하자. — 토벌 갑옷씨"
  ],
  "4": [
    "파자마 파티스의 공연을 보러 왔는데, 괴물화가 된 먼작귀가 나타났어. 친구들이 무사히 축제를 즐길 수 있게 도와주자. — 토벌 갑옷씨",
    "축제 광장에 세이렌이 인어들을 불러 모으고 있어. 친구를 잠시 움직이지 못하게 하니 라멘 갑옷씨와 힘을 합쳐 보자. — 토벌 갑옷씨",
    "인사 몬스터가 북소리에 맞춰 다가와. 이 녀석이 있으면 다른 적도 빨라져. 먼저 토벌하고 공연을 이어가자. — 토벌 갑옷씨",
    "화가 난 오데가 축제 길을 막았어. 자전거 폭탄을 미리 설치하고, 친구들이 다치지 않도록 거리를 살펴봐. — 토벌 갑옷씨",
    "마지막 의뢰의 상대는 의태형 풍뎅이야. 낯익은 모습에 방심하지 말고, 지금까지 만난 친구들과 끝까지 힘을 모으자. — 토벌 갑옷씨"
  ]
};
for (const t of THEMES.slice(1)) for (let k = 0; k < 5; k++) {
  const id = t.from + k;
  STAGES.push({ id, theme: t.id, hp: 1.6 + k * 0.1 + (t.id - 2) * 0.15, startCoins: 250, name: t.names[k], ground: t.ground, house: t.house, dark: !!t.dark,
    letter: LETTERS[t.id][k], waves: themeWaves(t, k) });
}
for (const st of STAGES) st.theme ??= 1;
// 봇으로 맞춘 몬스터 체력 배율 (손을 쓰는 봇 승률 약 75~90%)
const STAGE_HP = { 6: 2.8, 7: 2.8, 8: 2.8, 9: 2.8, 10: 2.8, 11: 2.8, 12: 2.8, 13: 2.4, 14: 2.8, 15: 2.8, 16: 2.4, 17: 2.8, 18: 2.8, 19: 1.7, 20: 1.4 };
for (const st of STAGES) if (STAGE_HP[st.id]) st.hp = STAGE_HP[st.id];

const TEAM_SIZE = 7;   // 데리고 갈 친구 수 (해금한 친구가 이보다 많으면 골라요)

// 튜토리얼: on이 있으면 그 사건이 일어날 때 나와요. until: place:이름 / skill:키 (해야 넘어감), time:초 (시간이 지나면 넘어감)
const TUTORIAL = [
  { say: '뽑뽑이를 놓아 봐. 풀 뽑기 일을 하면 보수를 받아', card: '뽑뽑이', until: 'place:뽑뽑이' },
  { say: '퐁퐁이를 놓아 봐. 같은 줄로 오는 몬스터를 함께 막아 줄 거야', card: '퐁퐁이', until: 'place:퐁퐁이' },
  { say: '돈주머니를 누르면 보수를 바로 받아. 조금 기다려도 자동으로 모여', until: 'time:4' },
  { on: 'waveStart:2', say: '깡통 굴리기를 누르고, 몬스터가 오는 줄을 눌러 봐', skill: 'can', until: 'skill:can' },
  { on: 'marchSoon:3', say: '큰 무리가 와! 몰린 곳에 뻥튀기를 놓으면 한 번에 뻥', card: '뻥튀기', until: 'time:5' },
  { on: 'waveStart:4', say: '같은 친구 위에 한 번 더 놓으면 합체해서 세져', card: '퐁퐁이', until: 'time:6' },
];

if (typeof module !== 'undefined') module.exports = { RULES, SKILLS, FRIENDS, MONSTERS, STAGES, THEMES, TEAM_SIZE, TUTORIAL };

const CHARACTER_NAMES = {"뽑뽑이": "치이카와", "퐁퐁이": "하치와레", "휘두리": "랏코", "말랑이": "쿠리만쥬", "후루룩": "시사", "끈끈이": "섬아저씨", "별똥이": "랏코의 자동차", "뻥튀기": "꿀맛맨", "부메랑이": "모몽가", "양쪽이": "카니", "휘리릭": "파자마 파티스", "냠냠이": "착한 풍뎅이", "얼음떡": "페러럴월드 하치와레", "튕김이": "포셰트 갑옷씨", "번쩍이": "라멘 갑옷씨", "화로떡": "토벌 갑옷씨", "깜짝떡": "자전거 폭탄", "꼬물이": "가끔씩 나타나는 녀석", "깡총이": "풍뎅이", "냄비뚜껑 꿀렁이": "종종 나타나는 녀석", "파닥이": "거대한 새", "쌩쌩 수달": "아노코", "통통볼 꿀렁이": "데카츠요", "쟁반 꿀렁이": "오데", "대왕 꿀렁이": "거대한 토벌", "풀숲 대왕 꿀렁이": "외계인", "강가 대왕 꿀렁이": "인어", "밤의 대왕 꿀렁이": "세이렌", "꿀렁이 대장": "인사를 원하는 몬스터", "동전 도둑": "몬스터가 된 먼작귀", "우산 꿀렁이": "검은 별똥별", "땅굴 꿀렁이": "풍뎅이", "모래 대왕 꿀렁이": "화가 난 오데", "얼음 사냥꾼": "세이렌", "얼음덩이 꿀렁이": "오데", "눈사람 꿀렁이": "아노코", "꼬마 눈덩이": "데카츠요", "얼음 대왕 꿀렁이": "거대한 새", "춤꾼 꿀렁이": "괴물화가 된 먼작귀", "백댄서": "세이렌", "마술사 꿀렁이": "세이렌", "북치기 꿀렁이": "인사 몬스터", "거대 꿀렁이": "화가 난 오데", "꿀렁이 황제": "의태형 풍뎅이"};
function characterText(text) {
 return String(text).replace(new RegExp(Object.keys(CHARACTER_NAMES).sort((a,b) => b.length-a.length).join('|'), 'g'), key => CHARACTER_NAMES[key]);
}
for (const [key, value] of Object.entries(FRIENDS)) value.name = CHARACTER_NAMES[key] || key;
for (const [key, value] of Object.entries(MONSTERS)) value.name = CHARACTER_NAMES[key] || key;
Object.assign(MONSTERS['강가 대왕 꿀렁이'], { boss: false, hp: 180, dps: 25, r: 22, bounty: 12 });
delete MONSTERS['강가 대왕 꿀렁이'].slam;
delete MONSTERS['강가 대왕 꿀렁이'].row;
for (const key of ['밤의 대왕 꿀렁이', '얼음 사냥꾼', '백댄서', '마술사 꿀렁이']) {
 Object.assign(MONSTERS[key], { boss: true, mermaids: { every: 6, count: 3 } });
}
Object.assign(MONSTERS['우산 꿀렁이'], { boss: true, hp: 2500, bounty: 80, r: 36 });
