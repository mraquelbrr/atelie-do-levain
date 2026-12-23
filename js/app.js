// Liga tudo: navegação, desenho da tela, conversa, voz e cópia dos dados.
import { h, dia, novoId, iso } from './util.js';
import { iniciar, estado, mudar, aoMudar, validar, validarRegistros, substituir, anterior, emBranco, exportar, enderecoValido } from './dados.js';
import { conversar, escolher, semAgente, dizer as responder } from './interprete.js';
import { telas, menus, boasVindas, contagem } from './telas.js';
import { mostrar } from './fotos.js';
import * as F from './folhas.js';
import { mostrarCartao, baixarCartao, mostrarEtiquetas, baixarEtiqueta, peca } from './marca.js';
import { prepararSom, tocarSom } from './som.js';
import * as A from './agente.js';

const $ = i => document.getElementById(i), main = $('conteudo');
const Fala = window.SpeechRecognition || window.webkitSpeechRecognition;
const ui = { rascunho: '', ditando: false, falando: null, tudo: false, sobre: '', passos: false, assunto: '', podeDitar: !!Fala && window.isSecureContext, temAnterior: false, agente: null };
try { ui.rascunho = localStorage.getItem('rascunho') || ''; } catch { /* sem rascunho */ }
const guardarRascunho = v => { ui.rascunho = v; try { v ? localStorage.setItem('rascunho', v) : localStorage.removeItem('rascunho'); } catch { /* segue sem */ } };

let ultimo = '', tAviso;
const rota = () => { const r = location.hash.replace(/^#\//, ''); return telas[r] ? r : 'hoje'; };
export function avisar(t) { $('aviso').textContent = t; clearTimeout(tAviso); tAviso = setTimeout(() => { $('aviso').textContent = ''; }, 5000); }

function desenhar() {
  const e = estado(), r = rota(), html = (e ? telas[r](e, new Date(), ui) : boasVindas()).s;
  if (html === ultimo) return; ultimo = html;
  const a = document.activeElement, sel = a?.id === 'mensagem' ? [a.selectionStart, a.selectionEnd] : null;
  const chave = !main.contains(a) || a === main ? null : a.id ? '#' + a.id : a.dataset.acao ? `[data-acao="${a.dataset.acao}"]${a.dataset.id ? `[data-id="${a.dataset.id}"]` : ''}` : null;
  const abertas = [...main.querySelectorAll('details[open][id]')].map(d => d.id);
  main.innerHTML = html; for (const i of abertas) { const d = $(i); if (d) d.open = true; } mostrar(main); mostrarCartao(main, e?.levain); mostrarEtiquetas(main);
  if (sel) { $('mensagem')?.focus({ preventScroll: true }); $('mensagem')?.setSelectionRange(...sel); } else if (chave) main.querySelector(chave)?.focus({ preventScroll: true });
}
function navegar(primeira) {
  const m = menus(rota()); $('lateral').innerHTML = m.lateral.s; $('inferior').innerHTML = m.inferior.s;
  pararVoz(); F.fechar(); desenhar();
  const nome = main.querySelector('h1')?.textContent; document.title = rota() === 'hoje' ? 'Ateliê do Levain' : `${nome} · Ateliê do Levain`;
  if (!primeira) { window.scrollTo(0, 0); main.focus({ preventScroll: true }); }
}

/* Conversa */
async function dizer(texto) {
  const t = texto.trim(); if (!t || !estado()) return;
  const antes = estado().mensagens.length; let paraEle;
  try { paraEle = await mudar(e => conversar(e, t, new Date(), A.ligado())); } catch (x) { console.error(x); avisar('Não consegui guardar. Nada foi alterado.'); return false; }
  if (rota() !== 'hoje') { location.hash = '#/hoje'; await new Promise(r => setTimeout(r, 60)); }
  depoisDeResponder(antes); if (paraEle?.length) consultar(t, paraEle); return true;
}
/** Pergunta ao agente e mostra a resposta conforme chega. Uma pergunta por vez, na ordem. */
let vez = Promise.resolve();
const consultar = (texto, frases) => { vez = vez.then(() => responderComAgente(texto, frases)).catch(x => { console.error(x); avisar('Não consegui guardar a resposta.'); }); };
async function responderComAgente(texto, frases) {
  let relogio; const antes = estado().mensagens.length;
  ui.agente = { texto: '' }; desenhar(); main.querySelector('.fala:last-child')?.scrollIntoView({ block: 'nearest' });
  try {
    const r = await A.perguntar(texto, t => { ui.agente = { texto: t }; relogio ||= setTimeout(() => { relogio = 0; if (ui.agente) desenhar(); }, 150); });
    ui.agente = null;
    await mudar(e => {
      const novos = r.tutoriais.map(t => ({ ...t, id: novoId(), links: t.links.filter(enderecoValido), criadoEm: new Date().toISOString() })); (e.tutoriais ||= []).push(...novos);
      responder(e, { texto: r.texto, agente: true, ...(novos.length && { abrir: { rotulo: 'Ver em Tutoriais', rota: 'tutoriais' } }) }, new Date());
    });
    for (const t of r.timers) await F.ligarTimer(t.titulo, '', t.minutos);
  } catch (x) {
    if (!x.aviso) console.error(x);
    ui.agente = null; await mudar(e => { responder(e, { texto: x.aviso || 'O agente não conseguiu responder agora. Tente de novo.' }, new Date()); if (frases) semAgente(e, frases); });
  } finally { clearTimeout(relogio); ui.agente = null; desenhar(); }
  depoisDeResponder(antes);
}
/* Pergunta que vem de um botão, fora da caixa de conversa. */
document.addEventListener('perguntar', async ev => {
  await mudar(e => { e.mensagens.push({ id: novoId(), de: 'pessoa', texto: ev.detail, quando: iso(new Date()) }); });
  if (rota() !== 'hoje') { location.hash = '#/hoje'; await new Promise(r => setTimeout(r, 60)); }
  consultar(ev.detail);
});
function depoisDeResponder(antes) {
  $('anuncio').textContent = estado().mensagens.slice(antes).filter(m => m.de === 'assistente').map(m => m.texto).join(' ');
  main.querySelector('.fala:last-child')?.scrollIntoView({ block: 'nearest' });
}

/* Voz: ditado só com toque, leitura só com toque */
let ouvido;
function ditar() {
  if (ui.ditando) return ouvido?.stop();
  pararVoz(); ouvido = new Fala(); ouvido.lang = 'pt-BR'; ouvido.interimResults = true; ouvido.continuous = false;
  const base = ui.rascunho ? ui.rascunho.trimEnd() + ' ' : '';
  ouvido.onresult = ev => { const v = base + [...ev.results].map(r => r[0].transcript).join(''); guardarRascunho(v); const c = $('mensagem'); if (c) c.value = v; };
  ouvido.onerror = ev => avisar({ 'not-allowed': 'O microfone não foi autorizado. Você pode escrever ou liberar nas configurações do navegador.', 'service-not-allowed': 'Este navegador não liberou o ditado. Use o microfone do teclado.', 'no-speech': 'Não ouvi nada. Toque em Ditar para tentar de novo.', network: 'O ditado deste navegador precisa de internet.' }[ev.error] || 'O ditado parou. O que já apareceu continua na caixa.');
  ouvido.onend = () => { ui.ditando = false; desenhar(); };
  try { ouvido.start(); ui.ditando = true; desenhar(); } catch { avisar('Não consegui iniciar o ditado.'); }
}
function pararVoz() { window.speechSynthesis?.cancel(); ui.falando = null; if (ui.ditando) ouvido?.stop(); }
function ouvir(id) {
  const era = ui.falando; pararVoz();
  if (era !== id) {
    const f = new SpeechSynthesisUtterance(estado().mensagens.find(m => m.id === id).texto.replace(/https?:\/\/\S+/g, 'link na tela')); f.lang = 'pt-BR';
    const v = speechSynthesis.getVoices().find(v => /^pt[-_]BR/i.test(v.lang)); if (v) f.voice = v;
    f.onend = () => { if (ui.falando === id) { ui.falando = null; desenhar(); } }; f.onerror = ev => { if (!['canceled', 'interrupted'].includes(ev.error)) avisar('Não consegui ler em voz alta neste aparelho.'); f.onend(); };
    ui.falando = id; speechSynthesis.speak(f);
  }
  desenhar();
}

/* Arquivos */
function pedirArquivo(aceita, fn) { const i = document.createElement('input'); i.type = 'file'; i.accept = aceita; i.onchange = () => i.files[0] && fn(i.files[0]); i.click(); }
async function baixar() {
  const b = new Blob([JSON.stringify(await exportar(), null, 1)], { type: 'application/json' }), a = document.createElement('a');
  a.href = URL.createObjectURL(b); a.download = `atelie-do-levain-${dia(new Date())}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); avisar('Cópia exportada. Ela contém todos os seus registros e fotos.');
}
/** Arquivo só com registros: a pessoa escolhe quais entram, e nada do caderno é trocado. */
function receber(j) {
  let er; try { er = validarRegistros(j); } catch { er = 'O arquivo está com formato inválido.'; } if (er) return avisar(er + ' Nada mudou no seu caderno.');
  if (!estado()) return avisar('Este arquivo completa um caderno que já existe. Comece o seu primeiro.');
  F.juntarRegistros(j, async n => { ui.temAnterior = !!await anterior(); location.hash = '#/diario'; desenhar(); avisar(n === 1 ? '1 registro entrou no caderno.' : `${n} registros entraram no caderno.`); });
}
const importar = () => pedirArquivo('application/json,.json', async arq => {
  let j; try { j = JSON.parse(await arq.text()); } catch { return avisar('Não consegui ler esse arquivo.'); }
  if (j?.app === 'atelie-do-levain' && j.juntar) return receber(j);
  let er; try { er = validar(j); } catch { er = 'O arquivo está com formato inválido.'; } if (er) return avisar(er + ' Nada mudou no seu caderno.');
  const trocar = async () => { await substituir(j); ui.temAnterior = !!await anterior(); ultimo = ''; navegar(); avisar('Cópia importada.'); };
  if (!estado()) return trocar().catch(x => { console.error(x); avisar('Não consegui importar.'); });
  const q = (n, um, varios) => `${n} ${n === 1 ? um : varios}`, d = new Date(j.exportadoEm);
  F.confirmar('Importar esta cópia?', h`<p>${isNaN(d) ? 'Cópia sem data' : `Cópia feita em ${d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}`}, com:</p><ul class="notas"><li>${q(j.eventos.length, 'registro', 'registros')}</li><li>${q(j.fornadas.length, 'fornada', 'fornadas')}</li><li>${q(j.tarefas.length, 'tarefa', 'tarefas')}</li><li>${q(j.mensagens.length, 'mensagem', 'mensagens')}</li><li>${q(j.links?.length || 0, 'link', 'links')}</li><li>${q(Object.keys(j.fotos || {}).length, 'foto', 'fotos')}</li></ul><p>Ela substitui o caderno atual, que tem ${q(estado().eventos.length, 'registro', 'registros')}. O atual fica guardado e dá para voltar.</p>`, 'Substituir pelo da cópia', trocar);
});

const acoes = {
  escolher: async b => { const n = estado().mensagens.length; await mudar(e => escolher(e, b.dataset.id, +b.dataset.i)); depoisDeResponder(n); },
  etapa: () => F.etapa(), 'etapa-levain': () => F.etapa('levain'), timer: F.timerLivre, tutorial: b => F.tutorial(b.dataset.id), 'apagar-tutorial': b => F.apagarTutorial(b.dataset.id), observar: () => F.observar(), lugar: F.mudarLugar, batizar: F.batizar, calcular: F.calcular, temperatura: F.temperatura,
  sos: () => F.sos(estado().levain && F.observar), termo: b => F.termo(b.dataset.id), passos: () => { ui.passos = !ui.passos; desenhar(); },
  'mais-hoje': () => F.maisHoje(), 'mais-levain': F.maisLevain, 'mais-fornada': () => F.maisFornada(), ficha: b => F.fichaFornada(b.dataset.id), diario: b => F.diario(b.dataset.id), tutor: () => F.tutor(ui.rascunho.trim()), sobre: b => { ui.sobre = b.dataset.id; desenhar(); },
  foto: b => F.foto(b.dataset.id), 'ver-foto': b => F.verFoto(b.dataset.id),
  link: b => F.link(b.dataset.id), 'apagar-link': b => F.apagarLink(b.dataset.id, () => avisar('Link apagado.')), assunto: b => { ui.assunto = b.dataset.assunto; desenhar(); }, ditar, ouvir: b => ouvir(b.dataset.id), tudo: () => { ui.tudo = !ui.tudo; desenhar(); },
  corrigir: b => F.corrigirRegistro(b.dataset.id), anular: async b => { await F.anular(b.dataset.id); avisar('Registro anulado. Ele continua no histórico.'); }, restaurar: b => F.anular(b.dataset.id, false),
  concluir: async b => { const t = estado().tarefas.find(t => t.id === b.dataset.id); if (t?.chave === 'levain') F.observar(t.id); else if (t?.chave === 'massa') F.etapa('pao', t.id); else { await F.concluirSimples(t.id); avisar('Tarefa concluída.'); } },
  adiar: b => F.adiar(b.dataset.id), 'corrigir-tarefa': b => F.corrigirTarefa(b.dataset.id), reabrir: b => F.reabrir(b.dataset.id),
  peca: async b => { if (await peca(b.dataset.id, b.dataset.tipo)) avisar('Arquivo baixado.'); }, cartao: async b => { if (await baixarCartao(b.dataset.id)) avisar('Arquivo baixado.'); },
  etiqueta: async b => { if (await baixarEtiqueta(b.dataset.id)) avisar('Arquivo baixado.'); },
  cor: async b => { try { await navigator.clipboard.writeText(b.dataset.id); avisar(`${b.dataset.id} copiado.`); } catch { avisar(`O código é ${b.dataset.id}.`); } },
  'agente-desligar': () => F.confirmar('Desligar o agente?', h`<p>As perguntas voltam a ter só as respostas prontas, e os avisos param. Seu caderno não muda.</p>`, 'Desligar', async () => { await A.desligar(); desenhar(); avisar('Agente desligado.'); }),
  avisos: async b => { b.disabled = true; try { await A.ativarAvisos(); avisar('Avisos ligados.'); } catch (x) { console.error(x); avisar(x.aviso || 'Não consegui ligar os avisos neste aparelho.'); } finally { b.disabled = false; desenhar(); } },
  'testar-aviso': async () => { prepararSom(); await F.ligarTimer('Teste de aviso', 'Se o aviso chegou com o celular bloqueado, está tudo certo.', 1); avisar('Bloqueie o celular agora. O aviso chega em 1 minuto.'); },
  exportar: baixar, importar, 'voltar-importacao': () => F.confirmar('Voltar ao caderno anterior?', h`<p>O caderno de antes da importação volta para a tela. O atual fica guardado no lugar dele.</p>`, 'Voltar ao anterior', async () => { await substituir(await anterior()); avisar('Caderno anterior de volta.'); }),
};
main.addEventListener('click', async ev => {
  const b = ev.target.closest('[data-acao]'); if (!b) return;
  try { await acoes[b.dataset.acao]?.(b); } catch (x) { console.error(x); avisar('Algo deu errado e nada foi alterado. Tente de novo.'); }
});
main.addEventListener('input', ev => { if (ev.target.id === 'mensagem') guardarRascunho(ev.target.value); });
main.addEventListener('keydown', ev => { if (ev.target.id === 'mensagem' && ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); ev.target.form.requestSubmit(); } });
main.addEventListener('submit', async ev => {
  ev.preventDefault(); const f = ev.target, d = new FormData(f);
  if (f.id === 'conversar') {
    const c = $('mensagem'), v = c.value; if (!v.trim()) { c.focus(); return avisar('Escreva ou dite uma mensagem primeiro.'); }
    if (ui.ditando) { ouvido.onresult = null; ouvido.stop(); }
    c.value = ''; guardarRascunho('');
    if (await dizer(v) === false) { guardarRascunho(v); if ($('mensagem')) $('mensagem').value = v; }
  }
  if (f.id === 'perfil') {
    const v = F.lerTemperatura(d.get('temperatura')), er = f.querySelector('.erro'); er.hidden = v != null; if (v == null) { er.textContent = 'Confira a temperatura: ela precisa estar entre 0 e 50 °C.'; return; }
    try { await mudar(e => { e.perfil.nome = d.get('nome').trim(); e.perfil.cidade = d.get('cidade').trim(); F.porTemperatura(e, v); }); avisar('Guardado.'); } catch (x) { console.error(x); avisar('Não consegui guardar. Nada foi alterado.'); }
  }
  if (f.id === 'agente') {
    const er = f.querySelector('.erro'), b = f.querySelector('button'), dizErro = t => { er.textContent = t; er.hidden = !t; }; dizErro('');
    const url = d.get('endereco').trim(), senha = d.get('senha').trim(); if (!url || !senha) return dizErro('Preencha o endereço e a senha.');
    b.disabled = true; try { await A.conectar(url, senha); desenhar(); avisar('Agente ligado.'); } catch (x) { dizErro(x.aviso || 'Não consegui conectar.'); } finally { b.disabled = false; }
  }
  if (f.id === 'comecar') { if (!d.get('nome').trim()) return avisar('Escreva seu nome para começar.'); await substituir(emBranco(d.get('nome').trim())); ultimo = ''; navegar(); }
});

document.querySelector('.pular').addEventListener('click', ev => { ev.preventDefault(); main.focus(); main.scrollIntoView(); });
addEventListener('hashchange', () => navegar());
aoMudar(desenhar); aoMudar(() => { A.sincronizarAvisos(); });
setInterval(desenhar, 30000);
/* Timers: a contagem anda de segundo em segundo. Quando acaba, toca e pergunta. Se a pessoa está com uma folha aberta, espera fechar. */
let tocando = false;
setInterval(async () => {
  const ts = estado()?.tarefas.filter(t => t.timer && t.status === 'aberta') || []; if (!ts.length) return;
  document.querySelectorAll('[data-conta]').forEach(x => { x.textContent = contagem(+x.dataset.conta); });
  const t = ts.find(t => !t.tocou && t.timer <= Date.now()); if (!t || tocando || document.hidden) return;
  tocando = true;
  try { tocarSom(); await mudar(e => { const x = e.tarefas.find(x => x.id === t.id); if (x) x.tocou = true; }); if ($('folha').open) avisar(`Deu o tempo: ${t.titulo}`); else F.tocou(t); } catch (x) { console.error(x); } finally { tocando = false; }
}, 1000);
document.addEventListener('pointerdown', prepararSom, { once: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden) desenhar(); });
try {
  await iniciar(); ui.temAnterior = !!await anterior(); navegar(true); A.conferirAvisos();
} catch (x) {
  console.error(x); main.innerHTML = '<h1>Não consegui abrir o caderno</h1><p>Este navegador pode estar em modo privado ou sem espaço. Seus dados não foram alterados. Feche outras abas do aplicativo e tente de novo.</p>';
}
/* Atualização: procura ao abrir e ao voltar para o app. Só recarrega quando ninguém está escrevendo. */
if ('serviceWorker' in navigator && isSecureContext) {
  const sw = navigator.serviceWorker; let tinha = !!sw.controller, nova = false;
  const trocar = () => { if (nova && !$('folha').open && !ui.ditando && rota() !== 'ajustes' && !document.activeElement?.matches('input, textarea, select')) location.reload(); };
  sw.addEventListener('controllerchange', () => { if (tinha) { nova = true; trocar(); } tinha = true; });
  sw.register('sw.js', { updateViaCache: 'none' }).then(r => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); trocar(); }), x => console.warn('Sem modo offline:', x));
  addEventListener('hashchange', trocar);
}
