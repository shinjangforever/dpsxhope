// node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, format } from '../app/js/calc.js';

test('ลำดับการคำนวณ', () => {
  assert.equal(evaluate('1+2*3'), 7);
  assert.equal(evaluate('(1+2)*3'), 9);
  assert.equal(evaluate('2^3^2'), 512);
  assert.equal(evaluate('10-4-3'), 3);
  assert.equal(evaluate('8÷2×4'), 16);
});

test('ลบหน้าตัวเลขและวงเล็บติดกัน', () => {
  assert.equal(evaluate('-3+5'), 2);
  assert.equal(evaluate('2*-3'), -6);
  assert.equal(evaluate('-2^2'), -4);
  assert.equal(evaluate('2(3+1)'), 8);
});

test('เปอร์เซ็นต์ ฟังก์ชัน ค่าคงที่', () => {
  assert.equal(evaluate('50%'), 0.5);
  assert.equal(evaluate('200*15%'), 30);
  assert.equal(evaluate('sqrt(16)'), 4);
  assert.ok(Math.abs(evaluate('π') - Math.PI) < 1e-12);
  assert.ok(Math.abs(evaluate('sin(30)') - 0.5) < 1e-12);
  assert.equal(evaluate('1,000+1'), 1001);
});

test('สูตรผิดต้องแจ้ง ไม่ใช่คืนค่าแปลกๆ', () => {
  for (const bad of ['1+', '(1+2', '1+2)', '1/0', '2 3', 'alert(1)', '1..2', '%']) {
    assert.throws(() => evaluate(bad), Error, bad);
  }
});

test('แสดงผล', () => {
  assert.equal(format(0.1 + 0.2), '0.3');
  assert.equal(format(1234567.5), '1,234,567.5');
});
