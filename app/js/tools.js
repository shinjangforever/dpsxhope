// เครื่องมือพื้นฐานแบบ native: เครื่องคิดเลข โน้ต จับเวลา นับถอยหลัง สิ่งที่ต้องทำ นาฬิกา
import { evaluate, format } from './calc.js';
import { uid } from './store.js';
import { t as tr, locale } from './i18n.js';

export const TOOLS = {
  calc: { name: 'เครื่องคิดเลข', icon: '🧮' },
  notes: { name: 'โน้ต', icon: '📝' },
  stopwatch: { name: 'จับเวลา', icon: '⏱' },
  countdown: { name: 'นับถอยหลัง', icon: '⏳' },
  todo: { name: 'สิ่งที่ต้องทำ', icon: '✅' },
  clock: { name: 'นาฬิกาโลก', icon: '🌏' },
  chess: { name: 'หมากรุก', icon: '♟️' },
  poker: { name: 'โป๊กเกอร์', icon: '🃏' },
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const pad = (n, l = 2) => String(Math.floor(n)).padStart(l, '0');
export const fmtTime = (ms, cs = true) => {
  const s = Math.max(0, ms) / 1000;
  const hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = Math.floor(s % 60);
  return (hh ? pad(hh) + ':' : '') + pad(mm) + ':' + pad(ss) + (cs ? '.' + pad((ms % 1000) / 10) : '');
};

// ------------------------------------------------------------ เสียงและแจ้งเตือน
let audio = null;
export function chime(times = 3) {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    const notes = [880, 1175, 1568];
    for (let i = 0; i < times; i++) {
      notes.forEach((f, j) => {
        const o = audio.createOscillator(), g = audio.createGain();
        o.type = 'sine'; o.frequency.value = f;
        const at = audio.currentTime + i * 0.6 + j * 0.12;
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(0.25, at + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 0.5);
        o.connect(g).connect(audio.destination);
        o.start(at); o.stop(at + 0.55);
      });
    }
  } catch { /* ไม่มีเสียงก็ไม่เป็นไร */ }
}
function alarm(ctx, msg) {
  ctx.toast('⏰ ' + msg, 6000);
  if (ctx.world().settings.sound) chime();
  navigator.vibrate?.([300, 120, 300, 120, 500]);
  if ('Notification' in window && Notification.permission === 'granted') {
    try { new Notification('Hope World', { body: msg, icon: 'icon.svg' }); } catch { /* มือถือบางรุ่นต้องใช้ service worker */ }
  }
}

// ------------------------------------------------------------ นับถอยหลังทำงานแม้ปิดแผง
const CD_KEY = 'hope.countdown';
const cdLoad = () => { try { return JSON.parse(localStorage.getItem(CD_KEY)) || null; } catch { return null; } };
const cdSave = (v) => { try { v ? localStorage.setItem(CD_KEY, JSON.stringify(v)) : localStorage.removeItem(CD_KEY); } catch { /* โหมดส่วนตัว */ } };
let cd = cdLoad();
export function startBackground(ctx) {
  setInterval(() => {
    if (cd && cd.end && Date.now() >= cd.end) {
      const label = cd.label || tr('หมดเวลาแล้ว');
      cd = null; cdSave(null);
      alarm(ctx, label);
      document.dispatchEvent(new CustomEvent('hope:countdown'));
    }
  }, 250);
}

// ------------------------------------------------------------ render
export function renderTool(id, el, ctx) {
  el.innerHTML = '';
  if (id === 'chess' || id === 'poker') {
    import('./games.js').then((g) => { if (el.isConnected || !el.childNodes.length) g[id](el, ctx); });
    return;
  }
  ({ calc, notes, stopwatch, countdown, todo, clock })[id]?.(el, ctx);
}

// ข้อความผิดพลาดจาก calc.js เป็นไทยเสมอ แปลตอนแสดงผล
function calcMsg(m) {
  let x = m.match(/^ไม่รู้จักเครื่องหมาย (.*)$/);
  if (x) return tr('ไม่รู้จักเครื่องหมาย {c}', { c: x[1] });
  x = m.match(/^ไม่รู้จัก (.*)$/);
  if (x) return tr('ไม่รู้จัก {w}', { w: x[1] });
  return tr(m);
}

function calc(el) {
  let expr = '', last = '';
  const box = h(`<div><div class="calc-expr"></div><div class="calc-screen">0</div><div class="calc-keys"></div>
    <p class="muted">${tr('พิมพ์จากคีย์บอร์ดได้ · รองรับ ( ) ^ % sqrt π')}</p></div>`);
  const ex = box.querySelector('.calc-expr'), scr = box.querySelector('.calc-screen'), keys = box.querySelector('.calc-keys');
  const layout = ['C', '⌫', '(', ')', '7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '-', '0', '.', '%', '+', '='];
  const show = () => {
    ex.textContent = last;
    if (!expr) { scr.textContent = '0'; return; }
    scr.textContent = expr;
    try { const v = evaluate(expr); ex.textContent = (last ? last + '   ' : '') + '= ' + format(v); } catch { /* ยังพิมพ์ไม่จบ */ }
  };
  const press = (k) => {
    if (k === 'C') { expr = ''; last = ''; }
    else if (k === '⌫') expr = expr.slice(0, -1);
    else if (k === '=') {
      try { const v = evaluate(expr); last = expr + ' ='; expr = format(v).replace(/,/g, ''); }
      catch (e) { last = calcMsg(e.message); }
    } else expr += k;
    show();
  };
  for (const k of layout) {
    const b = h(`<button class="${'÷×-+%⌫C'.includes(k) ? 'op' : k === '=' ? 'eq' : ''}">${k}</button>`);
    if (k === '=') b.style.gridColumn = 'span 4';
    b.onclick = () => press(k);
    keys.append(b);
  }
  const onKey = (e) => {
    if (!el.isConnected) return removeEventListener('keydown', onKey);
    if (e.target.closest('input,textarea')) return;
    const map = { '*': '×', '/': '÷', Enter: '=', '=': '=', Backspace: '⌫', Escape: 'C' };
    const k = map[e.key] || (/^[0-9.+\-()%^]$/.test(e.key) ? e.key : null);
    if (k) { e.preventDefault(); press(k); }
  };
  addEventListener('keydown', onKey);
  el.append(box);
}

function notes(el, ctx) {
  const w = ctx.world();
  let current = null;
  const list = () => {
    el.innerHTML = '';
    const top = h(`<div class="row"><button class="btn sm">${tr('+ โน้ตใหม่')}</button><input class="grow" placeholder="${tr('ค้นหาโน้ต')}"></div>`);
    const items = h('<div class="note-list"></div>');
    const draw = (q = '') => {
      items.innerHTML = '';
      const found = w.notes.filter((n) => (n.title + n.body).toLowerCase().includes(q.toLowerCase())).sort((a, b) => b.updated - a.updated);
      if (!found.length) items.append(h(`<p class="muted">${tr(w.notes.length ? 'ไม่พบโน้ต' : 'ยังไม่มีโน้ต · เขียนอะไรก็ได้ เก็บไว้ในโลกของคุณ')}</p>`));
      for (const n of found) {
        const it = h(`<div class="list-item"><div class="grow"><b>${esc(n.title || tr('ไม่มีชื่อ'))}</b><div class="muted">${esc(n.body.slice(0, 60))}</div></div><span class="muted">${new Date(n.updated).toLocaleDateString(locale())}</span></div>`);
        it.onclick = () => { current = n; edit(); };
        items.append(it);
      }
    };
    top.querySelector('button').onclick = () => { current = { id: uid('note'), title: '', body: '', updated: Date.now() }; w.notes.push(current); edit(); };
    top.querySelector('input').oninput = (e) => draw(e.target.value);
    el.append(top, items);
    draw();
  };
  const edit = () => {
    el.innerHTML = '';
    const f = h(`<div><div class="row"><button class="btn ghost sm">${tr('← ทั้งหมด')}</button><span class="grow"></span><button class="btn ghost sm">${tr('ลบ')}</button></div>
      <label>${tr('ชื่อ')}</label><input value="${esc(current.title)}" placeholder="${tr('ชื่อโน้ต')}"><label>${tr('เนื้อหา')}</label><textarea rows="12">${esc(current.body)}</textarea>
      <p class="muted">${tr('บันทึกให้อัตโนมัติ')}</p></div>`);
    const [back, del] = f.querySelectorAll('button');
    const [ti] = f.querySelectorAll('input'), [bo] = f.querySelectorAll('textarea');
    const upd = () => { current.title = ti.value; current.body = bo.value; current.updated = Date.now(); ctx.save(); };
    ti.oninput = bo.oninput = upd;
    back.onclick = () => { if (!current.title && !current.body) w.notes.splice(w.notes.indexOf(current), 1); ctx.save(); list(); };
    del.onclick = () => { if (confirm(tr('ลบโน้ตนี้?'))) { w.notes.splice(w.notes.indexOf(current), 1); ctx.forget ? ctx.forget() : ctx.save(); list(); } };
    el.append(f);
    bo.focus();
  };
  // เปิดโน้ตที่เลือกมาจากศูนย์ข้อมูล
  const want = ctx.takeOpenNote?.();
  current = want ? w.notes.find((n) => n.id === want) : null;
  current ? edit() : list();
}

let sw = { start: 0, acc: 0, running: false, laps: [] };
function stopwatch(el) {
  const box = h(`<div><div class="big-time">00:00.00</div><div class="row" style="justify-content:center">
    <button class="btn">${tr('เริ่ม')}</button><button class="btn ghost">${tr('รอบ')}</button><button class="btn ghost">${tr('รีเซ็ต')}</button></div><div class="laps card"></div></div>`);
  const t = box.querySelector('.big-time'), [go, lap, reset] = box.querySelectorAll('button'), laps = box.querySelector('.laps');
  const now = () => sw.acc + (sw.running ? performance.now() - sw.start : 0);
  const drawLaps = () => {
    laps.innerHTML = sw.laps.length ? sw.laps.map((l, i) => `<div class="row"><span class="grow">${tr('รอบ {n}', { n: sw.laps.length - i })}</span><b>${fmtTime(l)}</b></div>`).join('') : `<span class="muted">${tr('กด "รอบ" ระหว่างจับเวลา')}</span>`;
  };
  go.onclick = () => {
    if (sw.running) { sw.acc = now(); sw.running = false; } else { sw.start = performance.now(); sw.running = true; }
    go.textContent = tr(sw.running ? 'หยุด' : 'เริ่ม');
  };
  lap.onclick = () => { if (sw.running) { sw.laps.unshift(now()); drawLaps(); } };
  reset.onclick = () => { sw = { start: 0, acc: 0, running: false, laps: [] }; go.textContent = tr('เริ่ม'); drawLaps(); };
  go.textContent = tr(sw.running ? 'หยุด' : 'เริ่ม');
  drawLaps();
  const loop = () => { if (!box.isConnected) return; t.textContent = fmtTime(now()); requestAnimationFrame(loop); };
  el.append(box);
  loop();
}

function countdown(el, ctx) {
  const box = h(`<div><div class="big-time">05:00</div>
    <div class="row" style="justify-content:center">${[1, 3, 5, 10, 25, 60].map((m) => `<button class="btn ghost sm" data-m="${m}">${tr('{m} นาที', { m })}</button>`).join('')}</div>
    <div class="row" style="margin-top:10px"><input type="number" min="0" max="23" value="0" aria-label="${tr('ชั่วโมง')}" style="width:70px"> ${tr('ชม.')}
      <input type="number" min="0" max="59" value="5" aria-label="${tr('นาที')}" style="width:70px"> ${tr('นาที')}
      <input type="number" min="0" max="59" value="0" aria-label="${tr('วินาที')}" style="width:70px"> ${tr('วิ')}</div>
    <label>${tr('ชื่อการนับ (ขึ้นตอนหมดเวลา)')}</label><input placeholder="${tr('เช่น ต้มไข่ · พักสายตา')}">
    <div class="row" style="justify-content:center;margin-top:14px"><button class="btn">${tr('เริ่ม')}</button><button class="btn ghost">${tr('ยกเลิก')}</button></div>
    <p class="muted">${tr('นับต่อแม้ปิดแผงนี้ · หมดเวลาจะมีเสียง สั่น และแจ้งเตือน')}</p></div>`);
  const t = box.querySelector('.big-time');
  const [hh, mm, ss, label] = box.querySelectorAll('input');
  const [go, cancel] = [...box.querySelectorAll('button')].slice(-2);
  const total = () => ((+hh.value || 0) * 3600 + (+mm.value || 0) * 60 + (+ss.value || 0)) * 1000;
  box.querySelectorAll('[data-m]').forEach((b) => b.onclick = () => { const m = +b.dataset.m; hh.value = Math.floor(m / 60); mm.value = m % 60; ss.value = 0; draw(); });
  const draw = () => {
    const left = cd?.end ? cd.end - Date.now() : cd?.paused ?? total();
    t.textContent = fmtTime(left, false);
    go.textContent = tr(cd?.end ? 'พัก' : cd?.paused ? 'ต่อ' : 'เริ่ม');
  };
  [hh, mm, ss].forEach((i) => i.oninput = draw);
  go.onclick = () => {
    if (cd?.end) cd = { paused: cd.end - Date.now(), label: cd.label };
    else if (cd?.paused) cd = { end: Date.now() + cd.paused, label: cd.label };
    else {
      if (!total()) return ctx.toast(tr('ตั้งเวลาก่อน'));
      cd = { end: Date.now() + total(), label: label.value.trim() };
      if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    }
    cdSave(cd); draw();
  };
  cancel.onclick = () => { cd = null; cdSave(null); draw(); };
  const onDone = () => draw();
  document.addEventListener('hope:countdown', onDone);
  const loop = () => { if (!box.isConnected) return document.removeEventListener('hope:countdown', onDone); draw(); setTimeout(loop, 200); };
  el.append(box);
  loop();
}

function todo(el, ctx) {
  const w = ctx.world();
  const box = h(`<div><form class="row"><input class="grow" placeholder="${tr('เพิ่มสิ่งที่ต้องทำ แล้วกด Enter')}"><button class="btn sm">${tr('เพิ่ม')}</button></form>
    <div class="tabs"><button class="on" data-f="all">${tr('ทั้งหมด')}</button><button data-f="open">${tr('ยังไม่เสร็จ')}</button><button data-f="done">${tr('เสร็จแล้ว')}</button></div><div class="items"></div></div>`);
  const items = box.querySelector('.items');
  let filter = 'all';
  const draw = () => {
    items.innerHTML = '';
    const list = w.todos.filter((t) => filter === 'all' || (filter === 'done') === t.done);
    if (!list.length) items.append(h(`<p class="muted">${tr('ว่างอยู่ · วันนี้อยากทำอะไรดี')}</p>`));
    for (const t of list) {
      const it = h(`<div class="list-item"><input type="checkbox" style="width:auto" ${t.done ? 'checked' : ''}><span class="grow ${t.done ? 'todo-done' : ''}" contenteditable="plaintext-only" spellcheck="false" title="${tr('แก้ข้อความ')}">${esc(t.text)}</span><button class="x" aria-label="${tr('ลบ')}">✕</button></div>`);
      it.querySelector('input').onchange = (e) => { t.done = e.target.checked; ctx.save(); draw(); };
      it.querySelector('.x').onclick = () => { w.todos.splice(w.todos.indexOf(t), 1); ctx.forget ? ctx.forget() : ctx.save(); draw(); };
      const txt = it.querySelector('.grow');
      txt.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); txt.blur(); } };
      txt.onblur = () => { const v = txt.textContent.trim(); if (v && v !== t.text) { t.text = v; ctx.save(); } else txt.textContent = t.text; };
      items.append(it);
    }
    const open = w.todos.filter((t) => !t.done).length;
    ctx.onTodo?.(open);
  };
  box.querySelector('form').onsubmit = (e) => {
    e.preventDefault();
    const inp = e.target.querySelector('input');
    if (!inp.value.trim()) return;
    w.todos.unshift({ id: uid('todo'), text: inp.value.trim(), done: false, at: Date.now() });
    inp.value = ''; ctx.save(); draw();
  };
  box.querySelectorAll('.tabs button').forEach((b) => b.onclick = () => {
    filter = b.dataset.f; box.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('on', x === b)); draw();
  });
  el.append(box);
  draw();
}

const ZONES = [['กรุงเทพฯ', 'Asia/Bangkok'], ['โตเกียว', 'Asia/Tokyo'], ['ลอนดอน', 'Europe/London'], ['นิวยอร์ก', 'America/New_York'], ['ลอสแอนเจลิส', 'America/Los_Angeles'], ['ซิดนีย์', 'Australia/Sydney']];
function clock(el) {
  const box = h('<div><div class="big-time"></div><p class="muted" style="text-align:center" id="clk-date"></p><div class="card zones"></div></div>');
  const t = box.querySelector('.big-time'), d = box.querySelector('#clk-date'), z = box.querySelector('.zones');
  const loop = () => {
    if (!box.isConnected) return;
    const now = new Date();
    t.textContent = now.toLocaleTimeString(locale(), { hour12: false });
    d.textContent = now.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    z.innerHTML = ZONES.map(([n, tz]) => {
      let v = '-';
      try { v = now.toLocaleTimeString(locale(), { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }); } catch { /* ไม่รองรับเขตเวลา */ }
      return `<div class="row"><span class="grow">${tr(n)}</span><b>${v}</b></div>`;
    }).join('');
    setTimeout(loop, 1000);
  };
  el.append(box);
  loop();
}
