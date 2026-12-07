// Dynamic Curved Cinema Screen, velvet curtains / frameless IMAX border, stage apron,
// "All eyes this way please" floor glow, procedural movie playback synced to the selected Movie,
// and real-time screen bounce lighting.
import * as THREE from 'three';
import { canvas, stagePromptTexture, FONT, FONT_DISPLAY } from './textures.js';
import { MOVIES } from './theatres.js';

function createCurvedScreenGeo(width, height, curveDepth, segX = 40) {
  const geo = new THREE.PlaneGeometry(width, height, segX, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const u = x / (width / 2);
    // Concave toward audience (-Z): after rotation.y=PI, local +Z maps to world -Z
    const dz = curveDepth * (u * u);
    pos.setZ(i, dz);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildScreen(HALL, movie = MOVIES.mayan) {
  const group = new THREE.Group();
  group.name = 'screenGroup';

  const profile = HALL.profile;
  const W = HALL.screenWidth;
  const H = HALL.screenHeight;
  const curve = HALL.screenCurvature;
  const sz = HALL.screenZ;
  const sy = HALL.screenCenterY;
  let activeMovie = movie;

  // ---------------- Live Movie Canvas (adapts aspect to profile)
  const MW = 960;
  const MH = Math.round(MW / profile.aspect);
  const cv = canvas(MW, MH);
  const ctx = cv.getContext('2d');
  const movieTex = new THREE.CanvasTexture(cv);
  movieTex.colorSpace = THREE.SRGBColorSpace;
  movieTex.minFilter = THREE.LinearFilter;
  movieTex.magFilter = THREE.LinearFilter;

  const screenGeo = createCurvedScreenGeo(W, H, curve, 40);
  const screenMat = new THREE.MeshStandardMaterial({
    map: movieTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: movieTex,
    emissiveIntensity: 1.55,
    roughness: 0.34,
    metalness: 0.0,
  });
  const screenMesh = new THREE.Mesh(screenGeo, screenMat);
  screenMesh.position.set(0, sy, sz);
  screenMesh.rotation.y = Math.PI;
  screenMesh.name = 'movieScreen';
  group.add(screenMesh);

  // ---------------- Screen Masking Frame & Front Baffle Wall
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x07080b, roughness: 0.85, metalness: 0.1 });
  const framePad = profile.hasCurtains ? 0.9 : 0.45;
  const frameGeo = createCurvedScreenGeo(W + framePad, H + 0.65, curve * 1.04, 40);
  const frameMesh = new THREE.Mesh(frameGeo, frameMat);
  frameMesh.position.set(0, sy, sz + 0.12);
  frameMesh.rotation.y = Math.PI;
  group.add(frameMesh);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x0a0b10, roughness: 0.92 });
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(HALL.halfW * 2 + 0.8, HALL.ceilingY + 0.8, 0.6), wallMat);
  backWall.position.set(0, HALL.ceilingY / 2, sz + 0.55);
  backWall.receiveShadow = true;
  group.add(backWall);

  // ---------------- Velvet Curtains (CinemaScope/Heritage) OR Frameless IMAX/4DX Edge Trim
  if (profile.hasCurtains) {
    const curtainMat = new THREE.MeshPhysicalMaterial({
      color: profile.curtainColor || 0x4d0d18,
      roughness: 0.88,
      sheen: 0.85,
      sheenRoughness: 0.65,
      sheenColor: new THREE.Color(0x9e1c30),
    });
    const curtainWidth = Math.max(0.8, (HALL.halfW - W / 2) + 0.35);
    for (const sx of [-1, 1]) {
      const pleats = 7;
      const pw = curtainWidth / pleats;
      for (let p = 0; p < pleats; p++) {
        const cyl = new THREE.CylinderGeometry(pw * 0.62, pw * 0.68, HALL.ceilingY - 0.5, 10);
        const m = new THREE.Mesh(cyl, curtainMat);
        m.position.set(sx * (W / 2 + 0.38 + (p + 0.5) * pw * 0.88), (HALL.ceilingY - 0.5) / 2 + 0.25, sz - curve - 0.05 + (p % 2 ? 0.08 : -0.05));
        m.castShadow = true;
        m.receiveShadow = true;
        group.add(m);
      }
    }
  } else {
    // Sleek glowing edge vertical trims for IMAX / 4DX frameless wall-to-wall screen
    const edgeCol = new THREE.Color(profile.accentHex || '#3b82f6');
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0x050810, emissive: edgeCol, emissiveIntensity: 1.8 });
    for (const sx of [-1, 1]) {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.1, H + 0.3, 0.14), edgeMat);
      trim.position.set(sx * (W / 2 + 0.15), sy, sz - curve);
      group.add(trim);
    }
  }

  // ---------------- Stage Apron + "All eyes this way please" Floor Plate
  const stageH = Math.max(0.35, sy - H / 2 - 0.35);
  const stageMat = new THREE.MeshStandardMaterial({ color: 0x11131a, roughness: 0.72, metalness: 0.15 });
  const stage = new THREE.Mesh(new THREE.BoxGeometry(HALL.halfW * 2, stageH, 2.0), stageMat);
  stage.position.set(0, stageH / 2, sz - 0.75);
  stage.receiveShadow = true;
  group.add(stage);

  const glowStripMat = new THREE.MeshStandardMaterial({
    color: 0x0b2038,
    emissive: new THREE.Color(profile.accentHex || '#5ab8ff'),
    emissiveIntensity: 1.5,
    roughness: 0.3,
  });
  const footStrip = new THREE.Mesh(new THREE.BoxGeometry(W * 0.92, 0.07, 0.2), glowStripMat);
  footStrip.position.set(0, Math.max(0.24, stageH + 0.02), sz - 1.68);
  group.add(footStrip);

  const promptTex = stagePromptTexture('All eyes this way please');
  const promptMat = new THREE.MeshStandardMaterial({
    map: promptTex,
    emissive: 0xffffff,
    emissiveMap: promptTex,
    emissiveIntensity: 1.15,
    transparent: true,
    depthWrite: false,
    roughness: 0.4,
  });
  const promptPlane = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(8.8, W * 0.6), 1.0), promptMat);
  promptPlane.rotation.x = -Math.PI / 2;
  promptPlane.position.set(0, 0.03, sz - 2.35);
  group.add(promptPlane);

  // ---------------- Real-time Screen Bounce Light
  const bounceLight = new THREE.SpotLight(0x7ad7ff, 28, 55, Math.PI * 0.44, 0.75, 1.15);
  bounceLight.position.set(0, sy, sz - 1.2);
  bounceLight.target.position.set(0, 2.2, HALL.backZ * 0.4);
  group.add(bounceLight, bounceLight.target);

  const bounceFill = new THREE.PointLight(0x7ad7ff, 9, 36, 1.35);
  bounceFill.position.set(0, sy - 0.5, sz - 3.2);
  group.add(bounceFill);

  const stars = Array.from({ length: 72 }, (_, i) => ({
    x: ((i * 193) % MW),
    y: ((i * 89) % Math.round(MH * 0.6)),
    r: 0.7 + (i % 3) * 0.7,
    sp: 0.3 + (i % 5) * 0.25,
    ph: i * 0.7,
  }));
  const glyphs = ['◈', '❖', '☉', '⟁', '⌖', '✴'];
  const movieColor = new THREE.Color(0x5ab8ff);
  const tmpColor = new THREE.Color();
  const state = { color: movieColor, luma: 0.75, reaction: 0 };

  function drawMovieFrame(t) {
    const loop = t % 24;
    const act = Math.floor(loop / 4.8); // 0..4
    const localT = (loop % 4.8) / 4.8;
    const [, pal1, palGold, palAcc] = activeMovie.posterPalette || ['#071e26', '#0d545e', '#f3c34b', '#3effd8'];

    ctx.save();
    ctx.clearRect(0, 0, MW, MH);

    let rCol = 60, gCol = 190, bCol = 220, luma = 0.7, react = 0.15;

    if (act === 0) {
      const sky = ctx.createLinearGradient(0, 0, 0, MH);
      sky.addColorStop(0, '#040c18'); sky.addColorStop(0.58, pal1); sky.addColorStop(1, '#091822');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, MW, MH);

      for (const s of stars) {
        const a = 0.35 + 0.5 * Math.sin(t * 2 * s.sp + s.ph);
        ctx.fillStyle = `rgba(210, 245, 255, ${a.toFixed(2)})`;
        ctx.fillRect(s.x, s.y, s.r * 1.4, s.r * 1.4);
      }

      const mx = MW * (0.68 - localT * 0.06), my = MH * 0.34;
      const mg = ctx.createRadialGradient(mx, my, 12, mx, my, 175);
      mg.addColorStop(0, '#ffffff');
      mg.addColorStop(0.28, palAcc);
      mg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.arc(mx, my, 175, 0, Math.PI * 2); ctx.fill();

      const px = MW * 0.5 + Math.sin(localT * 1.5) * 18;
      ctx.fillStyle = '#060d14';
      for (let tier = 0; tier < 6; tier++) {
        const tw = 340 - tier * 44;
        ctx.fillRect(px - tw / 2, MH - 48 - tier * 24, tw, 26);
      }
      ctx.fillStyle = palAcc;
      ctx.fillRect(px - 18, MH - 48 - 6 * 24 + 4, 36, 20);
      rCol = 65; gCol = 210; bCol = 215; luma = 0.74; react = 0.12;
    } else if (act === 1) {
      const bg = ctx.createRadialGradient(MW / 2, MH * 0.46, 20, MW / 2, MH * 0.46, MW * 0.65);
      bg.addColorStop(0, palGold); bg.addColorStop(0.28, '#c94a16'); bg.addColorStop(0.68, '#280d10'); bg.addColorStop(1, '#08050a');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, MW, MH);

      ctx.save();
      ctx.translate(MW / 2, MH * 0.46);
      ctx.rotate(t * 0.16);
      for (let k = 0; k < 16; k++) {
        ctx.rotate((Math.PI * 2) / 16);
        const rayG = ctx.createLinearGradient(55, 0, 360, 0);
        rayG.addColorStop(0, 'rgba(255, 225, 140, 0.46)'); rayG.addColorStop(1, 'rgba(255, 100, 30, 0)');
        ctx.fillStyle = rayG;
        ctx.beginPath(); ctx.moveTo(55, -8); ctx.lineTo(360, -28); ctx.lineTo(360, 28); ctx.lineTo(55, 8); ctx.fill();
      }
      ctx.restore();

      const er = 68 + Math.sin(localT * Math.PI) * 14;
      ctx.beginPath(); ctx.arc(MW / 2, MH * 0.46, er + 8, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 215, 120, 0.92)'; ctx.fill();
      ctx.beginPath(); ctx.arc(MW / 2, MH * 0.46, er, 0, Math.PI * 2);
      ctx.fillStyle = '#07050a'; ctx.fill();

      for (const s of stars) {
        const ey = (MH - ((t * 78 * s.sp + s.y * 2) % MH));
        const ex = (s.x + Math.sin(t * 3 + s.ph) * 24 + MW) % MW;
        ctx.fillStyle = 'rgba(255, 210, 110, 0.85)';
        ctx.beginPath(); ctx.arc(ex, ey, s.r * 1.8, 0, Math.PI * 2); ctx.fill();
      }
      rCol = 255; gCol = 170; bCol = 80; luma = 0.95; react = 0.55;
    } else if (act === 2) {
      const flash = Math.pow(Math.max(0, Math.sin(t * 9.5) * Math.sin(t * 3.7)), 6);
      const bg = ctx.createLinearGradient(0, 0, MW, MH);
      bg.addColorStop(0, flash > 0.35 ? '#7a3545' : '#180714');
      bg.addColorStop(0.5, flash > 0.35 ? '#d06a78' : '#4a1026');
      bg.addColorStop(1, '#090612');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, MW, MH);

      for (let i = 0; i < 28; i++) {
        const y = ((i * 37) % (MH - 50)) + 25;
        const x = ((i * 190 - t * 680) % (MW + 300) + MW + 300) % (MW + 300) - 200;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(110, 235, 255, 0.58)' : 'rgba(255, 90, 120, 0.48)';
        ctx.fillRect(x, y, 110 + (i % 4) * 40, 2.5);
      }

      const rx = MW * (0.24 + localT * 0.52);
      const bob = Math.abs(Math.sin(t * 14)) * 10;
      ctx.fillStyle = '#07040a';
      ctx.beginPath(); ctx.arc(rx, MH * 0.56 - bob, 16, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(rx - 14, MH * 0.60 - bob, 28, 62);
      const sg = ctx.createLinearGradient(rx - 140, 0, rx + 25, 0);
      sg.addColorStop(0, 'rgba(60, 240, 255, 0)'); sg.addColorStop(1, palAcc);
      ctx.strokeStyle = sg; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(rx - 130, MH * 0.66 - bob); ctx.lineTo(rx + 28, MH * 0.63 - bob); ctx.stroke();

      rCol = 230 + flash * 25; gCol = 75 + flash * 140; bCol = 130 + flash * 120;
      luma = 0.82 + flash * 0.55; react = 0.85;
    } else if (act === 3) {
      const bg = ctx.createRadialGradient(MW / 2, MH / 2, 10, MW / 2, MH / 2, MW * 0.6);
      bg.addColorStop(0, '#5a3eff'); bg.addColorStop(0.45, '#1d1858'); bg.addColorStop(1, '#07081a');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, MW, MH);

      ctx.save();
      ctx.translate(MW / 2, MH / 2);
      for (let ring = 0; ring < 4; ring++) {
        ctx.save();
        ctx.rotate(t * (ring % 2 ? 0.55 : -0.45) + ring);
        const rad = 58 + ring * 38;
        ctx.strokeStyle = ring % 2 ? palAcc : palGold;
        ctx.lineWidth = 3;
        ctx.setLineDash([18, 10]);
        ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '700 22px sans-serif'; ctx.fillStyle = '#e8f8ff';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          ctx.fillText(glyphs[(k + ring) % glyphs.length], Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.restore();
      }
      ctx.restore();
      rCol = 125; gCol = 140; bCol = 255; luma = 0.85; react = 0.45;
    } else {
      // Hero Movie Title Card running on screen
      const bg = ctx.createRadialGradient(MW / 2, MH / 2, 20, MW / 2, MH / 2, MW * 0.6);
      bg.addColorStop(0, pal1); bg.addColorStop(0.55, '#0f0d16'); bg.addColorStop(1, '#05060b');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, MW, MH);

      for (const s of stars) {
        const ey = (MH - ((t * 45 * s.sp + s.y) % MH));
        ctx.fillStyle = palGold;
        ctx.fillRect(s.x, ey, 2, 2);
      }

      const alpha = Math.max(0.32, Math.sin(Math.min(1, localT * 1.15) * Math.PI));
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `900 ${activeMovie.shortTitle.length > 9 ? 68 : 88}px ${FONT_DISPLAY}`;
      const tg = ctx.createLinearGradient(0, MH * 0.28, 0, MH * 0.56);
      tg.addColorStop(0, '#fff7dc'); tg.addColorStop(0.5, palGold); tg.addColorStop(1, '#b87616');
      ctx.fillStyle = tg;
      ctx.shadowColor = palGold; ctx.shadowBlur = 22;
      ctx.fillText(activeMovie.shortTitle, MW / 2, MH * 0.43);

      ctx.shadowBlur = 0;
      ctx.font = `700 21px ${FONT}`;
      ctx.fillStyle = '#e2ecff';
      ctx.fillText(`${activeMovie.subtitle}  ·  ${profile.badge}`, MW / 2, MH * 0.63);
      ctx.globalAlpha = 1;

      rCol = 235; gCol = 190; bCol = 95; luma = 0.76; react = 0.1;
    }

    // Anamorphic subtle lens flare & atmospheric film-fade transitions across acts
    const edgeFade = Math.min(1, localT * 6.5) * Math.min(1, (1 - localT) * 6.5);
    if (act === 1 || act === 3) {
      const fl = ctx.createLinearGradient(0, MH * 0.45, MW, MH * 0.47);
      fl.addColorStop(0, 'rgba(0,0,0,0)');
      fl.addColorStop(0.5, `rgba(140, 220, 255, ${(0.18 * edgeFade).toFixed(2)})`);
      fl.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fl;
      ctx.fillRect(0, MH * 0.455, MW, 5);
    }

    // Subtle theatrical title credit only on Act 0 intro & Act 4 feature reveal (looks natural, not debug UI)
    if (act === 0) {
      ctx.save();
      ctx.globalAlpha = 0.72 * edgeFade;
      ctx.fillStyle = '#e2ecff';
      ctx.font = `700 15px ${FONT}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
      ctx.fillText(activeMovie.title.toUpperCase(), 34, MH - 26);
      ctx.restore();
    }

    // Smooth black dip between cuts so scenes transition like a real cinema trailer
    if (edgeFade < 0.99) {
      ctx.fillStyle = `rgba(4,5,9,${((1 - edgeFade) * 0.85).toFixed(2)})`;
      ctx.fillRect(0, 0, MW, MH);
    }

    const vig = ctx.createRadialGradient(MW / 2, MH / 2, MW * 0.25, MW / 2, MH / 2, MW * 0.6);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = vig; ctx.fillRect(0, 0, MW, MH);

    ctx.fillStyle = '#040507';
    ctx.fillRect(0, 0, MW, 12);
    ctx.fillRect(0, MH - 12, MW, 12);
    ctx.restore();

    movieTex.needsUpdate = true;
    tmpColor.setRGB(rCol / 255, gCol / 255, bCol / 255);
    movieColor.lerp(tmpColor, 0.08);
    state.luma += (luma - state.luma) * 0.12;
    state.reaction += (react - state.reaction) * 0.12;
  }

  let screenLightMult = 1.0;
  function setBounceLevel(mult) { screenLightMult = mult; }
  function setMovie(m) { activeMovie = m; }

  function update(dt, t) {
    drawMovieFrame(t);
    bounceLight.color.copy(movieColor);
    bounceFill.color.copy(movieColor);
    bounceLight.intensity = (profile.id === 'IMAX' ? 36 : 28) * state.luma * screenLightMult;
    bounceFill.intensity = (profile.id === 'IMAX' ? 12 : 8.5) * state.luma * screenLightMult;
    glowStripMat.emissive.copy(movieColor).lerp(new THREE.Color(profile.accentHex || '#5ab8ff'), 0.45);
  }

  return { group, screenMesh, screenMat, bounceLight, movieState: state, setBounceLevel, setMovie, update };
}
