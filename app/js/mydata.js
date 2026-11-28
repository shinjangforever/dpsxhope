// 🗂 ศูนย์ข้อมูลของฉัน: แชท โน้ต สิ่งที่ต้องทำ หนังสือของฉัน และภาพรวม (ลบ/ส่งออก/สำรอง)
// + ชั้นหนังสือของฉัน: นำเข้าไฟล์ของตัวเอง (txt md pdf ภาพ) ไว้เปิดอ่านเวลาว่าง
import { t as tr, locale } from './i18n.js';
import { uid } from './store.js';
import { exportConvo, download } from './chat.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const day = (ms) => new Date(ms).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' });
const size = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');

export const BOOK_EXT = { txt: '📄', md: '📝', pdf: '📕', png: '🖼', jpg: '🖼', jpeg: '🖼', webp: '🖼' };
const MAX_FILE = 30 * 1024 * 1024;
const SPINES = ['#3d5a80', '#9c4a5a', '#4f7a63', '#d1a054', '#a898d0', '#c98a94', '#4a8c94', '#efe4cf'];

// ---------------------------------------------------------------- นำเข้าหนังสือ
export function pickBooks(ctx, done) {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.multiple = true;
  inp.accept = '.txt,.md,.pdf,.png,.jpg,.jpeg,.webp,text/plain,text/markdown,application/pdf,image/png,image/jpeg,image/webp';
  inp.onchange = () => importBooks(ctx, [...inp.files]).then(done);
  inp.click();
}

export async function importBooks(ctx, files) {
  const w = ctx.world();
  let ok = 0;
  for (const f of files) {
    const ext = (f.name.match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase();
    if (!BOOK_EXT[ext]) { ctx.toast(tr('"{f}" เปิดในชั้นไม่ได้ (รับ txt md pdf png jpg webp)', { f: f.name }), 5000); continue; }
    if (f.size > MAX_FILE) { ctx.toast(tr('"{f}" ใหญ่เกิน 30 MB', { f: f.name }), 5000); continue; }
    try {
      const file = await ctx.store.addBook(f, ext);
      w.myBooks.push({ id: uid('my'), title: f.name.replace(/\.[^.]+$/, '').slice(0, 80) || f.name, ext, file, size: f.size, added: Date.now(), color: SPINES[w.myBooks.length % SPINES.length], pos: 0 });
      ok++;
    } catch (e) { ctx.toast(`${f.name}: ${e.message}`, 6000); }
  }
  if (ok) {
    await ctx.saveNow();
    ctx.refresh3D();
    ctx.toast(tr('วางหนังสือ {n} เล่มบนชั้นแล้ว', { n: ok }));
  }
}

export async function removeBook(ctx, b) {
  const w = ctx.world();
  await ctx.store.removeBook(b).catch(() => {});
  w.myBooks.splice(w.myBooks.indexOf(b), 1);
  await ctx.forget();
  ctx.refresh3D();
}

function renameBook(ctx, b, after) {
  const t = prompt(tr('ชื่อหนังสือ'), b.title);
  if (t && t.trim()) { b.title = t.trim().slice(0, 80); ctx.save(); ctx.refresh3D(); after?.(); }
}

// รายการหนังสือของฉัน (ใช้ทั้งในห้องสมุดและศูนย์ข้อมูล)
export function myShelf(el, ctx, { manage = false } = {}) {
  const w = ctx.world();
  const head = h(`<div class="row" style="align-items:center;margin:4px 0 6px"><b class="grow">${tr('📚 ชั้นของฉัน')}</b><button class="btn sm">${tr('+ นำเข้าไฟล์')}</button></div>`);
  head.querySelector('button').onclick = () => pickBooks(ctx, () => ctx.reopen());
  el.append(head);
  const drop = h(`<div class="dropzone">${tr('ลากไฟล์มาวางที่นี่ หรือกด + นำเข้าไฟล์ · txt md pdf png jpg webp · ไฟล์ละไม่เกิน 30 MB')}</div>`);
  drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('on'); };
  drop.ondragleave = () => drop.classList.remove('on');
  drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('on'); importBooks(ctx, [...e.dataTransfer.files]).then(() => ctx.reopen()); };
  if (!w.myBooks.length) { el.append(drop); return; }
  for (const b of [...w.myBooks].sort((a, c) => c.added - a.added)) {
    const it = h(`<div class="book"><div class="book-spine" style="background:${esc(b.color)}"></div><div class="grow"><h4></h4>
      <div class="muted">${BOOK_EXT[b.ext] || '📄'} ${b.ext.toUpperCase()} · ${size(b.size)} · ${esc(day(b.added))}${b.pos > 0.02 && b.pos < 0.98 ? ' · ' + tr('อ่านถึง {p}%', { p: Math.round(b.pos * 100) }) : ''}</div></div>
      ${manage ? `<button class="x" data-a="ren" title="${tr('เปลี่ยนชื่อ')}" aria-label="${tr('เปลี่ยนชื่อ')}">✎</button>` : ''}
      <button class="x" data-a="del" title="${tr('ลบ')}" aria-label="${tr('ลบ')}">✕</button></div>`);
    it.querySelector('h4').textContent = b.title;
    it.onclick = (e) => {
      if (e.target.closest('[data-a=del]')) {
        e.stopPropagation();
        if (confirm(tr('ลบ "{t}" ออกจากชั้นและจากเครื่องนี้?', { t: b.title }))) removeBook(ctx, b).then(() => ctx.reopen());
        return;
      }
      if (e.target.closest('[data-a=ren]')) { e.stopPropagation(); return renameBook(ctx, b, () => ctx.reopen()); }
      ctx.openPanel('library', b.id);
    };
    el.append(it);
  }
  el.append(drop);
}

// ---------------------------------------------------------------- อ่านหนังสือของฉัน
export async function readMyBook(body, ctx, b) {
  const back = h(`<div class="row" style="margin-bottom:8px"><button class="btn ghost sm grow-0">${tr('← ชั้นหนังสือ')}</button><span class="grow"></span>
    <button class="btn ghost sm" data-a="ren">✎ ${tr('ชื่อ')}</button><button class="btn ghost sm" data-a="wide">⤢ ${tr('ขยาย')}</button></div>`);
  back.querySelector('button').onclick = () => ctx.openPanel('library', null);
  back.querySelector('[data-a=ren]').onclick = () => renameBook(ctx, b, () => ctx.setTitle('📖 ' + b.title));
  back.querySelector('[data-a=wide]').onclick = () => document.querySelector('#panel').classList.toggle('wide');
  const page = h(`<div class="reader my-reader"><p class="muted">${tr('กำลังเปิดหนังสือ…')}</p></div>`);
  body.append(back, page);
  try {
    const blob = await ctx.store.bookBlob(b);
    page.innerHTML = '';
    if (b.ext === 'pdf') {
      const url = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
      const fr = h('<iframe class="pdf-frame" title="PDF"></iframe>');
      fr.src = url;
      page.append(fr);
      ctx.onClose(() => URL.revokeObjectURL(url));
    } else if (['png', 'jpg', 'jpeg', 'webp'].includes(b.ext)) {
      const url = URL.createObjectURL(blob);
      const img = h(`<img class="book-img" alt="">`);
      img.src = url; img.alt = b.title;
      page.append(img);
      ctx.onClose(() => URL.revokeObjectURL(url));
    } else {
      const text = await blob.text();
      if (b.ext === 'md') page.innerHTML = ctx.markdown(text);
      else for (const para of text.replace(/\r/g, '').split(/\n{2,}/)) { const p = document.createElement('p'); p.textContent = para; page.append(p); }
      // จำว่าอ่านถึงไหน
      const scroller = body;
      requestAnimationFrame(() => { scroller.scrollTop = (b.pos || 0) * (scroller.scrollHeight - scroller.clientHeight); });
      let t = null;
      scroller.onscroll = () => {
        clearTimeout(t);
        t = setTimeout(() => { const max = scroller.scrollHeight - scroller.clientHeight; if (max > 0) { b.pos = +(scroller.scrollTop / max).toFixed(3); ctx.save(); } }, 400);
      };
    }
  } catch (e) { page.innerHTML = `<p class="muted">${esc(e.message || tr('เปิดหนังสือเล่มนี้ไม่ได้'))}</p>`; }
}

// ---------------------------------------------------------------- ศูนย์ข้อมูล
export function renderData(body, ctx, tab = 'chats') {
  const w = ctx.world();
  const tabs = h(`<div class="tabs">${[['chats', '💬 แชท'], ['notes', '📝 โน้ต'], ['todos', '✅ สิ่งที่ต้องทำ'], ['books', '📚 หนังสือ'], ['all', '🗂 ทั้งหมด']]
    .map(([k, l]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${tr(l)}</button>`).join('')}</div>`);
  tabs.querySelectorAll('button').forEach((b) => b.onclick = () => ctx.openPanel('data', b.dataset.t));
  const area = h('<div></div>');
  body.append(h(`<p class="muted">${tr('ทุกอย่างอยู่บนเครื่องนี้เท่านั้น · ข้อความที่คุยกับผู้ช่วยจะถูกส่งไปประมวลผลที่ AI ที่คุณเลือก')}</p>`), tabs, area);
  const search = (ph, draw) => { const s = h(`<input type="search" placeholder="${tr(ph)}" style="margin-bottom:8px">`); s.oninput = () => draw(s.value.trim().toLowerCase()); area.append(s); return s; };
  const list = h('<div></div>');

  if (tab === 'chats') {
    const asName = (id) => w.assistants.find((a) => a.id === id)?.name || tr('ผู้ช่วยที่ลบไปแล้ว');
    const draw = (q = '') => {
      list.innerHTML = '';
      const cs = [...w.convos].sort((a, b) => b.updated - a.updated)
        .filter((c) => !q || c.title.toLowerCase().includes(q) || c.messages.some((m) => String(m.content).toLowerCase().includes(q)));
      if (!cs.length) list.append(h(`<p class="muted">${tr(q ? 'ไม่พบห้องแชทที่ตรงกับคำค้น' : 'ยังไม่มีห้องแชท')}</p>`));
      for (const c of cs) {
        const it = h(`<div class="list-item"><div class="grow" style="cursor:pointer"><b></b><div class="muted">${esc(asName(c.as))} · ${tr('{n} ข้อความ', { n: c.messages.length })} · ${esc(day(c.updated))}</div></div>
          <button class="x" data-a="exp" title="${tr('ส่งออกเป็นไฟล์')}" aria-label="${tr('ส่งออกเป็นไฟล์')}">⬇</button><button class="x" data-a="del" aria-label="${tr('ลบ')}" title="${tr('ลบ')}">✕</button></div>`);
        it.querySelector('b').textContent = c.title;
        it.querySelector('.grow').onclick = () => {
          if (!w.assistants.find((a) => a.id === c.as)) return ctx.toast(tr('ผู้ช่วยของห้องนี้ถูกลบแล้ว · ส่งออกเป็นไฟล์ได้'));
          w.activeAssistant = c.as; w.openConvo[c.as] = c.id; ctx.save(); ctx.refresh3D({ roomChanged: false }); ctx.openPanel('chat', true);
        };
        it.querySelector('[data-a=exp]').onclick = () => exportConvo(c, asName(c.as), w.user.name);
        it.querySelector('[data-a=del]').onclick = () => {
          if (!confirm(tr('ลบห้องแชท "{t}" ({n} ข้อความ)? กู้คืนไม่ได้', { t: c.title, n: c.messages.length }))) return;
          w.convos.splice(w.convos.indexOf(c), 1);
          for (const k of Object.keys(w.openConvo)) if (w.openConvo[k] === c.id) delete w.openConvo[k];
          ctx.forget(); draw(q);
        };
        list.append(it);
      }
    };
    search('ค้นหาชื่อห้องหรือข้อความ…', draw);
    area.append(list);
    draw();
  }

  if (tab === 'notes') {
    const draw = (q = '') => {
      list.innerHTML = '';
      const ns = [...w.notes].sort((a, b) => (b.updated || 0) - (a.updated || 0)).filter((n) => !q || `${n.title} ${n.body}`.toLowerCase().includes(q));
      if (!ns.length) list.append(h(`<p class="muted">${tr(q ? 'ไม่พบโน้ตที่ตรงกับคำค้น' : 'ยังไม่มีโน้ต · บอกผู้ช่วยให้จดได้เลย')}</p>`));
      for (const n of ns) {
        const it = h(`<div class="list-item"><div class="grow" style="cursor:pointer"><b></b><div class="muted"></div></div><button class="x" aria-label="${tr('ลบ')}" title="${tr('ลบ')}">✕</button></div>`);
        it.querySelector('b').textContent = n.title || tr('(ไม่มีชื่อ)');
        it.querySelector('.muted').textContent = String(n.body || '').slice(0, 90);
        it.querySelector('.grow').onclick = () => { ctx.ui.openNote = n.id; ctx.openPanel('tools', 'notes'); };
        it.querySelector('.x').onclick = () => { if (confirm(tr('ลบโน้ต "{t}"?', { t: n.title || tr('(ไม่มีชื่อ)') }))) { w.notes.splice(w.notes.indexOf(n), 1); ctx.forget(); draw(q); } };
        list.append(it);
      }
    };
    search('ค้นหาโน้ต…', draw);
    const ex = h(`<button class="btn ghost sm" style="margin-top:10px">⬇ ${tr('ส่งออกโน้ตทั้งหมด (.md)')}</button>`);
    ex.disabled = !w.notes.length;
    ex.onclick = () => download(w.notes.map((n) => `# ${n.title || ''}\n\n${n.body || ''}\n`).join('\n---\n\n'), 'hope-notes.md', 'text/markdown');
    area.append(list, ex);
    draw();
  }

  if (tab === 'todos') {
    const draw = () => {
      list.innerHTML = '';
      if (!w.todos.length) list.append(h(`<p class="muted">${tr('ยังไม่มีสิ่งที่ต้องทำ · บอกผู้ช่วยให้เพิ่มได้เลย')}</p>`));
      for (const t of w.todos) {
        const it = h(`<div class="list-item"><input type="checkbox" style="width:auto" ${t.done ? 'checked' : ''}><span class="grow ${t.done ? 'todo-done' : ''}"></span><button class="x" aria-label="${tr('ลบ')}" title="${tr('ลบ')}">✕</button></div>`);
        it.querySelector('span').textContent = t.text;
        it.querySelector('input').onchange = (e) => { t.done = e.target.checked; ctx.save(); draw(); };
        it.querySelector('.x').onclick = () => { w.todos.splice(w.todos.indexOf(t), 1); ctx.forget(); draw(); };
        list.append(it);
      }
    };
    const clear = h(`<button class="btn ghost sm" style="margin-top:10px">${tr('ลบที่เสร็จแล้ว')}</button>`);
    clear.onclick = () => {
      const n = w.todos.filter((t) => t.done).length;
      if (!n) return ctx.toast(tr('ยังไม่มีรายการที่เสร็จ'));
      if (confirm(tr('ลบสิ่งที่ต้องทำที่เสร็จแล้ว {n} รายการ?', { n }))) { w.todos = w.todos.filter((t) => !t.done); ctx.forget(); draw(); }
    };
    area.append(list, clear);
    draw();
  }

  if (tab === 'books') { myShelf(area, ctx, { manage: true }); }

  if (tab === 'all') area.append(ctx.myData());
}
