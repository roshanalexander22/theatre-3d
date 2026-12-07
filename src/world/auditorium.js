// 3D Auditorium Architecture built dynamically from the 2D theatre layout + screen-type profile:
// Stepped carpeted risers, glowing aisle LEDs + row badges, brass/glass Royal parapet,
// left-side entrance corridor with wide-open brass double doors & illuminated Theatre Name header,
// screen-profile wall finishes (Walnut Atmos, IMAX Blue, Gold Brass, Heritage Crimson, 4DX Tech),
// rear 4K laser projection booth + volumetric beam, and smooth-fading ceiling canopy.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  carpetTexture, acousticPanelTexture, woodSlatTexture, ribbonTexture,
  rowBadgeTexture, exitSignTexture, beamTexture, glowTexture, doorHeaderTexture,
} from './textures.js';

export function buildAuditorium(layout) {
  const { HALL, ROWS, aisles } = layout;
  const profile = HALL.profile;
  const group = new THREE.Group();
  group.name = 'auditorium';

  const carpetTex = carpetTexture('#1b1d28', profile.wallStyle === 'crimson' ? '#4a1826' : '#2d243b', 19);
  carpetTex.repeat.set(6, 6);
  const wallTex = acousticPanelTexture();
  wallTex.repeat.set(4, 2);
  const woodTex = woodSlatTexture();
  woodTex.repeat.set(2, 1);
  const ribbonTex = ribbonTexture(`${HALL.spec.shortName || HALL.spec.name} · ${profile.badge}`);

  const wallTint = profile.wallStyle === 'imaxBlue' ? 0x101522
    : profile.wallStyle === 'crimson' ? 0x261118
    : profile.wallStyle === 'tech4dx' ? 0x111922 : 0x1a1c24;

  const accentColor = new THREE.Color(profile.accentHex || '#22c38e');

  const M = {
    tread: new THREE.MeshStandardMaterial({ color: 0x242633, map: carpetTex, roughness: 0.92 }),
    riser: new THREE.MeshStandardMaterial({ color: 0x14161e, roughness: 0.88 }),
    wall: new THREE.MeshStandardMaterial({ color: wallTint, map: wallTex, roughness: 0.88 }),
    wood: new THREE.MeshStandardMaterial({
      color: profile.wallStyle === 'imaxBlue' ? 0x24344d : profile.wallStyle === 'crimson' ? 0x6b202c : 0xffffff,
      map: woodTex,
      roughness: 0.62,
    }),
    metal: new THREE.MeshStandardMaterial({ color: 0xd0a259, roughness: 0.25, metalness: 0.92 }),
    darkMetal: new THREE.MeshStandardMaterial({ color: 0x262932, roughness: 0.45, metalness: 0.85 }),
    glass: new THREE.MeshStandardMaterial({
      color: 0xaad8e6, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.14,
      depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.5,
    }),
    stepGlow: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffb347, emissiveIntensity: 2.8 }),
    teal: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: accentColor, emissiveIntensity: 2.2 }),
    ribbon: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: ribbonTex, emissiveIntensity: 1.1, roughness: 0.4 }),
    sconce: new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: profile.wallStyle === 'imaxBlue' ? 0x4ca6ff : profile.wallStyle === 'tech4dx' ? 0x28e2ff : 0xffc478,
      emissiveIntensity: 3.4,
    }),
    speaker: new THREE.MeshStandardMaterial({ color: 0x121318, roughness: 0.75, metalness: 0.2 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffe6c4, emissiveIntensity: 9 }),
    lampHousing: new THREE.MeshStandardMaterial({ color: 0x16181e, roughness: 0.5, metalness: 0.6 }),
  };

  const add = (geo, mat, { cast = true, receive = true, name } = {}) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = receive;
    if (name) m.name = name;
    group.add(m);
    return m;
  };

  // ---------------- 1. Floor & Stepped Tier Deck
  const floorLen = HALL.screenZ - HALL.rearWallZ + 2.0;
  const floorGeo = new THREE.BoxGeometry(HALL.halfW * 2 + 0.8, 0.4, floorLen);
  floorGeo.translate(0, -0.2, (HALL.screenZ + HALL.rearWallZ) / 2);
  add(floorGeo, M.tread, { cast: false, name: 'baseFloor' });

  const stepGeos = [], riserGeos = [], stepGlowMs = [];

  for (let i = 0; i < ROWS.length; i++) {
    const r = ROWS[i];
    const zBack = i === 0 ? HALL.rearWallZ : r.z - HALL.rowPitch * 0.5;
    const zFront = r.z + HALL.rowPitch * 0.5;
    const slabW = HALL.halfW * 2;
    const depth = zFront - zBack;

    const slab = new THREE.BoxGeometry(slabW, r.y, depth);
    slab.translate(0, r.y / 2, (zBack + zFront) / 2);
    stepGeos.push(slab);

    const nextY = i < ROWS.length - 1 ? ROWS[i + 1].y : 0;
    const riseH = Math.max(0.08, r.y - nextY);
    const riser = new THREE.BoxGeometry(slabW, riseH, 0.06);
    riser.translate(0, r.y - riseH / 2, zFront + 0.01);
    riserGeos.push(riser);

    if (r.crossGapAfter > 0.4 || (i > 0 && ROWS[i - 1].y - r.y > 0.56)) {
      const gapD = Math.max(0.5, r.crossGapAfter || 0);
      if (gapD > 0.4) {
        const landBack = r.z - HALL.rowPitch * 0.5 - gapD;
        const landFront = r.z - HALL.rowPitch * 0.5;
        const land = new THREE.BoxGeometry(slabW, r.y + 0.02, landFront - landBack);
        land.translate(0, (r.y + 0.02) / 2, (landBack + landFront) / 2);
        stepGeos.push(land);
      }

      const upperFront = i > 0 ? ROWS[i - 1] : null;
      if (upperFront) {
        const paraZ = upperFront.z + HALL.rowPitch * 0.52;
        const paraY = r.y + 0.02;
        const fasciaH = Math.max(0.24, upperFront.y - paraY);
        const fascia = new THREE.BoxGeometry(slabW - 2.4, fasciaH, 0.14);
        fascia.translate(0, paraY + fasciaH / 2, paraZ + 0.06);
        add(fascia, M.riser, { name: 'tierFascia' });

        const rib = new THREE.PlaneGeometry(slabW - 2.6, Math.min(0.42, fasciaH * 0.8));
        rib.translate(0, upperFront.y - 0.16, paraZ + 0.14);
        add(rib, M.ribbon, { cast: false, receive: false, name: 'ribbon' });

        const glass = new THREE.PlaneGeometry(slabW - 2.8, 0.72);
        glass.translate(0, upperFront.y + 0.36, paraZ + 0.04);
        const gm = add(glass, M.glass, { cast: false, receive: false });
        gm.renderOrder = 2;

        const rail = new THREE.CylinderGeometry(0.028, 0.028, slabW - 2.8, 14).rotateZ(Math.PI / 2);
        rail.translate(0, upperFront.y + 0.73, paraZ + 0.04);
        add(rail, M.metal);
      }
    }
  }

  add(mergeGeometries(stepGeos), M.tread, { name: 'tierTreads' });
  add(mergeGeometries(riserGeos), M.riser, { name: 'tierRisers' });

  // ---------------- 2. Glowing Aisle Steps & Row Plaques
  const mergedAisles = [];
  for (const a of aisles) {
    const prev = mergedAisles[mergedAisles.length - 1];
    if (prev && Math.abs(prev.x - a.x) < HALL.colPitch * 1.35 && prev.rows.length === a.rows.length) {
      prev.x = (prev.x + a.x) / 2;
      prev.w = HALL.colPitch * 1.9;
    } else {
      mergedAisles.push({ x: a.x, w: HALL.colPitch * 1.25, rows: a.rows });
    }
  }
  mergedAisles.push({ x: -HALL.halfW + 0.9, w: 1.0, rows: ROWS });
  mergedAisles.push({ x: HALL.halfW - 0.9, w: 1.0, rows: ROWS });

  for (const al of mergedAisles) {
    for (const r of al.rows) {
      const zFront = r.z + HALL.rowPitch * 0.5;
      const m = new THREE.Matrix4().makeTranslation(al.x, r.y + 0.015, zFront - 0.06);
      m.scale(new THREE.Vector3(al.w * 0.85, 0.025, 0.05));
      stepGlowMs.push(m);
    }
  }
  if (stepGlowMs.length) {
    const stepLights = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M.stepGlow, stepGlowMs.length);
    stepGlowMs.forEach((m, i) => stepLights.setMatrixAt(i, m));
    group.add(stepLights);
  }

  const badgeGeo = new THREE.PlaneGeometry(0.44, 0.44);
  badgeGeo.rotateX(-Math.PI / 2);
  const railX = Math.min(HALL.halfW - 0.65, HALL.halfGridW + 1.12);
  for (const r of ROWS) {
    const bTex = rowBadgeTexture(r.row, r.tierMeta?.color || '#3ee08f');
    const bMat = new THREE.MeshStandardMaterial({
      map: bTex, emissive: 0xffffff, emissiveMap: bTex, emissiveIntensity: 0.9, roughness: 0.4,
    });
    for (const bx of [-railX, railX]) {
      const bm = new THREE.Mesh(badgeGeo, bMat);
      bm.position.set(bx, r.y + 0.018, r.z);
      group.add(bm);
    }
  }

  // ---------------- 3. Side Walls (with carved Entrance Doorway on Left Wall!)
  const totalZLen = HALL.screenZ - HALL.rearWallZ + 1.4;
  const midZ = (HALL.screenZ + HALL.rearWallZ) / 2;
  const wallH = HALL.ceilingY + 0.4;
  const door = HALL.door;

  // Right wall solid
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, wallH, totalZLen), M.wall);
  rightWall.position.set(HALL.halfW + 0.3, wallH / 2, midZ);
  rightWall.receiveShadow = true;
  group.add(rightWall);

  // Left wall carved around door [door.z - door.width/2, door.z + door.width/2]
  const zMinW = HALL.rearWallZ - 0.7;
  const zMaxW = HALL.screenZ + 0.7;
  const dz0 = door.z - door.width / 2;
  const dz1 = door.z + door.width / 2;
  const lwX = -HALL.halfW - 0.3;

  const segBackLen = Math.max(0.5, dz0 - zMinW);
  const segBack = new THREE.Mesh(new THREE.BoxGeometry(0.6, wallH, segBackLen), M.wall);
  segBack.position.set(lwX, wallH / 2, zMinW + segBackLen / 2);

  const segFrontLen = Math.max(0.5, zMaxW - dz1);
  const segFront = new THREE.Mesh(new THREE.BoxGeometry(0.6, wallH, segFrontLen), M.wall);
  segFront.position.set(lwX, wallH / 2, dz1 + segFrontLen / 2);

  const lintelH = Math.max(0.5, wallH - (door.y + door.height));
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.6, lintelH, door.width), M.wall);
  lintel.position.set(lwX, door.y + door.height + lintelH / 2, door.z);

  const underDoor = door.y > 0.05 ? new THREE.Mesh(new THREE.BoxGeometry(0.6, door.y, door.width), M.riser) : null;
  if (underDoor) underDoor.position.set(lwX, door.y / 2, door.z);

  group.add(segBack, segFront, lintel);
  if (underDoor) group.add(underDoor);

  // ---------------- 3b. Entry Corridor / Vestibule + Open Brass Double Doors + Theatre Header Sign
  const foyerGroup = new THREE.Group();
  foyerGroup.name = 'entranceVestibule';
  const foyerLen = 7.5;
  const foyerW = 3.8;
  const fxCenter = -HALL.halfW - foyerLen / 2 - 0.5;

  // Foyer floor, ceiling, side walls & carpet runner leading through doorway
  const fFloor = new THREE.Mesh(new THREE.BoxGeometry(foyerLen, 0.25, foyerW), M.tread);
  fFloor.position.set(fxCenter, door.y - 0.125, door.z);
  const fCeil = new THREE.Mesh(new THREE.BoxGeometry(foyerLen, 0.25, foyerW), M.wall);
  fCeil.position.set(fxCenter, door.y + door.height + 0.85, door.z);
  for (const sz of [-1, 1]) {
    const fw = new THREE.Mesh(new THREE.BoxGeometry(foyerLen, door.height + 0.9, 0.25), M.wood);
    fw.position.set(fxCenter, door.y + (door.height + 0.9) / 2, door.z + sz * (foyerW / 2));
    const trim = new THREE.Mesh(new THREE.BoxGeometry(foyerLen - 0.6, 0.06, 0.06), M.sconce);
    trim.position.set(fxCenter, door.y + door.height + 0.45, door.z + sz * (foyerW / 2 - 0.16));
    foyerGroup.add(fw, trim);
  }
  // Brass doorframe + open double doors swung inward/outward
  const frameTop = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.16, door.width + 0.24), M.metal);
  frameTop.position.set(-HALL.halfW - 0.3, door.y + door.height + 0.06, door.z);
  foyerGroup.add(frameTop);
  for (const sz of [-1, 1]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.75, door.height, 0.14), M.metal);
    jamb.position.set(-HALL.halfW - 0.3, door.y + door.height / 2, door.z + sz * (door.width / 2 + 0.05));
    // Open acoustic door leaf with brass push bar
    const leafPivot = new THREE.Group();
    leafPivot.position.set(-HALL.halfW - 0.05, door.y, door.z + sz * (door.width / 2 - 0.04));
    leafPivot.rotation.y = sz * -1.28; // swung wide open!
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.08, door.height - 0.06, door.width * 0.48), M.wood);
    leaf.position.set(0, (door.height - 0.06) / 2, -sz * (door.width * 0.24));
    const pushBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, door.width * 0.36), M.metal);
    pushBar.position.set(0, 1.05, -sz * (door.width * 0.24));
    leafPivot.add(leaf, pushBar);
    foyerGroup.add(jamb, leafPivot);
  }

  // Illuminated Theatre Name & Screen Header above entrance doorway (seen on door entry!)
  const headerTex = doorHeaderTexture(HALL.spec.name, profile.badge);
  const headerMat = new THREE.MeshStandardMaterial({
    map: headerTex, emissive: 0xffffff, emissiveMap: headerTex, emissiveIntensity: 1.25, roughness: 0.3,
  });
  const headerSign = new THREE.Mesh(new THREE.PlaneGeometry(door.width + 0.8, 0.62), headerMat);
  headerSign.rotation.y = -Math.PI / 2; // faces outward down the entry corridor toward the camera!
  headerSign.position.set(-HALL.halfW - 0.66, door.y + door.height + 0.42, door.z);
  foyerGroup.add(headerSign);

  // Warm corridor light
  const foyerLight = new THREE.PointLight(0xffcb8a, 14, 12, 1.6);
  foyerLight.position.set(-HALL.halfW - 2.8, door.y + door.height + 0.2, door.z);
  foyerGroup.add(foyerLight, fFloor, fCeil);
  group.add(foyerGroup);

  // ---------------- 4. Acoustic Wall Columns, Sconces, Surround Speakers & EXIT Signs
  const exTex = exitSignTexture();
  const exMat = new THREE.MeshStandardMaterial({ map: exTex, emissive: 0xffffff, emissiveMap: exTex, emissiveIntensity: 1.2 });

  for (const sx of [-1, 1]) {
    const nBays = 7;
    for (let b = 0; b < nBays; b++) {
      const bz = HALL.rearWallZ + 1.8 + (b / (nBays - 1)) * (totalZLen - 4.4);
      // Skip column colliding with left entrance doorway
      if (sx < 0 && Math.abs(bz - door.z) < door.width * 0.75) continue;

      const colPanel = new THREE.Mesh(new THREE.BoxGeometry(0.24, wallH - 1.2, 1.35), M.wood);
      colPanel.position.set(sx * (HALL.halfW - 0.08), wallH / 2, bz);
      colPanel.castShadow = true; colPanel.receiveShadow = true;
      group.add(colPanel);

      const sc = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.6, 0.14), M.sconce);
      sc.position.set(sx * (HALL.halfW - 0.22), 3.4 + (nBays - 1 - b) * 0.55, bz);
      group.add(sc);

      if (b >= 1 && b <= 5) {
        const spk = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.52, 0.36), M.speaker);
        spk.position.set(sx * (HALL.halfW - 0.24), 5.6 + (nBays - 1 - b) * 0.45, bz + 0.9);
        spk.rotation.z = sx * 0.22;
        group.add(spk);
      }
    }

    const exitFront = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.4, 0.8), exMat);
    exitFront.position.set(sx * (HALL.halfW - 0.1), 2.8, HALL.screenZ - 2.6);
    group.add(exitFront);
  }

  // Rear auditorium wall carved around recessed 4K RGB Laser Projection Booth Window
  const boothFloorY = Math.max(1.8, Math.min(HALL.boothY - 0.55, wallH - 2.35));
  const boothWinH = Math.min(2.0, Math.max(1.25, wallH - boothFloorY - 0.4));
  const boothWinW = Math.min(Math.max(4.6, HALL.booth.x1 - HALL.booth.x0 + 1.0), HALL.halfW * 1.1);
  const boothCenterX = (HALL.booth.x0 + HALL.booth.x1) / 2;

  const rearLower = new THREE.Mesh(new THREE.BoxGeometry(HALL.halfW * 2 + 0.6, boothFloorY, 0.5), M.wall);
  rearLower.position.set(0, boothFloorY / 2, HALL.rearWallZ);
  rearLower.receiveShadow = true;
  group.add(rearLower);

  const leftPilW = Math.max(0.8, (HALL.halfW + 0.3) + (boothCenterX - boothWinW / 2));
  const leftPil = new THREE.Mesh(new THREE.BoxGeometry(leftPilW, wallH - boothFloorY, 0.5), M.wall);
  leftPil.position.set(-HALL.halfW - 0.3 + leftPilW / 2, boothFloorY + (wallH - boothFloorY) / 2, HALL.rearWallZ);
  const rightPilW = Math.max(0.8, (HALL.halfW + 0.3) - (boothCenterX + boothWinW / 2));
  const rightPil = new THREE.Mesh(new THREE.BoxGeometry(rightPilW, wallH - boothFloorY, 0.5), M.wall);
  rightPil.position.set(HALL.halfW + 0.3 - rightPilW / 2, boothFloorY + (wallH - boothFloorY) / 2, HALL.rearWallZ);
  group.add(leftPil, rightPil);

  const rearHeaderH = Math.max(0.35, wallH - (boothFloorY + boothWinH));
  const rearHeader = new THREE.Mesh(new THREE.BoxGeometry(boothWinW, rearHeaderH, 0.5), M.wall);
  rearHeader.position.set(boothCenterX, wallH - rearHeaderH / 2, HALL.rearWallZ);
  group.add(rearHeader);

  for (const sx of [-1, 1]) {
    const rPanW = Math.max(1.0, HALL.halfW - boothWinW / 2 - 1.0);
    const rPanel = new THREE.Mesh(new THREE.BoxGeometry(rPanW, boothFloorY * 0.62, 0.14), M.wood);
    rPanel.position.set(sx * (HALL.halfW - rPanW / 2 - 0.3), boothFloorY * 0.48, HALL.rearWallZ + 0.28);
    group.add(rPanel);
  }

  // ---------------- 5. Recessed Cinema Projection Booth, 3D Laser Projector & Volumetric Beam
  const boothDepth = 3.2;
  const boothInnerH = Math.max(2.2, boothWinH + 0.6);
  const boothMidZ = HALL.rearWallZ - boothDepth / 2 - 0.2;
  const bFloor = new THREE.Mesh(new THREE.BoxGeometry(boothWinW + 1.2, 0.2, boothDepth), M.riser);
  bFloor.position.set(boothCenterX, boothFloorY - 0.1, boothMidZ);
  const bCeil = new THREE.Mesh(new THREE.BoxGeometry(boothWinW + 1.2, 0.2, boothDepth), M.wall);
  bCeil.position.set(boothCenterX, boothFloorY + boothInnerH, boothMidZ);
  const bBack = new THREE.Mesh(new THREE.BoxGeometry(boothWinW + 1.2, boothInnerH + 0.2, 0.2), M.wall);
  bBack.position.set(boothCenterX, boothFloorY + boothInnerH / 2, HALL.rearWallZ - boothDepth - 0.2);
  for (const sx of [-1, 1]) {
    const bSide = new THREE.Mesh(new THREE.BoxGeometry(0.2, boothInnerH + 0.2, boothDepth), M.wall);
    bSide.position.set(boothCenterX + sx * (boothWinW / 2 + 0.5), boothFloorY + boothInnerH / 2, boothMidZ);
    group.add(bSide);
  }
  group.add(bFloor, bCeil, bBack);

  // Dark metallic port frame + angled projection port glass (prevents glare)
  const portFrameTop = new THREE.Mesh(new THREE.BoxGeometry(boothWinW + 0.24, 0.12, 0.58), M.darkMetal);
  portFrameTop.position.set(boothCenterX, boothFloorY + boothWinH, HALL.rearWallZ);
  const portFrameBot = new THREE.Mesh(new THREE.BoxGeometry(boothWinW + 0.24, 0.12, 0.58), M.darkMetal);
  portFrameBot.position.set(boothCenterX, boothFloorY, HALL.rearWallZ);
  group.add(portFrameTop, portFrameBot);

  const boothWin = new THREE.Mesh(new THREE.PlaneGeometry(boothWinW, boothWinH - 0.08), M.glass);
  boothWin.position.set(boothCenterX, boothFloorY + boothWinH / 2, HALL.rearWallZ + 0.16);
  boothWin.rotation.x = 0.08; // authentic downward canted booth glass
  group.add(boothWin);

  // Media server & Dolby Atmos processor rack inside booth
  const rack = new THREE.Mesh(new THREE.BoxGeometry(0.68, Math.min(1.65, boothInnerH * 0.72), 0.75), M.darkMetal);
  rack.position.set(boothCenterX - boothWinW * 0.34, boothFloorY + Math.min(1.65, boothInnerH * 0.72) / 2, HALL.rearWallZ - 1.25);
  group.add(rack);
  const rackLed = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.04), M.teal);
  rackLed.position.set(rack.position.x, rack.position.y + 0.42, rack.position.z + 0.39);
  const boothGlow = new THREE.PointLight(0x4c78ff, 4.5, 7, 1.8);
  boothGlow.position.set(boothCenterX, boothFloorY + boothInnerH - 0.35, HALL.rearWallZ - 1.1);
  group.add(rackLed, boothGlow);

  // 3D Dual-Laser 4K Digital Cinema Projector assembly aimed straight toward screen center
  const projGroup = new THREE.Group();
  projGroup.name = 'cinemaProjector';
  const pedH = Math.max(0.55, boothWinH * 0.42);
  const pedBase = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 1.1), M.darkMetal);
  pedBase.position.set(0, 0.04, 0);
  const pedCol = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, pedH, 16), M.darkMetal);
  pedCol.position.set(0, pedH / 2 + 0.04, 0);
  projGroup.add(pedBase, pedCol);

  const projPivot = new THREE.Group();
  projPivot.position.set(0, pedH + 0.16, 0.05);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.56, 1.48), M.darkMetal);
  const topCap = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.08, 1.32), M.speaker);
  topCap.position.set(0, 0.31, -0.02);
  const accentStrip = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.04, 0.9), M.teal);
  accentStrip.position.set(0, 0.14, 0.05);
  const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.23, 0.24, 20).rotateX(Math.PI / 2), M.darkMetal);
  turret.position.set(0, 0.02, 0.84);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.165, 0.32, 20).rotateX(Math.PI / 2), M.speaker);
  barrel.position.set(0, 0.02, 1.04);
  const lensMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xaad8ff, emissiveIntensity: 8.5 });
  const lensGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.04, 20).rotateX(Math.PI / 2), lensMat);
  lensGlass.position.set(0, 0.02, 1.21);
  projPivot.add(body, topCap, accentStrip, turret, barrel, lensGlass);

  const projPos = new THREE.Vector3(boothCenterX, boothFloorY, HALL.rearWallZ - 1.15);
  projGroup.position.copy(projPos);
  const lensOriginEst = new THREE.Vector3(boothCenterX, boothFloorY + pedH + 0.18, HALL.rearWallZ - 0.1);
  const beamTarget = new THREE.Vector3(0, HALL.screenCenterY, HALL.screenZ - 0.3);
  const aimPitch = Math.atan2(beamTarget.y - lensOriginEst.y, beamTarget.z - lensOriginEst.z);
  projPivot.rotation.x = -aimPitch;
  projGroup.add(projPivot);
  group.add(projGroup);
  projGroup.updateMatrixWorld(true);

  const beamTex = beamTexture();
  const beamMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: beamTex }, uOpacity: { value: 0.14 }, uColor: { value: new THREE.Color(0x88d4ff) } },
    vertexShader: /* glsl */`
      varying vec2 vUv; varying float vFres;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vec3 n = normalize(mat3(modelMatrix) * normal);
        vec3 v = normalize(cameraPosition - wp.xyz);
        vFres = pow(abs(dot(n, v)), 1.5);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D map; uniform float uOpacity; uniform vec3 uColor;
      varying vec2 vUv; varying float vFres;
      void main() {
        float a = texture2D(map, vec2(fract(vUv.x * 2.0), vUv.y)).a;
        gl_FragColor = vec4(uColor * a * uOpacity * vFres, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });

  const beams = new THREE.Group();
  const beamOrigin = new THREE.Vector3();
  lensGlass.getWorldPosition(beamOrigin);
  const beamVec = beamTarget.clone().sub(beamOrigin);
  const beamGeo = new THREE.CylinderGeometry(0.18, HALL.screenHeight * 0.56, beamVec.length(), 24, 1, true);
  beamGeo.translate(0, -beamVec.length() / 2, 0);
  const beamMesh = new THREE.Mesh(beamGeo, beamMat);
  beamMesh.position.copy(beamOrigin);
  beamMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), beamVec.normalize());
  beamMesh.renderOrder = 5;
  beams.add(beamMesh);
  group.add(beams);

  // ---------------- 6. Smooth-Fading Ceiling Canopy (hides cleanly in top-down overview)
  const roofG = new THREE.Group();
  roofG.name = 'roofInner';

  const ceilMat = M.wall.clone(); ceilMat.transparent = true;
  const ribMat = M.darkMetal.clone(); ribMat.transparent = true;
  const ceilSlab = new THREE.Mesh(new THREE.BoxGeometry(HALL.halfW * 2 + 0.8, 0.35, totalZLen + 1.0), ceilMat);
  ceilSlab.position.set(0, HALL.ceilingY + 0.15, midZ);
  roofG.add(ceilSlab);

  const lampMs = [], housingMs = [], atmosMs = [];
  const nRibs = 6;
  const ribGeo = new THREE.BoxGeometry(HALL.halfW * 2 - 0.6, 0.45, 0.36);
  const glowMat = new THREE.SpriteMaterial({
    map: glowTexture(), color: 0xffdfb0, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const glows = new THREE.Group();

  for (let i = 0; i < nRibs; i++) {
    const rz = HALL.rearWallZ + 1.5 + (i / (nRibs - 1)) * (totalZLen - 3.5);
    const rib = new THREE.Mesh(ribGeo, ribMat);
    rib.position.set(0, HALL.ceilingY - 0.22, rz);
    roofG.add(rib);

    for (const x of [-6.0, -2.0, 2.0, 6.0]) {
      if (Math.abs(x) > HALL.halfW - 1.2) continue;
      lampMs.push(new THREE.Matrix4().makeTranslation(x, HALL.ceilingY - 0.42, rz));
      housingMs.push(new THREE.Matrix4().makeTranslation(x, HALL.ceilingY - 0.36, rz));
      if (i % 2 === 0) {
        const sp = new THREE.Sprite(glowMat);
        sp.position.set(x, HALL.ceilingY - 0.55, rz);
        sp.scale.setScalar(2.4);
        glows.add(sp);
      }
    }
    if (i >= 1 && i <= 4) {
      for (const ax of [-3.6, 3.6]) atmosMs.push(new THREE.Matrix4().makeTranslation(ax, HALL.ceilingY - 0.38, rz + 0.7));
    }
  }
  const lampCeilMat = M.lamp.clone(); lampCeilMat.transparent = true;
  const housingCeilMat = M.lampHousing.clone(); housingCeilMat.transparent = true;
  const spkCeilMat = M.speaker.clone(); spkCeilMat.transparent = true;

  const lamps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 14), lampCeilMat, lampMs.length);
  lampMs.forEach((m, i) => lamps.setMatrixAt(i, m));
  const housings = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.19, 0.19, 0.14, 14), housingCeilMat, housingMs.length);
  housingMs.forEach((m, i) => housings.setMatrixAt(i, m));
  const atmos = new THREE.InstancedMesh(new THREE.BoxGeometry(0.45, 0.28, 0.55), spkCeilMat, atmosMs.length);
  atmosMs.forEach((m, i) => atmos.setMatrixAt(i, m));
  roofG.add(lamps, housings, atmos, glows);
  group.add(roofG);

  const ceilingMats = [ceilMat, ribMat, lampCeilMat, housingCeilMat, spkCeilMat];
  function setCeilingFade(a) {
    roofG.visible = a > 0.02;
    foyerGroup.visible = a > 0.06;
    for (const mt of ceilingMats) {
      mt.opacity = a;
      mt.depthWrite = a > 0.95;
    }
    glowMat.opacity = 0.4 * a;
  }

  const ledMaterials = [M.ribbon, M.stepGlow, M.teal, M.sconce, M.lamp, headerMat];

  return {
    group,
    materials: M,
    ledMaterials,
    roof: roofG,
    setCeilingFade,
    beams,
    beamMat,
    lensMat,
    ribbonTex,
  };
}
