// Production 2D BookMyShow Seat Chart Drawer:
// Renders the exact 2D seat chart directly from the active compiled 3D `layout`
// with real-time 2-way hover and click synchronization.
import { money } from '../config.js';

const $ = (s) => document.querySelector(s);

export function createBlueprint({ onSelectSeat, onHoverSeat }) {
  const panel = $('#blueprint');
  const grid = $('#bpGrid');
  const titleEl = $('#bpTitle');
  const formatEl = $('#bpFormat');
  const closeBtn = $('#bpClose');

  let seatEls = new Map();

  closeBtn.onclick = () => toggle(false);

  function renderLayout(layout, selectedSeats = []) {
    const selList = Array.isArray(selectedSeats) ? selectedSeats : (selectedSeats ? [selectedSeats] : []);
    const selSet = new Set(selList.map((s) => s.i));
    formatEl.textContent = layout.HALL.profile.badge;
    titleEl.textContent = layout.HALL.spec.name;
    seatEls = new Map();
    const totalCols = layout.HALL.totalCols || 28;

    let html = '';
    let lastTier = null;
    layout.ROWS.forEach((r) => {
      if (r.tier !== lastTier) {
        lastTier = r.tier;
        const tMeta = layout.HALL.spec.tiers[r.tier];
        html += `<div class="bp-sec">${money(tMeta.price)} ${tMeta.name}</div>`;
      }
      const seatByCol = new Map();
      (r.seats || []).forEach((s) => seatByCol.set(s.col, s));

      html += `<div class="bp-row">`;
      html += `<span class="bp-rl">${r.row}</span>`;
      html += `<div class="bp-cells" style="grid-template-columns:repeat(${totalCols}, minmax(13px, 1fr))">`;
      for (let c = 1; c <= totalCols; c++) {
        const s = seatByCol.get(c);
        if (!s) {
          html += `<span class="bp-gap"></span>`;
        } else {
          const sel = selSet.has(s.i);
          const cls = sel ? 'sel' : s.free ? 'avail' : 'sold';
          html += `<button type="button" class="bp-seat ${cls}" data-si="${s.i}" title="Row ${r.row} · Seat ${s.num} (${s.free ? 'Available' : 'Sold'})">${s.num}</button>`;
        }
      }
      html += `</div></div>`;
    });

    html += `
      <div class="bp-screen">
        <div class="bp-trap"></div>
        <div class="bp-eyes">All eyes this way please</div>
      </div>
    `;
    grid.innerHTML = html;

    grid.querySelectorAll('.bp-seat').forEach((btn) => {
      const si = Number(btn.dataset.si);
      seatEls.set(si, btn);
      const seat = layout.SEATS[si];
      btn.addEventListener('pointerenter', () => onHoverSeat && onHoverSeat(seat));
      btn.addEventListener('pointerleave', () => onHoverSeat && onHoverSeat(null));
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        onSelectSeat && onSelectSeat(seat);
      });
    });
  }

  function highlightHover(seat) {
    seatEls.forEach((el) => el.classList.remove('hover3d'));
    if (seat && seatEls.has(seat.i)) seatEls.get(seat.i).classList.add('hover3d');
  }

  function highlightSelected(seats) {
    seatEls.forEach((el) => el.classList.remove('sel'));
    const list = Array.isArray(seats) ? seats : (seats ? [seats] : []);
    for (const s of list) {
      if (s && seatEls.has(s.i)) seatEls.get(s.i).classList.add('sel');
    }
  }

  function toggle(force) {
    const on = force !== undefined ? force : !panel.classList.contains('on');
    panel.classList.toggle('on', on);
    $('#toggle2d')?.classList.toggle('active', on);
    return on;
  }

  return {
    renderLayout,
    highlightHover,
    highlightSelected,
    toggle,
    get isOpen() { return panel.classList.contains('on'); },
  };
}
