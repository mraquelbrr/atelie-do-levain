// Guarda tudo no aparelho (IndexedDB). Cada mudança lê a versão mais nova,
// altera e grava em uma única operação: duas abas abertas não se atropelam.
import { data } from './util.js';
import { sincronizarTarefas, ordenar, fornadaAtual, proximaFornada } from './regras.js';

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
  }
  if (atual) await mudar(e => { e.links ||= []; juntarSugestoes(e); }, true);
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
const eventoRuim = e => !obj(e) || !ID.test(e.id) || !txt(e.tipo) || !txt(e.titulo) || !EM.test(e.quando) || !obj(e.dados) || e.dados.fotoId != null && !ID.test(e.dados.fotoId) || !Array.isArray(e.versoes);
const fotosRuins = f => f !== undefined && (!obj(f) || Object.entries(f).some(([k, v]) => !ID.test(k) || !txt(v) || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v)));
/** Confere um arquivo de registros para juntar ao caderno. Devolve o motivo da recusa ou texto vazio. */
export function validarRegistros(j) {
  if (!(j.formato <= FORMATO)) return 'Este arquivo foi feito para uma versão mais nova do aplicativo.';
  if (!Array.isArray(j.eventos) || !j.eventos.length || j.eventos.some(e => eventoRuim(e) || !['levain', 'massa'].includes(e.sujeito) || e.texto != null && !txt(e.texto))) return 'Há registros com formato inválido no arquivo.';
  return fotosRuins(j.fotos) ? 'Há fotos com formato inválido no arquivo.' : '';
}
/** O pão do caderno que recebe os registros do arquivo: o de mesmo número ou o que está em andamento. */
const paoQueRecebe = (e, j) => e.fornadas.find(f => f.id === j.fornadaId) || fornadaAtual(e);
/** Compara cada registro do arquivo com o caderno: igual (já entrou), parecido (mesmo assunto em horário próximo) ou novo. */
export function comparar(j) {
  const pao = paoQueRecebe(atual, j)?.id, assunto = x => [x.tipo, x.dados.passo, x.dados.para, x.dados.lugar].join();
  return ordenar(j.eventos).map(x => {
    const perto = y => !y.anulado && y.sujeito === x.sujeito && (x.sujeito === 'levain' || y.fornadaId === pao) && assunto(y) === assunto(x) && Math.abs(data(y.quando) - data(x.quando)) <= (x.precisao === 'exata' ? 30 : 90) * 6e4;
    return { x, igual: atual.eventos.some(y => y.id === x.id), parecido: atual.eventos.find(perto) };
  });
}
/** Acrescenta ao caderno só os registros escolhidos. O que já estava lá não muda, e a versão de antes fica guardada. */
export async function juntar(j, ids) {
  const novos = structuredClone(j.eventos.filter(x => ids.includes(x.id) && !atual.eventos.some(y => y.id === x.id))), novo = structuredClone(atual);
  let f = paoQueRecebe(novo, j);
  if (!f && novos.some(x => x.sujeito === 'massa')) novo.fornadas.push(f = { id: proximaFornada(novo), nome: 'Meu pão', farinha: '', hidratacaoLevain: 100, ingredientes: [] });
  if (!novo.levain && novos.some(x => x.sujeito === 'levain')) novo.levain = { tipo: 'Não informado', origem: '' };
  for (const x of novos) if (x.sujeito === 'massa') x.fornadaId = f.id;
  novo.eventos.push(...novos); sincronizarTarefas(novo, new Date()); novo.rev = (atual.rev || 0) + 1;
  const tx = db.transaction(['caderno', 'fotos'], 'readwrite'), c = tx.objectStore('caderno');
  for (const x of novos) if (j.fotos?.[x.dados.fotoId]) tx.objectStore('fotos').put(j.fotos[x.dados.fotoId], x.dados.fotoId);
  c.put(atual, 'antes-da-importacao'); c.put(novo, 'estado');
  await terminar(tx); atual = novo; canal?.postMessage('mudou'); avisar();
  return novos.length;
}
/** Confere um arquivo antes de aceitar. Devolve o motivo da recusa ou texto vazio. */
export function validar(j) {
  if (!obj(j) || j.app !== 'atelie-do-levain') return 'Este arquivo não é uma cópia do Ateliê do Levain.';
  if (!(j.formato <= FORMATO)) return 'Esta cópia foi feita por uma versão mais nova do aplicativo.';
  if (!obj(j.perfil) || !txt(j.perfil.nome) || !txt(j.perfil.cidade) || !['eventos', 'fornadas', 'tarefas', 'mensagens'].every(k => Array.isArray(j[k]))) return 'O arquivo está incompleto.';
  if (!Number.isFinite(j.perfil.temperatura)) return 'O arquivo não traz a temperatura da cozinha.';
  if (j.levain != null && !obj(j.levain)) return 'O perfil do levain está com formato inválido no arquivo.';
  if (j.eventos.some(eventoRuim)) return 'Há registros com formato inválido no arquivo.';
  if (j.fornadas.some(f => !obj(f) || !ID.test(f.id) || !txt(f.nome) || !Array.isArray(f.ingredientes) || f.ingredientes.some(i => !obj(i) || !txt(i.nome) || !Number.isFinite(i.g)))) return 'Há fornadas com formato inválido no arquivo.';
  if (j.tarefas.some(t => !obj(t) || !ID.test(t.id) || !txt(t.titulo) || !Array.isArray(t.versoes) || t.quando != null && !EM.test(t.quando))) return 'Há tarefas com formato inválido no arquivo.';
  if (j.mensagens.some(m => !obj(m) || !ID.test(m.id) || !txt(m.texto) || m.opcoes != null && !Array.isArray(m.opcoes))) return 'Há mensagens com formato inválido no arquivo.';
  if (j.links !== undefined && (!Array.isArray(j.links) || j.links.some(l => !obj(l) || !ID.test(l.id) || !txt(l.nome) || !txt(l.url) || (l.receita !== undefined && !txt(l.receita)) || !enderecoValido(l.url)))) return 'Há links com formato inválido no arquivo.';
  if (j.tutoriais !== undefined && (!Array.isArray(j.tutoriais) || j.tutoriais.some(t => !obj(t) || !ID.test(t.id) || !txt(t.titulo) || !txt(t.texto) || !Array.isArray(t.links) || !t.links.every(txt)))) return 'Há tutoriais com formato inválido no arquivo.';
  if (fotosRuins(j.fotos)) return 'Há fotos com formato inválido no arquivo.';
  return '';
}

export async function substituir(j, guardarAnterior = true) {
  const { exportadoEm, fotos = {}, ...novo } = structuredClone(j); novo.links ||= []; juntarSugestoes(novo);
  const tx = db.transaction(['caderno', 'fotos'], 'readwrite'), c = tx.objectStore('caderno');
  // As fotos que já estavam aqui ficam, para dar para voltar ao caderno anterior.
  for (const [k, v] of Object.entries(fotos)) tx.objectStore('fotos').put(v, k);
  sincronizarTarefas(novo, new Date()); novo.rev = (atual?.rev || 0) + 1;
  if (guardarAnterior && atual) c.put(atual, 'antes-da-importacao');
  c.put(novo, 'estado');
  await terminar(tx); atual = novo; canal?.postMessage('mudou'); avisar();
}
export const anterior = () => pedir(db.transaction('caderno').objectStore('caderno').get('antes-da-importacao'));

// Links que já vêm no aplicativo. Para incluir outros, acrescente no fim: a posição na lista é a identidade de cada um.
const SUGESTOES = [
  ['The Sourdough Journey', 'https://thesourdoughjourney.com/', 'Aprender'],
  ['Receitas com descarte, do Sourdough Tracker', 'https://sourdoughtracker.com/guides/sourdough-discard-recipes', 'Descarte'],
  ['The Perfect Loaf', 'https://www.theperfectloaf.com/', 'Aprender'],
  ['Simplicity and a Starter', 'https://simplicityandastarter.com/category/sourdough-recipes/', 'Receitas'],
  ['Foodbod Sourdough', 'https://foodbodsourdough.com/', 'Aprender'],
  ['Little Spoon Farm', 'https://littlespoonfarm.com/', 'Receitas'],
  ['Farmhouse on Boone', 'https://www.farmhouseonboone.com/', 'Receitas'],
];
const semBarra = u => u.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/+$/, '').toLowerCase();
/** Acrescenta só as sugestões que este caderno ainda não recebeu. Link apagado não volta e endereço já guardado não se repete. */
export function juntarSugestoes(e) {
  // Cadernos de antes da versão 9 já tinham recebido as duas primeiras.
  SUGESTOES.slice(e.sugestoesVistas ?? 2).forEach(([nome, url, assunto]) => {
    const id = 'link-' + SUGESTOES.findIndex(s => s[1] === url);
    if (!e.links.some(l => l.id === id || semBarra(l.url) === semBarra(url))) e.links.push({ id, nome, url, assunto, motivo: '', criadoEm: new Date().toISOString() });
  });
  e.sugestoesVistas = Math.max(e.sugestoesVistas ?? 2, SUGESTOES.length);
}

export const emBranco = nome => {
  const e = { app: 'atelie-do-levain', formato: FORMATO, perfil: { nome, cidade: '', temperatura: 27, experiencia: '' }, levain: null, eventos: [], fornadas: [], tarefas: [], mensagens: [], links: [], sugestoesVistas: 0 };
  juntarSugestoes(e); return e;
};

export const lerFoto = id => pedir(db.transaction('fotos').objectStore('fotos').get(id));
export async function guardarFoto(id, url) { const tx = db.transaction('fotos', 'readwrite'); tx.objectStore('fotos').put(url, id); await terminar(tx); }
export async function tirarFoto(id) { const tx = db.transaction('fotos', 'readwrite'); tx.objectStore('fotos').delete(id); await terminar(tx); }
export async function exportar() {
  const fotos = {};
  for (const e of atual.eventos) if (e.dados.fotoId) { const u = await lerFoto(e.dados.fotoId); if (u) fotos[e.dados.fotoId] = u; }
  return { ...atual, exportadoEm: new Date().toISOString(), fotos };
}
