// แชทกับผู้ช่วย: หลายห้องแชทต่อผู้ช่วย (สร้าง ตั้งชื่อ ค้นหา ส่งออก ลบ) + ผู้ช่วยจัดการข้อมูลตามที่คุย
import { t as tr, locale } from './i18n.js';
import { uid, titleFrom } from './store.js';
import { parseReply, describe, isDanger, isLater, run, actionPrompt } from './actions.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const when = (ms) => new Date(ms).toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function convosOf(w, asId) {
  return w.convos.filter((c) => c.as === asId).sort((a, b) => b.updated - a.updated);
}

export function currentConvo(w, asId) {
  const id = w.openConvo[asId];
  return w.convos.find((c) => c.id === id && c.as === asId) || convosOf(w, asId)[0] || null;
}

// ส่งออกห้องแชทเป็นไฟล์ .md
export function exportConvo(c, asName, userName) {
  const lines = [`# ${c.title}`, '', `${when(c.created)} · ${asName}`, ''];
  for (const m of c.messages) lines.push(`**${m.role === 'user' ? userName : asName}:** ${m.content}`, '');
  download(lines.join('\n'), (c.title || 'chat').replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 60) + '.md', 'text/markdown');
}

export function download(text, name, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export async function renderChat(body, ctx, view) {
  const w = ctx.world(), as = ctx.activeAssistant();
  if (!as) { body.append(h(`<p class="muted">${tr('ยังไม่มีผู้ช่วย · เพิ่มได้ที่ 🧩 โมดูล')}</p>`)); return; }
  const status = await ctx.store.keyStatus().catch(() => ({}));
  if (!status[as.provider] && ctx.adoptKey(status)) ctx.toast(tr('ใช้ key ของ {p} ที่ใส่ไว้แล้ว', { p: tr(ctx.PROVIDERS[as.provider].label) }), 3500);
  const wrap = h('<div class="chat"></div>');
  body.append(wrap);

  // แถบบน: เลือกผู้ช่วย · รายการห้องแชท · ห้องใหม่
  const bar = h(`<div class="chat-bar">
    <button class="btn ghost sm" data-a="list" title="${tr('ห้องแชททั้งหมด')}">☰ <span>${tr('ห้องแชท')}</span></button>
    <div class="grow chat-title" title="${tr('แตะเพื่อเปลี่ยนชื่อ')}"></div>
    <button class="btn ghost sm" data-a="new" title="${tr('ห้องแชทใหม่')}">＋ <span>${tr('ใหม่')}</span></button></div>`);
  wrap.append(bar);
  if (w.assistants.length > 1) {
    const pick = h(`<select style="margin-bottom:8px">${w.assistants.map((a) => `<option value="${a.id}" ${a.id === as.id ? 'selected' : ''}>${esc(ctx.SPECIES[a.species]?.[1] || '✦')} ${esc(a.name)}</option>`).join('')}</select>`);
    pick.onchange = () => { w.activeAssistant = pick.value; ctx.save(); ctx.refresh3D({ roomChanged: false }); ctx.openPanel('chat', true); };
    wrap.insertBefore(pick, bar);
  }
  bar.querySelector('[data-a=new]').onclick = () => { w.openConvo[as.id] = 'new'; ctx.save(); ctx.openPanel('chat', true); };
  bar.querySelector('[data-a=list]').onclick = () => ctx.openPanel('chat', 'list');

  if (view === 'list') return listView(wrap, ctx, as);
  wrap.append(ctx.modelBar(as, status));

  if (!status[as.provider]) {
    wrap.append(h(`<div class="card"><b>${esc(tr('ยังไม่ได้เชื่อม {p}', { p: tr(ctx.PROVIDERS[as.provider].label) }))}</b>
      <p class="muted">${tr(ctx.store.mode === 'folder' ? 'ใส่ API key ครั้งเดียว เก็บไว้ในโฟลเดอร์ข้อมูลของคุณ ไม่ส่งให้เบราว์เซอร์' : 'ใส่ API key ครั้งเดียว เก็บไว้ในเบราว์เซอร์นี้เท่านั้น')}</p></div>`));
    ctx.keyForm(wrap, as.provider, () => ctx.openPanel('chat', true));
    return;
  }

  let convo = w.openConvo[as.id] === 'new' ? null : currentConvo(w, as.id);
  const titleEl = bar.querySelector('.chat-title');
  const showTitle = () => { titleEl.textContent = convo ? convo.title : tr('แชทใหม่'); };
  showTitle();
  titleEl.onclick = () => {
    if (!convo) return;
    const t = prompt(tr('ชื่อห้องแชท'), convo.title);
    if (t && t.trim()) { convo.title = t.trim().slice(0, 60); ctx.save(); showTitle(); }
  };

  const log = h('<div class="chat-log"></div>');
  const actx = () => ctx.actionCtx(as.id, convo?.id);

  const add = (role, text, msg) => {
    const b = h(`<div class="bubble ${role === 'user' ? 'me' : role === 'error' ? 'err' : 'ai'}"></div>`);
    b.textContent = text;
    if (msg && convo) {
      const x = h(`<button class="bubble-del" title="${tr('ลบข้อความนี้')}" aria-label="${tr('ลบข้อความนี้')}">✕</button>`);
      x.onclick = () => { const i = convo.messages.indexOf(msg); if (i >= 0) convo.messages.splice(i, 1); b.remove(); ctx.forget(); };
      b.append(x);
    }
    if (msg?.acts?.length) b.append(h(`<div class="act-done">${msg.acts.map((a) => `<div>${a.ok ? '✓' : '·'} ${esc(a.label)}</div>`).join('')}</div>`));
    log.append(b);
    log.scrollTop = log.scrollHeight;
    return b;
  };

  // การ์ดคำสั่งที่ผู้ช่วยเสนอ: ทำทันที (เลิกทำได้) หรือรอยืนยันถ้าเป็นการลบ
  const actionCards = (bubble, msg, actions) => {
    const box = h('<div class="acts"></div>');
    msg.acts = [];
    const later = [];
    actions.forEach((a) => {
      const label = describe(a, w, actx());
      const rec = { label, ok: false };
      msg.acts.push(rec);
      const row = h(`<div class="act ${isDanger(a) ? 'danger' : ''}"><span class="grow">${esc(label)}</span><span class="act-btns"></span></div>`);
      const btns = row.querySelector('.act-btns');
      const done = (undo) => {
        rec.ok = true;
        btns.innerHTML = `<span class="muted">✓ ${tr('ทำแล้ว')}</span>`;
        if (undo) {
          const u = h(`<button class="btn ghost sm">${tr('เลิกทำ')}</button>`);
          u.onclick = () => { undo(); rec.ok = false; rec.label += ' ' + tr('(เลิกทำแล้ว)'); ctx.afterChange(); btns.innerHTML = `<span class="muted">${tr('เลิกทำแล้ว')}</span>`; };
          btns.append(u);
        }
        ctx.afterChange();
      };
      const exec = () => { try { done(run(a, w, actx())); } catch (e) { btns.innerHTML = `<span class="muted">${esc(e.message)}</span>`; } };
      if (isDanger(a)) {
        const yes = h(`<button class="btn danger sm">${tr('ยืนยัน')}</button>`), no = h(`<button class="btn ghost sm">${tr('ยกเลิก')}</button>`);
        yes.onclick = exec;
        no.onclick = () => { btns.innerHTML = `<span class="muted">${tr('ไม่ได้ทำ')}</span>`; ctx.save(); };
        btns.append(yes, no);
      } else if (isLater(a)) {
        later.push(exec);
        btns.innerHTML = `<span class="muted">…</span>`;
      } else exec();
      box.append(row);
    });
    bubble.after(box);
    log.scrollTop = log.scrollHeight;
    if (later.length) setTimeout(() => later.forEach((f) => f()), 900);
  };

  if (!convo || !convo.messages.length) add('assistant', tr('สวัสดี {name}! ฉันคือ {as} ✦ วันนี้มีอะไรให้ช่วยไหม', { name: w.user.name, as: as.name }));
  convo?.messages.forEach((m) => add(m.role, m.content, m));

  const form = h(`<form class="chat-input"><textarea placeholder="${tr('พิมพ์ข้อความ… (Enter ส่ง · Shift+Enter ขึ้นบรรทัด)')}"></textarea><button class="btn">${tr('ส่ง')}</button></form>`);
  const ta = form.querySelector('textarea'), send = form.querySelector('button');
  ta.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const text = ta.value.trim();
    if (!text || send.disabled) return;
    ta.value = '';
    let fresh = false;
    if (!convo) { // สร้างห้องเมื่อส่งข้อความแรก (ไม่สร้างห้องว่างทิ้งไว้)
      convo = { id: uid('chat'), as: as.id, title: titleFrom(text) || tr('แชทใหม่'), created: Date.now(), updated: Date.now(), messages: [] };
      w.convos.push(convo);
      w.openConvo[as.id] = convo.id;
      fresh = true;
      showTitle();
    }
    const mine = { role: 'user', content: text, at: Date.now() };
    convo.messages.push(mine);
    const mineEl = add('user', text, mine);
    send.disabled = true;
    const typing = h('<div class="bubble ai typing"><i></i><i></i><i></i></div>'); log.append(typing); log.scrollTop = log.scrollHeight;
    try {
      let system = ctx.systemPrompt(as, w.user.name);
      if (w.settings.assistantData) system += '\n\n' + actionPrompt(w, actx());
      // ผู้ช่วยเห็นว่าเคยทำอะไรไปแล้ว (ไม่ทำซ้ำ)
      const history = convo.messages.slice(-30).map((m) => ({ role: m.role, content: m.acts?.length ? `${m.content}\n[${m.acts.map((a) => (a.ok ? 'done: ' : 'not done: ') + a.label).join('; ')}]` : m.content }));
      const reply = await ctx.store.chat({ provider: as.provider, model: as.model, system, messages: history });
      typing.remove();
      const parsed = w.settings.assistantData ? parseReply(reply, w, actx()) : { text: String(reply || ''), actions: [] };
      const theirs = { role: 'assistant', content: parsed.text || (parsed.actions.length ? tr('จัดให้แล้ว ✦') : tr('(ไม่มีคำตอบ)')), at: Date.now() };
      convo.messages.push(theirs);
      convo.updated = Date.now();
      const bubble = add('assistant', theirs.content, theirs);
      if (parsed.actions.length) actionCards(bubble, theirs, parsed.actions);
      if (convo.messages.length > 400) convo.messages.splice(0, convo.messages.length - 400);
      ctx.save();
    } catch (err) {
      typing.remove();
      convo.messages.splice(convo.messages.indexOf(mine), 1);
      mineEl.querySelector('.bubble-del')?.remove(); // ส่งไม่สำเร็จ ไม่ได้เก็บไว้
      if (fresh && !convo.messages.length) { w.convos.splice(w.convos.indexOf(convo), 1); delete w.openConvo[as.id]; convo = null; showTitle(); }
      add('error', err.message);
    } finally { send.disabled = false; ta.focus(); }
  };
  wrap.append(log, form);
  ta.focus();
}

// รายการห้องแชทของผู้ช่วยตัวนี้: ค้นหา เปิด เปลี่ยนชื่อ ส่งออก ลบ
function listView(wrap, ctx, as) {
  const w = ctx.world();
  const search = h(`<input type="search" placeholder="${tr('ค้นหาชื่อห้องหรือข้อความ…')}" style="margin-bottom:8px">`);
  const items = h('<div class="convo-list"></div>');
  const draw = () => {
    const q = search.value.trim().toLowerCase();
    const list = convosOf(w, as.id).filter((c) => !q || c.title.toLowerCase().includes(q) || c.messages.some((m) => String(m.content).toLowerCase().includes(q)));
    items.innerHTML = '';
    if (!list.length) items.append(h(`<p class="muted">${tr(q ? 'ไม่พบห้องแชทที่ตรงกับคำค้น' : 'ยังไม่มีห้องแชท · กด ＋ ใหม่ เพื่อเริ่มคุย')}</p>`));
    for (const c of list) {
      const on = c.id === w.openConvo[as.id];
      const it = h(`<div class="list-item convo ${on ? 'on' : ''}"><div class="grow"><b></b><div class="muted">${esc(when(c.updated))} · ${tr('{n} ข้อความ', { n: c.messages.length })}</div></div>
        <button class="x" data-a="ren" title="${tr('เปลี่ยนชื่อ')}" aria-label="${tr('เปลี่ยนชื่อ')}">✎</button>
        <button class="x" data-a="exp" title="${tr('ส่งออกเป็นไฟล์')}" aria-label="${tr('ส่งออกเป็นไฟล์')}">⬇</button>
        <button class="x" data-a="del" title="${tr('ลบ')}" aria-label="${tr('ลบ')}">✕</button></div>`);
      it.querySelector('b').textContent = c.title;
      it.querySelector('.grow').onclick = () => { w.openConvo[as.id] = c.id; ctx.save(); ctx.openPanel('chat', true); };
      it.querySelector('[data-a=ren]').onclick = () => { const t = prompt(tr('ชื่อห้องแชท'), c.title); if (t && t.trim()) { c.title = t.trim().slice(0, 60); ctx.save(); draw(); } };
      it.querySelector('[data-a=exp]').onclick = () => exportConvo(c, as.name, w.user.name);
      it.querySelector('[data-a=del]').onclick = () => {
        if (!confirm(tr('ลบห้องแชท "{t}" ({n} ข้อความ)? กู้คืนไม่ได้', { t: c.title, n: c.messages.length }))) return;
        w.convos.splice(w.convos.indexOf(c), 1);
        if (w.openConvo[as.id] === c.id) delete w.openConvo[as.id];
        ctx.forget(); draw();
      };
      items.append(it);
    }
  };
  search.oninput = draw;
  const back = h(`<button class="btn ghost sm" style="margin-bottom:8px">${tr('← กลับไปคุย')}</button>`);
  back.onclick = () => ctx.openPanel('chat', true);
  wrap.append(back, search, items);
  draw();
}
