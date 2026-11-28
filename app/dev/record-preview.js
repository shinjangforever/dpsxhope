// อัดคลิปพรีวิว Hope World จากโลกจริง (ใช้ตอนทำคลิป ไม่ถูกโหลดในการใช้งานปกติ)
// วิธีใช้: เปิดแอปที่มีโลกแล้ว ตั้งหน้าจอ 1280x720 รัน python tools/receive.py out.webm
// แล้วใน console: (await import('./dev/record-preview.js')).record()
// ทีละเฟรม (คมและเวลาแม่นกว่า): record({ frames: true }) แล้วเรียก window.__step(i) → JPEG dataURL ของเฟรมที่ i (30 fps) แล้วต่อด้วย ffmpeg
// ภาพปก: python tools/receive.py poster.png แล้ว (await import('./dev/record-preview.js')).poster()
import * as THREE from 'three';
import { randomAvatar } from '../js/avatar.js';

const W = 1280, H = 720, FPS = 30;
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const V = (a) => new THREE.Vector3(...a);

// บทกล้อง: [วินาที, ตำแหน่งกล้อง, จุดที่มอง]
const KEYS = [
  [0, [26, 17, 8], [-0.5, 1.2, -0.5]],
  [6, [12, 10, 19], [-0.5, 1.3, -0.5]],
  [8.5, [5.2, 2.6, 5.6], [1.6, 1.5, 0.6]],
  [13, [-1.0, 2.4, 6.0], [1.4, 1.5, 0.4]],
  [15, [16, 12, 14], [-0.5, 1.2, -0.5]],
  [24, [10, 9, 18], [-0.5, 1.2, -0.5]],
  [26.5, [-2.2, 2.9, 0.6], [-6.4, 2.5, -1.8]],
  [31, [-2.6, 3.4, -3.6], [-6.4, 2.4, -1.6]],
  [33.5, [5.4, 2.6, -1.2], [3.6, 1.6, -4.8]],
  [38, [2.0, 2.4, -1.0], [3.4, 1.6, -4.8]],
  [40.5, [4.6, 3.6, 4.2], [1.6, 2.2, 0.8]],
  [45, [3.2, 3.2, 5.0], [1.4, 2.2, 0.6]],
  [47.5, [20, 13, 22], [-0.5, 0.5, -0.5]],
  [54, [44, 26, 46], [-0.5, -1, -0.5]],
];
// [เริ่ม, จบ, หัวข้อไทย, หัวข้ออังกฤษ, รายละเอียดไทย, รายละเอียดอังกฤษ, แบบ]
const CAPTIONS = [
  [0.6, 6, 'Hope World', '', 'โลกแห่งความหวัง · ห้องส่วนตัวแบบ 3D', 'A world of hope · your own 3D room', 'big'],
  [8.8, 14.5, 'ตัวละครของคุณ และผู้ช่วยส่วนตัว', 'Your character and a personal assistant', 'แต่งผม ชุด ดวงตา ของแต่ง · เพิ่มเพื่อนมาเดินเล่นได้', 'Hair, outfits, eyes, accessories · invite friends to hang out'],
  [15.5, 24.5, 'แต่งห้องได้ตามใจ', 'Decorate it your way', '5 บรรยากาศ · เปลี่ยนสีผนังและพื้น · เปิดปิดเฟอร์นิเจอร์', '5 moods · wall and floor colors · furniture on or off'],
  [27, 32.5, 'LibraryStoryHope', '', 'ของเก่าไม่ถูกทิ้ง แค่ถูกเก็บไว้เป็นจุดกำเนิด', 'Nothing old was thrown away. It became where Hope began'],
  [34, 39.5, 'เครื่องมือที่ใช้ทุกวัน', 'Everyday tools', 'เครื่องคิดเลข · โน้ต · จับเวลา · นับถอยหลัง · สิ่งที่ต้องทำ', 'Calculator · notes · stopwatch · countdown · to-do'],
  [41, 46.5, 'ผู้ช่วยต่อ AI ที่คุณใช้ประจำ', 'Your assistant uses the AI you already have', 'Claude · ChatGPT · Gemini · OpenRouter · เลือกโมเดลเล็ก / กลาง / ใหญ่ได้', 'Pick a small, medium or large model per provider'],
  [48, 56, 'Hope World', '', 'Windows · macOS · Linux · Android · iOS', 'ไทย · English', 'big'],
];
const THEME_AT = [[15.5, 'sakura'], [17.3, 'mint'], [19.1, 'neon'], [20.9, 'cocoa'], [22.7, 'twilight']];
const END = 57;

function cameraAt(t) {
  let i = KEYS.findIndex((k) => k[0] > t);
  if (i === -1) return { p: V(KEYS.at(-1)[1]), q: V(KEYS.at(-1)[2]) };
  if (i === 0) i = 1;
  const [t0, p0, q0] = KEYS[i - 1], [t1, p1, q1] = KEYS[i];
  const k = ease(Math.min(1, Math.max(0, (t - t0) / (t1 - t0))));
  return { p: V(p0).lerp(V(p1), k), q: V(q0).lerp(V(q1), k) };
}

function caption(ctx, t) {
  const c = CAPTIONS.find(([a, b]) => t >= a && t <= b);
  if (!c) return;
  const [a, b, title, titleEn, sub, subEn, kind] = c;
  const alpha = Math.min(1, (t - a) / 0.5, (b - t) / 0.5);
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  const font = '"Leelawadee UI","Noto Sans Thai","Segoe UI",sans-serif';
  if (kind === 'big') {
    const g = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 520);
    g.addColorStop(0, 'rgba(29,27,51,0.55)'); g.addColorStop(1, 'rgba(29,27,51,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(255,179,138,0.8)'; ctx.shadowBlur = 30;
    ctx.font = `700 84px ${font}`;
    const grd = ctx.createLinearGradient(W / 2 - 260, 0, W / 2 + 260, 0);
    grd.addColorStop(0, '#ffd98a'); grd.addColorStop(0.5, '#ff8fb1'); grd.addColorStop(1, '#b8a6ff');
    ctx.fillStyle = grd;
    ctx.fillText(title, W / 2, H / 2 - 6);
    ctx.shadowBlur = 0;
    ctx.font = `500 30px ${font}`; ctx.fillStyle = '#f4f1ff';
    ctx.fillText(sub, W / 2, H / 2 + 50);
    if (subEn) { ctx.font = `400 22px ${font}`; ctx.fillStyle = '#c9c2ee'; ctx.fillText(subEn, W / 2, H / 2 + 88); }
  } else {
    // หัวข้อไทย + อังกฤษ แล้วรายละเอียดไทย + อังกฤษ (ซับอังกฤษอยู่ใต้ภาษาไทยเสมอ)
    const rows = [
      [title, `700 38px ${font}`, '#f4f1ff', 46, 50],
      titleEn && [titleEn, `600 21px ${font}`, '#ffc9a8', 28, 50],
      [sub, `400 23px ${font}`, '#d9d3f5', 34, 32],
      subEn && [subEn, `400 18px ${font}`, '#a9a2cf', 26, 32],
    ].filter(Boolean);
    let w = 0;
    for (const [txt, f] of rows) { ctx.font = f; w = Math.max(w, ctx.measureText(txt).width + 32 + 32); }
    w += 20;
    const boxH = rows.reduce((n, r) => n + r[3], 0) + 34;
    const x = 48, y = H - 48 - boxH;
    ctx.fillStyle = 'rgba(34,31,62,0.8)';
    ctx.beginPath(); ctx.roundRect(x, y, w, boxH, 24); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#ffb38a'; ctx.beginPath(); ctx.arc(x + 32, y + 40, 7, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = 'left';
    let yy = y + 20;
    for (const [txt, f, color, lh, ix] of rows) {
      yy += lh;
      ctx.font = f; ctx.fillStyle = color; ctx.fillText(txt, x + ix, yy - (lh > 40 ? 8 : 6));
    }
  }
  ctx.restore();
}

export async function record({ upload = 'http://127.0.0.1:4800/', end = END, frames = false } = {}) {
  const H$ = window.__hope, S = H$.scene;
  const room0 = structuredClone(H$.room()), world = H$.world;
  document.querySelectorAll('#topbar,#dock,#panel,#toast,.hint').forEach((e) => { e.dataset.recHidden = e.hidden; e.hidden = true; });
  // เพื่อนสองคนให้ห้องดูมีชีวิต
  const friends = [{ id: 'f1', name: 'มินต์', avatar: randomAvatar() }, { id: 'f2', name: 'ซัน', avatar: randomAvatar() }];
  S.setActors({ user: world.user, assistant: H$.assistant(), characters: [...world.characters, ...friends] });
  S.me.position.set(1.6, 0.03, 0.6);
  S.controls.enabled = false;

  const comp = document.createElement('canvas');
  comp.width = W; comp.height = H;
  const ctx = comp.getContext('2d');
  const gl = S.renderer.domElement;
  let t0 = null, themeIdx = 0;
  const orig = S.renderer.render.bind(S.renderer);
  S.renderer.render = (scene, cam) => {
    const now = window.__vnow ?? performance.now();
    t0 ??= now;
    const t = (now - t0) / 1000;
    const { p, q } = cameraAt(t);
    S.camera.position.copy(p); S.controls.target.copy(q); S.camera.lookAt(q);
    while (themeIdx < THEME_AT.length && t >= THEME_AT[themeIdx][0]) {
      S.setRoom({ ...room0, theme: THEME_AT[themeIdx][1], wall: null, floor: null }, H$.books);
      themeIdx++;
    }
    orig(scene, cam);
    // ครอปให้เป็น 16:9 เต็มเฟรม
    const s = Math.max(W / gl.width, H / gl.height), dw = gl.width * s, dh = gl.height * s;
    ctx.drawImage(gl, (W - dw) / 2, (H - dh) / 2, dw, dh);
    caption(ctx, t);
    const fade = Math.min(1, t / 0.8, (end - t) / 1.2);
    if (fade < 1) { ctx.fillStyle = `rgba(14,12,28,${1 - Math.max(0, fade)})`; ctx.fillRect(0, 0, W, H); }
  };

  if (frames) {
    // โหมดทีละเฟรม: คุมเวลาเอง (30 fps คงที่) ไม่ขึ้นกับความเร็วเรนเดอร์ของเครื่อง · ให้สคริปต์ภายนอกเรียก __step(i) แล้วเก็บภาพ
    S.renderer.setAnimationLoop(null);
    S.clock.getDelta();
    window.__comp = comp;
    window.__step = (i, quality = 0.92) => {
      window.__vnow = 1000 + (i * 1000) / FPS;
      const dt = 1 / FPS;
      S.clock.getDelta = () => dt;
      S.clock.elapsedTime += dt;
      S.tick();
      return comp.toDataURL('image/jpeg', quality);
    };
    window.__stepEnd = () => {
      window.__vnow = undefined;
      S.renderer.render = orig;
      S.controls.enabled = true;
      S.setRoom(room0, H$.books);
    };
    return { frames: Math.round(end * FPS), fps: FPS };
  }

  const stream = comp.captureStream(FPS);
  const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m));
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 10_000_000 });
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const state = (window.__rec = { done: false, bytes: 0, error: null });
  rec.onstop = async () => {
    S.renderer.render = orig;
    S.controls.enabled = true;
    S.setRoom(room0, H$.books);
    S.setActors({ user: world.user, assistant: H$.assistant(), characters: world.characters });
    S.resetView();
    document.querySelectorAll('[data-rec-hidden]').forEach((e) => { e.hidden = e.dataset.recHidden === 'true'; delete e.dataset.recHidden; });
    const blob = new Blob(chunks, { type: mime });
    state.bytes = blob.size;
    try { await fetch(upload, { method: 'POST', body: blob }); } catch (e) { state.error = String(e); }
    state.done = true;
  };
  rec.start(1000);
  setTimeout(() => rec.stop(), end * 1000);
  return { mime, seconds: end };
}

// ------------------------------------------------------------ ภาพปก (README / social preview)
const PILLS = [['🙂', 'ตัวละครของคุณ', 'Your character'], ['✦', 'ผู้ช่วย AI', 'AI assistant'], ['🧰', 'เครื่องมือประจำวัน', 'Everyday tools'], ['📚', 'LibraryStoryHope', 'Where Hope began']];

function posterText(ctx, w, h) {
  const font = '"Leelawadee UI","Noto Sans Thai","Segoe UI",sans-serif';
  const emoji = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji"';
  const side = ctx.createLinearGradient(0, 0, w * 0.62, 0);
  side.addColorStop(0, 'rgba(18,16,38,0.94)'); side.addColorStop(0.55, 'rgba(22,19,46,0.72)'); side.addColorStop(1, 'rgba(22,19,46,0)');
  ctx.fillStyle = side; ctx.fillRect(0, 0, w, h);
  const x = 128;
  // ป้ายเล็กด้านบน
  ctx.font = `600 24px ${font}`;
  const tag = 'v0.2 · ไทย / English';
  const tw = ctx.measureText(tag).width + 70;
  ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, 196, tw, 48, 24); ctx.fill(); ctx.stroke();
  const orb = ctx.createRadialGradient(x + 26, 216, 2, x + 28, 220, 13);
  orb.addColorStop(0, '#fff4d6'); orb.addColorStop(0.5, '#ffd98a'); orb.addColorStop(1, '#ff9f6e');
  ctx.fillStyle = orb; ctx.beginPath(); ctx.arc(x + 28, 220, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e9e4ff'; ctx.textBaseline = 'middle'; ctx.fillText(tag, x + 52, 221);
  ctx.textBaseline = 'alphabetic';
  // ชื่อ
  ctx.font = `800 150px ${font}`;
  const g = ctx.createLinearGradient(x, 0, x + 820, 0);
  g.addColorStop(0, '#ffd98a'); g.addColorStop(0.5, '#ff8fb1'); g.addColorStop(1, '#b8a6ff');
  ctx.shadowColor = 'rgba(255,143,177,0.45)'; ctx.shadowBlur = 40;
  ctx.fillStyle = g; ctx.fillText('Hope World', x - 6, 420);
  ctx.shadowBlur = 0;
  ctx.font = `600 50px ${font}`; ctx.fillStyle = '#f7f4ff'; ctx.fillText('โลกแห่งความหวัง · ห้องส่วนตัวแบบ 3D', x, 504);
  ctx.font = `400 34px ${font}`; ctx.fillStyle = '#c9c2ee'; ctx.fillText('A world of hope · your own 3D room', x, 556);
  // จุดเด่น 2×2
  PILLS.forEach(([icon, th, en], i) => {
    const px = x + (i % 2) * 400, py = 628 + Math.floor(i / 2) * 118;
    ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.roundRect(px, py, 376, 96, 22); ctx.fill(); ctx.stroke();
    ctx.font = `40px ${emoji}`; ctx.fillStyle = '#ffd98a'; ctx.fillText(icon, px + 22, py + 62);
    ctx.font = `700 28px ${font}`; ctx.fillStyle = '#f7f4ff'; ctx.fillText(th, px + 84, py + 44);
    ctx.font = `400 21px ${font}`; ctx.fillStyle = '#aba4d6'; ctx.fillText(en, px + 84, py + 76);
  });
  ctx.font = `500 24px ${font}`; ctx.fillStyle = '#9d96c8';
  ctx.fillText('Windows · macOS · Linux · Android · iOS  ·  Claude · ChatGPT · Gemini · OpenRouter', x, h - 96);
}

export async function poster({ upload = 'http://127.0.0.1:4800/', w = 1920, h = 1080, cam = [15.5, 10, 16.5], look = [-0.6, 1.1, -0.6], shift = 0.25, fov = 34, frames = 40 } = {}) {
  const H$ = window.__hope, S = H$.scene, R = S.renderer, C = S.camera;
  const room0 = structuredClone(H$.room()), world = H$.world;
  const hidden = [...document.querySelectorAll('#topbar,#dock,#panel,#toast,.hint')].map((e) => [e, e.hidden]);
  hidden.forEach(([e]) => { e.hidden = true; });
  S.setRoom({ ...room0, theme: 'twilight', wall: null, floor: null }, H$.books);
  const friends = [{ id: 'f1', name: 'มินต์', avatar: randomAvatar() }, { id: 'f2', name: 'ซัน', avatar: randomAvatar() }];
  S.setActors({ user: world.user, assistant: H$.assistant(), characters: [...world.characters, ...friends] });
  S.me.position.set(1.6, 0.03, 0.6);
  S.controls.enabled = false;
  S.posing = true; // ตัวเราหันหน้าเข้ากล้อง
  const pr = R.getPixelRatio();
  R.setPixelRatio(1); R.setSize(w, h, false);
  C.aspect = w / h; C.fov = fov; C.setViewOffset(w, h, -w * shift, 0, w, h); C.updateProjectionMatrix();
  const comp = document.createElement('canvas');
  comp.width = w; comp.height = h;
  const ctx = comp.getContext('2d');
  const orig = R.render.bind(R);
  await new Promise((done) => {
    let n = 0;
    R.render = (scene, camera) => {
      C.position.set(...cam); S.controls.target.set(...look); C.lookAt(...look);
      orig(scene, camera);
      if (++n === frames) { ctx.drawImage(R.domElement, 0, 0, w, h); done(); }
    };
  });
  R.render = orig;
  S.posing = false;
  posterText(ctx, w, h);
  C.clearViewOffset(); R.setPixelRatio(pr); S.resize();
  S.controls.enabled = true;
  S.setRoom(room0, H$.books);
  S.setActors({ user: world.user, assistant: H$.assistant(), characters: world.characters });
  S.resetView();
  hidden.forEach(([e, v]) => { e.hidden = v; });
  const blob = await new Promise((r) => comp.toBlob(r, 'image/png'));
  if (upload) await fetch(upload, { method: 'POST', body: blob });
  return { bytes: blob.size };
}
