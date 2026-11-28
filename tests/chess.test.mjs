// ตรวจกติกาหมากรุกด้วย perft (นับตาเดินที่ถูกกติกาทุกทางตามความลึก) เทียบค่ามาตรฐาน
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fromFEN, legal, make, unmake, status, play, bestMove, san, sq } from '../app/js/games/chess.js';

function perft(s, d) {
  if (d === 0) return 1;
  let n = 0;
  for (const m of legal(s)) { const u = make(s, m); n += perft(s, d - 1); unmake(s, u); }
  return n;
}

test('perft ตำแหน่งเริ่มต้น', () => {
  const s = fromFEN();
  assert.equal(perft(s, 1), 20);
  assert.equal(perft(s, 2), 400);
  assert.equal(perft(s, 3), 8902);
});

test('perft kiwipete (เข้าป้อม กินผ่าน เลื่อนขั้น)', () => {
  const s = fromFEN('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
  assert.equal(perft(s, 1), 48);
  assert.equal(perft(s, 2), 2039);
});

test('perft position 3 (กินผ่านแล้วถูกรุก)', () => {
  const s = fromFEN('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1');
  assert.equal(perft(s, 3), 2812);
});

test('รุกจนแบบ fool’s mate และอับ', () => {
  const s = fromFEN();
  for (const [f, t] of [['f2', 'f3'], ['e7', 'e5'], ['g2', 'g4'], ['d8', 'h4']]) {
    const m = legal(s).find((x) => x.from === sq(f) && x.to === sq(t));
    play(s, m);
  }
  assert.equal(status(s), 'checkmate');
  assert.equal(status(fromFEN('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')), 'stalemate');
  assert.equal(status(fromFEN('7k/8/6K1/8/8/8/8/5N2 b - - 0 1')), 'material');
});

test('คอมพิวเตอร์รุกจนในตาเดียวเมื่อทำได้', () => {
  const s = fromFEN('6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1');
  const m = bestMove(s, 2);
  assert.equal(san(s, m), 'Ra8#');
});
