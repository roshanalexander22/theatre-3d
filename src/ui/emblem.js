// Cinema 3D emblem: tilted multi-color prism ribbons framing a luminous cinema aperture/star.
// Mirrors drawEmblem() in textures.js so 2D UI and 3D signage match cleanly.
import { EMBLEM_COLORS } from '../world/textures.js';

export function emblemSVG({ cap = '' } = {}) {
  const ribbons = [[-34, -40, 30, -18], [-26, -14, 38, 8], [-36, 10, 28, 32], [-22, 34, 30, 54]];
  let defs = '', body = '';
  ribbons.forEach(([x0, y0, x1, y1], i) => {
    const pts = `${x0},${y0} ${x1},${y1} ${x1 - 10},${y1 + 16} ${x0 - 10},${y0 + 16}`;
    defs += `<clipPath id="er${i}"><polygon points="${pts}"/></clipPath>`;
    let dots = '';
    for (let k = 0; k < 7; k++) dots += `<rect x="${x0 + 4 + k * 9}" y="${y0 + 4 + k * 3.2}" width="3" height="3" fill="rgba(255,255,255,.5)"/>`;
    for (let k = 0; k < 7; k++) dots += `<rect x="${x0 + k * 9}" y="${y0 + 10 + k * 3.2}" width="2.4" height="2.4" fill="rgba(0,0,0,.18)"/>`;
    body += `<polygon points="${pts}" fill="${EMBLEM_COLORS[i]}"/><g clip-path="url(#er${i})">${dots}</g>`;
  });
  body += `<polygon points="22,-46 36,-46 30,58 16,58" fill="${EMBLEM_COLORS[4]}"/>`;
  // cinema aperture lens badge (replaces football)
  body += `<circle cx="40" cy="30" r="11.5" fill="#fff" stroke="#1b2236" stroke-width="2.4"/>`;
  body += `<polygon points="36.5,24.5 46,30 36.5,35.5" fill="#1b2236"/>`;
  const capTxt = cap ? `<text x="0" y="86" text-anchor="middle" font-family="Inter Variable, Inter, sans-serif" font-weight="800" font-size="17" letter-spacing="1.5" fill="currentColor">${cap}</text>` : '';
  return `<svg viewBox="-60 -62 120 ${cap ? 156 : 130}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>${defs}</defs>${body}${capTxt}</svg>`;
}

export function mountEmblems(root = document) {
  root.querySelectorAll('.emblem').forEach((el) => { el.innerHTML = emblemSVG(); });
}
