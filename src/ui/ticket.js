// Holographic 3D Cinema Ticket Card:
// Displays custom-painted Movie Poster, Movie Name, Showtime & Date, Theatre Name,
// Section/Row/Seat, Price, live 2D theatre minimap with sightline, barcode,
// pointer-tilt iridescence, glitch dissolve exit, and neon BOOKED stamp.
import { rng } from '../world/layout.js';
import { drawMoviePoster } from '../world/textures.js';
import { MOVIES } from '../world/theatres.js';

function drawTheatreMap(cv, { layout, seat, seats, previewSeat }) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = 220, H = 190;
  cv.width = W * dpr; cv.height = H * dpr;
  const c = cv.getContext('2d');
  c.scale(dpr, dpr);

  c.fillStyle = '#11194f';
  c.beginPath(); c.roundRect(8, 8, W - 16, H - 16, 14); c.fill();
  c.strokeStyle = 'rgba(170,195,255,0.55)';
  c.lineWidth = 1.5;
  c.stroke();

  if (layout && layout.ROWS) {
    const selList = Array.isArray(seats) && seats.length ? seats : (seat ? [seat] : []);
    const active = previewSeat || seat || selList[0];
    const selKeys = new Set(selList.map((s) => `${s.row}:${s.col}`));
    const activeKey = active ? `${active.row}:${active.col}` : '';
    const rows = layout.ROWS;
    const totalCols = layout.HALL.totalCols || 28;
    const padX = 24, padTop = 20, padBot = 36;
    const cellW = (W - padX * 2) / totalCols;
    const cellH = Math.min(8.5, (H - padTop - padBot) / Math.max(1, rows.length));
    const totalRowsH = rows.length * cellH;
    const y0 = padTop + Math.max(0, (H - padTop - padBot - totalRowsH) * 0.45);

    const selPts = [];
    let activePt = null;
    rows.forEach((r, rIdx) => {
      const y = y0 + rIdx * cellH;
      for (const col of r.cols) {
        const x = padX + (col - 1) * cellW;
        const isAvail = r.avail?.includes(col);
        const key = `${r.row}:${col}`;
        const isSel = selKeys.has(key);
        c.fillStyle = isSel ? (key === activeKey ? '#ff8a1f' : '#ffd24c') : isAvail ? '#22c38e' : 'rgba(255,255,255,0.22)';
        c.fillRect(x + 0.5, y + 0.5, Math.max(2, cellW - 1.2), Math.max(2, cellH - 1.4));
        if (isSel) {
          const pt = [x + cellW / 2, y + cellH / 2];
          selPts.push(pt);
          if (key === activeKey) activePt = pt;
        }
      }
    });

    const scrY = H - 22;
    c.beginPath();
    c.moveTo(W * 0.28, scrY); c.lineTo(W * 0.72, scrY); c.lineTo(W * 0.76, scrY + 5); c.lineTo(W * 0.24, scrY + 5);
    c.closePath();
    c.fillStyle = '#7ad7ff'; c.fill();

    const sightPts = activePt ? [activePt] : (selPts.length ? selPts : [[W / 2, 26]]);
    c.strokeStyle = 'rgba(255, 160, 60, 0.8)'; c.lineWidth = 1.4; c.setLineDash([3, 3]);
    for (const [sx, sy] of sightPts) {
      c.beginPath(); c.moveTo(sx, sy); c.lineTo(W / 2, scrY); c.stroke();
    }
    c.setLineDash([]);

    for (const [sx, sy] of selPts) {
      const isAct = activePt && sx === activePt[0] && sy === activePt[1];
      c.shadowColor = isAct ? '#ff7a1a' : '#f3c34b'; c.shadowBlur = isAct ? 10 : 5;
      c.fillStyle = isAct ? '#ff922b' : '#ffd24c';
      const sz = isAct ? 8 : 6;
      c.fillRect(sx - sz / 2, sy - sz / 2, sz, sz);
      c.shadowBlur = 0; c.strokeStyle = '#fff'; c.lineWidth = isAct ? 1.4 : 0.9;
      c.strokeRect(sx - sz / 2, sy - sz / 2, sz, sz);
    }
  }
}

function drawBarcode(cv, seed) {
  const W = 300, H = 60;
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
  const R = rng(seed);
  let x = 4;
  while (x < W - 4) {
    const w = 1 + Math.floor(R() * 4);
    if (R() > 0.38) { c.fillStyle = '#111'; c.fillRect(x, 0, w, H); }
    x += w + 1;
  }
}

export function createTicket(wrap) {
  wrap.innerHTML = '<div class="tk-float"><div class="tk-tilt"></div></div>';
  const tilt = wrap.querySelector('.tk-tilt');
  let card = null, shown = false;
  let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;

  function onMove(e) {
    if (!card) return;
    const r = card.getBoundingClientRect();
    tx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width * 0.9)));
    ty = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height * 1.6)));
  }
  function loop() {
    raf = requestAnimationFrame(loop);
    cx += (tx - cx) * 0.08; cy += (ty - cy) * 0.08;
    tilt.style.transform = `rotateY(${(cx * 13).toFixed(2)}deg) rotateX(${(-cy * 10).toFixed(2)}deg)`;
    if (card) {
      card.style.setProperty('--gx', `${(50 + cx * 50).toFixed(1)}%`);
      card.style.setProperty('--gy', `${(40 + cy * 50).toFixed(1)}%`);
      card.style.setProperty('--sx', `${(50 + cx * 60).toFixed(1)}%`);
      card.style.setProperty('--sy', `${(50 + cy * 40).toFixed(1)}%`);
    }
  }
  window.addEventListener('pointermove', onMove);

  function build(d) {
    const el = document.createElement('div');
    el.className = 'ticket';
    el.innerHTML = `
      <div class="t-main">
        <div class="t-head">
          <div class="t-poster"><canvas></canvas></div>
          <div class="t-meta">
            <div class="t-kick">${d.kicker}</div>
            <div class="t-ttl">${d.movieTitle || d.title}</div>
            <div class="t-sub">${d.showtimeLine || ''}</div>
          </div>
        </div>
        <div class="t-rule"></div>
        <div class="t-grid">${d.fields.map(([k, v]) => `<div class="t-f"><small>${k}</small><b>${v}</b></div>`).join('')}</div>
        <div class="t-venue">${d.venue}</div>
      </div>
      <div class="t-stub">
        <div class="t-map"><canvas></canvas></div>
        <div class="t-qty">${d.qty}</div>
        <div class="t-bar"><canvas></canvas></div>
        <div class="t-credit">${d.credit}</div>
      </div>
      <div class="t-edge"></div>
      <div class="t-sheen"></div><div class="t-scan"></div><div class="t-glare"></div>
      <div class="stamp">BOOKED</div>`;
    drawMoviePoster(el.querySelector('.t-poster canvas'), d.movie || MOVIES.mayan, d.badge || '4K LASER');
    drawTheatreMap(el.querySelector('.t-map canvas'), d.map);
    drawBarcode(el.querySelector('.t-bar canvas'), d.seed || 7);
    return el;
  }

  return {
    get shown() { return shown; },
    updateMap(mapData) {
      const cv = card?.querySelector('.t-map canvas');
      if (cv && mapData) drawTheatreMap(cv, mapData);
    },
    show(d, { docked = false } = {}) {
      if (card) card.remove();
      card = build(d);
      tilt.appendChild(card);
      void card.offsetWidth;
      card.classList.add('in');
      wrap.classList.toggle('docked', !!docked);
      wrap.classList.add('on');
      shown = true;
      if (!raf) loop();
    },
    hide({ glitch = true } = {}) {
      return new Promise((res) => {
        if (!card) { wrap.classList.remove('docked', 'on'); res(); return; }
        const c = card;
        shown = false;
        wrap.classList.remove('on');
        if (!glitch) { c.remove(); if (card === c) card = null; wrap.classList.remove('docked'); res(); return; }
        c.classList.remove('in');
        c.style.opacity = '1';
        void c.offsetWidth;
        c.classList.add('out');
        setTimeout(() => { c.remove(); if (card === c) card = null; wrap.classList.remove('docked'); res(); }, 760);
      });
    },
    booked(d) {
      this.show({ ...d }, { docked: false });
      card.classList.add('booked');
      setTimeout(() => card && card.querySelector('.stamp').classList.add('on'), 900);
    },
  };
}
