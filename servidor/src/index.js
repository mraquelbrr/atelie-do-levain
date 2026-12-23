// Servidor do Ateliê: conversa com a IA e manda os avisos dos timers.
// A IA é a gratuita da Cloudflare. A do Claude, paga, fica em espera até existir o segredo ANTHROPIC_API_KEY.
// Não guarda perguntas nem registros. Dos timers, guarda só o horário e o endereço de aviso do aparelho.
import { DurableObject } from 'cloudflare:workers';
import { responder } from './agente.js';
import { criarChaves, enviarAviso, enderecoDeAviso } from './avisos.js';

const json = (x, status = 200) => Response.json(x, { status });
const resumo = async t => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
async function senhaCerta(req, env) {
  if (!env.SENHA) return false;
  const [a, b] = await Promise.all([resumo((req.headers.get('Authorization') || '').replace(/^Bearer /, '')), resumo(encodeURIComponent(env.SENHA.trim()))]);
  let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0;
}

export default {
  async fetch(req, env, ctx) {
    const origem = req.headers.get('Origin'), cors = { 'Access-Control-Allow-Origin': env.ORIGEM, 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST', Vary: 'Origin' };
    if (origem !== env.ORIGEM) return json({ erro: 'origem' }, 403);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'Access-Control-Max-Age': '86400' } });
    let r;
    try { r = await atender(req, env, ctx); } catch (x) { console.error(x?.name, x?.message); r = json({ erro: 'servidor' }, 500); }
    r = new Response(r.body, r); for (const [k, v] of Object.entries(cors)) r.headers.set(k, v); return r;
  },
};
/** Traduz a falha da IA para um motivo que o app sabe explicar. */
function motivo(x) {
  const t = x?.message || '';
  if (x?.status === 401) return 'chave';
  if (/credit balance/i.test(t)) return 'credito';
  if (/\b(4006|3036)\b|daily free allocation/i.test(t)) return 'cota';
  if ([429, 529].includes(x?.status) || /\b(3040|429)\b|capacity/i.test(t)) return 'ocupado';
  return 'ia';
}
async function atender(req, env, ctx) {
  const casa = env.CASA.get(env.CASA.idFromName('casa')), rota = `${req.method} ${new URL(req.url).pathname}`;
  // O bloqueio vale só para quem errou, para um estranho não trancar a dona do lado de fora.
  const quem = req.headers.get('CF-Connecting-IP') || '';
  if (await casa.bloqueado(quem)) return json({ erro: 'muitas-tentativas' }, 429);
  if (!await senhaCerta(req, env)) { await casa.errou(quem); return json({ erro: 'senha' }, 401); }
  if (+req.headers.get('Content-Length') > 200_000) return json({ erro: 'grande' }, 413);
  if (rota === 'GET /chave') return json({ chave: await casa.chavePublica(), ia: env.ANTHROPIC_API_KEY ? 'claude' : 'gratuita' });
  if (rota === 'POST /avisos') {
    const { assinatura, horarios } = await req.json();
    if (!enderecoDeAviso(assinatura) || !Array.isArray(horarios)) return json({ erro: 'formato' }, 400);
    const agora = Date.now(); await casa.marcar(assinatura, horarios.filter(h => Number.isFinite(h) && h > agora - 6e4 && h < agora + 7 * 864e5).slice(0, 50)); return json({ ok: true });
  }
  if (rota === 'POST /perguntar') {
    const p = await req.json(); if (typeof p.pergunta !== 'string' || !p.pergunta.trim()) return json({ erro: 'formato' }, 400);
    if (!await casa.contarPergunta(+env.PERGUNTAS_POR_DIA)) return json({ erro: 'limite' }, 429);
    const { readable, writable } = new TransformStream(), w = writable.getWriter(), cod = new TextEncoder(), linha = x => w.write(cod.encode(JSON.stringify(x) + '\n'));
    const ia = env.ANTHROPIC_API_KEY ? (await import('./agente-claude.js')).responder : responder;
    ctx.waitUntil(ia(env, p, linha, req.signal).catch(async x => { console.error(x?.name, x?.status, x?.message); await linha({ erro: motivo(x) }).catch(() => {}); }).finally(() => w.close().catch(() => {})));
    return new Response(readable, { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' } });
  }
  return json({ erro: 'rota' }, 404);
}

/** Memória do servidor: chaves dos avisos, horários marcados e contadores. */
export class Casa extends DurableObject {
  async chaves() { let c = await this.ctx.storage.get('chaves'); if (!c) { c = await criarChaves(); await this.ctx.storage.put('chaves', c); } return c; }
  async chavePublica() { return (await this.chaves()).publica; }
  async contar(nome, periodo, soma = 1) { const c = await this.ctx.storage.get(nome), n = (c?.periodo === periodo ? c.n : 0) + soma; if (soma) await this.ctx.storage.put(nome, { periodo, n }); return n; }
  hora() { return Math.floor(Date.now() / 36e5); }
  async erros() { const e = await this.ctx.storage.get('erros'); return e?.hora === this.hora() ? e : { hora: this.hora(), n: {} }; }
  async bloqueado(quem) { return ((await this.erros()).n[quem] || 0) >= 20; }
  async errou(quem) { const e = await this.erros(); if (quem in e.n || Object.keys(e.n).length < 500) { e.n[quem] = (e.n[quem] || 0) + 1; await this.ctx.storage.put('erros', e); } }
  async contarPergunta(max) { const d = new Date().toISOString().slice(0, 10); if (await this.contar('perguntas', d, 0) >= max) return false; await this.contar('perguntas', d); return true; }
  async marcar(assinatura, horarios) {
    const k = 'aviso:' + assinatura; if (horarios.length) await this.ctx.storage.put(k, horarios); else await this.ctx.storage.delete(k);
    await this.agendar();
  }
  async agendar() {
    const l = [...(await this.ctx.storage.list({ prefix: 'aviso:' })).values()].flat();
    if (l.length) await this.ctx.storage.setAlarm(Math.max(Math.min(...l), Date.now())); else await this.ctx.storage.deleteAlarm();
  }
  async alarm() {
    const agora = Date.now() + 500, chaves = await this.chaves();
    for (const [k, l] of await this.ctx.storage.list({ prefix: 'aviso:' })) {
      if (!l.some(h => h <= agora)) continue;
      // Marca como avisado antes de enviar: melhor perder um aviso do que repetir sem parar.
      const resto = l.filter(h => h > agora); if (resto.length) await this.ctx.storage.put(k, resto); else await this.ctx.storage.delete(k);
      try { const s = await enviarAviso(k.slice(6), chaves, this.env.APP); if (s === 404 || s === 410) await this.ctx.storage.delete(k); else if (s >= 300) console.error('aviso', s); } catch (x) { console.error('aviso', x?.message); }
    }
    await this.agendar();
  }
}
