// Identidade visual: peças para baixar e o cartãozinho de presente, montado neste aparelho com o nome do levain.
export const PECAS = [
  ['Carimbos', '', [['carimbo-verde', 'Carimbo verde'], ['carimbo-terracota', 'Carimbo terracota'], ['carimbo-escuro', 'Carimbo escuro'], ['carimbo-claro', 'Carimbo claro', 'escuro']]],
  ['Assinaturas', '', [['assinatura-verde', 'Assinatura verde'], ['assinatura-terracota', 'Assinatura terracota'], ['assinatura-escuro', 'Assinatura escura'], ['assinatura-claro', 'Assinatura clara', 'escuro'], ['monograma', 'Monograma']]],
  ['Adesivos', '', [['selo-pao', 'Pão'], ['selo-palha', 'Palha'], ['selo-verde', 'Verde'], ['selo-terracota', 'Terracota']]],
  ['Potinhos', '', [['pote-recem-alimentado', 'Barriga cheia'], ['pote-crescendo', 'Crescendo'], ['pote-no-pico', 'No pico'], ['pote-com-fome', 'Com fome'], ['pote-tranquilo', 'Tranquilo']]],
  ['Estampas', 'A imagem sai no tamanho de papel de parede do celular.', [['estampa-clara', 'Clara', 'cheio'], ['estampa-verde', 'Verde', 'cheio'], ['estampa-palha', 'Palha', 'cheio']]],
];
export const CORES = [['#24503F', 'Verde de capa', 1], ['#9C3D22', 'Tinta terracota', 1], ['#E3C68C', 'Palha'], ['#FBF7EE', 'Folha de caderno'], ['#2B2521', 'Tinta', 1], ['#4C6B2F', 'Oliva', 1]];

const lerSvg = async n => { const r = await fetch(`img/marca/${n}.svg`); if (!r.ok) throw new Error('peça'); return r.text(); };
/** O Safari só desenha um SVG na tela se ele tiver largura e altura. */
const imagem = (s, w, h) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('imagem')); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s.replace('<svg ', `<svg width="${w}" height="${h}" `)); });
const tela = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const png = c => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('png')), 'image/png'));

/** No celular abre a folha de compartilhar, que tem "Salvar imagem". No computador, baixa o arquivo. */
export async function entregar(blob, nome) {
  const arq = new File([blob], nome, { type: blob.type });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [arq] })) {
    try { await navigator.share({ files: [arq] }); return false; } catch (x) { if (x.name === 'AbortError') return false; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); return true;
}
export async function peca(nome, tipo) {
  const s = await lerSvg(nome); if (tipo === 'svg') return entregar(new Blob([s], { type: 'image/svg+xml' }), nome + '.svg');
  const [, w, h] = s.match(/viewBox="[\d.]+ 0 ([\d.]+) ([\d.]+)"/).map(Number), estampa = nome.startsWith('estampa');
  const W = estampa ? 270 : nome.startsWith('assinatura') ? 2000 : 1400, H = Math.round(W * h / w), im = await imagem(s, W, H);
  const [c, x] = estampa ? tela(1080, 1920) : tela(W, H);
  for (let i = 0; i < c.width; i += W) for (let j = 0; j < c.height; j += H) x.drawImage(im, i, j, W, H);
  return entregar(await png(c), nome + '.png');
}

/* ---------- Cartãozinho, 9 x 13 cm. As medidas abaixo estão em milímetros. ---------- */
const K = 1360 / 90, CREME = '#FDF9F1', ROSA = '#F7E4DA', ROSADO = '#D98F7A', RENDA = '#E3B5A5', BARRO = '#B4604B', MARROM = '#6A5145', VERDE = '#24503F';
const CORACAO = 'M0 4C-7-1-5-7-1.8-6.2C-.6-5.9 0-4.6 0-3.8C0-4.6 .6-5.9 1.8-6.2C5-7 7-1 0 4Z';
const SERIFA = 'Newsreader, Georgia, serif', TEXTO = '"Instrument Sans", system-ui, sans-serif', MM = 25.4 / 96;
const trocar = (s, d) => Object.entries(d).reduce((t, [a, b]) => t.replaceAll(a, b), s);
// A letra é escolhida no tamanho real e depois reduzida: a Newsreader muda de desenho conforme o tamanho.
const letra = (x, estilo, pt, fam, cor) => { x.font = `${estilo} ${pt * 96 / 72}px ${fam}`; x.fillStyle = cor; };
const largura = (x, t) => x.measureText(t).width * MM;
const escrever = (x, t, a, b) => { x.save(); x.translate(a, b); x.scale(MM, MM); x.fillText(t, 0, 0); x.restore(); };
function coracao(x, cx, cy, t) { x.save(); x.translate(cx, cy); x.scale(t / 13, t / 13); x.fillStyle = ROSADO; x.fill(new Path2D(CORACAO)); x.restore(); }
function renda(x, w, h, r = 3.4, W = 90, H = 130) {
  const X = (W - w) / 2, Y = (H - h) / 2, nx = Math.round((w - 2 * r) / (r * 1.7)), ny = Math.round((h - 2 * r) / (r * 1.7)), p = [];
  for (let i = 0; i <= nx; i++) { const a = X + r + (w - 2 * r) * i / nx; p.push([a, Y + r], [a, Y + h - r]); }
  for (let i = 1; i < ny; i++) { const b = Y + r + (h - 2 * r) * i / ny; p.push([X + r, b], [X + w - r, b]); }
  for (const [m, cor] of [[.3, RENDA], [0, '#FFFFFF']]) { x.fillStyle = cor; for (const [a, b] of p) { x.beginPath(); x.arc(a, b, r + m, 0, 7); x.fill(); } }
  x.fillRect(X + r, Y + r, w - 2 * r, h - 2 * r);
  x.strokeStyle = RENDA; x.lineWidth = .3; x.setLineDash([1.2, 1]); caixa(x, X + r + 1.6, Y + r + 1.6, w - 2 * r - 3.2, h - 2 * r - 3.2, 3); x.stroke(); x.setLineDash([]);
}
function caixa(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
function linhas(x, t, larg) {
  const l = ['']; for (const p of t.split(' ')) { const n = l.length - 1, j = l[n] ? l[n] + ' ' + p : p; if (l[n] && largura(x, j) > larg) l.push(p); else l[n] = j; }
  return l;
}
async function fundo(W = 90, H = 130, px = [1360, 1964]) {
  const cor = '#C3CDB2', s = trocar(await lerSvg('estampa-clara'), { '#FBF7EE': CREME, '#24503F': cor }).replace('</svg>', [32, 92].map(y => `<path transform="translate(60 ${y}) scale(.75)" fill="#EBBFAF" d="${CORACAO}"/>`).join('') + '</svg>');
  const [c, x] = tela(...px), im = await imagem(s, 453, 453); x.scale(px[0] / W, px[0] / W);
  for (let i = 0; i < W; i += 30) for (let j = -10; j < H; j += 30) x.drawImage(im, i, j, 30.05, 30.05);
  x.textBaseline = 'alphabetic'; return [c, x];
}
/** Desenha frente e verso com o nome guardado no aparelho. */
export async function cartaozinho(l) {
  const ela = l.artigo === 'a', o = ela ? 'a' : 'o', ele = ela ? 'ela' : 'ele';
  await Promise.all([`italic 500 40px Newsreader`, `italic 600 40px Newsreader`, `400 40px "Instrument Sans"`].map(f => document.fonts.load(f, 'Aã').catch(() => {})));
  const bochechas = [38, 72].map(a => `<ellipse cx="${a}" cy="104" rx="4.4" ry="2.9" fill="${ROSADO}" opacity=".6"/>`).join('');
  const pote = await imagem(trocar(await lerSvg('pote-crescendo'), { '#2B2521': MARROM, '#9C3D22': '#C4705A', '#E3C68C': '#F0D9AA' }).replace('<g transform="translate(-1 ', bochechas + '<g transform="translate(-1 '), 624, 756);
  const [f, x] = await fundo(); renda(x, 70, 104); x.drawImage(pote, 27, 25.5, 36, 43.6); x.textAlign = 'center';
  letra(x, 'italic 500', 14, SERIFA, MARROM); escrever(x, `Ess${ela ? 'a' : 'e'} é ${o}`, 45, 75.5);
  let pt = 25; do letra(x, 'italic 600', pt, SERIFA, BARRO); while (largura(x, l.nome) > 55 && (pt -= .5) > 8); escrever(x, l.nome, 45, 84);
  coracao(x, 45, 91.6, 3.8); letra(x, 'italic 500', 11.5, SERIFA, MARROM); escrever(x, `cuide bem d${ele}`, 45, 98.8); escrever(x, 'que sai pão bom', 45, 104.3);

  const [v, y] = await fundo(); renda(y, 80, 120); y.textAlign = 'center'; letra(y, 'italic 600', 17, SERIFA, BARRO); escrever(y, `Como cuidar d${ele}`, 45, 19);
  y.textAlign = 'left'; let b = 27.7;
  for (const [t, d] of [['Dê comida', `20\u00a0g d${ele}, 40\u00a0g de farinha de trigo e 40\u00a0g de água. É\u00a0só misturar.`], ['Espere crescer', `Deixe na bancada, com a tampa solta, até ${ele} subir e encher de bolhas.`], ['Guarde um pouco', `Antes de fazer o pão, separe 20\u00a0g. É\u00a0assim que ${ele} continua viv${o}.`], ['Sem tempo para pão?', 'Geladeira, tampa fechada e comida uma vez por semana.']]) {
    coracao(y, 16.2, b - .9, 4.2); letra(y, 'italic 600', 12, SERIFA, VERDE); escrever(y, t, 21, b); letra(y, '400', 8.8, TEXTO, MARROM);
    const ls = linhas(y, d, 55); ls.forEach((q, i) => escrever(y, q, 21, b + 4.6 + i * 4.1)); b += 7.4 + ls.length * 4.1;
  }
  y.fillStyle = ROSA; caixa(y, 14, 87.4, 62, 11.2, 3); y.fill(); y.textAlign = 'center'; letra(y, '400', 8.4, TEXTO, MARROM); escrever(y, 'Apareceu mofo ou mancha rosa ou', 45, 92); escrever(y, 'laranja? Jogue tudo fora e não prove.', 45, 96);
  y.textAlign = 'left'; letra(y, 'italic 500', 11, SERIFA, MARROM); y.strokeStyle = ROSADO; y.lineWidth = .25; y.setLineDash([.9, .7]);
  for (const [t, q] of [['Para', 107.4], ['Com carinho,', 114.3]]) { escrever(y, t, 14, q); y.beginPath(); y.moveTo(16 + largura(y, t), q + 1.1); y.lineTo(76, q + 1.1); y.stroke(); }
  return { frente: await png(f), verso: await png(v) };
}
let guardado = { chave: '' };
/** Coloca o cartãozinho na tela e deixa a imagem pronta para o toque em Salvar. */
export async function mostrarCartao(raiz, l) {
  const ims = raiz.querySelectorAll('img[data-cartao]:not([src])'); if (!ims.length || !l?.nome) return;
  const chave = l.artigo + l.nome;
  if (guardado.chave !== chave) { guardado = { chave, pronto: cartaozinho(l) }; guardado.pronto.catch(() => { guardado = { chave: '' }; }); }
  try { const p = await guardado.pronto; ims.forEach(i => { const u = URL.createObjectURL(p[i.dataset.cartao]); i.onload = () => URL.revokeObjectURL(u); i.src = u; }); }
  catch (x) { console.error(x); ims.forEach(i => { i.alt = 'Não consegui montar o cartão agora. Abra esta tela de novo com internet.'; }); }
}
export const baixarCartao = async lado => entregar((await guardado.pronto)[lado], `cartaozinho-${lado}.png`);

/* ---------- Etiquetinha quadrada, 6 x 6 cm ---------- */
async function etiqueta(tipo) {
  await Promise.all(['italic 500 40px Newsreader', 'italic 600 40px Newsreader'].map(f => document.fonts.load(f, 'Aã').catch(() => {})));
  const [c, x] = await fundo(60, 60, [1080, 1080]); renda(x, 50, 50, 2.6, 60, 60); x.textAlign = 'center';
  letra(x, 'italic 500', 15, SERIFA, MARROM); escrever(x, 'feito com', 30, 22.5);
  letra(x, 'italic 600', 34, SERIFA, BARRO); escrever(x, 'amor', 30, 33.5);
  if (tipo === 'amor') coracao(x, 30, 42, 6); else { letra(x, 'italic 500', 15, SERIFA, MARROM); escrever(x, 'e levain', 30, 41.5); coracao(x, 30, 47.4, 3.6); }
  return png(c);
}
const etiquetas = {}, pegar = t => etiquetas[t] ||= etiqueta(t).catch(x => { delete etiquetas[t]; throw x; });
export function mostrarEtiquetas(raiz) {
  raiz.querySelectorAll('img[data-etiqueta]:not([src])').forEach(async i => { try { const u = URL.createObjectURL(await pegar(i.dataset.etiqueta)); i.onload = () => URL.revokeObjectURL(u); i.src = u; } catch (x) { console.error(x); } });
}
export const baixarEtiqueta = async t => entregar(await pegar(t), `feito-com-${t}.png`);
