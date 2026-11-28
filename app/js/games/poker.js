// โป๊กเกอร์ Texas Hold'em (ชิปเล่นๆ ไม่มีเงินจริง) · ไม่มีข้อความบนจอในไฟล์นี้ (UI แปลเอง)
// ไพ่ = เลข 0..51 · แต้ม = (c >> 2) + 2 (2..14 = A) · ดอก = c & 3 (0 ♠ 1 ♥ 2 ♦ 3 ♣)
export const rank = (c) => (c >> 2) + 2;
export const suit = (c) => c & 3;
export const RANKS = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A', 10: '10' };
export const label = (c) => (RANKS[rank(c)] || String(rank(c))) + '♠♥♦♣'[suit(c)];

export function shuffle(rand = Math.random) {
  const d = [...Array(52).keys()];
  for (let i = 51; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}

// ---------------------------------------------------------------- จัดอันดับมือ
// คืน [หมวด, คะแนน] หมวด 0 ไพ่สูง ... 8 สเตรทฟลัช
export const CATS = ['high', 'pair', 'twopair', 'trips', 'straight', 'flush', 'fullhouse', 'quads', 'straightflush'];
function eval5(cs) {
  const rs = cs.map(rank).sort((a, b) => b - a);
  const flush = cs.every((c) => suit(c) === suit(cs[0]));
  const uniq = [...new Set(rs)];
  let top = 0;
  if (uniq.length === 5) {
    if (rs[0] - rs[4] === 4) top = rs[0];
    else if (rs[0] === 14 && rs[1] === 5) top = 5; // A-2-3-4-5
  }
  const cnt = {};
  for (const r of rs) cnt[r] = (cnt[r] || 0) + 1;
  const groups = Object.entries(cnt).map(([r, n]) => [n, +r]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  const order = groups.map((g) => g[1]);
  let cat;
  if (top && flush) cat = 8;
  else if (groups[0][0] === 4) cat = 7;
  else if (groups[0][0] === 3 && groups[1][0] === 2) cat = 6;
  else if (flush) cat = 5;
  else if (top) cat = 4;
  else if (groups[0][0] === 3) cat = 3;
  else if (groups[0][0] === 2 && groups[1][0] === 2) cat = 2;
  else if (groups[0][0] === 2) cat = 1;
  else cat = 0;
  const kick = cat === 8 || cat === 4 ? [top] : cat === 5 || cat === 0 ? rs : order;
  let score = cat;
  for (let i = 0; i < 5; i++) score = score * 15 + (kick[i] || 0);
  return [cat, score];
}

// มือที่ดีที่สุด 5 ใบจาก 5–7 ใบ
export function best(cards) {
  let top = [-1, -1, null];
  const n = cards.length, skip = n - 5;
  const pick = (from, chosen) => {
    if (chosen.length === 5) { const v = eval5(chosen); if (v[1] > top[1]) top = [v[0], v[1], chosen]; return; }
    if (n - from < 5 - chosen.length) return;
    pick(from + 1, [...chosen, cards[from]]);
    if (from - chosen.length < skip) pick(from + 1, chosen);
  };
  pick(0, []);
  return top;
}

// โอกาสชนะโดยประมาณ (Monte Carlo) ของไพ่ในมือ hole กับไพ่กลาง board เทียบคู่แข่ง opp คน
export function equity(hole, board, opp, sims = 220, rand = Math.random) {
  const used = new Set([...hole, ...board]);
  const rest = [...Array(52).keys()].filter((c) => !used.has(c));
  let win = 0;
  for (let s = 0; s < sims; s++) {
    for (let i = rest.length - 1; i > rest.length - 1 - (5 - board.length + opp * 2) && i > 0; i--) {
      const j = Math.floor(rand() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]];
    }
    let k = rest.length - 1;
    const full = [...board];
    while (full.length < 5) full.push(rest[k--]);
    const mine = best([...hole, ...full])[1];
    let beat = 0, tie = 0;
    for (let o = 0; o < opp; o++) {
      const v = best([rest[k--], rest[k--], ...full])[1];
      if (v > mine) { beat = 1; break; }
      if (v === mine) tie++;
    }
    if (!beat) win += 1 / (tie + 1);
  }
  return win / sims;
}

// ---------------------------------------------------------------- โต๊ะ
// players: [{ name, bot }] · ผู้เล่นคนแรกคือเรา
export function newTable(players, { chips = 1000, sb = 10, bb = 20 } = {}) {
  return {
    players: players.map((p) => ({ ...p, chips, bet: 0, total: 0, folded: false, allin: false, acted: false, cards: [], out: false })),
    dealer: -1, sb, bb, board: [], deck: [], street: 'idle', turn: -1, currentBet: 0, minRaise: bb, hand: 0, result: null, log: [],
  };
}

const live = (T) => T.players.filter((p) => !p.out && !p.folded);
const canAct = (p) => !p.out && !p.folded && !p.allin;
function next(T, i, ok = canAct) {
  const n = T.players.length;
  for (let k = 1; k <= n; k++) { const j = (i + k) % n; if (ok(T.players[j])) return j; }
  return -1;
}
export const pot = (T) => T.players.reduce((s, p) => s + p.total, 0);

function put(T, i, amt) {
  const p = T.players[i];
  amt = Math.min(amt, p.chips);
  p.chips -= amt; p.bet += amt; p.total += amt;
  if (p.chips === 0) p.allin = true;
  return amt;
}

export function gameOver(T) { return T.players[0].chips <= 0 || T.players.filter((p) => p.chips > 0).length < 2; }

export function startHand(T, rand = Math.random) {
  for (const p of T.players) Object.assign(p, { bet: 0, total: 0, folded: false, allin: false, acted: false, cards: [], out: p.chips <= 0 });
  if (T.players.filter((p) => !p.out).length < 2) return false;
  T.hand++;
  T.dealer = next(T, T.dealer, (p) => !p.out);
  T.deck = shuffle(rand); T.board = []; T.result = null; T.log = [];
  const inHand = T.players.filter((p) => !p.out).length;
  const sbI = inHand === 2 ? T.dealer : next(T, T.dealer, (p) => !p.out);
  const bbI = next(T, sbI, (p) => !p.out);
  for (let r = 0; r < 2; r++) for (let k = 1; k <= T.players.length; k++) {
    const p = T.players[(T.dealer + k) % T.players.length];
    if (!p.out) p.cards.push(T.deck.pop());
  }
  put(T, sbI, T.sb); put(T, bbI, T.bb);
  T.log.push({ who: sbI, act: 'sb', amt: T.players[sbI].bet }, { who: bbI, act: 'bb', amt: T.players[bbI].bet });
  T.currentBet = T.bb; T.minRaise = T.bb; T.street = 'pre';
  T.sbI = sbI; T.bbI = bbI;
  T.turn = next(T, bbI);
  if (T.turn === -1 || roundDone(T)) advance(T);
  return true;
}

// สิ่งที่ผู้เล่นตาปัจจุบันทำได้
export function options(T) {
  const p = T.players[T.turn];
  if (!p) return null;
  const toCall = Math.min(T.currentBet - p.bet, p.chips);
  const minTo = Math.min(T.currentBet + T.minRaise, p.bet + p.chips);
  const maxTo = p.bet + p.chips;
  const others = T.players.some((q, i) => i !== T.turn && canAct(q));
  return { toCall, check: toCall === 0, minTo, maxTo, raise: maxTo > T.currentBet && others };
}

function roundDone(T) {
  return T.players.every((p) => !canAct(p) || (p.acted && p.bet === T.currentBet));
}

// ทำตาเดิน: {type: 'fold'|'check'|'call'|'raise', to}
export function act(T, a) {
  if (T.street === 'idle' || T.street === 'done' || T.turn < 0) return false;
  const i = T.turn, p = T.players[i], o = options(T);
  if (a.type === 'check' && !o.check) a = { type: 'call' };
  if (a.type === 'fold' && o.check) a = { type: 'check' };
  if (a.type === 'fold') p.folded = true;
  else if (a.type === 'call' || a.type === 'check') put(T, i, o.toCall);
  else if (a.type === 'raise') {
    if (!o.raise) return act(T, { type: 'call' });
    const to = Math.max(o.minTo, Math.min(o.maxTo, Math.round(a.to || o.minTo)));
    const raiseBy = to - T.currentBet;
    put(T, i, to - p.bet);
    if (p.bet > T.currentBet) {
      if (raiseBy >= T.minRaise) T.minRaise = raiseBy;
      T.currentBet = p.bet;
      for (const q of T.players) if (q !== p) q.acted = false; // ทุกคนต้องตอบยอดใหม่
    }
  }
  p.acted = true;
  T.log.push({ who: i, act: a.type === 'call' && o.toCall === 0 ? 'check' : a.type, amt: p.bet, allin: p.allin });
  if (live(T).length === 1) return finish(T);
  if (roundDone(T)) advance(T);
  else T.turn = next(T, i);
  return true;
}

function advance(T) {
  for (;;) {
    for (const p of T.players) { p.bet = 0; p.acted = false; }
    T.currentBet = 0; T.minRaise = T.bb;
    if (T.street === 'river') return finish(T);
    T.deck.pop(); // เผาไพ่
    if (T.street === 'pre') { T.board.push(T.deck.pop(), T.deck.pop(), T.deck.pop()); T.street = 'flop'; }
    else if (T.street === 'flop') { T.board.push(T.deck.pop()); T.street = 'turn'; }
    else { T.board.push(T.deck.pop()); T.street = 'river'; }
    const actors = T.players.filter(canAct).length;
    if (actors >= 2) { T.turn = next(T, T.dealer); return; }
    // เหลือคนเดินได้ไม่ถึง 2 → เปิดไพ่ที่เหลือจนจบ
  }
}

function finish(T) {
  T.turn = -1;
  const alive = live(T);
  const wins = T.players.map(() => 0);
  const hands = T.players.map((p) => (!p.folded && !p.out && T.board.length === 5 ? best([...p.cards, ...T.board]) : null));
  if (alive.length === 1) {
    wins[T.players.indexOf(alive[0])] = pot(T);
  } else {
    // แบ่งกองตามยอดที่แต่ละคนลง (side pot)
    const levels = [...new Set(alive.map((p) => p.total))].sort((a, b) => a - b);
    levels[levels.length - 1] = Infinity;
    let prev = 0;
    for (const lv of levels) {
      const part = T.players.reduce((s, p) => s + Math.max(0, Math.min(p.total, lv) - prev), 0);
      if (part > 0) {
        const elig = T.players.map((p, i) => i).filter((i) => !T.players[i].folded && !T.players[i].out && T.players[i].total > prev);
        const topScore = Math.max(...elig.map((i) => hands[i][1]));
        const winners = elig.filter((i) => hands[i][1] === topScore);
        const share = Math.floor(part / winners.length);
        let rem = part - share * winners.length;
        // เศษให้คนที่นั่งถัดจากเจ้ามือก่อน
        const order = winners.sort((a, b) => ((a - T.dealer - 1 + 99) % T.players.length) - ((b - T.dealer - 1 + 99) % T.players.length));
        for (const i of order) { wins[i] += share + (rem > 0 ? 1 : 0); rem--; }
      }
      prev = lv;
    }
  }
  wins.forEach((w, i) => { T.players[i].chips += w; });
  T.result = { wins, hands: hands.map((h) => h && { cat: CATS[h[0]], cards: h[2] }), showdown: alive.length > 1 };
  T.street = 'done';
  return true;
}

// ---------------------------------------------------------------- บอท
export function botMove(T, rand = Math.random) {
  const i = T.turn, p = T.players[i], o = options(T);
  const opp = live(T).length - 1;
  const eq = equity(p.cards, T.board, Math.max(1, opp), T.board.length ? 200 : 140, rand);
  const strength = eq * (opp + 1); // 1 = ปานกลางเมื่อเทียบจำนวนคู่แข่ง
  const pt = pot(T);
  const odds = o.toCall / (pt + o.toCall || 1);
  const size = (k) => ({ type: 'raise', to: T.currentBet + Math.max(T.minRaise, Math.round((pt * k) / 10) * 10) });
  if (o.check) {
    if (o.raise && strength > 1.45 && rand() < 0.75) return size(strength > 2 ? 0.9 : 0.6);
    if (o.raise && rand() < 0.08) return size(0.5); // บลัฟบ้าง
    return { type: 'check' };
  }
  if (eq < odds * 0.95 && !(rand() < 0.05)) return { type: 'fold' };
  if (o.raise && strength > 1.9 && rand() < 0.55) return size(0.8);
  return { type: 'call' };
}
