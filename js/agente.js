// Liga o app ao servidor do Ateliê: conversa com o agente e avisos dos timers.
// O endereço e a senha ficam só neste aparelho e não entram na cópia exportada.
import { estado } from './dados.js';
import { iso, num, quandoTexto } from './util.js';
import { ETAPAS, ativos, levain, fornada, fornadaAtual, hidratacao, LUGARES } from './regras.js';
import { detalhes, emAndamento } from './passos.js';

const CHAVE = 'agente'; let cfg = {};
try { cfg = JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch { /* sem agente */ }
const guardar = c => { cfg = c; c.url ? localStorage.setItem(CHAVE, JSON.stringify(c)) : localStorage.removeItem(CHAVE); };
export const ligado = () => !!cfg.url;
export const qualIa = () => cfg.ia === 'claude' ? 'do Claude, da Anthropic' : 'gratuita da Cloudflare';
export const comAvisos = () => !!cfg.avisos;
export const podeAvisar = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const ERROS = { senha: 'A senha não confere.', 'muitas-tentativas': 'Foram muitas senhas erradas. Tente de novo daqui a uma hora.', limite: 'Você chegou ao limite de perguntas de hoje. Ele volta às 21h, no horário de Brasília.', cota: 'A cota gratuita de hoje acabou. Ela volta às 21h, no horário de Brasília.', chave: 'A chave da IA não funcionou. Confira o segredo na Cloudflare.', credito: 'O crédito da IA acabou. Dá para voltar à gratuita apagando a chave na Cloudflare.', recusa: 'O agente preferiu não responder a isso. Tente perguntar de outro jeito.', ocupado: 'A IA está muito ocupada. Tente de novo em um minuto.', rede: 'Não consegui falar com o servidor. Confira a internet.' };
const falha = k => Object.assign(new Error(k), { aviso: ERROS[k] || 'O agente não conseguiu responder agora. Tente de novo.' });
async function chamar(rota, corpo, c = cfg, extra) {
  let r; try { r = await fetch(c.url + rota, { method: corpo ? 'POST' : 'GET', headers: { Authorization: `Bearer ${encodeURIComponent(c.senha)}`, ...(corpo && { 'Content-Type': 'application/json' }) }, ...(corpo && { body: JSON.stringify(corpo) }), ...extra }); } catch { throw falha('rede'); }
  if (!r.ok) throw falha((await r.json().catch(() => ({}))).erro);
  return r;
}
export async function conectar(url, senha) {
  let u; try { u = new URL(/^https?:/i.test(url) ? url : 'https://' + url).origin; } catch { throw falha('rede'); }
  const c = { ...cfg, url: u, senha }, { ia } = await (await chamar('/chave', null, c)).json(); guardar({ ...c, ia });
}
export async function desligar() { try { if (cfg.avisos) await chamar('/avisos', { assinatura: cfg.avisos, horarios: [] }); } catch { /* o servidor descarta depois */ } guardar({}); }

/** Precisa ser chamado por um toque: o iPhone só pergunta sobre notificações assim. */
export async function ativarAvisos() {
  if (await Notification.requestPermission() !== 'granted') throw Object.assign(new Error('permissão'), { aviso: 'As notificações não foram autorizadas. Dá para liberar nos Ajustes do iPhone, em Notificações.' });
  await assinar();
}
async function assinar() {
  const { chave } = await (await chamar('/chave')).json(), sw = await navigator.serviceWorker.ready;
  await (await sw.pushManager.getSubscription())?.unsubscribe();
  const s = await sw.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave }); guardar({ ...cfg, avisos: s.endpoint, enviado: '[]' }); await sincronizarAvisos();
}
/** Ao abrir: se o aparelho perdeu a assinatura dos avisos, faz outra. */
export async function conferirAvisos() {
  if (!cfg.avisos || !podeAvisar()) return;
  try {
    const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (s?.endpoint !== cfg.avisos) { if (Notification.permission !== 'granted') return guardar({ ...cfg, avisos: null }); await assinar(); }
    await sincronizarAvisos();
  } catch (x) { console.warn('avisos', x.message); }
}
let fila = Promise.resolve();
/** Manda ao servidor só os horários dos timers, sem dizer para que servem. */
export function sincronizarAvisos() {
  return fila = fila.then(async () => {
    if (!cfg.avisos) return; const h = (estado()?.tarefas || []).filter(t => t.timer > Date.now() && t.status === 'aberta').map(t => t.timer).sort(), k = JSON.stringify(h);
    if (k === cfg.enviado) return; await chamar('/avisos', { assinatura: cfg.avisos, horarios: h }); guardar({ ...cfg, enviado: k });
  }).catch(x => { console.warn('avisos', x.message); });
}

/** O que o agente precisa saber. Fica de fora: nome da pessoa, cidade, fotos e conversas antigas. */
export function resumoDoCaderno(e, agora) {
  const l = [`Agora: ${iso(agora).replace('T', ' ')}. Cozinha a ${num(e.perfil.temperatura)} °C.`], L = levain(e, agora), f = fornadaAtual(e) || e.fornadas[e.fornadas.length - 1];
  if (L) l.push(`Levain: ${e.levain.nome || 'sem nome'} (${e.levain.artigo === 'a' ? 'ela' : 'ele'}), ${e.levain.tipo}${e.levain.farinha ? `, come ${e.levain.farinha}` : ''}${e.levain.recebidoEm ? `, desde ${e.levain.recebidoEm}` : ''}. ${L.status}. ${L.porque}${L.lugar ? ` ${LUGARES[L.lugar.lugar]}${L.lugar.tempo ? ` há ${L.lugar.tempo}` : ''}.` : ''}`);
  if (f) {
    const s = fornada(e, f), hd = hidratacao(f), a = emAndamento(e, f, agora);
    l.push(`Pão "${f.nome}": ${s.concluida ? 'concluído' : `etapa ${s.i + 1} de ${ETAPAS.length}, ${s.etapa.nome}`}. ${s.rodadas} rodadas de dobras.${f.ingredientes.length ? ` Ingredientes: ${f.ingredientes.map(i => `${i.nome} ${num(i.g)} g`).join(', ')}.` : ''}${hd?.pct ? ` Hidratação ${num(hd.pct)}%.` : ''}${a ? ` Agora: ${a.evento.titulo}, ${a.tempo}.` : ''}`);
  }
  l.push('Registros mais recentes:', ...ativos(e).slice(-30).map(x => { const d = x.dados, g = d.levain && d.farinha && d.agua ? ` (${num(d.levain)} g levain, ${num(d.farinha)} g farinha, ${num(d.agua)} g água)` : ''; return `- ${quandoTexto(x, agora)}: ${x.titulo}${g}${x.sujeito === 'levain' ? ' [levain]' : x.sujeito === 'massa' ? ' [pão]' : ''}. ${[detalhes(d), x.texto !== x.titulo && x.texto].filter(Boolean).join(' ')}`.slice(0, 300); }));
  if (e.tutoriais?.length) l.push(`Tutoriais já guardados: ${e.tutoriais.map(t => t.titulo).join('; ')}.`);
  return l.join('\n');
}
/* Tutor no Claude: o app não conversa com ele por trás. Copia a pergunta com o resumo do caderno e abre a conversa. */
const TUTOR = 'tutor', CLAUDE = 'https://claude.ai/';
export const linkTutor = () => { try { return localStorage.getItem(TUTOR) || ''; } catch { return ''; } };
export const enderecoTutor = () => linkTutor() || CLAUDE;
/** Aceita só endereços do Claude. Vazio apaga. Devolve se guardou. */
export function guardarTutor(url) {
  if (!url) { localStorage.removeItem(TUTOR); return true; }
  try { const u = new URL(url); if (u.protocol !== 'https:' || u.hostname !== 'claude.ai') return false; localStorage.setItem(TUTOR, u.href); return true; } catch { return false; }
}
export const textoParaTutor = (pergunta, e, agora) => `${pergunta}\n\nResumo do meu caderno no Ateliê do Levain:\n${resumoDoCaderno(e, agora)}`;

/** Pergunta ao agente. `aoVivo` recebe o texto inteiro a cada pedaço. */
export async function perguntar(texto, aoVivo) {
  const e = estado(), msgs = e.mensagens.slice(-10).filter(m => m.texto).map(m => ({ role: m.de === 'pessoa' ? 'user' : 'assistant', content: m.texto }));
  if (msgs[msgs.length - 1]?.role === 'user') msgs.pop();
  const r = await chamar('/perguntar', { pergunta: texto, historico: msgs, caderno: resumoDoCaderno(e, new Date()) }), leitor = r.body.pipeThrough(new TextDecoderStream()).getReader();
  const out = { texto: '', tutoriais: [], timers: [] }; let resto = '', fim = false;
  const linha = s => {
    if (!s) return; const x = JSON.parse(s); if (x.erro) throw falha(x.erro);
    if (x.t) { out.texto += x.t; aoVivo(out.texto.trim()); } if (x.tutorial) out.tutoriais.push(x.tutorial); if (x.timer) out.timers.push(x.timer); if (x.fim) fim = true;
  };
  for (;;) { let p; try { p = await leitor.read(); } catch { throw falha('rede'); } if (p.done) break; const ls = (resto + p.value).split('\n'); resto = ls.pop(); ls.forEach(linha); }
  linha(resto); if (!fim) throw falha('rede');
  out.texto = out.texto.trim() || 'Pronto.'; return out;
}
