// 한 번 그려서 캐시하고, 매 프레임은 drawImage만 해요(휴대폰에서도 가볍게).
const ART = (() => {
  const RES = 2, cache = new Map();
  const OUT = '#3d2b25';

  function mix(hex, to, amt) {
    const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16);
    const ch = s => Math.round(((a >> s) & 255) * (1 - amt) + ((b >> s) & 255) * amt);
    return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
  }
  const dark = (h, a = 0.18) => mix(h, '#2a1a3a', a), light = (h, a = 0.45) => mix(h, '#ffffff', a);

  function make(key, w, h, fn) {
    let c = cache.get(key);
    if (!c) {
      c = document.createElement('canvas'); c.width = w * RES; c.height = h * RES;
      const x = c.getContext('2d'); x.scale(RES, RES); x.translate(w / 2, h / 2); x.lineJoin = x.lineCap = 'round'; x.imageSmoothingEnabled = false;
      fn(x); c.w = w; c.h = h; cache.set(key, c); keyOf.set(c, key);
    }
    return c;
  }

  // ---------- 픽셀 그림 ----------
  // 1) 그림을 1/PIX 크기로 그리고 2) 반투명 가장자리를 잘라 내고 3) 색을 팔레트로 맞추고 4) 바깥에 1픽셀 외곽선을 둘러요.
  // 화면에는 이 작은 그림을 계단 그대로(스무딩 없이) 키워서 그려요.
  const PIX = 2;   // 픽셀 한 칸 = 화면 2px (3이면 더 거칠어요)
  const rgb = c => { if (c[0] === '#') { const n = parseInt(c.slice(1, 7), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; } return c.match(/\d+/g).slice(0, 3).map(Number); };
  const BASE_PAL = ['#3d2b25', '#2b2220', '#ffffff', '#fff3d6', '#f6ecd6', '#c0392b', '#e94f37', '#ffd54a', '#ffb703', '#e9a31b', '#6cc04a', '#4a7c2a',
    '#b07a43', '#7a4a24', '#8d6e63', '#5d2e1f', '#c9d1d9', '#6c757d', '#f1e9d8', '#e63946', '#ff9fb2', '#f4a27c', '#e5707e', '#a5d8ff', '#74c0fc'];
  let PAL = null;
  function palette() {
    if (PAL) return PAL;
    const cols = new Set(BASE_PAL);
    for (const d of [...Object.values(FRIENDS), ...Object.values(MONSTERS)]) {
      const b = d.look.body; cols.add(b); cols.add(dark(b)); cols.add(dark(b, 0.1)); cols.add(dark(b, 0.12)); cols.add(dark(b, 0.15)); cols.add(light(b)); cols.add(light(b, 0.3)); cols.add(light(b, 0.5));
      if (d.look.cheek) { cols.add(d.look.cheek); cols.add(light(d.look.cheek, 0.3)); }
    }
    return PAL = [...cols].map(rgb);
  }
  function makePixel(key, w, h, fn, { quantize = true, outline = true } = {}) {
    let c = cache.get(key);
    if (c) return c;
    const sw = Math.ceil(w / PIX), sh = Math.ceil(h / PIX);
    c = document.createElement('canvas'); c.width = sw; c.height = sh;
    const x = c.getContext('2d'); x.scale(1 / PIX, 1 / PIX); x.translate(w / 2, h / 2); x.lineJoin = x.lineCap = 'round';
    fn(x);
    const img = x.getImageData(0, 0, sw, sh), d = img.data, pal = quantize && palette(), solid = new Uint8Array(sw * sh);
    for (let i = 0; i < sw * sh; i++) {
      const o = i * 4;
      if (d[o + 3] < 110) { d[o + 3] = 0; continue; }
      solid[i] = 1; d[o + 3] = 255;
      if (!pal) continue;
      let best = pal[0], bd = 1e9;
      for (const p of pal) { const dd = (p[0] - d[o]) ** 2 + (p[1] - d[o + 1]) ** 2 + (p[2] - d[o + 2]) ** 2; if (dd < bd) { bd = dd; best = p; } }
      d[o] = best[0]; d[o + 1] = best[1]; d[o + 2] = best[2];
    }
    if (outline) {
      const [r, g, b] = rgb(OUT);
      for (let y = 0; y < sh; y++) for (let x0 = 0; x0 < sw; x0++) {
        const i = y * sw + x0; if (solid[i]) continue;
        const near = (x0 > 0 && solid[i - 1]) || (x0 < sw - 1 && solid[i + 1]) || (y > 0 && solid[i - sw]) || (y < sh - 1 && solid[i + sw]);
        if (near) { const o = i * 4; d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255; }
      }
    }
    x.putImageData(img, 0, 0);
    c.w = w; c.h = h; cache.set(key, c); keyOf.set(c, key);
    return c;
  }
  // 같은 모양을 한 색으로 칠한 판 (맞으면 흰색, 소환 경고는 빨강)
  const keyOf = new WeakMap();
  function tintOf(src, color) {
    const key = `${keyOf.get(src)}:${color}`;
    let c = cache.get(key);
    if (!c) {
      c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
      const x = c.getContext('2d'); x.drawImage(src, 0, 0);
      x.globalCompositeOperation = 'source-atop'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
      c.w = src.w; c.h = src.h; cache.set(key, c); keyOf.set(c, key);
    }
    return c;
  }

  // 몸통: 채우기 → 아래쪽 그늘 → 위쪽 반짝 → 외곽선
  function blob(x, path, body) {
    path(); x.fillStyle = body; x.fill();
    x.save(); path(); x.clip();
    x.fillStyle = dark(body); x.beginPath(); x.ellipse(8, 18, 40, 22, -0.2, 0, Math.PI * 2); x.fill();
    x.fillStyle = light(body, 0.5); x.beginPath(); x.ellipse(-11, -12, 7, 4, -0.5, 0, Math.PI * 2); x.fill();
    x.restore();
    path(); x.strokeStyle = OUT; x.lineWidth = 3; x.stroke();
  }
  function eyes(x, ex, ey, r, closed, look = 0) {
    for (const sx of [-1, 1]) {
      const cx = sx * ex;
      if (closed) { x.fillStyle = '#2b2220'; x.fillRect(cx - r, ey, r * 2, 3); continue; }   // 감은 눈: 짧은 가로줄
      x.fillStyle = '#2b2220'; x.beginPath(); x.ellipse(cx + look, ey, r, r * 1.15, 0, 0, Math.PI * 2); x.fill();   // 점 눈
    }
  }

  // ---------- 찹쌀떡 몸 (친구와 꿀렁이가 같은 몸을 써요: 같은 세계의 생물) ----------
  // w, h: 몸 반지름. feet: 발 그리기. 그늘·반짝·외곽선은 blob이 해요.
  function mochi(x, body, w = 27, h = 23, feet = true) {
    if (feet) for (const sx of [-1, 1]) { x.fillStyle = dark(body, 0.12); x.beginPath(); x.ellipse(sx * w * 0.42, h + 1, w * 0.28, 5, 0, 0, Math.PI * 2); x.fill(); x.strokeStyle = OUT; x.lineWidth = 2.5; x.stroke(); }
    blob(x, () => { x.beginPath(); x.moveTo(-w, h * 0.55); x.quadraticCurveTo(-w * 1.05, -h, 0, -h); x.quadraticCurveTo(w * 1.05, -h, w, h * 0.55); x.quadraticCurveTo(w * 0.55, h * 1.05, 0, h); x.quadraticCurveTo(-w * 0.55, h * 1.05, -w, h * 0.55); x.closePath(); }, body);
  }
  function blush(x, color, y = 6, dx = 16) {
    x.fillStyle = color; for (const sx of [-1, 1]) { x.beginPath(); x.ellipse(sx * dx, y, 5.5, 3.2, 0, 0, Math.PI * 2); x.fill(); }
    x.fillStyle = dark(color, 0.35); for (const sx of [-1, 1]) for (const k of [-3, 0, 3]) x.fillRect(sx * dx + k, y - 2, 1.5, 4);
  }

  // ---------- 친구: 하얀 찹쌀떡 + 친구마다 다른 색 모자 ----------
  const friendArt = {"뽑뽑이": "chiikawa_new", "퐁퐁이": "hachiware_new", "휘두리": "scarf-idle", "말랑이": "h21", "후루룩": "h32", "끈끈이": "islander", "별똥이": "rakko-car", "뻥튀기": "yogurt", "부메랑이": "h_momonga", "양쪽이": "kani", "휘리릭": "pj_green", "냠냠이": "h23", "얼음떡": "h36", "튕김이": "h24", "번쩍이": "armor_gold", "화로떡": "armor_bronze", "깜짝떡": "bike_chiikawa"};
  const monsterArt = {
    꼬물이: 'enemy-sheet-32',
    깡총이: 'enemy-sheet-13',
    '냄비뚜껑 꿀렁이': 'stag',
    '꼬마 꼬물이 떼': 'enemy-sheet-32',
    파닥이: 'enemy-sheet-24',
    '쌩쌩 수달': 'enemy-sheet-11',
    '통통볼 꿀렁이': 'enemy-sheet-31',
    '쟁반 꿀렁이': 'enemy-sheet-21',
    '재생 버섯': 'enemy-sheet-22',
    '대왕 꿀렁이': 'stag',
    '풀숲 대왕 꿀렁이': 'enemy-sheet-14',
    '강가 대왕 꿀렁이': 'mermaid',
    '밤의 대왕 꿀렁이': 'siren',
    '꿀렁이 대장': 'enemy-sheet-23',
    '동전 도둑': 'enemy-sheet-34',
    '우산 꿀렁이': 'enemy-sheet-22',
    '땅굴 꿀렁이': 'enemy-sheet-13',
    '모래 대왕 꿀렁이': 'enemy-sheet-33',
    '얼음 사냥꾼': 'siren',
    '얼음덩이 꿀렁이': 'enemy-sheet-21',
    '눈사람 꿀렁이': 'enemy-sheet-11',
    '꼬마 눈덩이': 'enemy-sheet-31',
    '얼음 대왕 꿀렁이': 'enemy-sheet-24',
    '춤꾼 꿀렁이': 'enemy-sheet-34',
    백댄서: 'siren',
    '마술사 꿀렁이': 'siren',
    '북치기 꿀렁이': 'enemy-sheet-23',
    '거대 꿀렁이': 'enemy-sheet-33',
    '꿀렁이 황제': 'enemy-beetle-emperor'
  };
  const images = new Map();
  const filenames = new Set([...Object.values(friendArt), ...Object.values(monsterArt), 'money-pouch', 'scarf-swing', 'dome-house', 'bike_hachiware', 'bike_usagi']);
  const ready = Promise.all([...filenames].map(file => new Promise(resolve => {
    const img = new Image();
    img.onload = () => { images.set(file, img); resolve(); };
    img.onerror = () => resolve();  // 파일이 없으면 기존 그림으로 플레이
    img.src = 'sprites/' + file + '.png';
  })));

  function picture(file, size, extent) {
    const img = images.get(file);
    if (!img) return null;
    return make('png:' + file + ':' + size + ':' + extent, size, size, x => {
      if (file === 'rakko-car') x.scale(-1, 1);
      const scale = extent / Math.max(img.naturalWidth, img.naturalHeight);
      const w = img.naturalWidth * scale, h = img.naturalHeight * scale;
      x.drawImage(img, -w / 2, extent / 2 - h, w, h);
    });
  }

  function friendSprite(name, closed, swinging = false, variant = 0) {
    if (name === '휘두리' && swinging && images.has('scarf-swing')) {
      return make('scarf-strike', 96, 96, x => {
        const pose = images.get('scarf-swing');
        const height = 68, width = height * pose.naturalWidth / pose.naturalHeight;
        // 발과 몸통의 위치는 대기 자세와 같고 칼만 앞으로 뻗어요.
        x.drawImage(pose, -32, -height / 2, width, height);
      });
    }
    const sprite = picture(name === '깜짝떡' ? ['bike_chiikawa', 'bike_hachiware', 'bike_usagi'][variant % 3] : friendArt[name], 96, 68);
    if (sprite) return sprite;
    const L = FRIENDS[name].look;
    return makePixel(`f:${name}:${closed}`, 96, 96, x => {
      x.translate(0, 8);
      if (L.small) { x.translate(0, 10); x.scale(0.7, 0.7); }   // 깜짝떡: 작게, 땅에 반쯤 숨어서
      mochi(x, L.body);
      if (L.speckle) { x.fillStyle = dark(L.body, 0.25); for (const [a, b] of [[-14, -8], [10, -12], [16, 6], [-18, 8], [2, 14], [-4, -16]]) x.fillRect(a, b, 3, 3); }   // 뻥튀기 점박이
      drawHat(x, L.hat, L.hatColor);
      eyes(x, 9, -1, 3.4, closed);
      blush(x, L.cheek);
      drawMouth(x, L.mouth || 'smile');
      drawItem(x, L.item);
    });
  }
  // 모자: 새싹 두건, 챙모자, 머리띠, 털모자, 요리사 두건, 도토리 모자, 별 고깔
  function drawHat(x, kind, c) {
    if (!kind) return;
    x.strokeStyle = OUT; x.lineWidth = 2.5; x.fillStyle = c;
    const cap = (h) => { x.beginPath(); x.moveTo(-22, -12); x.quadraticCurveTo(-20, -24 - h, 0, -25 - h); x.quadraticCurveTo(20, -24 - h, 22, -12); x.quadraticCurveTo(0, -17, -22, -12); x.closePath(); x.fill(); x.stroke(); };
    if (kind === 'sprout') { cap(2); x.fillStyle = '#6cc04a'; x.beginPath(); x.ellipse(-5, -33, 5, 8, -0.6, 0, Math.PI * 2); x.fill(); x.stroke(); x.beginPath(); x.ellipse(6, -33, 5, 8, 0.6, 0, Math.PI * 2); x.fill(); x.stroke(); }
    if (kind === 'cap') { cap(3); x.beginPath(); x.ellipse(16, -14, 13, 4, 0.1, 0, Math.PI * 2); x.fill(); x.stroke(); x.fillStyle = light(c, 0.4); x.beginPath(); x.arc(0, -27, 3, 0, Math.PI * 2); x.fill(); }
    if (kind === 'band') { x.beginPath(); x.roundRect(-25, -18, 50, 8, 3); x.fill(); x.stroke(); for (const d of [0, 1]) { x.beginPath(); x.moveTo(-24, -14); x.lineTo(-34, -8 - d * 8); x.lineTo(-30, -16 - d * 4); x.closePath(); x.fill(); x.stroke(); } }
    if (kind === 'beanie') { cap(6); x.fillStyle = light(c, 0.35); x.beginPath(); x.roundRect(-22, -17, 44, 6, 2); x.fill(); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.arc(0, -33, 5, 0, Math.PI * 2); x.fill(); x.stroke(); }
    if (kind === 'kerchief') { x.beginPath(); x.moveTo(-23, -12); x.quadraticCurveTo(0, -32, 23, -12); x.lineTo(30, -6); x.lineTo(20, -10); x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#fff'; for (const [a, b] of [[-8, -20], [4, -22], [12, -16]]) { x.beginPath(); x.arc(a, b, 2, 0, Math.PI * 2); x.fill(); } }
    if (kind === 'acorn') { cap(4); x.strokeStyle = dark(c, 0.3); x.lineWidth = 1.5; for (let k = -16; k <= 16; k += 6) { x.beginPath(); x.moveTo(k, -14); x.lineTo(k + 3, -24); x.stroke(); } x.strokeStyle = OUT; x.lineWidth = 3; x.beginPath(); x.moveTo(0, -27); x.lineTo(2, -33); x.stroke(); }
    if (kind === 'buns') for (const sx of [-1, 1]) { x.beginPath(); x.arc(sx * 13, -22, 7, 0, Math.PI * 2); x.fill(); x.stroke(); }   // 양쪽이: 양쪽 똥머리
    if (kind === 'pinwheel') { x.strokeStyle = OUT; x.beginPath(); x.moveTo(0, -20); x.lineTo(0, -30); x.stroke(); for (let q = 0; q < 4; q++) { x.save(); x.translate(0, -34); x.rotate(q * Math.PI / 2); x.fillStyle = q % 2 ? c : light(c, 0.5); x.beginPath(); x.moveTo(0, 0); x.lineTo(9, -3); x.lineTo(6, -9); x.closePath(); x.fill(); x.stroke(); x.restore(); } }
    if (kind === 'bib') { x.beginPath(); x.moveTo(-12, 10); x.quadraticCurveTo(0, 26, 12, 10); x.closePath(); x.fill(); x.stroke(); }   // 냠냠이: 턱받이
    if (kind === 'hood') { cap(7); for (const sx of [-1, 1]) { x.beginPath(); x.moveTo(sx * 22, -12); x.lineTo(sx * 26, 4); x.lineTo(sx * 19, 2); x.closePath(); x.fill(); x.stroke(); } }
    if (kind === 'helmet') { cap(5); x.fillStyle = light(c, 0.5); x.fillRect(-3, -28, 6, 12); }
    if (kind === 'bolt') { x.beginPath(); x.moveTo(-2, -42); x.lineTo(-10, -26); x.lineTo(-2, -26); x.lineTo(-6, -14); x.lineTo(8, -32); x.lineTo(0, -32); x.lineTo(4, -42); x.closePath(); x.fill(); x.stroke(); }
    if (kind === 'pot') { x.beginPath(); x.roundRect(-16, -30, 32, 14, 4); x.fill(); x.stroke(); x.fillStyle = '#ffb347'; x.beginPath(); x.moveTo(-6, -30); x.quadraticCurveTo(-2, -44, 0, -34); x.quadraticCurveTo(4, -46, 7, -30); x.closePath(); x.fill(); x.stroke(); }   // 화로떡: 머리에 작은 화로
    if (kind === 'starcap') { x.beginPath(); x.moveTo(-20, -13); x.quadraticCurveTo(-6, -40, 14, -42); x.quadraticCurveTo(8, -26, 20, -13); x.quadraticCurveTo(0, -18, -20, -13); x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#ffd54a'; x.beginPath(); for (let i2 = 0; i2 < 10; i2++) { const a = i2 * Math.PI / 5 - Math.PI / 2, r = i2 % 2 ? 3 : 6.5; x.lineTo(15 + Math.cos(a) * r, -43 + Math.sin(a) * r); } x.closePath(); x.fill(); x.stroke(); }
  }
  function drawMouth(x, kind) {
    x.strokeStyle = '#2b2220'; x.lineWidth = 2; x.fillStyle = '#e8596a';
    if (kind === 'open') { x.beginPath(); x.moveTo(-4.5, 5); x.quadraticCurveTo(0, 13, 4.5, 5); x.closePath(); x.fill(); x.stroke(); }
    else if (kind === 'grin') { x.beginPath(); x.moveTo(-5, 5); x.quadraticCurveTo(0, 11, 5, 5); x.closePath(); x.fillStyle = '#fff'; x.fill(); x.stroke(); }
    else if (kind === 'big') { x.fillStyle = '#c0392b'; x.beginPath(); x.ellipse(0, 9, 9, 6, 0, 0, Math.PI * 2); x.fill(); x.stroke(); x.fillStyle = '#ff8fa3'; x.beginPath(); x.ellipse(0, 12, 5, 2.5, 0, 0, Math.PI * 2); x.fill(); }   // 냠냠이: 큰 입
    else if (kind === 'wink') { x.beginPath(); x.moveTo(-3.5, 6); x.quadraticCurveTo(0, 9, 3.5, 6); x.stroke(); }
    else { x.beginPath(); x.moveTo(-4, 5); x.quadraticCurveTo(-2, 8, 0, 5.5); x.quadraticCurveTo(2, 8, 4, 5); x.stroke(); }
  }
  function drawItem(x, item) {
    x.strokeStyle = OUT; x.lineWidth = 2.5;
    switch (item) {
      case 'leaf':
        x.strokeStyle = '#4a7c2a'; x.beginPath(); x.moveTo(-24, 16); x.lineTo(-31, 2); x.stroke();
        x.fillStyle = '#6cc04a'; x.beginPath(); x.ellipse(-33, -3, 6, 10, -0.4, 0, Math.PI * 2); x.fill(); x.strokeStyle = OUT; x.stroke(); break;
      case 'sling':
        x.strokeStyle = '#7a4a24'; x.lineWidth = 4; x.beginPath(); x.moveTo(28, 20); x.lineTo(28, 7); x.lineTo(22, -4); x.moveTo(28, 7); x.lineTo(34, -4); x.stroke();
        x.strokeStyle = '#c0392b'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(22, -4); x.quadraticCurveTo(28, 6, 34, -4); x.stroke(); break;
      case 'stick':
        x.strokeStyle = OUT; x.lineWidth = 8; x.beginPath(); x.moveTo(21, 20); x.lineTo(36, -22); x.stroke(); x.strokeStyle = '#b07a43'; x.lineWidth = 5; x.stroke(); break;
      case 'bowl':
        x.fillStyle = '#e94f37'; x.beginPath(); x.arc(29, 11, 11, 0, Math.PI); x.closePath(); x.fill(); x.stroke();
        x.fillStyle = '#fff3d6'; x.fillRect(19, 9, 20, 3); break;
      case 'spoon':
        x.strokeStyle = '#8d6e63'; x.lineWidth = 3; x.beginPath(); x.moveTo(21, 18); x.lineTo(30, 3); x.stroke();
        x.fillStyle = '#5d2e1f'; x.beginPath(); x.ellipse(32, -1, 7, 5.5, 0, 0, Math.PI * 2); x.fill(); x.strokeStyle = OUT; x.lineWidth = 2; x.stroke(); break;
      case 'boomerang':
        x.fillStyle = '#c98a3e'; x.beginPath(); x.moveTo(20, 2); x.quadraticCurveTo(34, -6, 36, -18); x.lineTo(30, -16); x.quadraticCurveTo(28, -6, 22, -2); x.closePath(); x.fill(); x.stroke(); break;
      case 'sling2':
        for (const sx of [-1, 1]) { x.strokeStyle = '#7a4a24'; x.lineWidth = 3; x.beginPath(); x.moveTo(sx * 27, 18); x.lineTo(sx * 27, 6); x.lineTo(sx * 22, -3); x.moveTo(sx * 27, 6); x.lineTo(sx * 32, -3); x.stroke(); } break;
      case 'icicle':
        x.fillStyle = '#bfe7ff'; x.beginPath(); x.moveTo(24, -6); x.lineTo(34, -6); x.lineTo(29, 18); x.closePath(); x.fill(); x.stroke(); break;
      case 'spring':
        x.strokeStyle = '#8a8f98'; x.lineWidth = 3; x.beginPath(); for (let k = 0; k < 4; k++) { x.moveTo(-10, 26 + k * 2); x.lineTo(10, 27 + k * 2); } x.stroke(); break;
      case 'wand':
        x.strokeStyle = '#8a6d3b'; x.lineWidth = 3; x.beginPath(); x.moveTo(21, 14); x.lineTo(31, -2); x.stroke();
        x.fillStyle = '#ffd54a'; x.beginPath(); for (let i2 = 0; i2 < 10; i2++) { const a = i2 * Math.PI / 5 - Math.PI / 2, r = i2 % 2 ? 4 : 8.5; x.lineTo(33 + Math.cos(a) * r, -7 + Math.sin(a) * r); } x.closePath(); x.fill(); x.strokeStyle = OUT; x.lineWidth = 2; x.stroke(); break;
    }
  }

  // ---------- 꿀렁이: 같은 찹쌀떡 몸, 그런데 진한 색 + 짓궂은 눈썹 + 작은 송곳니 ----------
  function monsterSprite(type, closed) {
    const m = MONSTERS[type], L = m.look, r = m.r, size = Math.ceil(r * 4.4);
    const sprite = picture(monsterArt[type], size, Math.round(r * 2.45));
    if (sprite) return sprite;
    return makePixel(`m:${type}:${closed}`, size, size, x => {
      const body = L.body, k = L.kind, boss = k === 'boss' || k === 'king';
      x.save(); x.scale(r / 24, r / 24);   // 기준 크기 24로 그리고 키워요
      x.translate(0, 2);
      if (k === 'bat') for (const sx of [-1, 1]) { x.fillStyle = dark(body, 0.15); x.beginPath(); x.moveTo(sx * 16, -6); x.quadraticCurveTo(sx * 36, -26, sx * 44, -4); x.quadraticCurveTo(sx * 34, -6, sx * 30, 2); x.quadraticCurveTo(sx * 24, -4, sx * 16, 4); x.closePath(); x.fill(); x.strokeStyle = OUT; x.lineWidth = 3; x.stroke(); }
      if (k === 'otter') { x.strokeStyle = OUT; x.lineWidth = 9; x.beginPath(); x.moveTo(22, 12); x.quadraticCurveTo(36, 14, 42, 4); x.stroke(); x.strokeStyle = dark(body, 0.05); x.lineWidth = 6; x.stroke(); }
      if (boss) for (const sx of [-1, 1]) { x.fillStyle = '#f1e9d8'; x.beginPath(); x.moveTo(sx * 8, -20); x.quadraticCurveTo(sx * 22, -30, sx * 19, -42); x.quadraticCurveTo(sx * 14, -28, sx * 2, -22); x.closePath(); x.fill(); x.strokeStyle = OUT; x.lineWidth = 2.5; x.stroke(); }
      if (k === 'hopper') { x.strokeStyle = OUT; x.lineWidth = 3; for (const sx of [-1, 1]) { x.beginPath(); x.moveTo(sx * 8, 20); x.lineTo(sx * 5, 25); x.lineTo(sx * 10, 29); x.lineTo(sx * 6, 33); x.stroke(); } }
      mochi(x, body, k === 'otter' ? 26 : 24, k === 'otter' ? 18 : 21, k !== 'hopper' && k !== 'bat');
      if (k === 'ball') { x.save(); x.beginPath(); x.ellipse(0, 2, 23, 20, 0, 0, Math.PI * 2); x.clip(); x.fillStyle = '#fff3d6'; x.fillRect(-26, 2, 52, 5); x.fillRect(-26, 13, 52, 4); x.restore(); }
      if (k === 'slime') { x.strokeStyle = OUT; x.lineWidth = 2.5; x.beginPath(); x.moveTo(0, -21); x.quadraticCurveTo(4, -29, 2, -33); x.stroke(); x.fillStyle = light(body, 0.3); x.beginPath(); x.arc(2, -34, 3.5, 0, Math.PI * 2); x.fill(); x.stroke(); }
      if (k === 'lid') { x.fillStyle = '#c9d1d9'; x.beginPath(); x.ellipse(0, -19, 26, 7, -0.08, 0, Math.PI * 2); x.fill(); x.strokeStyle = OUT; x.lineWidth = 2.5; x.stroke(); x.fillStyle = '#6c757d'; x.beginPath(); x.roundRect(-5, -30, 10, 7, 3); x.fill(); x.stroke(); }
      if (k === 'mushroom') { x.fillStyle = '#e03131'; x.beginPath(); x.ellipse(0, -16, 28, 13, 0, Math.PI, 0); x.quadraticCurveTo(0, -12, -28, -16); x.fill(); x.strokeStyle = OUT; x.lineWidth = 2.5; x.stroke(); x.fillStyle = '#fff'; for (const [a, b, c] of [[-12, -22, 4], [6, -25, 5], [17, -18, 3]]) { x.beginPath(); x.arc(a, b, c, 0, Math.PI * 2); x.fill(); } }
      if (k === 'tray') { x.fillStyle = light(body, 0.4); x.beginPath(); x.ellipse(0, -22, 9, 3.5, 0, 0, Math.PI * 2); x.fill(); x.strokeStyle = OUT; x.lineWidth = 2.5; x.stroke(); }
      if (k === 'otter') for (const sx of [-1, 1]) { x.fillStyle = body; x.beginPath(); x.arc(sx * 13, -16, 5, 0, Math.PI * 2); x.fill(); x.strokeStyle = OUT; x.lineWidth = 2.5; x.stroke(); }
      if (k === 'thief') { x.fillStyle = '#2b2220'; x.fillRect(-22, -6, 44, 8); x.fillStyle = '#c9a227'; x.beginPath(); x.ellipse(20, 14, 8, 9, 0, 0, Math.PI * 2); x.fill(); x.strokeStyle = OUT; x.lineWidth = 2.5; x.stroke(); }   // 복면 + 동전 자루
      if (k === 'umbrella') { x.strokeStyle = OUT; x.lineWidth = 3; x.beginPath(); x.moveTo(-14, -4); x.lineTo(-14, -34); x.stroke(); x.fillStyle = '#e8483b'; x.beginPath(); x.arc(-14, -34, 18, Math.PI, 0); x.closePath(); x.fill(); x.lineWidth = 2.5; x.stroke(); }
      if (k === 'digger') { x.fillStyle = '#ffd54a'; x.beginPath(); x.ellipse(0, -18, 20, 8, 0, Math.PI, 0); x.fill(); x.strokeStyle = OUT; x.lineWidth = 2.5; x.stroke(); x.fillStyle = '#ffffff'; x.beginPath(); x.arc(0, -22, 3, 0, Math.PI * 2); x.fill(); }   // 광부 헬멧
      if (k === 'hunter') { x.fillStyle = '#e9f2f8'; x.beginPath(); x.arc(20, -2, 7, 0, Math.PI * 2); x.fill(); x.strokeStyle = OUT; x.lineWidth = 2.5; x.stroke(); x.fillStyle = '#7a5536'; x.beginPath(); x.ellipse(0, -19, 22, 7, 0, Math.PI, 0); x.fill(); x.stroke(); }   // 털모자 + 눈뭉치
      if (k === 'icepush') { x.fillStyle = 'rgba(190,230,255,.95)'; x.beginPath(); x.roundRect(-36, -14, 16, 32, 4); x.fill(); x.strokeStyle = OUT; x.lineWidth = 2.5; x.stroke(); }
      if (k === 'snowman' || k === 'snowball') { x.fillStyle = '#ff922b'; x.beginPath(); x.moveTo(-2, 3); x.lineTo(-10, 5); x.lineTo(-2, 6); x.closePath(); x.fill(); if (k === 'snowman') { x.fillStyle = '#2b2220'; x.fillRect(-10, -30, 20, 10); x.fillRect(-14, -21, 28, 3); } }
      if (k === 'dancer') { x.fillStyle = '#ffd54a'; for (const [a, b] of [[-14, -18], [12, -16], [0, -24]]) { x.beginPath(); x.arc(a, b, 2.5, 0, Math.PI * 2); x.fill(); } x.strokeStyle = OUT; x.lineWidth = 2.5; x.beginPath(); x.moveTo(-26, 0); x.lineTo(-34, -12); x.moveTo(26, 0); x.lineTo(34, -12); x.stroke(); }
      if (k === 'wizard') { x.fillStyle = '#3a2a70'; x.beginPath(); x.moveTo(-18, -16); x.lineTo(4, -48); x.lineTo(18, -16); x.closePath(); x.fill(); x.strokeStyle = OUT; x.lineWidth = 2.5; x.stroke(); x.fillStyle = '#ffd54a'; x.beginPath(); x.arc(2, -30, 3, 0, Math.PI * 2); x.fill(); }
      if (k === 'drummer') { x.fillStyle = '#c0392b'; x.beginPath(); x.ellipse(-22, 8, 9, 12, 0, 0, Math.PI * 2); x.fill(); x.strokeStyle = OUT; x.lineWidth = 2.5; x.stroke(); x.fillStyle = '#fff3d6'; x.beginPath(); x.ellipse(-22, 8, 5, 8, 0, 0, Math.PI * 2); x.fill(); }
      if (k === 'giant') { x.strokeStyle = OUT; x.lineWidth = 3; for (const sx of [-1, 1]) { x.fillStyle = dark(body, 0.15); x.beginPath(); x.arc(sx * 26, 6, 8, 0, Math.PI * 2); x.fill(); x.stroke(); } x.fillStyle = '#9aa0a8'; x.fillRect(-12, -26, 24, 6); }   // 큰 주먹 + 머리띠
      if (k === 'king') { x.fillStyle = '#ffd54a'; x.beginPath(); x.moveTo(-13, -20); x.lineTo(-14, -33); x.lineTo(-6, -27); x.lineTo(0, -37); x.lineTo(6, -27); x.lineTo(14, -33); x.lineTo(13, -20); x.closePath(); x.fill(); x.strokeStyle = OUT; x.lineWidth = 2.5; x.stroke(); }
      // 짓궂은 얼굴: 점 눈 + 기울어진 눈썹 + 송곳니 하나
      eyes(x, 8, 0, boss ? 3 : 3.2, closed);
      x.strokeStyle = '#2b2220'; x.lineWidth = 2.5; for (const sx of [-1, 1]) { x.beginPath(); x.moveTo(sx * 12, -7); x.lineTo(sx * 4, -4); x.stroke(); }
      x.lineWidth = 2; x.beginPath(); x.moveTo(-5, 8); x.quadraticCurveTo(0, 5, 5, 8); x.stroke();
      x.fillStyle = '#fff'; x.beginPath(); x.moveTo(2, 6.5); x.lineTo(4.5, 6.8); x.lineTo(3.4, 10); x.closePath(); x.fill(); x.lineWidth = 1.2; x.stroke();
      blush(x, '#c46a8a', 7, 15);
      x.restore();
    });
  }

  // ---------- 배경 ----------
  function rand(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
  function stageBackground(st, W, H, LEFT, CELL, rows, cols) {
    const terrain = makePixel(`bg:${st.id}`, W, H, x => {
      x.translate(-W / 2, -H / 2);
      const rnd = rand(st.id * 97 + 13), [g1, g2] = st.ground;
      x.fillStyle = g2; x.fillRect(0, 0, W, H);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        x.fillStyle = (r + c) % 2 ? g2 : g1;
        x.beginPath(); x.roundRect(LEFT + c * CELL + 2, r * CELL + 2, CELL - 4, CELL - 4, 10); x.fill();
      }
      // 풀 무늬와 꽃, 돌
      for (let i = 0; i < 160; i++) {
        const px = LEFT + rnd() * (W - LEFT), py = rnd() * H;
        x.strokeStyle = dark(g2, 0.25); x.lineWidth = 1.5; x.beginPath();
        x.moveTo(px, py); x.lineTo(px - 2, py - 6); x.moveTo(px + 3, py); x.lineTo(px + 4, py - 7); x.stroke();
      }
      const flower = st.id === 4 ? ['#a5d8ff', '#e9ecef'] : st.id === 5 ? ['#ffd8a8', '#e599f7'] : ['#fff', '#ffe066', '#ffc9de'];
      for (let i = 0; i < 26; i++) {
        const px = LEFT + 6 + rnd() * (W - LEFT - 12), py = 6 + rnd() * (H - 12), col = flower[i % flower.length];
        x.fillStyle = col; for (let p = 0; p < 5; p++) { const a = p * 1.256; x.beginPath(); x.arc(px + Math.cos(a) * 3, py + Math.sin(a) * 3, 2.4, 0, Math.PI * 2); x.fill(); }
        x.fillStyle = '#f4a261'; x.beginPath(); x.arc(px, py, 1.8, 0, Math.PI * 2); x.fill();
      }
      if (st.id === 3) {   // 강가: 오른쪽 끝 물가
        const wx = LEFT + cols * CELL; x.fillStyle = '#74c0fc'; x.fillRect(wx, 0, W - wx, H);
        x.strokeStyle = '#d0ebff'; x.lineWidth = 2; for (let y = 10; y < H; y += 26) { x.beginPath(); x.moveTo(wx + 6, y); x.quadraticCurveTo(wx + 14, y - 5, wx + 22, y); x.stroke(); }
      }
      if (st.id === 5) {   // 둥지: 바위
        for (let i = 0; i < 9; i++) { const px = LEFT + cols * CELL + 10 + rnd() * 20, py = rnd() * H; x.fillStyle = '#8d7b9a'; x.beginPath(); x.ellipse(px, py, 12, 8, 0, 0, Math.PI * 2); x.fill(); x.strokeStyle = OUT; x.lineWidth = 2; x.stroke(); }
      }
      // 줄 구분 그림자
      x.fillStyle = 'rgba(0,0,0,.05)'; for (let r = 1; r < rows; r++) x.fillRect(LEFT, r * CELL - 2, W - LEFT, 4);
      // 왼쪽 집터
      x.fillStyle = mix(st.house, '#ffffff', 0.2); x.fillRect(0, 0, LEFT, H);
      x.fillStyle = dark(st.house, 0.1); x.fillRect(LEFT - 6, 0, 6, H);
      if (images.has('dome-house')) return;
      const hy = H / 2;
      x.fillStyle = '#fff4e0'; x.beginPath(); x.roundRect(6, hy - 4, LEFT - 16, 70, 8); x.fill(); x.strokeStyle = OUT; x.lineWidth = 2.5; x.stroke();
      x.fillStyle = '#e76f51'; x.beginPath(); x.ellipse(LEFT / 2 - 5, hy - 4, LEFT / 2 + 4, 30, 0, Math.PI, 0); x.closePath(); x.fill(); x.stroke();
      x.fillStyle = '#fff'; for (const [cx, cy] of [[14, hy - 18], [34, hy - 24], [26, hy - 10]]) { x.beginPath(); x.arc(cx, cy, 4, 0, Math.PI * 2); x.fill(); }
      x.fillStyle = '#a0522d'; x.beginPath(); x.roundRect(LEFT / 2 - 12, hy + 30, 14, 36, [7, 7, 0, 0]); x.fill(); x.stroke();
      x.fillStyle = '#ffd54a'; x.beginPath(); x.arc(LEFT / 2 - 3, hy + 48, 1.8, 0, Math.PI * 2); x.fill();
    }, { quantize: false, outline: false });
    return make(`stage:${st.id}`, W, H, x => {
      x.translate(-W / 2, -H / 2);
      x.drawImage(terrain, 0, 0, W, H);
      const house = images.get('dome-house');
      if (house) {
        const width = LEFT - 8, height = width * house.naturalHeight / house.naturalWidth;
        x.drawImage(house, 4, (H - height) / 2, width, height);
      }
    });
  }

  const coinSprite = () => picture('money-pouch', 40, 40) || makePixel('coin', 40, 40, x => {
    x.fillStyle = '#b77b00'; x.beginPath(); x.arc(1, 2, 15, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#ffd54a'; x.beginPath(); x.arc(0, 0, 15, 0, Math.PI * 2); x.fill(); x.strokeStyle = '#8a5a00'; x.lineWidth = 2.5; x.stroke();
    x.strokeStyle = '#ffe9a0'; x.lineWidth = 2; x.beginPath(); x.arc(0, 0, 10, Math.PI * 1.1, Math.PI * 1.7); x.stroke();
    x.fillStyle = '#fff'; x.beginPath(); x.ellipse(-6, -7, 3, 1.6, -0.6, 0, Math.PI * 2); x.fill();
  });

  // 쟁반 (앞에 드는 둥근 판), 깡통, 간식 미끼
  const traySprite = () => makePixel('tray', 40, 60, x => {
    x.fillStyle = '#d0d7de'; x.beginPath(); x.ellipse(0, 0, 9, 24, 0, 0, Math.PI * 2); x.fill(); x.strokeStyle = OUT; x.lineWidth = 3; x.stroke();
    x.fillStyle = '#f1f3f5'; x.beginPath(); x.ellipse(-2, -8, 3, 9, 0, 0, Math.PI * 2); x.fill();
  });
  const canSprite = () => makePixel('can', 48, 48, x => {
    x.fillStyle = '#adb5bd'; x.beginPath(); x.arc(0, 0, 16, 0, Math.PI * 2); x.fill(); x.strokeStyle = OUT; x.lineWidth = 3; x.stroke();
    x.fillStyle = '#e03131'; x.beginPath(); x.arc(0, 0, 10, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#fff'; x.fillRect(-8, -2, 16, 4); x.fillRect(-2, -8, 4, 16);
  });
  const baitSprite = () => makePixel('bait', 44, 36, x => {
    x.fillStyle = '#fff8ef'; x.beginPath(); x.ellipse(0, 4, 16, 11, 0, 0, Math.PI * 2); x.fill(); x.strokeStyle = OUT; x.lineWidth = 3; x.stroke();
    x.fillStyle = '#f4a6b8'; x.beginPath(); x.ellipse(0, -6, 7, 4, 0, 0, Math.PI * 2); x.fill(); x.lineWidth = 2; x.stroke();
  });
  // 날아가는 것: 콩알(퐁퐁이), 팥앙금(끈끈이), 국물 방울(후루룩)
  const flourSprite = () => makePixel('flour', 32, 32, x => {   // 찹쌀가루 자루
    x.fillStyle = '#f3ead8'; x.beginPath(); x.moveTo(-10, -6); x.quadraticCurveTo(-12, 12, 0, 12); x.quadraticCurveTo(12, 12, 10, -6); x.closePath(); x.fill(); x.strokeStyle = OUT; x.lineWidth = 2.5; x.stroke();
    x.fillStyle = '#c98a3e'; x.fillRect(-7, -10, 14, 4); x.fillStyle = '#e8596a'; x.beginPath(); x.arc(0, 3, 3, 0, Math.PI * 2); x.fill();
  });
  const pelletSprite = kind => makePixel(`pel:${kind}`, 24, 24, x => {
    if (kind === 'fire') { x.fillStyle = '#ff6b2c'; x.beginPath(); x.ellipse(0, 0, 9, 7, 0, 0, Math.PI * 2); x.fill(); x.fillStyle = '#ffd54a'; x.beginPath(); x.arc(-2, -1, 3.5, 0, Math.PI * 2); x.fill(); return; }
    if (kind === 'ice') { x.fillStyle = '#bfe7ff'; x.beginPath(); x.moveTo(0, -8); x.lineTo(8, 0); x.lineTo(0, 8); x.lineTo(-8, 0); x.closePath(); x.fill(); x.fillStyle = '#fff'; x.fillRect(-2, -3, 3, 3); return; }
    if (kind === 'boom') { x.fillStyle = '#c98a3e'; x.beginPath(); x.moveTo(-9, 4); x.quadraticCurveTo(0, -12, 9, 4); x.lineTo(5, 6); x.quadraticCurveTo(0, -4, -5, 6); x.closePath(); x.fill(); return; }
    if (kind === 'sticky') { x.fillStyle = '#6b3a24'; x.beginPath(); x.ellipse(0, 0, 8, 6.5, 0, 0, Math.PI * 2); x.fill(); x.fillStyle = '#a0603a'; x.beginPath(); x.arc(-2.5, -2, 2.5, 0, Math.PI * 2); x.fill(); }
    else if (kind === 'soup') { x.fillStyle = '#f08c00'; x.beginPath(); x.moveTo(0, -9); x.quadraticCurveTo(8, 2, 0, 8); x.quadraticCurveTo(-8, 2, 0, -9); x.fill(); x.fillStyle = '#ffe8cc'; x.beginPath(); x.arc(-2, 1, 2.2, 0, Math.PI * 2); x.fill(); }
    else { x.fillStyle = '#e8c27a'; x.beginPath(); x.ellipse(0, 0, 8, 6.5, 0, 0, Math.PI * 2); x.fill(); x.fillStyle = '#fff3d6'; x.beginPath(); x.arc(-2.5, -2, 2.4, 0, Math.PI * 2); x.fill(); }
  });
  const badgeSprite = lv => makePixel(`badge:${lv}`, 24, 24, x => {   // 합체 표시: 별(Lv2), 왕관(Lv3)
    x.fillStyle = '#ffd54a'; x.strokeStyle = OUT; x.lineWidth = 2.5;
    if (lv >= 3) { x.beginPath(); x.moveTo(-9, 6); x.lineTo(-10, -5); x.lineTo(-4, 0); x.lineTo(0, -8); x.lineTo(4, 0); x.lineTo(10, -5); x.lineTo(9, 6); x.closePath(); x.fill(); x.stroke(); }
    else { x.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 4 : 9; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.fill(); x.stroke(); }
  });
  return { flourSprite, badgeSprite, ready, friendSprite, monsterSprite, tintOf, stageBackground, coinSprite, traySprite, canSprite, baitSprite, pelletSprite, mix, dark, light };
})();
