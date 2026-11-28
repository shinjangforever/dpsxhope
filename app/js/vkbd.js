// แป้นพิมพ์บนจอ: กดด้วยเมาส์หรือนิ้วได้ ใช้แทนคีย์บอร์ดของเครื่องเมื่อพิมพ์ไม่ติด
// ไทย / English / ตัวเลข · ลากย้ายได้ · ไม่แย่งโฟกัสจากช่องที่กำลังพิมพ์
import { LAYOUTS } from './kbd/layouts.js';
import { t as tr, getLang, onLang } from './i18n.js';

const KEY = 'hope.vkbd';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const keep = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* โหมดส่วนตัว */ } };

const TEXT_TYPES = new Set(['text', 'search', 'url', 'email', 'tel', 'number', 'password', '']);
const editable = (el) => el && !el.disabled && !el.readOnly &&
  (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && TEXT_TYPES.has((el.getAttribute('type') || '').toLowerCase())));
const visible = (el) => el && el.isConnected && el.offsetParent !== null && !el.closest('[hidden]');

export function setupKeyboard() {
  const st = { open: false, lang: getLang() === 'en' ? 'en' : 'th', ...load() };
  st.open = false; // เริ่มปิดเสมอ: คีย์บอร์ดจริง/ของมือถือพิมพ์ปกติได้ เปิดแป้นลอยเฉพาะตอนกด ⌨
  let shift = false, last = null, repeat = 0;

  const fab = document.createElement('button');
  fab.className = 'vk-fab';
  fab.type = 'button';
  fab.textContent = '⌨';
  const box = document.createElement('div');
  box.className = 'vk';
  box.hidden = true;
  box.setAttribute('role', 'group');
  document.body.append(fab, box);

  // จำช่องล่าสุดที่ผู้ใช้เลือก
  document.addEventListener('focusin', (e) => { if (editable(e.target) && !box.contains(e.target)) { last = e.target; mute(last); } });

  // ตอนแป้นบนจอเปิด ปิดคีย์บอร์ดของมือถือไว้ (ไม่ให้ขึ้นซ้อนกัน)
  const mute = (el) => {
    if (!el) return;
    if (st.open) { if (!el.dataset.vkIm) { el.dataset.vkIm = el.getAttribute('inputmode') ?? '-'; el.setAttribute('inputmode', 'none'); } }
    else if (el.dataset.vkIm) { el.dataset.vkIm === '-' ? el.removeAttribute('inputmode') : el.setAttribute('inputmode', el.dataset.vkIm); delete el.dataset.vkIm; }
  };
  const unmuteAll = () => document.querySelectorAll('[data-vk-im]').forEach((el) => { st.open = false; mute(el); });

  function target() {
    // ช่องที่โฟกัสอยู่จริงก่อนเสมอ แล้วค่อยช่องล่าสุดที่จำไว้
    const act = document.activeElement;
    if (editable(act) && visible(act) && !box.contains(act)) { if (last !== act) { last = act; mute(act); } return act; }
    if (editable(last) && visible(last)) return last;
    const pick = [...document.querySelectorAll('#onboard:not([hidden]) input, #onboard:not([hidden]) textarea, .panel:not([hidden]) textarea, .panel:not([hidden]) input')]
      .find((el) => editable(el) && visible(el));
    if (pick) { last = pick; mute(pick); }
    return pick || null;
  }
  const refocus = (el) => { if (document.activeElement !== el) el.focus({ preventScroll: true }); };
  const fire = (el) => el.dispatchEvent(new Event('input', { bubbles: true }));

  function insert(text) {
    const el = target();
    if (!el) return flash();
    refocus(el);
    if (el.type === 'number') { el.value += text; fire(el); return; }
    const max = el.maxLength > 0 ? el.maxLength : Infinity;
    const s = el.selectionStart ?? el.value.length, e = el.selectionEnd ?? s;
    if (el.value.length - (e - s) + text.length > max) return;
    el.setRangeText(text, s, e, 'end');
    fire(el);
  }
  function back() {
    const el = target();
    if (!el) return;
    refocus(el);
    if (el.type === 'number') { el.value = el.value.slice(0, -1); fire(el); return; }
    let s = el.selectionStart ?? el.value.length, e = el.selectionEnd ?? s;
    if (s === e) {
      if (!s) return;
      // ลบทีละตัวอักษรจริง (อีโมจิ 2 หน่วยก็ลบทีเดียว)
      const prev = [...el.value.slice(0, s)].pop();
      s -= prev.length;
    }
    el.setRangeText('', s, e, 'end');
    fire(el);
  }
  function enter() {
    const el = target();
    if (!el) return;
    refocus(el);
    const ev = new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true });
    el.dispatchEvent(ev);
    if (ev.defaultPrevented) return;
    if (el.tagName === 'TEXTAREA') insert('\n');
    else el.form?.requestSubmit();
  }
  function move(d) {
    const el = target();
    if (!el || el.type === 'number') return;
    refocus(el);
    const p = Math.max(0, Math.min(el.value.length, (d < 0 ? el.selectionStart : el.selectionEnd) + d));
    el.setSelectionRange(p, p);
  }
  const flash = () => { box.classList.add('nofield'); setTimeout(() => box.classList.remove('nofield'), 900); };

  function draw() {
    const rows = LAYOUTS[st.lang][shift ? 1 : 0];
    box.innerHTML = '';
    const head = document.createElement('div');
    head.className = 'vk-head';
    head.innerHTML = `<span class="vk-grip">⠿</span><span class="grow">${tr('แป้นพิมพ์บนจอ')}</span><span class="vk-hint">${tr('แตะช่องที่จะพิมพ์ก่อน')}</span>`;
    const x = document.createElement('button');
    x.type = 'button'; x.className = 'vk-x'; x.textContent = '✕'; x.title = tr('ปิดแป้นพิมพ์');
    x.onpointerdown = (e) => { e.preventDefault(); toggle(false); };
    head.append(x);
    box.append(head);
    rows.forEach((row, i) => {
      const r = document.createElement('div');
      r.className = 'vk-row';
      if (i === rows.length - 1) r.append(key('⇧', () => { shift = !shift; draw(); }, 'wide' + (shift ? ' on' : '')));
      // สระบน/ล่างและวรรณยุกต์ แสดงบนวงประ ◌ ให้อ่านออก แต่พิมพ์ตัวจริง
      for (const ch of row.split(' ')) r.append(key(/^\p{M}/u.test(ch) ? '◌' + ch : ch, () => { insert(ch); if (shift) { shift = false; draw(); } }, '', false, ch));
      if (i === rows.length - 1) r.append(key('⌫', back, 'wide', true));
      box.append(r);
    });
    const r = document.createElement('div');
    r.className = 'vk-row';
    const nextLang = { th: 'en', en: 'sym', sym: 'th' }[st.lang];
    r.append(
      key(st.lang === 'th' ? 'EN' : st.lang === 'en' ? '123' : 'ไทย', () => { st.lang = nextLang; shift = false; keep(st); draw(); }, 'wide'),
      key('←', () => move(-1)),
      key(tr('เว้นวรรค'), () => insert(' '), 'space'),
      key('→', () => move(1)),
      key('↵', enter, 'wide accent'),
    );
    box.append(r);
    if (st.x != null) Object.assign(box.style, { left: st.x + 'px', top: st.y + 'px', bottom: 'auto', transform: 'none' });
    drag(head);
  }

  function key(label, fn, cls = '', hold = false, value = label) {
    const b = document.createElement('button');
    b.type = 'button';
    b.tabIndex = -1;
    b.className = 'vk-k ' + cls;
    b.textContent = label;
    b.dataset.k = value;
    // pointerdown + preventDefault: ช่องที่พิมพ์อยู่ไม่เสียโฟกัส
    b.onpointerdown = (e) => {
      e.preventDefault();
      b.classList.add('down');
      fn();
      if (hold) { clearInterval(repeat); repeat = setTimeout(() => { repeat = setInterval(fn, 60); }, 420); }
    };
    const up = () => { b.classList.remove('down'); clearTimeout(repeat); clearInterval(repeat); };
    b.onpointerup = b.onpointerleave = b.onpointercancel = up;
    return b;
  }

  function drag(handle) {
    handle.onpointerdown = (e) => {
      if (e.target.closest('button')) return;
      e.preventDefault();
      const r = box.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
      const mv = (ev) => {
        st.x = Math.max(0, Math.min(innerWidth - r.width, ev.clientX - dx));
        st.y = Math.max(0, Math.min(innerHeight - 40, ev.clientY - dy));
        Object.assign(box.style, { left: st.x + 'px', top: st.y + 'px', bottom: 'auto', transform: 'none' });
      };
      const done = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', done); keep(st); };
      addEventListener('pointermove', mv);
      addEventListener('pointerup', done);
    };
  }

  function toggle(on = !st.open) {
    st.open = on;
    keep(st);
    box.hidden = !on;
    fab.classList.toggle('on', on);
    if (on) { draw(); const el = target(); if (el) { mute(el); refocus(el); } }
    else unmuteAll();
  }
  fab.onpointerdown = (e) => { e.preventDefault(); toggle(); };
  fab.onclick = (e) => { if (e.detail === 0) toggle(); }; // กดด้วยคีย์บอร์ด (Enter/Space)
  const label = () => { fab.title = tr('แป้นพิมพ์บนจอ'); fab.setAttribute('aria-label', fab.title); if (st.open) draw(); };
  onLang(label);
  label();
  addEventListener('resize', () => { if (st.x != null && st.x > innerWidth - 120) { delete st.x; delete st.y; box.removeAttribute('style'); keep(st); } });
  return { toggle, insert };
}
