// Fotos: diminui antes de guardar, e coloca cada uma no lugar depois que a tela é desenhada.
import { lerFoto } from './dados.js';

/** Reduz para no máximo 1280 px. Refazer a imagem também tira dados escondidos, como a localização. */
export async function preparar(arq) {
  const u = URL.createObjectURL(arq);
  try {
    const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('imagem')); i.src = u; });
    const k = Math.min(1, 1280 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
    const x = c.getContext('2d'); x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', .8);
  } finally { URL.revokeObjectURL(u); }
}
export function mostrar(raiz) {
  raiz.querySelectorAll('img[data-foto]:not([src])').forEach(async i => {
    let u; try { u = await lerFoto(i.dataset.foto); } catch { /* tratado abaixo */ }
    if (u) i.src = u; else { const s = document.createElement('span'); s.className = 'sem-foto'; s.textContent = 'Foto não encontrada neste aparelho'; i.replaceWith(s); }
  });
}
