// สองภาษา: ข้อความไทยเป็นต้นฉบับ (ใช้เป็น key) และแปลเป็นอังกฤษจากตารางนี้
// t('สวัสดี {name}', { name }) → ภาษาที่เลือกอยู่
const KEY = 'hope.lang';
const listeners = new Set();

function detect() {
  try { const v = localStorage.getItem(KEY); if (v === 'th' || v === 'en') return v; } catch { /* ไม่มี storage */ }
  return /^th\b/i.test(navigator.language || '') ? 'th' : 'en';
}
let lang = detect();

export const getLang = () => lang;
export const locale = () => (lang === 'en' ? 'en-GB' : 'th-TH');
export function setLang(l) {
  if (l !== 'th' && l !== 'en') return;
  lang = l;
  try { localStorage.setItem(KEY, l); } catch { /* โหมดส่วนตัว */ }
  document.documentElement.lang = l;
  listeners.forEach((fn) => fn(l));
}
export const onLang = (fn) => listeners.add(fn);

export function t(s, vars) {
  let out = lang === 'en' ? (EN[s] ?? s) : s;
  if (vars) out = out.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  return out;
}
export const hasEN = (s) => s in EN;

// ข้อความที่อยู่ใน HTML: <x data-i18n="ข้อความไทย">
export function applyStatic(root = document) {
  document.documentElement.lang = lang;
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); el.setAttribute('aria-label', el.title); });
}

export const EN = {
  // ---- โครงหลัก
  'กำลังจุดแสงแห่งความหวัง…': 'Lighting the glow of hope…',
  'ห้องของฉัน': 'My room',
  'ตั้งค่า': 'Settings',
  'เครื่องมือ': 'Tools',
  'ผู้ช่วย': 'Assistant',
  'ห้องสมุด': 'Library',
  'แต่งห้อง': 'Decorate',
  'โมดูล': 'Modules',
  'ปิด': 'Close',
  'ย้อนกลับ': 'Back',
  'ต่อไป': 'Next',
  'เครื่องนี้เปิด 3D (WebGL) ไม่ได้ · ลองเปิดด้วย Chrome, Edge หรือ Safari รุ่นใหม่': 'This device cannot run 3D (WebGL). Try a recent Chrome, Edge or Safari.',
  'อ่านข้อมูลไม่ได้: {msg}': 'Could not read your data: {msg}',
  'บันทึกไม่สำเร็จ: {msg}': 'Could not save: {msg}',
  'ลากเพื่อหมุนมุมมอง · แตะสิ่งของในห้องเพื่อใช้งาน': 'Drag to look around · tap things in the room to use them',
  'ยินดีต้อนรับสู่โลกแห่งความหวัง {name} ✦': 'Welcome to the world of hope, {name} ✦',
  'ยินดีต้อนรับกลับ {name} ✦': 'Welcome back, {name} ✦',
  'สิ่งที่ต้องทำ {n} รายการ': '{n} to-dos left',
  'แตะเพื่อเปิดเครื่องมือ': 'Tap to open tools',
  'จุดกำเนิดของ Hope': 'Where Hope began',
  'ห้องของ {name}': "{name}'s room",
  'คุณ': 'You',
  'ภาษา': 'Language',

  // ---- สร้างผู้ใช้
  'ยินดีต้อนรับสู่': 'Welcome to',
  'โลกแห่งความหวังที่เป็นของคุณคนเดียว มีห้องที่แต่งได้ตามใจ ตัวละครของคุณ ผู้ช่วยส่วนตัว และเครื่องมือที่ใช้ทุกวัน': 'A world of hope that is yours alone: a room you can decorate, your own character, a personal assistant and everyday tools.',
  'ยังไม่มีโลกในเครื่องนี้': 'No world on this device yet',
  'จะสร้างไว้ที่: {path}': 'It will be created at: {path}',
  'เปิดแบบเว็บ ข้อมูลอยู่ในเบราว์เซอร์นี้ · สำรองได้จากเมนูตั้งค่า': 'Running as a web page, so your data lives in this browser. Back it up from Settings.',
  'มีไฟล์สำรองอยู่แล้ว? นำเข้า': 'Have a backup? Import it',
  'เราเรียกคุณว่าอะไรดี': 'What should we call you?',
  'ชื่อของคุณ': 'Your name',
  'ชื่อเล่นก็ได้': 'A nickname is fine',
  'หน้าตาของคุณ': 'Your look',
  'ดูตัวละครจริงในห้องด้านหลังได้เลย': 'Watch your character change in the room behind',
  'ผู้ช่วยส่วนตัว': 'Your personal assistant',
  'ผู้ช่วยจะลอยอยู่ข้างคุณ คุยด้วยผ่าน AI ที่คุณใช้ประจำ': 'Your assistant floats beside you and talks through the AI you already use',
  'เลือกบรรยากาศห้อง': 'Pick a room mood',
  'เปลี่ยนทีหลังได้เสมอที่เมนู 🎨 แต่งห้อง': 'You can always change it later under 🎨 Decorate',
  'เริ่มสร้างโลก': 'Create my world',
  'เข้าสู่โลกของฉัน ✦': 'Enter my world ✦',
  'ใส่ชื่อก่อนนะ': 'Please enter a name first',
  'สร้างโลกของ {name} แล้ว · ข้อมูลอยู่ที่ {path}': "{name}'s world is ready · saved at {path}",
  'โฮป': 'Hope',
  'อบอุ่น ร่าเริง ชอบให้กำลังใจ': 'Warm, cheerful and encouraging',

  // ---- ตัวแต่งตัวละคร
  'ผม': 'Hair', 'หน้า': 'Face', 'ชุด': 'Outfit', 'ของแต่ง': 'Accessory', '🎲 สุ่ม': '🎲 Random',
  'ทรงผม': 'Hairstyle', 'สีผม': 'Hair color', 'สีผิว': 'Skin tone', 'ดวงตา': 'Eyes',
  'สีเสื้อ': 'Top color', 'สีกางเกง/กระโปรง': 'Bottom color',
  'สั้น': 'Short', 'บ๊อบ': 'Bob', 'ชี้ฟู': 'Spiky', 'ยาว': 'Long', 'มวยจุก': 'Bun', 'แกละ': 'Pigtails', 'หมวกแก๊ป': 'Cap', 'ไม่มี': 'None',
  'ฮู้ดดี้': 'Hoodie', 'แจ็กเก็ต': 'Jacket', 'เดรส': 'Dress', 'เอี๊ยม': 'Overalls',
  'กลมโต': 'Round', 'ยิ้มตา': 'Smiling', 'คม': 'Sharp',
  'แว่น': 'Glasses', 'หูฟัง': 'Headphones', 'หูแมว': 'Cat ears', 'กิ๊บดาว': 'Star clip',
  'ดวงแสง': 'Light orb', 'แมว': 'Cat', 'หุ่นยนต์': 'Robot', 'กระต่าย': 'Bunny',

  // ---- ตัวแต่งผู้ช่วย
  'ชื่อผู้ช่วย': 'Assistant name', 'ร่าง': 'Form', 'สี': 'Color',
  'บุคลิก (ผู้ช่วยจะพูดตามนี้)': 'Personality (how your assistant talks)',
  'เช่น ใจเย็น ชอบมุก พูดสั้น': 'e.g. calm, playful, short answers',
  'AI ที่ใช้': 'AI provider',
  'ใส่ API key ทีหลังได้ที่ ⚙ ตั้งค่า': 'You can add the API key later in ⚙ Settings',
  'โมเดล (ว่างไว้ = ค่าแนะนำ)': 'Model (leave empty for the default)',
  'ขนาดโมเดล': 'Model size',
  'แนะนำ': 'Default',
  'เล็ก': 'Small',
  'ใหญ่': 'Large',
  'เปลี่ยนโมเดลแล้ว': 'Model changed',
  'ชื่อโมเดล (กำหนดเอง)': 'Model name (custom)',
  'ค่าแนะนำ (เร็ว)': 'Recommended (fast)',
  'เล็ก (เร็ว ประหยัด)': 'Small (fast, cheap)',
  'กลาง': 'Medium',
  'ใหญ่ (ฉลาดสุด ช้ากว่า)': 'Large (smartest, slower)',
  'กำหนดเอง…': 'Custom…',
  'OpenRouter (หลายโมเดล)': 'OpenRouter (many models)',
  'sk-ant-…  ได้ที่ console.anthropic.com': 'sk-ant-…  from console.anthropic.com',
  'sk-…  ได้ที่ platform.openai.com': 'sk-…  from platform.openai.com',
  'AIza…  ได้ที่ aistudio.google.com': 'AIza…  from aistudio.google.com',
  'sk-or-…  ได้ที่ openrouter.ai': 'sk-or-…  from openrouter.ai',

  // ---- บรรยากาศ / เฟอร์นิเจอร์
  'ดำมินิมอล': 'Minimal black', 'สนธยา': 'Twilight', 'ซากุระรุ่งอรุณ': 'Sakura dawn', 'ป่ามินต์': 'Mint forest', 'นีออนเที่ยงคืน': 'Midnight neon', 'คาเฟ่โกโก้': 'Cocoa café',
  'โซฟา': 'Sofa', 'เตียง': 'Bed', 'โต๊ะทำงาน': 'Desk', 'พรม': 'Rug', 'ต้นไม้': 'Plants', 'โคมไฟ': 'Lamp', 'กล้องดูดาว': 'Telescope', 'เปียโน': 'Piano', 'ตู้เกม': 'Arcade', 'ต้นคริสต์มาส': 'Christmas tree',
  'ใช้ key ของ {p} ที่ใส่ไว้แล้ว': 'Using the {p} key you already added',
  // ---- แชทหลายห้อง + ผู้ช่วยจัดการข้อมูล (0.4)
  '"{f}" เปิดในชั้นไม่ได้ (รับ txt md pdf png jpg webp)': '"{f}" cannot go on the shelf (txt md pdf png jpg webp only)',
  '"{f}" ใหญ่เกิน 30 MB': '"{f}" is larger than 30 MB',
  '(เลิกทำแล้ว)': '(undone)', '(ไม่มีชื่อ)': '(untitled)', '{n} ข้อความ': '{n} messages',
  '+ นำเข้าไฟล์': '+ Import files', '← กลับไปคุย': '← Back to chat', '✅ สิ่งที่ต้องทำ': '✅ To-dos',
  'เปลี่ยนชื่อ': 'Rename', 'เปลี่ยนชื่อห้องแชทเป็น "{t}"': 'Rename chat to "{t}"', 'เปลี่ยนธีมห้องเป็น {t}': 'Change room theme to {t}',
  'เปิด{t}': 'Open {t}', 'เปิดไฟล์นี้ไม่ได้': 'Could not open this file',
  'เปิดไว้: รายการโน้ต (ชื่อ+ต้นข้อความ) สิ่งที่ต้องทำ และชื่อห้องแชท จะถูกส่งไปกับข้อความถึง AI · ลบอะไรต้องกดยืนยันเองทุกครั้ง': 'When on, your note titles (with a short preview), to-dos and chat names are sent with your messages to the AI · deleting always needs your confirmation',
  'เปิดศูนย์ข้อมูลของฉัน': 'Open my data centre', 'เปิดหนังสือ "{t}"': 'Open book "{t}"',
  'เพิ่มโน้ต "{t}"': 'Add note "{t}"', 'เพิ่มสิ่งที่ต้องทำ "{t}"': 'Add to-do "{t}"',
  'เลิกทำ': 'Undo', 'เลิกทำแล้ว': 'Undone', 'แก้โน้ต "{t}"': 'Edit note "{t}"', 'แก้สิ่งที่ต้องทำเป็น "{t}"': 'Change to-do to "{t}"',
  'แชทใหม่': 'New chat', 'แตะเพื่อเปลี่ยนชื่อ': 'Tap to rename', 'โน้ตใหม่': 'New note',
  'ให้ผู้ช่วยเห็นและจัดการโน้ต สิ่งที่ต้องทำ และห้องแชทตามที่คุย': 'Let assistants see and manage notes, to-dos and chats when you ask',
  'ใหม่': 'New', 'ไม่ได้ทำ': 'Not done', 'ไม่พบโน้ตที่ตรงกับคำค้น': 'No notes match your search', 'ไม่พบรายการนี้แล้ว': 'This item no longer exists',
  'ไม่พบห้องแชทที่ตรงกับคำค้น': 'No chats match your search', 'ขยาย': 'Expand', 'ค้นหาโน้ต…': 'Search notes…',
  'ค้นหาชื่อห้องหรือข้อความ…': 'Search chat names or messages…', 'จัดให้แล้ว ✦': 'Done ✦', 'ชื่อหนังสือ': 'Book title', 'ชื่อห้องแชท': 'Chat name',
  'ทำเครื่องหมายเสร็จ "{t}"': 'Mark "{t}" as done', 'ทำแล้ว': 'Done', 'บทสนทนาแรก': 'First chat',
  'ผู้ช่วยของห้องนี้ถูกลบแล้ว · ส่งออกเป็นไฟล์ได้': "This chat's assistant was deleted · you can still export it", 'ผู้ช่วยที่ลบไปแล้ว': 'Deleted assistant',
  'ยกเลิกเครื่องหมายเสร็จ "{t}"': 'Mark "{t}" as not done', 'ยังไม่มีโน้ต · บอกผู้ช่วยให้จดได้เลย': 'No notes yet · just ask your assistant to write one',
  'ยังไม่มีรายการที่เสร็จ': 'Nothing is done yet', 'ยังไม่มีสิ่งที่ต้องทำ · บอกผู้ช่วยให้เพิ่มได้เลย': 'No to-dos yet · just ask your assistant to add one',
  'ยังไม่มีห้องแชท': 'No chats yet', 'ยังไม่มีห้องแชท · กด ＋ ใหม่ เพื่อเริ่มคุย': 'No chats yet · press ＋ New to start one',
  'ยืนยัน': 'Confirm', 'ลบ "{t}" ออกจากชั้นและจากเครื่องนี้?': 'Remove "{t}" from the shelf and from this device?',
  'ลบโน้ต "{t}"': 'Delete note "{t}"', 'ลบโน้ต "{t}"?': 'Delete note "{t}"?', 'ลบที่เสร็จแล้ว': 'Delete finished',
  'ลบสิ่งที่ต้องทำ "{t}"': 'Delete to-do "{t}"', 'ลบสิ่งที่ต้องทำที่เสร็จแล้ว {n} รายการ': 'Delete {n} finished to-dos', 'ลบสิ่งที่ต้องทำที่เสร็จแล้ว {n} รายการ?': 'Delete {n} finished to-dos?',
  'ลบห้องแชท "{t}"': 'Delete chat "{t}"', 'ลบห้องแชท "{t}" ({n} ข้อความ)? กู้คืนไม่ได้': 'Delete chat "{t}" ({n} messages)? This cannot be undone',
  'ลากไฟล์มาวางที่นี่ หรือกด + นำเข้าไฟล์ · txt md pdf png jpg webp · ไฟล์ละไม่เกิน 30 MB': 'Drop files here or press + Import files · txt md pdf png jpg webp · up to 30 MB each',
  'วางหนังสือ {n} เล่มบนชั้นแล้ว': 'Put {n} book(s) on the shelf', 'ส่งออกเป็นไฟล์': 'Export as file', 'ส่งออกโน้ตทั้งหมด (.md)': 'Export all notes (.md)',
  'สร้างห้องแชทใหม่ "{t}"': 'Create new chat "{t}"', 'หนังสือของฉัน': 'My books', 'ห้องแชท': 'Chats', 'ห้องแชทใหม่': 'New chat', 'ห้องแชททั้งหมด': 'All chats',
  'อ่านถึง {p}%': 'read {p}%', '💬 แชท': '💬 Chats', '📚 ชั้นของฉัน': '📚 My shelf', '📚 หนังสือ': '📚 Books', '📝 โน้ต': '📝 Notes',
  '🗂 ข้อมูลของฉัน': '🗂 My data', '🗂 ทั้งหมด': '🗂 Everything',
  'วาง key ของเจ้าไหนก็ได้ แอปดูออกเองว่าเป็นของใคร': 'Paste a key from any provider. The app can tell which one it is',
  'นี่คือ key ของ {p} · บันทึกให้ {p} แล้ว': 'This is a {p} key · saved for {p}',
  '🎄 ใกล้คริสต์มาสแล้ว ขอให้เดือนนี้อบอุ่นนะ': '🎄 Christmas is almost here. Wishing you a warm month',

  // ---- แผง
  '🧰 เครื่องมือ': '🧰 Tools', '✦ ผู้ช่วย': '✦ Assistant', '🎨 แต่งห้อง': '🎨 Decorate', '🧩 โมดูลของฉัน': '🧩 My modules', '⚙ ตั้งค่า': '⚙ Settings',
  'ยังไม่ได้เปิดเครื่องมือ · เปิดได้ที่ 🧩 โมดูล': 'No tools enabled yet · turn some on in 🧩 Modules',
  'ยังไม่มีผู้ช่วย · เพิ่มได้ที่ 🧩 โมดูล': 'No assistant yet · add one in 🧩 Modules',
  'ยังไม่ได้เชื่อม {p}': '{p} is not connected yet',
  'ใส่ API key ครั้งเดียว เก็บไว้ในโฟลเดอร์ข้อมูลของคุณ ไม่ส่งให้เบราว์เซอร์': 'Enter your API key once. It stays in your data folder and is never sent to the browser.',
  'ใส่ API key ครั้งเดียว เก็บไว้ในเบราว์เซอร์นี้เท่านั้น': 'Enter your API key once. It is stored in this browser only.',
  'สวัสดี {name}! ฉันคือ {as} ✦ วันนี้มีอะไรให้ช่วยไหม': 'Hi {name}! I am {as} ✦ How can I help today?',
  'พิมพ์ข้อความ… (Enter ส่ง · Shift+Enter ขึ้นบรรทัด)': 'Type a message… (Enter to send · Shift+Enter for a new line)',
  'ส่ง': 'Send', '(ไม่มีคำตอบ)': '(no reply)', 'ล้างบทสนทนา': 'Clear chat',
  'ล้างบทสนทนากับ {name}?': 'Clear the chat with {name}?',
  'API key ของ {p}': '{p} API key', 'บันทึก': 'Save', 'บันทึก key แล้ว': 'Key saved',
  '← ชั้นหนังสือ': '← Bookshelf', 'เปิดหนังสือเล่มนี้ไม่ได้': 'Could not open this book', 'กำลังเปิดหนังสือ…': 'Opening the book…',
  'บรรยากาศ': 'Mood', 'สีห้อง': 'Colors', 'ของในห้อง': 'Furniture', 'ห้องทั้งหมด': 'Rooms',
  'สีผนัง': 'Wall color', 'สีพื้น': 'Floor color', 'ใช้สีตามบรรยากาศ': 'Use the mood colors',
  'ชั้นหนังสือ LibraryStoryHope อยู่ทุกห้องเสมอ': 'The LibraryStoryHope shelf is in every room',
  'แต่ละห้องจำบรรยากาศและของในห้องแยกกัน': 'Each room remembers its own mood and furniture',
  'อยู่ห้องนี้': 'You are here', 'ไป': 'Go', 'ลบห้อง "{name}"?': 'Delete the room "{name}"?',
  '+ สร้างห้องใหม่': '+ New room', 'ห้องใหม่ {n}': 'New room {n}',
  'ตัวฉัน': 'Me', 'ตัวละคร': 'Characters', 'ชื่อ': 'Name', 'ชื่อตัวละคร': 'Character name',
  '← ตัวละครทั้งหมด': '← All characters', '← ผู้ช่วยทั้งหมด': '← All assistants',
  'เพื่อนที่เดินเล่นอยู่ในห้องของคุณ (สูงสุด 6 ตัว)': 'Friends who wander around your room (up to 6)',
  'แก้': 'Edit', 'ลบ {name}?': 'Delete {name}?', '+ เพิ่มตัวละคร': '+ Add character', 'เพื่อน {n}': 'Friend {n}',
  'ผู้ช่วยคือ agent ส่วนตัว แต่ละตัวมีบุคลิกและ AI ของตัวเอง · ตัวที่เลือกจะลอยอยู่ข้างคุณ': 'Assistants are your personal agents, each with its own personality and AI. The active one floats beside you.',
  'ตัวหลัก': 'Active', 'ใช้': 'Use', 'ลบผู้ช่วย {name} และบทสนทนา?': 'Delete the assistant {name} and its chat?',
  '+ เพิ่มผู้ช่วย': '+ Add assistant', 'ผู้ช่วย {n}': 'Assistant {n}',
  'เลือกเครื่องมือที่อยากให้อยู่ในเมนู 🧰': 'Choose which tools appear in 🧰',
  'ที่เก็บข้อมูล': 'Storage', '📁 โฟลเดอร์': '📁 Folder', '🌐 เบราว์เซอร์': '🌐 Browser',
  'ถ้าล้างข้อมูลเว็บ โลกจะหาย · สำรองไว้เป็นระยะ': 'Clearing site data deletes your world, so back up now and then',
  'เชื่อม AI (cloud provider)': 'Connect AI (cloud providers)', '✓ เชื่อมแล้ว': '✓ Connected', 'ยังไม่เชื่อม': 'Not connected',
  'เปลี่ยน': 'Change', 'ใส่ key': 'Add key', 'ลบ key ของ {p}?': 'Remove the {p} key?',
  'อื่นๆ': 'More', 'เสียงแจ้งเตือน': 'Alert sounds', 'มุมมองเริ่มต้น': 'Reset view', 'เปิดการแจ้งเตือน': 'Allow notifications',
  'สำรองข้อมูล': 'Backup', 'ส่งออกไฟล์สำรอง': 'Export backup', 'นำเข้าไฟล์สำรอง': 'Import backup',
  'ไฟล์สำรองไม่มี API key และไฟล์หนังสือที่นำเข้า (หนังสืออยู่ในโฟลเดอร์ library)': 'Backups never include your API keys or imported book files (books stay in the library folder)',
  'ติดตั้งเป็นแอป': 'Install as an app',
  'Windows/Mac/Linux: ปุ่มติดตั้งในแถบที่อยู่ของ Chrome หรือ Edge · Android: เมนู ⋮ → ติดตั้งแอป · iPhone/iPad: ปุ่มแชร์ → เพิ่มไปยังหน้าจอโฮม': 'Windows/Mac/Linux: the install button in the Chrome or Edge address bar · Android: ⋮ menu → Install app · iPhone/iPad: Share → Add to Home Screen',
  'เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือน': 'This browser does not support notifications',
  'เปิดการแจ้งเตือนแล้ว': 'Notifications are on', 'ไม่ได้รับอนุญาตให้แจ้งเตือน': 'Notifications were not allowed',
  'ไม่ใช่ไฟล์สำรองของ Hope World': 'This is not a Hope World backup',
  'แทนที่โลกปัจจุบันด้วยไฟล์สำรองนี้?': 'Replace your current world with this backup?',
  'นำเข้าโลกของ {name} แล้ว': "Imported {name}'s world",

  // ---- แตะของในห้อง
  'ความหวังเล็กๆ ก็ส่องทางได้ไกล': 'Even a small hope lights a long way',
  'วันนี้ไม่ต้องสมบูรณ์แบบ แค่ไปต่อก็พอ': 'Today does not need to be perfect, just keep going',
  'ทุกอย่างที่สร้างด้วยความหวังไม่เคยสูญเปล่า': 'Nothing made with hope is ever wasted',
  'พักบ้างก็ได้ ดาวยังรออยู่ตรงนี้': 'Rest a little, the stars will wait',
  'เริ่มใหม่ได้เสมอ': 'You can always begin again',
  '🔭 เกาะลอยฟ้าเหล่านั้นคือความหวังของใครสักคน': '🔭 Each floating island is somebody’s hope',
  '🛋 นั่งพักสักครู่นะ': '🛋 Take a short rest',
  '🕹 ตู้เกมยังซ่อมอยู่ · เร็วๆ นี้': '🕹 The arcade is being fixed · coming soon',

  // ---- เครื่องมือ
  'เครื่องคิดเลข': 'Calculator', 'โน้ต': 'Notes', 'จับเวลา': 'Stopwatch', 'นับถอยหลัง': 'Countdown', 'สิ่งที่ต้องทำ': 'To-do', 'นาฬิกาโลก': 'World clock',
  'พิมพ์จากคีย์บอร์ดได้ · รองรับ ( ) ^ % sqrt π': 'Keyboard works too · supports ( ) ^ % sqrt π',
  '+ โน้ตใหม่': '+ New note', 'ค้นหาโน้ต': 'Search notes', 'ไม่พบโน้ต': 'No matching notes',
  'ยังไม่มีโน้ต · เขียนอะไรก็ได้ เก็บไว้ในโลกของคุณ': 'No notes yet · write anything, it stays in your world',
  'ไม่มีชื่อ': 'Untitled', '← ทั้งหมด': '← All', 'ลบ': 'Delete', 'ชื่อโน้ต': 'Note title', 'เนื้อหา': 'Content',
  'บันทึกให้อัตโนมัติ': 'Saved automatically', 'ลบโน้ตนี้?': 'Delete this note?',
  'เริ่ม': 'Start', 'หยุด': 'Stop', 'รอบ': 'Lap', 'รีเซ็ต': 'Reset', 'รอบ {n}': 'Lap {n}',
  'กด "รอบ" ระหว่างจับเวลา': 'Press "Lap" while timing',
  '{m} นาที': '{m} min', 'ชม.': 'h', 'นาที': 'min', 'วิ': 's', 'ชั่วโมง': 'Hours', 'วินาที': 'Seconds',
  'ชื่อการนับ (ขึ้นตอนหมดเวลา)': 'Label (shown when time is up)', 'เช่น ต้มไข่ · พักสายตา': 'e.g. boil eggs · rest your eyes',
  'ยกเลิก': 'Cancel', 'พัก': 'Pause', 'ต่อ': 'Resume', 'ตั้งเวลาก่อน': 'Set a time first',
  'นับต่อแม้ปิดแผงนี้ · หมดเวลาจะมีเสียง สั่น และแจ้งเตือน': 'Keeps counting when this panel is closed · rings, vibrates and notifies when done',
  'หมดเวลาแล้ว': 'Time is up',
  'เพิ่มสิ่งที่ต้องทำ แล้วกด Enter': 'Add a to-do and press Enter', 'เพิ่ม': 'Add',
  'ทั้งหมด': 'All', 'ยังไม่เสร็จ': 'Open', 'เสร็จแล้ว': 'Done', 'ว่างอยู่ · วันนี้อยากทำอะไรดี': 'All clear · what would you like to do today?',
  'กรุงเทพฯ': 'Bangkok', 'โตเกียว': 'Tokyo', 'ลอนดอน': 'London', 'นิวยอร์ก': 'New York', 'ลอสแอนเจลิส': 'Los Angeles', 'ซิดนีย์': 'Sydney',
  // ข้อความจากเครื่องคิดเลข
  'ตัวเลขผิดรูป': 'Malformed number', 'ไม่รู้จัก {w}': 'Unknown: {w}', 'ไม่รู้จักเครื่องหมาย {c}': 'Unknown symbol: {c}',
  'สูตรไม่ครบ': 'Incomplete expression', 'ขาดเครื่องหมาย': 'Missing operator', 'วงเล็บไม่ครบ': 'Unbalanced parentheses',
  'ใส่ % หลังตัวเลข': 'Put % after a number', 'หารด้วยศูนย์หรือค่าเกินขอบเขต': 'Division by zero or out of range',

  // ---- ข้อมูลของฉัน
  'ลบข้อความนี้': 'Delete this message',
  'ลบ key ออกจากเครื่องแล้ว · ถ้าจะยกเลิก key ถาวร ให้กด "ยกเลิกที่ผู้ให้บริการ"': 'Key removed from this device · to revoke it for good, use the provider links below',
  'ลบ key ในแอป = ลบออกจากเครื่องนี้ · ยกเลิก key ถาวรทำได้ที่หน้าเว็บของผู้ให้บริการ:': 'Removing a key here deletes it from this device. To revoke it for good, visit the provider:',
  'ข้อมูลของฉัน': 'My data',
  'ทุกอย่างอยู่บนเครื่องนี้เท่านั้น · ข้อความที่คุยกับผู้ช่วยจะถูกส่งไปประมวลผลที่ AI ที่คุณเลือก': 'Everything stays on this device. Only what you say to your assistant is sent to the AI you chose.',
  'อยากมีสำเนาบน cloud ของตัวเอง: ส่งออกไฟล์สำรองไปเก็บใน Google Drive / OneDrive / iCloud หรือเปิดด้วย python hope.py --home "โฟลเดอร์ที่ซิงก์" (key จะซิงก์ไปด้วย)': 'Want a copy in your own cloud? Export a backup to Google Drive / OneDrive / iCloud, or start with python hope.py --home "a synced folder" (your keys will sync too).',
  'ลบโลกทั้งหมดจากเครื่องนี้': 'Delete my whole world from this device',
  'บทสนทนา': 'Chats', 'ลบทั้งหมด': 'Delete all', 'ลบแล้ว': 'Deleted',
  'ลบ{what}ทั้งหมด {n} รายการ? กู้คืนไม่ได้': 'Delete all {n} {what}? This cannot be undone.',
  'จะลบโลก ตัวละคร ผู้ช่วย ห้องแชท โน้ต หนังสือที่นำเข้า และ API key ทั้งหมดจากเครื่องนี้ กู้คืนไม่ได้\nพิมพ์ชื่อของคุณ "{name}" เพื่อยืนยัน': 'This deletes your world, characters, assistants, chats, notes, imported books and API keys from this device. It cannot be undone.\nType your name "{name}" to confirm.',
  'ชื่อไม่ตรง ยังไม่ได้ลบอะไร': 'Name did not match. Nothing was deleted.',
  'แก้ข้อความ': 'Edit text',

  // ---- ผู้ช่วย / ที่เก็บ
  '(ผู้ช่วยปฏิเสธคำขอนี้)': '(the assistant declined this request)',
  'ยังไม่ได้ใส่ API key ของ {p}': 'No API key for {p} yet',
  'ผู้ช่วยตอบไม่ได้': 'The assistant could not reply',
  'เบราว์เซอร์นี้ (IndexedDB)': 'this browser (IndexedDB)',

  // ---- แป้นพิมพ์บนจอ
  'แป้นพิมพ์บนจอ': 'On-screen keyboard', 'แตะช่องที่จะพิมพ์ก่อน': 'Tap the field you want to type in first',
  'ปิดแป้นพิมพ์': 'Close keyboard', 'เว้นวรรค': 'space',

  // ---- เกม
  'หมากรุก': 'Chess', 'โป๊กเกอร์': 'Poker',
  'โหมด': 'Mode', 'ระดับ': 'Level', 'ฝ่าย': 'Side',
  'เล่นกับคอมพิวเตอร์': 'Play the computer', '2 คน เครื่องเดียว': '2 players, one device',
  'ง่าย': 'Easy', 'ปกติ': 'Normal', 'ยาก': 'Hard',
  'เล่นฝ่ายขาว': 'Play white', 'เล่นฝ่ายดำ': 'Play black', 'ขาว': 'White', 'ดำ': 'Black',
  'เกมใหม่': 'New game', 'ถอยหลัง': 'Take back', 'หมุนกระดาน': 'Flip board',
  'รุกจน! คุณชนะ 🎉': 'Checkmate! You win 🎉', 'รุกจน · คอมพิวเตอร์ชนะ ลองใหม่นะ': 'Checkmate · the computer wins. Try again!',
  'รุกจน! {who} ชนะ': 'Checkmate! {who} wins', 'อับ · เสมอ': 'Stalemate · draw',
  'เสมอ (ไม่มีการกินหรือเดินเบี้ย 50 ตา)': 'Draw (50 moves without a capture or pawn move)',
  'เสมอ (ตำแหน่งซ้ำ 3 ครั้ง)': 'Draw (threefold repetition)', 'เสมอ (หมากเหลือไม่พอรุกจน)': 'Draw (not enough material)',
  'รุก!': 'Check!', 'คอมพิวเตอร์กำลังคิด…': 'The computer is thinking…',
  'ตาของคุณ': 'Your move', 'ตาคอมพิวเตอร์': "Computer's move", 'ตาของฝ่าย{who}': '{who} to move',
  'เลื่อนขั้นเป็น': 'Promote to',
  'ไพ่สูง': 'High card', 'หนึ่งคู่': 'One pair', 'สองคู่': 'Two pair', 'ตอง': 'Three of a kind', 'สเตรท': 'Straight',
  'ฟลัช': 'Flush', 'ฟูลเฮาส์': 'Full house', 'โฟร์การ์ด': 'Four of a kind', 'สเตรทฟลัช': 'Straight flush',
  'บลายด์เล็ก': 'Small blind', 'บลายด์ใหญ่': 'Big blind', 'หมอบ': 'Fold', 'เช็ก': 'Check', 'ตาม': 'Call', 'เพิ่มเดิมพัน': 'Raise',
  'มิโกะ': 'Miko', 'ทาโร่': 'Taro', 'ลูน่า': 'Luna',
  'ชิปเล่นๆ ไม่ใช่เงินจริง · ไม่มีการซื้อหรือแลกอะไรทั้งสิ้น': 'Play chips only, not real money · nothing to buy or exchange',
  'หมดชิป': 'Out of chips', 'ออลอิน': 'All in', 'กองกลาง {n}': 'Pot {n}', 'มือคุณตอนนี้: {hand}': 'Your hand now: {hand}',
  'ผู้ชนะ: {w}': 'Winner: {w}', 'คุณกวาดทั้งโต๊ะ! 🏆': 'You cleared the table! 🏆', 'ชิปหมดแล้ว เริ่มใหม่ได้เลย': 'Out of chips. Start a new table any time.',
  'เริ่มโต๊ะใหม่ (ชิป 1000)': 'New table (1000 chips)', 'แจกไพ่': 'Deal', 'ตาต่อไป': 'Next hand', 'รีเซ็ตชิป': 'Reset chips',
  '{who} กำลังคิด…': '{who} is thinking…', 'ตาม {n}': 'Call {n}', 'ยอดเพิ่ม': 'Raise amount', 'เพิ่มเป็น {n}': 'Raise to {n}',
  'กอง': 'pot', 'เต็มกอง': 'Pot', 'ออลอิน {n}': 'All in {n}',
};
