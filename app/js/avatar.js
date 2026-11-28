// ตัวละคร chibi และผู้ช่วย สร้างจากรูปทรงพื้นฐาน (ไม่ต้องโหลดโมเดล)
import * as THREE from 'three';

export const SKINS = ['#ffe3cf', '#f6c9a5', '#e7ab83', '#c98b62', '#9c6644', '#6e4630'];
export const HAIR_COLORS = ['#2b2238', '#5a3b2e', '#a86b3c', '#f2c86b', '#f29bb8', '#9b8cff', '#6fd6c5', '#e8e6f2'];
export const OUTFIT_COLORS = ['#ffb38a', '#ff8fb1', '#b8a6ff', '#7fe0c4', '#8fd3ff', '#ffd98a', '#3a3560', '#f4f1ff', '#2f6f6a', '#c2543f', '#1a1a1f'];
export const HAIRS = { short: 'สั้น', bob: 'บ๊อบ', spiky: 'ชี้ฟู', long: 'ยาว', bun: 'มวยจุก', twin: 'แกละ', cap: 'หมวกแก๊ป', none: 'ไม่มี' };
export const OUTFITS = { hoodie: 'ฮู้ดดี้', jacket: 'แจ็กเก็ต', dress: 'เดรส', overall: 'เอี๊ยม' };
export const EYES = { round: 'กลมโต', smile: 'ยิ้มตา', sharp: 'คม' };
export const ACCS = { none: 'ไม่มี', glasses: 'แว่น', headphones: 'หูฟัง', catears: 'หูแมว', star: 'กิ๊บดาว' };
export const SPECIES = { orb: ['ดวงแสง', '✦'], cat: ['แมว', '🐱'], robot: ['หุ่นยนต์', '🤖'], bunny: ['กระต่าย', '🐰'] };

export function randomAvatar() {
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  return {
    skin: pick(SKINS), hair: pick(['short', 'bob', 'spiky', 'long', 'bun', 'twin']), hairColor: pick(HAIR_COLORS),
    outfit: pick(Object.keys(OUTFITS)), top: pick(OUTFIT_COLORS), bottom: pick(['#3a3560', '#2b2238', '#5d6b8f', '#f4f1ff']),
    eyes: pick(Object.keys(EYES)), acc: 'none',
  };
}

let gradient = null;
function toonGradient() {
  if (gradient) return gradient;
  const data = new Uint8Array([90, 90, 90, 255, 170, 170, 170, 255, 255, 255, 255, 255]);
  gradient = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
  gradient.needsUpdate = true;
  return gradient;
}
const mats = new Map();
export function toon(color, opts = {}) {
  const k = color + JSON.stringify(opts);
  if (!mats.has(k)) mats.set(k, new THREE.MeshToonMaterial({ color, gradientMap: toonGradient(), ...opts }));
  return mats.get(k);
}
function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
const S = (r, w = 24, h = 18) => new THREE.SphereGeometry(r, w, h);

// ---------------------------------------------------------------- chibi
export function buildAvatar(a) {
  const root = new THREE.Group();
  root.name = 'avatar';
  const skin = toon(a.skin), hairM = toon(a.hairColor), top = toon(a.top), bottom = toon(a.bottom);
  const dark = toon('#241b33'), white = new THREE.MeshBasicMaterial({ color: '#ffffff' });

  // ขาและรองเท้า
  for (const s of [-1, 1]) {
    const leg = mesh(new THREE.CapsuleGeometry(0.075, 0.18, 6, 12), bottom, s * 0.1, 0.17, 0);
    const shoe = mesh(S(0.095, 16, 12), toon('#f4f1ff'), s * 0.1, 0.05, 0.03);
    shoe.scale.set(1, 0.6, 1.35);
    root.add(leg, shoe);
  }
  // ตัว
  const body = new THREE.Group();
  body.position.y = 0.47;
  root.add(body);
  if (a.outfit === 'dress') {
    const skirt = mesh(new THREE.CylinderGeometry(0.15, 0.27, 0.32, 20), top, 0, -0.05, 0);
    body.add(skirt, mesh(new THREE.CapsuleGeometry(0.15, 0.12, 6, 14), top, 0, 0.1, 0));
  } else {
    const torso = mesh(new THREE.CapsuleGeometry(0.17, 0.16, 6, 16), top, 0, 0.02, 0);
    torso.scale.set(1, 1, 0.85);
    body.add(torso);
    if (a.outfit === 'overall') {
      const bib = mesh(new THREE.BoxGeometry(0.2, 0.2, 0.05), bottom, 0, 0.0, 0.14);
      body.add(bib, mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.12, 18), bottom, 0, -0.12, 0));
    }
    if (a.outfit === 'hoodie') {
      const hood = mesh(new THREE.TorusGeometry(0.13, 0.045, 10, 20), top, 0, 0.16, -0.06);
      hood.rotation.x = Math.PI / 2.4;
      body.add(hood);
    }
    if (a.outfit === 'jacket') {
      const zip = mesh(new THREE.BoxGeometry(0.02, 0.26, 0.02), toon('#ffd98a'), 0, 0.02, 0.15);
      const lapelL = mesh(new THREE.BoxGeometry(0.08, 0.16, 0.03), toon(shade(a.top, -0.25)), -0.07, 0.07, 0.13);
      const lapelR = lapelL.clone(); lapelR.position.x = 0.07;
      body.add(zip, lapelL, lapelR);
    }
  }
  // แขน (แกว่งได้)
  const arms = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.22, 0.12, 0);
    const arm = mesh(new THREE.CapsuleGeometry(0.055, 0.17, 6, 10), top, 0, -0.12, 0);
    const hand = mesh(S(0.06, 14, 10), skin, 0, -0.25, 0);
    pivot.add(arm, hand);
    pivot.rotation.z = s * 0.12;
    body.add(pivot);
    arms.push(pivot);
  }
  // หัว (ใหญ่แบบ chibi)
  const head = new THREE.Group();
  head.position.y = 0.98;
  root.add(head);
  const skull = mesh(S(0.3, 32, 24), skin);
  skull.scale.set(1.05, 0.98, 1);
  head.add(skull);
  // หน้า
  const face = new THREE.Group();
  face.position.z = 0.27;
  head.add(face);
  const eyeY = -0.02;
  for (const s of [-1, 1]) {
    if (a.eyes === 'smile') {
      const arc = mesh(new THREE.TorusGeometry(0.04, 0.013, 8, 16, Math.PI), dark, s * 0.1, eyeY, 0.02);
      face.add(arc);
    } else {
      const eye = mesh(S(a.eyes === 'sharp' ? 0.038 : 0.05, 16, 12), dark, s * 0.1, eyeY, 0);
      eye.scale.set(a.eyes === 'sharp' ? 1.3 : 0.9, a.eyes === 'sharp' ? 0.7 : 1.15, 0.5);
      const shine = mesh(S(0.015, 8, 6), white, s * 0.1 + 0.016, eyeY + 0.025, 0.03);
      face.add(eye, shine);
      if (a.eyes === 'sharp') {
        const brow = mesh(new THREE.BoxGeometry(0.08, 0.014, 0.01), hairM, s * 0.1, eyeY + 0.07, 0.01);
        brow.rotation.z = -s * 0.25;
        face.add(brow);
      }
    }
    const blush = mesh(S(0.035, 12, 8), toon('#ff9fb8', { transparent: true, opacity: 0.55 }), s * 0.17, -0.08, -0.01);
    blush.scale.set(1.3, 0.7, 0.3);
    face.add(blush);
  }
  const mouth = mesh(new THREE.TorusGeometry(0.025, 0.008, 6, 12, Math.PI), dark, 0, -0.1, 0.01);
  mouth.rotation.z = Math.PI;
  face.add(mouth);

  buildHair(head, a.hair, hairM, a.hairColor);
  buildAcc(head, a.acc);

  root.userData = { head, body, arms, face, kind: 'avatar' };
  root.traverse((o) => { if (o.isMesh) o.receiveShadow = false; });
  return root;
}

function buildHair(head, style, m, color) {
  if (style === 'none') return;
  if (style === 'cap') {
    const cap = mesh(new THREE.SphereGeometry(0.315, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), m, 0, 0.06, 0);
    cap.scale.set(1.05, 0.75, 1.02);
    const brim = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.025, 24), toon(shade(color, -0.2)), 0, 0.06, 0.27);
    brim.scale.z = 0.8;
    head.add(cap, brim);
    return;
  }
  // ครอบเฉพาะครึ่งบนของหัว ส่วนหน้าเปิดไว้ให้เห็นหน้า
  const cap = mesh(new THREE.SphereGeometry(0.32, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.55), m, 0, 0.05, -0.03);
  cap.scale.set(1.06, 0.92, 1.02);
  head.add(cap);
  const bangs = mesh(new THREE.SphereGeometry(0.3, 24, 12, Math.PI * 1.15, Math.PI * 0.7, Math.PI * 0.18, Math.PI * 0.22), m, 0, 0.05, 0.02);
  bangs.rotation.y = Math.PI;
  bangs.scale.set(1.08, 1, 1.08);
  head.add(bangs);
  if (style === 'spiky') {
    for (let i = 0; i < 7; i++) {
      const sp = mesh(new THREE.ConeGeometry(0.07, 0.2, 8), m);
      const ang = (i / 7) * Math.PI * 2;
      sp.position.set(Math.cos(ang) * 0.15, 0.3, Math.sin(ang) * 0.15 - 0.03);
      sp.rotation.set(Math.sin(ang) * 0.6, 0, -Math.cos(ang) * 0.6);
      head.add(sp);
    }
  }
  if (style === 'bob' || style === 'long') {
    const len = style === 'long' ? 0.55 : 0.26;
    const back = mesh(new THREE.CapsuleGeometry(0.27, len * 0.6, 8, 18), m, 0, -0.08 - len * 0.25, -0.1);
    back.scale.set(1.12, 1, 0.8);
    head.add(back);
    for (const s of [-1, 1]) head.add(mesh(new THREE.CapsuleGeometry(0.07, len * 0.7, 6, 10), m, s * 0.27, -0.08 - len * 0.2, 0.03));
  }
  if (style === 'bun') head.add(mesh(S(0.13, 18, 14), m, 0, 0.34, -0.1));
  if (style === 'twin') {
    for (const s of [-1, 1]) {
      const tail = mesh(new THREE.CapsuleGeometry(0.075, 0.25, 6, 10), m, s * 0.33, -0.12, -0.05);
      tail.rotation.z = s * 0.35;
      head.add(tail, mesh(S(0.04, 10, 8), toon('#ff8fb1'), s * 0.3, 0.05, -0.04));
    }
  }
}

function buildAcc(head, acc) {
  if (acc === 'glasses') {
    const frame = toon('#241b33');
    for (const s of [-1, 1]) {
      const ring = mesh(new THREE.TorusGeometry(0.06, 0.01, 8, 20), frame, s * 0.1, -0.02, 0.29);
      head.add(ring);
    }
    head.add(mesh(new THREE.BoxGeometry(0.06, 0.01, 0.01), frame, 0, -0.01, 0.3));
  }
  if (acc === 'headphones') {
    const band = mesh(new THREE.TorusGeometry(0.33, 0.025, 8, 24, Math.PI), toon('#3a3560'), 0, 0.02, 0);
    head.add(band);
    for (const s of [-1, 1]) {
      const cup = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.07, 18), toon('#ffb38a'), s * 0.32, 0.0, 0);
      cup.rotation.z = Math.PI / 2;
      head.add(cup);
    }
  }
  if (acc === 'catears') {
    for (const s of [-1, 1]) {
      const ear = mesh(new THREE.ConeGeometry(0.09, 0.16, 4), toon('#2b2238'), s * 0.18, 0.3, -0.02);
      ear.rotation.z = -s * 0.35;
      head.add(ear);
    }
  }
  if (acc === 'star') {
    const star = mesh(starGeo(0.07), toon('#ffd98a', { emissive: '#ffb347', emissiveIntensity: 0.6 }), 0.2, 0.2, 0.18);
    star.rotation.y = -0.6;
    head.add(star);
  }
}

export function starGeo(r, depth = 0.03) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.45 : r, ang = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(ang) * rr, y = Math.sin(ang) * rr;
    i ? shape.lineTo(x, y) : shape.moveTo(x, y);
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 });
  g.center();
  return g;
}

export function shade(hex, amt) {
  const c = new THREE.Color(hex);
  const hsl = {}; c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.min(1, Math.max(0, hsl.l + amt)));
  return '#' + c.getHexString();
}

// ---------------------------------------------------------------- assistant
export function buildAssistant(as) {
  const root = new THREE.Group();
  root.name = 'assistant';
  const col = as.color || '#7fe0c4';
  const m = toon(col), light = toon(shade(col, 0.2)), dark = toon('#241b33');
  const glow = new THREE.PointLight(col, 1.2, 3, 2);
  glow.position.y = 0.2;
  root.add(glow);
  const eyes = (z, y = 0, gap = 0.07, r = 0.03) => {
    for (const s of [-1, 1]) {
      const e = mesh(S(r, 12, 10), dark, s * gap, y, z);
      e.scale.set(0.9, 1.2, 0.5);
      root.add(e, mesh(S(r * 0.35, 6, 6), new THREE.MeshBasicMaterial({ color: '#fff' }), s * gap + r * 0.3, y + r * 0.4, z + 0.012));
    }
  };
  if (as.species === 'orb' || !SPECIES[as.species]) {
    // Hope: ตัวโมจินุ่มๆ เปลือกใสวาว แกนเรืองแสง ตาโต แก้มชมพู ยิ้มเล็กๆ มีต้นอ่อนบนหัว
    const body = new THREE.Group();
    const shell = mesh(S(0.2, 40, 30), new THREE.MeshPhysicalMaterial({ color: shade(col, 0.12), emissive: col, emissiveIntensity: 0.35, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 0.6, sheenColor: new THREE.Color('#ffffff') }));
    shell.scale.set(1.08, 0.94, 1);
    body.add(shell);
    const ink = new THREE.MeshStandardMaterial({ color: '#17141f', roughness: 0.12, metalness: 0.1 });
    const white = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const eyesG = new THREE.Group();
    for (const s of [-1, 1]) {
      const e = mesh(S(0.04, 20, 16), ink, s * 0.072, 0.005, 0.183);
      e.scale.set(0.88, 1.15, 0.5);
      eyesG.add(e, mesh(S(0.013, 10, 8), white, s * 0.072 + 0.012, 0.024, 0.2), mesh(S(0.006, 8, 6), white, s * 0.072 - 0.01, -0.01, 0.202));
    }
    body.add(eyesG);
    const blush = new THREE.MeshBasicMaterial({ color: '#ff9ab5', transparent: true, opacity: 0.75, depthWrite: false });
    for (const s of [-1, 1]) { const b = mesh(new THREE.CircleGeometry(0.028, 20), blush, s * 0.125, -0.045, 0.166); b.rotation.y = s * 0.55; b.scale.y = 0.6; body.add(b); }
    const smile = mesh(new THREE.TorusGeometry(0.018, 0.0055, 6, 16, Math.PI), ink, 0, -0.045, 0.194); smile.rotation.z = Math.PI; body.add(smile);
    // ต้นอ่อน 2 ใบ + ดาวเล็กบนหัว
    const leafM = new THREE.MeshStandardMaterial({ color: '#7fd39a', roughness: 0.45, side: THREE.DoubleSide });
    body.add(mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.06, 6), leafM, 0, 0.21, 0));
    for (const s of [-1, 1]) { const l = mesh(S(0.035, 12, 8), leafM, s * 0.032, 0.245, 0); l.scale.set(1, 0.35, 0.6); l.rotation.z = s * 0.5; body.add(l); }
    const star = mesh(starGeo(0.035, 0.012), new THREE.MeshStandardMaterial({ color: '#ffd98a', emissive: '#ffb347', emissiveIntensity: 1.2 }), 0, 0.29, 0);
    body.add(star);
    // มือจิ๋วลอยข้างตัว
    const hands = [];
    for (const s of [-1, 1]) { const h = mesh(S(0.04, 14, 10), shell.material, s * 0.25, -0.06, 0.04); h.scale.set(0.8, 1, 0.8); hands.push(h); root.add(h); }
    const halo = mesh(new THREE.TorusGeometry(0.3, 0.01, 8, 48), new THREE.MeshStandardMaterial({ color: '#ffd98a', emissive: '#ffd98a', emissiveIntensity: 0.9, metalness: 0.5, roughness: 0.3 }));
    halo.rotation.x = Math.PI / 2.2;
    halo.position.y = -0.02;
    root.add(body, halo);
    glow.intensity = 1.6;
    Object.assign(root.userData, { spin: halo, squish: body, eyes: eyesG, hands, sprout: star });
  } else if (as.species === 'cat') {
    const body = mesh(S(0.17, 24, 18), m); body.scale.set(1.1, 0.9, 1);
    root.add(body);
    for (const s of [-1, 1]) {
      const ear = mesh(new THREE.ConeGeometry(0.06, 0.11, 4), m, s * 0.1, 0.16, 0); ear.rotation.z = -s * 0.3; root.add(ear);
      const w = mesh(new THREE.BoxGeometry(0.1, 0.006, 0.006), dark, s * 0.15, -0.03, 0.15); w.rotation.z = s * 0.15; root.add(w);
    }
    const tail = mesh(new THREE.TorusGeometry(0.1, 0.025, 8, 16, Math.PI * 1.2), m, -0.16, -0.02, -0.08);
    tail.rotation.set(0, 0.6, 1); root.add(tail);
    root.add(mesh(S(0.018, 8, 6), toon('#ff8fb1'), 0, -0.03, 0.17));
    eyes(0.15, 0.03);
  } else if (as.species === 'robot') {
    const head = mesh(new THREE.BoxGeometry(0.32, 0.26, 0.26), m);
    const screen = mesh(new THREE.BoxGeometry(0.25, 0.16, 0.01), new THREE.MeshBasicMaterial({ color: '#1d1b33' }), 0, 0, 0.13);
    const antenna = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.1), dark, 0, 0.18, 0);
    const bulb = mesh(S(0.03, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffd98a' }), 0, 0.24, 0);
    root.add(head, screen, antenna, bulb);
    for (const s of [-1, 1]) root.add(mesh(new THREE.BoxGeometry(0.05, 0.035, 0.01), new THREE.MeshBasicMaterial({ color: col }), s * 0.06, 0.01, 0.14));
    for (const s of [-1, 1]) { const ear = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 14), light, s * 0.175, 0, 0); ear.rotation.z = Math.PI / 2; root.add(ear); }
    root.userData.blink = bulb;
  } else if (as.species === 'bunny') {
    const body = mesh(S(0.17, 24, 18), m); body.scale.set(1, 0.92, 0.95);
    root.add(body);
    for (const s of [-1, 1]) {
      const ear = mesh(new THREE.CapsuleGeometry(0.04, 0.17, 6, 10), m, s * 0.07, 0.25, -0.02); ear.rotation.z = -s * 0.15;
      const inner = mesh(new THREE.CapsuleGeometry(0.02, 0.12, 4, 8), toon('#ffc2d4'), s * 0.07, 0.25, 0.015); inner.rotation.z = -s * 0.15;
      root.add(ear, inner);
    }
    root.add(mesh(S(0.05, 10, 8), light, 0, -0.1, -0.15));
    eyes(0.15, 0.02);
  }
  root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  root.userData.kind = 'assistant';
  return root;
}
