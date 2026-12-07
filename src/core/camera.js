// Cinematic Camera Rig for Theatre 3D:
// Interior entry through the open auditorium doors -> smooth rise into top-down BookMyShow-matching
// zone picker -> monotonic stage-front zone view -> monotonic block zoom -> first-person seat POV
// facing the playing movie screen -> Royal Skybox VIP lounge -> wide cinema booking panorama.
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const D2R = THREE.MathUtils.degToRad;

export const ease = {
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  inOutQuart: (t) => (t < 0.5 ? 8 * t ** 4 : 1 - Math.pow(-2 * t + 2, 4) / 2),
  inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  outQuart: (t) => 1 - Math.pow(1 - t, 4),
  cine: (t) => lerp(t < 0.5 ? 16 * t ** 5 : 1 - Math.pow(-2 * t + 2, 5) / 2, 1 - Math.pow(1 - t, 3), 0.35),
};

function angDiff(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function lookPose(pos, target, fov, yawOverride) {
  const d = new THREE.Vector3().subVectors(target, pos).normalize();
  const yaw = yawOverride !== undefined ? yawOverride : Math.atan2(-d.x, -d.z);
  return { pos: pos.clone(), yaw, pitch: Math.asin(clamp(d.y, -1, 1)), fov, target: target.clone() };
}

function forward(yaw, pitch, out = new THREE.Vector3()) {
  return out.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
}

function bez(p0, p1, p2, p3, t, out) {
  const u = 1 - t;
  return out.set(0, 0, 0).addScaledVector(p0, u * u * u).addScaledVector(p1, 3 * u * u * t).addScaledVector(p2, 3 * u * t * t).addScaledVector(p3, t * t * t);
}

export class CameraRig {
  constructor(camera, hall) {
    this.camera = camera;
    this.hall = hall;
    this.mode = 'intro';
    this.aspect = camera.aspect;
    this.queue = [];
    this.seg = null;
    this.pointer = new THREE.Vector2();
    this.pSmooth = new THREE.Vector2();
    this.look = { yaw: 0, pitch: 0, vy: 0, vp: 0, drag: false, lx: 0, ly: 0 };
    this.fovZoom = 0;
    this.time = 0;
    this.cur = { pos: new THREE.Vector3(), yaw: 0, pitch: 0, fov: 46, roll: 0 };
    this.base = this.doorStart();
    Object.assign(this.cur, { pos: this.base.pos.clone(), yaw: this.base.yaw, pitch: this.base.pitch, fov: this.base.fov });
    this._lastYaw = this.cur.yaw;
    this.speed = 0;
    this._lastPos = this.cur.pos.clone();
    this.apply();
  }

  setHall(hall) {
    this.hall = hall;
    if (!this.seg && this.mode === 'overview') this.base = this.overviewPose();
  }

  _fitBoundsPose(pts, target, dirFromTarget, baseFov, margins = {}) {
    const H = this.hall;
    const dir = dirFromTarget.clone().normalize();
    const fwd = dir.clone().negate();
    const right = new THREE.Vector3().crossVectors(fwd, UP).normalize();
    const up = new THREE.Vector3().crossVectors(right, fwd).normalize();

    const sideLim = margins.side ?? 0.90;
    const topLim = margins.top ?? 0.72;
    const botLim = margins.bot ?? 0.72;
    const maxFov = this.narrow ? 70 : 68;

    const reqDist = (fovDeg) => {
      const tanV = Math.tan(D2R(fovDeg / 2));
      const tanH = tanV * this.aspect;
      let d = 4.0;
      const dp = new THREE.Vector3();
      for (const p of pts) {
        dp.subVectors(p, target);
        const xc = Math.abs(dp.dot(right));
        const yc = dp.dot(up);
        const zAlong = dp.dot(dir);
        d = Math.max(d, zAlong + 2.6);
        d = Math.max(d, zAlong + xc / (tanH * sideLim));
        if (yc >= 0) d = Math.max(d, zAlong + yc / (tanV * topLim));
        else d = Math.max(d, zAlong + (-yc) / (tanV * botLim));
      }
      return d;
    };

    let maxWallD = Infinity;
    if (!this.narrow) {
      if (dir.y > 0.05) maxWallD = Math.min(maxWallD, (H.ceilingY - 0.55 - target.y) / dir.y);
      if (dir.z > 0.05) maxWallD = Math.min(maxWallD, (H.screenZ - 0.35 - target.z) / dir.z);
      if (dir.z < -0.05) maxWallD = Math.min(maxWallD, (H.rearWallZ + 0.5 - target.z) / dir.z);
    }
    maxWallD = Math.max(4.0, maxWallD);

    let fov = baseFov;
    let dist = reqDist(fov);
    if (dist > maxWallD) {
      dist = maxWallD;
      const dp = new THREE.Vector3();
      let needTanV = Math.tan(D2R(fov / 2));
      for (const p of pts) {
        dp.subVectors(p, target);
        const depth = Math.max(2.0, dist - dp.dot(dir));
        const xc = Math.abs(dp.dot(right));
        const yc = dp.dot(up);
        needTanV = Math.max(needTanV, xc / (depth * this.aspect * sideLim));
        needTanV = Math.max(needTanV, yc >= 0 ? yc / (depth * topLim) : (-yc) / (depth * botLim));
      }
      fov = clamp(THREE.MathUtils.radToDeg(2 * Math.atan(needTanV)), baseFov, maxFov);
    }

    const pos = target.clone().addScaledVector(dir, dist);
    pos.x = clamp(pos.x, -H.halfW + 0.8, H.halfW - 0.8);
    return lookPose(pos, target, fov);
  }

  get busy() { return !!this.seg; }
  get narrow() { return this.aspect < 0.9; }

  // ------------------------------------------------------------------ poses
  // Inside entry corridor just outside the open double doors, looking at the marquee & glowing hall
  doorStart() {
    const H = this.hall;
    const d = H.door;
    return lookPose(
      new THREE.Vector3(d.x - 4.6, d.y + 1.65, d.z),
      new THREE.Vector3(0.5, d.y + 1.8, d.z + 2.6),
      this.narrow ? 62 : 48,
    );
  }

  // Stepped inside the open doorway looking across the hall toward the playing screen
  doorInside() {
    const H = this.hall;
    const d = H.door;
    return lookPose(
      new THREE.Vector3(-H.halfW * 0.42, d.y + 2.3, d.z + 1.1),
      new THREE.Vector3(0, H.screenCenterY * 0.9, H.screenZ),
      this.narrow ? 60 : 48,
    );
  }

  // Exact top-down view matching BookMyShow 2D grid: Row P at top (-Z), Screen at bottom (+Z)
  overviewPose() {
    const H = this.hall;
    const a = this.aspect;
    const narrow = a < 0.9;
    const spanW = H.halfW * 2 + 2.5;
    const spanL = (H.screenZ - H.backZ) + 7.2;
    const vfov = narrow ? 60 : 44;
    const tanV = Math.tan(D2R(vfov / 2)), tanH = tanV * a;
    const dist = Math.max((spanL / 2) / tanV, (spanW / 2) / tanH) * 1.12;
    const centerZ = (H.backZ + H.screenZ) / 2 - 0.5;
    return {
      pos: new THREE.Vector3(0, Math.max(H.ceilingY + 8, dist + 2.2), centerZ + 1.2),
      yaw: 0,
      pitch: -Math.PI / 2 + D2R(3.5),
      fov: vfov,
    };
  }

  // Monotonic stage-front view framing the ENTIRE selected zone (every wing + front row in full view)
  // Guaranteed farther from every block than blockPose so zone -> block ALWAYS zooms IN.
  zonePose(zone) {
    const b = zone.bounds;
    const cx = (b.minX + b.maxX) / 2;
    const zMid = (b.minZ + b.maxZ) / 2;
    const yMid = (b.minY + b.maxY) / 2 + 0.55;
    const target = new THREE.Vector3(cx, yMid, zMid);
    const pts = zone.hullPts?.length ? zone.hullPts : zone.poly3D;
    const dir = this.narrow ? new THREE.Vector3(0, 1.5, 0.65) : new THREE.Vector3(0, 0.95, 1.0);
    return this._fitBoundsPose(pts, target, dir, this.narrow ? 56 : 46, {
      side: 0.93,
      top: 0.78,
      bot: 0.76,
    });
  }

  // Monotonic angled look-down centered tightly on the selected block with clean header/pill margins
  blockPose(block) {
    const b = block.bounds;
    const cx = (b.minX + b.maxX) / 2;
    const cz = (b.minZ + b.maxZ) / 2;
    const cy = (b.minY + b.maxY) / 2 + 0.55;
    const target = new THREE.Vector3(cx, cy, cz);
    const pts = block.hullPts?.length ? block.hullPts : block.poly3D;
    const dir = this.narrow ? new THREE.Vector3(-cx * 0.02, 1.25, 0.65) : new THREE.Vector3(-cx * 0.02, 0.76, 1.0);
    const pose = this._fitBoundsPose(pts, target, dir, this.narrow ? 54 : 42, {
      side: 0.90,
      top: 0.75,
      bot: 0.75,
    });
    // Guarantee monotonic zoom-in from parent zone view even on wide/shallow halls
    if (block.zoneBounds) {
      const zb = block.zoneBounds;
      const zcx = (zb.minX + zb.maxX) / 2;
      const zcz = (zb.minZ + zb.maxZ) / 2;
      const zcy = (zb.minY + zb.maxY) / 2 + 0.55;
      const zDir = this.narrow ? new THREE.Vector3(0, 1.5, 0.65) : new THREE.Vector3(0, 0.95, 1.0);
      const zp = this._fitBoundsPose(
        block.zoneHullPts || pts,
        new THREE.Vector3(zcx, zcy, zcz),
        zDir,
        this.narrow ? 56 : 46,
        { side: 0.93, top: 0.78, bot: 0.76 },
      );
      const maxD = zp.pos.distanceTo(target) * 0.92;
      if (pose.pos.distanceTo(target) > maxD) {
        const clampedPos = target.clone().addScaledVector(dir.clone().normalize(), maxD);
        clampedPos.x = clamp(clampedPos.x, -this.hall.halfW + 0.8, this.hall.halfW - 0.8);
        return lookPose(clampedPos, target, Math.min(62, pose.fov + 4));
      }
    }
    return pose;
  }

  seatClose(seat) {
    const pos = new THREE.Vector3(seat.x + 0.45, seat.y + 2.1, seat.z - 1.55);
    return lookPose(pos, new THREE.Vector3(seat.x, seat.y + 0.65, seat.z), this.narrow ? 58 : 44);
  }

  seatPose(seat) {
    const H = this.hall;
    const eye = new THREE.Vector3(seat.x, seat.y + 1.16, seat.z + 0.04);
    const target = new THREE.Vector3(0, H.screenCenterY - 0.12, H.screenZ);
    return lookPose(eye, target, this.narrow ? 68 : 54);
  }

  vipFront(vip) {
    const a = vip.anchors.front;
    const pos = a.pos.clone();
    if (this.narrow) pos.z += 2.2;
    return lookPose(pos, a.target, this.narrow ? 60 : 42);
  }
  vipChairClose(c) {
    const p = c.group.position;
    const pos = new THREE.Vector3(p.x + 0.65, c.floorY + 1.4, p.z + 1.65);
    return lookPose(pos, new THREE.Vector3(p.x, c.floorY + 0.65, p.z), this.narrow ? 58 : 42);
  }
  vipPov(c) {
    const H = this.hall;
    const p = c.group.position;
    const eye = new THREE.Vector3(p.x, c.floorY + 1.24, p.z + 0.1);
    return lookPose(eye, new THREE.Vector3(0, H.screenCenterY - 0.3, H.screenZ), this.narrow ? 68 : 54);
  }

  // Dramatic wide interior panorama overlooking the audience and glowing movie screen for confirmation
  bookedPanorama() {
    const H = this.hall;
    const pos = new THREE.Vector3(0, H.ceilingY - 1.4, H.rearWallZ + 1.5);
    const target = new THREE.Vector3(0, H.screenCenterY * 0.85, H.screenZ);
    return lookPose(pos, target, this.narrow ? 66 : 52);
  }

  // ------------------------------------------------------------------ flights
  snapshot() { return { pos: this.cur.pos.clone(), yaw: this.cur.yaw, pitch: this.cur.pitch, fov: this.cur.fov }; }

  fly(to, opts = {}) {
    this.queue.push({ to, dur: 1.7, easing: ease.inOutCubic, spin: 0, breathe: 0, ...opts });
    if (!this.seg) this._next();
  }
  _next() {
    const s = this.queue.shift();
    if (!s) { this.seg = null; return; }
    const from = this.snapshot();
    const fromDir = forward(from.yaw, from.pitch);
    const toDir = forward(s.to.yaw, s.to.pitch);
    const p0 = from.pos, p3 = s.to.pos.clone();
    const dist = p0.distanceTo(p3);
    const p1 = s.c1 ? s.c1(p0, fromDir, dist, p3) : p0.clone().lerp(p3, 0.33);
    const p2 = s.c2 ? s.c2(p3, toDir, dist, p0) : p0.clone().lerp(p3, 0.67);
    const dyaw = angDiff(from.yaw, s.to.yaw) + s.spin;
    this.seg = { ...s, from, p0, p1, p2, p3, dyaw, t: 0 };
    s.onStart && s.onStart();
    this.look.yaw = this.look.pitch = this.look.vy = this.look.vp = 0;
    this.fovZoom = 0;
  }
  clear() { this.queue = []; }

  // Start at the auditorium entrance door, glide smoothly inside, then rise to top-down overview
  doorIntro({ onLeave, onRise, onArrive } = {}) {
    this.clear();
    this.mode = 'intro';
    const inside = this.doorInside();
    const ov = this.overviewPose();

    // Brief glide into doorway while theatre name marquee is displayed
    this.fly(inside, {
      dur: 1.65,
      easing: ease.inOutSine,
      tag: 'doorIn',
      c1: (p0, _d, _l, p3) => p0.clone().lerp(p3, 0.35),
      c2: (_p3, _d, _l, p0) => p0.clone().lerp(inside.pos, 0.7),
      onDone: () => onLeave && onLeave(),
    });

    // Smooth rise to top-down zone overview as ceiling fades cleanly away
    this.fly(ov, {
      dur: 1.75,
      easing: ease.inOutCubic,
      tag: 'ceilingOut',
      c1: (p0, _d, dist, p3) => p0.clone().lerp(p3, 0.35).add(new THREE.Vector3(0, dist * 0.08, 0)),
      c2: (_p3, _d, dist, p0) => p0.clone().lerp(ov.pos, 0.72).add(new THREE.Vector3(0, -dist * 0.05, 0)),
      onStart: () => onRise && onRise(),
      onDone: () => { this.mode = 'overview'; this.base = ov; onArrive && onArrive(); },
    });
  }

  toOverview(onDone) {
    this.clear();
    this._targetObj = null;
    const to = this.overviewPose();
    this.mode = 'transition';
    this.fly(to, {
      dur: 1.5,
      easing: ease.inOutQuart,
      tag: 'toOverview',
      c1: (p0, _d, dist, p3) => p0.clone().lerp(p3, 0.35).add(new THREE.Vector3(0, dist * 0.14, 0)),
      c2: (_p3, _d, _l, p0) => p0.clone().lerp(to.pos, 0.72),
      onDone: () => { this.mode = 'overview'; this.base = to; onDone && onDone(); },
    });
  }

  // Strictly monotonic flight from overview (or anywhere) to stage-front zone rake view
  toZone(zone, onDone) {
    this.clear();
    this._targetObj = zone;
    const to = this.zonePose(zone);
    this.mode = 'transition';
    this.fly(to, {
      dur: 1.45,
      easing: ease.inOutCubic,
      tag: 'toZone',
      c1: (p0, _d, dist, p3) => p0.clone().lerp(p3, 0.34).add(new THREE.Vector3(0, dist * 0.08, 0)),
      c2: (_p3, _d, _l, p0) => p0.clone().lerp(to.pos, 0.72),
      orientEase: (t) => ease.inOutSine(t),
      onDone: () => { this.mode = 'zone'; this.base = to; onDone && onDone(); },
    });
  }

  // Strictly monotonic flight to block view (fixes zoom-in-then-zoom-out Bezier tangent overshoot!)
  toBlock(b, onDone) {
    this.clear();
    this._targetObj = b;
    const to = this.blockPose(b);
    this.mode = 'transition';
    this.fly(to, {
      dur: 1.35,
      easing: ease.inOutCubic,
      tag: 'toBlock',
      c1: (p0, _d, dist, p3) => p0.clone().lerp(p3, 0.35).add(new THREE.Vector3(0, dist * 0.1, 0)),
      c2: (_p3, _d, dist, p0) => p0.clone().lerp(to.pos, 0.72).add(new THREE.Vector3(0, dist * 0.06, 0)),
      orientEase: (t) => ease.inOutSine(t),
      onDone: () => { this.mode = 'block'; this.base = to; onDone && onDone(); },
    });
  }

  toSeat(seat, onDone, onMid) {
    this.clear();
    this.mode = 'transition';
    const close = this.seatClose(seat);
    const pov = this.seatPose(seat);
    this.fly(close, {
      dur: 1.0,
      easing: ease.inOutCubic,
      c1: (p0, _d, dist, p3) => p0.clone().lerp(p3, 0.35).add(new THREE.Vector3(0, dist * 0.08, 0)),
      c2: (_p3, _d, _l, p0) => p0.clone().lerp(close.pos, 0.72),
      onDone: () => onMid && onMid(),
    });
    this.fly(pov, {
      dur: 1.35,
      easing: ease.inOutCubic,
      c1: (p0, _d, _l, p3) => p0.clone().lerp(p3, 0.38).add(new THREE.Vector3(0, 0.25, 0)),
      c2: (_p3, _d, _l, p0) => p0.clone().lerp(pov.pos, 0.72),
      orientEase: (t) => ease.inOutSine(clamp((t - 0.08) / 0.85, 0, 1)),
      onDone: () => { this.mode = 'seat'; this.base = pov; onDone && onDone(); },
    });
  }

  toVip(vip, onDone) {
    this.clear();
    const to = this.vipFront(vip);
    this.mode = 'transition';
    this.fly(to, {
      dur: 1.6,
      easing: ease.cine,
      c1: (p0, _d, dist, p3) => p0.clone().lerp(p3, 0.34).add(new THREE.Vector3(0, dist * 0.1, 0)),
      c2: (_p3, _d, _l, p0) => p0.clone().lerp(to.pos, 0.72),
      orientEase: (t) => ease.inOutSine(t),
      onDone: () => { this.mode = 'vip'; this.base = to; onDone && onDone(); },
    });
  }

  toVipSeat(c, onDone, onMid) {
    this.clear();
    this.mode = 'transition';
    const close = this.vipChairClose(c), pov = this.vipPov(c);
    this.fly(close, {
      dur: 1.1,
      easing: ease.inOutCubic,
      onDone: () => onMid && onMid(),
    });
    this.fly(pov, {
      dur: 1.35,
      easing: ease.inOutCubic,
      orientEase: (t) => ease.inOutSine(clamp((t - 0.05) / 0.85, 0, 1)),
      onDone: () => { this.mode = 'vipSeat'; this.base = pov; onDone && onDone(); },
    });
  }

  toBookedPanorama(onDone) {
    this.clear();
    this.mode = 'transition';
    const to = this.bookedPanorama();
    this.fly(to, {
      dur: 1.85,
      easing: ease.inOutCubic,
      tag: 'bookedPan',
      c1: (p0, _d, dist, p3) => p0.clone().lerp(p3, 0.35).add(new THREE.Vector3(0, dist * 0.08, 0)),
      c2: (_p3, _d, _l, p0) => p0.clone().lerp(to.pos, 0.72),
      onDone: () => { this.mode = 'booked'; this.base = to; onDone && onDone(); },
    });
  }

  // ------------------------------------------------------------------ input
  setPointer(nx, ny) { this.pointer.set(nx, ny); }
  dragStart(x, y) { this.look.drag = true; this.look.lx = x; this.look.ly = y; this.look.vy = this.look.vp = 0; }
  dragMove(x, y) {
    if (!this.look.drag) return;
    const dx = x - this.look.lx, dy = y - this.look.ly;
    this.look.lx = x; this.look.ly = y;
    const k = 0.0032 * (this.cur.fov / 54);
    this.look.vy = dx * k * 60; this.look.vp = dy * k * 60;
    this.look.yaw += dx * k; this.look.pitch += dy * k;
  }
  dragEnd() { this.look.drag = false; }
  zoom(delta) { if (this.mode === 'seat' || this.mode === 'vipSeat') this.fovZoom = clamp(this.fovZoom + delta * 0.02, -22, 16); }

  update(dt) {
    this.time += dt;
    this.pSmooth.lerp(this.pointer, 1 - Math.exp(-dt * 3.0));
    if (this.seg) {
      const s = this.seg;
      s.t = Math.min(1, s.t + dt / s.dur);
      const e = s.easing(s.t);
      const eo = s.orientEase ? s.orientEase(s.t) : e;
      bez(s.p0, s.p1, s.p2, s.p3, e, this.cur.pos);
      this.cur.yaw = s.from.yaw + s.dyaw * eo;
      this.cur.pitch = lerp(s.from.pitch, s.to.pitch, eo);
      this.cur.fov = lerp(s.from.fov, s.to.fov, e) + Math.sin(Math.PI * s.t) * s.breathe;
      const yawRate = angDiff(this._lastYaw, this.cur.yaw) / Math.max(dt, 1e-3);
      const bank = Math.abs(this.cur.pitch) > 1.2 ? 0 : clamp(-yawRate * 0.03, -0.06, 0.06);
      this.cur.roll = lerp(this.cur.roll, bank, 1 - Math.exp(-dt * 5));
      if (s.t >= 1) {
        const done = s.onDone;
        this._next();
        done && done();
      }
    } else {
      this.cur.roll = lerp(this.cur.roll, 0, 1 - Math.exp(-dt * 4));
      const b = this.base;
      const m = this.mode;
      if (m === 'overview') {
        const tx = this.pSmooth.x * 0.9, tz = this.pSmooth.y * 0.7;
        const pos = b.pos.clone().add(new THREE.Vector3(tx, Math.sin(this.time * 0.4) * 0.14, -tz));
        this._ease({ pos, yaw: b.yaw + this.pSmooth.x * -0.012, pitch: b.pitch, fov: b.fov }, dt, 4);
      } else if (m === 'zone' || m === 'block' || m === 'vip' || m === 'booked') {
        const fwd = forward(b.yaw, b.pitch);
        const right = new THREE.Vector3().crossVectors(fwd, UP).normalize();
        const amp = m === 'zone' ? 0.7 : m === 'vip' ? 0.4 : m === 'booked' ? 0.6 : 0.45;
        const sway = new THREE.Vector3(Math.sin(this.time * 0.3) * 0.08, Math.sin(this.time * 0.45) * 0.05, 0);
        const pos = b.pos.clone().addScaledVector(right, this.pSmooth.x * amp + sway.x).add(new THREE.Vector3(0, this.pSmooth.y * amp * 0.35 + sway.y, 0));
        const lp = lookPose(pos, b.target, b.fov);
        this._ease(lp, dt, 4.5);
      } else if (m === 'seat' || m === 'vipSeat') {
        const L = this.look;
        if (!L.drag) {
          L.yaw += L.vy * dt; L.pitch += L.vp * dt;
          const damp = Math.exp(-dt * 4.5);
          L.vy *= damp; L.vp *= damp;
        }
        L.yaw = clamp(L.yaw, -2.4, 2.4);
        L.pitch = clamp(L.pitch, -0.55, 0.85);
        const breathe = new THREE.Vector3(Math.sin(this.time * 0.7) * 0.005, Math.sin(this.time * 1.1) * 0.006, 0);
        this._ease({
          pos: b.pos.clone().add(breathe),
          yaw: b.yaw + L.yaw + this.pSmooth.x * -0.04,
          pitch: clamp(b.pitch + L.pitch + this.pSmooth.y * 0.025, -1.1, 1.2),
          fov: clamp(b.fov + this.fovZoom, 28, 78),
        }, dt, 10);
      }
    }
    this.speed = this.cur.pos.distanceTo(this._lastPos) / Math.max(dt, 1e-3);
    this._lastPos.copy(this.cur.pos);
    this._lastYaw = this.cur.yaw;
    this.apply();
  }

  _ease(t, dt, speed) {
    const k = 1 - Math.exp(-dt * speed);
    this.cur.pos.lerp(t.pos, k);
    this.cur.yaw += angDiff(this.cur.yaw, t.yaw) * k;
    this.cur.pitch = lerp(this.cur.pitch, t.pitch, k);
    this.cur.fov = lerp(this.cur.fov, t.fov, k);
  }

  apply() {
    const c = this.camera;
    c.position.copy(this.cur.pos);
    c.near = 0.08;
    c.far = 400;
    c.rotation.set(this.cur.pitch, this.cur.yaw, this.cur.roll, 'YXZ');
    if (Math.abs(c.fov - this.cur.fov) > 1e-4) { c.fov = this.cur.fov; c.updateProjectionMatrix(); }
    c.updateMatrixWorld();
  }

  resize(aspect) {
    this.aspect = aspect;
    if (this.seg) return;
    if (this.mode === 'overview') this.base = this.overviewPose();
    else if (this.mode === 'zone' && this._targetObj) this.base = this.zonePose(this._targetObj);
    else if (this.mode === 'block' && this._targetObj) this.base = this.blockPose(this._targetObj);
  }
}
