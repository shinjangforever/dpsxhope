// เปิดได้แม้ออฟไลน์: ดึงของใหม่ก่อนเสมอ ถ้าออฟไลน์ค่อยใช้ที่เก็บไว้ (ไม่แคช /api)
const CACHE = 'hope-world-0.4.1';
const SHELL = [
  './', 'index.html', 'style.css', 'manifest.webmanifest', 'icon.svg', 'icon-512.png',
  'vendor/three.module.min.js', 'vendor/OrbitControls.js',
  'js/main.js', 'js/world.js', 'js/avatar.js', 'js/store.js', 'js/tools.js', 'js/calc.js', 'js/providers.js', 'js/i18n.js', 'js/props.js', 'js/chat.js', 'js/actions.js', 'js/mydata.js', 'js/games.js', 'js/vkbd.js', 'js/kbd/layouts.js', 'js/games/chess.js', 'js/games/poker.js',
  '../library/story-hope/books.json',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  e.respondWith(caches.open(CACHE).then(async (c) => {
    try {
      const r = await fetch(e.request, { cache: 'no-cache' });
      if (r.ok) c.put(e.request, r.clone());
      return r;
    } catch {
      return (await c.match(e.request)) || Response.error();
    }
  }));
});
