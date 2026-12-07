// Interior Cinema Mood & Lighting Controller:
// Entry Door mood (warm corridor sconce glow + lit screen ahead) -> crisp top-down Overview
// house lights -> warm dimmed Section/Block picking -> theatrical lights-down Seat POV
// -> wide illuminated auditorium panorama on Booking Confirmation.
import * as THREE from 'three';

export function buildLights(scene) {
  const hemi = new THREE.HemisphereLight(0xcbd8ff, 0x241d2a, 0.75);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff4e8, 1.9);
  sun.position.set(12, 52, 16);
  sun.target.position.set(0, 2, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -28; sc.right = 28; sc.top = 28; sc.bottom = -28; sc.near = 10; sc.far = 110;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  sun.shadow.radius = 2;
  scene.add(sun, sun.target);

  const rim = new THREE.DirectionalLight(0xaec8ff, 0.55);
  rim.position.set(-14, 30, -24);
  scene.add(rim);

  function updateShadowBounds(HALL) {
    const span = Math.max(26, HALL.halfW + 8, (HALL.screenZ - HALL.rearWallZ) * 0.72);
    sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span;
    sc.updateProjectionMatrix();
  }

  return { hemi, sun, rim, updateShadowBounds };
}

export const MOODS = {
  door:     { sun: 0.45, rim: 0.25, hemi: 0.36, env: 0.45, exposure: 1.02, fog: 0.0032, led: 1.05, bloom: 0.85, beams: 0.14, screenBounce: 1.05, vip: 0.5, vig: 0.54 },
  overview: { sun: 2.15, rim: 0.65, hemi: 0.88, env: 0.55, exposure: 1.04, fog: 0.0012, led: 1.1,  bloom: 0.65, beams: 0.0,  screenBounce: 0.45, vip: 0.4, vig: 0.5  },
  zone:     { sun: 1.15, rim: 0.5,  hemi: 0.5,  env: 0.45, exposure: 0.98, fog: 0.0022, led: 1.1,  bloom: 0.72, beams: 0.08, screenBounce: 0.75, vip: 0.5, vig: 0.5  },
  block:    { sun: 1.25, rim: 0.55, hemi: 0.55, env: 0.5,  exposure: 1.0,  fog: 0.0020, led: 1.05, bloom: 0.68, beams: 0.08, screenBounce: 0.72, vip: 0.4, vig: 0.48 },
  seat:     { sun: 0.16, rim: 0.12, hemi: 0.22, env: 0.25, exposure: 1.02, fog: 0.0038, led: 0.75, bloom: 0.85, beams: 0.16, screenBounce: 1.25, vip: 0.4, vig: 0.56 },
  vip:      { sun: 0.25, rim: 0.18, hemi: 0.28, env: 0.35, exposure: 1.0,  fog: 0.0032, led: 0.8,  bloom: 0.82, beams: 0.14, screenBounce: 1.05, vip: 1.0, vig: 0.5  },
  booked:   { sun: 0.45, rim: 0.28, hemi: 0.36, env: 0.38, exposure: 1.04, fog: 0.0026, led: 1.0,  bloom: 0.92, beams: 0.15, screenBounce: 1.1,  vip: 0.6, vig: 0.54 },
};

export class MoodController {
  constructor(lights, scene, extras) {
    this.l = lights;
    this.scene = scene;
    this.x = extras;
    this.cur = { ...MOODS.door };
    this.target = MOODS.door;
    this.name = 'door';
    this.speed = 2.0;
    this.apply();
  }
  set(name, speed = 2.0) { this.target = MOODS[name]; this.name = name; this.speed = speed; }
  update(dt) {
    const k = 1 - Math.exp(-dt * this.speed);
    for (const key in this.cur) this.cur[key] += (this.target[key] - this.cur[key]) * k;
    this.apply();
  }
  apply() {
    const c = this.cur, x = this.x;
    this.l.sun.intensity = c.sun;
    this.l.rim.intensity = c.rim;
    this.l.hemi.intensity = c.hemi;
    this.scene.environmentIntensity = c.env;
    if (this.scene.fog) this.scene.fog.density = c.fog;
    if (x.post) { x.post.setExposure(c.exposure); x.post.setBloom(c.bloom); x.post.setVignette(c.vig); }
    for (const m of x.ledMaterials || []) {
      const base = m.userData.baseEI ?? m.emissiveIntensity;
      m.emissiveIntensity = base * c.led;
    }
    if (x.beamMat) {
      x.beamMat.uniforms.uOpacity.value = c.beams;
      if (x.beams) x.beams.visible = c.beams > 0.002;
    }
    if (x.screen) x.screen.setBounceLevel(c.screenBounce);
    if (x.vip) x.vip.setLightLevel(c.vip);
  }
}

export function captureEnvironment(renderer, scene, position = new THREE.Vector3(0, 5.5, 0)) {
  const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false });
  const cam = new THREE.CubeCamera(0.5, 300, rt);
  cam.position.copy(position);
  const prevEnv = scene.environment;
  scene.environment = null;
  cam.update(renderer, scene);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromCubemap(rt.texture).texture;
  pmrem.dispose();
  rt.dispose();
  scene.environment = env || prevEnv;
  return env;
}
