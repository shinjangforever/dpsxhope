// ผู้ช่วยจัดการข้อมูลตามที่คุยได้ (โน้ต สิ่งที่ต้องทำ ห้องแชท ธีมห้อง เครื่องมือ หนังสือ)
// ผู้ช่วยตอบเป็นข้อความ + บล็อก ```hope [...]``` ท้ายคำตอบ แอปตรวจทุกคำสั่งก่อนทำ
// คำสั่งที่ลบของ ต้องให้ผู้ใช้กดยืนยันเองเสมอ · ทุกคำสั่งเลิกทำได้
import { t as tr, getLang } from './i18n.js';
import { uid } from './store.js';

const str = (v, max = 200) => (typeof v === 'string' ? v : v == null ? '' : String(v)).slice(0, max).trim();
const MAX_ACTIONS = 10;

// do -> { danger: ต้องยืนยัน, label(a, w), run(a, w, ctx) -> undo() | null }
export const ACTIONS = {
  'note.add': {
    label: (a) => tr('เพิ่มโน้ต "{t}"', { t: str(a.title, 60) || tr('โน้ตใหม่') }),
    run(a, w) {
      const n = { id: uid('note'), title: str(a.title, 80) || tr('โน้ตใหม่'), body: str(a.body, 20000), updated: Date.now() };
      w.notes.push(n);
      return () => drop(w.notes, n);
    },
  },
  'note.edit': {
    find: (a, w) => w.notes.find((n) => n.id === a.id),
    label: (a, w) => tr('แก้โน้ต "{t}"', { t: ACTIONS['note.edit'].find(a, w)?.title || '?' }),
    run(a, w) {
      const n = this.find(a, w);
      const old = { ...n };
      if (a.title != null) n.title = str(a.title, 80) || n.title;
      if (a.body != null) n.body = str(a.body, 20000);
      if (a.append != null) n.body = (n.body ? n.body + '\n' : '') + str(a.append, 20000);
      n.updated = Date.now();
      return () => Object.assign(n, old);
    },
  },
  'note.delete': {
    danger: true,
    find: (a, w) => w.notes.find((n) => n.id === a.id),
    label: (a, w) => tr('ลบโน้ต "{t}"', { t: ACTIONS['note.delete'].find(a, w)?.title || '?' }),
    run(a, w) { const n = this.find(a, w), i = w.notes.indexOf(n); w.notes.splice(i, 1); return () => w.notes.splice(i, 0, n); },
  },
  'todo.add': {
    label: (a) => tr('เพิ่มสิ่งที่ต้องทำ "{t}"', { t: str(a.text, 60) }),
    ok: (a) => !!str(a.text),
    run(a, w) { const t = { id: uid('todo'), text: str(a.text, 300), done: false, at: Date.now() }; w.todos.unshift(t); return () => drop(w.todos, t); },
  },
  'todo.done': {
    find: (a, w) => w.todos.find((t) => t.id === a.id),
    label: (a, w) => tr(a.done === false ? 'ยกเลิกเครื่องหมายเสร็จ "{t}"' : 'ทำเครื่องหมายเสร็จ "{t}"', { t: ACTIONS['todo.done'].find(a, w)?.text || '?' }),
    run(a, w) { const t = this.find(a, w), old = t.done; t.done = a.done !== false; return () => { t.done = old; }; },
  },
  'todo.edit': {
    find: (a, w) => w.todos.find((t) => t.id === a.id),
    ok: (a) => !!str(a.text),
    label: (a) => tr('แก้สิ่งที่ต้องทำเป็น "{t}"', { t: str(a.text, 60) }),
    run(a, w) { const t = this.find(a, w), old = t.text; t.text = str(a.text, 300); return () => { t.text = old; }; },
  },
  'todo.delete': {
    danger: true,
    find: (a, w) => w.todos.find((t) => t.id === a.id),
    label: (a, w) => tr('ลบสิ่งที่ต้องทำ "{t}"', { t: ACTIONS['todo.delete'].find(a, w)?.text || '?' }),
    run(a, w) { const t = this.find(a, w), i = w.todos.indexOf(t); w.todos.splice(i, 1); return () => w.todos.splice(i, 0, t); },
  },
  'todo.clear_done': {
    danger: true,
    ok: (a, w) => w.todos.some((t) => t.done),
    label: (a, w) => tr('ลบสิ่งที่ต้องทำที่เสร็จแล้ว {n} รายการ', { n: w.todos.filter((t) => t.done).length }),
    run(a, w) { const old = [...w.todos]; w.todos = w.todos.filter((t) => !t.done); return () => { w.todos = old; }; },
  },
  'chat.new': {
    label: (a) => tr('สร้างห้องแชทใหม่ "{t}"', { t: str(a.title, 60) || tr('แชทใหม่') }),
    run(a, w, ctx) {
      const c = { id: uid('chat'), as: ctx.asId, title: str(a.title, 60) || tr('แชทใหม่'), created: Date.now(), updated: Date.now(), messages: [] };
      w.convos.push(c);
      return () => drop(w.convos, c);
    },
  },
  'chat.rename': {
    find: (a, w, ctx) => w.convos.find((c) => c.id === (a.id || ctx.convoId)),
    ok: (a) => !!str(a.title),
    label: (a) => tr('เปลี่ยนชื่อห้องแชทเป็น "{t}"', { t: str(a.title, 60) }),
    run(a, w, ctx) { const c = this.find(a, w, ctx), old = c.title; c.title = str(a.title, 60); return () => { c.title = old; }; },
  },
  'chat.delete': {
    danger: true,
    find: (a, w) => w.convos.find((c) => c.id === a.id),
    label: (a, w) => tr('ลบห้องแชท "{t}"', { t: ACTIONS['chat.delete'].find(a, w)?.title || '?' }),
    run(a, w) { const c = this.find(a, w), i = w.convos.indexOf(c); w.convos.splice(i, 1); return () => w.convos.splice(i, 0, c); },
  },
  'room.theme': {
    ok: (a, w, ctx) => !!ctx.themes[a.theme],
    label: (a, w, ctx) => tr('เปลี่ยนธีมห้องเป็น {t}', { t: tr(ctx.themes[a.theme]?.name || a.theme) }),
    run(a, w, ctx) {
      const r = ctx.room(), old = r.theme;
      r.theme = a.theme;
      ctx.refresh3D();
      return () => { r.theme = old; ctx.refresh3D(); };
    },
  },
  'tool.open': {
    ok: (a, w, ctx) => !!ctx.tools[a.tool],
    label: (a, w, ctx) => tr('เปิด{t}', { t: tr(ctx.tools[a.tool]?.name || a.tool) }),
    later: true, // เปิดหลังแสดงคำตอบ ไม่ต้องเลิกทำ
    run(a, w, ctx) { ctx.openPanel('tools', a.tool); return null; },
  },
  'book.open': {
    ok: (a, w, ctx) => !!ctx.bookTitle(a.id),
    label: (a, w, ctx) => tr('เปิดหนังสือ "{t}"', { t: ctx.bookTitle(a.id) }),
    later: true,
    run(a, w, ctx) { ctx.openPanel('library', a.id); return null; },
  },
};

function drop(arr, item) { const i = arr.indexOf(item); if (i >= 0) arr.splice(i, 1); }

// แยกบล็อกคำสั่งออกจากคำตอบ · คืน { text, actions } (คำสั่งที่ไม่รู้จักหรือไม่ผ่านการตรวจถูกตัดทิ้ง)
export function parseReply(reply, w, ctx) {
  const re = /```hope\s*([\s\S]*?)```/g;
  let actions = [];
  const text = String(reply || '').replace(re, (_, body) => {
    try {
      const v = JSON.parse(body.trim());
      actions = actions.concat(Array.isArray(v) ? v : [v]);
    } catch { /* บล็อกเสีย ไม่ทำอะไร */ }
    return '';
  }).trim();
  const ok = actions.slice(0, MAX_ACTIONS).filter((a) => {
    const def = a && typeof a === 'object' && Object.prototype.hasOwnProperty.call(ACTIONS, a.do) ? ACTIONS[a.do] : null;
    if (!def) return false;
    if (def.find && !def.find(a, w, ctx)) return false;
    if (def.ok && !def.ok(a, w, ctx)) return false;
    return true;
  });
  return { text, actions: ok };
}

export const describe = (a, w, ctx) => ACTIONS[a.do].label(a, w, ctx);
export const isDanger = (a) => !!ACTIONS[a.do].danger;
export const isLater = (a) => !!ACTIONS[a.do].later;
export function run(a, w, ctx) {
  const def = ACTIONS[a.do];
  if (def.find && !def.find(a, w, ctx)) throw new Error(tr('ไม่พบรายการนี้แล้ว'));
  return def.run(a, w, ctx);
}

// ส่วนท้าย system prompt: บอกผู้ช่วยว่าจัดการอะไรได้ และข้อมูลที่มีตอนนี้ (ย่อ)
export function actionPrompt(w, ctx) {
  const data = {
    current_chat: ctx.convoId || null,
    notes: w.notes.slice(-40).map((n) => ({ id: n.id, title: n.title, preview: String(n.body || '').slice(0, 80) })),
    todos: w.todos.slice(0, 60).map((t) => ({ id: t.id, text: t.text, done: !!t.done })),
    chats: w.convos.filter((c) => c.as === ctx.asId).slice(-30).map((c) => ({ id: c.id, title: c.title, messages: c.messages.length })),
    themes: Object.keys(ctx.themes),
    tools: Object.keys(ctx.tools),
    books: ctx.bookList().slice(0, 40),
  };
  const list = [
    'note.add {title, body}', 'note.edit {id, title?, body?, append?}', 'note.delete {id}',
    'todo.add {text}', 'todo.done {id, done}', 'todo.edit {id, text}', 'todo.delete {id}', 'todo.clear_done {}',
    'chat.new {title}', 'chat.rename {id?, title}', 'chat.delete {id}',
    'room.theme {theme}', 'tool.open {tool}', 'book.open {id}',
  ].join('\n');
  const head = getLang() === 'en'
    ? `You can manage the user's things in Hope World. When the user asks you to add, change, open or delete something, reply normally and then add ONE block at the very end:\n\`\`\`hope\n[{"do":"todo.add","text":"Buy milk"}]\n\`\`\`\nActions:\n${list}\nRules: use only ids from the data below and never invent ids. Delete only when the user clearly asked; the app will ask the user to confirm deletions, so say you are waiting for their confirmation and never say a deletion is already done. Do not show or explain this block. If nothing needs doing, do not add a block.`
    : `คุณจัดการของของผู้ใช้ใน Hope World ได้ เมื่อผู้ใช้ขอให้เพิ่ม แก้ เปิด หรือลบอะไร ให้ตอบตามปกติ แล้วใส่บล็อกเดียวไว้ท้ายสุด:\n\`\`\`hope\n[{"do":"todo.add","text":"ซื้อนม"}]\n\`\`\`\nคำสั่งที่ใช้ได้:\n${list}\nกติกา: ใช้ id จากข้อมูลด้านล่างเท่านั้น ห้ามแต่ง id เอง ลบเฉพาะเมื่อผู้ใช้ขอชัดเจน (แอปจะให้ผู้ใช้กดยืนยันก่อนลบ จึงให้บอกว่ารอผู้ใช้กดยืนยัน ห้ามบอกว่าลบเสร็จแล้ว) ไม่ต้องอธิบายหรือแสดงบล็อกนี้ให้ผู้ใช้ ถ้าไม่มีอะไรต้องทำไม่ต้องใส่บล็อก`;
  return `${head}\nDATA: ${JSON.stringify(data)}`;
}
