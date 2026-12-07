// 2D-to-3D Theatre Layout Compiler.
// Adapts auditorium proportions, screen dimensions/curvature, rake steepness, door vestibule,
// blocks, zones, and seat coordinates dynamically to any theatre layout + screen-type profile.
import * as THREE from 'three';
import { THEATRES, SCREEN_PROFILES } from './theatres.js';

export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildTheatreLayout(spec = THEATRES.vanitha, showtimeMode = 'exact') {
  const profile = SCREEN_PROFILES[spec.screenProfile || '4K_LASER_ATMOS'] || SCREEN_PROFILES['4K_LASER_ATMOS'];
  const rawRows = spec.getRows(showtimeMode);
  const totalCols = spec.totalCols || 28;
  const colPitch = spec.colPitch || 0.66;
  const rowPitch = spec.rowPitch || 1.18;
  const curvature = spec.curvature ?? 0;
  const halfGridW = ((totalCols - 1) * colPitch) / 2;

  // Build rows front-to-back so stepped rake climbs monotonically using profile.rakeMult
  const nRows = rawRows.length;
  if (!nRows) throw new Error('Theatre layout must contain at least one row');
  const frontToBack = [...rawRows].reverse();

  let curZ = 0;
  let curY = 0.28;
  let prevTier = frontToBack[0]?.tier;
  const rowPlaced = new Array(nRows);

  for (let fi = 0; fi < nRows; fi++) {
    const r = frontToBack[fi];
    const tMeta = spec.tiers[r.tier] || { name: r.tier, price: 180, color: '#22c38e', recliner: false, elevationOffset: 0, rise: 0.34 };
    const prevFront = fi > 0 ? frontToBack[fi - 1] : null;
    const crossGap = prevFront?.gapBefore || 0;
    const tierSwitch = prevFront && prevFront.tier !== r.tier;

    if (fi > 0) {
      curZ -= rowPitch + crossGap;
      const tierLift = tierSwitch
        ? Math.max(0.28, ((tMeta.elevationOffset || 0) - (spec.tiers[prevTier]?.elevationOffset || 0)) * profile.rakeMult)
        : 0;
      curY += (tMeta.rise || 0.34) * profile.rakeMult + tierLift;
    }
    prevTier = r.tier;

    const origIdx = nRows - 1 - fi;
    rowPlaced[origIdx] = {
      ...r,
      origIdx,
      fi,
      tierMeta: tMeta,
      z: curZ,
      y: curY,
      crossGapBefore: crossGap,
      crossGapAfter: r.gapBefore || 0,
    };
  }

  // Center seating Z around origin cleanly regardless of total row count
  const zFront = rowPlaced[nRows - 1].z;
  const zBack = rowPlaced[0].z;
  const zShift = -((zFront + zBack) / 2) - 0.8;
  for (const r of rowPlaced) r.z += zShift;

  // Screen sizing adapts directly to seating width & screen-type profile (no arbitrary upper clamp)
  const seatSpanW = Math.max(9.5, halfGridW * 2 + 1.4);
  const screenWidth = Math.max(10.5, Math.min(34.0, seatSpanW * 0.94 * profile.screenScale));
  const screenHeight = screenWidth / profile.aspect;
  const screenCenterY = screenHeight * 0.5 + (profile.id === 'IMAX' ? 0.65 : 1.75);
  const screenOffset = profile.id === 'IMAX' ? 5.2 : 5.8;
  const screenZ = rowPlaced[nRows - 1].z + screenOffset;
  const rearWallZ = rowPlaced[0].z - 2.3;
  const halfW = Math.max(halfGridW + 2.8, screenWidth * 0.5 + (profile.hasCurtains ? 1.8 : 0.7));
  const maxY = rowPlaced[0].y;
  const ceilingY = Math.max(maxY + profile.ceilingPad, screenCenterY + screenHeight * 0.5 + 1.35);

  const colToX = (col) => (col - (totalCols + 1) / 2) * colPitch;

  const seatWorld = (col, rowObj) => {
    const x0 = colToX(col);
    const normX = halfGridW > 0 ? x0 / halfGridW : 0;
    const zCurve = -curvature * (1 - normX * normX) * 2.2;
    const z = rowObj.z + zCurve;
    const targetZ = screenZ + 26;
    const yaw = curvature > 0.01 ? Math.atan2(0 - x0, targetZ - z) : 0;
    return { x: x0, y: rowObj.y, z, yaw };
  };

  // Distinct tiers
  const tierOrder = [];
  for (const r of rowPlaced) {
    if (!tierOrder.includes(r.tier)) tierOrder.push(r.tier);
  }
  const TIERS = tierOrder.map((id, idx) => {
    const meta = spec.tiers[id];
    const tRows = rowPlaced.filter((r) => r.tier === id);
    return {
      id,
      idx,
      name: meta.name,
      price: meta.price,
      color: meta.color,
      recliner: !!meta.recliner,
      rows: tRows,
      yMin: Math.min(...tRows.map((r) => r.y)),
      yMax: Math.max(...tRows.map((r) => r.y)),
      zMin: Math.min(...tRows.map((r) => r.z)),
      zMax: Math.max(...tRows.map((r) => r.z)),
      left: 0,
      total: 0,
    };
  });
  const tierMap = Object.fromEntries(TIERS.map((t) => [t.id, t]));

  // Clean wing/block partitioning aligned with persistent aisles
  function findZoneBlocks(tierObj) {
    const tRows = tierObj.rows;
    const minC = Math.min(...tRows.flatMap((r) => r.cols));
    const maxC = Math.max(...tRows.flatMap((r) => r.cols));
    const colCounts = new Map();
    for (let c = minC; c <= maxC; c++) colCounts.set(c, 0);
    for (const r of tRows) for (const c of r.cols) colCounts.set(c, (colCounts.get(c) || 0) + 1);

    const aisleThreshold = tRows.length <= 3 ? 0 : Math.floor(tRows.length * 0.25);
    const aisles = [];
    for (let c = minC; c <= maxC; c++) {
      if ((colCounts.get(c) || 0) <= aisleThreshold) aisles.push(c);
    }

    const spans = [];
    if (tRows.length === 1 && maxC - minC <= 18) {
      spans.push([minC, maxC]);
    } else {
      let start = null;
      for (let c = minC; c <= maxC; c++) {
        const isGap = aisles.includes(c);
        if (!isGap && start === null) start = c;
        else if (isGap && start !== null) { spans.push([start, c - 1]); start = null; }
      }
      if (start !== null) spans.push([start, maxC]);
    }
    if (!spans.length) spans.push([minC, maxC]);

    // Split wide single spans (like ROYAL 5..24) at col 10 if wide enough
    if (spans.length === 1 && spans[0][1] - spans[0][0] >= 12) {
      const [a, b] = spans[0];
      const splitCol = a <= 5 && b >= 20 ? 10 : Math.floor((a + b) / 2);
      spans.splice(0, 1, [a, splitCol], [splitCol + 1, b]);
    }

    const defs = spans.map(([c0, c1], si) => {
      const label = spans.length === 1 ? (tRows.length === 1 ? `Row ${tRows[0].row}` : 'Prime')
        : spans.length === 2 ? (si === 0 ? 'Left Wing' : 'Prime & Right')
        : spans.length === 3 ? (si === 0 ? 'Left Wing' : si === 2 ? 'Right Wing' : 'Center Prime')
        : si === 0 ? 'Left Wing' : si === spans.length - 1 ? 'Right Wing' : `Center Bay ${si}`;
      // Expand center block midpoints cleanly into adjacent aisle gaps so continuous back rows (like K) stay centered
      const boundC0 = si === 0 ? minC : Math.ceil((spans[si - 1][1] + c0) / 2);
      const boundC1 = si === spans.length - 1 ? maxC : Math.floor((c1 + spans[si + 1][0]) / 2);
      return {
        key: `${tierObj.id}-${si}`,
        label,
        tier: tierObj,
        c0: si === 1 && spans.length === 3 ? c0 - 1 : boundC0,
        c1: si === 1 && spans.length === 3 ? c1 + 1 : boundC1,
        rowsFilter: null,
      };
    });

    // Spotlight isolated narrow front row (like Row A cols 8..21)
    if (tRows.length >= 4) {
      const front = tRows[tRows.length - 1];
      const prev = tRows[tRows.length - 2];
      if (front.cols.length <= prev.cols.length * 0.72) {
        defs.forEach((d) => { d.rowsFilter = (r) => r.row !== front.row; });
        defs.push({
          key: `${tierObj.id}-front`,
          label: `Front Row ${front.row}`,
          tier: tierObj,
          c0: Math.min(...front.cols),
          c1: Math.max(...front.cols),
          rowsFilter: (r) => r.row === front.row,
        });
      }
    }
    return defs;
  }

  const ZONES = [];
  const BLOCKS = [];
  const SEATS = [];

  TIERS.forEach((tierObj, zIdx) => {
    const zone = {
      idx: zIdx,
      id: tierObj.id,
      name: tierObj.name,
      tier: tierObj.idx,
      price: tierObj.price,
      color: tierObj.color,
      blocks: [],
      left: 0,
      total: 0,
      fromPrice: tierObj.price,
      cats: [tierObj.idx],
      rowLabels: tierObj.rows.map((r) => r.row),
      yMin: tierObj.yMin,
      yMax: tierObj.yMax,
      zMin: tierObj.zMin,
      zMax: tierObj.zMax,
    };

    const blockDefs = findZoneBlocks(tierObj);
    const blockBuckets = blockDefs.map(() => []);

    for (const r of tierObj.rows) {
      const availSet = new Set(r.avail || []);
      r.seats = [];
      r.cols.forEach((col, k) => {
        const num = r.nums ? r.nums[k] : k + 1;
        const pos = seatWorld(col, r);
        const free = availSet.has(col);
        let bi = blockDefs.findIndex((d) => (!d.rowsFilter || d.rowsFilter(r)) && col >= d.c0 && col <= d.c1);
        if (bi < 0) {
          let bd = Infinity;
          blockDefs.forEach((d, idx) => {
            if (d.rowsFilter && !d.rowsFilter(r)) return;
            const dist = col < d.c0 ? d.c0 - col : col > d.c1 ? col - d.c1 : 0;
            if (dist < bd) { bd = dist; bi = idx; }
          });
        }
        if (bi < 0) bi = 0;

        const seat = {
          i: -1,
          row: r.row,
          rowIdx: r.origIdx,
          col,
          num,
          x: pos.x,
          y: pos.y,
          z: pos.z,
          yaw: pos.yaw,
          free,
          recliner: tierObj.recliner || profile.seatStyle === 'recliner',
          price: tierObj.price,
          tier: tierObj.idx,
          tierId: tierObj.id,
          zone: zIdx,
          stand: zIdx,
          block: -1,
        };
        blockBuckets[bi].push(seat);
        r.seats.push(seat);
      });
    }

    blockDefs.forEach((def, bi) => {
      const list = blockBuckets[bi];
      if (!list.length) return;
      const bIdx = BLOCKS.length;
      const start = SEATS.length;
      let left = 0;
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
      const rowMap = new Map();
      for (const s of list) {
        s.i = SEATS.length;
        s.block = bIdx;
        SEATS.push(s);
        if (s.free) left++;
        minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
        minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y);
        minZ = Math.min(minZ, s.z); maxZ = Math.max(maxZ, s.z);
        if (!rowMap.has(s.row)) rowMap.set(s.row, []);
        rowMap.get(s.row).push(s);
      }
      // Build tight stepped per-row strips (zero overlap across aisles or mid-air above front rows!)
      const stripPadX = colPitch * 0.495;
      const stripPadZ = rowPitch * 0.495;
      const rowStrips = [];
      const hullPts = [];
      for (const rSeats of rowMap.values()) {
        const sorted = [...rSeats].sort((a, b) => a.col - b.col);
        let run = [];
        const flushRun = () => {
          if (!run.length) return;
          let rx0 = Infinity, rx1 = -Infinity, ry0 = Infinity, ry1 = -Infinity, rz0 = Infinity, rz1 = -Infinity;
          for (const rs of run) {
            rx0 = Math.min(rx0, rs.x); rx1 = Math.max(rx1, rs.x);
            ry0 = Math.min(ry0, rs.y); ry1 = Math.max(ry1, rs.y);
            rz0 = Math.min(rz0, rs.z); rz1 = Math.max(rz1, rs.z);
          }
          const strip = {
            minX: rx0 - stripPadX,
            maxX: rx1 + stripPadX,
            minY: ry0 - 0.06,
            maxY: ry1 + 1.28,
            minZ: rz0 - stripPadZ,
            maxZ: rz1 + stripPadZ,
          };
          rowStrips.push(strip);
          hullPts.push(
            new THREE.Vector3(strip.minX, strip.maxY, strip.minZ),
            new THREE.Vector3(strip.maxX, strip.maxY, strip.minZ),
            new THREE.Vector3(strip.minX, strip.minY, strip.maxZ),
            new THREE.Vector3(strip.maxX, strip.minY, strip.maxZ),
            new THREE.Vector3(strip.minX, strip.maxY, strip.maxZ),
            new THREE.Vector3(strip.maxX, strip.maxY, strip.maxZ),
          );
          run = [];
        };
        for (const rs of sorted) {
          if (run.length && rs.col - run[run.length - 1].col > 1) flushRun();
          run.push(rs);
        }
        flushRun();
      }
      const rowSet = [...rowMap.keys()];
      // 3D quad corners on stepped rake for fallback projected polygon picking
      const padX = colPitch * 0.49;
      const padZ = rowPitch * 0.49;
      const poly3D = [
        new THREE.Vector3(minX - padX, maxY + 0.5, minZ - padZ),
        new THREE.Vector3(maxX + padX, maxY + 0.5, minZ - padZ),
        new THREE.Vector3(maxX + padX, minY + 0.5, maxZ + padZ),
        new THREE.Vector3(minX - padX, minY + 0.5, maxZ + padZ),
      ];
      const block = {
        idx: bIdx,
        id: def.label,
        shortId: `${tierObj.name} · ${def.label}`,
        tier: tierObj.idx,
        tierId: tierObj.id,
        zone: zIdx,
        stand: zIdx,
        zoneName: tierObj.name,
        standName: tierObj.name,
        cat: tierObj.idx,
        catName: tierObj.name,
        price: tierObj.price,
        color: tierObj.color,
        start,
        count: list.length,
        left,
        rows: rowSet,
        bounds: { minX, maxX, minY, maxY, minZ, maxZ },
        rowStrips,
        hullPts,
        poly3D,
        center: new THREE.Vector3((minX + maxX) / 2, (minY + maxY) / 2 + 0.5, (minZ + maxZ) / 2),
        normal: new THREE.Vector3(0, 0, -1),
      };
      BLOCKS.push(block);
      zone.blocks.push(block);
      zone.left += left;
      zone.total += list.length;
      tierObj.left += left;
      tierObj.total += list.length;
    });

    const allZSeats = zone.blocks.flatMap((b) => SEATS.slice(b.start, b.start + b.count));
    if (allZSeats.length) {
      const minX = Math.min(...allZSeats.map((s) => s.x));
      const maxX = Math.max(...allZSeats.map((s) => s.x));
      const minZ = Math.min(...allZSeats.map((s) => s.z));
      const maxZ = Math.max(...allZSeats.map((s) => s.z));
      const minY = Math.min(...allZSeats.map((s) => s.y));
      const maxY = Math.max(...allZSeats.map((s) => s.y));
      const padX = colPitch * 0.55;
      const padZ = rowPitch * 0.52;
      zone.bounds = { minX, maxX, minY, maxY, minZ, maxZ };
      zone.rowStrips = zone.blocks.flatMap((b) => b.rowStrips);
      zone.hullPts = zone.blocks.flatMap((b) => b.hullPts);
      zone.poly3D = [
        new THREE.Vector3(minX - padX, maxY + 0.5, minZ - padZ),
        new THREE.Vector3(maxX + padX, maxY + 0.5, minZ - padZ),
        new THREE.Vector3(maxX + padX, minY + 0.5, maxZ + padZ),
        new THREE.Vector3(minX - padX, minY + 0.5, maxZ + padZ),
      ];
      zone.center = new THREE.Vector3((minX + maxX) / 2, (minY + maxY) / 2 + 0.5, (minZ + maxZ) / 2);
      zone.normal = new THREE.Vector3(0, 0, -1);
      for (const blk of zone.blocks) {
        blk.zoneBounds = zone.bounds;
        blk.zoneHullPts = zone.hullPts;
      }
    }
    ZONES.push(zone);
  });

  // Persistent vertical aisles
  const aisles = [];
  for (let c = 1; c <= totalCols; c++) {
    let runRows = [];
    for (let rIdx = 0; rIdx < rowPlaced.length; rIdx++) {
      const r = rowPlaced[rIdx];
      const minC = Math.min(...r.cols);
      const maxC = Math.max(...r.cols);
      if (!r.cols.includes(c) && c > minC && c < maxC) {
        runRows.push(r);
      } else {
        if (runRows.length >= 2) aisles.push({ col: c, x: colToX(c), rows: runRows });
        runRows = [];
      }
    }
    if (runRows.length >= 2) aisles.push({ col: c, x: colToX(c), rows: runRows });
  }

  const booth = profile.hasBooth && spec.projectionBooth
    ? {
        x0: colToX(spec.projectionBooth.colStart) - colPitch * 0.4,
        x1: colToX(spec.projectionBooth.colEnd) + colPitch * 0.4,
      }
    : { x0: -2.4, x1: 2.4 };

  // Left-side cinema entrance doorway clamped safely below ceiling height
  const crossRow = rowPlaced.find((r) => r.crossGapAfter > 0.5);
  const doorZ = crossRow ? crossRow.z - rowPitch * 0.5 - crossRow.crossGapAfter * 0.5 : (rowPlaced[0].z + rowPlaced[nRows - 1].z) * 0.5;
  const rawDoorY = crossRow ? crossRow.y : rowPlaced[Math.floor(nRows / 2)].y;
  const doorH = 2.75;
  const doorY = Math.min(rawDoorY, Math.max(0.28, ceilingY - doorH - 1.1));
  const door = {
    x: -halfW,
    y: doorY,
    z: doorZ,
    width: 2.4,
    height: doorH,
  };

  const HALL = {
    spec,
    profile,
    showtimeMode,
    totalCols,
    colPitch,
    rowPitch,
    halfGridW,
    halfW,
    screenZ,
    screenWidth,
    screenHeight,
    screenCurvature: profile.curvature,
    screenCenterY,
    rearWallZ,
    ceilingY,
    frontZ: rowPlaced[nRows - 1].z,
    backZ: rowPlaced[0].z,
    vipY: maxY + 2.45,
    vipZ: rearWallZ - 3.6,
    booth,
    door,
    colToX,
    totalSeats: SEATS.length,
    totalFree: SEATS.filter((s) => s.free).length,
  };

  return { HALL, ROWS: rowPlaced, TIERS, ZONES, BLOCKS, SEATS, aisles, tierMap };
}
