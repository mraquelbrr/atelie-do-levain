// Ferramentas pequenas usadas em todo o app: HTML seguro, datas e textos.

export class Html { constructor(s) { this.s = s; } toString() { return this.s; } }
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const parte = v => v == null || v === false ? '' : v instanceof Html ? v.s : Array.isArray(v) ? v.map(parte).join('') : esc(v);
/** Monta HTML escapando tudo o que vem da pessoa. */
export const h = (t, ...v) => new Html(t.reduce((a, s, i) => a + s + (i < v.length ? parte(v[i]) : ''), ''));
export const cru = s => new Html(s);

let n = 0;
export const novoId = () => Date.now().toString(36) + '-' + (n++).toString(36) + Math.random().toString(36).slice(2, 7);

const p2 = x => String(x).padStart(2, '0');
/** Data local no formato 2026-12-22T20:00 */
export const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
export const dia = d => iso(d).slice(0, 10);
export const data = s => { const [a, b = '00:00'] = s.split('T'); const [y, m, d] = a.split('-').map(Number); const [hh, mm] = b.split(':').map(Number); return new Date(y, m - 1, d, hh, mm); };
export const somaMin = (d, m) => new Date(d.getTime() + m * 60000);
export const somaDias = (d, q) => { const x = new Date(d); x.setDate(x.getDate() + q); return x; };

export const hora = s => { const [hh, mm] = s.slice(11, 16).split(':'); return `${+hh}h${mm === '00' ? '' : mm}`; };
export const diaCurto = s => `${s.slice(8, 10)}/${s.slice(5, 7)}`;
export const diaLongo = d => { const t = d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }); return t[0].toUpperCase() + t.slice(1); };
export function diaRelativo(s, agora) {
  const k = s.slice(0, 10);
  if (k === dia(agora)) return 'hoje';
  if (k === dia(somaDias(agora, -1))) return 'ontem';
  if (k === dia(somaDias(agora, 1))) return 'amanhã';
  return diaCurto(s);
}
/** "hoje, 20h" ou "22/12, hora não anotada" */
export const quandoTexto = (ev, agora) => {
  const d = diaRelativo(ev.quando, agora);
  if (ev.precisao === 'dia') return `${d}, hora não anotada`;
  return `${d}, ${ev.precisao === 'aprox' ? 'por volta das ' : ''}${hora(ev.quando)}`;
};
/** Duração arredondada para baixo, de 5 em 5 minutos na primeira hora e depois de 10 em 10. */
export function duracao(min) {
  if (min < 5) return 'poucos minutos';
  if (min < 60) return `${Math.floor(min / 5) * 5} min`;
  const h = Math.floor(min / 60), m = Math.floor(min % 60 / 10) * 10;
  return h >= 72 ? `${Math.floor(h / 24)} dias` : `${h} h${m ? ` ${m} min` : ''}`;
}
export const num = (x, casas = 1) => Number(x).toLocaleString('pt-BR', { maximumFractionDigits: casas });
export const normal = s => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[“”‘’"']/g, ' ').replace(/\s+/g, ' ').trim();

/** Reconhece a rede de um link pelo endereço. Não abre nem consulta o site. */
const REDES = [['TikTok', /(^|\.)tiktok\.com$/], ['Instagram', /(^|\.)(instagram\.com|instagr\.am)$/], ['Pinterest', /(^|\.)(pinterest\.[a-z]{2,3}(\.[a-z]{2})?|pin\.it)$/], ['YouTube', /(^|\.)(youtube\.com|youtu\.be)$/]];
export function rede(url) {
  try { const s = new URL(url).hostname; return REDES.find(([, r]) => r.test(s))?.[0] || ''; } catch { return ''; }
}
/** O botão Compartilhar às vezes copia uma frase com o endereço no meio: fica só o endereço. */
export const acharEndereco = t => (String(t).match(/https?:\/\/[^\s<>"]+/i)?.[0] || String(t)).trim();
