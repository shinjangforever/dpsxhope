// ข้อความไทยทุกชิ้นในแอปต้องมีคำแปลอังกฤษ (ยกเว้นที่ระบุไว้)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

globalThis.localStorage = { getItem: () => 'th', setItem() {} };
globalThis.document = { documentElement: {}, querySelectorAll: () => [] };
const { EN, t, setLang } = await import('../app/js/i18n.js');

const dir = new URL('../app/js/', import.meta.url);
const THAI = /[฀-๿]/;
// ไม่ใช่ข้อความบนหน้าจอ: system prompt ภาษาไทย และข้อความผิดพลาดของ calc.js ที่แปลตอนแสดงผลด้วย calcMsg
// และชื่อภาษา "ไทย" บนปุ่มสลับภาษา ซึ่งต้องเขียนเป็นภาษาไทยเสมอ
const SKIP = (s) => /^คุณคือ|^บุคลิก|^ตอบภาษาเดียวกับผู้ใช้|^ไม่รู้จัก(เครื่องหมาย)? $|^ไทย$/.test(s);

function literals(src) {
  const code = src.replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  const out = [];
  for (const m of code.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)) out.push(m[1].replace(/\\'/g, "'").replace(/\\n/g, '\n'));
  return out.filter((s) => THAI.test(s) && !s.includes('${'));
}

test('ทุกข้อความไทยในแอปมีคำแปล', () => {
  const missing = [];
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.js') && x !== 'i18n.js')) {
    for (const s of literals(readFileSync(new URL(f, dir), 'utf8'))) if (!(s in EN) && !SKIP(s)) missing.push(`${f}: ${s}`);
  }
  const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8');
  for (const m of html.matchAll(/data-i18n(?:-title)?="([^"]+)"/g)) if (!(m[1] in EN)) missing.push('index.html: ' + m[1]);
  assert.deepEqual(missing, []);
});

test('ตัวแปรใน {} ตรงกันทั้งสองภาษา', () => {
  const vars = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
  for (const [th, en] of Object.entries(EN)) assert.equal(vars(en), vars(th), th);
});

test('สลับภาษาแล้วแปลและแทนค่าได้', () => {
  setLang('en');
  assert.equal(t('ห้องของ {name}', { name: 'Shin' }), "Shin's room");
  assert.equal(t('ข้อความที่ไม่มีในตาราง'), 'ข้อความที่ไม่มีในตาราง');
  setLang('th');
  assert.equal(t('ห้องของ {name}', { name: 'Shin' }), 'ห้องของ Shin');
});
