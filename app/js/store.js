// ที่เก็บข้อมูลของโลก: โฟลเดอร์จริงผ่าน hope.py หรือ IndexedDB ในเบราว์เซอร์
import { PROVIDERS } from './providers.js';
import { t as tr } from './i18n.js';

export const SCHEMA = 1;

export function uid(prefix = 'id') {
  return prefix + '-' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
}

export function newWorld({ name, avatar, assistant, theme, lang = 'th' }) {
  const roomId = uid('room');
  const asId = uid('as');
  return {
    version: SCHEMA,
    created: new Date().toISOString(),
    user: { name, avatar },
    rooms: [{ id: roomId, name: tr('ห้องของ {name}', { name }), theme, wall: null, floor: null, furniture: defaultFurniture() }],
    currentRoom: roomId,
    characters: [],
    assistants: [{ id: asId, ...assistant }],
    activeAssistant: asId,
    tools: { enabled: ['calc', 'notes', 'stopwatch', 'countdown', 'todo', 'clock', 'chess', 'poker'], offered: ['chess', 'poker'] },
    notes: [],
    todos: [],
    convos: [],
    openConvo: {},
    myBooks: [],
    settings: { quality: 'auto', sound: true, lang, assistantData: true },
  };
}

export function defaultFurniture() {
  return { sofa: true, bed: true, desk: true, rug: true, plants: true, lamp: true, piano: false, arcade: false, telescope: true, tree: true };
}

// ทำให้ข้อมูลเก่า/ไม่ครบใช้ต่อได้ (ไม่โยนทิ้ง)
export function normalize(w) {
  if (!w || w.version !== SCHEMA) return null;
  w.rooms = Array.isArray(w.rooms) && w.rooms.length ? w.rooms : [];
  for (const r of w.rooms) r.furniture = { ...defaultFurniture(), ...(r.furniture || {}) };
  if (!w.rooms.find((r) => r.id === w.currentRoom)) w.currentRoom = w.rooms[0]?.id;
  w.characters ||= [];
  w.assistants ||= [];
  if (!w.assistants.find((a) => a.id === w.activeAssistant)) w.activeAssistant = w.assistants[0]?.id;
  w.tools ||= { enabled: [] };
  if (!Array.isArray(w.tools.enabled)) w.tools.enabled = [];
  // เครื่องมือ/เกมใหม่: เปิดให้ครั้งเดียว ถ้าผู้ใช้ปิดเองทีหลังก็ไม่เปิดกลับ
  w.tools.offered = Array.isArray(w.tools.offered) ? w.tools.offered : [];
  for (const k of ['chess', 'poker']) {
    if (w.tools.offered.includes(k)) continue;
    w.tools.offered.push(k);
    if (!w.tools.enabled.includes(k)) w.tools.enabled.push(k);
  }
  w.notes ||= [];
  w.todos ||= [];
  w.convos = Array.isArray(w.convos) ? w.convos : [];
  w.openConvo ||= {};
  // ย้ายประวัติแชทแบบเก่า (1 ห้องต่อผู้ช่วย) มาเป็นห้องแชทหลายห้อง
  if (w.chats && typeof w.chats === 'object') {
    for (const [as, msgs] of Object.entries(w.chats)) {
      if (!Array.isArray(msgs) || !msgs.length) continue;
      const first = msgs.find((m) => m.role === 'user');
      const now = Date.now();
      w.convos.push({ id: uid('chat'), as, title: titleFrom(first?.content) || tr('บทสนทนาแรก'), created: now, updated: now, messages: msgs });
    }
    delete w.chats;
  }
  w.myBooks = Array.isArray(w.myBooks) ? w.myBooks : [];
  w.settings = { quality: 'auto', sound: true, assistantData: true, ...(w.settings || {}) };
  return w;
}

// ตั้งชื่อห้องแชทจากข้อความแรก
export function titleFrom(text) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  return s.length > 38 ? s.slice(0, 36) + '…' : s;
}

// ------------------------------------------------------------ backends
class FolderBackend {
  constructor(info) { this.mode = 'folder'; this.home = info.home; }
  async load() {
    const r = await fetch('/api/world', { cache: 'no-store' });
    if (!r.ok) throw new Error((await r.json()).error || 'HTTP ' + r.status);
    return (await r.json()).world;
  }
  async save(world) {
    const r = await fetch('/api/world', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(world) });
    if (!r.ok) throw new Error((await r.json()).error || 'HTTP ' + r.status);
  }
  async keyStatus() { return (await fetch('/api/keys', { cache: 'no-store' })).json(); }
  // ลบสำเนารุ่นก่อน (world.prev.json) หลังผู้ใช้ลบข้อมูล
  async forgetBackup() { await fetch('/api/world/prev', { method: 'DELETE' }); }
  // ลบทุกอย่างของผู้ใช้จากเครื่องนี้ รวม key
  async erase() {
    const r = await fetch('/api/world', { method: 'DELETE' });
    if (!r.ok) throw new Error((await r.json()).error || 'HTTP ' + r.status);
  }
  async setKey(provider, key) {
    const r = await fetch('/api/keys', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ provider, key }) });
    if (!r.ok) throw new Error((await r.json()).error);
  }
  async chat(req) {
    const r = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(req) });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || tr('ผู้ช่วยตอบไม่ได้'));
    return data.text;
  }
  // หนังสือของฉัน: ไฟล์อยู่ในโฟลเดอร์ library/ ข้างๆ world.json
  async addBook(file, ext) {
    const r = await fetch('/api/books?ext=' + encodeURIComponent(ext), { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: file });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || 'HTTP ' + r.status);
    return data.file;
  }
  async bookBlob(b) {
    const r = await fetch('/api/books/' + encodeURIComponent(b.file), { cache: 'no-store' });
    if (!r.ok) throw new Error(tr('เปิดไฟล์นี้ไม่ได้'));
    return r.blob();
  }
  bookUrl(b) { return '/api/books/' + encodeURIComponent(b.file); }
  async removeBook(b) { await fetch('/api/books/' + encodeURIComponent(b.file), { method: 'DELETE' }); }
}

const DB = 'hope-world', OS = 'kv';
function idb() {
  return new Promise((res, rej) => {
    const q = indexedDB.open(DB, 1);
    q.onupgradeneeded = () => q.result.createObjectStore(OS);
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
  });
}
async function kv(mode, fn) {
  const db = await idb();
  return new Promise((res, rej) => {
    const tx = db.transaction(OS, mode);
    const q = fn(tx.objectStore(OS));
    tx.oncomplete = () => res(q?.result);
    tx.onerror = () => rej(tx.error);
  });
}

class BrowserBackend {
  constructor() { this.mode = 'browser'; }
  get home() { return tr('เบราว์เซอร์นี้ (IndexedDB)'); }
  async load() { return (await kv('readonly', (s) => s.get('world'))) ?? null; }
  async save(world) { await kv('readwrite', (s) => s.put(structuredClone(world), 'world')); }
  async keys() { return (await kv('readonly', (s) => s.get('keys'))) || {}; }
  async forgetBackup() { /* เบราว์เซอร์ไม่มีสำเนารุ่นก่อน */ }
  async erase() {
    const w = await this.load();
    await kv('readwrite', (s) => {
      s.delete('world'); s.delete('keys');
      for (const b of w?.myBooks || []) s.delete('book:' + b.file);
    });
  }
  // หนังสือของฉันในเบราว์เซอร์: เก็บไฟล์ใน IndexedDB
  async addBook(file, ext) {
    const name = uid('b').replace(/[^a-z0-9]/gi, '') + '.' + ext;
    await kv('readwrite', (s) => s.put(file, 'book:' + name));
    return name;
  }
  async bookBlob(b) {
    const blob = await kv('readonly', (s) => s.get('book:' + b.file));
    if (!blob) throw new Error(tr('เปิดไฟล์นี้ไม่ได้'));
    return blob;
  }
  bookUrl() { return null; }
  async removeBook(b) { await kv('readwrite', (s) => s.delete('book:' + b.file)); }
  async keyStatus() {
    const k = await this.keys();
    return Object.fromEntries(Object.keys(PROVIDERS).map((p) => [p, !!k[p]]));
  }
  async setKey(provider, key) {
    const k = await this.keys();
    if (key) k[provider] = key.trim(); else delete k[provider];
    await kv('readwrite', (s) => s.put(k, 'keys'));
  }
  async chat(req) {
    const key = (await this.keys())[req.provider];
    if (!key) throw new Error(tr('ยังไม่ได้ใส่ API key ของ {p}', { p: tr(PROVIDERS[req.provider].label) }));
    return PROVIDERS[req.provider].direct(key, req);
  }
}

export async function openStore() {
  try {
    const r = await fetch('/api/info', { cache: 'no-store' });
    if (r.ok) {
      const info = await r.json();
      if (info.app === 'hope-world') return new FolderBackend(info);
    }
  } catch { /* ไม่มี hope.py → ใช้เบราว์เซอร์ */ }
  return new BrowserBackend();
}

// บันทึกแบบหน่วงเวลา ไม่ยิงทุกครั้งที่กด
export function makeSaver(store, getWorld, onError) {
  let t = null, busy = Promise.resolve();
  const flush = () => {
    clearTimeout(t); t = null;
    busy = busy.then(() => store.save(getWorld())).catch(onError);
    return busy;
  };
  return { soon() { clearTimeout(t); t = setTimeout(flush, 500); }, now: flush };
}
