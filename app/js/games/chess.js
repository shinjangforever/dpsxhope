// หมากรุกสากล: กติกาครบ (เข้าป้อม กินผ่าน เลื่อนขั้น รุก/รุกจน/อับ เสมอ 50 ตา/หมากไม่พอ) + คอมพิวเตอร์ 3 ระดับ
// กระดาน = อาร์เรย์ 64 ช่อง (0 = a8 ... 63 = h1) · ตัวใหญ่ = ขาว ตัวเล็ก = ดำ · '' = ว่าง
export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export function fromFEN(fen = START) {
  const [rows, turn, castle, ep, half, full] = fen.split(' ');
  const b = [];
  for (const ch of rows.replace(/\//g, '')) {
    if (/\d/.test(ch)) for (let i = 0; i < +ch; i++) b.push('');
    else b.push(ch);
  }
  return { b, turn, castle: castle === '-' ? '' : castle, ep: ep === '-' ? -1 : sq(ep), half: +half || 0, full: +full || 1, history: [] };
}

export const sq = (name) => (8 - +name[1]) * 8 + (name.charCodeAt(0) - 97);
export const name = (i) => String.fromCharCode(97 + (i % 8)) + (8 - Math.floor(i / 8));
const white = (p) => p && p === p.toUpperCase();
const side = (p) => (p ? (white(p) ? 'w' : 'b') : '');
const rc = (i) => [Math.floor(i / 8), i % 8];
const on = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;

const KN = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const KG = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]];

// ช่อง i ถูกฝ่าย by โจมตีอยู่ไหม
export function attacked(s, i, by) {
  const [r, c] = rc(i), b = s.b;
  const is = (rr, cc, kinds) => { if (!on(rr, cc)) return false; const p = b[rr * 8 + cc]; return p && side(p) === by && kinds.includes(p.toLowerCase()); };
  const dir = by === 'w' ? 1 : -1; // เบี้ยขาวอยู่แถวล่างกว่า (r มากกว่า) แล้วโจมตีขึ้น
  if (is(r + dir, c - 1, 'p') || is(r + dir, c + 1, 'p')) return true;
  if (KN.some(([dr, dc]) => is(r + dr, c + dc, 'n'))) return true;
  if (KG.some(([dr, dc]) => is(r + dr, c + dc, 'k'))) return true;
  for (const [ds, kinds] of [[DIAG, 'bq'], [ORTH, 'rq']]) {
    for (const [dr, dc] of ds) {
      let rr = r + dr, cc = c + dc;
      while (on(rr, cc)) {
        const p = b[rr * 8 + cc];
        if (p) { if (side(p) === by && kinds.includes(p.toLowerCase())) return true; break; }
        rr += dr; cc += dc;
      }
    }
  }
  return false;
}

export const kingSq = (s, color) => s.b.indexOf(color === 'w' ? 'K' : 'k');
export const inCheck = (s, color = s.turn) => attacked(s, kingSq(s, color), color === 'w' ? 'b' : 'w');

function pseudo(s) {
  const out = [], b = s.b, me = s.turn, foe = me === 'w' ? 'b' : 'w';
  const add = (f, t, extra = {}) => out.push({ from: f, to: t, piece: b[f], cap: b[t] || '', ...extra });
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (!p || side(p) !== me) continue;
    const [r, c] = rc(i), k = p.toLowerCase();
    if (k === 'p') {
      const d = me === 'w' ? -1 : 1, startRow = me === 'w' ? 6 : 1, lastRow = me === 'w' ? 0 : 7;
      const push = (t, extra) => { if (Math.floor(t / 8) === lastRow) for (const pr of 'qrbn') add(i, t, { ...extra, promo: me === 'w' ? pr.toUpperCase() : pr }); else add(i, t, extra); };
      const f1 = (r + d) * 8 + c;
      if (on(r + d, c) && !b[f1]) {
        push(f1);
        const f2 = (r + 2 * d) * 8 + c;
        if (r === startRow && !b[f2]) add(i, f2, { double: true });
      }
      for (const dc of [-1, 1]) {
        if (!on(r + d, c + dc)) continue;
        const t = (r + d) * 8 + c + dc;
        if (b[t] && side(b[t]) === foe) push(t);
        else if (t === s.ep) add(i, t, { ep: true, cap: me === 'w' ? 'p' : 'P' });
      }
    } else if (k === 'n' || k === 'k') {
      for (const [dr, dc] of k === 'n' ? KN : KG) {
        if (!on(r + dr, c + dc)) continue;
        const t = (r + dr) * 8 + c + dc;
        if (!b[t] || side(b[t]) === foe) add(i, t);
      }
      if (k === 'k') { // เข้าป้อม: ไม่ถูกรุกอยู่ ไม่เดินผ่านช่องที่ถูกโจมตี
        const home = me === 'w' ? 60 : 4, [K, Q] = me === 'w' ? ['K', 'Q'] : ['k', 'q'], rook = me === 'w' ? 'R' : 'r';
        if (i === home && !attacked(s, home, foe)) {
          if (s.castle.includes(K) && !b[home + 1] && !b[home + 2] && b[home + 3] === rook && !attacked(s, home + 1, foe) && !attacked(s, home + 2, foe)) add(i, home + 2, { castle: 'k' });
          if (s.castle.includes(Q) && !b[home - 1] && !b[home - 2] && !b[home - 3] && b[home - 4] === rook && !attacked(s, home - 1, foe) && !attacked(s, home - 2, foe)) add(i, home - 2, { castle: 'q' });
        }
      }
    } else {
      const ds = k === 'b' ? DIAG : k === 'r' ? ORTH : [...DIAG, ...ORTH];
      for (const [dr, dc] of ds) {
        let rr = r + dr, cc = c + dc;
        while (on(rr, cc)) {
          const t = rr * 8 + cc;
          if (b[t]) { if (side(b[t]) === foe) add(i, t); break; }
          add(i, t);
          rr += dr; cc += dc;
        }
      }
    }
  }
  return out;
}

// เดินหมาก (แก้ state ตรงๆ) · คืนข้อมูลไว้ถอยกลับ
export function make(s, m) {
  const b = s.b;
  const undo = { m, castle: s.castle, ep: s.ep, half: s.half, full: s.full };
  b[m.to] = m.promo || b[m.from];
  b[m.from] = '';
  if (m.ep) b[m.to + (s.turn === 'w' ? 8 : -8)] = '';
  if (m.castle) {
    const [rf, rt] = m.castle === 'k' ? [m.from + 3, m.from + 1] : [m.from - 4, m.from - 1];
    b[rt] = b[rf]; b[rf] = '';
  }
  const lose = (chars) => { s.castle = [...s.castle].filter((ch) => !chars.includes(ch)).join(''); };
  if (m.piece === 'K') lose('KQ');
  if (m.piece === 'k') lose('kq');
  for (const [corner, ch] of [[63, 'K'], [56, 'Q'], [7, 'k'], [0, 'q']]) if (m.from === corner || m.to === corner) lose(ch);
  s.ep = m.double ? (m.from + m.to) / 2 : -1;
  s.half = m.piece.toLowerCase() === 'p' || m.cap ? 0 : s.half + 1;
  if (s.turn === 'b') s.full++;
  s.turn = s.turn === 'w' ? 'b' : 'w';
  return undo;
}

export function unmake(s, u) {
  const { m } = u, b = s.b;
  s.turn = s.turn === 'w' ? 'b' : 'w';
  b[m.from] = m.piece;
  b[m.to] = m.ep ? '' : m.cap;
  if (m.ep) b[m.to + (s.turn === 'w' ? 8 : -8)] = m.cap;
  if (m.castle) {
    const [rf, rt] = m.castle === 'k' ? [m.from + 3, m.from + 1] : [m.from - 4, m.from - 1];
    b[rf] = b[rt]; b[rt] = '';
  }
  Object.assign(s, { castle: u.castle, ep: u.ep, half: u.half, full: u.full });
}

export function legal(s) {
  const me = s.turn;
  return pseudo(s).filter((m) => { const u = make(s, m); const ok = !inCheck(s, me); unmake(s, u); return ok; });
}

// ตำแหน่งซ้ำ: ใช้เฉพาะส่วนที่มีผลต่อกติกา
const key = (s) => s.b.map((p) => p || '.').join('') + s.turn + s.castle + s.ep;

function insufficient(s) {
  const left = s.b.filter((p) => p && p.toLowerCase() !== 'k');
  if (!left.length) return true;
  return left.length === 1 && 'bn'.includes(left[0].toLowerCase());
}

// สถานะเกม: playing | checkmate | stalemate | draw50 | repetition | material
export function status(s) {
  const moves = legal(s);
  if (!moves.length) return inCheck(s) ? 'checkmate' : 'stalemate';
  if (s.half >= 100) return 'draw50';
  if (insufficient(s)) return 'material';
  const k = key(s);
  if (s.history.filter((h) => h === k).length >= 2) return 'repetition';
  return 'playing';
}

// เดินจริงในเกม (เก็บประวัติไว้ตรวจเสมอซ้ำ)
export function play(s, m) { s.history.push(key(s)); make(s, m); }

// ชื่อหมากแบบย่อ (SAN อย่างง่าย) สำหรับแสดงประวัติ
export function san(s, m) {
  if (m.castle) return m.castle === 'k' ? 'O-O' : 'O-O-O';
  const k = m.piece.toUpperCase();
  let out = k === 'P' ? (m.cap ? name(m.from)[0] : '') : k;
  if (k !== 'P') {
    const twins = legal(s).filter((o) => o.to === m.to && o.piece === m.piece && o.from !== m.from);
    if (twins.length) out += twins.some((o) => o.from % 8 === m.from % 8) ? name(m.from)[1] : name(m.from)[0];
  }
  out += (m.cap ? 'x' : '') + name(m.to) + (m.promo ? '=' + m.promo.toUpperCase() : '');
  const u = make(s, m);
  const st = legal(s).length ? (inCheck(s) ? '+' : '') : inCheck(s) ? '#' : '';
  unmake(s, u);
  return out + st;
}

// ---------------------------------------------------------------- คอมพิวเตอร์
const VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
// ตารางตำแหน่งแบบเรียบง่าย (มุมมองขาว แถว 8 → 1)
const CENTER = [
  0, 0, 0, 0, 0, 0, 0, 0,
  0, 5, 5, 5, 5, 5, 5, 0,
  0, 5, 10, 12, 12, 10, 5, 0,
  0, 5, 12, 20, 20, 12, 5, 0,
  0, 5, 12, 20, 20, 12, 5, 0,
  0, 5, 10, 12, 12, 10, 5, 0,
  0, 5, 5, 5, 5, 5, 5, 0,
  0, 0, 0, 0, 0, 0, 0, 0,
];
function evaluate(s) {
  let score = 0;
  for (let i = 0; i < 64; i++) {
    const p = s.b[i];
    if (!p) continue;
    const k = p.toLowerCase(), w = white(p), row = Math.floor(i / 8);
    let v = VAL[k];
    if (k === 'n' || k === 'b') v += CENTER[i];
    if (k === 'p') v += (w ? 6 - row : row - 1) * 8 + CENTER[i] / 2; // เบี้ยเดินหน้า
    if (k === 'k') v += (w ? row === 7 : row === 0) ? 15 : -10; // ราชาอยู่หลังปลอดภัยกว่า
    score += w ? v : -v;
  }
  return s.turn === 'w' ? score : -score;
}

function search(s, depth, alpha, beta, stats) {
  stats.nodes++;
  const moves = legal(s);
  if (!moves.length) return inCheck(s) ? -100000 - depth : 0;
  if (depth === 0) return evaluate(s);
  moves.sort((a, b) => (b.cap ? VAL[b.cap.toLowerCase()] * 10 - VAL[b.piece.toLowerCase()] : 0) - (a.cap ? VAL[a.cap.toLowerCase()] * 10 - VAL[a.piece.toLowerCase()] : 0) + (b.promo ? 800 : 0) - (a.promo ? 800 : 0));
  for (const m of moves) {
    const u = make(s, m);
    const v = -search(s, depth - 1, -beta, -alpha, stats);
    unmake(s, u);
    if (v >= beta) return beta;
    if (v > alpha) alpha = v;
  }
  return alpha;
}

// ระดับ 1 = ง่าย (สุ่มบ้าง) · 2 = ปกติ · 3 = ยาก
export function bestMove(s, level = 2) {
  const moves = legal(s);
  if (!moves.length) return null;
  const depth = level >= 3 ? 3 : level === 2 ? 2 : 1;
  const stats = { nodes: 0 };
  let best = [], bestV = -Infinity;
  for (const m of moves) {
    const u = make(s, m);
    let v = -search(s, depth - 1, -Infinity, Infinity, stats);
    unmake(s, u);
    if (level === 1) v += Math.random() * 120; // ง่าย: ตัดสินใจพลาดได้
    if (v > bestV + 1) { bestV = v; best = [m]; } else if (Math.abs(v - bestV) <= 1) best.push(m);
  }
  return best[Math.floor(Math.random() * best.length)];
}
