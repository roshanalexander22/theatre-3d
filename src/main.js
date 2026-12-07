import './styles.css';
import * as THREE from 'three';

import { CONFIG, MAX_TICKETS, money } from './config.js';
import { THEATRES, SHOWTIMES, MOVIES, parseBookMyShowPayload } from './world/theatres.js';
import { buildTheatreLayout } from './world/layout.js';
import { setAnisotropy } from './world/textures.js';
import { buildAuditorium } from './world/auditorium.js';
import { buildScreen } from './world/screen.js';
import { buildAudience } from './world/audience.js';
import { buildVip } from './world/vip.js';
import { buildLights, MoodController, captureEnvironment } from './world/lighting.js';
import { createPost } from './core/post.js';
import { CameraRig } from './core/camera.js';
import { createHud, tips } from './ui/hud.js';
import { createTicket } from './ui/ticket.js';
import { createBlueprint } from './ui/blueprint.js';

const $ = (s) => document.querySelector(s);
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
const clamp = THREE.MathUtils.clamp;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const hud = createHud();
const ticket = createTicket($('#ticketWrap'));
const progress = async (p, label) => { hud.loader(p, label); await nextFrame(); };

function disposeMaterialTextures(m) {
  for (const key of ['map', 'emissiveMap', 'alphaMap', 'roughnessMap', 'metalnessMap', 'normalMap']) {
    if (m[key] && typeof m[key].dispose === 'function') m[key].dispose();
  }
}

function disposeHierarchy(root) {
  if (!root) return;
  root.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        disposeMaterialTextures(m);
        m.dispose();
      }
    }
  });
}

function inPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

async function boot() {
  await progress(0.06, 'Loading cinema typography');
  try {
    await Promise.all([
      document.fonts.load('600 32px "Inter Variable"'),
      document.fonts.load('800 32px "Inter Variable"'),
      document.fonts.load('italic 900 64px "Archivo Variable"'),
      document.fonts.load('900 64px "Archivo Variable"'),
    ]);
  } catch (e) { /* fall back silently */ }

  // ---------------------------------------------------------------- renderer
  const canvas = $('#gl');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: false, depth: true, powerPreference: 'high-performance' });
  const maxDpr = Math.min(window.devicePixelRatio || 1, 1.5);
  let dpr = maxDpr;
  renderer.setPixelRatio(dpr);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  setAnisotropy(Math.min(16, renderer.capabilities.getMaxAnisotropy()));

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x06070d);
  scene.fog = new THREE.FogExp2(0x080a12, 0.003);
  const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.08, 400);

  // URL parameter deep-linking support for enterprise embeds (?venue=imax&movie=odyssey&showtime=1000)
  const params = new URLSearchParams(window.location.search);
  const initVenueId = params.get('venue');
  const initShowtime = params.get('showtime');
  const initMovie = params.get('movie');

  let curSpec = (initVenueId && THEATRES[initVenueId]) ? THEATRES[initVenueId] : THEATRES.vanitha;
  let curShowtimeId = (initShowtime && SHOWTIMES.some((s) => s.id === initShowtime)) ? initShowtime : '1900';
  let curMovie = (initMovie && MOVIES[initMovie]) ? MOVIES[initMovie] : (MOVIES[curSpec.movieId || 'mayan'] || MOVIES.mayan);

  const initSt = SHOWTIMES.find((s) => s.id === curShowtimeId) || SHOWTIMES[3];
  const initMode = curSpec.id === 'vanitha' ? initSt.mode : 'exact';

  await progress(0.22, 'Compiling 2D seat layout');
  let layout = buildTheatreLayout(curSpec, initMode);

  await progress(0.38, 'Building cinema hall & entry doors');
  let auditorium = buildAuditorium(layout);
  scene.add(auditorium.group);

  await progress(0.54, 'Rigging laser movie screen');
  let screen = buildScreen(layout.HALL, curMovie);
  scene.add(screen.group);

  await progress(0.70, 'Seating animated audience');
  let audience = buildAudience(layout);
  scene.add(audience.group);

  await progress(0.82, 'Dressing Royal Skybox');
  let vip = buildVip(layout.HALL);
  scene.add(vip.group);

  await progress(0.88, 'Switching on house lights');
  const lights = buildLights(scene);
  lights.updateShadowBounds(layout.HALL);
  const post = createPost(renderer, scene, camera);

  function collectLedMats() {
    const arr = [...auditorium.ledMaterials];
    for (const m of arr) m.userData.baseEI = m.emissiveIntensity;
    return arr;
  }

  const mood = new MoodController(lights, scene, {
    ledMaterials: collectLedMats(),
    post,
    beamMat: auditorium.beamMat,
    beams: auditorium.beams,
    screen,
    vip,
  });

  // Image-based reflections captured from inside the cinema hall
  await progress(0.92, 'Capturing hall reflections');
  mood.cur = { ...mood.cur, sun: 1.6, rim: 0.6, hemi: 0.65, env: 0.9, screenBounce: 0.9 };
  mood.apply();
  renderer.shadowMap.needsUpdate = true;
  captureEnvironment(renderer, scene, new THREE.Vector3(0, 5.5, 0));
  mood.cur = { ...mood.target };
  mood.apply();

  // ---------------------------------------------------------------- camera + state
  const rig = new CameraRig(camera, layout.HALL);
  const urlQty = Math.min(MAX_TICKETS, Math.max(1, parseInt(params.get('tickets') || '1', 10) || 1));
  const state = {
    step: 'boot',
    zone: null,
    block: null,
    seat: null,
    seats: [],
    chair: null,
    chairs: [],
    targetQty: urlQty,
    hoverZone: null,
    hoverBlock: null,
    hoverSeat: null,
    hoverChair: null,
    catOn: 0,
    hoverAmt: 0,
    ceilA: 1,
    tip: null,
    bookingSource: null,
  };

  function sortSeats(list) {
    const rOrder = new Map(layout.ROWS.map((r, idx) => [r.row, idx]));
    return [...list].sort((a, b) => (rOrder.get(a.row) ?? 0) - (rOrder.get(b.row) ?? 0) || a.col - b.col);
  }

  function formatSeatSummary(list) {
    if (!list.length) return 'Pick seats';
    const sorted = sortSeats(list);
    if (sorted.length <= 4) return sorted.map((s) => `${s.row}${s.num}`).join(', ');
    return `${sorted.slice(0, 3).map((s) => `${s.row}${s.num}`).join(', ')} +${sorted.length - 3}`;
  }

  function seatTotalPrice(list) {
    return list.reduce((sum, s) => sum + (s.price || 0), 0);
  }

  function syncSeatSelectionUi() {
    const arr = audience.uniforms.uSelSeats.value;
    for (let i = 0; i < MAX_TICKETS; i++) {
      arr[i] = i < state.seats.length ? state.seats[i].i : -1;
    }
    state.seat = state.seats[0] || null;
    blueprint.highlightSelected(state.seats);
    hud.setTicketQty(state.targetQty, state.seats.length, setTargetQty);
  }

  function setTargetQty(q) {
    state.targetQty = Math.min(MAX_TICKETS, Math.max(1, q));
    if (state.seats.length > state.targetQty) {
      state.seats = state.seats.slice(0, state.targetQty);
      syncSeatSelectionUi();
      refreshStepSelectionUi();
    } else {
      hud.setTicketQty(state.targetQty, state.seats.length, setTargetQty);
    }
  }

  function pickContiguousRowSeats(anchor, desiredCount) {
    const rowObj = layout.ROWS.find((r) => r.row === anchor.row);
    if (!rowObj || !rowObj.seats) return [anchor];
    const rowSeats = [...rowObj.seats].sort((a, b) => a.col - b.col);
    const idx = rowSeats.findIndex((x) => x.i === anchor.i);
    if (idx < 0) return [anchor];
    const picked = [anchor];
    let r = idx + 1, l = idx - 1;
    let lastRight = anchor.col, lastLeft = anchor.col;
    while (picked.length < desiredCount) {
      let moved = false;
      if (r < rowSeats.length && rowSeats[r].free && rowSeats[r].col - lastRight === 1) {
        picked.push(rowSeats[r]);
        lastRight = rowSeats[r].col;
        r++;
        moved = true;
      }
      if (picked.length < desiredCount && l >= 0 && rowSeats[l].free && lastLeft - rowSeats[l].col === 1) {
        picked.unshift(rowSeats[l]);
        lastLeft = rowSeats[l].col;
        l--;
        moved = true;
      }
      if (!moved) break;
    }
    return picked;
  }

  function refreshStepSelectionUi() {
    if (state.step === 'block' && state.block) {
      const n = state.seats.length;
      if (n > 0) {
        const total = seatTotalPrice(state.seats);
        hud.pill(true, `${n} of ${MAX_TICKETS} selected · ${money(total)}`, formatSeatSummary(state.seats), true, { count: n, aboveActions: true });
        hud.actions([
          { label: 'Clear', kind: 'ghost', onClick: () => { state.seats = []; syncSeatSelectionUi(); refreshStepSelectionUi(); } },
          { label: `Preview Screen (${n})`, kind: 'gold', onClick: () => goSeat(state.seats) },
        ]);
        hud.hint(n >= MAX_TICKETS ? `Maximum ${MAX_TICKETS} tickets reached · click a selected seat to deselect` : 'Click more green seats (up to 10) or preview screen view');
      } else {
        hud.pill(true, `Select up to ${MAX_TICKETS} seats`, state.targetQty > 1 ? `Click a seat for ${state.targetQty} tickets` : 'Pick an available green seat', false, { count: state.targetQty, aboveActions: false });
        hud.actions(null);
        hud.hint(mouse.touch ? 'Tap green seats (max 10)' : 'Green seats are available · click seats to add up to 10 tickets');
      }
    } else if (state.step === 'vip') {
      const n = state.chairs.length;
      if (n > 0) {
        const total = seatTotalPrice(state.chairs);
        hud.pill(true, `VIP Skybox · ${money(total)}`, formatSeatSummary(state.chairs), true, { count: n, aboveActions: true });
        hud.actions([
          { label: 'Clear', kind: 'ghost', onClick: () => { state.chairs = []; state.chair = null; vip.chairs.forEach((o) => vip.setChair(o, { sel: false })); refreshStepSelectionUi(); } },
          { label: `Preview Screen (${n})`, kind: 'gold', onClick: () => goVipSeat(state.chairs) },
        ]);
      } else {
        hud.pill(true, 'Your VIP recliner', 'Pick an orange recliner', false, { count: 1, aboveActions: false });
        hud.actions(null);
      }
    }
  }

  // ---------------------------------------------------------------- 2D Seat Chart Sync + Venue/Showtime Handlers
  const blueprint = createBlueprint({
    onSelectSeat(s) {
      if (!s) return;
      if (!s.free) {
        setTip('seat', s);
        placeTip();
        hud.tip.shake();
        return;
      }
      toggleSeatSelection(s);
      if (state.step === 'seat' && state.seats.length) {
        ticket.show(seatTicket(state.seats), { docked: true });
      } else if (state.step !== 'block' && state.seats.length) {
        state.zone = layout.ZONES[s.zone];
        state.block = layout.BLOCKS[s.block];
        goSeat(state.seats);
      }
    },
    onHoverSeat(s) {
      if (state.step === 'seat' || state.step === 'vipSeat' || state.step === 'booked') return;
      const U = audience.uniforms;
      if (!s) {
        U.uHoverSeat.value = -1;
        setTip(null);
        return;
      }
      U.uHoverSeat.value = s.i;
      setTip('seat', s);
      placeTip();
    },
  });

  function switchShowtime(id) {
    curShowtimeId = id;
    const st = SHOWTIMES.find((s) => s.id === id) || SHOWTIMES[3];
    rebuildTheatre(curSpec, curSpec.id === 'vanitha' ? st.mode : 'exact');
  }

  function switchMovie(movieId) {
    if (!MOVIES[movieId]) return;
    curMovie = MOVIES[movieId];
    screen.setMovie(curMovie);
    syncHudMeta();
    if (state.step === 'seat' && state.seats.length) ticket.show(seatTicket(state.seats), { docked: true });
    else if (state.step === 'vipSeat' && state.chairs.length) ticket.show(vipTicket(state.chairs), { docked: true });
  }

  function switchTheatre(theatreId) {
    if (!THEATRES[theatreId]) return;
    curSpec = THEATRES[theatreId];
    if (curSpec.movieId && MOVIES[curSpec.movieId]) curMovie = MOVIES[curSpec.movieId];
    const st = SHOWTIMES.find((s) => s.id === curShowtimeId) || SHOWTIMES[3];
    rebuildTheatre(curSpec, curSpec.id === 'vanitha' ? st.mode : 'exact');
  }

  function syncHudMeta() {
    const stObj = SHOWTIMES.find((s) => s.id === curShowtimeId) || SHOWTIMES[3];
    hud.setDoorTitle({ spec: { ...curSpec, profile: layout.HALL.profile }, movie: curMovie, showtime: stObj });
    hud.setTicketQty(state.targetQty, state.seats.length, setTargetQty);
    hud.setCinemaMeta({
      spec: curSpec,
      profile: layout.HALL.profile,
      movie: curMovie,
      activeShowtimeId: curShowtimeId,
      onSelectShowtime: switchShowtime,
      onSelectMovie: switchMovie,
      onSelectTheatre: switchTheatre,
    });
    hud.setLegendTiers(layout.TIERS);
    blueprint.renderLayout(layout, state.seats);
  }
  syncHudMeta();

  $('#toggle2d').addEventListener('click', (e) => {
    e.stopPropagation();
    hud.closePopovers();
    blueprint.toggle();
  });

  function rebuildTheatre(newSpec, showtimeMode = 'exact') {
    const wasInside = state.step !== 'zones';
    ticket.hide({ glitch: false });
    hud.actions(null);

    scene.remove(auditorium.group); disposeHierarchy(auditorium.group);
    scene.remove(screen.group); disposeHierarchy(screen.group);
    scene.remove(audience.group); disposeHierarchy(audience.group);
    scene.remove(vip.group); disposeHierarchy(vip.group);

    curSpec = newSpec;
    layout = buildTheatreLayout(newSpec, showtimeMode);
    auditorium = buildAuditorium(layout);
    screen = buildScreen(layout.HALL, curMovie);
    audience = buildAudience(layout);
    vip = buildVip(layout.HALL);

    scene.add(auditorium.group, screen.group, audience.group, vip.group);

    lights.updateShadowBounds(layout.HALL);
    mood.x.ledMaterials = collectLedMats();
    mood.x.beamMat = auditorium.beamMat;
    mood.x.beams = auditorium.beams;
    mood.x.screen = screen;
    mood.x.vip = vip;
    mood.apply();

    rig.setHall(layout.HALL);
    renderer.shadowMap.needsUpdate = true;

    state.zone = state.block = state.seat = state.chair = null;
    state.seats = [];
    state.chairs = [];
    state.hoverZone = state.hoverBlock = state.hoverSeat = state.hoverChair = null;
    syncHudMeta();

    if (wasInside) {
      goOverview();
    } else {
      hud.step('STEP 1 OF 3', 'Choose a section');
      hud.legend(true);
    }
    if (window.__theatre) Object.assign(window.__theatre, { layout, auditorium, screen, audience, vip });
  }

  // ---------------------------------------------------------------- helpers & picking
  const v3 = new THREE.Vector3();
  const viewRect = { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
  const toScreen = (p, out = {}) => {
    v3.copy(p).project(camera);
    out.x = viewRect.left + (v3.x * 0.5 + 0.5) * viewRect.width;
    out.y = viewRect.top + (-v3.y * 0.5 + 0.5) * viewRect.height;
    out.z = v3.z;
    out.ok = v3.z < 1 && v3.z > -1;
    return out;
  };
  const mouse = { x: 0, y: 0, nx: 0, ny: 0, inside: false, dirty: false, touch: false };
  function setMouseFromEvent(e) {
    const r = canvas.getBoundingClientRect();
    viewRect.left = r.left; viewRect.top = r.top;
    viewRect.width = r.width || window.innerWidth;
    viewRect.height = r.height || window.innerHeight;
    mouse.touch = e.pointerType === 'touch';
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.nx = ((e.clientX - viewRect.left) / viewRect.width) * 2 - 1;
    mouse.ny = -((e.clientY - viewRect.top) / viewRect.height) * 2 + 1;
  }
  const raycaster = new THREE.Raycaster();
  function rayFromMouse() {
    raycaster.setFromCamera(new THREE.Vector2(mouse.nx, mouse.ny), camera);
    return raycaster.ray;
  }

  function setTip(kind, obj) {
    state.tip = kind ? { kind, obj } : null;
    if (!kind) hud.tip.hide();
  }

  const scr = {};
  function seatOfRayHit(h) {
    if (!h) return null;
    if (h.object === audience.seatsMesh || h.object === audience.seatProxyMesh) return layout.SEATS[h.instanceId] || null;
    if (h.object === audience.viewersMesh) return audience.viewers[h.instanceId] || null;
    return null;
  }

  function raycastAudienceHits() {
    rayFromMouse();
    const targets = [audience.seatsMesh];
    if (audience.viewersMesh) targets.push(audience.viewersMesh);
    return raycaster.intersectObjects(targets, false);
  }

  function raycastProxyHits() {
    if (!audience.seatProxyMesh) return [];
    rayFromMouse();
    return raycaster.intersectObjects([audience.seatProxyMesh], false);
  }

  const boxTmp = new THREE.Box3();
  const hitPtTmp = new THREE.Vector3();
  function rayStripPick(items, padX = 0.1, padZ = 0.1) {
    const ray = rayFromMouse();
    let best = null, bd = Infinity;
    for (const item of items) {
      const strips = item.rowStrips || (item.bounds ? [item.bounds] : null);
      if (!strips) continue;
      for (const b of strips) {
        boxTmp.min.set(b.minX - padX, b.minY - 0.04, b.minZ - padZ);
        boxTmp.max.set(b.maxX + padX, b.maxY + 0.08, b.maxZ + padZ);
        const hit = ray.intersectBox(boxTmp, hitPtTmp);
        if (hit) {
          const d = hit.distanceTo(camera.position);
          if (d < bd) { bd = d; best = item; }
        }
      }
    }
    return best;
  }

  function pickNearestSeatInList(seatsList, maxPx = 40, preferBlock = -1) {
    let best = null, bestScore = Infinity;
    const p = new THREE.Vector3();
    for (const s of seatsList) {
      toScreen(p.set(s.x, s.y + 0.58, s.z), scr);
      if (!scr.ok) continue;
      const d = Math.hypot(scr.x - mouse.x, scr.y - mouse.y);
      if (d < maxPx) {
        // Prefer front-most depth and active block if two seats sit nearly on the same ray
        const blockBias = preferBlock >= 0 && s.block !== preferBlock ? 12 : 0;
        const score = d + Math.max(0, scr.z) * 18 + blockBias;
        if (score < bestScore) { bestScore = score; best = s; }
      }
    }
    return best;
  }

  function pickPolyMatch(items) {
    let best = null, bz = Infinity;
    for (const item of items) {
      if (!item.poly3D) continue;
      const poly = [];
      let zs = 0, ok = true;
      for (const pt of item.poly3D) {
        toScreen(pt, scr);
        if (!scr.ok) { ok = false; break; }
        poly.push([scr.x, scr.y]);
        zs += scr.z;
      }
      if (!ok) continue;
      if (inPoly(mouse.x, mouse.y, poly) && zs < bz) { bz = zs; best = item; }
    }
    return best;
  }

  function pickZone() {
    const hits = raycastAudienceHits();
    const sHit = seatOfRayHit(hits[0]);
    if (sHit) return layout.ZONES[sHit.zone];
    const pHits = raycastProxyHits();
    const pHit = seatOfRayHit(pHits[0]);
    if (pHit) return layout.ZONES[pHit.zone];
    const stripHit = rayStripPick(layout.ZONES, 0.25, 0.22);
    if (stripHit) return stripHit;
    const s = pickNearestSeatInList(layout.SEATS, 36);
    if (s) return layout.ZONES[s.zone];
    return pickPolyMatch(layout.ZONES);
  }

  function pickBlock() {
    const z = state.zone;
    if (!z) return null;
    const hits = raycastAudienceHits();
    for (const h of hits) {
      const s = seatOfRayHit(h);
      if (s && s.zone === z.idx) return layout.BLOCKS[s.block];
    }
    const pHits = raycastProxyHits();
    for (const h of pHits) {
      const s = seatOfRayHit(h);
      if (s && s.zone === z.idx) return layout.BLOCKS[s.block];
    }
    const stripHit = rayStripPick(z.blocks, 0.06, 0.02);
    if (stripHit) return stripHit;
    const list = z.blocks.flatMap((b) => layout.SEATS.slice(b.start, b.start + b.count));
    const s = pickNearestSeatInList(list, 28);
    if (s) return layout.BLOCKS[s.block];
    return pickPolyMatch(z.blocks);
  }

  function pickSeatAt() {
    const b = state.block;
    if (!b) return null;
    // 1. Exact 3D raycast against every visible chair & seated viewer from ANY angle
    const hits = raycastAudienceHits();
    const sHit = seatOfRayHit(hits[0]);
    if (sHit) return sHit;

    // 2. Per-seat volumetric 3D proxy catches narrow gaps inside armrests/cushions cleanly
    const pHits = raycastProxyHits();
    if (pHits.length) {
      for (const h of pHits) {
        const ps = seatOfRayHit(h);
        if (ps && ps.block === b.idx && h.distance - pHits[0].distance < 0.25) return ps;
      }
      const p0 = seatOfRayHit(pHits[0]);
      if (p0) return p0;
    }

    // 3. Tight screen-space fallback for perimeter pixel edges
    const activeList = layout.SEATS.slice(b.start, b.start + b.count);
    const sActive = pickNearestSeatInList(activeList, 18, b.idx);
    if (sActive) return sActive;
    return pickNearestSeatInList(layout.SEATS, 14, b.idx);
  }

  function pickChairAt() {
    rayFromMouse();
    const hits = raycaster.intersectObjects(vip.chairs.map((c) => c.group), true);
    for (const h of hits) {
      let obj = h.object;
      while (obj) {
        if (obj.userData?.chair) return obj.userData.chair;
        obj = obj.parent;
      }
    }
    let best = null, bd = Infinity;
    for (const c of vip.chairs) {
      boxTmp.setFromObject(c.group).expandByScalar(0.1);
      const hit = raycaster.ray.intersectBox(boxTmp, hitPtTmp);
      if (hit) {
        const d = hit.distanceTo(camera.position);
        if (d < bd) { bd = d; best = c; }
      }
    }
    return best;
  }

  // ---------------------------------------------------------------- navigation
  function goOverview({ arrived = false } = {}) {
    const U = audience.uniforms;
    state.step = 'zones';
    state.zone = state.block = null;
    state.catOn = 0;
    U.uCatStand.value = -1; U.uHoverStand.value = -1;
    U.uActiveBlock.value = -1; U.uHoverSeat.value = -1;
    U.uHoverBlock.value = -1; U.uSelBlock.value = -1;
    syncSeatSelectionUi();
    setTip(null);
    hud.pill(false); hud.actions(null); hud.back(false);
    const arrive = () => {
      hud.bar(true);
      hud.step('STEP 1 OF 3', 'Choose a section');
      hud.legend(true);
      hud.hint(mouse.touch ? 'Tap a section to zoom in' : 'Hover a section · click to zoom in');
      mood.set('overview');
    };
    if (arrived) {
      arrive();
    } else {
      hud.step('', ''); hud.legend(false);
      mood.set('overview');
      rig.toOverview(arrive);
    }
  }

  function goZone(z) {
    const U = audience.uniforms;
    state.step = 'zone';
    state.zone = z; state.block = null;
    U.uHoverStand.value = z.idx;
    U.uCatStand.value = z.idx;
    U.uActiveBlock.value = -1; U.uHoverSeat.value = -1; U.uSelBlock.value = -1;
    syncSeatSelectionUi();
    setTip(null);
    hud.step('', ''); hud.hint(''); hud.pill(false); hud.actions(null);
    hud.back(true, () => goOverview());
    mood.set('zone', 1.6);
    state.catOn = 0;
    rig.toZone(z, () => {
      state.catOn = 1;
      hud.step('STEP 2 OF 3', `${z.name} · ${money(z.price)}`);
      hud.legend(true);
      hud.hint(mouse.touch ? 'Tap a seating wing' : 'Hover a seating wing · click to pick your seat');
    });
  }

  function goBlock(b) {
    const U = audience.uniforms;
    state.step = 'block';
    state.block = b;
    state.zone = layout.ZONES[b.zone];
    state.catOn = 0;
    U.uSelBlock.value = -1; U.uHoverBlock.value = -1; U.uHoverSeat.value = -1;
    U.uHoverStand.value = -1; U.uCatStand.value = -1;
    U.uActiveBlock.value = b.idx;
    syncSeatSelectionUi();
    setTip(null);
    hud.legend(false); hud.hint(''); hud.actions(null); hud.step('', '');
    hud.back(true, () => goZone(state.zone));
    mood.set('block', 1.6);
    rig.toBlock(b, () => {
      hud.step('STEP 3 OF 3', `${b.shortId} · up to ${MAX_TICKETS} seats`);
      refreshStepSelectionUi();
    });
  }

  function toggleSeatSelection(s) {
    if (!s.free) { hud.tip.shake(); return false; }
    const existingIdx = state.seats.findIndex((x) => x.i === s.i);
    if (existingIdx >= 0) {
      state.seats.splice(existingIdx, 1);
    } else if (state.seats.length === 0 && state.targetQty > 1) {
      state.seats = pickContiguousRowSeats(s, state.targetQty);
    } else {
      if (state.seats.length >= MAX_TICKETS) {
        hud.pill(true, `Limit reached (BookMyShow max ${MAX_TICKETS})`, formatSeatSummary(state.seats), true, { count: MAX_TICKETS, aboveActions: state.step === 'block' });
        hud.tip.shake();
        return false;
      }
      state.seats.push(s);
    }
    state.seats = sortSeats(state.seats);
    syncSeatSelectionUi();
    refreshStepSelectionUi();
    return true;
  }

  function pickSeat(s) {
    if (!toggleSeatSelection(s)) return;
    if (state.seats.length) {
      state.zone = layout.ZONES[s.zone];
      state.block = layout.BLOCKS[s.block];
      audience.uniforms.uActiveBlock.value = s.block;
    }
  }

  function seatTicket(seatsInput) {
    const seats = sortSeats(Array.isArray(seatsInput) ? seatsInput : (seatsInput ? [seatsInput] : []));
    const first = seats[0];
    const sectionNames = [...new Set(seats.map((x) => layout.BLOCKS[x.block].zoneName))];
    const total = seatTotalPrice(seats);
    const stObj = SHOWTIMES.find((x) => x.id === curShowtimeId) || SHOWTIMES[3];
    const timeStr = curSpec.id === 'vanitha' ? stObj.time : '07:00 PM';
    const shortDate = curSpec.date.replace(/December/i, 'Dec').replace(/,\s*2026/, '');
    const n = seats.length;
    return {
      kicker: layout.HALL.profile.badge,
      movie: curMovie,
      movieTitle: curMovie.title,
      badge: layout.HALL.profile.badge,
      showtimeLine: `${shortDate} · ${timeStr}`,
      fields: [
        ['Section', sectionNames.join(' · ')],
        [n > 1 ? `Seats (${n})` : 'Row · Seat', n > 1 ? formatSeatSummary(seats) : `${first.row} · ${first.num}`],
        ['Showtime', timeStr],
        ['Total', money(total)],
      ],
      venue: curSpec.name,
      qty: n === 1 ? '1 TICKET' : `${n} TICKETS`,
      credit: 'BOOKMYSHOW 3D',
      map: { layout, seat: first, seats, vip: false },
      seed: 100 + seats.reduce((acc, x) => acc + x.i, 0),
    };
  }

  function vipTicket(chairsInput) {
    const chairs = Array.isArray(chairsInput) ? chairsInput : (chairsInput ? [chairsInput] : []);
    const first = chairs[0];
    const n = chairs.length;
    const total = seatTotalPrice(chairs);
    const stObj = SHOWTIMES.find((x) => x.id === curShowtimeId) || SHOWTIMES[3];
    const timeStr = curSpec.id === 'vanitha' ? stObj.time : '07:00 PM';
    const shortDate = curSpec.date.replace(/December/i, 'Dec').replace(/,\s*2026/, '');
    return {
      vip: true,
      kicker: `VIP SKYBOX · ${layout.HALL.profile.badge}`,
      movie: curMovie,
      movieTitle: curMovie.title,
      badge: 'ROYAL SKYBOX',
      showtimeLine: `${shortDate} · ${timeStr}`,
      fields: [
        ['Section', 'Royal Skybox'],
        [n > 1 ? `Seats (${n})` : 'Row · Seat', n > 1 ? formatSeatSummary(chairs) : `${first.row} · ${first.num}`],
        ['Showtime', timeStr],
        ['Total', money(total)],
      ],
      venue: curSpec.name,
      qty: n === 1 ? CONFIG.vip.label : `${n} VIP TICKETS`,
      credit: 'BOOKMYSHOW 3D',
      map: { layout, seat: null, seats: chairs, vip: true },
      seed: 900 + chairs.reduce((acc, x) => acc + x.idx, 0),
    };
  }

  function goSeat(seatsInput) {
    const seats = sortSeats(Array.isArray(seatsInput) ? seatsInput : (seatsInput ? [seatsInput] : state.seats));
    if (!seats.length) return;
    state.seats = seats;
    syncSeatSelectionUi();
    const focal = seats[Math.floor(seats.length / 2)];
    state.step = 'seat';
    state.bookingSource = 'seat';
    setTip(null);
    hud.closePopovers();
    hud.step('', ''); hud.hint(''); hud.pill(false); hud.legend(false);
    hud.back(true, () => {
      ticket.hide(); hud.actions(null);
      if (state.block) goBlock(state.block);
      else goOverview();
    });
    mood.set('seat', 1.5);
    rig.toSeat(focal, () => {
      // Dock holographic ticket gracefully at bottom-left so the playing movie screen stays 100% clear!
      ticket.show(seatTicket(state.seats), { docked: true });
      const n = state.seats.length;
      const list = [
        { label: 'Modify seats', kind: 'ghost', onClick: () => { ticket.hide(); state.block ? goBlock(state.block) : goOverview(); } },
        { label: 'Explore Royal Skybox', kind: 'ghost', onClick: () => { ticket.hide(); goVip(); } },
        { label: n > 1 ? `Confirm ${n} Tickets` : 'Confirm Ticket', kind: 'gold', onClick: confirm },
      ];
      list.delay = 850;
      hud.actions(list);
      hud.hint(mouse.touch ? 'Drag to look around the theatre' : 'Drag to look around · scroll to zoom screen');
    });
  }

  function goVip() {
    const U = audience.uniforms;
    state.step = 'vip';
    state.chairs = [];
    state.chair = null;
    U.uActiveBlock.value = -1; U.uHoverSeat.value = -1;
    U.uHoverStand.value = -1; U.uCatStand.value = -1;
    vip.chairs.forEach((c) => vip.setChair(c, { hover: false, sel: false }));
    setTip(null);
    hud.actions(null); hud.step('', ''); hud.hint(''); hud.legend(false);
    hud.back(true, () => state.seats.length ? goSeat(state.seats) : goOverview());
    mood.set('vip', 1.4);
    rig.toVip(vip, () => {
      hud.step('ROYAL SKYBOX VIP LOUNGE', `Pick up to ${Math.min(MAX_TICKETS, vip.chairs.filter((x) => !x.booked).length)} recliners`);
      refreshStepSelectionUi();
      hud.hint(mouse.touch ? 'Tap orange recliners' : 'Orange leather recliners are free · click one or more to select');
    });
  }

  function pickChair(c) {
    if (c.booked) { hud.tip.shake(); return; }
    const idx = state.chairs.findIndex((x) => x.idx === c.idx);
    if (idx >= 0) {
      state.chairs.splice(idx, 1);
    } else if (state.chairs.length < MAX_TICKETS) {
      state.chairs.push(c);
    } else {
      hud.tip.shake();
      return;
    }
    state.chair = state.chairs[0] || null;
    const selSet = new Set(state.chairs.map((x) => x.idx));
    vip.chairs.forEach((o) => vip.setChair(o, { sel: selSet.has(o.idx) }));
    refreshStepSelectionUi();
  }

  function goVipSeat(chairsInput) {
    const chairs = Array.isArray(chairsInput) ? chairsInput : (chairsInput ? [chairsInput] : state.chairs);
    if (!chairs.length) return;
    state.chairs = chairs;
    state.chair = chairs[0];
    const focal = chairs[Math.floor(chairs.length / 2)];
    state.step = 'vipSeat';
    state.bookingSource = 'vip';
    setTip(null);
    hud.step('', ''); hud.hint(''); hud.pill(false);
    hud.back(true, () => { ticket.hide(); hud.actions(null); goVip(); });
    mood.set('vip', 1.4);
    rig.toVipSeat(focal, () => {
      ticket.show(vipTicket(state.chairs), { docked: true });
      const n = state.chairs.length;
      const list = [
        { label: 'Modify recliners', kind: 'ghost', onClick: () => { ticket.hide(); goVip(); } },
        { label: n > 1 ? `Confirm ${n} Tickets` : 'Confirm Ticket', kind: 'gold', onClick: confirm },
      ];
      list.delay = 850;
      hud.actions(list);
      hud.hint(mouse.touch ? 'Drag to look around' : 'Drag to look around · scroll to zoom screen');
    });
  }

  async function confirm() {
    state.step = 'confirm';
    hud.back(false); hud.hint('');
    const data = state.bookingSource === 'vip' && state.chairs.length ? vipTicket(state.chairs) : seatTicket(state.seats);
    await ticket.hide({ glitch: true });
    mood.set('booked', 1.0);
    rig.toBookedPanorama(() => {
      state.step = 'booked';
      ticket.booked(data);
      const list = [{ label: 'Book more seats', kind: 'gold', onClick: restart }];
      list.delay = 1100;
      hud.actions(list);
    });
  }

  function restart() {
    state.seats = [];
    state.chairs = [];
    state.seat = null;
    state.chair = null;
    syncSeatSelectionUi();
    ticket.hide({ glitch: true });
    goOverview();
  }

  function back() {
    const s = state.step;
    if (s === 'zone') goOverview();
    else if (s === 'block') goZone(state.zone);
    else if (s === 'seat') { ticket.hide(); hud.actions(null); state.block ? goBlock(state.block) : goOverview(); }
    else if (s === 'vip') state.seats.length ? goSeat(state.seats) : goOverview();
    else if (s === 'vipSeat') { ticket.hide(); hud.actions(null); goVip(); }
  }

  // ---------------------------------------------------------------- hover + tip placement
  function updateHover() {
    const U = audience.uniforms;
    const st = state.step;
    let cursor = false;
    if (rig.busy || !mouse.inside) {
      if (state.hoverZone) state.hoverZone = null;
      if (state.hoverBlock) { state.hoverBlock = null; U.uHoverBlock.value = -1; }
      if (state.hoverSeat) { state.hoverSeat = null; U.uHoverSeat.value = -1; blueprint.highlightHover(null); }
      if (state.hoverChair) { vip.setChair(state.hoverChair, { hover: false }); state.hoverChair = null; }
      setTip(null);
      canvas.classList.remove('pointer');
      return;
    }
    if (st === 'zones') {
      const z = pickZone();
      state.hoverZone = z;
      if (z) { U.uHoverStand.value = z.idx; setTip('zone', z); cursor = true; }
      else { U.uHoverStand.value = -1; setTip(null); }
    } else if (st === 'zone') {
      const b = pickBlock();
      state.hoverBlock = b;
      U.uHoverBlock.value = b ? b.idx : -1;
      if (b) { setTip('block', b); cursor = true; } else setTip(null);
    } else if (st === 'block') {
      const s = pickSeatAt();
      state.hoverSeat = s;
      U.uHoverSeat.value = s ? s.i : -1;
      blueprint.highlightHover(s);
      if (s) { setTip('seat', s); cursor = s.free; } else setTip(null);
    } else if (st === 'vip') {
      const c = pickChairAt();
      if (state.hoverChair && state.hoverChair !== c) vip.setChair(state.hoverChair, { hover: false });
      state.hoverChair = c;
      if (c) { vip.setChair(c, { hover: true }); setTip('vip', c); cursor = !c.booked; } else setTip(null);
    }
    canvas.classList.toggle('pointer', cursor);
  }

  const anchorV = new THREE.Vector3();
  function placeTip() {
    const t = state.tip;
    if (!t) return;
    const o = t.obj;
    let html, cls = '', below = false, accent;
    if (t.kind === 'zone') {
      anchorV.copy(o.center).add(new THREE.Vector3(0, 1.2, 0));
      html = tips.zone(o);
      below = o.id === 'ROYAL' || o.id === 'RECLINER' || o.id === 'BALCONY';
    } else if (t.kind === 'block') {
      anchorV.copy(o.center).add(new THREE.Vector3(0, 1.3, 0));
      html = tips.block(o); cls = 'block'; accent = o.color;
    } else if (t.kind === 'seat') {
      anchorV.set(o.x, o.y + 1.15, o.z);
      html = tips.seat(o); cls = 'seat';
    } else if (t.kind === 'vip') {
      anchorV.copy(o.world).add(new THREE.Vector3(0, 0.9, 0));
      html = tips.vip(o); cls = 'seat';
    }
    toScreen(anchorV, scr);
    if (!scr.ok) { hud.tip.hide(); return; }
    hud.tip.show(html, scr.x, scr.y + (below ? 12 : -10), cls, { below, accent });
  }

  // ---------------------------------------------------------------- input
  let down = null;
  canvas.addEventListener('pointermove', (e) => {
    setMouseFromEvent(e);
    mouse.inside = true; mouse.dirty = true;
    if (!mouse.touch) rig.setPointer(mouse.nx, mouse.ny);
    if (down && (state.step === 'seat' || state.step === 'vipSeat' || state.step === 'booked')) {
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) canvas.classList.add('grabbing');
      rig.dragMove(e.clientX, e.clientY);
    }
  });
  canvas.addEventListener('pointerleave', () => { mouse.inside = false; mouse.dirty = true; rig.setPointer(0, 0); });
  canvas.addEventListener('pointerdown', (e) => {
    hud.closePopovers();
    setMouseFromEvent(e);
    down = { x: e.clientX, y: e.clientY, t: performance.now() };
    canvas.setPointerCapture(e.pointerId);
    if (state.step === 'seat' || state.step === 'vipSeat') rig.dragStart(e.clientX, e.clientY);
  });
  canvas.addEventListener('pointerup', (e) => {
    rig.dragEnd();
    canvas.classList.remove('grabbing');
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    const quick = performance.now() - down.t < 500;
    down = null;
    if (moved > 7 || !quick || rig.busy) return;
    setMouseFromEvent(e);
    mouse.inside = true;
    onClick();
  });
  canvas.addEventListener('wheel', (e) => { rig.zoom(e.deltaY > 0 ? 1.4 : -1.4); }, { passive: true });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      hud.closePopovers();
      if (blueprint.isOpen) blueprint.toggle(false);
      else back();
    } else if (e.key === 'Backspace' && !['TEXTAREA', 'SELECT', 'INPUT'].includes(document.activeElement?.tagName)) {
      back();
    }
  });

  function onClick() {
    const st = state.step;
    if (st === 'zones') { const z = pickZone(); if (z) goZone(z); }
    else if (st === 'zone') { const b = pickBlock(); if (b) goBlock(b); }
    else if (st === 'block') { const s = pickSeatAt(); if (s) { setTip('seat', s); pickSeat(s); } }
    else if (st === 'vip') { const c = pickChairAt(); if (c) { setTip('vip', c); pickChair(c); } }
  }

  // ---------------------------------------------------------------- resize + adaptive resolution
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    const r = canvas.getBoundingClientRect();
    viewRect.left = r.left; viewRect.top = r.top;
    viewRect.width = r.width || w; viewRect.height = r.height || h;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    post.setSize(w, h);
    rig.resize(w / h);
  }
  window.addEventListener('resize', resize);
  resize();
  let frameAcc = 0, frameN = 0, perfTimer = 0;
  function adapt(dt) {
    if (document.hidden || dt > 0.1) { frameAcc = 0; frameN = 0; perfTimer = 0; return; }
    frameAcc += dt; frameN++; perfTimer += dt;
    if (perfTimer < 2.5) return;
    const avg = frameAcc / frameN;
    frameAcc = 0; frameN = 0; perfTimer = 0;
    if (avg > 1 / 40 && dpr > 0.6) { dpr = Math.max(0.6, dpr - 0.2); resize(); }
    else if (avg < 1 / 75 && dpr < maxDpr) { dpr = Math.min(dpr + 0.2, maxDpr); resize(); }
  }

  // ---------------------------------------------------------------- warm up + start from doorway
  await progress(0.96, 'Warming up shaders');
  renderer.compile(scene, camera);
  renderer.shadowMap.needsUpdate = true;
  post.render(1 / 60);
  await progress(1, 'Showtime');

  const timer = new THREE.Timer();
  timer.connect(document);
  let t = 0, wasBusy = false;

  function frame() {
    requestAnimationFrame(frame);
    timer.update();
    const rawDt = timer.getDelta();
    const dt = Math.min(rawDt, 1 / 15) * (window.__timeScale ?? 1);
    t += dt;

    rig.update(dt);
    mood.update(dt);
    screen.update(dt, t);
    vip.update(dt, t);

    auditorium.beamMat.uniforms.uColor.value.copy(screen.movieState.color);
    auditorium.lensMat.emissive.copy(screen.movieState.color);

    const U = audience.uniforms;
    U.uTime.value = t;
    U.uPulse.value = 0.5 + 0.5 * Math.sin(t * 4.2);
    U.uReaction.value = screen.movieState.reaction;
    const wantHover = state.step === 'zones' && state.hoverZone ? 1 : 0;
    state.hoverAmt += (wantHover - state.hoverAmt) * (1 - Math.exp(-dt * 9));
    U.uHoverAmt.value = state.hoverAmt;
    U.uCatOn.value += (state.catOn - U.uCatOn.value) * (1 - Math.exp(-dt * 3.5));
    const wantNear = state.step === 'seat' && rig.mode === 'seat' ? 1 : 0;
    U.uNear.value += (wantNear - U.uNear.value) * (1 - Math.exp(-dt * 2.5));

    auditorium.ribbonTex.offset.x = (auditorium.ribbonTex.offset.x + dt * 0.015) % 1;

    // Smooth ceiling canopy & foyer fade
    const seg = rig.seg;
    let ceilTarget = state.step === 'zones' ? 0 : 1;
    if (seg && seg.tag === 'ceilingOut') ceilTarget = 1 - smooth(0.15, 0.55, seg.t);
    else if (seg && seg.tag === 'toZone') ceilTarget = smooth(0.2, 0.65, seg.t);
    else if (seg && seg.tag === 'toOverview') ceilTarget = 1 - smooth(0.2, 0.65, seg.t);
    else if (camera.position.y > layout.HALL.ceilingY - 0.5) ceilTarget = 0;
    state.ceilA = seg && (seg.tag === 'ceilingOut' || seg.tag === 'toZone' || seg.tag === 'toOverview')
      ? ceilTarget
      : state.ceilA + (ceilTarget - state.ceilA) * (1 - Math.exp(-dt * 5));
    auditorium.setCeilingFade(state.ceilA);

    if (wasBusy && !rig.busy && mouse.inside) mouse.dirty = true;
    wasBusy = rig.busy;

    if (mouse.dirty) { mouse.dirty = false; updateHover(); }
    else if (rig.busy && state.tip) updateHover();
    placeTip();

    post.render(dt);
    adapt(rawDt);
  }

  // ---------------------------------------------------------------- go (Interior Door Entrance Intro)
  state.step = 'intro';
  hud.logo(true);
  frame();
  setTimeout(() => hud.loaded(), 160);
  setTimeout(() => hud.intro.in(), 260);
  rig.doorIntro({
    onLeave: () => hud.intro.out(),
    onRise: () => mood.set('overview', 1.6),
    onArrive: () => goOverview({ arrived: true }),
  });
  mood.set('door', 3);

  function replayIntro() {
    ticket.hide({ glitch: false });
    hud.actions(null); hud.step('', ''); hud.legend(false); hud.pill(false); hud.back(false); hud.hint(''); hud.bar(false);
    state.step = 'intro'; state.ceilA = 1;
    auditorium.setCeilingFade(1);
    const p = rig.doorStart();
    rig.clear(); rig.seg = null;
    Object.assign(rig.cur, { pos: p.pos.clone(), yaw: p.yaw, pitch: p.pitch, fov: p.fov });
    mood.set('door', 5);
    hud.intro.in();
    rig.doorIntro({
      onLeave: () => hud.intro.out(),
      onRise: () => mood.set('overview', 1.6),
      onArrive: () => goOverview({ arrived: true }),
    });
  }

  // Clean Partner Integration API for BookMyShow / Ticketing Platforms
  window.BookMyShow3D = {
    loadBookMyShowPayload(payload, options = {}) {
      const spec = parseBookMyShowPayload(payload, options);
      if (options.movieId && MOVIES[options.movieId]) curMovie = MOVIES[options.movieId];
      rebuildTheatre(spec, 'exact');
      return layout;
    },
    loadTheatre: switchTheatre,
    setMovie: switchMovie,
    setShowtime: switchShowtime,
    selectSeat(row, num) {
      const s = layout.SEATS.find((x) => String(x.row) === String(row) && String(x.num) === String(num));
      if (!s || !s.free) return false;
      state.zone = layout.ZONES[s.zone];
      state.block = layout.BLOCKS[s.block];
      state.seats = [s];
      audience.uniforms.uActiveBlock.value = s.block;
      syncSeatSelectionUi();
      goSeat(state.seats);
      return true;
    },
    selectSeats(pairs = []) {
      const picked = [];
      for (const [row, num] of pairs.slice(0, MAX_TICKETS)) {
        const s = layout.SEATS.find((x) => String(x.row) === String(row) && String(x.num) === String(num));
        if (s && s.free) picked.push(s);
      }
      if (!picked.length) return false;
      state.seats = sortSeats(picked);
      state.zone = layout.ZONES[state.seats[0].zone];
      state.block = layout.BLOCKS[state.seats[0].block];
      audience.uniforms.uActiveBlock.value = state.block.idx;
      syncSeatSelectionUi();
      goSeat(state.seats);
      return true;
    },
    setTicketLimit: setTargetQty,
    maxTicketsPerBooking: MAX_TICKETS,
    getSelectedSeat: () => state.seat,
    getSelectedSeats: () => [...state.seats],
    getLayoutSummary: () => ({
      venue: curSpec.name,
      screenProfile: layout.HALL.profile.id,
      totalSeats: layout.SEATS.length,
      availableSeats: layout.HALL.totalFree,
      zones: layout.ZONES.map((z) => ({ name: z.name, price: z.price, left: z.left, total: z.total })),
    }),
    replayEntrance: replayIntro,
  };

  window.__theatre = {
    replayIntro, rebuildTheatre, scene, camera, rig, renderer, post, mood, lights,
    layout, auditorium, screen, audience, vip, state, hud, ticket, blueprint,
    goOverview, goZone, goBlock, goSeat, goVip, goVipSeat, confirm, pickSeat, pickChair,
  };
  window.__stadium = window.__theatre;
}

boot().catch((e) => {
  console.error(e);
  hud.loader(1, 'Something went wrong: ' + e.message);
});
