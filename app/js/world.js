// โลก 3D ของ Hope World: ห้องแบบ diorama ลอยอยู่กลางท้องฟ้าแห่งความหวัง
import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { buildAvatar, buildAssistant, toon, shade, starGeo } from './avatar.js';
import { t as tr } from './i18n.js';
import * as P from './props.js';

export const THEMES = {
  // ดำมินิมอล: ผนังและพื้นดำ ไฟทองอุ่น โซฟาลาเวนเดอร์ พรมขาวนวล (ค่าเริ่มต้นของห้องใหม่)
  noir: { name: 'ดำมินิมอล', icon: '🖤', wall: '#17161d', wall2: '#121118', floor: '#34303a', trim: '#e9c891', lamp: '#ffd9a8',
    sky: ['#06060b', '#17142a', '#3d3160'], fog: '#0c0b13', fabric: '#c9bcff', rug: '#ebe7f3', star: 0.85, rim: '#2a2733', rock: '#1b1a22' },
  twilight: { name: 'สนธยา', icon: '🌆', wall: '#3b3566', wall2: '#332d5a', floor: '#c99a74', trim: '#ffd98a', lamp: '#ffb38a',
    sky: ['#1f1a45', '#5a3f86', '#ff9e80'], fog: '#2a2350', fabric: '#ff8fb1', rug: '#b8a6ff', star: 0.9 },
  sakura: { name: 'ซากุระรุ่งอรุณ', icon: '🌸', wall: '#e3b9c6', wall2: '#d6a9b8', floor: '#e6cfb4', trim: '#ffffff', lamp: '#ffd1dc',
    sky: ['#7d6fb8', '#f0a6c0', '#ffe0c2'], fog: '#e8b9c9', fabric: '#ffffff', rug: '#ff8fb1', star: 0.15 },
  mint: { name: 'ป่ามินต์', icon: '🌿', wall: '#2f5d5a', wall2: '#284f4d', floor: '#d9c3a0', trim: '#ffd98a', lamp: '#fff1c2',
    sky: ['#123a44', '#2f7f7a', '#c8f0c8'], fog: '#2a5a58', fabric: '#ffd98a', rug: '#7fe0c4', star: 0.5 },
  neon: { name: 'นีออนเที่ยงคืน', icon: '🌃', wall: '#1c1a2e', wall2: '#171527', floor: '#2a2840', trim: '#ff4fd8', lamp: '#4ff0ff',
    sky: ['#05040f', '#2a0f4a', '#7a1f6a'], fog: '#120d25', fabric: '#4ff0ff', rug: '#ff4fd8', star: 1 },
  cocoa: { name: 'คาเฟ่โกโก้', icon: '☕', wall: '#6b4a3a', wall2: '#5d3f31', floor: '#3d2a22', trim: '#ffd98a', lamp: '#ffc98a',
    sky: ['#2b1b2e', '#a0524a', '#ffc07a'], fog: '#3a2526', fabric: '#f4e3c8', rug: '#c2543f', star: 0.6 },
};

export const FURNITURE = {
  sofa: ['โซฟา', '🛋'], bed: ['เตียง', '🛏'], desk: ['โต๊ะทำงาน', '🖥'], rug: ['พรม', '🟣'], plants: ['ต้นไม้', '🪴'],
  lamp: ['โคมไฟ', '💡'], telescope: ['กล้องดูดาว', '🔭'], piano: ['เปียโน', '🎹'], arcade: ['ตู้เกม', '🕹'],
  tree: ['ต้นคริสต์มาส', '🎄'],
};

const W = 18, D = 14, H = 5.6; // ขนาดห้อง (ห้องใหญ่)

export class World {
  constructor(canvas, { quality = 'auto' } = {}) {
    this.canvas = canvas;
    this.clock = new THREE.Clock();
    this.pickHandlers = [];
    this.mixers = [];
    this.npcs = [];
    this.books = [];
    const lowEnd = quality === 'low' || (quality === 'auto' && matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 500);
    this.lowEnd = lowEnd;

    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowEnd, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio, lowEnd ? 1.25 : 2));
    r.shadowMap.enabled = !lowEnd;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.environment = P.studioEnv(r); // แสงสะท้อนให้ไม้/โลหะ/เซรามิกดูจริง
    this.scene.environmentIntensity = 0.55;
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
    this.camera.position.set(13, 11, 15);
    const c = this.controls = new OrbitControls(this.camera, canvas);
    c.target.set(-0.5, 1.4, -0.5);
    c.enableDamping = true;
    c.dampingFactor = 0.08;
    c.minDistance = 6;
    c.maxDistance = 58;
    c.minPolarAngle = 0.25;
    c.maxPolarAngle = 1.38;
    c.minAzimuthAngle = -0.15;
    c.maxAzimuthAngle = 1.75;
    c.enablePan = true;
    c.screenSpacePanning = true;
    c.autoRotate = false;

    this.sky = this.buildSky();
    this.scene.add(this.sky);
    this.outside = this.buildOutside();
    this.scene.add(this.outside);
    this.lights = this.buildLights();
    this.room = new THREE.Group();
    this.scene.add(this.room);
    this.actors = new THREE.Group();
    this.scene.add(this.actors);
    this.fireflies = this.buildFireflies();
    this.scene.add(this.fireflies);

    this.bindPointer();
    addEventListener('resize', () => this.resize());
    this.resize();
    const home = this.homeView();
    this.camera.position.copy(home.cam);
    c.target.copy(home.target);
    this.renderer.setAnimationLoop(() => this.tick());
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // จอแนวตั้ง (มือถือ) ถอยกล้องให้เห็นทั้งห้อง
    this.camera.fov = w < h ? 58 : 42;
    this.camera.updateProjectionMatrix();
  }

  // ------------------------------------------------------------ sky & outside
  buildSky() {
    const geo = new THREE.SphereGeometry(180, 32, 16);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, bottom: { value: new THREE.Color() } },
      vertexShader: 'varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; varying vec3 vp;
        void main(){ float h = vp.y; vec3 c = h > 0.0 ? mix(mid, top, smoothstep(0.0, 0.7, h)) : mix(mid, bottom, smoothstep(0.0, -0.35, h));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
        }`,
    });
    return new THREE.Mesh(geo, mat);
  }

  buildOutside() {
    const g = new THREE.Group();
    // ดาว
    const n = 900, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = Math.random() * Math.PI * 2, v = Math.random() * 0.9 + 0.05, R = 150;
      pos.set([Math.cos(u) * Math.sin(v * Math.PI / 2) * R, Math.cos(v * Math.PI / 2) * R * 0.9 + 10, Math.sin(u) * Math.sin(v * Math.PI / 2) * R], i * 3);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.starMat = new THREE.PointsMaterial({ color: '#ffffff', size: 1.1, sizeAttenuation: true, transparent: true, opacity: 0.9, depthWrite: false });
    g.add(new THREE.Points(sg, this.starMat));
    // ดวงจันทร์
    this.moon = new THREE.Mesh(new THREE.SphereGeometry(7, 32, 16), new THREE.MeshBasicMaterial({ color: '#fff3d6' }));
    this.moon.position.set(-60, 55, -110);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(11, 32, 16), new THREE.MeshBasicMaterial({ color: '#ffd9a8', transparent: true, opacity: 0.12 }));
    this.moon.add(halo);
    g.add(this.moon);
    // เกาะลอยฟ้า
    this.islands = [];
    const spots = [[-38, -6, -40, 4], [30, -10, -55, 6], [-55, 4, -15, 3], [45, 2, -20, 3.5], [-15, -16, -70, 7], [10, 14, -80, 4]];
    for (const [x, y, z, s] of spots) {
      const isl = this.island(s);
      isl.position.set(x, y, z);
      isl.userData.base = y;
      isl.userData.phase = Math.random() * 6;
      g.add(isl);
      this.islands.push(isl);
    }
    // ทะเลเมฆด้านล่าง
    this.clouds = new THREE.Group();
    for (let i = 0; i < 26; i++) {
      const cl = new THREE.Group();
      for (let j = 0; j < 4; j++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(2 + Math.random() * 2.5, 16, 10), toon('#ffffff', { transparent: true, opacity: 0.85 }));
        puff.position.set(j * 2.6 - 4, Math.random(), Math.random() * 2);
        cl.add(puff);
      }
      const a = Math.random() * Math.PI * 2, rr = 25 + Math.random() * 70;
      cl.position.set(Math.cos(a) * rr, -18 - Math.random() * 8, Math.sin(a) * rr);
      cl.scale.setScalar(0.8 + Math.random());
      this.clouds.add(cl);
    }
    g.add(this.clouds);
    return g;
  }

  island(s) {
    const g = new THREE.Group();
    const top = new THREE.Mesh(new THREE.CylinderGeometry(s, s * 0.85, s * 0.35, 14), toon('#8ed1a0'));
    const rock = new THREE.Mesh(new THREE.ConeGeometry(s * 0.85, s * 1.6, 14), toon('#7a6a8f'));
    rock.position.y = -s;
    rock.rotation.x = Math.PI;
    g.add(top, rock);
    for (let i = 0; i < Math.ceil(s / 1.4); i++) {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * s / 3, 0.15 * s / 3, s * 0.4, 6), toon('#7a4f3a'));
      trunk.position.y = s * 0.35;
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(s * 0.28, 12, 8), toon(['#ff9fb8', '#7fe0c4', '#ffd98a', '#b8a6ff'][i % 4]));
      leaf.position.y = s * 0.65;
      tree.add(trunk, leaf);
      const a = i * 2.3;
      tree.position.set(Math.cos(a) * s * 0.5, 0, Math.sin(a) * s * 0.5);
      g.add(tree);
    }
    // แสงเล็กๆ บนเกาะ (ความหวังของคนอื่น)
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(s * 0.08, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffd98a' }));
    lamp.position.set(s * 0.3, s * 0.3, -s * 0.3);
    g.add(lamp);
    return g;
  }

  buildLights() {
    const L = {};
    L.hemi = new THREE.HemisphereLight('#c9c2ff', '#3a2a40', 0.9);
    L.sun = new THREE.DirectionalLight('#ffe2c4', 1.6);
    L.sun.position.set(8, 16, 10);
    L.sun.castShadow = true;
    L.sun.shadow.mapSize.set(this.lowEnd ? 512 : 2048, this.lowEnd ? 512 : 2048);
    Object.assign(L.sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 60 });
    L.sun.shadow.bias = -0.0005;
    L.sun.shadow.radius = 4;
    L.lamp = new THREE.PointLight('#ffb38a', 14, 12, 1.6);
    L.lamp.position.set(4.6, 2.6, -3.6);
    L.window = new THREE.PointLight('#ffd0e0', 8, 10, 1.8);
    L.window.position.set(-3.5, 2.8, -D / 2 + 0.6);
    L.tree = new THREE.PointLight('#ffc98a', 0, 6, 1.8);
    for (const l of Object.values(L)) this.scene.add(l);
    return L;
  }

  buildFireflies() {
    const n = this.lowEnd ? 40 : 90, pos = new Float32Array(n * 3);
    this.ffSeed = [];
    for (let i = 0; i < n; i++) {
      pos.set([(Math.random() - 0.5) * W, Math.random() * H * 0.85 + 0.3, (Math.random() - 0.5) * D], i * 3);
      this.ffSeed.push(Math.random() * 10);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.ffBase = pos.slice();
    const mat = new THREE.PointsMaterial({ size: 0.16, map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffd98a' });
    return new THREE.Points(geo, mat);
  }

  // ------------------------------------------------------------ room
  setRoom(room, books = []) {
    const base0 = THEMES[room.theme] || THEMES.twilight;
    const wall = room.wall || base0.wall, floor = room.floor || base0.floor;
    const hsl = {}; new THREE.Color(wall).getHSL(hsl);
    const t = { ...base0, dark: hsl.l < 0.2 }; // ห้องสีเข้ม → ไม้/ผ้าโทนเข้มตาม
    this.theme = t;
    disposeGroup(this.room);
    this.room.clear();
    this.books = [];
    const R = this.room;

    // ฐานลอยแบบ diorama
    const base = new THREE.Mesh(new THREE.BoxGeometry(W + 0.6, 0.7, D + 0.6), toon(shade(floor, -0.22)));
    base.position.y = -0.36;
    base.receiveShadow = true;
    const grass = new THREE.Mesh(new THREE.BoxGeometry(W + 0.7, 0.14, D + 0.7), toon(t.rim || '#8ed1a0'));
    grass.position.y = -0.72;
    R.add(grass);
    const under = new THREE.Mesh(new THREE.ConeGeometry(W * 0.48, 4.5, 4, 1), toon(t.rock || '#7a6a8f'));
    under.position.y = -2.95;
    under.rotation.set(Math.PI, Math.PI / 4, 0);
    under.scale.set(1, 1, D / W);
    R.add(base, under);
    // พื้นไม้เป็นแผ่น
    const planks = 20;
    for (let i = 0; i < planks; i++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(W / planks - 0.02, 0.06, D), this.lowEnd ? toon(shade(floor, (i % 3 - 1) * 0.025)) : P.wood(shade(floor, (i % 3 - 1) * 0.03), 0.62));
      p.position.set(-W / 2 + (i + 0.5) * (W / planks), 0.0, 0);
      p.receiveShadow = true;
      R.add(p);
    }
    // ผนังหลังและซ้าย
    const wallM = toon(wall), wall2M = toon(room.wall ? shade(room.wall, -0.06) : t.wall2);
    const back = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.3), wallM);
    back.position.set(0, H / 2, -D / 2 - 0.15);
    const left = new THREE.Mesh(new THREE.BoxGeometry(0.3, H, D), wall2M);
    left.position.set(-W / 2 - 0.15, H / 2, 0);
    back.receiveShadow = left.receiveShadow = true;
    R.add(back, left);
    // บัวผนัง
    const trimM = toon(t.trim);
    const skirt1 = new THREE.Mesh(new THREE.BoxGeometry(W, 0.18, 0.08), trimM); skirt1.position.set(0, 0.12, -D / 2 + 0.02);
    const skirt2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, D), trimM); skirt2.position.set(-W / 2 + 0.02, 0.12, 0);
    const top1 = skirt1.clone(); top1.position.y = H - 0.1;
    const top2 = skirt2.clone(); top2.position.y = H - 0.1;
    R.add(skirt1, skirt2, top1, top2);

    this.addWindow(R, t);
    this.addFairyLights(R, t);
    this.addLibrary(R, t, books);
    const f = room.furniture || {};
    if (f.rug) this.addRug(R, t);
    if (f.sofa) this.addSofa(R, t);
    if (f.bed) this.addBed(R, t);
    if (f.desk) this.addDesk(R, t);
    if (f.plants) this.addPlants(R, t);
    if (f.lamp) this.addLamp(R, t);
    if (f.telescope) this.addTelescope(R);
    if (f.piano) this.addPiano(R);
    if (f.arcade) this.addArcade(R, t);
    this.tree = null;
    if (f.tree !== false) this.addTree(R, t);
    this.addDecor(R, t);
    this.addSign(R, t);

    // แสงตามธีม
    this.lights.lamp.color.set(t.lamp);
    this.lights.lamp.intensity = f.lamp ? 14 : 4;
    this.lights.tree.intensity = this.tree ? 6 : 0;
    this.lights.window.color.set(t.sky[2]);
    this.sky.material.uniforms.top.value.set(t.sky[0]);
    this.sky.material.uniforms.mid.value.set(t.sky[1]);
    this.sky.material.uniforms.bottom.value.set(t.sky[2]);
    this.scene.fog = new THREE.Fog(t.fog, 60, 170);
    this.starMat.opacity = t.star;
    this.fireflies.material.color.set(t.trim === '#ff4fd8' ? '#4ff0ff' : '#ffd98a');
    R.traverse((o) => { if (o.isMesh && o.castShadow === false && o.geometry.type !== 'PlaneGeometry') o.castShadow = true; });
  }

  addWindow(R, t) {
    const g = new THREE.Group();
    g.position.set(-3.5, 2.8, -D / 2 + 0.02);
    const frameM = toon(t.trim);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.8), new THREE.MeshBasicMaterial({ map: windowTexture(t), toneMapped: false }));
    glass.position.z = 0.02;
    g.add(glass);
    for (const [w, h, x, y] of [[4.5, 0.16, 0, 1.48], [4.5, 0.16, 0, -1.48], [0.16, 3.1, -2.18, 0], [0.16, 3.1, 2.18, 0], [0.08, 2.8, 0, 0], [4.2, 0.08, 0, 0.2]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.14), frameM);
      b.position.set(x, y, 0.07);
      g.add(b);
    }
    const sill = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.12, 0.5), frameM);
    sill.position.set(0, -1.6, 0.25);
    g.add(sill);
    // ม่าน
    for (const s of [-1, 1]) {
      const cur = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 2.9, 4, 10), toon(t.fabric));
      cur.scale.z = 0.4;
      cur.position.set(s * 2.55, -0.1, 0.25);
      g.add(cur);
    }
    g.userData.pick = 'window';
    R.add(g);
  }

  addFairyLights(R, t) {
    const pts = [];
    for (let i = 0; i <= 28; i++) {
      const u = i / 28;
      pts.push(new THREE.Vector3(-W / 2 + 0.2 + u * (W - 0.6), H - 0.45 - Math.sin(u * Math.PI * 4) ** 2 * 0.35, -D / 2 + 0.12));
    }
    for (let i = 0; i <= 20; i++) {
      const u = i / 20;
      pts.push(new THREE.Vector3(-W / 2 + 0.12, H - 0.45 - Math.sin(u * Math.PI * 3) ** 2 * 0.35, -D / 2 + 0.3 + u * (D - 0.6)));
    }
    const colors = [t.trim, '#ff8fb1', '#7fe0c4', '#b8a6ff', '#ffd98a'];
    this.bulbs = [];
    pts.forEach((p, i) => {
      if (i % 2) return;
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: colors[i % colors.length], toneMapped: false }));
      m.position.copy(p);
      m.userData.phase = i * 0.7;
      R.add(m);
      this.bulbs.push(m);
    });
    const wire = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.slice(0, 29)), new THREE.LineBasicMaterial({ color: '#2b2238' }));
    const wire2 = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.slice(29)), new THREE.LineBasicMaterial({ color: '#2b2238' }));
    R.add(wire, wire2);
  }

  addLibrary(R, t, books) {
    // ชั้นหนังสือใหญ่ LibraryStoryHope บนผนังซ้าย
    const g = new THREE.Group();
    g.position.set(-W / 2 + 0.45, 0, -2.4);
    g.rotation.y = Math.PI / 2;
    g.userData.pick = 'library';
    // ชั้นไม้วอลนัท ขอบมน ไฟ LED อุ่นใต้ทุกชั้น หนังสือโทนสุภาพ + ของแต่ง
    const woodC = t.dark ? '#3b2a20' : '#7a5238';
    const wood = this.lowEnd ? toon(woodC) : P.wood(woodC, 0.5), backM = this.lowEnd ? toon('#1f1a1c') : P.wood(t.dark ? '#1c1716' : '#4a3328', 0.7);
    const brass = P.pbr('#c9a46a', 0.3, 1);
    const w = 4.8, h = 4.3, d = 0.62, rows = 5, th = 0.07;
    const M = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    M(new THREE.BoxGeometry(w - 0.1, h, 0.05), backM, 0, h / 2 + 0.12, -d / 2 + 0.03);
    for (const s of [-1, 1]) M(P.rbox(0.12, h + 0.12, d, 0.03), wood, s * (w / 2 - 0.06), (h + 0.12) / 2, 0);
    M(P.rbox(0.06, h - 0.1, d - 0.08, 0.015), wood, 0, h / 2 + 0.12, -0.02); // เสากลาง
    M(P.rbox(w + 0.06, 0.14, d + 0.06, 0.03), wood, 0, 0.07, 0.01); // ฐาน
    M(P.rbox(w + 0.3, 0.1, d + 0.16, 0.035), wood, 0, h + 0.17, 0.03); // คิ้วบน
    M(P.rbox(w + 0.16, 0.06, d + 0.1, 0.02), wood, 0, h + 0.09, 0.02);
    const rowH = (h - th) / rows;
    const ledM = new THREE.MeshBasicMaterial({ color: '#ffd8a0', toneMapped: false });
    for (let i = 0; i <= rows; i++) {
      const y = 0.14 + i * rowH;
      if (i > 0 && i < rows + 1) M(P.rbox(w - 0.2, th, d - 0.04, 0.012), wood, 0, y, 0);
      if (i > 0 && i <= rows) { const led = M(new THREE.BoxGeometry(w - 0.3, 0.012, 0.02), ledM, 0, y - th / 2 - 0.008, d / 2 - 0.08); led.castShadow = false; }
    }
    // หนังสือ: เล่มจริงจาก LibraryStoryHope (คาดทอง แตะเปิดได้) + เล่มประดับโทนสุภาพ
    const palette = t.dark
      ? ['#2c3e5c', '#6b2f3a', '#2f5a48', '#e8dcc4', '#b88a3e', '#3a3842', '#8f7fb8', '#a8636e', '#2f6670']
      : ['#3d5a80', '#9c4a5a', '#4f7a63', '#efe4cf', '#d1a054', '#5b5866', '#a898d0', '#c98a94', '#4a8c94'];
    let bi = 0;
    const half = (w - 0.2) / 2;
    for (let row = 0; row < rows; row++) {
      const y0 = 0.14 + row * rowH + th / 2;
      for (const side of [-1, 1]) { // ซ้าย/ขวาของเสากลาง
        let x = side < 0 ? -half + 0.04 : 0.07;
        const xEnd = side < 0 ? -0.07 : half - 0.04;
        const decorSpot = (row + (side > 0 ? 1 : 0)) % 3 === 1; // บางช่องเว้นที่ไว้วางของแต่ง
        const stop = decorSpot ? xEnd - 0.62 : xEnd;
        while (x < stop) {
          const real = books[bi];
          const bw = real ? 0.13 : 0.07 + Math.random() * 0.06;
          const bh = real ? rowH * 0.8 : rowH * (0.58 + Math.random() * 0.24);
          if (x + bw > stop) break;
          if (!real && Math.random() < 0.08) { // หนังสือวางนอนซ้อนกัน
            const n = 2 + Math.floor(Math.random() * 2);
            for (let k = 0; k < n; k++) M(P.rbox(0.42, 0.06, d * 0.7, 0.01), P.pbr(palette[(row + k * 3 + bi) % palette.length], 0.75), x + 0.22, y0 + 0.03 + k * 0.062, 0.03).rotation.y = (k - 1) * 0.06;
            x += 0.48; continue;
          }
          const color = real ? real.color || palette[bi % palette.length] : palette[Math.floor(Math.random() * palette.length)];
          const book = M(P.rbox(bw, bh, d * 0.74, 0.012), P.pbr(color, real ? 0.55 : 0.72), x + bw / 2, y0 + bh / 2, 0.03);
          if (real) {
            book.userData.pick = 'book:' + real.id;
            for (const k of [0.32, 0.38]) { const band = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.004, 0.016, d * 0.745), brass); band.position.y = bh * k; book.add(band); }
            this.books.push(book);
            bi++;
          } else if (Math.random() < 0.06) book.rotation.z = 0.12;
          x += bw + 0.008;
        }
        if (decorSpot) { // ของแต่ง: แจกัน / ต้นไม้เล็ก / ที่คั่นหนังสือทองเหลือง / ลูกโลก
          const cx = xEnd - 0.3, kind = (row * 2 + (side > 0 ? 1 : 0)) % 4;
          if (kind === 0) { M(new THREE.CylinderGeometry(0.09, 0.12, 0.3, 24), P.pbr(t.dark ? '#e9e4dc' : '#f2efe9', 0.25), cx, y0 + 0.15, 0); M(new THREE.SphereGeometry(0.07, 16, 12), P.pbr('#c9bcff', 0.3), cx, y0 + 0.35, 0); }
          if (kind === 1) { M(new THREE.CylinderGeometry(0.1, 0.08, 0.16, 20), P.pbr('#efe9e1', 0.35), cx, y0 + 0.08, 0); for (let k = 0; k < 6; k++) { const l = M(new THREE.SphereGeometry(0.06, 10, 8), P.pbr(k % 2 ? '#4f9a6c' : '#6fb88a', 0.5), cx + Math.cos(k) * 0.06, y0 + 0.24 + (k % 2) * 0.05, Math.sin(k) * 0.06); l.scale.set(0.6, 1.3, 0.6); } }
          if (kind === 2) { M(P.rbox(0.03, 0.3, 0.2, 0.008), brass, cx - 0.22, y0 + 0.15, 0); M(P.rbox(0.03, 0.3, 0.2, 0.008), brass, cx + 0.22, y0 + 0.15, 0); for (let k = 0; k < 4; k++) M(P.rbox(0.08, 0.26 + (k % 2) * 0.03, 0.4, 0.01), P.pbr(palette[(k + 2) % palette.length], 0.7), cx - 0.13 + k * 0.088, y0 + 0.14, 0); }
          if (kind === 3) { M(new THREE.CylinderGeometry(0.08, 0.1, 0.03, 20), brass, cx, y0 + 0.015, 0); M(new THREE.SphereGeometry(0.14, 24, 18), P.pbr('#3d6e8c', 0.4), cx, y0 + 0.2, 0); const ring = M(new THREE.TorusGeometry(0.17, 0.008, 6, 32), brass, cx, y0 + 0.2, 0); ring.rotation.y = Math.PI / 2; ring.rotation.x = 0.4; }
        }
      }
    }
    // ป้ายทองเหลืองบนคิ้ว
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.42), new THREE.MeshBasicMaterial({ map: textTexture('LibraryStoryHope', { color: '#f3d9a4', bg: '#171419', size: 64, sub: tr('จุดกำเนิดของ Hope') }), transparent: true, toneMapped: false }));
    sign.position.set(0, h + 0.5, 0.06);
    g.add(sign);
    M(P.rbox(2.7, 0.5, 0.03, 0.012), brass, 0, h + 0.5, 0.03);
    const glow = new THREE.PointLight('#ffd8a0', 5, 5.5, 2);
    glow.position.set(0, h - 0.6, 1.0);
    g.add(glow);
    g.traverse((o) => { if (o.isMesh && !o.userData.pick) o.userData.pickParent = 'library'; });
    this.libraryGroup = g;
    R.add(g);
  }

  addRug(R, t) {
    const rug = new THREE.Mesh(P.rbox(6.4, 0.04, 4.6, 0.018), P.fabric(t.rug));
    rug.position.set(1.4, 0.05, 2.0);
    rug.receiveShadow = true;
    const ring = new THREE.Mesh(P.rbox(5.8, 0.012, 4.0, 0.005), P.fabric(shade(t.rug, t.dark ? -0.35 : 0.15)));
    ring.position.set(1.4, 0.075, 2.0);
    const inner = new THREE.Mesh(P.rbox(5.5, 0.014, 3.7, 0.005), P.fabric(t.rug));
    inner.position.set(1.4, 0.078, 2.0);
    R.add(rug, ring, inner);
  }

  addSofa(R, t) {
    const g = P.sofa(t);
    g.position.set(1.4, 0, 4.9);
    g.rotation.y = Math.PI;
    g.userData.pick = 'sofa';
    R.add(g);
  }

  addBed(R, t) {
    const g = P.bed(t);
    g.position.set(-W / 2 + 1.75, 0, 4.2); // หัวเตียงชิดผนังซ้าย
    g.rotation.y = Math.PI / 2;
    g.userData.pick = 'bed';
    R.add(g);
  }

  addDesk(R, t) {
    // จอ: แสดงเวลา/ชื่อโลก (เปิดเครื่องมือเมื่อแตะ)
    this.screenTex = textTexture('✦ Hope OS', { color: '#7fe0c4', bg: '#151329', size: 56, sub: tr('แตะเพื่อเปิดเครื่องมือ') });
    const g = P.desk(t, this.screenTex);
    g.position.set(5.2, 0, -D / 2 + 0.9);
    g.userData.pick = 'desk';
    R.add(g);
  }

  addPlants(R, t) {
    const pots = t.dark ? ['#e9e4dc', '#26252c', '#c9bcff', '#e9e4dc'] : ['#efe9e1', '#d9cfc2', '#c9bcff', '#efe9e1'];
    const spots = [[-W / 2 + 0.8, -D / 2 + 0.8, 1.3, 0], [W / 2 - 0.8, -D / 2 + 0.8, 1.1, 1], [W / 2 - 0.9, 5.6, 1.2, 0], [-W / 2 + 4.2, 6.2, 0.9, 1]];
    spots.forEach(([x, z, s, kind], i) => {
      const g = P.plant(kind, pots[i]);
      g.scale.setScalar(s);
      g.position.set(x, 0, z);
      g.userData.sway = Math.random() * 6;
      R.add(g);
    });
  }

  addLamp(R, t) {
    // โคมสามขายืนข้างปลายโซฟา
    const g = P.floorLamp(t);
    g.position.set(3.35, 0, 5.55);
    R.add(g);
    g.updateMatrixWorld(true);
    this.lights.lamp.position.copy(g.localToWorld(g.userData.bulb.clone()));
  }

  addTree(R, t) {
    const g = P.christmasTree(t);
    g.position.set(1.0, 0, -D / 2 + 1.5);
    g.userData.pick = 'tree';
    g.traverse((o) => { if (o.isMesh && o !== g) o.userData.pickParent = 'tree'; });
    this.tree = g;
    this.lights.tree.position.set(1.0, 2.2, -D / 2 + 2.6);
    R.add(g);
  }

  addDecor(R, t) {
    // กรอบรูปเหนือหัวเตียง (ผนังซ้าย) + ชั้นลอยเหนือโต๊ะคอม (ผนังหลัง)
    const fc = t.dark ? '#c9a46a' : '#2a2733';
    [[3.4, 'moon', 1.1, 1.4], [4.9, 'star', 0.9, 0.9], [5.95, 'hill', 0.8, 1.0]].forEach(([z, art, w, h], i) => {
      const f = P.frame(w, h, fc, art);
      f.position.set(-W / 2 + 0.03, 2.9 + (i === 1 ? 0.25 : 0), z);
      f.rotation.y = Math.PI / 2;
      R.add(f);
    });
    const sh = P.wallShelf(t);
    sh.position.set(5.2, 3.15, -D / 2 + 0.17);
    R.add(sh);
    const f2 = P.frame(1.0, 1.3, fc, 'hill');
    f2.position.set(8.0, 2.9, -D / 2 + 0.03);
    R.add(f2);
  }

  addTelescope(R) {
    const g = new THREE.Group();
    g.position.set(-6.4, 0, -D / 2 + 1.1);
    for (let i = 0; i < 3; i++) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.3, 6), toon('#3a2a2e'));
      const a = i * 2.09;
      leg.position.set(Math.cos(a) * 0.25, 0.6, Math.sin(a) * 0.25);
      leg.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
      g.add(leg);
    }
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 1.2, 14), toon('#ffd98a'));
    tube.position.set(0.2, 1.4, -0.2); tube.rotation.set(-0.7, 0, -0.5);
    g.add(tube);
    g.userData.pick = 'telescope';
    R.add(g);
  }

  addPiano(R) {
    const g = new THREE.Group();
    g.position.set(W / 2 - 0.6, 0, -1.6);
    g.rotation.y = -Math.PI / 2;
    const body = new THREE.Mesh(P.rbox(2.0, 1.2, 0.7, 0.04), P.pbr('#141318', 0.18, 0.1)); body.position.y = 0.6;
    const keys = new THREE.Mesh(P.rbox(1.8, 0.05, 0.25, 0.01), P.pbr('#f6f4ef', 0.3)); keys.position.set(0, 0.85, 0.45);
    g.add(body, keys);
    g.userData.pick = 'piano';
    R.add(g);
  }

  addArcade(R, t) {
    const g = new THREE.Group();
    g.position.set(W / 2 - 1.0, 0, 1.6);
    g.rotation.y = -Math.PI / 2;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.0, 0.8), toon('#b8a6ff')); body.position.y = 1.0;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.5), new THREE.MeshBasicMaterial({ color: '#4ff0ff', toneMapped: false })); scr.position.set(0, 1.45, 0.41);
    g.add(body, scr);
    g.userData.pick = 'arcade';
    R.add(g);
  }

  addSign(R, t) {
    // ดาวแห่งความหวังลอยเหนือห้อง
    const star = new THREE.Mesh(starGeo(0.55, 0.12), new THREE.MeshStandardMaterial({ color: '#ffd98a', emissive: '#ffb347', emissiveIntensity: 1.1, roughness: 0.35 }));
    star.position.set(1, H + 1.2, -1);
    star.userData.pick = 'star';
    star.add(P.engraveDP(0.4, 0.071)); // สลัก DP ทั้งสองหน้า
    this.hopeStar = star;
    R.add(star);
  }

  // ------------------------------------------------------------ actors
  setActors({ user, assistant, characters = [] }) {
    // จำตำแหน่งเดิมไว้ เปลี่ยนชุดแล้วตัวละครไม่กระโดด
    const keep = new Map();
    for (const o of this.actors.children) keep.set(o.userData.pick, { p: o.position.clone(), r: o.rotation.y });
    disposeGroup(this.actors);
    this.actors.clear();
    this.npcs = [];
    if (user) {
      const av = buildAvatar(user.avatar);
      av.position.set(0.8, 0.03, 1.0);
      av.scale.setScalar(1.35);
      av.userData.pick = 'me';
      this.actors.add(av);
      this.npcs.push(this.walker(av, true));
      this.me = av;
      this.nameTag(av, user.name, '#ffd98a');
    }
    if (assistant) {
      const as = buildAssistant(assistant);
      as.scale.setScalar(1.4);
      as.userData.pick = 'assistant';
      this.actors.add(as);
      this.assistant = as;
      this.nameTag(as, assistant.name, '#7fe0c4', 0.42);
    }
    characters.forEach((ch, i) => {
      const av = buildAvatar(ch.avatar);
      av.position.set(-2 + i * 1.2, 0.03, 2 - i * 0.6);
      av.scale.setScalar(1.25);
      av.userData.pick = 'char:' + ch.id;
      this.actors.add(av);
      this.npcs.push(this.walker(av, false));
      this.nameTag(av, ch.name, '#f4f1ff');
    });
    for (const o of this.actors.children) {
      const k = keep.get(o.userData.pick);
      if (k) { o.position.copy(k.p); o.rotation.y = k.r; }
    }
  }

  nameTag(obj, text, color, y = 1.6) {
    const tex = textTexture(text, { color, bg: 'rgba(29,27,51,0.72)', size: 44, pad: 18, round: true });
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
    const aspect = tex.image.width / tex.image.height, k = 0.22 / (obj.scale.x || 1);
    sp.scale.set(k * aspect, k, 1);
    sp.position.y = y;
    sp.renderOrder = 5;
    obj.add(sp);
  }

  walker(obj, isMe) {
    return { obj, isMe, target: null, wait: 1 + Math.random() * 2, speed: isMe ? 0.9 : 0.7 };
  }

  pickTarget() {
    // จุดที่เดินไปได้ (ไม่ชนเฟอร์นิเจอร์ใหญ่)
    const spots = [[0.8, 1.0], [2.6, 0.2], [-1.4, 1.4], [-2.6, -1.2], [1.8, -2.4], [-0.4, -3.0], [3.4, 2.0], [-4.4, 0.2], [0.2, 2.6], [5.2, -3.2], [-3.6, -4.2], [5.8, 1.2], [-4.2, 2.6]];
    const s = spots[Math.floor(Math.random() * spots.length)];
    return new THREE.Vector3(s[0] + (Math.random() - 0.5), 0.03, s[1] + (Math.random() - 0.5));
  }

  // ------------------------------------------------------------ picking
  onPick(fn) { this.pickHandlers.push(fn); }

  bindPointer() {
    const ray = new THREE.Raycaster(), v = new THREE.Vector2();
    let down = null;
    this.canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
    this.canvas.addEventListener('pointerup', (e) => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
      v.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
      ray.setFromCamera(v, this.camera);
      const hits = ray.intersectObjects([this.room, this.actors], true);
      for (const h of hits) {
        let o = h.object, tag = null;
        while (o && !tag) { tag = o.userData.pick || o.userData.pickParent; o = o.parent; }
        if (tag) { this.pickHandlers.forEach((fn) => fn(tag, h)); this.pulse(h.point); return; }
      }
    });
  }

  pulse(point) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.16, 32), new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
    ring.position.copy(point);
    ring.lookAt(this.camera.position);
    ring.userData.life = 0;
    this.scene.add(ring);
    (this.rings ||= []).push(ring);
  }

  focus(tag) {
    if (tag === 'me' && this.me) {
      // ซูมดูตัวเรา และเลื่อนเฟรมให้ตัวละครไม่ถูกการ์ดบัง (จอกว้าง: การ์ดซ้าย · จอแนวตั้ง: การ์ดล่าง)
      this.me.position.set(2.6, 0.03, 0.2); // จุดที่ไม่มีเฟอร์นิเจอร์บังกล้อง
      const p = this.me.position, off = new THREE.Vector3(3.4, 1.7, 4.6);
      const right = new THREE.Vector3().crossVectors(off.clone().negate(), new THREE.Vector3(0, 1, 0)).normalize();
      const wide = innerWidth >= 700, tall = innerWidth < innerHeight;
      const target = new THREE.Vector3(p.x, tall ? 0.55 : 1.35, p.z).addScaledVector(right, wide ? -1.5 : 0);
      this.assistant?.position.set(p.x + 0.7, 2.2, p.z);
      if (tall) off.multiplyScalar(1.25);
      this.tween = { from: this.controls.target.clone(), to: target, cFrom: this.camera.position.clone(), cTo: target.clone().add(off), t: 0 };
      return;
    }
    const at = { library: [-7.6, 2.2, -2.4, 3.0, 2.8, 2.6], desk: [5.2, 1.6, -5.6, 5, 3.6, 4.2], tree: [1.0, 2.2, -5.5, 3.2, 1.8, 5.2] }[tag];
    if (!at) return;
    this.tween = { from: this.controls.target.clone(), to: new THREE.Vector3(at[0], at[1], at[2]),
      cFrom: this.camera.position.clone(), cTo: new THREE.Vector3(at[0] + at[3], at[1] + at[4], at[2] + at[5]), t: 0 };
  }

  homeView() {
    // จอแนวตั้ง (มือถือ) ถอยกล้องออกให้เห็นทั้งห้อง
    const k = innerWidth < innerHeight ? Math.min(1.55, 0.95 * innerHeight / innerWidth) : 1;
    return { target: new THREE.Vector3(-0.5, k > 1 ? 0.6 : 1.4, -0.5), cam: new THREE.Vector3(16, 13, 18.5).multiplyScalar(k) };
  }

  resetView() {
    const v = this.homeView();
    this.tween = { from: this.controls.target.clone(), to: v.target, cFrom: this.camera.position.clone(), cTo: v.cam, t: 0 };
  }

  setScreen(text, sub) {
    if (!this.screenTex) return;
    drawText(this.screenTex.image, text, { color: '#7fe0c4', bg: '#151329', size: 56, sub });
    this.screenTex.needsUpdate = true;
  }

  // ------------------------------------------------------------ loop
  tick() {
    const dt = Math.min(this.clock.getDelta(), 0.05), t = this.clock.elapsedTime;
    if (this.tween) {
      const tw = this.tween;
      tw.t = Math.min(1, tw.t + dt * 1.4);
      const k = 1 - (1 - tw.t) ** 3;
      this.controls.target.lerpVectors(tw.from, tw.to, k);
      this.camera.position.lerpVectors(tw.cFrom, tw.cTo, k);
      if (tw.t >= 1) this.tween = null;
    }
    this.controls.update();

    // คนเดินเล่น
    for (const n of this.npcs) {
      const o = n.obj, ud = o.userData;
      if (this.posing && n.isMe) { // ยืนโพสหันหน้าเข้ากล้อง (ตอนแต่งตัว)
        n.target = null;
        const want = Math.atan2(this.camera.position.x - o.position.x, this.camera.position.z - o.position.z);
        o.rotation.y += Math.atan2(Math.sin(want - o.rotation.y), Math.cos(want - o.rotation.y)) * Math.min(1, dt * 5);
        o.position.y = 0.03;
        ud.arms?.forEach((a, i) => { a.rotation.x = 0; a.rotation.z = (i ? 1 : -1) * (0.12 + Math.sin(t * 2) * 0.05); });
        continue;
      }
      if (!n.target) {
        n.wait -= dt;
        if (n.wait <= 0) n.target = this.pickTarget();
        ud.arms?.forEach((a, i) => { a.rotation.x *= 0.9; });
        ud.body && (ud.body.position.y = 0.47 + Math.sin(t * 2 + o.id) * 0.008);
      } else {
        const d = n.target.clone().sub(o.position);
        d.y = 0;
        const dist = d.length();
        if (dist < 0.08) { n.target = null; n.wait = 2 + Math.random() * 5; continue; }
        d.normalize();
        o.position.addScaledVector(d, Math.min(dist, n.speed * dt));
        const want = Math.atan2(d.x, d.z);
        let diff = want - o.rotation.y;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        o.rotation.y += diff * Math.min(1, dt * 6);
        const sw = Math.sin(t * 9) * 0.6;
        ud.arms?.forEach((a, i) => { a.rotation.x = i ? sw : -sw; });
        o.position.y = 0.03 + Math.abs(Math.sin(t * 9)) * 0.04;
      }
      if (ud.head) ud.head.rotation.z = Math.sin(t * 0.8 + o.id) * 0.04;
    }
    // ผู้ช่วยลอยข้างตัวเรา
    if (this.assistant && this.me) {
      const side = new THREE.Vector3(0.7, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.me.rotation.y);
      const want = this.me.position.clone().add(side).add(new THREE.Vector3(0, 2.0 + Math.sin(t * 2) * 0.12, 0));
      this.assistant.position.lerp(want, Math.min(1, dt * 2.2));
      this.assistant.rotation.y += (this.me.rotation.y - this.assistant.rotation.y) * Math.min(1, dt * 2);
      if (this.assistant.userData.spin) this.assistant.userData.spin.rotation.z += dt * 0.8;
      const au = this.assistant.userData;
      if (au.blink) au.blink.visible = Math.sin(t * 3) > -0.6;
      if (au.squish) { // เด้งดึ๋งแบบโมจิ
        const q = Math.sin(t * 2.4) * 0.045;
        au.squish.scale.set(1 + q, 1 - q, 1 + q);
      }
      if (au.eyes) au.eyes.scale.y = (t % 4.2) < 0.13 ? 0.12 : 1; // กะพริบตา
      au.hands?.forEach((h, i) => { h.position.y = -0.06 + Math.sin(t * 2.4 + i * Math.PI) * 0.03; });
      if (au.sprout) au.sprout.rotation.y = t * 1.5;
    }
    // ของประดับ
    this.bulbs?.forEach((b) => { b.scale.setScalar(0.8 + (Math.sin(t * 2 + b.userData.phase) + 1) * 0.25); });
    if (this.tree) {
      this.tree.userData.lights.forEach((b) => { const k = (Math.sin(t * 2.6 + b.userData.phase) + 1) / 2; b.scale.setScalar(0.6 + k * 0.7); });
      this.tree.userData.star.rotation.y = Math.sin(t * 0.8) * 0.4;
      this.lights.tree.intensity = 5 + Math.sin(t * 1.7) * 1.2;
    }
    if (this.hopeStar) { this.hopeStar.rotation.y = t * 0.6; this.hopeStar.position.y = H + 1.2 + Math.sin(t * 1.3) * 0.15; }
    this.islands?.forEach((i) => { i.position.y = i.userData.base + Math.sin(t * 0.4 + i.userData.phase) * 1.2; i.rotation.y += dt * 0.03; });
    this.clouds && (this.clouds.rotation.y += dt * 0.006);
    const p = this.fireflies.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const s = this.ffSeed[i];
      p.array[i * 3] = this.ffBase[i * 3] + Math.sin(t * 0.3 + s) * 0.6;
      p.array[i * 3 + 1] = this.ffBase[i * 3 + 1] + Math.sin(t * 0.5 + s * 2) * 0.3;
      p.array[i * 3 + 2] = this.ffBase[i * 3 + 2] + Math.cos(t * 0.25 + s) * 0.6;
    }
    p.needsUpdate = true;
    this.fireflies.material.opacity = 0.6 + Math.sin(t * 1.5) * 0.25;
    if (this.rings) {
      this.rings = this.rings.filter((r) => {
        r.userData.life += dt;
        r.scale.setScalar(1 + r.userData.life * 6);
        r.material.opacity = 1 - r.userData.life * 1.8;
        if (r.userData.life > 0.55) { this.scene.remove(r); r.geometry.dispose(); r.material.dispose(); return false; }
        return true;
      });
    }
    this.renderer.render(this.scene, this.camera);
  }
}

// ---------------------------------------------------------------- textures
function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,240,200,0.8)');
  grd.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function windowTexture(t) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 340;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 340);
  grd.addColorStop(0, t.sky[0]); grd.addColorStop(0.55, t.sky[1]); grd.addColorStop(1, t.sky[2]);
  g.fillStyle = grd; g.fillRect(0, 0, 512, 340);
  g.fillStyle = 'rgba(255,255,255,' + (0.3 + t.star * 0.6) + ')';
  for (let i = 0; i < 70; i++) g.fillRect(Math.random() * 512, Math.random() * 200, 2, 2);
  g.fillStyle = '#fff3d6'; g.beginPath(); g.arc(390, 80, 26, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255,243,214,0.15)'; g.beginPath(); g.arc(390, 80, 46, 0, Math.PI * 2); g.fill();
  // เกาะลอยไกลๆ
  for (const [x, y, s] of [[90, 230, 40], [260, 260, 26], [450, 220, 32]]) {
    g.fillStyle = 'rgba(40,30,70,0.55)';
    g.beginPath(); g.moveTo(x - s, y); g.lineTo(x + s, y); g.lineTo(x, y + s * 1.3); g.fill();
    g.fillStyle = 'rgba(140,210,170,0.7)'; g.fillRect(x - s, y - 6, s * 2, 8);
  }
  g.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(i * 64, 330, 60, 22, 0, 0, Math.PI * 2); g.fill(); }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawText(c, text, { color = '#fff', bg = 'transparent', size = 48, sub = '', pad = 24, round = false } = {}) {
  const g = c.getContext('2d');
  const font = `600 ${size}px "Noto Sans Thai","Leelawadee UI","Segoe UI",sans-serif`;
  g.font = font;
  const w = Math.ceil(Math.max(g.measureText(text).width, sub ? g.measureText(sub).width * 0.5 : 0) + pad * 2);
  const h = Math.ceil(size * (sub ? 2.0 : 1.35) + pad);
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  g.clearRect(0, 0, w, h);
  g.fillStyle = bg;
  if (round) { g.beginPath(); g.roundRect(0, 0, w, h, h / 2); g.fill(); } else g.fillRect(0, 0, w, h);
  g.font = font;
  g.fillStyle = color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, w / 2, sub ? h * 0.4 : h / 2);
  if (sub) {
    g.font = `400 ${Math.round(size * 0.42)}px "Noto Sans Thai","Leelawadee UI",sans-serif`;
    g.globalAlpha = 0.75;
    g.fillText(sub, w / 2, h * 0.76);
    g.globalAlpha = 1;
  }
}

export function textTexture(text, opts) {
  const c = document.createElement('canvas');
  drawText(c, text, opts);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function disposeGroup(g) {
  g.traverse((o) => {
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    if (o.material && !o.material.gradientMap && !o.material.userData?.shared) { // วัสดุ toon/PBR ใช้ร่วมกัน ไม่ทิ้ง
      if (o.material.map) o.material.map.dispose();
      o.material.dispose?.();
    }
  });
}
