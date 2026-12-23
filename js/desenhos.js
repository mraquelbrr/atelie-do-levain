// Desenhos aprovados no Caderno visual: carimbo e ramo.
export const CARIMBO = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47.500" fill="#FBF7EE" stroke="#9C3D22" stroke-width="2"/><defs><path id="anel" d="M50 50m-37 0a37 37 0 1 1 74 0a37 37 0 1 1 -74 0"/></defs><text font-size="8.200" letter-spacing="1" fill="#9C3D22" style="font-family:'Instrument Sans',sans-serif;font-weight:700"><textPath href="#anel" textLength="231" lengthAdjust="spacing">ATELIÊ DO LEVAIN · FERMENTAÇÃO NATURAL · </textPath></text><circle cx="50" cy="50" r="30" fill="none" stroke="#9C3D22" stroke-width="1.600"/><g transform="translate(50 50) scale(0.650)"><g fill="none" stroke="#9C3D22" stroke-width="3.6" stroke-linecap="round"><path d="M0 34C3 12-3-12 0-34"/><path d="M0 -14q7.5 -3 15 -14M0 -14q-7.5 -3 -15 -14"/><path d="M0 0q10.0 -3 20 -14M0 0q-10.0 -3 -20 -14"/><path d="M0 14q10.0 -3 20 -14M0 14q-10.0 -3 -20 -14"/><path d="M0 28q7.5 -3 15 -14M0 28q-7.5 -3 -15 -14"/></g></g></svg>`;
export const RAMO = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" fill="none" stroke="currentColor" stroke-width="2.5"/><g transform="translate(50 50) scale(.95)" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"><path d="M0 34C3 12-3-12 0-34"/><path d="M0 -14q7.5 -3 15 -14M0 -14q-7.5 -3 -15 -14"/><path d="M0 0q10.0 -3 20 -14M0 0q-10.0 -3 -20 -14"/><path d="M0 14q10.0 -3 20 -14M0 14q-10.0 -3 -20 -14"/><path d="M0 28q7.5 -3 15 -14M0 28q-7.5 -3 -15 -14"/></g></svg>`;

/* Pote do levain, desenhado à mão. A altura vem do nível anotado; a linha tracejada é a marca do pote.
   O rosto acompanha a situação escrita ao lado, que é a informação de verdade. */
const VIDRO = 'M28 37C26 43 18 45 17 55C15 73 16 92 18 107C19 116 26 119 36 119C50 121 64 120 76 119C86 118 91 114 92 105C94 88 94 71 92 54C91 45 85 43 83 37';
const ROSTOS = {
  'Recém-alimentado': ['M43 0q4 3.4 8 0M61 0q4 3.4 8 0', 'M52 7q4 3.6 8 0'],
  'Em crescimento': ['', 'M50 6q6 6.4 12 0'],
  'Próximo do pico': ['M43 1q4-4.6 8 0M61 1q4-4.6 8 0', 'M49 5.5q7 9.5 14 0z'],
  'Após o pico': ['M43 0h8M61 0h8', 'M53 8q3-1.8 6 0'],
};
export function desenharPote(status, alt = 0, bolhas = false) {
  const y = 90 - alt, [olhos, boca] = ROSTOS[status] || ['', 'M52 7.5q4 .8 8 0'], c = alt > 25 ? 70 : 101; // o rosto não cruza a linha
  const b = [[30, 112, 2.2], [81, 108, 2.8], [77, 97, 1.8], [28, 101, 1.6], ...(alt > 10 ? [[34, y + 10, 2.6], [74, y + 12, 2.2], [55, y + 7, 1.7]] : [])];
  return `<svg class="pote" width="112" height="128" viewBox="0 0 110 126" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"><defs><clipPath id="vidro"><path d="${VIDRO}z"/></clipPath></defs>
<g clip-path="url(#vidro)"><path d="M10 ${y + 1}q12-4 24-.6t25 .4t24-.8t18 1V126H10z" fill="#E3C68C"/><path d="M14 ${y + 1}q10-3.4 20-.6t25 .4t24-.8t14 1" stroke="#2B2521" stroke-width="1.4"/>${bolhas || alt ? b.map(([x, v, r]) => `<circle cx="${x}" cy="${v}" r="${r}" fill="#FBF7EE" stroke="#9C3D22" stroke-width="1"/>`).join('') : ''}</g>
<path d="${VIDRO}" stroke="#2B2521" stroke-width="2.2"/><path d="M24 57c-1.6 8-1.8 14-1.4 21" stroke="#2B2521" stroke-width="1.3" opacity=".45"/>
<path d="M13 90.5c14-1.2 28 .8 42 0s28-.8 42 .4" stroke="#9C3D22" stroke-width="1.8" stroke-dasharray="5 4"/>
<path d="M23 36c-5-2-6 3-9 5c2 3 5 2 8 1c3 3 6 3 9 1c4 3 8 3 11 0c4 3 8 3 12 0c4 3 8 3 12 0c4 3 8 2 10-1c3 2 7 2 9 0c3 1 7 1 9-2c-4-1-5-5-9-4C89 22 84 13 70 10C58 8 44 8 35 12C25 16 21 25 23 36z" fill="#FFFFFF" stroke="#2B2521" stroke-width="2"/>
<path d="M36 14c-3 6-4 13-4 20M48 10c-1 8-2 16-1 24M62 10c1 8 2 16 1 24M74 13c4 6 5 13 5 20M25 25c18-4 40-4 60 0M29 17c16-4 35-4 50 0" stroke="#24503F" stroke-width="1" opacity=".55"/>
<path d="M22 36c20 3.4 44 3.4 65 0M57 38c-6-5-11-3-10 0s6 2 10 0c5-5 11-4 10 0s-6 2-10 0M56 39l-4 8M58 39l5 7" stroke="#9C3D22" stroke-width="1.8"/>
<g transform="translate(-1 ${c})" stroke="#2B2521" stroke-width="1.9">${olhos ? `<path d="${olhos}"/>` : '<g fill="#2B2521" stroke="none"><ellipse cx="47" cy="0" rx="1.9" ry="2.4"/><ellipse cx="65" cy="0" rx="1.9" ry="2.4"/></g>'}<path d="${boca}"${boca.endsWith('z') ? ' fill="#9C3D22"' : ''}/></g></svg>`;
}
