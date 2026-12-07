// Cinema Audience + Armchairs.
// Every booked seat holds an articulated 3D animated moviegoer (breathing, head turns,
// popcorn eating, whispering, movie-reactive leaning); every available seat glows cleanly
// in BookMyShow emerald-green / active-block highlight and pulses on hover/selection.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { rng } from './layout.js';
import { CONFIG } from '../config.js';

function tag(geo, part, bone) {
  if (geo.attributes.uv) geo.deleteAttribute('uv');
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.attributes.position.count;
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(new Float32Array(n).fill(part), 1));
  g.setAttribute('aBone', new THREE.Float32BufferAttribute(new Float32Array(n).fill(bone), 1));
  return g;
}

const rbox = (w, h, d, r, x, y, z, part, bone, rx = 0, seg = 2) => {
  const g = new RoundedBoxGeometry(w, h, d, seg, r);
  if (rx) g.rotateX(rx);
  g.translate(x, y, z);
  return tag(g, part, bone);
};
const box = (w, h, d, x, y, z, part, bone, rx = 0) => {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  g.translate(x, y, z);
  return tag(g, part, bone);
};
const sph = (r, ws, hs, x, y, z, part, bone, sy = 1) => {
  const g = new THREE.SphereGeometry(r, ws, hs);
  g.scale(1, sy, 1);
  g.translate(x, y, z);
  return tag(g, part, bone);
};
const cyl = (r0, r1, h, seg, x, y, z, part, bone, rx = 0, rz = 0) => {
  const g = new THREE.CylinderGeometry(r0, r1, h, seg);
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return tag(g, part, bone);
};

// Articulated seated moviegoer facing +Z (screen).
// parts: 0 skin, 1 top/shirt/hoodie, 2 pants, 3 hair, 4 shoes, 5 forearm, 6 popcorn tub
// bones: 0 torso/head, 1 thighs, 2 shins, 3 left arm, 4 right arm (popcorn snacking)
function personCinemaGeo() {
  return mergeGeometries([
    rbox(0.36, 0.50, 0.22, 0.06, 0, 0.72, -0.09, 1, 0, -0.1),     // torso (comfortably reclined)
    rbox(0.32, 0.11, 0.20, 0.04, 0, 0.48, -0.05, 2, 0),            // pelvis
    cyl(0.05, 0.055, 0.08, 10, 0, 1.00, -0.10, 0, 0),              // neck
    sph(0.10, 14, 10, 0, 1.12, -0.09, 0, 0, 1.12),                 // head
    sph(0.106, 14, 8, 0, 1.175, -0.10, 3, 0, 0.68),                // hair cap
    sph(0.02, 6, 4, 0, 1.11, 0.01, 0, 0),                          // nose
    // legs
    cyl(0.07, 0.064, 0.38, 10, -0.09, 0.45, 0.12, 2, 1, Math.PI / 2),
    cyl(0.07, 0.064, 0.38, 10, 0.09, 0.45, 0.12, 2, 1, Math.PI / 2),
    cyl(0.056, 0.046, 0.42, 10, -0.09, 0.23, 0.31, 2, 2),
    cyl(0.056, 0.046, 0.42, 10, 0.09, 0.23, 0.31, 2, 2),
    rbox(0.09, 0.06, 0.21, 0.025, -0.09, 0.03, 0.37, 4, 2),
    rbox(0.09, 0.06, 0.21, 0.025, 0.09, 0.03, 0.37, 4, 2),
    // arms resting on armrests
    cyl(0.046, 0.042, 0.26, 8, -0.23, 0.80, -0.06, 1, 3),
    cyl(0.046, 0.042, 0.26, 8, 0.23, 0.80, -0.06, 1, 4),
    cyl(0.038, 0.034, 0.25, 8, -0.24, 0.62, 0.06, 5, 3, Math.PI / 2 - 0.1),
    cyl(0.038, 0.034, 0.25, 8, 0.22, 0.63, 0.08, 5, 4, Math.PI / 2 - 0.15),
    sph(0.04, 8, 6, -0.24, 0.61, 0.19, 0, 3),
    sph(0.04, 8, 6, 0.21, 0.64, 0.21, 0, 4),
    // popcorn tub in lap (collapsed in shader for non-popcorn guests)
    cyl(0.08, 0.06, 0.18, 10, 0.0, 0.56, 0.16, 6, 0),
  ]);
}

// Plush cinema armchair facing +Z.
// parts: 0 cushioned seat+back (tintable), 1 dark pedestal & armrests
function cinemaSeatGeo() {
  return mergeGeometries([
    rbox(0.46, 0.12, 0.48, 0.035, 0, 0.40, 0.01, 0, 0),          // thick plush seat cushion (meets backrest seamlessly)
    rbox(0.46, 0.58, 0.12, 0.04, 0, 0.66, -0.19, 0, 0, -0.12),   // reclined padded backrest
    rbox(0.36, 0.18, 0.11, 0.04, 0, 1.00, -0.23, 0, 0, -0.16),   // headrest pillow
    rbox(0.075, 0.08, 0.38, 0.025, -0.26, 0.56, 0.04, 1, 0),     // left padded armrest
    rbox(0.075, 0.08, 0.38, 0.025, 0.26, 0.56, 0.04, 1, 0),      // right padded armrest
    cyl(0.045, 0.045, 0.04, 10, 0.26, 0.59, 0.20, 1, 0),         // cupholder
    box(0.08, 0.38, 0.14, 0, 0.19, -0.05, 1, 0),                 // pedestal column
    box(0.34, 0.03, 0.24, 0, 0.015, -0.03, 1, 0),                // floor base
  ]);
}

const COMMON_UNIFORMS = (tierColors) => ({
  uTime: { value: 0 },
  uReaction: { value: 0.2 },             // movie excitement / leaning pulse
  uCatOn: { value: 0 },
  uCatStand: { value: -1 },              // active zone index
  uCatColors: { value: tierColors },
  uHoverStand: { value: -1 },            // hovered zone index
  uHoverAmt: { value: 0 },
  uHoverBlock: { value: -1 },
  uSelBlock: { value: -1 },
  uActiveBlock: { value: -1 },
  uHoverSeat: { value: -1 },
  uSelSeats: { value: new Float32Array(10).fill(-1) },
  uPulse: { value: 0 },
  uNear: { value: 0 },                   // 1 in first-person seat POV
});

const TINT_GLSL = /* glsl */`
  vec4 zoneTint(float zone, float tier, float block, out float glow) {
    vec4 t = vec4(0.0);
    glow = 0.0;
    int ti = clamp(int(tier + 0.5), 0, 3);
    vec3 catCol = ti == 0 ? uCatColors[0] : ti == 1 ? uCatColors[1] : ti == 2 ? uCatColors[2] : uCatColors[3];
    if (abs(zone - uCatStand) < 0.5 && uCatOn > 0.001) {
      t = vec4(catCol, 0.78 * uCatOn);
      glow = 0.16 * uCatOn;
    }
    if (abs(zone - uHoverStand) < 0.5 && uHoverAmt > 0.001) {
      t = vec4(catCol, 0.82 * uHoverAmt);
      glow = 0.28 * uHoverAmt;
    }
    if (abs(block - uHoverBlock) < 0.5) {
      t = vec4(mix(catCol, vec3(1.0, 0.92, 0.58), 0.55), 0.96);
      glow = 0.72;
    }
    if (abs(block - uSelBlock) < 0.5) {
      t = vec4(mix(catCol, vec3(1.0), 0.55), max(t.w, 0.72));
      glow = 0.42 + 0.2 * uPulse;
    }
    return t;
  }
`;

function patchViewer(mat, uniforms) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float aPart; attribute float aBone;
        attribute vec3 aTop; attribute vec3 aLow; attribute vec3 aSkin; attribute vec3 aHat;
        attribute vec4 aAnim; attribute vec4 aMeta;
        uniform float uTime; uniform float uReaction;
        uniform float uCatOn; uniform float uCatStand; uniform vec3 uCatColors[4];
        uniform float uHoverStand; uniform float uHoverAmt; uniform float uHoverBlock; uniform float uSelBlock;
        uniform float uActiveBlock; uniform float uHoverSeat; uniform float uSelSeats[10]; uniform float uPulse;
        uniform float uNear;
        varying vec3 vCol; varying vec4 vTint; varying float vGlow; varying float vViewD;
        ${TINT_GLSL}
        vec3 rx(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c); }
        vec3 ry(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x * c + v.z * s, v.y, -v.x * s + v.z * c); }
        vec3 rz(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x * c - v.y * s, v.x * s + v.y * c, v.z); }
      `)
      .replace('#include <beginnormal_vertex>', `
        float ph = aAnim.y * 6.2831;
        float speed = 0.7 + aAnim.z * 0.5;
        // Subtle breathing + leaning forward during intense movie moments + occasional neighbor whisper
        float breath = sin(uTime * 1.8 * speed + ph) * 0.012;
        float lean = (0.04 + 0.09 * uReaction * aAnim.z) * sin(uTime * 0.42 + ph);
        float headTurn = 0.26 * sin(uTime * 0.31 + ph * 1.9) * smoothstep(0.35, 0.95, sin(uTime * 0.14 + ph));
        float headNod = 0.06 * sin(uTime * 1.1 + ph) + uReaction * 0.05 * sin(uTime * 2.4 + ph);
        // Right arm popcorn snacking cycle for popcorn holders
        float hasPop = step(0.55, aAnim.w);
        float snack = hasPop * pow(max(0.0, sin(uTime * 0.45 + ph * 2.3)), 4.0);
        float aR = -snack * 1.35;
        float aL = sin(uTime * 0.9 + ph) * 0.04;

        vec3 objectNormal = vec3(normal);
        int bone = int(aBone + 0.5);
        if (bone == 0) {
          if (aPart < 0.5 || abs(aPart - 3.0) < 0.5) objectNormal = ry(rx(objectNormal, headNod), headTurn);
        } else if (bone == 3) {
          objectNormal = rx(objectNormal, aL);
        } else if (bone == 4) {
          objectNormal = rz(rx(objectNormal, aR), snack * 0.35);
        }
        #ifdef USE_TANGENT
          vec3 objectTangent = vec3(tangent.xyz);
        #endif
      `)
      .replace('#include <begin_vertex>', `
        vec3 transformed = vec3(position);
        if (bone == 0) {
          if (aPart < 0.5 || abs(aPart - 3.0) < 0.5) {
            vec3 nk = vec3(0.0, 0.99, -0.10);
            transformed = nk + ry(rx(transformed - nk, headNod), headTurn);
          }
          // Subtle torso lean & breathing
          vec3 waist = vec3(0.0, 0.48, -0.05);
          transformed = waist + rx(transformed - waist, lean);
          transformed.y += breath;
        } else if (bone == 3) {
          vec3 sh = vec3(-0.23, 0.90, -0.06);
          transformed = sh + rx(transformed - sh, aL);
        } else if (bone == 4) {
          vec3 sh = vec3(0.23, 0.90, -0.06);
          vec3 rel = rx(transformed - sh, aR);
          rel = rz(rel, snack * 0.35);
          transformed = sh + rel;
        }
        // Collapse popcorn tub if viewer doesn't have popcorn
        if (abs(aPart - 6.0) < 0.5 && hasPop < 0.5) transformed = vec3(0.0, 0.5, 0.0);

        int part = int(aPart + 0.5);
        vCol = part == 0 ? aSkin : part == 1 ? aTop : part == 2 ? aLow : part == 3 ? aHat : part == 4 ? vec3(0.05) :
               part == 5 ? mix(aSkin, aTop, 0.35) : vec3(0.88, 0.24, 0.22);
        vTint = zoneTint(aMeta.x, aMeta.y, aMeta.z, vGlow);
      `)
      .replace('#include <project_vertex>', `
        // In first-person seat POV, drop any viewer directly overlapping the camera eye
        if (uNear > 0.5 && distance((modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz, cameraPosition) < 0.95) transformed = vec3(0.0);
        #include <project_vertex>
        vViewD = -mvPosition.z;
      `);

    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vCol; varying vec4 vTint; varying float vGlow; varying float vViewD; uniform float uNear;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 base = vCol;
        float lum = dot(base, vec3(0.299, 0.587, 0.114));
        vec3 tinted = vTint.rgb * (0.45 + 0.78 * lum);
        diffuseColor.rgb *= mix(base, tinted, vTint.w);
        diffuseColor.rgb *= mix(1.0, smoothstep(0.8, 5.5, vViewD) * 0.72 + 0.28, uNear);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vTint.rgb * vGlow * vTint.w;`);
  };
  mat.customProgramCacheKey = () => 'cinema-viewer-v1';
}

function patchSeat(mat, uniforms) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float aPart; attribute vec4 aMeta; attribute float aSeat;
        uniform float uTime; uniform float uCatOn; uniform float uCatStand; uniform vec3 uCatColors[4];
        uniform float uHoverStand; uniform float uHoverAmt; uniform float uHoverBlock; uniform float uSelBlock;
        uniform float uActiveBlock; uniform float uHoverSeat; uniform float uSelSeats[10]; uniform float uPulse;
        varying vec3 vCol; varying vec4 vTint; varying float vGlow;
        ${TINT_GLSL}
      `)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float free = aMeta.w;
        // Available seats look crisp emerald-green (BookMyShow match!); booked seats are plush cinema crimson/charcoal
        vec3 availCol = vec3(0.14, 0.78, 0.56);
        vec3 soldCol = vec3(0.28, 0.08, 0.12);
        vCol = aPart > 0.5 ? vec3(0.09, 0.09, 0.11) : mix(soldCol, availCol, free);
        vTint = zoneTint(aMeta.x, aMeta.y, aMeta.z, vGlow);
        if (free > 0.5 && aPart < 0.5) {
          // Always give available seats a subtle inviting sheen in overview/zone
          vGlow = max(vGlow, 0.22);
          if (abs(aMeta.z - uActiveBlock) < 0.5) {
            vTint = vec4(0.18, 0.88, 0.58, 0.96);
            vGlow = 0.42 + 0.26 * uPulse;
          }
        }
        if (abs(aSeat - uHoverSeat) < 0.5) {
          vTint = free > 0.5 ? vec4(1.0, 0.92, 0.48, 1.0) : vec4(1.0, 0.35, 0.45, 0.9);
          vGlow = free > 0.5 ? 1.55 : 0.65;
        }
        bool isSel = false;
        for (int si = 0; si < 10; si++) {
          if (abs(aSeat - uSelSeats[si]) < 0.5) { isSel = true; break; }
        }
        if (isSel) {
          vTint = vec4(1.0, 0.82, 0.22, 1.0);
          vGlow = 1.35 + 0.55 * uPulse;
        }
      `);

    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vCol; varying vec4 vTint; varying float vGlow;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float lum = dot(vCol, vec3(0.299, 0.587, 0.114));
        diffuseColor.rgb *= mix(vCol, vTint.rgb * (0.45 + lum), vTint.w);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vTint.rgb * vGlow * vTint.w;`);
  };
  mat.customProgramCacheKey = () => 'cinema-seat-v1';
}

const C = (h) => new THREE.Color(h);
const SKIN = ['#8d5a3b', '#a56b47', '#c18a63', '#e0b08a', '#6e4229', '#b07a55', '#d2a07a'].map(C);
const TOPS = ['#2c3e55', '#6e2336', '#1e4b3c', '#3c2e54', '#c8ccd4', '#8c5327', '#1a202c', '#2b5876', '#a43838', '#4a5568'].map(C);
const LOWS = ['#161b26', '#212530', '#121216', '#2b2622', '#263042'].map(C);
const HAIR = ['#120e0b', '#22180f', '#0a0a0c', '#3b281c', '#523c2a'].map(C);

function viewerAttributes(list, R) {
  const n = list.length;
  const top = new Float32Array(n * 3), low = new Float32Array(n * 3), skin = new Float32Array(n * 3), hat = new Float32Array(n * 3);
  const anim = new Float32Array(n * 4), meta = new Float32Array(n * 4);
  const pick = (arr) => arr[Math.floor(R() * arr.length)];
  for (let i = 0; i < n; i++) {
    const s = list[i];
    pick(TOPS).toArray(top, i * 3);
    pick(LOWS).toArray(low, i * 3);
    pick(SKIN).toArray(skin, i * 3);
    pick(HAIR).toArray(hat, i * 3);
    anim[i * 4] = 0;
    anim[i * 4 + 1] = R();
    anim[i * 4 + 2] = 0.25 + R() * 0.75;
    anim[i * 4 + 3] = R(); // >= 0.55 holds popcorn tub
    meta[i * 4] = s.zone;
    meta[i * 4 + 1] = s.tier;
    meta[i * 4 + 2] = s.block;
    meta[i * 4 + 3] = s.i;
  }
  return { top, low, skin, hat, anim, meta };
}

function instanceMatrices(list, uniformWidth = false) {
  const arr = new Float32Array(list.length * 16);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  list.forEach((s, i) => {
    q.setFromAxisAngle(up, s.yaw);
    p.set(s.x, s.y, s.z);
    // Slightly wider, taller plush feel for ROYAL / RECLINER rows (proxies stay unscaled in X so adjacent seats never overlap)
    const sx = !uniformWidth && s.recliner ? 1.12 : 1.0;
    const sy = s.recliner ? 1.08 : 1.0;
    m.compose(p, q, sc.set(sx, sy, 1.0));
    m.toArray(arr, i * 16);
  });
  return arr;
}

export function buildAudience(layout) {
  const { SEATS, TIERS, HALL } = layout;
  const R = rng(777);
  const tierColors = [0, 1, 2, 3].map((i) => new THREE.Color(TIERS[i]?.color || '#22c38e'));
  const uniforms = COMMON_UNIFORMS(tierColors);

  const seatGeo = cinemaSeatGeo();
  const seatMat = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.05 });
  patchSeat(seatMat, uniforms);

  const seatsMesh = new THREE.InstancedMesh(seatGeo, seatMat, SEATS.length);
  seatsMesh.instanceMatrix.array.set(instanceMatrices(SEATS));
  seatsMesh.instanceMatrix.needsUpdate = true;
  const metaS = new Float32Array(SEATS.length * 4), idxS = new Float32Array(SEATS.length);
  SEATS.forEach((s, i) => {
    metaS[i * 4] = s.zone;
    metaS[i * 4 + 1] = s.tier;
    metaS[i * 4 + 2] = s.block;
    metaS[i * 4 + 3] = s.free ? 1 : 0;
    idxS[i] = s.i;
  });
  seatsMesh.geometry.setAttribute('aMeta', new THREE.InstancedBufferAttribute(metaS, 4));
  seatsMesh.geometry.setAttribute('aSeat', new THREE.InstancedBufferAttribute(idxS, 1));
  seatsMesh.computeBoundingBox();
  seatsMesh.computeBoundingSphere();
  seatsMesh.frustumCulled = false;
  seatsMesh.castShadow = true;
  seatsMesh.receiveShadow = true;
  seatsMesh.name = 'cinemaSeats';

  // Invisible per-seat volumetric hit proxy aligned to each chair/viewer envelope for gap-free oblique picking
  const pW = Math.max(0.56, (HALL.colPitch || 0.66) * 0.96);
  const pD = Math.max(0.75, (HALL.rowPitch || 1.18) * 0.90);
  const pH = 1.24;
  const proxyGeo = new THREE.BoxGeometry(pW, pH, pD);
  proxyGeo.translate(0, pH / 2, -0.02);
  const proxyMat = new THREE.MeshBasicMaterial();
  const seatProxyMesh = new THREE.InstancedMesh(proxyGeo, proxyMat, SEATS.length);
  seatProxyMesh.instanceMatrix.array.set(instanceMatrices(SEATS, true));
  seatProxyMesh.instanceMatrix.needsUpdate = true;
  seatProxyMesh.computeBoundingBox();
  seatProxyMesh.computeBoundingSphere();
  seatProxyMesh.visible = false;
  seatProxyMesh.name = 'seatHitProxies';

  const group = new THREE.Group();
  group.name = 'audienceGroup';
  group.add(seatsMesh, seatProxyMesh);

  // Spawn an animated 3D person in EVERY booked (Sold) seat!
  const viewers = SEATS.filter((s) => !s.free);
  let viewersMesh = null;
  if (viewers.length) {
    const attrs = viewerAttributes(viewers, R);
    const vGeo = personCinemaGeo();
    const vMat = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0 });
    patchViewer(vMat, uniforms);
    viewersMesh = new THREE.InstancedMesh(vGeo, vMat, viewers.length);
    viewersMesh.instanceMatrix.array.set(instanceMatrices(viewers));
    viewersMesh.instanceMatrix.needsUpdate = true;
    const ia = (arr, k) => new THREE.InstancedBufferAttribute(arr, k);
    viewersMesh.geometry.setAttribute('aTop', ia(attrs.top, 3));
    viewersMesh.geometry.setAttribute('aLow', ia(attrs.low, 3));
    viewersMesh.geometry.setAttribute('aSkin', ia(attrs.skin, 3));
    viewersMesh.geometry.setAttribute('aHat', ia(attrs.hat, 3));
    viewersMesh.geometry.setAttribute('aAnim', ia(attrs.anim, 4));
    viewersMesh.geometry.setAttribute('aMeta', ia(attrs.meta, 4));
    viewersMesh.computeBoundingBox();
    viewersMesh.computeBoundingSphere();
    viewersMesh.frustumCulled = false;
    viewersMesh.castShadow = true;
    viewersMesh.receiveShadow = true;
    viewersMesh.name = 'animatedAudience';
    group.add(viewersMesh);
  }

  return { group, uniforms, seatsMesh, viewersMesh, seatProxyMesh, viewers };
}
