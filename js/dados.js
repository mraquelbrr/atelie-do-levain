// Guarda tudo no aparelho (IndexedDB). Cada mudança lê a versão mais nova,
// altera e grava em uma única operação: duas abas abertas não se atropelam.
import { sincronizarTarefas } from './regras.js';

export const FORMATO = 1;
let db, atual = null;
const ouvintes = new Set();
const canal = 'BroadcastChannel' in window ? new BroadcastChannel('atelie-do-levain') : null;

const pedir = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
function abrir() {
  return new Promise((ok, no) => {
    const r = indexedDB.open('atelie-do-levain', 2);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('caderno')) r.result.createObjectStore('caderno'); if (!r.result.objectStoreNames.contains('fotos')) r.result.createObjectStore('fotos'); };
    r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); }; r.onerror = () => no(r.error); r.onblocked = () => no(new Error('Aberto em outra aba'));
  });
}
const terminar = tx => new Promise((ok, no) => { tx.oncomplete = () => ok(); tx.onerror = () => no(tx.error); tx.onabort = () => no(tx.error || new Error('Gravação cancelada')); });

export const estado = () => atual;
export const aoMudar = f => ouvintes.add(f);
const avisar = () => ouvintes.forEach(f => f(atual));

export async function iniciar() {
  db = await abrir();
  atual = await pedir(db.transaction('caderno').objectStore('caderno').get('estado')) || null;
  if (!atual) {
    // Os dados pessoais ficam em um arquivo à parte, que não deve ser publicado.
    try {
      const r = await fetch('dados/dados-iniciais.json', { cache: 'no-store' });
      if (r.ok) { const j = await r.json(); if (!validar(j)) await substituir(j, false); }
    } catch { /* sem arquivo: a tela de boas-vindas cuida disso */ }
  } else await mudar(e => { e.links ||= []; }, true);
  if (canal) canal.onmessage = async () => { atual = await pedir(db.transaction('caderno').objectStore('caderno').get('estado')); avisar(); };
  return atual;
}

/** Aplica uma mudança. `fn` recebe o estado mais recente e altera direto nele. */
export async function mudar(fn, quieto = false) {
  const tx = db.transaction('caderno', 'readwrite'), st = tx.objectStore('caderno');
  let novo, saida, erro;
  const r = st.get('estado');
  r.onsuccess = () => {
    try {
      novo = r.result; const antes = quieto && JSON.stringify(novo);
      saida = fn(novo); sincronizarTarefas(novo, new Date());
      if (quieto && antes === JSON.stringify(novo)) return;
      novo.rev = (novo.rev || 0) + 1; st.put(novo, 'estado');
    } catch (e) { erro = e; tx.abort(); }
  };
  try { await terminar(tx); } catch (e) { throw erro || e; }
  atual = novo; canal?.postMessage('mudou'); if (!quieto) navigator.storage?.persist?.().catch(() => {});
  avisar();
  return saida;
}

const EM = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/, ID = /^[\w-]+$/, obj = x => !!x && typeof x === 'object' && !Array.isArray(x), txt = x => typeof x === 'string';
export const enderecoValido = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) && x.hostname.includes('.') && !x.username; } catch { return false; } };
/** Confere um arquivo antes de aceitar. Devolve o motivo da recusa ou texto vazio. */
export function validar(j) {
  if (!obj(j) || j.app !== 'atelie-do-levain') return 'Este arquivo não é uma cópia do Ateliê do Levain.';
  if (!(j.formato <= FORMATO)) return 'Esta cópia foi feita por uma versão mais nova do aplicativo.';
  if (!obj(j.perfil) || !txt(j.perfil.nome) || !txt(j.perfil.cidade) || !['eventos', 'fornadas', 'tarefas', 'mensagens'].every(k => Array.isArray(j[k]))) return 'O arquivo está incompleto.';
  if (!Number.isFinite(j.perfil.temperatura)) return 'O arquivo não traz a temperatura da cozinha.';
  if (j.levain != null && !obj(j.levain)) return 'O perfil do levain está com formato inválido no arquivo.';
  if (j.eventos.some(e => !obj(e) || !ID.test(e.id) || !txt(e.tipo) || !txt(e.titulo) || !EM.test(e.quando) || !obj(e.dados) || e.dados.fotoId != null && !ID.test(e.dados.fotoId) || !Array.isArray(e.versoes))) return 'Há registros com formato inválido no arquivo.';
  if (j.fornadas.some(f => !obj(f) || !ID.test(f.id) || !txt(f.nome) || !Array.isArray(f.ingredientes) || f.ingredientes.some(i => !obj(i) || !txt(i.nome) || !Number.isFinite(i.g)))) return 'Há fornadas com formato inválido no arquivo.';
  if (j.tarefas.some(t => !obj(t) || !ID.test(t.id) || !txt(t.titulo) || !Array.isArray(t.versoes) || t.quando != null && !EM.test(t.quando))) return 'Há tarefas com formato inválido no arquivo.';
  if (j.mensagens.some(m => !obj(m) || !ID.test(m.id) || !txt(m.texto) || m.opcoes != null && !Array.isArray(m.opcoes))) return 'Há mensagens com formato inválido no arquivo.';
  if (j.links !== undefined && (!Array.isArray(j.links) || j.links.some(l => !obj(l) || !ID.test(l.id) || !txt(l.nome) || !txt(l.url) || (l.receita !== undefined && !txt(l.receita)) || !enderecoValido(l.url)))) return 'Há links com formato inválido no arquivo.';
  if (j.fotos !== undefined && (!obj(j.fotos) || Object.entries(j.fotos).some(([k, v]) => !ID.test(k) || !txt(v) || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v)))) return 'Há fotos com formato inválido no arquivo.';
  return '';
}

export async function substituir(j, guardarAnterior = true) {
  const { exportadoEm, fotos = {}, ...novo } = structuredClone(j); novo.links ||= [];
  const tx = db.transaction(['caderno', 'fotos'], 'readwrite'), c = tx.objectStore('caderno');
  // As fotos que já estavam aqui ficam, para dar para voltar ao caderno anterior.
  for (const [k, v] of Object.entries(fotos)) tx.objectStore('fotos').put(v, k);
  sincronizarTarefas(novo, new Date()); novo.rev = (atual?.rev || 0) + 1;
  if (guardarAnterior && atual) c.put(atual, 'antes-da-importacao');
  c.put(novo, 'estado');
  await terminar(tx); atual = novo; canal?.postMessage('mudou'); avisar();
}
export const anterior = () => pedir(db.transaction('caderno').objectStore('caderno').get('antes-da-importacao'));

export const emBranco = nome => ({ app: 'atelie-do-levain', formato: FORMATO, perfil: { nome, cidade: '', temperatura: 27, experiencia: '' }, levain: null, eventos: [], fornadas: [], tarefas: [], mensagens: [],
  links: [['The Sourdough Journey', 'https://thesourdoughjourney.com/', 'Aprender'], ['Receitas com descarte, do Sourdough Tracker', 'https://sourdoughtracker.com/guides/sourdough-discard-recipes', 'Descarte']].map(([nome, url, assunto], i) => ({ id: 'link-' + i, nome, url, assunto, motivo: '', criadoEm: new Date().toISOString() })) });

export const lerFoto = id => pedir(db.transaction('fotos').objectStore('fotos').get(id));
export async function guardarFoto(id, url) { const tx = db.transaction('fotos', 'readwrite'); tx.objectStore('fotos').put(url, id); await terminar(tx); }
export async function tirarFoto(id) { const tx = db.transaction('fotos', 'readwrite'); tx.objectStore('fotos').delete(id); await terminar(tx); }
export async function exportar() {
  const fotos = {};
  for (const e of atual.eventos) if (e.dados.fotoId) { const u = await lerFoto(e.dados.fotoId); if (u) fotos[e.dados.fotoId] = u; }
  return { ...atual, exportadoEm: new Date().toISOString(), fotos };
}
