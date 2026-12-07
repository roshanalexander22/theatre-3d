// Declarative Theatre Arrangements, Screen-Type Architecture Profiles, Movie Catalog,
// BookMyShow JSON (`colAreas.objArea`) Adapter, and 2D ASCII Map Compiler.

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

function deterministicAvail(cols, rate, seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return cols.filter(() => next() < rate);
}

// ---------------------------------------------------------------------------
// Screen Type Architecture Profiles (adapts 3D hall proportions, screen size,
// curvature, drapes, speaker rigs, and rake steepness automatically)
// ---------------------------------------------------------------------------
export const SCREEN_PROFILES = {
  '4K_LASER_ATMOS': {
    id: '4K_LASER_ATMOS',
    badge: 'RGB LASER 4K 3D ATMOS',
    aspect: 2.35,         // CinemaScope wide screen
    screenScale: 1.0,
    curvature: 0.65,
    hasCurtains: true,
    curtainColor: 0x4d0d18,
    accentHex: '#22c38e',
    rakeMult: 1.0,
    ceilingPad: 6.4,
    seatStyle: 'plush',
    wallStyle: 'walnut',
    hasBooth: true,
  },
  IMAX: {
    id: 'IMAX',
    badge: 'IMAX WITH LASER 3D',
    aspect: 1.78,         // Towering floor-to-ceiling IMAX aspect
    screenScale: 1.24,
    curvature: 1.75,      // Deep enveloping IMAX curve
    hasCurtains: false,   // Wall-to-wall frameless IMAX canvas
    curtainColor: 0x0a1426,
    accentHex: '#3b82f6',
    rakeMult: 1.38,       // Steep iconic IMAX stadium rake
    ceilingPad: 8.8,
    seatStyle: 'imax',
    wallStyle: 'imaxBlue',
    hasBooth: true,
  },
  GOLD_CLASS: {
    id: 'GOLD_CLASS',
    badge: 'LUXE GOLD CLASS · DOLBY ATMOS',
    aspect: 2.35,
    screenScale: 0.92,
    curvature: 0.45,
    hasCurtains: true,
    curtainColor: 0x3b1a24,
    accentHex: '#f3c34b',
    rakeMult: 0.95,
    ceilingPad: 5.2,
    seatStyle: 'recliner',
    wallStyle: 'brass',
    hasBooth: true,
  },
  CLASSIC_BALCONY: {
    id: 'CLASSIC_BALCONY',
    badge: '4K DOLBY 7.1 · HERITAGE BALCONY',
    aspect: 1.85,
    screenScale: 0.96,
    curvature: 0.2,
    hasCurtains: true,
    curtainColor: 0x61101d,
    accentHex: '#e3322b',
    rakeMult: 1.08,
    ceilingPad: 7.4,
    seatStyle: 'classic',
    wallStyle: 'crimson',
    hasBooth: true,
    balconyOverhang: true,
  },
  '4DX': {
    id: '4DX',
    badge: '4DX MOTION · EFX EXPERIENCE',
    aspect: 2.35,
    screenScale: 1.04,
    curvature: 0.7,
    hasCurtains: false,
    curtainColor: 0x101828,
    accentHex: '#06b6d4',
    rakeMult: 1.15,
    ceilingPad: 6.2,
    seatStyle: 'motion4dx',
    wallStyle: 'tech4dx',
    hasBooth: true,
  },
};

// ---------------------------------------------------------------------------
// Movie Catalog (drives 3D screen playback, dynamic lighting, & ticket poster)
// ---------------------------------------------------------------------------
export const MOVIES = {
  mayan: {
    id: 'mayan',
    title: 'Mayan - Beyond The Shadows',
    shortTitle: 'MAYAN',
    subtitle: 'BEYOND THE SHADOWS',
    language: 'Malayalam',
    certificate: 'UA 13+',
    duration: '2h 28m',
    genre: 'Sci-Fi · Mystery Thriller',
    posterPalette: ['#071e26', '#0d545e', '#f3c34b', '#3effd8'],
    motif: 'pyramid',
  },
  odyssey: {
    id: 'odyssey',
    title: 'Solaris Drift: Horizon Zero',
    shortTitle: 'SOLARIS DRIFT',
    subtitle: 'HORIZON ZERO',
    language: 'English · IMAX 3D',
    certificate: 'UA',
    duration: '2h 44m',
    genre: 'Space Epic · Adventure',
    posterPalette: ['#120a2a', '#43207a', '#ff7b3b', '#8cd4ff'],
    motif: 'eclipse',
  },
  lokah: {
    id: 'lokah',
    title: 'Kalamandalam Noir',
    shortTitle: 'KALAMANDALAM',
    subtitle: 'THE MIDNIGHT STAGE',
    language: 'Malayalam · Atmos',
    certificate: 'U',
    duration: '2h 16m',
    genre: 'Musical Drama · Thriller',
    posterPalette: ['#240712', '#6b122c', '#ffd25a', '#ff6384'],
    motif: 'relic',
  },
};

// ---------------------------------------------------------------------------
// 1. Exact 1:1 Vanitha Cineplex BookMyShow Screenshot Layout
// ---------------------------------------------------------------------------
const VANITHA_ROWS_BASE = [
  { row: 'P', tier: 'ROYAL', cols: range(5, 8), nums: range(1, 4), avail: [] },
  { row: 'N', tier: 'ROYAL', cols: [...range(5, 9), ...range(11, 24)], nums: [...range(1, 5), ...range(6, 19)], avail: [22] },
  { row: 'M', tier: 'ROYAL', cols: range(5, 24), nums: range(1, 20), avail: [] },
  { row: 'L', tier: 'ROYAL', cols: range(5, 24), nums: range(1, 20), avail: [] },
  { row: 'K', tier: 'SIGNATURE', cols: range(1, 28), nums: range(1, 28), avail: [], gapBefore: 2.35 },
  { row: 'J', tier: 'SIGNATURE', cols: [...range(1, 5), ...range(8, 21), ...range(24, 28)], nums: range(1, 24), avail: [] },
  { row: 'H', tier: 'SIGNATURE', cols: [...range(1, 5), ...range(8, 21), ...range(24, 28)], nums: range(1, 24), avail: [1] },
  { row: 'G', tier: 'SIGNATURE', cols: [...range(1, 5), ...range(8, 21), ...range(24, 28)], nums: range(1, 24), avail: [] },
  { row: 'F', tier: 'SIGNATURE', cols: [...range(1, 5), ...range(8, 21), ...range(24, 28)], nums: range(1, 24), avail: [1] },
  { row: 'E', tier: 'SIGNATURE', cols: [...range(1, 5), ...range(8, 21), ...range(24, 28)], nums: range(1, 24), avail: [28] },
  { row: 'D', tier: 'SIGNATURE', cols: [...range(1, 5), ...range(8, 21), ...range(24, 28)], nums: range(1, 24), avail: [26] },
  { row: 'C', tier: 'SIGNATURE', cols: [...range(1, 5), ...range(8, 21), ...range(24, 28)], nums: range(1, 24), avail: [1, 2, 3, 4, 5, 26, 27, 28] },
  { row: 'B', tier: 'SIGNATURE', cols: [...range(1, 5), ...range(8, 21), ...range(24, 28)], nums: range(1, 24), avail: [...range(1, 5), ...range(8, 21), ...range(24, 28)] },
  { row: 'A', tier: 'SIGNATURE', cols: range(8, 21), nums: range(1, 14), avail: range(8, 21) },
];

function makeShowtimeRows(baseRows, mode, seed = 100) {
  if (mode === 'exact') return baseRows.map((r) => ({ ...r, cols: [...r.cols], nums: [...r.nums], avail: [...r.avail] }));
  const rate = mode === 'morning' ? 0.68 : mode === 'matinee' ? 0.45 : mode === 'evening' ? 0.28 : 0.36;
  return baseRows.map((r, idx) => ({
    ...r,
    cols: [...r.cols],
    nums: [...r.nums],
    avail: deterministicAvail(r.cols, rate, seed + idx * 97),
  }));
}

export const SHOWTIMES = [
  { id: '1000', time: '10:00 AM', format: '4K LASER ATMOS', status: 'available', mode: 'morning' },
  { id: '1300', time: '01:00 PM', format: '4K LASER ATMOS', status: 'available', mode: 'matinee' },
  { id: '1600', time: '04:00 PM', format: '4K LASER ATMOS', status: 'filling', mode: 'evening' },
  { id: '1900', time: '07:00 PM', format: '4K LASER ATMOS', status: 'selected', mode: 'exact' },
  { id: '2200', time: '10:00 PM', format: '4K LASER ATMOS', status: 'filling', mode: 'night' },
];

// ---------------------------------------------------------------------------
// 2. Diverse Real-World Theatre Layouts Across Screen Types
// ---------------------------------------------------------------------------
const IMAX_ROWS = (() => {
  const rows = [];
  const names = ['N', 'M', 'L', 'K', 'J', 'H', 'G', 'F', 'E', 'D', 'C', 'B', 'A'];
  names.forEach((row, i) => {
    const isTop = i < 2;
    const isMid = i >= 2 && i < 8;
    const tier = isTop ? 'RECLINER' : isMid ? 'ROYAL' : 'SIGNATURE';
    let cols;
    if (isTop) cols = [...range(4, 13), ...range(18, 27)];
    else if (row === 'A') cols = range(7, 24);
    else cols = [...range(1, 6), ...range(9, 22), ...range(25, 30)];
    rows.push({
      row, tier, cols, nums: cols.map((_, k) => k + 1),
      avail: deterministicAvail(cols, isTop ? 0.35 : isMid ? 0.26 : 0.58, 700 + i * 41),
      gapBefore: i === 2 || i === 8 ? 1.9 : 0,
    });
  });
  return rows;
})();

const BOUTIQUE_ROWS = [
  { row: 'F', tier: 'RECLINER', cols: [2, 3, 5, 6, 9, 10, 12, 13], rate: 0.45 },
  { row: 'E', tier: 'RECLINER', cols: [2, 3, 5, 6, 9, 10, 12, 13], rate: 0.3 },
  { row: 'D', tier: 'ROYAL', cols: [1, 2, 3, 4, 6, 7, 8, 9, 11, 12, 13, 14], rate: 0.35, gapBefore: 2.0 },
  { row: 'C', tier: 'ROYAL', cols: [1, 2, 3, 4, 6, 7, 8, 9, 11, 12, 13, 14], rate: 0.4 },
  { row: 'B', tier: 'SIGNATURE', cols: [...range(1, 5), ...range(10, 14)], rate: 0.7 },
  { row: 'A', tier: 'SIGNATURE', cols: range(4, 11), rate: 0.88 },
].map((s, i) => ({ ...s, nums: s.cols.map((_, k) => k + 1), avail: deterministicAvail(s.cols, s.rate, 900 + i * 53) }));

const BALCONY_ROWS = (() => {
  const rows = [];
  const bal = ['DD', 'CC', 'BB', 'AA'];
  bal.forEach((row, i) => {
    const cols = [...range(2, 9), ...range(12, 17), ...range(20, 27)];
    rows.push({ row, tier: 'BALCONY', cols, nums: cols.map((_, k) => k + 1), avail: deterministicAvail(cols, 0.35, 300 + i * 31) });
  });
  const dress = ['K', 'J', 'H', 'G', 'F', 'E', 'D'];
  dress.forEach((row, i) => {
    const cols = [...range(1, 7), ...range(10, 19), ...range(22, 28)];
    rows.push({
      row, tier: 'DRESS_CIRCLE', cols, nums: cols.map((_, k) => k + 1),
      avail: deterministicAvail(cols, 0.42, 400 + i * 31),
      gapBefore: i === 0 ? 2.8 : 0,
    });
  });
  ['C', 'B', 'A'].forEach((row, i) => {
    const cols = row === 'A' ? range(8, 21) : [...range(3, 8), ...range(10, 19), ...range(21, 26)];
    rows.push({
      row, tier: 'STALLS', cols, nums: cols.map((_, k) => k + 1),
      avail: deterministicAvail(cols, 0.78, 500 + i * 29),
      gapBefore: i === 0 ? 1.6 : 0,
    });
  });
  return rows;
})();

const FDX_ROWS = ['H', 'G', 'F', 'E', 'D', 'C', 'B', 'A'].map((row, i) => {
  // 4-seat motion pods separated by hydraulic aisles
  const cols = [...range(1, 4), ...range(7, 10), ...range(13, 16), ...range(19, 22)];
  return {
    row,
    tier: i < 4 ? 'ROYAL' : 'SIGNATURE',
    cols,
    nums: cols.map((_, k) => k + 1),
    avail: deterministicAvail(cols, i < 4 ? 0.28 : 0.56, 820 + i * 19),
    gapBefore: i === 4 ? 1.8 : 0,
  };
});

export const THEATRES = {
  vanitha: {
    id: 'vanitha',
    name: 'Vanitha Cineplex RGB Laser 4K 3D ATMOS: Edappally',
    shortName: 'Vanitha Screen 1 (Screenshot)',
    screenProfile: '4K_LASER_ATMOS',
    movieId: 'mayan',
    date: 'Mon, 07 December, 2026',
    totalCols: 28,
    colPitch: 0.66,
    rowPitch: 1.18,
    curvature: 0.0,
    projectionBooth: { colStart: 10, colEnd: 25, row: 'P' },
    tiers: {
      ROYAL: { name: 'ROYAL', price: 260, color: '#f3c34b', recliner: true, elevationOffset: 0.68, rise: 0.46 },
      SIGNATURE: { name: 'SIGNATURE', price: 180, color: '#22c38e', recliner: false, elevationOffset: 0, rise: 0.32 },
    },
    getRows(showtimeMode = 'exact') { return makeShowtimeRows(VANITHA_ROWS_BASE, showtimeMode, 2026); },
  },
  imax: {
    id: 'imax',
    name: 'PVR IMAX Laser · Forum Mall Kochi',
    shortName: 'PVR IMAX Laser',
    screenProfile: 'IMAX',
    movieId: 'odyssey',
    date: 'Mon, 07 December, 2026',
    totalCols: 30,
    colPitch: 0.64,
    rowPitch: 1.16,
    curvature: 0.16,
    projectionBooth: { colStart: 12, colEnd: 19, row: 'N' },
    tiers: {
      RECLINER: { name: 'IMAX RECLINER', price: 520, color: '#e3322b', recliner: true, elevationOffset: 0.8, rise: 0.52 },
      ROYAL: { name: 'IMAX PRIME', price: 340, color: '#f3c34b', recliner: false, elevationOffset: 0.35, rise: 0.44 },
      SIGNATURE: { name: 'IMAX CLASSIC', price: 240, color: '#22c38e', recliner: false, elevationOffset: 0, rise: 0.38 },
    },
    getRows() { return IMAX_ROWS; },
  },
  boutique: {
    id: 'boutique',
    name: 'INOX Insignia · Gold Class Lounge',
    shortName: 'Insignia Gold Class',
    screenProfile: 'GOLD_CLASS',
    movieId: 'lokah',
    date: 'Mon, 07 December, 2026',
    totalCols: 14,
    colPitch: 0.88,
    rowPitch: 1.44,
    curvature: 0.06,
    projectionBooth: { colStart: 6, colEnd: 9, row: 'F' },
    tiers: {
      RECLINER: { name: 'GOLD LOUNGE', price: 650, color: '#e3322b', recliner: true, elevationOffset: 0.65, rise: 0.45 },
      ROYAL: { name: 'ROYAL POD', price: 420, color: '#f3c34b', recliner: true, elevationOffset: 0.25, rise: 0.38 },
      SIGNATURE: { name: 'CLUB SUITE', price: 290, color: '#22c38e', recliner: false, elevationOffset: 0, rise: 0.32 },
    },
    getRows() { return BOUTIQUE_ROWS; },
  },
  balcony: {
    id: 'balcony',
    name: 'Sathyam Cinemas · Main Heritage Hall',
    shortName: 'Heritage Balcony',
    screenProfile: 'CLASSIC_BALCONY',
    movieId: 'mayan',
    date: 'Mon, 07 December, 2026',
    totalCols: 28,
    colPitch: 0.65,
    rowPitch: 1.15,
    curvature: 0.02,
    projectionBooth: { colStart: 12, colEnd: 17, row: 'DD' },
    tiers: {
      BALCONY: { name: 'BALCONY', price: 220, color: '#f3c34b', recliner: false, elevationOffset: 1.4, rise: 0.42 },
      DRESS_CIRCLE: { name: 'DRESS CIRCLE', price: 190, color: '#22c38e', recliner: false, elevationOffset: 0.2, rise: 0.32 },
      STALLS: { name: 'STALLS', price: 140, color: '#7d3df0', recliner: false, elevationOffset: 0, rise: 0.24 },
    },
    getRows() { return BALCONY_ROWS; },
  },
  fdx: {
    id: 'fdx',
    name: 'Cinepolis 4DX · Centre Square',
    shortName: 'Cinepolis 4DX',
    screenProfile: '4DX',
    movieId: 'odyssey',
    date: 'Mon, 07 December, 2026',
    totalCols: 22,
    colPitch: 0.72,
    rowPitch: 1.32,
    curvature: 0.08,
    projectionBooth: { colStart: 9, colEnd: 14, row: 'H' },
    tiers: {
      ROYAL: { name: '4DX PREMIUM', price: 480, color: '#f3c34b', recliner: true, elevationOffset: 0.35, rise: 0.4 },
      SIGNATURE: { name: '4DX MOTION', price: 420, color: '#06b6d4', recliner: true, elevationOffset: 0, rise: 0.36 },
    },
    getRows() { return FDX_ROWS; },
  },
};

// ---------------------------------------------------------------------------
// 3. Real BookMyShow JSON Payload Parser (`seatLayout.colAreas.objArea[]`)
// ---------------------------------------------------------------------------
export function parseBookMyShowPayload(rawInput, options = {}) {
  const data = typeof rawInput === 'string' ? JSON.parse(rawInput) : rawInput;
  const root = Array.isArray(data) ? data[0] : data;
  const layoutNode = root?.seatLayout || root;
  const areas = layoutNode?.colAreas?.objArea || layoutNode?.areas || [];
  if (!areas.length) throw new Error('No colAreas.objArea found in BookMyShow payload');

  const screenProfile = options.screenProfile || layoutNode?.screenProfile || '4K_LASER_ATMOS';
  const screenAtTop = !!(options.screenAtTop || layoutNode?.screenAtTop);
  const palette = ['#f3c34b', '#22c38e', '#e3322b', '#7d3df0', '#06b6d4', '#ec4899'];
  const tiers = {};
  const rawCollected = [];
  let maxGridCol = 1;
  let minGridCol = Infinity;

  areas.forEach((area, aIdx) => {
    const rawName = (area.AreaDesc || area.AreaCode || `TIER_${aIdx + 1}`).toString().trim();
    const tierId = `${(area.AreaCode || rawName).toString().toUpperCase().replace(/[^A-Z0-9]+/g, '_')}_${aIdx}`;
    const price = Number(area.AreaPrice ?? area.price ?? 200);
    tiers[tierId] = {
      name: rawName,
      price,
      color: palette[aIdx % palette.length],
      recliner: /RECLINER|ROYAL|GOLD|VIP|LOUNGE|LUXE/i.test(rawName),
      elevationOffset: Math.max(0, (areas.length - 1 - aIdx) * 0.42),
      rise: aIdx === 0 ? 0.42 : 0.32,
    };

    const objRows = [...(area.objRow || [])].sort((a, b) => (Number(a.GridRowId) || 0) - (Number(b.GridRowId) || 0));
    objRows.forEach((r, rIdx) => {
      const seats = [...(r.objSeat || [])].sort((a, b) => Number(a.GridSeatNum) - Number(b.GridSeatNum));
      const cols = [];
      const nums = [];
      const avail = [];
      seats.forEach((s, k) => {
        const col = Number(s.GridSeatNum || (k + 1));
        minGridCol = Math.min(minGridCol, col);
        maxGridCol = Math.max(maxGridCol, col);
        cols.push(col);
        nums.push(s.displaySeatNumber ?? s.seatNumber ?? (k + 1));
        const st = String(s.SeatStatus ?? '1');
        if (st === '1' || /^avail/i.test(String(s.category || ''))) avail.push(col);
      });
      if (!cols.length) return;
      rawCollected.push({
        gridRow: Number(r.GridRowId ?? (rawCollected.length + 1)),
        areaIdx: aIdx,
        areaRowIdx: rIdx,
        row: String(r.PhyRowId || r.row || `R${rIdx + 1}`),
        tier: tierId,
        cols,
        nums,
        avail,
      });
    });
  });

  if (!rawCollected.length) throw new Error('Seat layout contains zero seats');

  // Normalize grid column origin so layouts whose GridSeatNum starts > 1 stay centered
  const colOffset = minGridCol > 1 && Number.isFinite(minGridCol) ? minGridCol - 1 : 0;
  const totalCols = Math.max(4, maxGridCol - colOffset);
  if (screenAtTop) rawCollected.reverse();

  const rows = rawCollected.map((r, i) => {
    const prev = i > 0 ? rawCollected[i - 1] : null;
    const gridGap = prev ? Math.abs(r.gridRow - prev.gridRow) - 1 : 0;
    const areaSwitch = prev && prev.areaIdx !== r.areaIdx;
    const gapBefore = areaSwitch ? Math.max(1.8, Math.min(3.2, gridGap * 0.9 + 1.8))
      : gridGap >= 1 ? Math.min(2.6, gridGap * 0.95) : 0;
    return {
      row: r.row,
      tier: r.tier,
      cols: colOffset ? r.cols.map((c) => c - colOffset) : r.cols,
      nums: r.nums,
      avail: colOffset ? r.avail.map((c) => c - colOffset) : r.avail,
      gapBefore,
    };
  });

  const venueName = layoutNode.venueName
    ? `${layoutNode.venueName}${layoutNode.screenName ? ' · ' + layoutNode.screenName : ''}`
    : options.venueName || 'BookMyShow Live Venue';

  return {
    id: layoutNode.id || 'bms_live',
    name: venueName,
    shortName: layoutNode.screenName || venueName,
    screenProfile,
    movieId: options.movieId || 'mayan',
    date: options.date || 'Mon, 07 December, 2026',
    totalCols,
    colPitch: totalCols > 34 ? 0.58 : 0.66,
    rowPitch: rows.length > 20 ? 1.08 : 1.18,
    curvature: screenProfile === 'IMAX' ? 0.14 : 0.0,
    projectionBooth: null,
    tiers,
    getRows: () => rows,
  };
}

export const SAMPLE_BMS_JSON = JSON.stringify({
  seatLayout: {
    venueName: 'PVR Luxe · Lulu Mall Kochi',
    screenName: 'Audi 4 (BMS Payload)',
    colAreas: {
      objArea: [
        {
          AreaCode: 'RECLINER',
          AreaDesc: 'RECLINER',
          AreaPrice: 480,
          objRow: [
            { GridRowId: 1, PhyRowId: 'J', objSeat: [
              { GridSeatNum: 3, SeatStatus: '0', displaySeatNumber: 1 },
              { GridSeatNum: 4, SeatStatus: '0', displaySeatNumber: 2 },
              { GridSeatNum: 6, SeatStatus: '1', displaySeatNumber: 3 },
              { GridSeatNum: 7, SeatStatus: '1', displaySeatNumber: 4 },
              { GridSeatNum: 10, SeatStatus: '0', displaySeatNumber: 5 },
              { GridSeatNum: 11, SeatStatus: '0', displaySeatNumber: 6 },
              { GridSeatNum: 13, SeatStatus: '1', displaySeatNumber: 7 },
              { GridSeatNum: 14, SeatStatus: '0', displaySeatNumber: 8 },
            ] },
          ],
        },
        {
          AreaCode: 'PRIME',
          AreaDesc: 'PRIME',
          AreaPrice: 280,
          objRow: ['H', 'G', 'F', 'E', 'D'].map((lbl, idx) => ({
            GridRowId: idx + 3,
            PhyRowId: lbl,
            objSeat: [...range(1, 4), ...range(7, 10), ...range(13, 16)].map((col, k) => ({
              GridSeatNum: col,
              SeatStatus: (idx >= 3 && col >= 7 && col <= 10) || (idx === 1 && col === 15) ? '1' : '0',
              displaySeatNumber: k + 1,
            })),
          })),
        },
        {
          AreaCode: 'CLASSIC',
          AreaDesc: 'CLASSIC',
          AreaPrice: 190,
          objRow: ['C', 'B', 'A'].map((lbl, idx) => ({
            GridRowId: idx + 9,
            PhyRowId: lbl,
            objSeat: (lbl === 'A' ? range(5, 12) : [...range(2, 4), ...range(7, 10), ...range(13, 15)]).map((col, k) => ({
              GridSeatNum: col,
              SeatStatus: lbl === 'A' || lbl === 'B' ? '1' : '0',
              displaySeatNumber: k + 1,
            })),
          })),
        },
      ],
    },
  },
}, null, 2);

// ---------------------------------------------------------------------------
// 4. Custom 2D ASCII Map Compiler (`ROW: S S . A A`)
// ---------------------------------------------------------------------------
export function parseAsciiTheatre(text, name = 'Custom 2D Layout', screenProfile = '4K_LASER_ATMOS') {
  const rawLines = text.split(/\r?\n/).map((l) => l.trim());
  const rows = [];
  let pendingGap = 0;
  let sectionIdx = 0;
  let maxCols = 0;
  const tierNames = ['ROYAL', 'SIGNATURE', 'RECLINER'];

  for (const line of rawLines) {
    if (!line || line.startsWith('---')) {
      if (rows.length) {
        pendingGap = 2.1;
        sectionIdx = Math.min(tierNames.length - 1, sectionIdx + 1);
      }
      continue;
    }
    const match = line.match(/^([A-Z0-9]{1,3})\s*[:|]\s*(.+)$/i);
    if (!match) continue;
    const rowLabel = match[1].toUpperCase();
    const tokens = match[2].trim().split(/\s+/);
    const cols = [], nums = [], avail = [];
    let seatNum = 1;
    tokens.forEach((tok, cIdx) => {
      const ch = tok[0].toUpperCase();
      if (ch === 'S' || ch === 'A' || ch === 'O' || ch === 'X') {
        const col = cIdx + 1;
        cols.push(col);
        nums.push(seatNum++);
        if (ch === 'A' || ch === 'O') avail.push(col);
      }
    });
    if (!cols.length) continue;
    maxCols = Math.max(maxCols, tokens.length);
    rows.push({
      row: rowLabel,
      tier: tierNames[sectionIdx] || 'SIGNATURE',
      cols,
      nums,
      avail,
      gapBefore: pendingGap,
    });
    pendingGap = 0;
  }

  return {
    id: 'custom',
    name,
    shortName: 'Custom 2D Map',
    screenProfile,
    movieId: 'mayan',
    date: 'Mon, 07 December, 2026',
    totalCols: Math.max(8, maxCols),
    colPitch: 0.68,
    rowPitch: 1.2,
    curvature: 0.0,
    projectionBooth: null,
    tiers: {
      ROYAL: { name: 'ROYAL', price: 260, color: '#f3c34b', recliner: true, elevationOffset: 0.6, rise: 0.44 },
      SIGNATURE: { name: 'SIGNATURE', price: 180, color: '#22c38e', recliner: false, elevationOffset: 0, rise: 0.32 },
      RECLINER: { name: 'FRONT', price: 140, color: '#e3322b', recliner: false, elevationOffset: 0, rise: 0.28 },
    },
    getRows: () => rows,
  };
}

export const SAMPLE_ASCII_LAYOUT = `P: . . S S S S . . . . . . . . . .
N: . . S S S . S S S S S A S S . .

M: S S S S . . S S S S S S . . S S
L: S S S S . . S S S A A S . . S S
K: A A S S . . S A A A A S . . A A
J: . . . . . . A A A A A A . . . .`;
