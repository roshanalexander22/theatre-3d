// Post-processing: N8AO ambient occlusion -> camera motion blur + exposure -> bloom, AgX tone mapping,
// subtle chromatic aberration, vignette and film grain.
import * as THREE from 'three';
import {
  EffectComposer, RenderPass, EffectPass, Effect, EffectAttribute, BlendFunction,
  BloomEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect, NoiseEffect, SMAAEffect, SMAAPreset,
  ChromaticAberrationEffect,
} from 'postprocessing';
import { N8AOPostPass } from 'n8ao';

const motionFrag = /* glsl */`
uniform mat4 uPrevViewProj;
uniform mat4 uInvViewProj;
uniform float uStrength;
uniform float uExposure;
uniform vec2 uTexel;

void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  vec4 ndc = vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  vec4 world = uInvViewProj * ndc;
  world /= world.w;
  vec4 prev = uPrevViewProj * world;
  prev.xy /= max(prev.w, 1e-4);
  vec2 prevUv = prev.xy * 0.5 + 0.5;
  vec2 vel = (uv - prevUv) * uStrength;
  float len = length(vel);
  float maxLen = 0.075;
  if (len > maxLen) vel *= maxLen / len;
  vec3 acc = inputColor.rgb;
  float w = 1.0;
  if (len > uTexel.x * 1.5) {
    const int N = 14;
    for (int i = 1; i <= N; i++) {
      float t = (float(i) / float(N)) - 0.5;
      vec2 suv = clamp(uv + vel * t, uTexel, 1.0 - uTexel);
      float wt = 1.0 - abs(t) * 0.6;
      acc += texture2D(inputBuffer, suv).rgb * wt;
      w += wt;
    }
  }
  outputColor = vec4(acc / w * uExposure, inputColor.a);
}`;

export class CameraMotionEffect extends Effect {
  constructor() {
    super('CameraMotionEffect', motionFrag, {
      attributes: EffectAttribute.DEPTH | EffectAttribute.CONVOLUTION,
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map([
        ['uPrevViewProj', new THREE.Uniform(new THREE.Matrix4())],
        ['uInvViewProj', new THREE.Uniform(new THREE.Matrix4())],
        ['uStrength', new THREE.Uniform(0.6)],
        ['uExposure', new THREE.Uniform(1)],
        ['uTexel', new THREE.Uniform(new THREE.Vector2(1 / 1920, 1 / 1080))],
      ]),
    });
    this._vp = new THREE.Matrix4();
    this._prev = new THREE.Matrix4();
    this._first = true;
  }
  track(camera, dt) {
    camera.updateMatrixWorld();
    this._vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (this._first) { this._prev.copy(this._vp); this._first = false; }
    this.uniforms.get('uPrevViewProj').value.copy(this._prev);
    this.uniforms.get('uInvViewProj').value.copy(this._vp).invert();
    // frame-rate independent shutter: ~180 degree shutter at 60fps
    const fps = 1 / Math.max(dt, 1 / 240);
    this.uniforms.get('uStrength').value = this.shutter * Math.min(fps / 60, 2.5);
    this._prev.copy(this._vp);
  }
  setSize(w, h) {
    this.uniforms.get('uTexel').value.set(1 / w, 1 / h);
  }
}

export function createPost(renderer, scene, camera) {
  const composer = new EffectComposer(renderer, {
    frameBufferType: THREE.HalfFloatType,
    multisampling: Math.min(4, renderer.capabilities.maxSamples || 0),
  });
  composer.addPass(new RenderPass(scene, camera));

  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const ao = new N8AOPostPass(scene, camera, size.x, size.y);
  Object.assign(ao.configuration, {
    aoRadius: 1.6,
    distanceFalloff: 0.9,
    intensity: 2.6,
    aoSamples: 16,
    denoiseSamples: 8,
    denoiseRadius: 10,
    halfRes: true,
    gammaCorrection: false,
    screenSpaceRadius: false,
    color: new THREE.Color(0, 0, 0),
  });
  composer.addPass(ao);

  const motion = new CameraMotionEffect();
  motion.shutter = 0.55;
  composer.addPass(new EffectPass(camera, motion));

  const bloom = new BloomEffect({
    mipmapBlur: true,
    luminanceThreshold: 1.05,
    luminanceSmoothing: 0.35,
    intensity: 0.7,
    radius: 0.72,
    levels: 8,
  });
  const tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
  const vignette = new VignetteEffect({ darkness: 0.5, offset: 0.28 });
  const noise = new NoiseEffect({ premultiply: true, blendFunction: BlendFunction.SCREEN });
  noise.blendMode.opacity.value = 0.028;
  const ca = new ChromaticAberrationEffect({ offset: new THREE.Vector2(0.00035, 0.00025), radialModulation: true, modulationOffset: 0.35 });
  composer.addPass(new EffectPass(camera, bloom, tone, vignette, noise));
  composer.addPass(new EffectPass(camera, ca));

  const api = {
    composer, ao, motion, bloom, tone,
    setExposure(v) { motion.uniforms.get('uExposure').value = v; },
    setBloom(v) { bloom.intensity = v; },
    setVignette(v) { vignette.darkness = v; vignette.offset = 0.5 - v * 0.3; },
    setSize(w, h) {
      composer.setSize(w, h);
      const s = renderer.getDrawingBufferSize(new THREE.Vector2());
      motion.setSize(s.x, s.y);
    },
    render(dt) {
      motion.track(camera, dt);
      composer.render(dt);
    },
  };
  return api;
}
