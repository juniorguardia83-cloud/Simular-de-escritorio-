'use strict';
// Iconos propios en SVG. Todo este texto es fijo de la app, nunca viene de archivos.
const ICONOS = (() => {
  const trazo = (d, extra = '') => `<path d="${d}" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;
  const ficha = (c1, c2, dentro) => {
    const id = 'g' + c1.slice(1) + c2.slice(1);
    return `<svg viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect x="2" y="2" width="44" height="44" rx="12" fill="url(#${id})"/>${dentro}</svg>`;
  };
  return {
    logo: ficha('#0a1224', '#000000', trazo('M10 13h28v19H10zM18 39h12M24 32v7', ' style="stroke:#4aa8ff"') + '<path d="M26.5 16l-7 9h4.5l-2 6.5L31 21.5h-4.5z" fill="#FFC93C"/>'),
    equipo: ficha('#38bdf8', '#2563eb', trazo('M11 13h26v18H11zM18 37h12M24 31v6')),
    descargas: ficha('#34d399', '#059669', trazo('M24 11v18M16 22l8 8 8-8M13 37h22')),
    navegador: ficha('#22d3ee', '#4f46e5', trazo('M24 11a13 13 0 1 0 .01 0zM11 24h26M24 11c-9 8-9 18 0 26M24 11c9 8 9 18 0 26')),
    terminal: ficha('#334155', '#020617', trazo('M13 16l9 8-9 8M25 33h11')),
    notas: ficha('#fbbf24', '#ea580c', trazo('M15 11h18v26H15zM20 18h8M20 24h8M20 30h5')),
    calculadora: ficha('#a78bfa', '#6d28d9', trazo('M14 11h20v26H14zM19 17h10M19 25h.1M24 25h.1M29 25h.1M19 31h.1M24 31h.1M29 31h.1')),
    pintura: ficha('#f472b6', '#be185d', trazo('M34 12L21 27M18 29c-5 0-3 7-8 8 7 3 14 0 13-5')),
    ajustes: ficha('#94a3b8', '#475569', trazo('M12 16h24M12 24h24M12 32h24') + '<g fill="#fff"><circle cx="30" cy="16" r="4"/><circle cx="18" cy="24" r="4"/><circle cx="28" cy="32" r="4"/></g>'),
    programa: ficha('#2dd4bf', '#0e7490', trazo('M24 11l12 7v12l-12 7-12-7V18zM12 18l12 7 12-7M24 25v12')),
    vacio: ficha('#6366f1', '#1e1b4b', ''),
    carpeta: '<svg viewBox="0 0 48 48"><path d="M4 12a4 4 0 0 1 4-4h11l5 5h16a4 4 0 0 1 4 4v19a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" fill="#f5b301"/><path d="M4 19h40v17a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" fill="#ffd257"/></svg>',
    archivo: '<svg viewBox="0 0 48 48"><path d="M11 4h18l10 10v30H11z" fill="#e2e8f0"/><path d="M29 4v10h10z" fill="#94a3b8"/><path d="M17 24h16M17 31h16" stroke="#64748b" stroke-width="3"/></svg>'
  };
})();
// devuelve el dibujo de un icono; "emoji" permite que las apps de Chispa usen el suyo
function dibujo(nombre, emoji) {
  const s = document.createElement('span');
  s.className = 'img';
  s.innerHTML = ICONOS[emoji ? 'vacio' : nombre] || ICONOS.programa;
  if (emoji) s.append(Object.assign(document.createElement('em'), {textContent: emoji}));
  return s;
}
