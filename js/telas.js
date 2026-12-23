// Monta o HTML de cada área a partir do caderno. Não altera dados.
import { h, cru, hora, dia, diaLongo, diaCurto, diaRelativo, data, iso, quandoTexto, num, rede, duracao } from './util.js';
import { ETAPAS, ativos, ordenar, fornada, fornadaAtual, hidratacao, levain, chamar, noGenero, LUGARES, lugarEm, nivelTexto, proporcao, tarefas, horaTarefa, passos, saudacao, mensagemDoDia } from './regras.js';
import { TERMOS } from './termos.js';
import { emAndamento, detalhes } from './passos.js';
import { ligado, comAvisos, podeAvisar, qualIa } from './agente.js';
import { PECAS, CORES } from './marca.js';
import { CARIMBO, RAMO, desenharPote } from './desenhos.js';

const ic = d => cru(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`);
export const I = {
  hoje: ic('<path d="M6 3v18M10 7h9M10 12h9M10 17h6"/><circle cx="6" cy="7" r="1.6"/><circle cx="6" cy="17" r="1.6"/>'),
  levain: ic('<path d="M7 3h10M8 3v3L6 9v10a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V9l-2-3V3M6 13h12"/><circle cx="10" cy="17" r=".8"/><circle cx="14" cy="16" r=".8"/>'),
  fornadas: ic('<path d="M3 13c0-4 4-7 9-7s9 3 9 7c0 3-2 5-4 5H7c-2 0-4-2-4-5zM8 9l2 4M12 8l2 4M16 9l1.5 3"/>'),
  receitas: ic('<path d="M12 6C10 4.5 7 4 3 4v14c4 0 7 .5 9 2 2-1.5 5-2 9-2V4c-4 0-7 .5-9 2zM12 6v14"/>'),
  calculadoras: ic('<path d="M12 4v16M7 20h10M4 8h16M4 8l-2 6h5L5 8M19 8l-2 6h5l-2-6"/>'),
  diario: ic('<path d="M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6zM9 3v18M12 8h4M12 12h4"/>'),
  descobertas: ic('<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>'),
  mais: ic('<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>'),
  ajustes: ic('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'),
  marca: ic('<circle cx="12" cy="12" r="9"/><path d="M12 17V7M12 10.5q2.500-.5 3.500-3M12 10.5q-2.500-.5-3.500-3M12 14.500q2.500-.5 3.500-3M12 14.500q-2.500-.5-3.500-3"/>'),
  tutoriais: ic('<path d="M3 8l9-4 9 4-9 4zM7 10v5c2 2 8 2 10 0v-5M21 8v6"/>'),
  mic: ic('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  lapis: ic('<path d="M4 20l1-4L16 5l3 3L8 19z"/>'),
};
export const AREAS = [['hoje', 'Hoje'], ['levain', 'Meu levain'], ['fornadas', 'Fornadas'], ['receitas', 'Receitas'], ['calculadoras', 'Calculadoras'], ['diario', 'Diário'], ['descobertas', 'Descobertas'], ['tutoriais', 'Tutoriais'], ['marca', 'Identidade visual']];
const bt = (acao, rotulo, classe = '', extra = '') => h`<button type="button" class="bt ${classe}" data-acao="${acao}" ${cru(extra)}>${rotulo}</button>`;
const termo = (k, rotulo) => h`<button type="button" class="termo" data-acao="termo" data-id="${k}" aria-label="${rotulo}: ver o que é">${rotulo}</button>`;
const id = x => `data-id="${String(x).replace(/[^\w-]/g, '')}"`;

export function menus(rota) {
  const at = r => rota === r || (r === 'diario' && rota === 'registros') ? cru('aria-current="page"') : '';
  const emMais = ['mais', 'calculadoras', 'diario', 'registros', 'descobertas', 'tutoriais', 'marca', 'ajustes'].includes(rota);
  return {
    lateral: h`<div class="marca">${cru(RAMO)}<span>Ateliê do Levain</span></div>${AREAS.map(([r, n]) => h`<a class="item" href="#/${r}" ${at(r)}>${I[r]}${n}</a>`)}<a class="item fim" href="#/ajustes" ${at('ajustes')}>${I.ajustes}Ajustes</a>`,
    inferior: h`${AREAS.slice(0, 4).map(([r, n]) => h`<a href="#/${r}" ${at(r)}>${I[r]}<span>${n}</span></a>`)}<a href="#/mais" ${emMais ? cru('aria-current="page"') : ''}>${I.mais}Mais</a>`,
  };
}

const gramas = d => d.levain && d.farinha && d.agua ? `${num(d.levain)} g de levain, ${num(d.farinha)} g de farinha e ${num(d.agua)} g de água. Total: ${num(d.levain + d.farinha + d.agua)} g.` : '';
const horaRegistro = x => h`${x.precisao === 'aprox' ? h`<span class="so-leitor">por volta das </span>` : ''}${x.precisao === 'dia' ? 'sem hora' : (x.precisao === 'aprox' ? '~' : '') + hora(x.quando)}`;
export function registro(x, agora, e) {
  const l = e && x.tipo === 'obs-levain' && x.precisao !== 'dia' ? lugarEm(e, x.quando) : null;
  return h`<li class="registro ${x.anulado ? 'anulado' : ''}"><span class="margem">${horaRegistro(x)}</span>
  <div class="corpo"><b>${x.titulo}</b>${x.anulado ? h`<p class="menor">Anulado. Não conta mais no caderno.</p>` : ''}${gramas(x.dados) ? h`<p>${gramas(x.dados)}</p>` : ''}${x.dados.bolhas ? h`<p>Com bolhas.</p>` : ''}${detalhes(x.dados) ? h`<p>${detalhes(x.dados)}</p>` : ''}${l ? h`<p>${LUGARES[l.lugar]}${l.tempo ? `, há ${l.tempo}` : ''}.</p>` : ''}${x.texto && x.texto !== x.titulo ? h`<p class="menor">${x.texto}</p>` : ''}${miniatura(x)}
  <button type="button" class="bt leve" data-acao="corrigir" ${cru(id(x.id))} aria-label="Corrigir registro: ${x.titulo}">Corrigir${x.versoes.length ? ` (${x.versoes.length} ${x.versoes.length === 1 ? 'versão anterior' : 'versões anteriores'})` : ''}</button></div></li>`;
}
const miniatura = x => x.dados.fotoId ? h`<button type="button" class="mini" data-acao="ver-foto" ${cru(id(x.id))} aria-label="Abrir foto: ${x.texto || x.titulo}"><img data-foto="${x.dados.fotoId}" alt=""></button>` : '';
const btFoto = (alvo, classe = '') => h`<button type="button" class="bt ${classe}" data-acao="foto" ${cru(id(alvo))}>Adicionar foto</button>`;
const mais = (acao, rotulo) => h`<button type="button" class="mais" data-acao="${acao}" aria-label="${rotulo}">+</button>`;
function galeria(l, agora, alvo) {
  const f = ordenar(l.filter(x => x.dados.fotoId && !x.anulado)).reverse();
  return h`<section class="folga"><h2>Fotos</h2>${f.length ? h`<ul class="galeria">${f.map(x => h`<li>${miniatura(x)}<p class="menor">${quandoTexto(x, agora)}</p></li>`)}</ul>` : h`<p>Nenhuma foto ainda. Fotografe sempre do mesmo ângulo para comparar melhor.</p>`}<div class="fila folga">${btFoto(alvo)}</div></section>`;
}
/** Versão curta, para a linha do dia. */
const registroCurto = x => { const d = x.dados, g = d.levain && d.farinha && d.agua; return h`<li class="registro curto"><span class="margem">${horaRegistro(x)}</span><div class="corpo"><div><b>${x.titulo}</b><p class="menor">${g ? `${num(d.levain)} g de levain + ${num(d.farinha)} g de farinha + ${num(d.agua)} g de água = ${num(d.levain + d.farinha + d.agua)} g` : [detalhes(x.dados), x.texto !== x.titulo && x.texto].filter(Boolean).join(' ')}</p>${miniatura(x)}</div><button type="button" class="bt icone" data-acao="corrigir" ${cru(id(x.id))} aria-label="Corrigir registro: ${x.titulo}">${I.lapis}</button></div></li>`; };
const linhas = (l, agora, e, vazio) => l.length ? h`<ol class="linha">${l.map(x => registro(x, agora, e))}</ol>` : h`<p class="menor">${vazio}</p>`;

/* ---------- Diário ---------- */
/** O dia de um pão ou do levain em linhas curtas, só hora e nome. Repetições seguidas viram uma só. */
function resumoDoDia(l) {
  const p = [];
  for (const x of l) {
    if (['nota', 'foto', 'ficha'].includes(x.tipo)) continue;
    const u = p[p.length - 1]; if (u?.x.titulo === x.titulo) u.n++; else p.push({ x, n: 1 });
  }
  return p.length ? h`<ol class="resumo">${p.map(({ x, n }) => h`<li><b>${horaRegistro(x)}</b><span>${x.titulo}${n > 1 ? `, ${n} vezes` : ''}</span></li>`)}</ol>` : '';
}
/** Uma página por dia: fotos, o que a pessoa escreveu e um resumo. Os horários e as correções ficam em uma parte que abre. */
function paginasDoDia(e, agora, quais, onde) {
  const g = new Map(); for (const x of ordenar(e.eventos.filter(quais))) { const k = x.quando.slice(0, 10); g.set(k, [...(g.get(k) || []), x]); }
  const nomes = new Map([...[...e.fornadas].reverse().map(f => [f.id, f.nome]), ['levain', e.levain?.nome || 'Meu levain'], ['geral', 'Outras coisas']]), de = x => x.fornadaId || (x.sujeito === 'levain' ? 'levain' : 'geral');
  return [...g].reverse().map(([k, l]) => {
    const v = l.filter(x => !x.anulado), fotos = v.filter(x => x.dados.fotoId), d = diaRelativo(k, agora), grupos = [...nomes].map(([id, nome]) => [id, nome, v.filter(x => de(x) === id)]).filter(x => x[2].length);
    return h`<article class="cartao pagina-dia"><h2>${diaLongo(data(k))}</h2>${['hoje', 'ontem'].includes(d) ? h`<p class="menor">${d[0].toUpperCase() + d.slice(1)}</p>` : ''}
    ${fotos.length ? h`<ul class="tira">${fotos.map(x => h`<li>${miniatura(x)}<span class="menor">${horaRegistro(x)}</span></li>`)}</ul>` : ''}
    ${grupos.map(([id, nome, w]) => { const escritos = w.filter(x => x.texto && x.texto !== x.titulo && (x.tipo === 'nota' || x.tipo === 'foto' || x.texto.length > 60)); return h`<section>${onde === 'diario' ? h`<h3>${nome}</h3>` : ''}${escritos.map(x => h`<blockquote>${x.texto}</blockquote>`)}${resumoDoDia(w)}</section>`; })}
    <details id="dia-${onde}-${k}"><summary>Ver hora por hora e corrigir</summary>${linhas(l, agora, e)}</details></article>`;
  });
}
function diario(e, agora, ui) {
  const tem = [...[...e.fornadas].reverse().map(f => [f.id, f.nome]), ['levain', e.levain?.nome || 'Meu levain']].filter(([k]) => e.eventos.some(x => k === 'levain' ? x.sujeito === k : x.fornadaId === k)), sobre = tem.some(([k]) => k === ui.sobre) ? ui.sobre : '';
  const pg = paginasDoDia(e, agora, x => !sobre || (sobre === 'levain' ? x.sujeito === 'levain' : x.fornadaId === sobre), 'diario');
  return pagina('Diário', 'Um dia por página: as fotos, o que você escreveu e um resumo do que fez.', h`<div class="fila folga">${bt('diario', 'Escrever no diário', 'forte', sobre ? id(sobre) : '')}</div>
  ${tem.length > 1 ? h`<div class="filtros" role="group" aria-label="Mostrar no diário">${[['', 'Tudo'], ...tem].map(([k, n]) => h`<button type="button" class="bt" data-acao="sobre" data-id="${k}" aria-pressed="${k === sobre ? 'true' : 'false'}">${n}</button>`)}</div>` : ''}
  ${pg.length ? h`<div class="dias">${pg}</div>` : h`<p>O diário começa sozinho: tudo o que você registrar aparece aqui, dia por dia.</p>`}`);
}

/* ---------- Hoje ---------- */
function pote(L) {
  const d = L.nivel?.dados, alt = !d ? 0 : d.nivel === 'dobrou' ? 32 : d.nivel === 'cresceu' ? Math.min(38, (d.pct || 45) * .32) : d.nivel === 'baixou' ? 9 : 0;
  return cru(desenharPote(L.status, alt, !!d?.bolhas));
}
const avisoMofo = bt('sos', 'Vi mofo ou cor estranha', 'leve mofo');
const btLugar = (L, l, classe = '') => bt('lugar', !L.lugar ? noGenero(l, 'Anotar onde ele está') : L.lugar.lugar === 'geladeira' ? 'Tirar da geladeira' : 'Colocar na geladeira', classe);
const ondeEsta = (L, agora) => { const l = L.lugar; return !l ? 'Não anotado' : h`${LUGARES[l.lugar]}${l.tempo ? `, há ${l.tempo}` : ''}${l.desde ? h`<small>Desde ${quandoTexto(l.desde, agora)}</small>` : ''}`; };
const tempos = t => ['fora', 'geladeira'].filter(k => t[k] >= 5).map(k => `${duracao(t[k])} ${k === 'fora' ? 'fora' : 'na geladeira'}`).join(' e ');
export function cartaoLevain(e, agora, curto = false) {
  const L = levain(e, agora);
  if (!L) return h`<section class="cartao"><h2>Meu levain</h2><p>Ainda não há levain no caderno. Adicione o seu para acompanhar alimentações, crescimento e fotos.</p><div class="fila">${bt('mais-levain', 'Adicionar meu levain', 'forte')}${avisoMofo}</div></section>`;
  const a = L.alim, prop = a && proporcao(a.dados), tarefa = e.tarefas.find(t => t.chave === 'levain' && t.status === 'aberta');
  const situacao = h`<div class="situacao">${pote(L)}<div><strong><span class="so-leitor">Situação: </span>${noGenero(e.levain, L.status)}</strong><p class="menor">${noGenero(e.levain, L.porque)}</p></div></div>`;
  const semNome = e.levain.nome ? '' : bt('batizar', 'Dar um nome', 'leve');
  const olhar = tarefa ? horaTarefa(tarefa, agora) : 'Sem horário na lista';
  if (curto) return h`<section class="cartao" aria-labelledby="t-levain"><header><h2 id="t-levain">${e.levain.nome || 'Meu levain'}</h2>${semNome}</header>${situacao}
  <dl class="par"><dt>Onde está</dt><dd>${ondeEsta(L, agora)}</dd><dt>Última alimentação</dt><dd>${a ? `${prop ? prop + ', ' : ''}${quandoTexto(a, agora)}` : 'Nenhuma registrada'}</dd><dt>Nível</dt><dd>${L.nivel ? nivelTexto(L.nivel.dados) : 'Não anotado'}</dd><dt>Próxima olhada</dt><dd>${olhar}</dd></dl>
  <div class="fila">${bt('observar', 'Observar')}${btLugar(L, e.levain)}<a class="bt leve" href="#/levain">Abrir Meu levain</a>${avisoMofo}</div></section>`;
  return h`<section class="cartao" aria-labelledby="t-levain">${e.levain.nome ? h`<h2 id="t-levain" class="plaquinha">${e.levain.nome}</h2>` : h`<h2 id="t-levain">Como ele está</h2><div class="convite"><p><b>Seu levain ainda não tem nome.</b> Todo levain de estimação merece um.</p>${bt('batizar', 'Dar um nome', 'forte')}</div>`}${situacao}
  <dl class="par"><dt>Onde está</dt><dd>${ondeEsta(L, agora)}</dd>${L.tempos && tempos(L.tempos) ? h`<dt>Desde que comeu</dt><dd>${tempos(L.tempos)}</dd>` : ''}
  ${e.levain.nome ? h`<dt>Nome</dt><dd>${e.levain.nome}<br>${bt('batizar', 'Trocar o nome', 'leve junto')}</dd>` : ''}<dt>Consistência</dt><dd>${e.levain.tipo}</dd><dt>Origem</dt><dd>${e.levain.origem || 'Não anotada'}${e.levain.recebidoEm ? h`<small>Recebido em ${diaCurto(e.levain.recebidoEm)}</small>` : ''}</dd>
  <dt>Última alimentação</dt><dd>${a ? h`${quandoTexto(a, agora)}<small>${gramas(a.dados) || 'Quantidades não anotadas'}</small>` : 'Nenhuma registrada'}</dd>
  <dt>${termo('proporcao', 'Proporção')}</dt><dd>${prop || 'Não anotada'}${prop ? h`<small>levain, farinha e água</small>` : ''}</dd>
  ${e.levain.farinha ? h`<dt>Farinha</dt><dd>${e.levain.farinha}</dd>` : ''}<dt>Cozinha</dt><dd>${num(e.perfil.temperatura)} °C</dd>
  <dt>Nível</dt><dd>${L.nivel ? h`${nivelTexto(L.nivel.dados)}<small>${quandoTexto(L.nivel, agora)}</small>` : 'Nada anotado desde a alimentação'}</dd>
  <dt>Próxima olhada</dt><dd>${olhar}<small>Hora sugerida para olhar. Não é previsão do ${termo('pico', 'pico')}</small></dd></dl>
  <div class="fila">${bt('observar', `Observar ${chamar(e.levain)}`, e.levain.nome ? 'forte' : '')}${btLugar(L, e.levain)}${bt('etapa-levain', 'Registrar outra coisa')}${bt('calcular', 'Calcular alimentação')}${avisoMofo}</div></section>`;
}
export const contagem = ate => { const s = Math.max(0, Math.ceil((ate - Date.now()) / 1000)), p = x => String(x).padStart(2, '0'); return s >= 3600 ? `${Math.floor(s / 3600)}:${p(Math.floor(s % 3600 / 60))}:${p(s % 60)}` : `${p(Math.floor(s / 60))}:${p(s % 60)}`; };
const timers = e => { const l = e.tarefas.filter(t => t.timer && t.status === 'aberta').sort((a, b) => a.timer - b.timer); return l.length ? h`<section class="timers" aria-label="Timers">${l.map(t => h`<div class="timer ${t.timer <= Date.now() ? 'acabou' : ''}"><div><b>${t.titulo}</b><p class="menor">${t.timer <= Date.now() ? 'Deu o tempo' : `Toca às ${hora(t.quando)}`}</p></div><strong data-conta="${t.timer}" role="timer">${contagem(t.timer)}</strong><button type="button" class="bt leve" data-acao="concluir" ${cru(id(t.id))} aria-label="Concluir: ${t.titulo}">Concluir</button></div>`)}</section>` : ''; };
const andamento = (e, f, agora) => { const a = emAndamento(e, f, agora); return a ? h`<div class="andamento"><b>${a.evento.titulo}</b><p>${a.tempo[0].toUpperCase() + a.tempo.slice(1)}${detalhes(a.evento.dados) ? `. ${detalhes(a.evento.dados)}` : '.'}</p><p class="menor">${a.fase === 'antes' ? `Vale olhar às ${hora(a.olhar)}.` : a.fase === 'durante' ? 'Já dá para olhar.' : 'Já passou do tempo mais comum. Vale olhar agora.'}</p></div>` : ''; };
const lados = n => cru(`<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="13" y="13" width="22" height="22" rx="6" fill="#E3C68C" stroke="#24503F" stroke-width="1.5"/>${[[24, 5], [43, 24], [24, 43], [5, 24]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="4" fill="${i < n ? '#24503F' : '#FFFFFF'}" stroke="#24503F" stroke-width="1.5"/>`).join('')}</svg>`);
export function cartaoFornada(e, agora, f = fornadaAtual(e), curto = false) {
  if (!f) return h`<section class="cartao"><h2>Fornada atual</h2><p>Nenhum pão em andamento.${e.fornadas.length ? ' A última fornada está em Fornadas.' : ''}</p><div class="fila">${bt('mais-fornada', 'Adicionar um pão', 'forte')}</div></section>`;
  const s = fornada(e, f), hd = hidratacao(f), far = f.ingredientes.find(i => i.id === 'farinha')?.g;
  const cab = h`<header><div><h2 id="t-forn">${f.nome}</h2><p class="menor">Fornada #${f.id}${s.concluida ? '' : ', em andamento'}</p></div></header>
  <p class="etapa">${s.concluida ? 'Concluída' : s.etapa.nome}${s.lugar === 'geladeira' ? ', na geladeira' : ''}</p>
  <ol class="progresso" aria-label="Progresso da fornada">${ETAPAS.map((x, i) => { const c = s.concluida || i < s.i ? 'feito' : i === s.i ? 'agora' : ''; return h`<li class="${c}"><span class="so-leitor">${x.nome}: ${c === 'feito' ? 'etapa anterior' : c ? 'agora' : 'a fazer'}</span></li>`; })}</ol><p class="menor">Etapa ${s.i + 1} de ${ETAPAS.length}</p>`;
  if (curto) return h`<section class="cartao" aria-labelledby="t-forn">${cab}${andamento(e, f, agora)}<div class="fila">${bt('etapa', 'Registrar etapa')}<a class="bt leve" href="#/fornadas">Ver a ficha</a>${btFoto(f.id, 'leve')}</div></section>`;
  return h`<section class="cartao" aria-labelledby="t-forn">${cab}${andamento(e, f, agora)}
  <div class="dobras"><div class="conta"><div><strong>${s.rodadas} ${s.rodadas === 1 ? 'rodada' : 'rodadas'}</strong><span class="menor">de dobras no caderno</span></div>${s.i < 2 ? h`<div class="lados">${lados(s.movimentos)}<span class="menor"><b>${s.movimentos} de 4</b> movimentos na rodada atual</span></div>` : ''}</div>
  <p class="menor">Uma dobra é um movimento só. Uma rodada são quatro movimentos, um de cada lado da massa.</p></div>
  ${!f.ingredientes.length ? h`<p class="menor">Os ingredientes deste pão ainda não foram anotados.</p><div class="fila"><button type="button" class="bt" data-acao="ficha" ${cru(id(f.id))}>Anotar ingredientes</button></div>` : h`<table class="tabela"><caption>Ingredientes</caption><thead class="so-leitor"><tr><th scope="col">Ingrediente</th><th scope="col">Peso</th><th scope="col">Sobre a farinha</th></tr></thead><tbody>${f.ingredientes.map(i => h`<tr><th scope="row">${i.nome}</th><td>${num(i.g)} g</td><td>${far ? num(i.g / far * 100) + '%' : ''}</td></tr>`)}</tbody></table>
  <dl class="par"><dt>${termo('hidratacao', 'Hidratação')}</dt><dd>${hd ? num(hd.pct) + '%' : 'Não calculada'}<small>Contando a farinha e a água do levain</small></dd></dl>`}
  ${s.notas.length ? h`<h3 class="folga">Observações</h3><ul class="notas">${s.notas.slice(-4).map(x => h`<li><b>${x.titulo}</b><br><span class="menor">${[detalhes(x.dados), x.texto].filter(Boolean).join(' ')} (${quandoTexto(x, agora)})</span></li>`)}</ul>` : ''}
  ${s.concluida ? '' : h`<div class="proximo"><span class="menor">Próximo passo</span><b>${s.i === 1 && s.movimentos ? 'Completar a rodada de dobras' : s.etapa.proximo}</b><p>${s.etapa.detalhe}</p></div><div class="fila">${bt('etapa', 'Registrar etapa', 'forte')}</div>`}</section>`;
}
const botoesTarefa = (t, forte) => h`<div class="fila">${[['concluir', 'Concluir'], ['adiar', 'Adiar'], ['corrigir-tarefa', 'Corrigir']].map(([a, r], i) => h`<button type="button" class="bt ${i || !forte ? 'leve' : 'forte'}" data-acao="${a}" ${cru(id(t.id))} aria-label="${r}: ${t.titulo}">${r}</button>`)}</div>`;
const tempoTarefa = (t, agora) => t.quando ? horaTarefa(t, agora) : t.chave === 'verificacao' ? 'nesta etapa' : 'quando a massa pedir';
function cartaoAgora(e, agora, ui) {
  const [t, ...outras] = passos(e, agora), feitas = tarefas(e, agora).feitas;
  if (!t && !feitas.length) return h`<section class="cartao agora" aria-labelledby="t-agora"><h2 id="t-agora">Agora</h2><p>Nada na lista. O próximo registro cria o próximo passo.</p></section>`;
  const futuro = t?.quando && t.quando > iso(agora) && !(t.soDia && t.quando.slice(0, 10) === dia(agora));
  const n = outras.length, rot = n ? `${n === 1 ? 'Próximo passo' : `Próximos ${n} passos`}` : 'Feitas hoje';
  return h`<section class="cartao agora" aria-labelledby="t-agora"><h2 id="t-agora">${futuro ? 'A seguir' : 'Agora'}</h2>
  ${t ? h`<div class="destaque"><b>${t.titulo}</b><p>${t.detalhe}</p>${t.quando ? h`<p class="hora">${horaTarefa(t, agora)}</p>` : ''}${botoesTarefa(t, true)}</div>` : h`<p>Tudo feito por agora.</p>`}
  ${n || feitas.length ? h`<button type="button" class="abre" data-acao="passos" aria-expanded="${ui.passos ? 'true' : 'false'}" aria-controls="outros">${rot}</button>
  <div id="outros" ${ui.passos ? '' : cru('hidden')}><ul>${outras.map(t => h`<li class="tarefa"><span class="hora">${tempoTarefa(t, agora)}</span><b>${t.titulo}</b>${t.detalhe ? h`<p class="menor">${t.detalhe}</p>` : ''}${botoesTarefa(t)}</li>`)}</ul>
  ${feitas.length ? h`${n ? h`<h3 class="folga">Feitas hoje</h3>` : ''}<ul>${feitas.map(t => h`<li class="tarefa feita"><b>${t.titulo}</b>${t.porRegistro ? h`<span class="menor">Concluída por um registro seu</span>` : h`<span class="menor">Concluída</span><div class="fila"><button type="button" class="bt leve" data-acao="reabrir" ${cru(id(t.id))} aria-label="Reabrir: ${t.titulo}">Reabrir</button></div>`}</li>`)}</ul>` : ''}</div>` : ''}</section>`;
}
/** Mostra os endereços de um texto como links que dá para tocar. */
const comLinks = t => t.split(/(https?:\/\/[^\s<>"]*[^\s<>".,;:!?)\]*])/).map((p, i) => i % 2 ? h`<a href="${p}" target="_blank" rel="noopener noreferrer">${rede(p) || dominio(p)}<span class="so-leitor"> (abre em outra janela)</span></a>` : p);
const pensando = a => h`<li class="fala assistente pensando"><span class="so-leitor">Agente: </span>${a.texto ? h`<p>${comLinks(a.texto)}</p>` : ''}<p class="menor">${a.texto ? 'Escrevendo...' : 'Lendo o caderno...'}</p></li>`;
function fala(m, e, agora, falando) {
  if (m.de === 'pessoa') return h`<li class="fala pessoa"><span class="so-leitor">Você: </span><p>${m.texto}</p></li>`;
  const evs = (m.eventoIds || []).map(i => e.eventos.find(x => x.id === i)).filter(Boolean);
  return h`<li class="fala assistente"><span class="so-leitor">Assistente: </span><p>${comLinks(m.texto)}</p>
  ${evs.map(x => h`<div class="recibo ${x.anulado ? 'anulado' : ''}">${x.anulado ? h`Anulado: ${x.titulo}` : h`<b>No caderno:</b> ${x.titulo}, ${quandoTexto(x, agora)}`}<div class="fila">${x.anulado ? bt('restaurar', 'Restaurar', 'leve', id(x.id)) : h`${bt('corrigir', 'Corrigir', 'leve', id(x.id))}${bt('anular', 'Desfazer', 'leve', id(x.id))}`}</div></div>`)}
  ${m.opcoes?.length ? m.escolhida == null ? h`<div class="fila">${m.opcoes.map((o, i) => bt('escolher', o.rotulo, '', `${id(m.id)} data-i="${i}"`))}</div>` : h`<p class="escolha">Você escolheu: ${m.opcoes[m.escolhida].rotulo}</p>` : ''}
  <div class="fila">${m.abrir ? m.abrir.rota ? h`<a class="bt" href="#/${m.abrir.rota}">${m.abrir.rotulo}</a>` : bt(m.abrir.dialogo, m.abrir.rotulo) : ''}${m.corrigirId ? bt('corrigir', 'Corrigir', '', id(m.corrigirId)) : ''}${'speechSynthesis' in window ? bt('ouvir', falando === m.id ? 'Parar' : 'Ouvir resposta', 'leve', id(m.id)) : ''}</div></li>`;
}
function linhaDoDia(e, agora) {
  const todos = ativos(e), k = dia(agora); let l = todos.filter(x => x.quando.slice(0, 10) === k), aviso = '';
  if (!l.length && todos.length) { const u = todos[todos.length - 1].quando; l = todos.filter(x => x.quando.slice(0, 10) === u.slice(0, 10)); aviso = `Nada anotado hoje ainda. Os últimos registros são de ${diaRelativo(u, agora)}:`; }
  const corte = l.slice(-8);
  return h`<section aria-labelledby="t-lin"><h2 id="t-lin">Linha do dia</h2>${aviso ? h`<p class="menor">${aviso}</p>` : ''}${l.length ? h`<ol class="linha curta">${corte.map(registroCurto)}</ol>` : h`<p>Nada anotado ainda. O que você registrar aparece aqui, em ordem de horário.</p>`}<a class="bt leve" href="#/diario">${l.length > 8 ? `Ver os outros ${l.length - 8} no Diário` : 'Abrir o Diário'}</a></section>`;
}
export function hoje(e, agora, ui) {
  const p = e.perfil, falas = ui.tudo ? e.mensagens : e.mensagens.slice(Math.max(0, e.mensagens.findLastIndex(m => m.de === 'pessoa')));
  return h`<header class="topo"><div class="faixa" aria-hidden="true"></div><h1>${saudacao(agora)}${p.nome ? `, ${p.nome}` : ''}</h1>
  <p class="local"><span>${diaLongo(agora).replace('-feira', '')}</span>${p.cidade ? h`<span aria-hidden="true">·</span><span>${p.cidade}</span>` : ''}<span aria-hidden="true">·</span><button type="button" class="temp" data-acao="temperatura" aria-label="Temperatura da cozinha: ${num(p.temperatura)} graus. Editar">${num(p.temperatura)} °C${I.lapis}</button></p>
  <p class="estado">${mensagemDoDia(e, agora)}</p></header>
  ${timers(e)}<div class="grade"><div class="coluna">${linhaDoDia(e, agora)}${cartaoAgora(e, agora, ui)}</div>
  <div class="coluna">${cartaoLevain(e, agora, true)}${cartaoFornada(e, agora, undefined, true)}
  <div><form class="caixa" id="conversar"><label for="mensagem">O que vamos fazer hoje?</label><textarea id="mensagem" maxlength="1200" enterkeyhint="send" placeholder="Terminei a última rodada de dobras." aria-describedby="dica">${ui.rascunho}</textarea>
  <div class="pe">${ui.podeDitar ? h`<button type="button" class="bt mic" data-acao="ditar" aria-pressed="${ui.ditando ? 'true' : 'false'}">${I.mic}${ui.ditando ? 'Parar' : 'Ditar'}</button>` : ''}<button class="bt forte">Enviar</button></div>
  <p class="dica" id="dica">${ui.ditando ? 'Ouvindo. O texto aparece acima e só vai quando você tocar em Enviar.' : `${ligado() ? 'Conte o que fez ou pergunte. Ações claras vão para o caderno, e as dúvidas vão para o agente. Ele é uma IA e pode errar.' : 'Sou uma assistente simples, sem inteligência artificial. Registro ações claras e pergunto na dúvida.'}${ui.podeDitar ? '' : ' Para ditar, use o microfone do teclado.'}`}</p></form>
  <div class="sugestoes" role="group" aria-label="Sugestões rápidas">${bt('etapa', 'Registrar etapa')}${bt('observar', `Observar ${chamar(e.levain)}`)}${bt('calcular', 'Calcular alimentação')}${bt('timer', 'Novo timer')}${bt('tutor', 'Perguntar ao tutor')}</div>
  ${falas.length ? h`<section class="conversa" aria-labelledby="t-conv"><div class="cab"><h2 id="t-conv">Conversa</h2>${e.mensagens.length > falas.length || ui.tudo ? bt('tudo', ui.tudo ? 'Mostrar só a última' : 'Ver conversa inteira', 'leve') : ''}</div><ul class="falas">${falas.map(m => fala(m, e, agora, ui.falando))}${ui.agente ? pensando(ui.agente) : ''}</ul></section>` : ''}</div></div></div>${mais('mais-hoje', 'Adicionar um registro')}`;
}

/* ---------- Outras áreas ---------- */
const VERSAO = 14; // acompanhe o número em sw.js
const pagina = (titulo, sub, ...c) => h`<div class="pagina"><header><h1>${titulo}</h1>${sub ? h`<p>${sub}</p>` : ''}</header>${c}</div>`;
const vazia = (nome, texto, fase, extra = '') => h`<div class="pagina"><header><h1>${nome}</h1></header><section class="vazio"><div class="faixa" aria-hidden="true"></div><div class="dentro"><p class="etq">Em preparo, para a fase ${fase}</p><p>${texto}</p>${extra}</div></section></div>`;
const dominio = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
function descobertas(e, a, ui) {
  const usados = [...new Set(e.links.map(l => l.assunto))].sort((x, y) => x.localeCompare(y, 'pt-BR')), filtro = usados.includes(ui.assunto) ? ui.assunto : '';
  const l = e.links.filter(x => !filtro || x.assunto === filtro);
  return pagina('Descobertas', 'Sites, vídeos e receitas que você quer ter por perto.', h`<div class="fila folga">${bt('link', 'Guardar um link', 'forte')}</div>
  ${usados.length > 1 ? h`<div class="filtros" role="group" aria-label="Mostrar por assunto">${['', ...usados].map(x => h`<button type="button" class="bt" data-acao="assunto" data-id="${x || 'todos'}" data-assunto="${x}" aria-pressed="${x === filtro ? 'true' : 'false'}">${x || 'Todos'}</button>`)}</div>` : ''}
  ${l.length ? h`<ul class="links">${l.map(x => h`<li class="cartao"><p class="assunto">${x.assunto}</p><h2><a href="${/^https?:/i.test(x.url) ? x.url : '#'}" target="_blank" rel="noopener noreferrer">${x.nome}<span class="so-leitor"> (abre em outra janela)</span></a></h2><p class="menor">${rede(x.url) || dominio(x.url)}</p>${x.motivo ? h`<p class="motivo"><span class="menor">Por que guardei:</span> ${x.motivo}</p>` : ''}${x.receita ? h`<details class="receita"><summary>Ver receita ou anotações</summary><p>${x.receita}</p></details>` : ''}<div class="fila"><button type="button" class="bt leve" data-acao="link" ${cru(id(x.id))} aria-label="Editar: ${x.nome}">Editar</button><button type="button" class="bt leve" data-acao="apagar-link" ${cru(id(x.id))} aria-label="Apagar: ${x.nome}">Apagar</button></div></li>`)}</ul>` : h`<p>Nenhum link guardado. Copie o endereço de um site ou post, toque em "Guardar um link" e cole.</p>`}
  <p class="menor folga">O aplicativo guarda o endereço e o que você anotar. Ele ainda não lê o conteúdo dos links nem pesquisa na internet.</p>`);
}
function tutoriais(e) {
  const l = [...(e.tutoriais || [])].reverse();
  return pagina('Tutoriais', 'O que você aprendeu com os seus pães, para não esquecer.', h`<div class="fila folga">${bt('tutorial', 'Novo tutorial', 'forte')}</div>
  ${l.length ? h`<ul class="links">${l.map(t => h`<li class="cartao"><p class="assunto">${t.tema}</p><h2>${t.titulo}</h2>${t.texto ? h`<details class="receita"><summary>Ler</summary><p>${comLinks(t.texto)}</p></details>` : ''}${t.links?.length ? h`<ul class="notas">${t.links.map(u => h`<li><a href="${/^https?:/i.test(u) ? u : '#'}" target="_blank" rel="noopener noreferrer">${rede(u) || dominio(u)}<span class="so-leitor"> (abre em outra janela)</span></a></li>`)}</ul>` : ''}<div class="fila">${bt('tutorial', 'Editar', 'leve', id(t.id))}${bt('apagar-tutorial', 'Apagar', 'leve', id(t.id))}</div></li>`)}</ul>` : h`<p>Nada guardado ainda. Quando aprender algo, como um jeito de modelar que deu certo, escreva aqui e cole o vídeo que ajudou.</p>`}`);
}
function marca(e) {
  const l = e.levain, baixar = (n, t, tipo) => h`<button type="button" class="bt leve" data-acao="peca" data-id="${n}" data-tipo="${tipo}" aria-label="Salvar ${t} em ${tipo.toUpperCase()}">${tipo.toUpperCase()}</button>`;
  return pagina('Identidade visual', 'As peças do Ateliê, para salvar, imprimir e colar nos potes.', h`<section class="folga"><h2>Cartãozinho de presente</h2>${l?.nome ? h`<p class="menor">Frente e verso, 9 x 13 cm, com o nome que está em Meu levain.</p>
  <div class="cartaozinhos">${[['frente', 'Frente do cartão'], ['verso', 'Verso do cartão']].map(([k, t]) => h`<figure><img data-cartao="${k}" width="1360" height="1964" alt="${t}, com o nome ${l.nome}"><button type="button" class="bt" data-acao="cartao" data-id="${k}">Salvar ${k}</button></figure>`)}</div>` : h`<div class="convite"><p>O cartão leva o nome do seu levain. Dê um nome primeiro e ele aparece aqui.</p>${bt(l ? 'batizar' : 'mais-levain', l ? 'Dar um nome' : 'Adicionar meu levain', 'forte')}</div>`}</section>
  <section class="folga"><h2>Etiquetinha</h2><p class="menor">Quadrada, 6 x 6 cm, para mandar junto com o pão ou pelo celular.</p><div class="cartaozinhos">${[['amor', 'Feito com amor'], ['amor-levain', 'Feito com amor e levain']].map(([k, t]) => h`<figure><img data-etiqueta="${k}" width="1080" height="1080" alt="Etiqueta: ${t}"><button type="button" class="bt" data-acao="etiqueta" data-id="${k}" aria-label="Salvar etiqueta: ${t}">Salvar</button></figure>`)}</div></section>
  <p class="menor folga">PNG serve para quase tudo. SVG é para gráfica, porque aumenta sem perder qualidade.</p>
  ${PECAS.map(([t, d, ps]) => h`<section class="folga"><h2>${t}</h2>${d ? h`<p class="menor">${d}</p>` : ''}<ul class="pecas">${ps.map(([n, r, f]) => h`<li><div class="quadro ${f || ''}">${f === 'cheio' ? h`<div style="background-image:url(img/marca/${n}.svg)"></div>` : h`<img src="img/marca/${n}.svg" alt="" loading="lazy">`}</div><b>${r}</b><div class="fila">${baixar(n, r, 'png')}${baixar(n, r, 'svg')}</div></li>`)}</ul></section>`)}
  <section class="folga"><h2>Cores</h2><p class="menor">Toque para copiar o código.</p><div class="cores">${CORES.map(([c, n, claro]) => h`<button type="button" data-acao="cor" data-id="${c}" style="background:${c};color:${claro ? '#FBF7EE' : '#2B2521'}">${n}<small>${c}</small></button>`)}</div></section>
  <section class="folga"><h2>Letras</h2><p class="amostra">Newsreader, para títulos e nomes.</p><p>Instrument Sans, para textos e instruções.</p></section>`);
}
export const telas = {
  hoje, descobertas, marca, tutoriais, diario, registros: diario,
  levain: (e, a) => pagina('Meu levain', '', h`${timers(e)}<div class="grade"><div>${cartaoLevain(e, a)}${galeria(e.eventos.filter(x => x.sujeito === 'levain'), a, 'levain')}</div><section><h2>Dia a dia</h2>${e.eventos.some(x => x.sujeito === 'levain') ? h`<div class="dias">${paginasDoDia(e, a, x => x.sujeito === 'levain', 'levain')}</div>` : h`<p>Nenhum registro ainda.</p>`}</section></div>${mais('mais-levain', e.levain ? 'Adicionar em Meu levain' : 'Adicionar meu levain')}`),
  fornadas: (e, a) => pagina('Fornadas', 'Cada pão tem sua ficha, suas fotos e sua história.', h`${timers(e)}${e.fornadas.length ? [...e.fornadas].reverse().map(f => h`<div class="grade"><div>${cartaoFornada(e, a, f)}${galeria(e.eventos.filter(x => x.fornadaId === f.id), a, f.id)}</div><section><h2>Dia a dia deste pão</h2><div class="fila"><button type="button" class="bt" data-acao="diario" ${cru(id(f.id))}>Escrever no diário</button></div><div class="dias">${paginasDoDia(e, a, x => x.fornadaId === f.id, `pao-${f.id}`)}</div></section></div>`) : h`<section class="cartao"><p>Nenhum pão no caderno ainda. Adicione o que você está fazendo agora, mesmo que já tenha começado.</p><div class="fila">${bt('mais-fornada', 'Adicionar um pão', 'forte')}</div></section>`}${mais('mais-fornada', 'Adicionar em Fornadas')}`),
  receitas: () => vazia('Receitas', 'Aqui vão ficar suas receitas, com a original preservada e uma versão para cada adaptação. Também terá ideias para usar o descarte do levain.', 3, h`<a class="bt" href="#/fornadas">Ver os ingredientes do pão atual</a>`),
  calculadoras: () => pagina('Calculadoras', '', h`<div class="grade"><section class="cartao"><h2>Alimentação do levain</h2><p>Diga quanto levain fica no pote e a ${termo('proporcao', 'proporção')}. Eu calculo a farinha e a água.</p><div class="fila">${bt('calcular', 'Calcular alimentação', 'forte')}</div></section><section><p class="etq">Em preparo, para a fase 3</p><p>Hidratação da massa e ajuste da receita para mais ou menos pães.</p></section></div><section class="folga"><h2>Termos</h2><p class="menor">Toque para ver uma explicação curta.</p><div class="fila folga">${Object.entries(TERMOS).map(([k, x]) => h`<button type="button" class="bt" data-acao="termo" data-id="${k}">${x.nome}</button>`)}</div></section>`),
  mais: () => pagina('Mais', '', h`<ul class="lista-mais">${[...AREAS.slice(4), ['ajustes', 'Ajustes']].map(([r, n]) => h`<li><a href="#/${r}">${I[r]}${n}</a></li>`)}</ul>`),
  ajustes: (e, a, ui) => pagina('Ajustes', '', h`<div class="grade"><form class="cartao pilha" id="perfil" novalidate><h2>Seu ateliê</h2><label class="campo"><span>Nome</span><input name="nome" value="${e.perfil.nome}" maxlength="40" autocomplete="off"></label><label class="campo"><span>Cidade</span><input name="cidade" value="${e.perfil.cidade}" maxlength="60" autocomplete="off"></label><label class="campo curto"><span>Temperatura da cozinha, em °C</span><input name="temperatura" inputmode="decimal" value="${num(e.perfil.temperatura)}" autocomplete="off"></label><p class="erro" role="alert" hidden></p><button class="bt forte">Guardar</button></form>
  <section class="cartao pilha"><h2>Cópia dos dados</h2><p>O caderno fica guardado só neste navegador, sem sincronizar com outros aparelhos. Exporte de vez em quando: se os dados do navegador forem limpos, a cópia traz o caderno de volta. Um arquivo só com registros é juntado ao caderno, sem trocar nada.</p><div class="fila">${bt('exportar', 'Exportar cópia', 'forte')}${bt('importar', 'Importar cópia')}</div>${ui.temAnterior ? h`<div><p class="menor">Há um caderno guardado de antes da última importação.</p>${bt('voltar-importacao', 'Voltar ao caderno anterior')}</div>` : ''}</section>${cartaoAgente()}</div><p class="menor folga">Versão ${VERSAO} do aplicativo. Ele procura a versão nova quando você o abre com internet.</p>`),
};
function cartaoAgente() {
  const oque = h`<p class="menor">Quando você pergunta, vão para a IA ${ligado() ? qualIa() : 'gratuita da Cloudflare'} a pergunta, a conversa recente, os dados do levain e do pão e os últimos registros. Seu nome, sua cidade e suas fotos do caderno não são enviados, a menos que você os escreva na conversa.</p>`;
  if (!ligado()) return h`<form class="cartao pilha" id="agente" novalidate><h2>Agente e avisos</h2><p>Ligue o app ao seu servidor para tirar dúvidas com a IA e receber o aviso dos timers com o celular bloqueado.</p><label class="campo"><span>Endereço do servidor</span><input name="endereco" inputmode="url" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="atelie-tutor.exemplo.workers.dev"></label><label class="campo"><span>Senha</span><small>A mesma que você criou na Cloudflare.</small><input name="senha" type="password" autocomplete="off"></label><p class="erro" role="alert" hidden></p><button class="bt forte">Ligar o agente</button>${oque}</form>`;
  return h`<section class="cartao pilha"><h2>Agente e avisos</h2><p><b>O agente está ligado.</b> Pergunte em Hoje, na caixa de conversa.</p>${comAvisos() ? h`<p><b>Os avisos estão ligados.</b> Os timers avisam mesmo com o celular bloqueado.</p><div class="fila">${bt('testar-aviso', 'Testar o aviso')}</div>` : podeAvisar() ? h`<p>Falta ligar os avisos, para o timer chamar você com o celular bloqueado.</p><div class="fila">${bt('avisos', 'Ligar os avisos', 'forte')}</div>` : h`<p>Para receber avisos no iPhone, abra o Ateliê pelo ícone da Tela de Início.</p>`}${oque}<div class="fila">${bt('agente-desligar', 'Desligar o agente', 'leve')}</div></section>`;
}
export const boasVindas = () => h`<div class="boas"><div class="selo">${cru(CARIMBO)}</div><h1>Ateliê do Levain</h1><p>Este caderno está vazio. Traga uma cópia que você exportou ou comece em branco.</p><div class="fila">${bt('importar', 'Importar cópia', 'forte')}</div><form id="comecar" class="pilha"><label class="campo"><span>Seu nome</span><input name="nome" maxlength="40" required autocomplete="off"></label><button class="bt">Começar em branco</button></form></div>`;
