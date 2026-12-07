// HUD: door-entrance theatre reveal, production BookMyShow header bar, venue/screen popover,
// step header, glass tooltips, category legend, "your seat" pill, actions, back button, and loader.
import { money, MAX_TICKETS } from '../config.js';
import { SHOWTIMES, MOVIES, THEATRES } from '../world/theatres.js';
import { mountEmblems } from './emblem.js';

const $ = (s) => document.querySelector(s);

export function createHud() {
  mountEmblems();
  $('.logo-cap').textContent = 'BOOKMYSHOW 3D';

  const step = $('#step'), tip = $('#tip'), legend = $('#legend'), pill = $('#pill'), seatSwitcher = $('#seatSwitcher');
  const actions = $('#actions'), back = $('#back'), hint = $('#hint');
  const intro = $('#intro'), cinemaBar = $('#cinemaBar'), venuePop = $('#venuePopover'), qtyPop = $('#qtyPopover');
  let stepTimer = 0, curStep = '';

  function closeAllPopovers() {
    venuePop?.classList.remove('on');
    $('#venueSwitchBtn')?.classList.remove('active');
    qtyPop?.classList.remove('on');
    $('#ticketQtyBtn')?.classList.remove('active');
  }

  $('#venueSwitchBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const was = venuePop.classList.contains('on');
    closeAllPopovers();
    if (!was) {
      venuePop.classList.add('on');
      $('#venueSwitchBtn').classList.add('active');
    }
  });
  $('#vpClose')?.addEventListener('click', (e) => {
    e.stopPropagation();
    closeAllPopovers();
  });

  $('#ticketQtyBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const was = qtyPop.classList.contains('on');
    closeAllPopovers();
    if (!was) {
      qtyPop.classList.add('on');
      $('#ticketQtyBtn').classList.add('active');
    }
  });
  $('#qpClose')?.addEventListener('click', (e) => {
    e.stopPropagation();
    closeAllPopovers();
  });

  function setLegendTiers(tiers) {
    legend.innerHTML = tiers.map((t, i) => `
      <div class="lp" style="--c:${t.color};transition-delay:${0.08 * i}s">
        <i></i>${t.name} <span class="lp-left">${t.left} left</span><b>${money(t.price)}</b>
      </div>`).join('');
  }

  function setDoorTitle({ spec, movie, showtime }) {
    $('#intro .door-kicker').textContent = `${spec.name}`;
    $('#intro .t-head').textContent = movie.title.toUpperCase();
    $('#intro .t-line').textContent = `${showtime.time} · ${spec.profile?.badge || showtime.format}`;
  }

  function renderCinemaBar({ spec, profile, movie, activeShowtimeId, onSelectShowtime, onSelectMovie, onSelectTheatre }) {
    const stObj = SHOWTIMES.find((s) => s.id === activeShowtimeId) || SHOWTIMES[3];
    $('#cbMovie').textContent = movie.title;
    $('#cbCert').textContent = `${movie.certificate} · ${movie.language}`;
    $('#cbVenue').textContent = `${spec.name} | ${spec.date} | ${stObj.time}`;

    const stWrap = $('#showtimes');
    stWrap.innerHTML = SHOWTIMES.map((s) => {
      const cls = s.id === activeShowtimeId ? 'selected' : s.status === 'filling' ? 'filling' : 'avail';
      return `<button type="button" class="st-chip ${cls}" data-st="${s.id}">
        <b>${s.time}</b><small>${profile?.id === 'IMAX' ? 'IMAX LASER' : s.format}</small>
      </button>`;
    }).join('');
    stWrap.querySelectorAll('.st-chip').forEach((btn) => {
      btn.onclick = () => onSelectShowtime && onSelectShowtime(btn.dataset.st);
    });

    // Populate clean Venue & Movie cards inside popover
    const vtWrap = $('#vpTheatres');
    if (vtWrap) {
      vtWrap.innerHTML = Object.values(THEATRES).map((t) => `
        <button type="button" class="vp-card ${t.id === spec.id ? 'on' : ''}" data-tid="${t.id}">
          <b>${t.shortName}</b>
          <small>${t.name}</small>
        </button>`).join('');
      vtWrap.querySelectorAll('.vp-card').forEach((btn) => {
        btn.onclick = (e) => {
          e.stopPropagation();
          venuePop.classList.remove('on');
          $('#venueSwitchBtn')?.classList.remove('active');
          onSelectTheatre && onSelectTheatre(btn.dataset.tid);
        };
      });
    }

    const vmWrap = $('#vpMovies');
    if (vmWrap) {
      vmWrap.innerHTML = Object.values(MOVIES).map((m) => `
        <button type="button" class="vp-mchip ${m.id === movie.id ? 'on' : ''}" data-mid="${m.id}">
          <b>${m.shortTitle}</b><small>${m.language}</small>
        </button>`).join('');
      vmWrap.querySelectorAll('.vp-mchip').forEach((btn) => {
        btn.onclick = (e) => {
          e.stopPropagation();
          venuePop.classList.remove('on');
          $('#venueSwitchBtn')?.classList.remove('active');
          onSelectMovie && onSelectMovie(btn.dataset.mid);
        };
      });
    }
  }

  function setTicketQty(targetQty, selectedCount = 0, onSelectQty) {
    const qtyBtn = $('#ticketQtyBtn');
    const displayN = selectedCount > 0 ? selectedCount : targetQty;
    if (qtyBtn) {
      qtyBtn.textContent = displayN === 1 ? '1 Ticket' : `${displayN} Tickets`;
    }
    const qpGrid = $('#qpGrid');
    if (qpGrid && onSelectQty) {
      qpGrid.innerHTML = Array.from({ length: MAX_TICKETS }, (_, i) => i + 1)
        .map((n) => `<button type="button" class="qp-num ${n === targetQty ? 'on' : ''}" data-q="${n}">${n}</button>`)
        .join('');
      qpGrid.querySelectorAll('.qp-num').forEach((btn) => {
        btn.onclick = (e) => {
          e.stopPropagation();
          const n = Number(btn.dataset.q);
          closeAllPopovers();
          onSelectQty(n);
        };
      });
    }
  }

  const api = {
    intro: {
      in() { intro.style.display = ''; intro.classList.remove('out'); intro.classList.add('in'); },
      out() { intro.classList.remove('in'); intro.classList.add('out'); setTimeout(() => { intro.style.display = 'none'; }, 900); },
    },
    setDoorTitle,
    logo(on) { $('.logo').classList.toggle('on', on); },
    bar(on) { cinemaBar.classList.toggle('on', on); },
    closePopovers: closeAllPopovers,
    setTicketQty,
    setCinemaMeta: renderCinemaBar,
    setLegendTiers,
    step(k, t) {
      const key = k + '|' + t;
      if (key === curStep) return;
      curStep = key;
      clearTimeout(stepTimer);
      step.classList.remove('on');
      if (!t) return;
      stepTimer = setTimeout(() => {
        step.querySelector('.step-k').textContent = k;
        step.querySelector('.step-t').textContent = t;
        step.classList.add('on');
      }, 300);
    },
    tip: {
      show(html, x, y, cls = '', { below = false, accent } = {}) {
        tip.className = 'tip on ' + cls + (below ? ' below' : '');
        if (accent) tip.style.setProperty('--accent', accent);
        if (tip._html !== html) { tip.innerHTML = html; tip._html = html; }
        const w = tip.offsetWidth, h = tip.offsetHeight;
        const W = window.innerWidth, H = window.innerHeight;
        x = Math.max(w / 2 + 10, Math.min(W - w / 2 - 10, x));
        y = below ? Math.min(H - h - 10, Math.max(10, y)) : Math.max(h + 10, Math.min(H - 10, y));
        tip.style.left = x + 'px'; tip.style.top = y + 'px';
      },
      hide() { tip.classList.remove('on'); },
      shake() { tip.classList.remove('shake'); void tip.offsetWidth; tip.classList.add('shake'); },
    },
    legend(on) { legend.classList.toggle('on', on); },
    pill(on, small, big, done = false, { count = 1, aboveActions = false } = {}) {
      pill.classList.toggle('on', on);
      pill.classList.toggle('above-actions', !!aboveActions);
      const nEl = pill.querySelector('.pill-n');
      if (nEl) nEl.textContent = String(count);
      if (small !== undefined) pill.querySelector('small').textContent = small;
      if (big !== undefined) {
        const b = pill.querySelector('b');
        if (b.textContent !== big) { b.textContent = big; pill.classList.remove('pop'); void pill.offsetWidth; pill.classList.add('pop'); }
      }
      pill.classList.toggle('done', done);
    },
    actions(list) {
      actions.classList.remove('on');
      clearTimeout(actions._t);
      if (!list || !list.length) return;
      actions._t = setTimeout(() => {
        actions.innerHTML = '';
        for (const a of list) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'btn ' + (a.kind === 'gold' ? 'btn-gold' : 'btn-ghost');
          b.textContent = a.label;
          b.addEventListener('click', (e) => { e.stopPropagation(); if (!actions.classList.contains('on')) return; actions.classList.remove('on'); a.onClick(); });
          actions.appendChild(b);
        }
        void actions.offsetWidth;
        actions.classList.add('on');
      }, a0delay(list));
    },
    back(on, fn) { back.classList.toggle('on', on); back.onclick = fn ? (e) => { e.stopPropagation(); fn(); } : null; },
    seatSwitcher(seats, activeIdx, onPickIdx) {
      if (!seatSwitcher) return;
      if (!seats || seats.length <= 1) {
        seatSwitcher.classList.remove('on');
        seatSwitcher.innerHTML = '';
        return;
      }
      const n = seats.length;
      seatSwitcher.innerHTML = `
        <span class="ss-lbl">View from</span>
        <button type="button" class="ss-nav" data-dir="-1" title="Previous seat (←)">‹</button>
        ${seats.map((s, i) => `<button type="button" class="ss-chip ${i === activeIdx ? 'on' : ''}" data-idx="${i}">${s.row}${s.num}</button>`).join('')}
        <button type="button" class="ss-nav" data-dir="1" title="Next seat (→)">›</button>
      `;
      seatSwitcher.querySelectorAll('.ss-chip').forEach((btn) => {
        btn.onclick = (e) => { e.stopPropagation(); onPickIdx && onPickIdx(Number(btn.dataset.idx)); };
      });
      seatSwitcher.querySelectorAll('.ss-nav').forEach((btn) => {
        btn.onclick = (e) => {
          e.stopPropagation();
          const dir = Number(btn.dataset.dir);
          onPickIdx && onPickIdx((activeIdx + dir + n) % n);
        };
      });
      seatSwitcher.classList.add('on');
    },
    hint(txt) { if (txt) hint.textContent = txt; hint.classList.toggle('on', !!txt); },
    loader(p, label) {
      $('.ld-fill').style.width = Math.round(p * 100) + '%';
      if (label) $('.ld-step').textContent = label;
    },
    loaded() { $('#loader').classList.add('done'); },
  };
  return api;
}

function a0delay(list) { return list.delay !== undefined ? list.delay : 120; }

export const tips = {
  zone(z) {
    return `<div class="r1"><span>Section · Rows ${z.rowLabels[0]}–${z.rowLabels[z.rowLabels.length - 1]}</span><span class="left">${z.left} left</span></div>
      <div class="r2">${z.name}</div>
      <div class="r3"><span>${money(z.fromPrice)}</span><span class="dots"><i style="background:${z.color};color:${z.color}"></i></span></div>`;
  },
  block(b) {
    return `<div class="r1"><span>${b.zoneName} · Rows ${b.rows[0]}–${b.rows[b.rows.length - 1]}</span><span class="left gold">${b.left} left</span></div>
      <div class="r2">${b.id}</div>
      <div class="r3"><span>${money(b.price)}</span></div>`;
  },
  seat(s) {
    return `<div class="r2">Row ${s.row} · Seat ${s.num}</div>
      <div class="r3"><span class="st ${s.free ? '' : 'taken'}"><i></i>${s.free ? 'Available' : 'Sold'}</span><span>${money(s.price)}</span></div>`;
  },
};
