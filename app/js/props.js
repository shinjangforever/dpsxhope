// เฟอร์นิเจอร์และของแต่งแบบสมจริง (PBR): ขอบมน ลายไม้ ผ้า โลหะ เซรามิก
// สร้างจากรูปทรงในโค้ดทั้งหมด ไม่ต้องโหลดโมเดล
import * as THREE from 'three';

// ---------------------------------------------------------------- วัสดุ (ใช้ร่วมกัน ไม่ทิ้งตอนเปลี่ยนห้อง)
const cache = new Map();
function shared(key, make) {
  if (!cache.has(key)) { const m = make(); m.userData.shared = true; cache.set(key, m); }
  return cache.get(key);
}
export const pbr = (color, rough = 0.6, metal = 0, extra = {}) =>
  shared(`p|${color}|${rough}|${metal}|${JSON.stringify(extra)}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra }));
export const wood = (color, rough = 0.55) =>
  shared(`w|${color}|${rough}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, map: woodTexture(), bumpMap: woodTexture(), bumpScale: 0.6 }));
export const fabric = (color) =>
  shared(`f|${color}`, () => new THREE.MeshStandardMaterial({ color, roughness: 0.95, map: weaveTexture(), bumpMap: weaveTexture(), bumpScale: 0.4, sheen: 1 }));
export const glow = (color, k = 1.6) =>
  shared(`g|${color}|${k}`, () => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.4 }));
const metal = (color = '#c9a46a', rough = 0.32) => pbr(color, rough, 1);
const black = () => pbr('#18171d', 0.45, 0.2);

let woodTex = null, weaveTex = null;
function woodTexture() {
  if (woodTex) return woodTex;
  const c = document.createElement('canvas'); c.width = 256; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 70; i++) { // ลายเสี้ยนไม้
    const x = Math.random() * 256, w = 1 + Math.random() * 3;
    g.strokeStyle = `rgba(${90 + Math.random() * 60},${90 + Math.random() * 60},${90 + Math.random() * 60},${0.15 + Math.random() * 0.25})`;
    g.lineWidth = w; g.beginPath(); g.moveTo(x, 0);
    for (let y = 0; y <= 512; y += 32) g.lineTo(x + Math.sin(y / 60 + i) * 4, y);
    g.stroke();
  }
  woodTex = new THREE.CanvasTexture(c);
  woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping;
  woodTex.colorSpace = THREE.SRGBColorSpace;
  woodTex.anisotropy = 8;
  return woodTex;
}
function weaveTexture() {
  if (weaveTex) return weaveTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const img = g.createImageData(128, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    const v = 225 + ((x + y) % 4 < 2 ? 14 : -6) + (Math.random() - 0.5) * 16;
    const i = (y * 128 + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  weaveTex = new THREE.CanvasTexture(c);
  weaveTex.wrapS = weaveTex.wrapT = THREE.RepeatWrapping;
  weaveTex.repeat.set(3, 3);
  weaveTex.colorSpace = THREE.SRGBColorSpace;
  return weaveTex;
}

// ---------------------------------------------------------------- รูปทรง
// กล่องขอบมน (ศูนย์กลางที่จุดกำเนิด)
export function rbox(w, h, d, r = 0.04, seg = 3) {
  r = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
  const s = new THREE.Shape();
  const x = -w / 2 + r, y = -h / 2 + r, ww = w - 2 * r, hh = h - 2 * r;
  s.moveTo(x, y - r);
  s.lineTo(x + ww, y - r); s.quadraticCurveTo(x + ww + r, y - r, x + ww + r, y);
  s.lineTo(x + ww + r, y + hh); s.quadraticCurveTo(x + ww + r, y + hh + r, x + ww, y + hh + r);
  s.lineTo(x, y + hh + r); s.quadraticCurveTo(x - r, y + hh + r, x - r, y + hh);
  s.lineTo(x - r, y); s.quadraticCurveTo(x - r, y - r, x, y - r);
  const geo = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: 0, bevelSegments: seg, curveSegments: seg * 2 });
  geo.translate(0, 0, -(d - 2 * r) / 2);
  geo.computeVertexNormals();
  return geo;
}
// เบาะนุ่ม: กล่องที่ขอบมนมากและป่องเล็กน้อย
function cushion(w, h, d, r = 0.12) {
  const geo = rbox(w, h, d, r, 5);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const nx = p.getX(i) / (w / 2), nz = p.getZ(i) / (d / 2);
    const puff = (1 - Math.min(1, nx * nx)) * (1 - Math.min(1, nz * nz));
    if (p.getY(i) > 0) p.setY(i, p.getY(i) + puff * h * 0.25);
  }
  geo.computeVertexNormals();
  return geo;
}
function M(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}
const cyl = (rt, rb, h, seg = 24) => new THREE.CylinderGeometry(rt, rb, h, seg);

// ---------------------------------------------------------------- เตียง + โต๊ะข้างเตียง
export function bed(t) {
  const g = new THREE.Group();
  const frameC = t.dark ? '#2a2420' : '#9a7356';
  const fr = wood(frameC);
  g.add(M(rbox(2.5, 0.32, 3.3, 0.06), fr, 0, 0.34, 0));
  for (const [x, z] of [[-1.15, -1.55], [1.15, -1.55], [-1.15, 1.55], [1.15, 1.55]]) g.add(M(cyl(0.06, 0.05, 0.22, 12), fr, x, 0.11, z));
  // หัวเตียงบุผ้า
  g.add(M(rbox(2.6, 1.5, 0.16, 0.06), fr, 0, 1.0, -1.66));
  g.add(M(cushion(2.3, 0.9, 0.12, 0.06), fabric(t.fabric), 0, 1.15, -1.56));
  // ที่นอน ผ้าปู ผ้านวม
  g.add(M(rbox(2.32, 0.3, 3.12, 0.1, 4), fabric('#f3f1ee'), 0, 0.65, 0.02));
  g.add(M(cushion(2.42, 0.12, 2.0, 0.08), fabric(t.rug), 0, 0.84, 0.58));
  g.add(M(cushion(2.44, 0.1, 0.42, 0.06), fabric('#fbfaf7'), 0, 0.9, -0.38)); // ผ้านวมพับ
  // หมอน 2 ใบ + หมอนอิง
  for (const x of [-0.55, 0.55]) { const p = M(cushion(0.95, 0.2, 0.55, 0.12), fabric('#ffffff'), x, 0.92, -1.18); p.rotation.x = -0.18; g.add(p); }
  const throwP = M(cushion(0.5, 0.16, 0.5, 0.12), fabric(t.fabric), 0.1, 1.02, -0.86); throwP.rotation.set(-0.5, 0.3, 0.1); g.add(throwP);
  // ตุ๊กตาหมีตัวเล็ก
  const bear = new THREE.Group(), fur = fabric('#e8c18f');
  bear.add(M(new THREE.SphereGeometry(0.16, 20, 16), fur, 0, 0.16, 0), M(new THREE.SphereGeometry(0.13, 20, 16), fur, 0, 0.38, 0.02));
  for (const s of [-1, 1]) bear.add(M(new THREE.SphereGeometry(0.05, 12, 10), fur, s * 0.1, 0.49, 0));
  bear.add(M(new THREE.SphereGeometry(0.05, 12, 10), fabric('#f6e6cf'), 0, 0.36, 0.13));
  for (const s of [-1, 1]) bear.add(M(new THREE.SphereGeometry(0.018, 8, 6), black(), s * 0.05, 0.42, 0.13));
  bear.position.set(0.75, 0.86, -0.75); bear.rotation.y = -0.4;
  g.add(bear);
  // โต๊ะข้างเตียง + โคมเล็ก + หนังสือ
  const st = new THREE.Group();
  st.add(M(rbox(0.7, 0.62, 0.6, 0.05), wood(frameC), 0, 0.31, 0));
  st.add(M(rbox(0.6, 0.05, 0.02, 0.01), metal(), 0, 0.42, 0.31));
  st.add(M(cyl(0.07, 0.1, 0.18), pbr('#efe9e1', 0.3), 0.12, 0.71, -0.05));
  st.add(M(cyl(0.1, 0.16, 0.18, 24), glow(t.lamp, 0.9), 0.12, 0.88, -0.05));
  st.add(M(rbox(0.32, 0.05, 0.24, 0.01), pbr('#c9bcff', 0.7), -0.14, 0.65, 0.06), M(rbox(0.3, 0.04, 0.22, 0.01), pbr('#f2d9a8', 0.7), -0.13, 0.7, 0.05));
  st.position.set(1.65, 0, -1.25);
  g.add(st);
  return g;
}

// ---------------------------------------------------------------- โซฟาเบาะนุ่ม ขาไม้
export function sofa(t) {
  const g = new THREE.Group();
  const col = t.dark ? '#2e2c35' : (t.fabric === '#ffffff' ? '#f29bb8' : t.fabric);
  const f = fabric(col), fr = wood(t.dark ? '#2a2420' : '#9a7356');
  g.add(M(rbox(3.5, 0.28, 1.2, 0.08), f, 0, 0.36, 0));
  g.add(M(rbox(3.5, 0.75, 0.3, 0.12), f, 0, 0.78, -0.48));
  for (const s of [-1, 1]) g.add(M(rbox(0.32, 0.6, 1.2, 0.12), f, s * 1.62, 0.6, 0));
  for (const x of [-0.75, 0.75]) g.add(M(cushion(1.48, 0.16, 0.95, 0.12), f, x, 0.56, 0.08));
  for (const x of [-0.75, 0.75]) { const b = M(cushion(1.42, 0.14, 0.55, 0.12), f, x, 0.95, -0.25); b.rotation.x = Math.PI / 2 - 0.25; g.add(b); }
  const pc = t.dark ? ['#c9bcff', '#e9c891'] : ['#ffd98a', '#7fe0c4'];
  [[-1.15, pc[0], 0.25], [1.15, pc[1], -0.25]].forEach(([x, c, r]) => { const p = M(cushion(0.55, 0.14, 0.55, 0.14), fabric(c), x, 0.92, -0.12); p.rotation.set(Math.PI / 2 - 0.3, 0, r); g.add(p); });
  // ผ้าห่มพาดแขนโซฟา
  const throwB = M(rbox(0.5, 0.04, 1.0, 0.02), fabric(t.rug), 1.62, 0.92, 0.05); g.add(throwB);
  for (const [x, z] of [[-1.6, -0.5], [1.6, -0.5], [-1.6, 0.5], [1.6, 0.5]]) g.add(M(cyl(0.045, 0.03, 0.22, 10), fr, x, 0.11, z));
  // โต๊ะกลางกลมหน้าโซฟา
  const ct = new THREE.Group();
  ct.add(M(cyl(0.6, 0.6, 0.05, 40), fr, 0, 0.5, 0));
  ct.add(M(cyl(0.05, 0.08, 0.48, 12), metal(), 0, 0.25, 0), M(cyl(0.3, 0.32, 0.03, 28), metal(), 0, 0.015, 0));
  ct.add(M(cyl(0.07, 0.065, 0.12), pbr('#f2efe9', 0.3), 0.2, 0.585, 0.1));
  ct.add(M(rbox(0.36, 0.04, 0.26, 0.01), pbr('#d9435a', 0.7), -0.15, 0.545, -0.05));
  ct.position.set(0, 0, 1.55);
  g.add(ct);
  return g;
}

// ---------------------------------------------------------------- โต๊ะคอม
export function desk(t, screenTex) {
  const g = new THREE.Group();
  const top = t.dark ? wood('#2b2622', 0.5) : wood('#b48a66', 0.5);
  g.add(M(rbox(2.9, 0.07, 1.15, 0.025), top, 0, 1.06, 0));
  // ตู้ลิ้นชักด้านขวา + ขาโลหะด้านซ้าย
  const body = t.dark ? pbr('#202026', 0.55) : pbr('#efe9e1', 0.55);
  g.add(M(rbox(0.75, 1.0, 1.0, 0.03), body, 0.98, 0.51, 0));
  for (const y of [0.25, 0.6, 0.88]) g.add(M(rbox(0.3, 0.025, 0.02, 0.008), metal(), 0.98, y, 0.51));
  for (const z of [-0.45, 0.45]) g.add(M(rbox(0.05, 1.03, 0.05, 0.015), black(), -1.35, 0.52, z));
  g.add(M(rbox(0.05, 0.05, 0.95, 0.015), black(), -1.35, 0.06, 0));
  // จอบางบนขาตั้ง
  const scr = new THREE.Group();
  scr.add(M(rbox(1.56, 0.92, 0.05, 0.02), black(), 0, 0, 0));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.86), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }));
  face.position.z = 0.027;
  scr.add(face);
  scr.position.set(-0.15, 1.72, -0.3);
  scr.rotation.x = -0.05;
  g.add(scr);
  g.add(M(rbox(0.06, 0.45, 0.04, 0.015), metal('#9a9aa6', 0.3), -0.15, 1.3, -0.35));
  g.add(M(rbox(0.36, 0.02, 0.24, 0.01), metal('#9a9aa6', 0.3), -0.15, 1.1, -0.32));
  // คีย์บอร์ด + เมาส์ + แผ่นรอง
  g.add(M(rbox(1.25, 0.008, 0.48, 0.004), fabric(t.dark ? '#2a2733' : '#d9d2c7'), -0.1, 1.1, 0.22));
  g.add(M(rbox(0.82, 0.035, 0.27, 0.012), pbr('#f4f2ef', 0.5), -0.25, 1.12, 0.2));
  const cap = pbr('#ffffff', 0.45);
  const keys = new THREE.InstancedMesh(rbox(0.045, 0.02, 0.045, 0.008, 2), cap, 15 * 5);
  const mm = new THREE.Matrix4();
  let n = 0;
  for (let r = 0; r < 5; r++) for (let c = 0; c < 15; c++) { mm.setPosition(-0.6 + c * 0.05, 1.145, 0.1 + r * 0.05); keys.setMatrixAt(n++, mm); }
  keys.castShadow = true;
  g.add(keys);
  const mouse = M(new THREE.SphereGeometry(0.06, 20, 14), pbr('#f4f2ef', 0.4), 0.35, 1.115, 0.22); mouse.scale.set(0.75, 0.38, 1.1); g.add(mouse);
  // โคมตั้งโต๊ะแบบแขนพับ
  const dl = new THREE.Group();
  dl.add(M(cyl(0.1, 0.11, 0.03), black(), 0, 0, 0));
  const a1 = M(cyl(0.012, 0.012, 0.5, 10), black(), 0, 0.22, -0.06); a1.rotation.x = -0.25; dl.add(a1);
  const a2 = M(cyl(0.012, 0.012, 0.42, 10), black(), 0, 0.5, 0.06); a2.rotation.x = 1.0; dl.add(a2);
  const head = M(cyl(0.05, 0.1, 0.13, 20), black(), 0, 0.55, 0.24); head.rotation.x = 0.6; dl.add(head);
  dl.add(M(new THREE.SphereGeometry(0.045, 16, 12), glow(t.lamp, 2.2), 0, 0.5, 0.27));
  dl.position.set(1.1, 1.1, -0.3);
  g.add(dl);
  // แก้วกาแฟ + กระถางเล็ก + กองหนังสือ
  g.add(M(cyl(0.075, 0.07, 0.16), pbr(t.fabric, 0.35), 0.75, 1.17, 0.25));
  const handle = M(new THREE.TorusGeometry(0.045, 0.012, 8, 16), pbr(t.fabric, 0.35), 0.84, 1.17, 0.25); handle.rotation.y = Math.PI / 2; g.add(handle);
  g.add(succulent(0.55, 1.09, -0.35));
  g.add(M(rbox(0.36, 0.05, 0.26, 0.01), pbr('#e9c891', 0.7), -1.05, 1.12, -0.25), M(rbox(0.33, 0.06, 0.24, 0.01), pbr('#8fb8a8', 0.7), -1.04, 1.175, -0.24));
  // เก้าอี้ทำงาน
  g.add(chair(t));
  return g;
}
function chair(t) {
  const c = new THREE.Group();
  const seatM = fabric(t.dark ? '#3a3640' : t.rug), frame = black();
  c.add(M(cushion(0.72, 0.1, 0.68, 0.1), seatM, 0, 0.62, 0));
  const back = M(cushion(0.66, 0.08, 0.72, 0.1), seatM, 0, 1.05, 0.38); back.rotation.x = Math.PI / 2 - 0.12; c.add(back);
  c.add(M(cyl(0.03, 0.03, 0.42, 12), metal('#9a9aa6'), 0, 0.37, 0));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leg = M(rbox(0.34, 0.035, 0.05, 0.015), frame, Math.cos(a) * 0.17, 0.12, Math.sin(a) * 0.17); leg.rotation.y = -a; c.add(leg);
    c.add(M(new THREE.SphereGeometry(0.035, 10, 8), frame, Math.cos(a) * 0.33, 0.04, Math.sin(a) * 0.33));
  }
  c.position.set(-0.2, 0, 1.0);
  return c;
}

// ---------------------------------------------------------------- โคมไฟตั้งพื้นแบบโค้ง
export function floorLamp(t) {
  // โคมสามขาไม้วอลนัท + โป๊ะผ้าลินินทรงกลอง เรืองแสงอุ่นจากด้านใน
  const g = new THREE.Group();
  const legM = wood('#5a3d2b', 0.5);
  const topY = 1.55, spread = 0.42;
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + Math.PI / 6;
    const foot = new THREE.Vector3(Math.cos(a) * spread, 0, Math.sin(a) * spread);
    const head = new THREE.Vector3(Math.cos(a) * 0.05, topY, Math.sin(a) * 0.05);
    const len = foot.distanceTo(head);
    const leg = M(cyl(0.022, 0.03, len, 12), legM, (foot.x + head.x) / 2, len / 2 * (topY / len), (foot.z + head.z) / 2);
    leg.position.y = topY / 2;
    leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), head.clone().sub(foot).normalize());
    g.add(leg);
    g.add(M(cyl(0.032, 0.032, 0.04, 12), metal(), foot.x, 0.02, foot.z)); // ปลอกขาทองเหลือง
  }
  g.add(M(cyl(0.07, 0.07, 0.06, 20), metal(), 0, topY, 0)); // ข้อต่อบน
  g.add(M(cyl(0.014, 0.014, 0.32, 10), metal(), 0, topY + 0.16, 0)); // แกนขึ้นไปที่หลอด
  // โป๊ะทรงกลอง (เปิดบน-ล่าง) ด้านนอกผ้า ด้านในเรือง
  const shadeY = topY + 0.42, rTop = 0.36, rBot = 0.42, hh = 0.46;
  const shadeGeo = new THREE.CylinderGeometry(rTop, rBot, hh, 48, 1, true);
  const outer = M(shadeGeo, fabric(t.dark ? '#d9cbb2' : '#efe6d6'), 0, shadeY, 0);
  outer.material = outer.material.clone();
  outer.material.emissive = new THREE.Color(t.lamp);
  outer.material.emissiveIntensity = 0.35; // ผ้าโปร่งแสงนิดๆ เวลาเปิดไฟ
  g.add(outer);
  const inner = new THREE.Mesh(shadeGeo, glow(t.lamp, 1.2).clone());
  inner.material.side = THREE.BackSide;
  inner.position.y = shadeY; inner.scale.set(0.985, 1, 0.985);
  g.add(inner);
  for (const [y, r] of [[shadeY + hh / 2, rTop], [shadeY - hh / 2, rBot]]) {
    const ring = M(new THREE.TorusGeometry(r, 0.01, 8, 48), metal(), 0, y, 0);
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
  }
  g.add(M(new THREE.SphereGeometry(0.08, 16, 12), glow(t.lamp, 3.2), 0, shadeY - 0.02, 0));
  // แสงตกพื้นนุ่มๆ ใต้โคม
  const tip = new THREE.Vector3(0, 0, 0);
  const poolTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1.1, 40), new THREE.MeshBasicMaterial({ map: poolTex, color: t.lamp, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.6 }));
  pool.rotation.x = -Math.PI / 2; pool.position.set(tip.x, 0.012, 0);
  g.add(pool);
  g.userData.bulb = new THREE.Vector3(0, shadeY - 0.1, 0);
  return g;
}

// ---------------------------------------------------------------- ต้นไม้ในกระถางเซรามิก
const leafGeo = (() => {
  // ใบรูปหยดน้ำ โค้งเล็กน้อย
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.bezierCurveTo(0.16, 0.12, 0.14, 0.42, 0, 0.6); s.bezierCurveTo(-0.14, 0.42, -0.16, 0.12, 0, 0);
  const geo = new THREE.ShapeGeometry(s, 10);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, -Math.abs(p.getX(i)) * 0.5 + p.getY(i) * p.getY(i) * 0.3);
  geo.computeVertexNormals();
  geo.userData.shared = true;
  return geo;
})();
export function plant(kind = 0, potColor = '#efe9e1') {
  const g = new THREE.Group();
  const potM = pbr(potColor, 0.35);
  const pts = [[0, 0], [0.2, 0], [0.26, 0.05], [0.3, 0.5], [0.32, 0.52], [0.3, 0.54], [0.28, 0.5]].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(M(new THREE.LatheGeometry(pts, 32), potM, 0, 0, 0));
  g.add(M(cyl(0.28, 0.28, 0.02, 24), pbr('#3b2a20', 1), 0, 0.48, 0)); // ดิน
  const greens = ['#3f8f5e', '#4fa36c', '#2f7a4f', '#5cb37a'];
  if (kind === 1) { // ลิ้นมังกร: ใบตั้งตรง
    for (let i = 0; i < 9; i++) {
      const l = M(leafGeo, pbr(greens[i % 4], 0.5, 0, { side: THREE.DoubleSide }), Math.cos(i * 2.4) * 0.1, 0.48, Math.sin(i * 2.4) * 0.1);
      l.scale.set(0.45, 1.6 + (i % 3) * 0.35, 1); l.rotation.set(Math.sin(i) * 0.12, i * 2.4, Math.cos(i) * 0.12);
      g.add(l);
    }
  } else { // ใบกว้างแผ่ออก
    for (let i = 0; i < 14; i++) {
      const a = i * 2.39, tilt = 0.35 + (i % 4) * 0.18;
      const stem = new THREE.Group();
      stem.position.set(0, 0.5, 0);
      stem.rotation.set(0, a, 0);
      const l = M(leafGeo, pbr(greens[i % 4], 0.45, 0, { side: THREE.DoubleSide }), 0, 0.15 + (i % 3) * 0.12, 0);
      l.rotation.x = -tilt; l.scale.setScalar(1.1 + (i % 3) * 0.2);
      stem.add(l);
      g.add(stem);
    }
  }
  return g;
}
function succulent(x, y, z) {
  const g = new THREE.Group();
  g.add(M(cyl(0.08, 0.06, 0.1, 20), pbr('#f2efe9', 0.3), 0, 0.05, 0));
  for (let i = 0; i < 8; i++) {
    const l = M(new THREE.SphereGeometry(0.035, 10, 8), pbr(i % 2 ? '#7fb394' : '#9cc9aa', 0.6), Math.cos(i * 0.8) * 0.04, 0.12, Math.sin(i * 0.8) * 0.04);
    l.scale.set(0.7, 1.4, 0.7); l.rotation.set(Math.sin(i * 0.8) * 0.6, 0, -Math.cos(i * 0.8) * 0.6);
    g.add(l);
  }
  g.position.set(x, y, z);
  return g;
}

// ---------------------------------------------------------------- ของแต่ง: กรอบรูป ชั้นลอย แจกัน เทียน
export function frame(w, h, color, art) {
  const g = new THREE.Group();
  g.add(M(rbox(w, h, 0.05, 0.012), pbr(color, 0.4, color === '#c9a46a' ? 1 : 0), 0, 0, 0));
  g.add(M(new THREE.BoxGeometry(w - 0.1, h - 0.1, 0.01), pbr('#f7f4ee', 0.9), 0, 0, 0.026));
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.22, h - 0.22), new THREE.MeshStandardMaterial({ map: artTexture(art), roughness: 0.8 }));
  p.position.z = 0.032;
  g.add(p);
  return g;
}
function artTexture(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  const pal = { moon: ['#1d1b33', '#ffd9a8', '#c9bcff'], hill: ['#f4e3d0', '#8fb8a8', '#e9a88f'], star: ['#151420', '#c9bcff', '#ffd98a'] }[kind] || ['#eee', '#999', '#555'];
  g.fillStyle = pal[0]; g.fillRect(0, 0, 256, 256);
  if (kind === 'moon') { g.fillStyle = pal[1]; g.beginPath(); g.arc(150, 100, 52, 0, 7); g.fill(); g.fillStyle = pal[0]; g.beginPath(); g.arc(172, 88, 48, 0, 7); g.fill(); g.fillStyle = pal[2]; for (let i = 0; i < 18; i++) g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  if (kind === 'hill') { g.fillStyle = pal[2]; g.beginPath(); g.arc(170, 90, 34, 0, 7); g.fill(); g.fillStyle = pal[1]; g.beginPath(); g.ellipse(90, 260, 170, 110, 0, 0, 7); g.fill(); g.fillStyle = '#6f9c8b'; g.beginPath(); g.ellipse(230, 270, 140, 90, 0, 0, 7); g.fill(); }
  if (kind === 'star') { g.strokeStyle = pal[1]; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 11; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 34 : 80; g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } g.stroke(); g.fillStyle = pal[2]; g.beginPath(); g.arc(128, 128, 6, 0, 7); g.fill(); }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
export function wallShelf(t) {
  const g = new THREE.Group();
  g.add(M(rbox(1.6, 0.06, 0.32, 0.015), wood(t.dark ? '#2b2622' : '#b48a66'), 0, 0, 0));
  // แจกันเซรามิก + กิ่งแห้ง
  const vasePts = [[0, 0], [0.08, 0], [0.11, 0.08], [0.09, 0.2], [0.05, 0.28], [0.06, 0.32]].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(M(new THREE.LatheGeometry(vasePts, 28), pbr('#ece4f8', 0.25), -0.5, 0.03, 0));
  for (let i = 0; i < 3; i++) { const s = M(cyl(0.006, 0.006, 0.42, 6), pbr('#b08968', 0.8), -0.5 + (i - 1) * 0.03, 0.5, 0); s.rotation.z = (i - 1) * 0.25; g.add(s); }
  // เทียนในแก้ว
  g.add(M(cyl(0.06, 0.06, 0.1, 20), pbr('#ffffff', 0.05, 0, { transparent: true, opacity: 0.35 }), 0.05, 0.08, 0));
  g.add(M(cyl(0.05, 0.05, 0.07, 20), pbr('#f6efe3', 0.7), 0.05, 0.065, 0));
  g.add(M(new THREE.SphereGeometry(0.014, 8, 6), glow('#ffc27a', 3), 0.05, 0.115, 0));
  // หนังสือตั้ง
  ['#c9bcff', '#e9c891', '#8fb8a8', '#f2a7b8'].forEach((c, i) => g.add(M(rbox(0.05, 0.26 - i * 0.02, 0.2, 0.008), pbr(c, 0.7), 0.4 + i * 0.055, 0.16 - i * 0.01, 0)));
  return g;
}

// ---------------------------------------------------------------- ตัวอักษรสลักบนดาว (ทั้งสองหน้า)
let dpTex = null;
export function engraveDP(size, z) {
  if (!dpTex) {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    // ตัวเล็ก ลายมือเขียนอังกฤษ
    g.font = 'italic 64px "Segoe Script", "Brush Script MT", "Dancing Script", "Snell Roundhand", cursive';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(255,246,220,0.85)'; g.fillText('DP', 128 + 2, 140 + 3); // ขอบสว่างล่าง = ร่องสลัก
    g.fillStyle = '#7a4a16'; g.fillText('DP', 128, 140);
    dpTex = new THREE.CanvasTexture(c);
    dpTex.colorSpace = THREE.SRGBColorSpace;
    dpTex.anisotropy = 8;
  }
  const mat = shared('dp', () => new THREE.MeshStandardMaterial({ map: dpTex, transparent: true, roughness: 0.5, metalness: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  const geo = new THREE.PlaneGeometry(size, size);
  geo.userData.shared = false;
  const g = new THREE.Group();
  const front = new THREE.Mesh(geo, mat); front.position.z = z;
  const back = new THREE.Mesh(geo, mat); back.position.z = -z; back.rotation.y = Math.PI;
  g.add(front, back);
  return g;
}

// ---------------------------------------------------------------- ต้นคริสต์มาส + กล่องของขวัญ
export function christmasTree(t) {
  const g = new THREE.Group();
  const lights = [];
  // กระถางไม้ + ลำต้น
  g.add(M(rbox(0.9, 0.55, 0.9, 0.05), wood(t.dark ? '#3a2e26' : '#9a7356'), 0, 0.28, 0));
  g.add(M(rbox(0.96, 0.06, 0.96, 0.02), metal(), 0, 0.57, 0));
  g.add(M(cyl(0.12, 0.16, 0.6, 14), pbr('#5a3d2b', 0.9), 0, 0.85, 0));
  // ใบสน 6 ชั้น: กรวยหยักเป็นกิ่ง
  const greens = ['#1f5a3c', '#24663f', '#2b7346'];
  const layers = 6;
  for (let i = 0; i < layers; i++) {
    const k = 1 - i / layers;
    const r = 0.35 + k * 1.05, h = 0.95, y = 1.05 + i * 0.5;
    const geo = new THREE.ConeGeometry(r, h, 28, 3, true);
    const p = geo.attributes.position;
    for (let j = 0; j < p.count; j++) { // ขอบล่างหยักเป็นปลายกิ่ง
      const x = p.getX(j), z = p.getZ(j), a = Math.atan2(z, x), low = p.getY(j) < -h / 2 + 0.01;
      const wob = 1 + Math.sin(a * 14) * 0.07 + (Math.random() - 0.5) * 0.06;
      p.setX(j, x * wob); p.setZ(j, z * wob);
      if (low) p.setY(j, p.getY(j) - Math.abs(Math.sin(a * 7)) * 0.1);
    }
    geo.computeVertexNormals();
    g.add(M(geo, pbr(greens[i % 3], 0.85, 0, { side: THREE.DoubleSide }), 0, y + h / 2, 0));
    // ลูกบอลประดับ + ไฟกะพริบรอบชั้น
    const n = Math.round(5 + k * 9);
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2 + i * 0.7, rr = r * 0.86;
      const by = y + 0.18 + (j % 2) * 0.08;
      if (j % 2 === 0) {
        const col = ['#c9a46a', '#d9435a', '#f2f0ea', '#c9bcff'][(i + j) % 4];
        g.add(M(new THREE.SphereGeometry(0.075, 18, 14), pbr(col, 0.18, col === '#f2f0ea' ? 0.2 : 0.9), Math.cos(a) * rr, by, Math.sin(a) * rr));
      } else {
        const col = ['#ffd38a', '#ffe9c2', '#ff9a7a'][j % 3];
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshBasicMaterial({ color: col, toneMapped: false }));
        b.position.set(Math.cos(a) * (rr + 0.05), by + 0.1, Math.sin(a) * (rr + 0.05));
        b.userData.phase = Math.random() * 6;
        lights.push(b); g.add(b);
      }
    }
  }
  // ดาวบนยอด
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.1 : 0.24; i ? starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r) : starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
  starGeo.center();
  const star = new THREE.Mesh(starGeo, new THREE.MeshStandardMaterial({ color: '#ffd98a', emissive: '#ffb347', emissiveIntensity: 1.6, metalness: 0.6, roughness: 0.25 }));
  star.position.y = 1.05 + layers * 0.5 + 0.55;
  star.add(engraveDP(0.2, 0.047));
  g.add(star);
  // ของขวัญใต้ต้น
  const gifts = [[0.95, 0.35, 0.6, 0.5, '#d9435a', '#f2f0ea'], [-0.85, 0.5, 0.45, 0.4, '#f2f0ea', '#c9a46a'], [0.2, 1.05, 0.55, 0.32, '#2b7346', '#d9435a'], [-0.3, -0.95, 0.4, 0.3, '#c9bcff', '#ffffff'], [1.05, -0.5, 0.35, 0.42, '#c9a46a', '#d9435a']];
  for (const [x, z, s, h, c, rb] of gifts) {
    const box = new THREE.Group();
    box.add(M(rbox(s, h, s, 0.02), pbr(c, 0.55), 0, h / 2, 0));
    box.add(M(new THREE.BoxGeometry(s + 0.01, h + 0.01, 0.06), pbr(rb, 0.35, 0.3), 0, h / 2, 0));
    box.add(M(new THREE.BoxGeometry(0.06, h + 0.01, s + 0.01), pbr(rb, 0.35, 0.3), 0, h / 2, 0));
    for (const sgn of [-1, 1]) { const bow = M(new THREE.TorusGeometry(0.06, 0.02, 8, 16), pbr(rb, 0.35, 0.3), sgn * 0.06, h + 0.04, 0); bow.rotation.y = Math.PI / 2; bow.rotation.x = sgn * 0.5; box.add(bow); }
    box.position.set(x, 0, z);
    box.rotation.y = x * 0.6;
    g.add(box);
  }
  g.userData.lights = lights;
  g.userData.star = star;
  return g;
}

// ---------------------------------------------------------------- environment สำหรับแสงสะท้อน (แบบห้องสตูดิโอเล็กๆ)
export function studioEnv(renderer) {
  const s = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(10, 6, 10), new THREE.MeshBasicMaterial({ color: '#3a3646', side: THREE.BackSide }));
  s.add(room);
  const panel = (w, h, x, y, z, c, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.y = ry; s.add(m); };
  panel(4, 2, 0, 2.9, 0, '#fff4e6'); s.children.at(-1).rotation.x = Math.PI / 2;
  panel(2.5, 2, -4.9, 1, 0, '#ffd6b0', Math.PI / 2);
  panel(2.5, 2, 4.9, 1, 1, '#c9bcff', -Math.PI / 2);
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(s, 0.04).texture;
  pm.dispose();
  return env;
}
