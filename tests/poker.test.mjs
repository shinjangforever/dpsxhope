// ตรวจโป๊กเกอร์: จัดอันดับมือ แบ่งกอง side pot และชิปไม่หาย/ไม่งอกระหว่างเล่นจริงหลายร้อยตา
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { best, CATS, newTable, startHand, act, options, botMove, gameOver, equity } from '../app/js/games/poker.js';

// 'As' → เลขไพ่
const C = (s) => { const r = '23456789TJQKA'.indexOf(s[0]) ; return r * 4 + 'shdc'.indexOf(s[1]); };
const H = (str) => str.split(' ').map(C);
const cat = (str) => CATS[best(H(str))[0]];

test('จัดหมวดมือถูกต้อง', () => {
  assert.equal(cat('As Ks Qs Js Ts 2d 3c'), 'straightflush');
  assert.equal(cat('9h 9d 9s 9c 2d 3c 4h'), 'quads');
  assert.equal(cat('9h 9d 9s 2c 2d 3c 4h'), 'fullhouse');
  assert.equal(cat('Ah 7h 5h 3h 2h Kd Kc'), 'flush');
  assert.equal(cat('Ah 2d 3c 4s 5h Kd Qc'), 'straight');
  assert.equal(cat('7h 7d 7s Kc 2d 3c 9h'), 'trips');
  assert.equal(cat('7h 7d Ks Kc 2d 3c 9h'), 'twopair');
  assert.equal(cat('7h 7d As Kc 2d 3c 9h'), 'pair');
  assert.equal(cat('7h 8d As Kc 2d 3c Th'), 'high');
});

test('เทียบมือ: คิกเกอร์ และสเตรท A-5 ต่ำกว่า 2-6', () => {
  const v = (s) => best(H(s))[1];
  assert.ok(v('Ah Ad Kc 7s 2d 3c 9h') > v('Ah Ad Qc 7s 2d 3c 9h'));
  assert.ok(v('6h 2d 3c 4s 5h Kd Qc') > v('Ah 2d 3c 4s 5h Kd Qc'));
  assert.equal(v('Ah Kd 9c 9s 5d 5c 2h'), v('Ac Kh 9d 9h 5s 5h 3h'));
});

test('side pot: คน all-in น้อยได้แค่กองหลัก', () => {
  const T = newTable([{ name: 'a' }, { name: 'b', bot: 1 }, { name: 'c', bot: 1 }], { chips: 1000 });
  T.players[0].chips = 100; // a มีน้อย
  // บังคับไพ่: a ได้ AA กระดานไม่ช่วยใคร · b ได้ KK · c ได้ 72
  const rig = [...H('2c 3d 8h 9s Jd'), ...H('7c 2h'), ...H('Kh Kd'), ...H('Ah As')];
  startHand(T, () => 0.5);
  T.players[0].cards = rig.slice(9, 11); T.players[1].cards = rig.slice(7, 9); T.players[2].cards = rig.slice(5, 7);
  T.deck = [rig[4], 0, rig[3], 0, rig[2], rig[1], rig[0], 0]; // pop จากท้าย: เผา แล้วเปิด
  const total = T.players.reduce((s, p) => s + p.chips + p.total, 0);
  let guard = 0;
  while (T.street !== 'done' && guard++ < 50) {
    const p = T.players[T.turn];
    if (p === T.players[0]) act(T, { type: 'raise', to: 10000 });
    else if (p === T.players[1] && T.street === 'flop') act(T, { type: 'raise', to: 400 }); // b เดิมพันต่อ = side pot
    else act(T, { type: options(T).check ? 'check' : 'call' });
  }
  assert.equal(T.street, 'done');
  assert.equal(T.players.reduce((s, p) => s + p.chips, 0), total);
  assert.equal(T.players[0].chips, 300); // ชนะกองหลัก 100×3
  assert.equal(T.players[1].chips, 1300); // 1000 − 500 ที่ลง + side pot 400×2
  assert.equal(T.players[2].chips, 500);
});

test('บอทเล่นกันเองหลายร้อยตา ชิปรวมคงที่เสมอ และเกมจบได้', () => {
  let seed = 7;
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let g = 0; g < 2; g++) {
    const T = newTable([{ name: 'me', bot: 1 }, { name: 'b1', bot: 1 }, { name: 'b2', bot: 1 }, { name: 'b3', bot: 1 }], { chips: 300 });
    const sum = () => T.players.reduce((s, p) => s + p.chips + (T.street === 'done' ? 0 : p.total), 0);
    let hands = 0;
    while (T.players.filter((p) => p.chips > 0).length > 1 && hands < 400) {
      startHand(T, rand); hands++;
      let guard = 0;
      while (T.street !== 'done' && guard++ < 200) {
        const before = sum();
        act(T, botMove(T, rand));
        assert.equal(sum(), before);
        assert.ok(T.players.every((p) => p.chips >= 0));
      }
      assert.equal(T.street, 'done');
      assert.equal(T.players.reduce((s, p) => s + p.chips, 0), 1200);
    }
    assert.ok(hands > 1);
  }
});

test('โอกาสชนะ AA > 72', () => {
  assert.ok(equity(H('Ah As'), [], 1, 400) > 0.75);
  assert.ok(equity(H('7h 2c'), [], 1, 400) < 0.45);
  assert.equal(typeof gameOver(newTable([{ name: 'a' }, { name: 'b' }])), 'boolean');
});
