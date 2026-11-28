// Hope World · ตัวควบคุมหลัก
import { World, THEMES, FURNITURE } from './world.js';
import { openStore, newWorld, normalize, makeSaver, uid, defaultFurniture } from './store.js';
import { SKINS, HAIR_COLORS, OUTFIT_COLORS, HAIRS, OUTFITS, EYES, ACCS, SPECIES, randomAvatar } from './avatar.js';
import { TOOLS, renderTool, startBackground } from './tools.js';
import { PROVIDERS, systemPrompt, guessProvider } from './providers.js';
import { renderChat } from './chat.js';
import { renderData, myShelf, readMyBook } from './mydata.js';
import { t as tr, getLang, setLang, onLang, applyStatic, locale } from './i18n.js';
import { setupKeyboard } from './vkbd.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const LIB = '../library/story-hope/';
const en = () => getLang() === 'en';
// ข้อมูลหนังสือมีฟิลด์ _en เป็นทางเลือก
const loc = (o, k) => (en() && o[k + '_en']) || o[k] || '';

let store, world = null, saver, scene, books = [], shelf = { about: '' };
const ui = { panel: null, panelArg: undefined, obDraw: null };

// ------------------------------------------------------------ boot
async function boot() {
  applyStatic();
  try { setupKeyboard(); } catch (e) { console.warn('keyboard', e); } // แป้นพิมพ์บนจอ ใช้ได้ตั้งแต่หน้าแรก
  const msg = $('#splash-msg');
  try {
    scene = new World($('#scene'), { quality: 'auto' });
  } catch (e) {
    msg.textContent = tr('เครื่องนี้เปิด 3D (WebGL) ไม่ได้ · ลองเปิดด้วย Chrome, Edge หรือ Safari รุ่นใหม่');
    console.error(e);
    return;
  }
  store = await openStore();
  try {
    const lib = await (await fetch(LIB + 'books.json')).json();
    books = lib.books; shelf = lib;
  } catch { books = []; }
  scene.onPick(onPick);
  // ใช้กับสคริปต์อัดคลิปพรีวิว (dev/record-preview.js) และดีบัก
  window.__hope = { scene, get world() { return world; }, get books() { return books; }, room: () => world && room(), assistant: () => world && activeAssistant(), setLang };

  try { world = normalize(await store.load()); } catch (e) { toast(tr('อ่านข้อมูลไม่ได้: {msg}', { msg: e.message }), 8000); }
  saver = makeSaver(store, () => world, (e) => toast(tr('บันทึกไม่สำเร็จ: {msg}', { msg: e.message }), 6000));
  startBackground({ toast, world: () => world || { settings: { sound: true } } });
  // ภาษาที่เลือกไว้ในโลกนี้ (ถ้าเครื่องนี้ยังไม่เคยเลือก)
  let saved = null;
  try { saved = localStorage.getItem('hope.lang'); } catch { /* โหมดส่วนตัว */ }
  if (!saved && world?.settings?.lang) setLang(world.settings.lang);

  setTimeout(() => $('#splash').classList.add('fade'), 300);
  setTimeout(() => $('#splash').remove(), 1000);
  if (world) enter();
  else onboarding();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
}

function save() { saver.soon(); }
// หลังผู้ใช้ลบข้อมูล: บันทึกทันทีแล้วลบสำเนารุ่นก่อน เพื่อไม่ให้ของที่ลบเหลือค้างในเครื่อง
async function forget() {
  try { await saver.now(); await store.forgetBackup(); } catch (e) { toast(e.message); }
}
function room() { return world.rooms.find((r) => r.id === world.currentRoom) || world.rooms[0]; }
function activeAssistant() { return world.assistants.find((a) => a.id === world.activeAssistant) || world.assistants[0]; }

// ชื่อห้องที่ระบบตั้งให้ตอนสร้างโลก แสดงตามภาษาที่เลือก (ชื่อที่ผู้ใช้ตั้งเองไม่แตะ)
function roomLabel(r) {
  const n = world.user.name;
  return [`ห้องของ ${n}`, `${n}'s room`].includes(r.name) ? tr('ห้องของ {name}', { name: n }) : r.name;
}

// ตัวกลางที่โมดูลแชท/ศูนย์ข้อมูลใช้เรียกของใน main (ไม่ผูกกันตรงๆ)
const closeHooks = [];
const hub = {
  world: () => world,
  get store() { return store; },
  get ui() { return ui; },
  save, forget, toast, openPanel, refresh3D, activeAssistant, keyForm, adoptKey, modelBar, systemPrompt, markdown, myData, PROVIDERS, SPECIES,
  saveNow: () => saver.now(),
  reopen: () => openPanel(ui.panel, ui.panelArg ?? true),
  setTitle: (t) => { $('#panel-title').textContent = t; },
  onClose: (fn) => closeHooks.push(fn),
  afterChange: () => { save(); if (ui.panel === 'tools') openPanel('tools', ui.panelArg); },
  actionCtx: (asId, convoId) => ({
    asId, convoId, themes: THEMES, tools: TOOLS, room, openPanel,
    refresh3D: () => refresh3D(),
    bookList: () => [...books.map((b) => ({ id: b.id, title: loc(b, 'title') })), ...world.myBooks.map((b) => ({ id: b.id, title: b.title }))],
    bookTitle: (id) => world.myBooks.find((b) => b.id === id)?.title || (books.find((b) => b.id === id) && loc(books.find((b) => b.id === id), 'title')),
  }),
};

function refresh3D({ roomChanged = true } = {}) {
  if (roomChanged) scene.setRoom(room(), [...books, ...world.myBooks.map((b) => ({ id: b.id, color: b.color }))]);
  scene.setActors({ user: world.user, assistant: activeAssistant(), characters: world.characters });
  $('#room-name').textContent = roomLabel(room());
  const as = activeAssistant();
  $('#dock-assist').textContent = as ? SPECIES[as.species]?.[1] || '✦' : '✦';
}

// ------------------------------------------------------------ ภาษา
function langButton() { $('#lang-btn').textContent = en() ? 'ไทย' : 'EN'; }
$('#lang-btn').onclick = () => setLang(en() ? 'th' : 'en');
onLang((l) => {
  applyStatic();
  langButton();
  if (world) {
    world.settings.lang = l; save();
    refresh3D();
    drawScreen();
    $('#clock').textContent = clockText();
    if (ui.panel) { const id = ui.panel, arg = ui.panelArg; ui.panel = null; openPanel(id, arg); }
  } else {
    scene?.setRoom({ id: 'preview', name: '', theme: ui.obTheme?.() || 'noir', furniture: defaultFurniture() }, books);
    ui.obDraw?.();
  }
});
langButton();

function enter(first = false) {
  refresh3D();
  scene.resetView();
  $('#topbar').hidden = false;
  $('#dock').hidden = false;
  tickClock();
  const hint = h(`<div class="hint">${tr('ลากเพื่อหมุนมุมมอง · แตะสิ่งของในห้องเพื่อใช้งาน')}</div>`);
  document.body.append(hint);
  setTimeout(() => { hint.style.opacity = 0; }, 5000);
  setTimeout(() => hint.remove(), 6500);
  toast(tr(first ? 'ยินดีต้อนรับสู่โลกแห่งความหวัง {name} ✦' : 'ยินดีต้อนรับกลับ {name} ✦', { name: world.user.name }), 4000);
}

const clockText = (now = new Date()) => now.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', hour12: false });
function drawScreen() {
  const open = world?.todos.filter((x) => !x.done).length || 0;
  scene.setScreen(clockText(), open ? tr('สิ่งที่ต้องทำ {n} รายการ', { n: open }) : tr('แตะเพื่อเปิดเครื่องมือ'));
}
function tickClock() {
  const now = new Date();
  $('#clock').textContent = clockText(now);
  if (now.getSeconds() === 0 || !tickClock.once) { tickClock.once = true; drawScreen(); }
  setTimeout(tickClock, 1000 - (Date.now() % 1000));
}

let toastT;
function toast(text, ms = 3000) {
  const el = $('#toast');
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastT);
  toastT = setTimeout(() => { el.hidden = true; }, ms);
}

// ------------------------------------------------------------ onboarding
function onboarding() {
  const draft = {
    name: '', avatar: randomAvatar(), theme: 'noir',
    assistant: { name: tr('โฮป'), species: 'orb', color: '#7fe0c4', persona: tr('อบอุ่น ร่าเริง ชอบให้กำลังใจ'), provider: 'anthropic', model: '' },
  };
  ui.obTheme = () => draft.theme;
  const tempRoom = () => ({ id: 'preview', name: '', theme: draft.theme, furniture: defaultFurniture() });
  const preview = (roomToo = false) => {
    if (roomToo) scene.setRoom(tempRoom(), books);
    scene.setActors({ user: { name: draft.name || tr('คุณ'), avatar: draft.avatar }, assistant: draft.assistant, characters: [] });
  };
  scene.setRoom(tempRoom(), books);
  preview();
  scene.posing = true;
  let step = 0;
  const langPick = () => `<div class="row lang-pick"><span class="muted">${tr('ภาษา')}</span>
    <button class="btn sm ${en() ? 'ghost' : ''}" data-lang="th">ไทย</button><button class="btn sm ${en() ? '' : 'ghost'}" data-lang="en">English</button></div>`;
  const steps = [
    () => h(`<div>${langPick()}<h1>${tr('ยินดีต้อนรับสู่')} <em>Hope World</em></h1>
      <p>${tr('โลกแห่งความหวังที่เป็นของคุณคนเดียว มีห้องที่แต่งได้ตามใจ ตัวละครของคุณ ผู้ช่วยส่วนตัว และเครื่องมือที่ใช้ทุกวัน')}</p>
      <div class="card"><b>${tr('ยังไม่มีโลกในเครื่องนี้')}</b><div class="muted">${esc(tr('จะสร้างไว้ที่: {path}', { path: store.home }))}</div>
      ${store.mode === 'browser' ? `<div class="muted" style="margin-top:6px">${tr('เปิดแบบเว็บ ข้อมูลอยู่ในเบราว์เซอร์นี้ · สำรองได้จากเมนูตั้งค่า')}</div>` : ''}</div>
      <button class="btn ghost sm" id="ob-import">${tr('มีไฟล์สำรองอยู่แล้ว? นำเข้า')}</button></div>`),
    () => h(`<div><h1>${tr('เราเรียกคุณว่าอะไรดี')}</h1><label>${tr('ชื่อของคุณ')}</label><input id="ob-name" maxlength="24" placeholder="${tr('ชื่อเล่นก็ได้')}" value="${esc(draft.name)}"></div>`),
    () => { const el = h(`<div><h1>${tr('หน้าตาของคุณ')}</h1><p class="muted">${tr('ดูตัวละครจริงในห้องด้านหลังได้เลย')}</p><div id="ob-av"></div></div>`);
      avatarEditor($('#ob-av', el), draft.avatar, () => preview()); return el; },
    () => { const el = h(`<div><h1>${tr('ผู้ช่วยส่วนตัว')}</h1><p class="muted">${tr('ผู้ช่วยจะลอยอยู่ข้างคุณ คุยด้วยผ่าน AI ที่คุณใช้ประจำ')}</p><div id="ob-as"></div></div>`);
      assistantEditor($('#ob-as', el), draft.assistant, () => preview(), { compact: true }); return el; },
    () => { const el = h(`<div><h1>${tr('เลือกบรรยากาศห้อง')}</h1><div class="choices" id="ob-th"></div><p class="muted">${tr('เปลี่ยนทีหลังได้เสมอที่เมนู 🎨 แต่งห้อง')}</p></div>`);
      themePicker($('#ob-th', el), draft.theme, (v) => { draft.theme = v; preview(true); }); return el; },
  ];
  const draw = () => {
    const box = $('#ob-step');
    box.innerHTML = `<div class="ob-dots">${steps.map((_, i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>`;
    box.append(steps[step]());
    $('#ob-back').style.visibility = step ? 'visible' : 'hidden';
    $('#ob-next').textContent = tr(step === 0 ? 'เริ่มสร้างโลก' : step === steps.length - 1 ? 'เข้าสู่โลกของฉัน ✦' : 'ต่อไป');
    const name = $('#ob-name');
    if (name) { name.focus(); let pv; name.oninput = () => { draft.name = name.value; clearTimeout(pv); pv = setTimeout(() => preview(), 300); }; name.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) next(); }; }
    const imp = $('#ob-import');
    if (imp) imp.onclick = () => importBackup(() => { $('#onboard').hidden = true; ui.obDraw = null; enter(); });
    box.querySelectorAll('[data-lang]').forEach((b) => b.onclick = () => {
      // ชื่อผู้ช่วยเริ่มต้นเปลี่ยนตามภาษา ถ้ายังไม่ได้แก้เอง
      const before = { name: tr('โฮป'), persona: tr('อบอุ่น ร่าเริง ชอบให้กำลังใจ') };
      setLang(b.dataset.lang);
      if (draft.assistant.name === before.name) draft.assistant.name = tr('โฮป');
      if (draft.assistant.persona === before.persona) draft.assistant.persona = tr('อบอุ่น ร่าเริง ชอบให้กำลังใจ');
      preview();
    });
  };
  ui.obDraw = () => { draw(); preview(); };
  const next = async () => {
    if (step === 1 && !draft.name.trim()) { toast(tr('ใส่ชื่อก่อนนะ')); return; }
    if (step < steps.length - 1) { step++; draw(); if (step === 2 || step === 3) scene.focus('me'); if (step === 4) scene.resetView(); return; }
    scene.posing = false;
    world = newWorld({ name: draft.name.trim(), avatar: draft.avatar, assistant: draft.assistant, theme: draft.theme, lang: getLang() });
    try { await saver.now(); } catch { /* แจ้งผ่าน onError แล้ว */ }
    $('#onboard').hidden = true;
    ui.obDraw = null;
    enter(true);
    setTimeout(() => toast(tr('สร้างโลกของ {name} แล้ว · ข้อมูลอยู่ที่ {path}', { name: world.user.name, path: store.home }), 5000), 3200);
  };
  $('#ob-next').onclick = next;
  $('#ob-back').onclick = () => { step = Math.max(0, step - 1); draw(); if (step === 2 || step === 3) scene.focus('me'); else scene.resetView(); };
  $('#onboard').hidden = false;
  draw();
}

// ------------------------------------------------------------ editors
function swatches(el, colors, value, onPick) {
  const box = h('<div class="swatches"></div>');
  for (const c of colors) {
    const b = h(`<button class="swatch ${c === value ? 'on' : ''}" style="background:${c}" aria-label="${c}"></button>`);
    b.onclick = () => { box.querySelectorAll('.swatch').forEach((x) => x.classList.remove('on')); b.classList.add('on'); onPick(c); };
    box.append(b);
  }
  el.append(box);
}
function choices(el, map, value, onPick, icons = {}) {
  const box = h('<div class="choices"></div>');
  for (const [k, v] of Object.entries(map)) {
    const label = Array.isArray(v) ? v[0] : v, icon = Array.isArray(v) ? v[1] : icons[k] || '';
    const b = h(`<button class="choice ${k === value ? 'on' : ''}">${icon ? `<span>${icon}</span>` : ''}${esc(tr(label))}</button>`);
    b.onclick = () => { box.querySelectorAll('.choice').forEach((x) => x.classList.remove('on')); b.classList.add('on'); onPick(k); };
    box.append(b);
  }
  el.append(box);
}
const section = (el, title) => { el.append(h(`<label>${tr(title)}</label>`)); return el; };
const tabBar = (items, on) => h(`<div class="tabs">${items.map(([k, label]) => `<button data-t="${k}" class="${k === on ? 'on' : ''}">${tr(label)}</button>`).join('')}</div>`);

function avatarEditor(el, a, changed) {
  el.innerHTML = '';
  const tabs = tabBar([['hair', 'ผม'], ['face', 'หน้า'], ['wear', 'ชุด'], ['acc', 'ของแต่ง'], ['rand', '🎲 สุ่ม']], 'hair');
  const body = h('<div></div>');
  const show = (k) => {
    body.innerHTML = '';
    if (k === 'hair') { choices(section(body, 'ทรงผม'), HAIRS, a.hair, (v) => { a.hair = v; changed(); }); swatches(section(body, 'สีผม'), HAIR_COLORS, a.hairColor, (v) => { a.hairColor = v; changed(); }); }
    if (k === 'face') { swatches(section(body, 'สีผิว'), SKINS, a.skin, (v) => { a.skin = v; changed(); }); choices(section(body, 'ดวงตา'), EYES, a.eyes, (v) => { a.eyes = v; changed(); }); }
    if (k === 'wear') { choices(section(body, 'ชุด'), OUTFITS, a.outfit, (v) => { a.outfit = v; changed(); }); swatches(section(body, 'สีเสื้อ'), OUTFIT_COLORS, a.top, (v) => { a.top = v; changed(); }); swatches(section(body, 'สีกางเกง/กระโปรง'), OUTFIT_COLORS, a.bottom, (v) => { a.bottom = v; changed(); }); }
    if (k === 'acc') choices(section(body, 'ของแต่ง'), ACCS, a.acc, (v) => { a.acc = v; changed(); });
  };
  tabs.querySelectorAll('button').forEach((b) => b.onclick = () => {
    if (b.dataset.t === 'rand') { Object.assign(a, randomAvatar()); changed(); show(tabs.querySelector('.on').dataset.t); return; }
    tabs.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); show(b.dataset.t);
  });
  el.append(tabs, body);
  show('hair');
}

const AS_COLORS = ['#7fe0c4', '#b8a6ff', '#ff8fb1', '#ffd98a', '#8fd3ff', '#ffb38a', '#f4f1ff'];
function assistantEditor(el, as, changed, { compact = false } = {}) {
  el.innerHTML = '';
  const f = h(`<div><label>${tr('ชื่อผู้ช่วย')}</label><input data-k="name" maxlength="20" value="${esc(as.name)}">
    <label>${tr('ร่าง')}</label><div data-x="species"></div><label>${tr('สี')}</label><div data-x="color"></div>
    <label>${tr('บุคลิก (ผู้ช่วยจะพูดตามนี้)')}</label><input data-k="persona" value="${esc(as.persona)}" placeholder="${tr('เช่น ใจเย็น ชอบมุก พูดสั้น')}">
    <label>${tr('AI ที่ใช้')}</label><select data-k="provider">${Object.entries(PROVIDERS).map(([k, p]) => `<option value="${k}" ${k === as.provider ? 'selected' : ''}>${esc(tr(p.label))}</option>`).join('')}</select>
    <label>${tr('ขนาดโมเดล')}</label><select data-x="tier"></select>
    ${compact ? `<p class="muted">${tr('ใส่ API key ทีหลังได้ที่ ⚙ ตั้งค่า')}</p>` : `<div data-x="custom" hidden><label>${tr('ชื่อโมเดล (กำหนดเอง)')}</label><input data-k="model" value="${esc(as.model)}" placeholder="${esc(PROVIDERS[as.provider]?.model)}"></div>`}</div>`);
  choices(f.querySelector('[data-x=species]'), SPECIES, as.species, (v) => { as.species = v; changed(); });
  swatches(f.querySelector('[data-x=color]'), AS_COLORS, as.color, (v) => { as.color = v; changed(); });
  // ขนาดโมเดลของแต่ละค่าย: เล็ก (เร็ว ถูก) · กลาง · ใหญ่ (ฉลาดสุด ช้ากว่า) · กำหนดเอง
  const tierSel = f.querySelector('[data-x=tier]'), custom = f.querySelector('[data-x=custom]');
  const tierOf = () => { const t = PROVIDERS[as.provider]?.tiers || {}; return !as.model ? 'default' : Object.keys(t).find((k) => t[k] === as.model) || 'custom'; };
  const drawTier = () => {
    const p = PROVIDERS[as.provider], t = p.tiers || {}, cur = tierOf();
    const o = (v, label, id) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${esc(label)}${id ? ' · ' + esc(id) : ''}</option>`;
    tierSel.innerHTML = o('default', tr('ค่าแนะนำ (เร็ว)'), p.model) + o('small', tr('เล็ก (เร็ว ประหยัด)'), t.small) + o('medium', tr('กลาง'), t.medium) + o('large', tr('ใหญ่ (ฉลาดสุด ช้ากว่า)'), t.large) + o('custom', tr('กำหนดเอง…'));
    if (custom) { custom.hidden = cur !== 'custom'; const m = custom.querySelector('input'); m.value = as.model || ''; m.placeholder = p.model; }
  };
  tierSel.onchange = () => {
    const v = tierSel.value, t = PROVIDERS[as.provider].tiers || {};
    as.model = v === 'default' ? '' : v === 'custom' ? (as.model || '') : t[v];
    if (custom) custom.hidden = v !== 'custom';
    if (v === 'custom') custom?.querySelector('input').focus();
    changed('model');
  };
  f.querySelectorAll('[data-k]').forEach((i) => {
    i.oninput = i.onchange = () => {
      as[i.dataset.k] = i.value;
      if (i.dataset.k === 'provider') { as.model = ''; drawTier(); }
      changed(i.dataset.k);
    };
  });
  drawTier();
  el.append(f);
}

function themePicker(el, value, onPick) {
  choices(el, Object.fromEntries(Object.entries(THEMES).map(([k, th]) => [k, [th.name, th.icon]])), value, onPick);
}

// ------------------------------------------------------------ panels
const PANELS = {
  tools: { title: '🧰 เครื่องมือ', render: panelTools },
  chat: { title: '✦ ผู้ช่วย', render: panelChat },
  library: { title: '📚 LibraryStoryHope', render: panelLibrary },
  style: { title: '🎨 แต่งห้อง', render: panelStyle },
  modules: { title: '🧩 โมดูลของฉัน', render: panelModules },
  settings: { title: '⚙ ตั้งค่า', render: panelSettings },
  data: { title: '🗂 ข้อมูลของฉัน', render: (body, arg) => renderData(body, hub, typeof arg === 'string' ? arg : 'chats') },
};

function openPanel(id, arg) {
  if (!world) return;
  if (ui.panel === id && arg === undefined) return closePanel();
  runCloseHooks();
  ui.panel = id; ui.panelArg = arg;
  const p = PANELS[id];
  $('#panel-title').textContent = id === 'chat' ? `✦ ${activeAssistant()?.name || tr('ผู้ช่วย')}` : tr(p.title);
  const body = $('#panel-body');
  body.innerHTML = '';
  $('#panel').hidden = false;
  document.querySelectorAll('#dock button').forEach((b) => b.classList.toggle('on', b.dataset.open === id));
  p.render(body, arg);
}
function runCloseHooks() {
  while (closeHooks.length) try { closeHooks.pop()(); } catch { /* ไม่เป็นไร */ }
  const b = $('#panel-body'); b.onscroll = null;
  $('#panel').classList.remove('wide');
}
function closePanel() {
  runCloseHooks();
  ui.panel = null;
  $('#panel').hidden = true;
  document.querySelectorAll('#dock button').forEach((b) => b.classList.remove('on'));
}
$('#panel-close').onclick = closePanel;
document.addEventListener('click', (e) => { const b = e.target.closest('[data-open]'); if (b) openPanel(b.dataset.open); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && ui.panel) closePanel(); });

function panelTools(body, toolId) {
  const enabled = world.tools.enabled.filter((k) => TOOLS[k]);
  if (!enabled.length) { body.append(h(`<p class="muted">${tr('ยังไม่ได้เปิดเครื่องมือ · เปิดได้ที่ 🧩 โมดูล')}</p>`)); return; }
  const tabs = h('<div class="tabs"></div>'), area = h('<div></div>');
  let cur = toolId && enabled.includes(toolId) ? toolId : (ui.lastTool && enabled.includes(ui.lastTool) ? ui.lastTool : enabled[0]);
  const ctx = { world: () => world, save, toast, forget, takeOpenNote: () => { const v = ui.openNote; ui.openNote = null; return v; } };
  const show = () => {
    ui.lastTool = cur; ui.panelArg = cur;
    tabs.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.t === cur));
    renderTool(cur, area, ctx);
  };
  for (const k of enabled) {
    const b = h(`<button data-t="${k}">${TOOLS[k].icon} ${tr(TOOLS[k].name)}</button>`);
    b.onclick = () => { cur = k; show(); };
    tabs.append(b);
  }
  body.append(tabs, area);
  show();
}

function panelChat(body, arg) { return renderChat(body, hub, arg); }

// แถบเลือก AI + ขนาดโมเดลในหน้าแชทเลย (เปลี่ยนได้ทันทีโดยไม่ต้องไปที่โมดูล)
function modelBar(as, status = {}) {
  const bar = h('<div class="model-bar" style="display:flex;gap:6px;margin-bottom:8px;flex-wrap:wrap"><select data-x="prov" style="flex:0 0 44%;min-width:130px;text-overflow:ellipsis"></select><select data-x="tier" style="flex:1;min-width:130px;text-overflow:ellipsis"></select><input data-x="cm" hidden style="flex-basis:100%" maxlength="80"></div>');
  const prov = bar.querySelector('[data-x=prov]'), tier = bar.querySelector('[data-x=tier]'), cm = bar.querySelector('[data-x=cm]');
  prov.innerHTML = Object.entries(PROVIDERS).map(([k, p]) => `<option value="${k}" ${k === as.provider ? 'selected' : ''}>${status[k] ? '✓ ' : ''}${esc(tr(p.label).replace(/\s*\(.*\)\s*$/, ''))}</option>`).join('');
  const tierOf = () => { const t = PROVIDERS[as.provider].tiers || {}; return !as.model ? 'default' : Object.keys(t).find((k) => t[k] === as.model) || 'custom'; };
  const draw = () => {
    const p = PROVIDERS[as.provider], t = p.tiers || {}, cur = tierOf();
    const o = (v, label, id) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${esc(label)}${id ? ' · ' + esc(id) : ''}</option>`;
    tier.innerHTML = o('default', tr('แนะนำ'), p.model) + o('small', tr('เล็ก'), t.small) + o('medium', tr('กลาง'), t.medium) + o('large', tr('ใหญ่'), t.large) + o('custom', tr('กำหนดเอง…'));
    cm.hidden = cur !== 'custom'; cm.value = as.model || ''; cm.placeholder = tr('ชื่อโมเดล (กำหนดเอง)');
  };
  prov.onchange = () => { as.provider = prov.value; as.model = ''; save(); openPanel('chat', true); };
  tier.onchange = () => {
    const v = tier.value, t = PROVIDERS[as.provider].tiers || {};
    as.model = v === 'default' ? '' : v === 'custom' ? (as.model || '') : t[v];
    cm.hidden = v !== 'custom'; if (v === 'custom') cm.focus();
    save(); toast(tr('เปลี่ยนโมเดลแล้ว'), 1500);
  };
  cm.onchange = () => { as.model = cm.value.trim(); save(); draw(); };
  draw();
  return bar;
}

// ผู้ช่วยที่เจ้าของ key ยังไม่ถูกใส่ → ย้ายไปใช้เจ้าที่มี key แล้ว (ใส่ key ครั้งเดียวใช้ได้ทุกที่)
function adoptKey(status, prefer) {
  const has = [prefer, ...Object.keys(PROVIDERS)].filter((p) => p && status[p]);
  if (!has.length) return false;
  let changed = false;
  for (const a of world.assistants) {
    if (status[a.provider]) continue;
    a.provider = has[0];
    a.model = ''; // โมเดลของเจ้าเดิมใช้กับเจ้าใหม่ไม่ได้
    changed = true;
  }
  if (changed) save();
  return changed;
}

function keyForm(el, provider, done) {
  const p = PROVIDERS[provider];
  const f = h(`<form><label>${esc(tr('API key ของ {p}', { p: tr(p.label) }))}</label><input type="password" autocomplete="off" placeholder="${esc(tr(p.keyHint))}">
    <div class="muted" style="margin-top:4px">${tr('วาง key ของเจ้าไหนก็ได้ แอปดูออกเองว่าเป็นของใคร')}</div>
    <div class="row end" style="margin-top:8px"><button class="btn sm">${tr('บันทึก')}</button></div></form>`);
  f.onsubmit = async (e) => {
    e.preventDefault();
    const v = f.querySelector('input').value.trim();
    if (!v) return;
    const real = guessProvider(v) || provider;
    try {
      await store.setKey(real, v);
      f.querySelector('input').value = '';
      toast(real === provider ? tr('บันทึก key แล้ว') : tr('นี่คือ key ของ {p} · บันทึกให้ {p} แล้ว', { p: tr(PROVIDERS[real].label) }), 3500);
      const status = await store.keyStatus().catch(() => ({ [real]: true }));
      adoptKey(status, real);
      done?.();
    } catch (err) { toast(err.message); }
  };
  el.append(f);
}

async function panelLibrary(body, bookId) {
  scene.focus('library');
  if (bookId) return readBook(body, bookId);
  myShelf(body, hub);
  body.append(h(`<div class="row" style="align-items:center;margin:16px 0 4px"><b class="grow">✦ LibraryStoryHope</b></div>`));
  body.append(h(`<p class="muted" style="line-height:1.6">${esc(loc(shelf, 'about'))}</p>`));
  for (const b of books) {
    const it = h(`<div class="book"><div class="book-spine" style="background:${esc(b.color)}"></div><div><h4>${esc(loc(b, 'title'))}</h4><div class="muted">${esc(loc(b, 'note'))}</div></div></div>`);
    it.onclick = () => openPanel('library', b.id);
    body.append(it);
  }
}

async function readBook(body, id) {
  const mine = world.myBooks.find((x) => x.id === id);
  if (mine) { $('#panel-title').textContent = '📖 ' + mine.title; return readMyBook(body, hub, mine); }
  const b = books.find((x) => x.id === id);
  if (!b) return;
  $('#panel-title').textContent = '📖 ' + loc(b, 'title');
  const back = h(`<button class="btn ghost sm">${tr('← ชั้นหนังสือ')}</button>`);
  back.onclick = () => openPanel('library', null);
  const page = h(`<div class="reader"><p class="muted">${tr('กำลังเปิดหนังสือ…')}</p></div>`);
  body.append(back, page);
  try {
    const r = await fetch(LIB + loc(b, 'path'));
    if (!r.ok) throw new Error(r.status);
    page.innerHTML = markdown(await r.text());
  } catch { page.innerHTML = `<p class="muted">${tr('เปิดหนังสือเล่มนี้ไม่ได้')}</p>`; }
}

// markdown ขนาดเล็กพอสำหรับอ่าน README (หนีอักขระก่อนเสมอ)
export function markdown(src) {
  const lines = src.replace(/\r/g, '').split('\n');
  const out = [];
  let i = 0, list = null;
  const inline = (s) => esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '<u>$1</u>');
  const endList = () => { if (list) { out.push(`</${list}>`); list = null; } };
  while (i < lines.length) {
    const l = lines[i];
    if (/^```/.test(l)) {
      endList();
      const code = [];
      for (i++; i < lines.length && !/^```/.test(lines[i]); i++) code.push(lines[i]);
      out.push(`<pre>${esc(code.join('\n'))}</pre>`); i++; continue;
    }
    if (/^\s*</.test(l)) { i++; continue; } // ข้าม HTML ดิบ (แบนเนอร์, badge)
    const hm = l.match(/^(#{1,4})\s+(.*)/);
    if (hm) { endList(); out.push(`<h${Math.min(3, hm[1].length)}>${inline(hm[2])}</h${Math.min(3, hm[1].length)}>`); i++; continue; }
    if (/^\|.*\|\s*$/.test(l)) {
      endList();
      const rows = [];
      for (; i < lines.length && /^\|.*\|\s*$/.test(lines[i]); i++) if (!/^\|[\s:|-]+\|\s*$/.test(lines[i])) rows.push(lines[i]);
      out.push('<table>' + rows.map((r, ri) => '<tr>' + r.slice(1, -1).split('|').map((c) => `<${ri ? 'td' : 'th'}>${inline(c.trim())}</${ri ? 'td' : 'th'}>`).join('') + '</tr>').join('') + '</table>');
      continue;
    }
    const li = l.match(/^\s*(?:[-*]|\d+\.)\s+(.*)/);
    if (li) { const kind = /^\s*\d/.test(l) ? 'ol' : 'ul'; if (list !== kind) { endList(); out.push(`<${kind}>`); list = kind; } out.push(`<li>${inline(li[1])}</li>`); i++; continue; }
    if (/^>\s?/.test(l)) { endList(); out.push(`<p class="muted">${inline(l.replace(/^>\s?(\[!\w+\])?/, ''))}</p>`); i++; continue; }
    if (!l.trim()) { endList(); i++; continue; }
    endList();
    out.push(`<p>${inline(l)}</p>`);
    i++;
  }
  endList();
  return out.join('\n');
}

function panelStyle(body, tab) {
  const r = room();
  const first = typeof tab === 'string' ? tab : 'theme';
  const tabs = tabBar([['theme', 'บรรยากาศ'], ['color', 'สีห้อง'], ['furn', 'ของในห้อง'], ['rooms', 'ห้องทั้งหมด']], first);
  const area = h('<div></div>');
  const apply = () => { save(); refresh3D(); };
  const show = (k) => {
    ui.panelArg = k;
    tabs.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.t === k));
    area.innerHTML = '';
    if (k === 'theme') themePicker(area, r.theme, (v) => { r.theme = v; r.wall = r.floor = null; apply(); });
    if (k === 'color') {
      swatches(section(area, 'สีผนัง'), ['#17161d', '#0f0f12', '#3b3566', '#2f5d5a', '#e3b9c6', '#6b4a3a', '#1c1a2e', '#5d6b8f', '#c9b8e8', '#f4e3c8', '#2b4a6b', '#8a3f5a'], r.wall || THEMES[r.theme].wall, (v) => { r.wall = v; apply(); });
      swatches(section(area, 'สีพื้น'), ['#26222a', '#151418', '#c99a74', '#e6cfb4', '#d9c3a0', '#3d2a22', '#2a2840', '#9c7a5b', '#b8b0c8', '#f2e6d8'], r.floor || THEMES[r.theme].floor, (v) => { r.floor = v; apply(); });
      const reset = h(`<button class="btn ghost sm" style="margin-top:14px">${tr('ใช้สีตามบรรยากาศ')}</button>`);
      reset.onclick = () => { r.wall = r.floor = null; apply(); show('color'); };
      area.append(reset);
    }
    if (k === 'furn') {
      area.append(h(`<p class="muted">${tr('ชั้นหนังสือ LibraryStoryHope อยู่ทุกห้องเสมอ')}</p>`));
      for (const [fk, [name, icon]] of Object.entries(FURNITURE)) {
        const it = h(`<label class="list-item" style="color:var(--ink);margin:0"><span style="font-size:20px">${icon}</span><span class="grow">${tr(name)}</span><input type="checkbox" style="width:auto" ${r.furniture[fk] ? 'checked' : ''}></label>`);
        it.querySelector('input').onchange = (e) => { r.furniture[fk] = e.target.checked; apply(); };
        area.append(it);
      }
    }
    if (k === 'rooms') {
      area.append(h(`<p class="muted">${tr('แต่ละห้องจำบรรยากาศและของในห้องแยกกัน')}</p>`));
      for (const rm of world.rooms) {
        const it = h(`<div class="list-item"><span>${THEMES[rm.theme]?.icon || '🏠'}</span><input class="grow" value="${esc(roomLabel(rm))}" style="padding:6px 10px">
          ${rm.id === world.currentRoom ? `<span class="muted">${tr('อยู่ห้องนี้')}</span>` : `<button class="btn sm">${tr('ไป')}</button>`}${world.rooms.length > 1 ? `<button class="x" aria-label="${tr('ลบ')}">✕</button>` : ''}</div>`);
        it.querySelector('input').onchange = (e) => { rm.name = e.target.value.trim() || rm.name; save(); $('#room-name').textContent = roomLabel(room()); };
        it.querySelector('.btn')?.addEventListener('click', () => { world.currentRoom = rm.id; save(); refresh3D(); openPanel('style', 'rooms'); });
        it.querySelector('.x')?.addEventListener('click', () => {
          if (!confirm(tr('ลบห้อง "{name}"?', { name: rm.name }))) return;
          world.rooms.splice(world.rooms.indexOf(rm), 1);
          if (world.currentRoom === rm.id) world.currentRoom = world.rooms[0].id;
          save(); refresh3D(); show('rooms');
        });
        area.append(it);
      }
      const add = h(`<button class="btn sm" style="margin-top:10px">${tr('+ สร้างห้องใหม่')}</button>`);
      add.onclick = () => {
        const themes = Object.keys(THEMES);
        const nr = { id: uid('room'), name: tr('ห้องใหม่ {n}', { n: world.rooms.length + 1 }), theme: themes[world.rooms.length % themes.length], wall: null, floor: null, furniture: defaultFurniture() };
        world.rooms.push(nr); world.currentRoom = nr.id; save(); refresh3D(); show('rooms');
      };
      area.append(add);
    }
  };
  tabs.querySelectorAll('button').forEach((b) => b.onclick = () => show(b.dataset.t));
  body.append(tabs, area);
  show(first);
}

function panelModules(body, tab = 'me') {
  const tabs = tabBar([['me', 'ตัวฉัน'], ['chars', 'ตัวละคร'], ['assist', 'ผู้ช่วย'], ['tools', 'เครื่องมือ']]);
  const area = h('<div></div>');
  const live = () => { save(); refresh3D({ roomChanged: false }); };
  const show = (k, editId) => {
    ui.panelArg = editId ? `${k}:${editId}` : k;
    tabs.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.t === k));
    area.innerHTML = '';
    if (k === 'me') {
      const n = h(`<div><label>${tr('ชื่อ')}</label><input maxlength="24" value="${esc(world.user.name)}"></div>`);
      n.querySelector('input').onchange = (e) => { if (e.target.value.trim()) { world.user.name = e.target.value.trim(); live(); } };
      area.append(n, h('<div></div>'));
      avatarEditor(area.lastChild, world.user.avatar, live);
    }
    if (k === 'chars') {
      if (editId) {
        const ch = world.characters.find((c) => c.id === editId);
        if (!ch) return show('chars');
        const back = h(`<button class="btn ghost sm">${tr('← ตัวละครทั้งหมด')}</button>`); back.onclick = () => show('chars');
        const n = h(`<div><label>${tr('ชื่อตัวละคร')}</label><input maxlength="24" value="${esc(ch.name)}"></div>`);
        n.querySelector('input').onchange = (e) => { ch.name = e.target.value.trim() || ch.name; live(); };
        area.append(back, n, h('<div></div>'));
        avatarEditor(area.lastChild, ch.avatar, live);
        return;
      }
      area.append(h(`<p class="muted">${tr('เพื่อนที่เดินเล่นอยู่ในห้องของคุณ (สูงสุด 6 ตัว)')}</p>`));
      for (const ch of world.characters) {
        const it = h(`<div class="list-item"><span>🙂</span><span class="grow">${esc(ch.name)}</span><button class="btn ghost sm">${tr('แก้')}</button><button class="x" aria-label="${tr('ลบ')}">✕</button></div>`);
        it.querySelector('.btn').onclick = () => show('chars', ch.id);
        it.querySelector('.x').onclick = () => { if (confirm(tr('ลบ {name}?', { name: ch.name }))) { world.characters.splice(world.characters.indexOf(ch), 1); live(); forget(); show('chars'); } };
        area.append(it);
      }
      const add = h(`<button class="btn sm" style="margin-top:10px">${tr('+ เพิ่มตัวละคร')}</button>`);
      add.disabled = world.characters.length >= 6;
      add.onclick = () => { const ch = { id: uid('ch'), name: tr('เพื่อน {n}', { n: world.characters.length + 1 }), avatar: randomAvatar() }; world.characters.push(ch); live(); show('chars', ch.id); };
      area.append(add);
    }
    if (k === 'assist') {
      if (editId) {
        const as = world.assistants.find((a) => a.id === editId);
        if (!as) return show('assist');
        const back = h(`<button class="btn ghost sm">${tr('← ผู้ช่วยทั้งหมด')}</button>`); back.onclick = () => show('assist');
        area.append(back, h('<div></div>'));
        assistantEditor(area.lastChild, as, (key) => { save(); if (key !== 'persona' && key !== 'model') refresh3D({ roomChanged: false }); });
        return;
      }
      area.append(h(`<p class="muted">${tr('ผู้ช่วยคือ agent ส่วนตัว แต่ละตัวมีบุคลิกและ AI ของตัวเอง · ตัวที่เลือกจะลอยอยู่ข้างคุณ')}</p>`));
      for (const as of world.assistants) {
        const on = as.id === world.activeAssistant;
        const it = h(`<div class="list-item"><span style="font-size:20px">${SPECIES[as.species]?.[1] || '✦'}</span><div class="grow"><b>${esc(as.name)}</b><div class="muted">${esc(tr(PROVIDERS[as.provider]?.label || ''))}</div></div>
          ${on ? `<span class="muted">${tr('ตัวหลัก')}</span>` : `<button class="btn ghost sm" data-a="use">${tr('ใช้')}</button>`}<button class="btn ghost sm" data-a="edit">${tr('แก้')}</button><button class="x" aria-label="${tr('ลบ')}">✕</button></div>`);
        it.querySelector('[data-a=use]')?.addEventListener('click', () => { world.activeAssistant = as.id; live(); show('assist'); });
        it.querySelector('[data-a=edit]').onclick = () => show('assist', as.id);
        it.querySelector('.x')?.addEventListener('click', () => {
          if (!confirm(tr('ลบผู้ช่วย {name} และบทสนทนา?', { name: as.name }))) return;
          world.assistants.splice(world.assistants.indexOf(as), 1);
          world.convos = world.convos.filter((c) => c.as !== as.id); delete world.openConvo[as.id];
          if (world.activeAssistant === as.id) world.activeAssistant = world.assistants[0]?.id || null;
          live(); forget(); show('assist');
        });
        area.append(it);
      }
      const add = h(`<button class="btn sm" style="margin-top:10px">${tr('+ เพิ่มผู้ช่วย')}</button>`);
      add.onclick = () => {
        const species = Object.keys(SPECIES)[world.assistants.length % 4];
        const as = { id: uid('as'), name: tr('ผู้ช่วย {n}', { n: world.assistants.length + 1 }), species, color: AS_COLORS[world.assistants.length % AS_COLORS.length], persona: '', provider: activeAssistant()?.provider || 'anthropic', model: '' };
        world.assistants.push(as); save(); show('assist', as.id);
      };
      area.append(add);
    }
    if (k === 'tools') {
      area.append(h(`<p class="muted">${tr('เลือกเครื่องมือที่อยากให้อยู่ในเมนู 🧰')}</p>`));
      for (const [tk, tl] of Object.entries(TOOLS)) {
        const it = h(`<label class="list-item" style="color:var(--ink);margin:0"><span style="font-size:20px">${tl.icon}</span><span class="grow">${tr(tl.name)}</span><input type="checkbox" style="width:auto" ${world.tools.enabled.includes(tk) ? 'checked' : ''}></label>`);
        it.querySelector('input').onchange = (e) => {
          const on = new Set(world.tools.enabled);
          e.target.checked ? on.add(tk) : on.delete(tk);
          world.tools.enabled = Object.keys(TOOLS).filter((x) => on.has(x));
          save();
        };
        area.append(it);
      }
    }
  };
  tabs.querySelectorAll('button').forEach((b) => b.onclick = () => show(b.dataset.t));
  body.append(tabs, area);
  const [k, id] = String(tab === true ? 'me' : tab).split(':');
  show(k, id);
}

async function panelSettings(body) {
  const status = await store.keyStatus().catch(() => ({}));
  const lang = h(`<div><label>ภาษา · Language</label><div class="row">
    <button class="btn sm ${en() ? 'ghost' : ''}" data-lang="th">ไทย</button><button class="btn sm ${en() ? '' : 'ghost'}" data-lang="en">English</button></div></div>`);
  lang.querySelectorAll('[data-lang]').forEach((b) => b.onclick = () => setLang(b.dataset.lang));
  body.append(lang);
  body.append(h(`<div class="card" style="margin-top:12px"><b>${tr('ที่เก็บข้อมูล')}</b><div class="muted">${tr(store.mode === 'folder' ? '📁 โฟลเดอร์' : '🌐 เบราว์เซอร์')} · ${esc(store.home)}</div>
    ${store.mode === 'browser' ? `<div class="muted" style="margin-top:6px">${tr('ถ้าล้างข้อมูลเว็บ โลกจะหาย · สำรองไว้เป็นระยะ')}</div>` : ''}</div>`));
  body.append(h(`<label>${tr('เชื่อม AI (cloud provider)')}</label>`));
  for (const [k, p] of Object.entries(PROVIDERS)) {
    const label = tr(p.label);
    const it = h(`<div class="list-item"><span class="grow">${esc(label)}</span><span class="muted">${tr(status[k] ? '✓ เชื่อมแล้ว' : 'ยังไม่เชื่อม')}</span><button class="btn ghost sm">${tr(status[k] ? 'เปลี่ยน' : 'ใส่ key')}</button>${status[k] ? `<button class="x" aria-label="${tr('ลบ')}">✕</button>` : ''}</div>`);
    const slot = h('<div></div>');
    it.querySelector('.btn').onclick = () => { slot.innerHTML = ''; keyForm(slot, k, () => openPanel('settings', true)); };
    it.querySelector('.x')?.addEventListener('click', async () => {
      if (!confirm(tr('ลบ key ของ {p}?', { p: label }))) return;
      await store.setKey(k, '');
      toast(tr('ลบ key ออกจากเครื่องแล้ว · ถ้าจะยกเลิก key ถาวร ให้กด "ยกเลิกที่ผู้ให้บริการ"'), 6000);
      openPanel('settings', true);
    });
    body.append(it, slot);
  }
  body.append(h(`<p class="muted">${tr('ลบ key ในแอป = ลบออกจากเครื่องนี้ · ยกเลิก key ถาวรทำได้ที่หน้าเว็บของผู้ให้บริการ:')}
    ${Object.values(PROVIDERS).map((p) => `<a href="${p.keysUrl}" target="_blank" rel="noopener noreferrer">${esc(tr(p.label).split(' (')[0])} ↗</a>`).join(' · ')}</p>`));
  const dataBox = h(`<div><label>${tr('ข้อมูลของฉัน')}</label>
    <label class="list-item" style="color:var(--ink);margin:0"><span class="grow">${tr('ให้ผู้ช่วยเห็นและจัดการโน้ต สิ่งที่ต้องทำ และห้องแชทตามที่คุย')}</span><input type="checkbox" style="width:auto" ${world.settings.assistantData ? 'checked' : ''}></label>
    <p class="muted">${tr('เปิดไว้: รายการโน้ต (ชื่อ+ต้นข้อความ) สิ่งที่ต้องทำ และชื่อห้องแชท จะถูกส่งไปกับข้อความถึง AI · ลบอะไรต้องกดยืนยันเองทุกครั้ง')}</p>
    <button class="btn sm" data-a="data">🗂 ${tr('เปิดศูนย์ข้อมูลของฉัน')}</button></div>`);
  dataBox.querySelector('input').onchange = (e) => { world.settings.assistantData = e.target.checked; save(); };
  dataBox.querySelector('[data-a=data]').onclick = () => openPanel('data', 'all');
  body.append(dataBox);
  const opts = h(`<div><label>${tr('อื่นๆ')}</label>
    <label class="list-item" style="color:var(--ink);margin:0"><span class="grow">${tr('เสียงแจ้งเตือน')}</span><input type="checkbox" style="width:auto" ${world.settings.sound ? 'checked' : ''}></label>
    <div class="row" style="margin-top:10px"><button class="btn ghost sm" data-a="view">${tr('มุมมองเริ่มต้น')}</button><button class="btn ghost sm" data-a="notify">${tr('เปิดการแจ้งเตือน')}</button></div>
    <label>${tr('สำรองข้อมูล')}</label><div class="row"><button class="btn mint sm" data-a="export">${tr('ส่งออกไฟล์สำรอง')}</button><button class="btn ghost sm" data-a="import">${tr('นำเข้าไฟล์สำรอง')}</button></div>
    <p class="muted">${tr('ไฟล์สำรองไม่มี API key และไฟล์หนังสือที่นำเข้า (หนังสืออยู่ในโฟลเดอร์ library)')}</p>
    <label>${tr('ติดตั้งเป็นแอป')}</label><p class="muted">${tr('Windows/Mac/Linux: ปุ่มติดตั้งในแถบที่อยู่ของ Chrome หรือ Edge · Android: เมนู ⋮ → ติดตั้งแอป · iPhone/iPad: ปุ่มแชร์ → เพิ่มไปยังหน้าจอโฮม')}</p>
    <p class="muted">Hope World 0.4.1</p></div>`);
  opts.querySelector('input').onchange = (e) => { world.settings.sound = e.target.checked; save(); };
  opts.querySelector('[data-a=view]').onclick = () => scene.resetView();
  opts.querySelector('[data-a=notify]').onclick = async () => {
    if (!('Notification' in window)) return toast(tr('เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือน'));
    toast(tr((await Notification.requestPermission()) === 'granted' ? 'เปิดการแจ้งเตือนแล้ว' : 'ไม่ได้รับอนุญาตให้แจ้งเตือน'));
  };
  opts.querySelector('[data-a=export]').onclick = exportBackup;
  opts.querySelector('[data-a=import]').onclick = () => importBackup(() => { refresh3D(); closePanel(); });
  body.append(opts);
}

// ข้อมูลของฉัน: เห็นว่าเก็บอะไรไว้ ลบรายหมวดได้ หรือลบทั้งโลก
function myData() {
  const box = h(`<div><label>${tr('ข้อมูลของฉัน')}</label>
    <p class="muted">${tr('ทุกอย่างอยู่บนเครื่องนี้เท่านั้น · ข้อความที่คุยกับผู้ช่วยจะถูกส่งไปประมวลผลที่ AI ที่คุณเลือก')}</p><div data-x="rows"></div>
    <p class="muted">${tr('อยากมีสำเนาบน cloud ของตัวเอง: ส่งออกไฟล์สำรองไปเก็บใน Google Drive / OneDrive / iCloud หรือเปิดด้วย python hope.py --home "โฟลเดอร์ที่ซิงก์" (key จะซิงก์ไปด้วย)')}</p>
    <button class="btn danger sm" data-a="erase">${tr('ลบโลกทั้งหมดจากเครื่องนี้')}</button></div>`);
  const rows = box.querySelector('[data-x=rows]');
  const items = [
    ['💬', 'ห้องแชท', world.convos.length, () => { world.convos = []; world.openConvo = {}; }],
    ['📚', 'หนังสือของฉัน', world.myBooks.length, async () => { for (const b of world.myBooks) await store.removeBook(b).catch(() => {}); world.myBooks = []; refresh3D(); }],
    ['📝', 'โน้ต', world.notes.length, () => { world.notes = []; }],
    ['✅', 'สิ่งที่ต้องทำ', world.todos.length, () => { world.todos = []; }],
    ['🙂', 'ตัวละคร', world.characters.length, () => { world.characters = []; refresh3D({ roomChanged: false }); }],
  ];
  for (const [icon, name, n, clear] of items) {
    const it = h(`<div class="list-item"><span>${icon}</span><span class="grow">${tr(name)}</span><span class="muted">${n}</span>
      <button class="btn ghost sm" ${n ? '' : 'disabled'}>${tr('ลบทั้งหมด')}</button></div>`);
    it.querySelector('button').onclick = async () => {
      if (!confirm(tr('ลบ{what}ทั้งหมด {n} รายการ? กู้คืนไม่ได้', { what: tr(name), n }))) return;
      await clear(); await forget(); toast(tr('ลบแล้ว')); hub.reopen();
    };
    rows.append(it);
  }
  box.querySelector('[data-a=erase]').onclick = async () => {
    const typed = prompt(tr('จะลบโลก ตัวละคร ผู้ช่วย ห้องแชท โน้ต หนังสือที่นำเข้า และ API key ทั้งหมดจากเครื่องนี้ กู้คืนไม่ได้\nพิมพ์ชื่อของคุณ "{name}" เพื่อยืนยัน', { name: world.user.name }));
    if (typed === null) return;
    if (typed.trim() !== world.user.name) return toast(tr('ชื่อไม่ตรง ยังไม่ได้ลบอะไร'));
    try {
      await store.erase();
      try { localStorage.removeItem('hope.countdown'); } catch { /* โหมดส่วนตัว */ }
      world = null;
      location.reload();
    } catch (e) { toast(e.message, 6000); }
  };
  return box;
}

function exportBackup() {
  const blob = new Blob([JSON.stringify(world, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `hope-world-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function importBackup(done) {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'application/json,.json';
  inp.onchange = async () => {
    try {
      const data = normalize(JSON.parse(await inp.files[0].text()));
      if (!data || !data.user) throw new Error(tr('ไม่ใช่ไฟล์สำรองของ Hope World'));
      if (world && !confirm(tr('แทนที่โลกปัจจุบันด้วยไฟล์สำรองนี้?'))) return;
      world = data;
      await saver.now();
      toast(tr('นำเข้าโลกของ {name} แล้ว', { name: world.user.name }));
      done?.();
    } catch (e) { toast(e.message, 5000); }
  };
  inp.click();
}

// ------------------------------------------------------------ แตะสิ่งของในห้อง
const QUOTES = ['ความหวังเล็กๆ ก็ส่องทางได้ไกล', 'วันนี้ไม่ต้องสมบูรณ์แบบ แค่ไปต่อก็พอ', 'ทุกอย่างที่สร้างด้วยความหวังไม่เคยสูญเปล่า', 'พักบ้างก็ได้ ดาวยังรออยู่ตรงนี้', 'เริ่มใหม่ได้เสมอ'];
function onPick(tag) {
  if (!world) return;
  if (tag === 'library') return openPanel('library', null);
  if (tag.startsWith('book:')) return openPanel('library', tag.slice(5));
  if (tag === 'desk') return openPanel('tools', 'calc');
  if (tag === 'assistant') return openPanel('chat', true);
  if (tag === 'me') return openPanel('modules', 'me');
  if (tag.startsWith('char:')) return openPanel('modules', 'chars:' + tag.slice(5));
  if (tag === 'star') return toast('✦ ' + tr(QUOTES[Math.floor(Math.random() * QUOTES.length)]), 4000);
  if (tag === 'telescope' || tag === 'window') return toast(tr('🔭 เกาะลอยฟ้าเหล่านั้นคือความหวังของใครสักคน'), 4000);
  if (tag === 'bed') return openPanel('tools', 'countdown');
  if (tag === 'sofa') return toast(tr('🛋 นั่งพักสักครู่นะ'), 2500);
  if (tag === 'piano') { import('./tools.js').then((m) => m.chime(1)); return; }
  if (tag === 'arcade') return toast(tr('🕹 ตู้เกมยังซ่อมอยู่ · เร็วๆ นี้'), 3000);
  if (tag === 'tree') { scene.focus('tree'); import('./tools.js').then((m) => m.chime(1)); return toast(tr('🎄 ใกล้คริสต์มาสแล้ว ขอให้เดือนนี้อบอุ่นนะ'), 4000); }
}

boot();
