// O que o app conclui a partir dos registros. Nada aqui é guardado como fato:
// se um registro for corrigido, a etapa, o status e as tarefas são recalculados.
import { data, iso, dia, somaMin, somaDias, hora, novoId, num, diaRelativo, duracao } from './util.js';

export const ETAPAS = [
  { id: 'mistura', nome: 'Mistura', proximo: 'Começar as dobras', detalhe: 'Depois que a farinha absorver a água, as dobras dão força à massa.', verificar: 'Conferir se não sobrou farinha seca' },
  { id: 'dobras', nome: 'Dobras', proximo: 'Fazer outra rodada ou encerrar as dobras', detalhe: 'Se a massa ainda se espalha fácil, outra rodada pode ajudar. Se já segura a forma, encerre.', verificar: 'Conferir se a massa está mais lisa e firme' },
  { id: 'fermentacao', nome: 'Fermentação', proximo: 'Olhar a massa', detalhe: 'Procure mais volume, bolhas e uma massa que balança quando você mexe a tigela. Ela diz mais do que o relógio.', verificar: 'Modelar quando a massa estiver aerada' },
  { id: 'modelagem', nome: 'Modelagem', proximo: 'Colocar a massa para a segunda fermentação', detalhe: 'Forme o pão com delicadeza e acomode no cesto ou na forma.', verificar: 'Conferir se a superfície ficou esticada' },
  { id: 'segunda', nome: 'Segunda fermentação', proximo: 'Levar ao forno', detalhe: 'Pode ser na cozinha ou na geladeira. O frio deixa tudo mais lento.', verificar: 'Apertar de leve: a marca do dedo deve voltar devagar' },
  { id: 'forno', nome: 'Forno', proximo: 'Tirar do forno', detalhe: 'O pão fica pronto quando a crosta está bem dourada e o fundo soa oco.', verificar: 'Conferir a cor da crosta' },
  { id: 'pronto', nome: 'Esfriar e provar', proximo: 'Esperar esfriar antes de cortar', detalhe: 'O miolo termina de firmar enquanto o pão esfria.', verificar: 'Conferir se o pão já está frio' },
];
export const posEtapa = id => ETAPAS.findIndex(e => e.id === id);

export const ordenar = l => [...l].sort((a, b) => a.quando < b.quando ? -1 : a.quando > b.quando ? 1 : a.criadoEm < b.criadoEm ? -1 : a.criadoEm > b.criadoEm ? 1 : 0);
export const ativos = (e, f = () => true) => ordenar(e.eventos.filter(x => !x.anulado && f(x)));
export const fornadaAtual = e => e.fornadas.find(f => !fornada(e, f).concluida) || null;

/** Reconta a fornada do começo, registro por registro. */
export function fornada(e, f) {
  let i = 0, ultima = false, rodadas = 0, movimentos = 0, lugar = '', concluida = false; const notas = [];
  for (const x of ativos(e, x => x.fornadaId === f.id)) {
    const d = x.dados;
    if (x.tipo === 'rodada') { rodadas = d.numero; movimentos = 0; ultima ||= !!d.ultima; if (i < 1) i = 1; if (d.ultima && i < 2) i = 2; }
    if (x.tipo === 'movimento') { if (i < 1) i = 1; if (d.numero >= 4) { rodadas++; movimentos = 0; } else movimentos = d.numero; }
    if (x.tipo === 'etapa') { if (d.para === 'concluida') { i = 6; concluida = true; } else { i = posEtapa(d.para); concluida = false; } }
    if (d.desde && posEtapa(d.desde) > i) i = posEtapa(d.desde);
    if (x.tipo === 'local') lugar = d.lugar;
    if (['sal', 'obs-massa', 'nota'].includes(x.tipo) || ['obs-massa', 'dedo', 'cortei'].includes(d.passo)) notas.push(x);
  }
  return { etapa: ETAPAS[i], i, ultima, rodadas, movimentos, lugar, concluida, notas };
}
export function hidratacao(f) {
  const g = k => f.ingredientes.find(x => x.id === k)?.g || 0;
  const pre = g('levain') / (1 + (f.hidratacaoLevain || 100) / 100);           // farinha que vem no levain
  const far = g('farinha') + pre, agua = g('agua') + g('levain') - pre;
  return far ? { pct: agua / far * 100, far, agua } : null;
}

export const NIVEIS = { mesmo: 'Ainda no nível da marca', cresceu: 'Cresceu', dobrou: 'Dobrou de tamanho', baixou: 'Baixou depois de crescer' };
export const nivelTexto = d => !d.nivel ? 'Nível não anotado' : d.nivel === 'cresceu' && d.pct ? `Cresceu cerca de ${num(d.pct)}%` : NIVEIS[d.nivel];
export const proporcao = d => d.subtipo === 'conversao' ? '' : d.levain && d.farinha && d.agua ? `1:${num(d.farinha / d.levain)}:${num(d.agua / d.levain)}` : d.proporcao || '';

/** Nome do levain com o artigo que a pessoa escolheu: "a Fulana". Sem nome, devolve "o levain". */
export const chamar = (l, antes = '') => antes + (l?.nome ? `${l.artigo === 'a' ? 'a' : 'o'} ${l.nome}` : 'o levain');
/** Passa um texto sobre o levain para o feminino quando a pessoa escolheu "É ela". */
export const noGenero = (l, t) => l?.nome && l.artigo === 'a' ? t.replace(/\b(d?[eE]l)e\b/g, '$1a').replace(/\b([rR])ecém-alimentado\b/g, '$1ecém-alimentada') : t;
export const LUGARES = { fora: 'Fora da geladeira', geladeira: 'Na geladeira' };
/** Períodos do levain dentro e fora da geladeira, em ordem. Antes do primeiro registro, ele só podia estar no outro lugar. */
function periodos(e) {
  const l = [];
  for (const x of ativos(e, x => x.tipo === 'local' && x.sujeito === 'levain')) {
    if (!l.length) l.push({ lugar: x.dados.lugar === 'geladeira' ? 'fora' : 'geladeira', desde: null });
    if (l[l.length - 1].lugar !== x.dados.lugar) l.push({ lugar: x.dados.lugar, desde: x });
  }
  return l;
}
/** Onde o levain estava em um momento (texto iso) e há quanto tempo. Nulo se nada foi anotado. */
export function lugarEm(e, quando) {
  const p = periodos(e).filter(p => !p.desde || p.desde.quando <= quando).pop(); if (!p) return null;
  const { lugar, desde } = p;
  return { lugar, desde, tempo: desde && desde.precisao !== 'dia' ? `${desde.precisao === 'aprox' ? 'cerca de ' : ''}${duracao((data(quando) - data(desde.quando)) / 6e4)}` : '' };
}
/** Quanto tempo ele passou em cada lugar desde a última alimentação. */
function temposDesde(e, alim, agora) {
  const p = periodos(e), ini = alim.quando, fim = iso(agora), soma = { fora: 0, geladeira: 0 };
  if (!p.length || alim.precisao === 'dia' || p.some(x => x.desde?.precisao === 'dia' && x.desde.quando.slice(0, 10) >= ini.slice(0, 10))) return null;
  p.forEach((x, i) => {
    const a = x.desde && x.desde.quando > ini ? x.desde.quando : ini, b = p[i + 1] && p[i + 1].desde.quando < fim ? p[i + 1].desde.quando : fim;
    if (b > a) soma[x.lugar] += (data(b) - data(a)) / 6e4;
  });
  return soma;
}

export function levain(e, agora) {
  if (!e.levain) return null;
  const alim = ativos(e, x => x.tipo === 'alimentacao').pop() || null;
  const obs = ativos(e, x => x.tipo === 'obs-levain' && (!alim || x.quando >= alim.quando));
  const nivel = obs.filter(x => x.dados.nivel).pop() || null, ultimo = obs[obs.length - 1] || alim;
  const h = x => (agora - data(x.quando)) / 36e5;
  const lugar = lugarEm(e, iso(agora)), frio = lugar?.lugar === 'geladeira', mudou = lugar?.desde?.quando || '';
  // No frio tudo anda mais devagar, então uma anotação feita já na geladeira vale por mais tempo.
  const validade = frio && nivel && nivel.quando >= mudou ? 12 : 5;
  let status = 'Em observação', porque = 'Ainda não há alimentação registrada.';
  if (alim) {
    const d = nivel?.dados;
    if (nivel && h(nivel) > validade) porque = `A última anotação de nível tem mais de ${validade} horas. Vale olhar de novo.`;
    else if (d?.nivel === 'baixou') { status = 'Após o pico'; porque = 'Você anotou que ele cresceu e depois baixou.'; }
    else if (d?.nivel === 'dobrou' || d?.pct >= 75) { status = 'Próximo do pico'; porque = `Você anotou: ${nivelTexto(d).toLowerCase()}.`; }
    else if (d?.nivel === 'cresceu') { status = 'Em crescimento'; porque = 'Você já anotou crescimento depois da última alimentação.'; }
    else if (h(alim) < 3) { status = 'Recém-alimentado'; porque = 'Faz menos de 3 horas que ele comeu. Pouco ou nenhum crescimento agora é esperado.'; }
    else porque = nivel ? 'O nível ainda não subiu nas suas anotações. Continue olhando.' : 'Já passou algum tempo desde a alimentação e falta anotar o nível.';
  }
  let proxima = null, base = '';
  if (ultimo) {
    // Conferência sugerida, não previsão: 1 hora em cozinha quente, 2 nas demais. Na geladeira, 12. À noite, fica para as 7h.
    base = mudou > ultimo.quando ? mudou : ultimo.quando;
    proxima = somaMin(data(base), frio ? 720 : e.perfil.temperatura >= 26 ? 60 : 120);
    if (frio) base += '|geladeira';
    const m = proxima.getHours() * 60 + proxima.getMinutes();
    if (m >= 1410 || m < 390) { if (m >= 1410) proxima = somaDias(proxima, 1); proxima.setHours(7, 0, 0, 0); }
  }
  return { alim, obs, nivel, ultimo, status, porque, proxima, base, lugar, tempos: alim && temposDesde(e, alim, agora) };
}

/** Mantém uma tarefa automática por assunto, sem mexer no que a pessoa adiou ou corrigiu. */
export function sincronizarTarefas(e, agora) {
  const quer = [], L = levain(e, agora), f = fornadaAtual(e), t0 = iso(agora);
  if (L?.ultimo) quer.push({ chave: 'levain', ref: L.ultimo.id, base: L.base, titulo: 'Observar o levain', detalhe: L.lugar?.lugar === 'geladeira' ? noGenero(e.levain, 'Mesmo na geladeira ele pode crescer e baixar. Veja o nível, as bolhas e o cheiro.') : 'Veja o nível em relação à marca, as bolhas e o cheiro.', quando: iso(L.proxima) });
  if (f) {
    const s = fornada(e, f), ref = `${f.id}|${s.etapa.id}|${s.rodadas}|${s.movimentos}|${s.notas.filter(x => x.tipo === 'obs-massa' || x.dados.passo === 'obs-massa').pop()?.id || ''}`, nivel = s.i * 1000 + s.rodadas * 10 + s.movimentos;
    const falta = 4 - s.movimentos;
    const t = s.i === 1 && s.movimentos ? { titulo: 'Completar a rodada de dobras', detalhe: `${falta === 1 ? 'Falta 1 movimento' : `Faltam ${falta} movimentos`} para fechar a rodada.` } : { titulo: s.etapa.proximo, detalhe: s.etapa.detalhe };
    quer.push({ chave: 'massa', ref, nivel, base: '', ...t, quando: null });
    quer.push({ chave: 'verificacao', ref: `${f.id}|${s.etapa.id}`, nivel: s.i * 1000, base: '', titulo: s.etapa.verificar, detalhe: 'Verificação desta etapa.', quando: null });
  }
  for (const chave of ['levain', 'massa', 'verificacao']) {
    const q = quer.find(x => x.chave === chave);
    for (const t of e.tarefas) if (t.chave === chave && t.status === 'aberta' && t.ref !== q?.ref) {
      const sumiu = chave === 'levain' && !e.eventos.some(x => x.id === t.ref && !x.anulado);
      t.status = sumiu ? 'cancelada' : 'concluida'; t.porRegistro = true; t.fechadaEm = t0;
    }
    if (!q) continue;
    // Se uma correção voltou a massa para uma etapa anterior, o que vinha depois não foi feito.
    for (const t of e.tarefas) if (t.chave === chave && t.porRegistro && t.status === 'concluida' && t.nivel > q.nivel) t.status = 'cancelada';
    const t = e.tarefas.filter(t => t.chave === chave && t.ref === q.ref).pop();
    if (!t) e.tarefas.push({ id: novoId(), ...q, status: 'aberta', criadaEm: t0, versoes: [] });
    else {
      if (t.status !== 'aberta' && t.porRegistro) { t.status = 'aberta'; delete t.porRegistro; delete t.fechadaEm; }
      if (t.base !== q.base) { t.base = q.base; if (!t.versoes.length) { t.quando = q.quando; t.detalhe = q.detalhe; } }
    }
  }
}

const ORDEM = { levain: 0, massa: 1, verificacao: 2 };
export function tarefas(e, agora) {
  const hoje = dia(agora), pos = t => ORDEM[t.chave] ?? 3;
  const ab = e.tarefas.filter(t => t.status === 'aberta').sort((a, b) => pos(a) - pos(b) || (a.quando || '9').localeCompare(b.quando || '9'));
  const g = { Hoje: [], Amanhã: [], Depois: [] }, am = dia(somaDias(agora, 1));
  for (const t of ab) { const d = t.quando?.slice(0, 10); g[!d || d <= hoje ? 'Hoje' : d === am ? 'Amanhã' : 'Depois'].push(t); }
  return { grupos: g, feitas: e.tarefas.filter(t => t.status === 'concluida' && t.fechadaEm?.slice(0, 10) === hoje) };
}
/** Tarefas abertas na ordem em que fazem sentido agora: a massa primeiro, depois o que já venceu, depois o futuro. */
export function passos(e, agora) {
  const t0 = iso(agora), peso = t => t.quando && !t.soDia && t.quando > t0 || t.soDia && t.quando.slice(0, 10) > dia(agora) ? 4 : ({ massa: 0, levain: 1, verificacao: 3 })[t.chave] ?? 2;
  return e.tarefas.filter(t => t.status === 'aberta').sort((a, b) => peso(a) - peso(b) || (a.quando || '9').localeCompare(b.quando || '9'));
}
export const horaTarefa = (t, agora) => !t.quando ? '' : t.soDia ? diaRelativo(t.quando, agora) : t.quando <= iso(agora) ? `agora, desde ${t.quando.slice(0, 10) === dia(agora) ? '' : diaRelativo(t.quando, agora) + ', '}${hora(t.quando)}` : `${t.quando.slice(0, 10) === dia(agora) ? '' : diaRelativo(t.quando, agora) + ', '}${hora(t.quando)}`;

export function saudacao(agora) { const x = agora.getHours(); return x >= 5 && x < 12 ? 'Bom dia' : x >= 12 && x < 18 ? 'Boa tarde' : 'Boa noite'; }
export function mensagemDoDia(e, agora) {
  const L = levain(e, agora), f = fornadaAtual(e), pede = L?.proxima && L.proxima <= agora && !e.tarefas.some(t => t.chave === 'levain' && t.status === 'aberta' && t.quando > iso(agora));
  if (L && f) return pede ? 'Seu pão e seu levain estão em andamento. O levain já pode ser observado.' : 'Seu pão e seu levain estão em andamento.';
  if (f) return 'Seu pão está em andamento.';
  if (L) return pede ? 'Seu levain já pode ser observado.' : 'Seu levain está sendo acompanhado.';
  return 'Seu caderno está em branco. Conte o que você está fazendo.';
}

export const proximaFornada = e => String(e.fornadas.reduce((m, f) => Math.max(m, parseInt(f.id, 10) || 0), 0) + 1).padStart(3, '0');
/** Cria um registro completo. */
export const novoEvento = (x, agora = new Date()) => ({ id: novoId(), texto: '', dados: {}, precisao: 'exata', sujeito: 'geral', quando: iso(agora), ...x, criadoEm: agora.toISOString(), versoes: [] });
/** Corrige guardando a versão anterior. */
export function corrigir(e, id, m) {
  const x = e.eventos.find(v => v.id === id); if (!x) return null;
  const { versoes, id: _, criadoEm, ...antes } = structuredClone(x);
  x.versoes.push({ em: new Date().toISOString(), antes }); Object.assign(x, m); return x;
}
