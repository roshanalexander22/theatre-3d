// Royal VIP Skybox Lounge: elevated private hospitality lounge overlooking the entire cinema
// behind Row P, featuring travertine & walnut finishes, warm cove ceiling, wall-washer sconces,
// backlit bar with bartenders and VIP guests, brass balustrade, and luxury leather recliners.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng } from './layout.js';
import { CONFIG } from '../config.js';
import { travertineTexture, woodSlatTexture, barShelfTexture, canvas, tex } from './textures.js';

function scallopTexture() {
  const W = 256, H = 512;
  const cv = canvas(W, H), c = cv.getContext('2d');
  c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 60; i++) {
    const t = i / 60;
    const y = t * H, w = 18 + Math.pow(t, 0.6) * W * 0.62;
    const a = Math.pow(1 - t, 1.6) * 0.07;
    const g = c.createRadialGradient(W / 2, y, 0, W / 2, y, w);
    g.addColorStop(0, `rgba(255,214,160,${a})`); g.addColorStop(1, 'rgba(255,214,160,0)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  }
  const g = c.createRadialGradient(W / 2, 6, 0, W / 2, 6, 60);
  g.addColorStop(0, 'rgba(255,236,200,0.9)'); g.addColorStop(1, 'rgba(255,220,170,0)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  return tex(cv);
}

function coveTexture() {
  const W = 512, H = 512;
  const cv = canvas(W, H), c = cv.getContext('2d');
  c.fillStyle = '#f7d6a8'; c.fillRect(0, 0, W, H);
  const edge = (x0, y0, x1, y1) => {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, 'rgba(255,240,215,1)'); g.addColorStop(1, 'rgba(255,240,215,0)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  };
  edge(0, 0, 0, 140); edge(0, H, 0, H - 140); edge(0, 0, 140, 0); edge(W, 0, W - 140, 0);
  const g = c.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W * 0.6);
  g.addColorStop(0, 'rgba(160,110,60,0.35)'); g.addColorStop(1, 'rgba(160,110,60,0)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  return tex(cv);
}

function reclinerGeometry() {
  const leather = [], chrome = [];
  const rb = (w, h, d, r, x, y, z, rx = 0) => {
    const g = new RoundedBoxGeometry(w, h, d, 4, r);
    if (rx) g.rotateX(rx);
    g.translate(x, y, z);
    leather.push(g);
  };
  rb(0.76, 0.24, 0.76, 0.08, 0, 0.31, 0);
  rb(0.58, 0.16, 0.62, 0.08, 0, 0.50, 0.05);
  rb(0.16, 0.34, 0.80, 0.08, -0.32, 0.53, 0);
  rb(0.16, 0.34, 0.80, 0.08, 0.32, 0.53, 0);
  rb(0.62, 0.42, 0.20, 0.09, 0, 0.75, -0.32, -0.2);
  rb(0.60, 0.34, 0.20, 0.09, 0, 1.08, -0.40, -0.24);
  rb(0.46, 0.18, 0.18, 0.08, 0, 1.32, -0.46, -0.28);
  rb(0.56, 0.18, 0.28, 0.08, 0, 0.30, 0.48);
  const base = new THREE.CylinderGeometry(0.32, 0.34, 0.05, 32);
  base.translate(0, 0.025, 0);
  const stem = new THREE.CylinderGeometry(0.055, 0.075, 0.18, 16);
  stem.translate(0, 0.14, 0);
  chrome.push(base, stem);
  const strip = (g) => { g.deleteAttribute('uv'); return g; };
  return { leather: mergeGeometries(leather.map(strip)), chrome: mergeGeometries(chrome.map(strip)) };
}

function personGeometry(kind, R) {
  const parts = [];
  const col = (g, hex) => {
    const c = new THREE.Color(hex);
    const a = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    if (g.attributes.uv) g.deleteAttribute('uv');
    parts.push(g);
  };
  const skinTones = [0xc58c64, 0xa86d47, 0xe0b08a, 0x8a5a3c];
  const skin = skinTones[Math.floor(R() * skinTones.length)];
  const hair = R() > 0.5 ? 0x1a120c : 0x3a2618;
  const cap = (r, l, x, y, z, hex, sx = 1, sz = 1) => {
    const g = new THREE.CapsuleGeometry(r, l, 6, 12);
    g.scale(sx, 1, sz); g.translate(x, y, z); col(g, hex);
  };
  const female = kind === 'dress' || kind === 'dressLight';
  const h = female ? 0.95 : 1;
  if (female) {
    const dress = kind === 'dress' ? 0x141418 : 0xcdb59a;
    const skirt = new THREE.CylinderGeometry(0.14, 0.24, 0.78, 16); skirt.translate(0, 0.60, 0); col(skirt, dress);
    cap(0.035, 0.4, -0.07, 0.24, 0, skin); cap(0.035, 0.4, 0.07, 0.24, 0, skin);
    cap(0.13, 0.28, 0, 1.15, 0, dress, 1.05, 0.72);
    cap(0.032, 0.44, -0.18, 1.05, 0.02, skin); cap(0.032, 0.44, 0.18, 1.05, 0.04, skin);
    const head = new THREE.SphereGeometry(0.095, 16, 12); head.scale(0.9, 1.1, 0.95); head.translate(0, 1.52, 0); col(head, skin);
    const hr = new THREE.SphereGeometry(0.106, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62); hr.scale(0.95, 1.2, 1); hr.translate(0, 1.54, -0.015); col(hr, hair);
  } else {
    const suit = kind === 'bartender' ? 0x121212 : [0x15171c, 0x1d2230, 0x2a2a2e][Math.floor(R() * 3)];
    const shirt = 0xeceae4;
    cap(0.055, 0.7, -0.085, 0.43, 0, suit); cap(0.055, 0.7, 0.085, 0.43, 0, suit);
    cap(0.15, 0.34, 0, 1.17, 0, kind === 'bartender' ? shirt : suit, 1.1, 0.68);
    cap(0.046, 0.48, -0.22, 1.08, 0, kind === 'bartender' ? shirt : suit);
    cap(0.046, 0.48, 0.22, 1.08, 0.03, kind === 'bartender' ? shirt : suit);
    const head = new THREE.SphereGeometry(0.10, 16, 12); head.scale(0.92, 1.12, 1); head.translate(0, 1.58, 0); col(head, skin);
    const hr = new THREE.SphereGeometry(0.105, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.42); hr.translate(0, 1.605, -0.01); col(hr, hair);
  }
  const g = mergeGeometries(parts);
  g.scale(h, h, h);
  return g;
}

export function buildVip(HALL) {
  const group = new THREE.Group();
  group.name = 'vip';
  const R = rng(1212);

  // Positioned cleanly behind the rear auditorium glass window (z < HALL.rearWallZ) facing +Z toward the screen
  const half = 5.4;
  const zFront = HALL.rearWallZ - 0.15;
  const zBack = HALL.rearWallZ - 7.8;
  const rowAY = HALL.vipY;
  const rowBY = HALL.vipY + 0.65;
  const loungeY = HALL.vipY + 1.15;
  const ceilY = HALL.vipY + 3.65;

  const box3 = (x0, x1, y0, y1, z0, z1, uvScale = 0.25) => {
    const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (ax > 0.5) uv.setXY(i, z * uvScale, y * uvScale);
      else if (ay > 0.5) uv.setXY(i, x * uvScale, z * uvScale);
      else uv.setXY(i, x * uvScale, y * uvScale);
    }
    return g;
  };

  const trav = travertineTexture();
  const travMat = new THREE.MeshStandardMaterial({ color: 0xf1e2c8, map: trav, roughness: 0.62 });
  const floorMat = new THREE.MeshStandardMaterial({ color: 0xe9dcc4, map: trav, roughness: 0.24 });
  const plaster = new THREE.MeshStandardMaterial({ color: 0x5c4738, roughness: 0.9 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: woodSlatTexture(), roughness: 0.55 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd2a35a, roughness: 0.22, metalness: 1 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xe8e8ea, roughness: 0.14, metalness: 1 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0xcfe9e6, roughness: 0.04, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 2,
  });
  const warm = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffb764, emissiveIntensity: 4.5 });

  // Shell & stepped floors
  const stone = [
    box3(-half - 0.5, half + 0.5, rowAY - 0.6, rowAY + 0.05, zFront - 0.4, zFront),
    box3(-half - 0.5, -half, rowAY - 0.6, ceilY + 0.4, zBack, zFront),
    box3(half, half + 0.5, rowAY - 0.6, ceilY + 0.4, zBack, zFront),
    box3(-half, half, loungeY, ceilY + 0.4, zBack - 0.3, zBack),
  ];
  const floors = [
    box3(-half, half, rowAY - 0.5, rowAY, zFront - 1.9, zFront - 0.35),
    box3(-half, half, rowAY - 0.5, rowBY, zFront - 3.6, zFront - 1.88),
    box3(-half, half, rowAY - 0.5, loungeY, zBack, zFront - 3.58),
  ];
  const stoneMesh = new THREE.Mesh(mergeGeometries(stone), travMat);
  stoneMesh.castShadow = stoneMesh.receiveShadow = true;
  const floorMesh = new THREE.Mesh(mergeGeometries(floors), floorMat);
  floorMesh.receiveShadow = true;
  group.add(stoneMesh, floorMesh);

  // Cove ceiling
  const ceil = new THREE.Mesh(box3(-half, half, ceilY, ceilY + 0.4, zBack, zFront), plaster);
  group.add(ceil);
  const coveMat = new THREE.MeshStandardMaterial({ color: 0x2a1c10, emissive: 0xffffff, emissiveMap: coveTexture(), emissiveIntensity: 1.25, roughness: 0.9 });
  const cove = new THREE.Mesh(new THREE.PlaneGeometry(half * 2 - 2.0, Math.abs(zFront - zBack) - 2.0), coveMat);
  cove.rotation.x = Math.PI / 2;
  cove.position.set(0, ceilY - 0.01, (zFront + zBack) / 2);
  group.add(cove);

  // Wall-washer scallops
  const scMat = new THREE.MeshBasicMaterial({ map: scallopTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: 0xffffff });
  const scGeo = new THREE.PlaneGeometry(1.5, 2.8);
  scGeo.translate(0, -1.4, 0);
  const scallops = [];
  for (let i = 0; i < 4; i++) {
    const z = zFront - 1.2 - i * 1.65;
    for (const s of [-1, 1]) {
      const g = scGeo.clone();
      g.rotateY(s * -Math.PI / 2);
      g.translate(s * (half - 0.02), ceilY, z);
      scallops.push(g);
    }
  }
  group.add(new THREE.Mesh(mergeGeometries(scallops), scMat));

  // Glass balustrade + brass handrail overlooking the cinema hall
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, 0.72), glass);
  gl.position.set(0, rowAY + 0.38, zFront - 0.2);
  gl.renderOrder = 3;
  group.add(gl);
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, half * 2 + 0.6, 14).rotateZ(Math.PI / 2), brass);
  rail.position.set(0, rowAY + 0.75, zFront - 0.2);
  group.add(rail);

  // Step nosing warm LED strips
  for (const [y, z] of [[rowBY, zFront - 1.9], [loungeY, zFront - 3.6]]) {
    const g = new THREE.Mesh(new THREE.BoxGeometry(half * 2, 0.025, 0.035), warm);
    g.position.set(0, y - 0.02, z + 0.02);
    group.add(g);
  }

  // Backlit lounge bar
  const barZ = zBack + 2.2;
  const barW = 7.0;
  const frontBar = new THREE.Mesh(box3(-barW / 2, barW / 2, loungeY + 0.08, loungeY + 1.0, barZ - 0.55, barZ, 0.5), woodMat);
  const barTop = new THREE.Mesh(box3(-barW / 2 - 0.1, barW / 2 + 0.1, loungeY + 1.0, loungeY + 1.06, barZ - 0.6, barZ + 0.1), floorMat);
  const barKick = new THREE.Mesh(box3(-barW / 2 + 0.05, barW / 2 - 0.05, loungeY, loungeY + 0.08, barZ - 0.5, barZ - 0.02), warm);
  const shelfMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: barShelfTexture(), emissive: 0xffffff, emissiveMap: barShelfTexture(), emissiveIntensity: 1.2, roughness: 0.4 });
  const shelf = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 1.95), shelfMat);
  shelf.position.set(0, loungeY + 1.98, zBack + 0.04);
  group.add(frontBar, barTop, barKick, shelf);

  // Bartender & VIP lounge guests
  const pMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
  const people = [];
  const addPerson = (kind, x, z, yaw) => {
    const m = new THREE.Mesh(personGeometry(kind, R), pMat);
    m.position.set(x, loungeY, z);
    m.rotation.y = yaw;
    m.castShadow = true;
    m.userData = { yaw, ph: R() * 6.28, sp: 0.6 + R() * 0.6 };
    group.add(m);
    people.push(m);
  };
  addPerson('bartender', -0.9, zBack + 0.85, 0.1);
  addPerson('bartender', 1.4, zBack + 0.85, -0.15);
  addPerson('suit', -2.8, barZ + 0.7, Math.PI - 0.3);
  addPerson('dress', -2.0, barZ + 0.9, Math.PI + 0.7);
  addPerson('dressLight', 2.1, barZ + 0.8, Math.PI + 0.4);
  addPerson('suit', 2.9, barZ + 0.65, Math.PI - 0.5);

  // Luxury leather recliners facing +Z toward the playing movie screen
  const { leather: leatherGeo, chrome: chromeGeo } = reclinerGeometry();
  const AVAIL = new THREE.Color(0xe2541f), BOOKED = new THREE.Color(0x8e91aa);
  const chairs = [];
  const layout = [
    { row: 'V1', xs: [-3.3, -1.1, 1.1, 3.3], y: rowAY, z: zFront - 1.15, booked: [1, 0, 0, 1] },
    { row: 'V2', xs: [-2.2, 0, 2.2], y: rowBY, z: zFront - 2.8, booked: [0, 1, 0] },
  ];
  for (const L of layout) {
    L.xs.forEach((x, i) => {
      const booked = !!L.booked[i];
      const mat = new THREE.MeshPhysicalMaterial({
        color: booked ? BOOKED : AVAIL,
        roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.45, sheen: 0.4, sheenRoughness: 0.6,
        sheenColor: new THREE.Color(0xffd2b0), emissive: 0x000000,
      });
      const g = new THREE.Group();
      const lm = new THREE.Mesh(leatherGeo, mat);
      lm.castShadow = lm.receiveShadow = true;
      const cm = new THREE.Mesh(chromeGeo, chrome);
      g.add(lm, cm);
      g.position.set(x, L.y, L.z);
      g.rotation.y = (R() - 0.5) * 0.08; // faces +Z toward screen
      group.add(g);
      const c = {
        idx: chairs.length,
        row: L.row,
        num: i + 1,
        booked,
        price: CONFIG.vip.price,
        group: g,
        leather: lm,
        mat,
        world: new THREE.Vector3(x, L.y + 0.9, L.z),
        floorY: L.y,
        hover: 0,
        sel: 0,
        hoverT: 0,
        selT: 0,
      };
      g.userData.chair = c;
      lm.userData.chair = c;
      cm.userData.chair = c;
      chairs.push(c);
    });
  }

  // Warm interior point lights (scaled by mood)
  const lights = [];
  for (const [x, y, z, I] of [
    [0, ceilY - 0.4, zFront - 1.8, 18],
    [0, ceilY - 0.4, barZ, 22],
    [-3.8, ceilY - 0.4, barZ, 8],
    [3.8, ceilY - 0.4, barZ, 8],
  ]) {
    const L = new THREE.PointLight(0xffc690, I, 12, 2);
    L.position.set(x, y, z);
    L.userData.base = I;
    group.add(L);
    lights.push(L);
  }

  const anchors = {
    front: {
      pos: new THREE.Vector3(0, rowAY + 1.2, zFront + 5.6),
      target: new THREE.Vector3(0, rowAY + 1.35, zFront - 2.0),
    },
    center: new THREE.Vector3(0, rowAY + 1.35, zFront - 2.0),
  };

  function setChair(c, { hover, sel }) {
    if (hover !== undefined) c.hoverT = hover ? 1 : 0;
    if (sel !== undefined) c.selT = sel ? 1 : 0;
  }
  const gold = new THREE.Color(0xffc23a), blue = new THREE.Color(0x9fb4ff);
  function update(dt, t) {
    for (const p of people) {
      const u = p.userData;
      p.rotation.y = u.yaw + Math.sin(t * 0.5 * u.sp + u.ph) * 0.12;
      p.rotation.z = Math.sin(t * 0.9 * u.sp + u.ph) * 0.012;
    }
    const pulse = 0.5 + 0.5 * Math.sin(t * 5);
    for (const c of chairs) {
      c.hover += (c.hoverT - c.hover) * Math.min(1, dt * 10);
      c.sel += (c.selT - c.sel) * Math.min(1, dt * 8);
      const e = c.booked ? blue : gold;
      c.mat.emissive.copy(e).multiplyScalar(c.hover * 0.25 + c.sel * (0.28 + pulse * 0.25));
    }
  }
  function setLightLevel(a) { for (const L of lights) L.intensity = L.userData.base * a; }

  return { group, chairs, people, lights, anchors, setChair, update, setLightLevel, materials: { travMat, floorMat, coveMat, shelfMat, scMat } };
}
