// Folhas: os painéis que abrem por cima da tela para registrar, corrigir, adiar e consultar.
import { h, cru, iso, dia, data, somaMin, somaDias, novoId, num, quandoTexto, rede, acharEndereco } from './util.js';
import { estado, mudar, enderecoValido, guardarFoto, tirarFoto } from './dados.js';
import { preparar, mostrar } from './fotos.js';
import { TERMOS } from './termos.js';
import { desenharPote } from './desenhos.js';
import { ETAPAS, NIVEIS, LUGARES, lugarEm, chamar, noGenero, nivelTexto, proporcao, novoEvento, corrigir, ativos, fornadaAtual, proximaFornada } from './regras.js';

const $ = document.getElementById('folha');
let voltar = null;
export const fechar = () => $.open && $.close();
$.addEventListener('close', () => { if ($.open) return; $.innerHTML = ''; if (voltar) document.querySelector(voltar)?.focus({ preventScroll: true }); });

function abrir(titulo, corpo, enviar, aoMudar) {
  const a = document.activeElement;
  if (!$.open) voltar = a?.dataset?.acao ? `[data-acao="${a.dataset.acao}"]${a.dataset.id ? `[data-id="${a.dataset.id}"]` : ''}` : null;
  $.innerHTML = h`<form class="folha" novalidate><div class="cab"><h2 id="folha-titulo" tabindex="-1">${titulo}</h2><button type="button" class="bt leve" data-fechar>Fechar</button></div>${corpo}<p class="erro" role="alert" hidden></p></form>`.s;
  const f = $.querySelector('form'), erro = f.querySelector('.erro');
  f.querySelector('[data-fechar]').onclick = fechar;
  f.onsubmit = async ev => {
    ev.preventDefault(); erro.hidden = true;
    const b = ev.submitter; if (b) b.disabled = true;
    try { const r = await enviar?.(new FormData(f), ev.submitter?.value, f); if (typeof r === 'string') { erro.textContent = r; erro.hidden = false; } else fechar(); }
    catch (x) { erro.textContent = 'Não consegui guardar. Seus dados anteriores continuam como estavam. ' + (x.name === 'QuotaExceededError' ? 'Falta espaço neste aparelho.' : 'Tente de novo.'); erro.hidden = false; console.error(x); }
    if (b) b.disabled = false;
  };
  if (aoMudar) { f.oninput = () => aoMudar(f); aoMudar(f); }
  if (!$.open) $.showModal(); $.scrollTop = 0;
  f.querySelector('#folha-titulo').focus();
  return f;
}
const n = v => { const x = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(x) ? x : null; };
const quando = (v = iso(new Date()), rot = 'Quando', nome = 'quando') => h`<label class="campo"><span>${rot}</span><input type="datetime-local" name="${nome}" value="${v}" required></label>`;
const numero = (nome, rot, v, extra = '') => h`<label class="campo"><span>${rot}</span><input name="${nome}" inputmode="decimal" value="${v ?? ''}" autocomplete="off" ${cru(extra)}></label>`;
const texto = (v = '', rot = 'Observação (opcional)') => h`<label class="campo"><span>${rot}</span><textarea name="texto" rows="3" maxlength="600">${v}</textarea></label>`;
const opcoes = (l, v) => l.map(([k, r]) => h`<option value="${k}" ${k === v ? cru('selected') : ''}>${r}</option>`);
const niveis = v => h`<fieldset><legend>Nível em relação à marca do pote</legend>${[...Object.entries(NIVEIS), ['', 'Não olhei o nível']].map(([k, r]) => h`<label class="opcao"><input type="radio" name="nivel" value="${k}" ${k === (v ?? '') ? cru('checked') : ''}>${r}</label>`)}</fieldset>`;
const aproximado = nome => h`<label class="opcao"><input type="checkbox" name="${nome}"> Horário aproximado</label>`;
const lugarAgora = () => lugarEm(estado(), iso(new Date()));
const lugares = (atual, rot) => h`<fieldset><legend>${noGenero(estado().levain, rot)}</legend>${[...Object.entries(LUGARES), ...(atual ? [] : [['', 'Prefiro não anotar']])].map(([k, r]) => h`<label class="opcao"><input type="radio" name="lugar" value="${k}" ${k === (atual || '') ? cru('checked') : ''}>${r}</label>`)}</fieldset>`;
const eventoLugar = (lugar, q, aprox, texto = '') => novoEvento({ tipo: 'local', sujeito: 'levain', quando: q, precisao: aprox ? 'aprox' : 'exata', titulo: `Levain ${LUGARES[lugar].toLowerCase()}`, texto, dados: { lugar } });
/** Uma mudança nova não pode ser anterior à última que já está no caderno. */
const conferirMudanca = q => { const u = lugarAgora(); return u?.desde && q <= u.desde.quando ? `O caderno diz que ele está ${LUGARES[u.lugar].toLowerCase()} desde ${quandoTexto(u.desde, new Date())}. Escolha um horário depois desse ou corrija aquele registro.` : ''; };
const conferirQuando = q => !q ? 'Preencha a data e a hora.' : q > iso(somaMin(new Date(), 5)) ? 'Esse horário ainda não chegou.' : '';

const campoFoto = rot => h`<label class="campo"><span>${rot}</span><input type="file" name="foto" accept="image/*"></label><img class="previa" alt="Prévia da foto escolhida" hidden>`;
function previa(f) {
  const i = f.querySelector('.previa'), arq = f.elements.foto.files[0]; if (i.arq === arq) return;
  i.arq = arq; if (i.src) URL.revokeObjectURL(i.src); i.hidden = !arq; if (arq) { i.onerror = () => { i.hidden = true; }; i.src = URL.createObjectURL(arq); }
}
/** Guarda a imagem, depois o registro. Se o registro falhar, a imagem não fica sobrando. */
async function comFoto(arq, gravar) {
  let u; try { u = await preparar(arq); } catch { return 'Não consegui abrir essa imagem. Tente outra foto.'; }
  const fotoId = novoId(); await guardarFoto(fotoId, u);
  try { await gravar(fotoId); } catch (x) { await tirarFoto(fotoId); throw x; }
}
export function foto(alvo) {
  const f = estado().fornadas.find(x => x.id === alvo);
  abrir(f ? 'Foto da fornada' : 'Foto do levain', h`${f ? h`<p><b>${f.nome}</b></p>` : ''}${campoFoto('Tirar ou escolher foto')}${texto('', 'Legenda (opcional)')}${quando(undefined, 'Quando foi tirada')}<p class="menor">A foto fica só neste aparelho e vai junto quando você exporta a cópia.</p><div class="acoes"><button class="bt forte">Guardar foto</button></div>`,
    async d => {
      const arq = d.get('foto'), q = d.get('quando'), er = conferirQuando(q); if (!arq?.size) return 'Escolha uma foto primeiro.'; if (er) return er;
      return comFoto(arq, fotoId => mudar(e => { e.eventos.push(novoEvento({ tipo: 'foto', sujeito: f ? 'massa' : 'levain', ...(f && { fornadaId: f.id }), quando: q, titulo: f ? 'Foto da fornada' : 'Foto do levain', texto: d.get('texto').trim(), dados: { fotoId } })); }));
    }, previa);
}
export function verFoto(id) {
  const x = estado().eventos.find(v => v.id === id); if (!x?.dados.fotoId) return;
  const f = abrir(x.titulo, h`<img class="grande" data-foto="${x.dados.fotoId}" alt="${x.texto || x.titulo}">${x.texto ? h`<p>${x.texto}</p>` : ''}<p class="menor">${quandoTexto(x, new Date())}</p><div class="acoes"><button type="button" class="bt" data-corrigir>Corrigir registro</button><button type="button" class="bt leve" data-apagar>Apagar foto</button></div>`);
  mostrar(f);
  f.querySelector('[data-corrigir]').onclick = () => corrigirRegistro(id);
  f.querySelector('[data-apagar]').onclick = () => confirmar('Apagar esta foto?', h`<p>A imagem sai deste aparelho e não dá para desfazer.${x.tipo === 'foto' ? '' : ' A observação escrita continua no caderno.'}</p>`, 'Apagar foto', async () => {
    const fotoId = x.dados.fotoId;
    await mudar(e => { const y = e.eventos.find(v => v.id === id), { fotoId: _, ...dados } = y.dados; corrigir(e, id, { dados, ...(y.tipo === 'foto' && { anulado: true }) }); });
    await tirarFoto(fotoId);
  });
}
const soMarcar = tid => tid ? h`<button class="bt leve" value="marcar">Só marcar como feita</button>` : '';
const marcar = tid => mudar(e => { const t = e.tarefas.find(t => t.id === tid); if (t?.status === 'aberta') { t.status = 'concluida'; t.fechadaEm = iso(new Date()); } });

export function observar(tid) {
  if (!estado().levain) return perfilLevain();
  const atual = lugarAgora()?.lugar || '';
  abrir(`Observar ${chamar(estado().levain)}`, h`${lugares(atual, 'Onde ele está agora')}<div data-desde>${quando(undefined, 'Desde quando', 'desde')}${aproximado('desdeAprox')}</div>${niveis()}<div data-pct>${numero('pct', 'Quanto cresceu, em % (opcional)', '', 'placeholder="Ex.: 30"')}</div><label class="opcao"><input type="checkbox" name="bolhas"> Vi bolhas</label>${texto('', 'Cheiro, textura ou outra observação (opcional)')}${campoFoto('Foto (opcional)')}${quando()}<div class="acoes"><button class="bt forte" value="guardar">Guardar observação</button>${soMarcar(tid)}</div>`,
    async (d, b) => {
      if (b === 'marcar') return void await marcar(tid);
      const q = d.get('quando'), er = conferirQuando(q); if (er) return er;
      const lugar = d.get('lugar'), mudou = lugar && lugar !== atual, desde = d.get('desde');
      if (mudou) { const e2 = conferirQuando(desde) || (desde > q ? 'A mudança de lugar precisa ser antes da observação.' : '') || conferirMudanca(desde); if (e2) return e2; }
      const pct = d.get('nivel') === 'cresceu' && d.get('pct') ? n(d.get('pct')) : null;
      if (d.get('nivel') === 'cresceu' && d.get('pct') && !(pct > 0 && pct <= 400)) return 'O crescimento precisa ser um número entre 1 e 400.';
      const arq = d.get('foto'), dados = { nivel: d.get('nivel') || null }; if (pct) dados.pct = pct; if (d.get('bolhas')) dados.bolhas = true;
      const viu = dados.nivel || dados.bolhas || d.get('texto').trim() || arq?.size;
      if (!viu && !mudou) return 'Anote pelo menos uma coisa: lugar, nível, bolhas, texto ou foto.';
      const gravar = fotoId => mudar(e => { if (mudou) e.eventos.push(eventoLugar(lugar, desde, d.get('desdeAprox'))); if (!viu) return; if (fotoId) dados.fotoId = fotoId; e.eventos.push(novoEvento({ tipo: 'obs-levain', sujeito: 'levain', quando: q, titulo: dados.nivel ? nivelTexto(dados) : dados.bolhas ? 'Bolhas no levain' : 'Observação do levain', texto: d.get('texto').trim(), dados })); });
      if (arq?.size) return comFoto(arq, gravar); await gravar();
    }, f => { previa(f); const d = new FormData(f), l = d.get('lugar'); f.querySelector('[data-pct]').hidden = d.get('nivel') !== 'cresceu'; f.querySelector('[data-desde]').hidden = !l || l === atual; });
}

/** Anota que o levain entrou ou saiu da geladeira, inclusive depois do acontecido. */
export function mudarLugar() {
  if (!estado().levain) return perfilLevain();
  const atual = lugarAgora()?.lugar, para = atual === 'geladeira' ? 'fora' : 'geladeira';
  abrir(!atual ? 'Onde o levain está' : para === 'fora' ? 'Tirar da geladeira' : 'Colocar na geladeira', h`${atual ? '' : lugares('geladeira', 'Ele está agora')}${quando(undefined, !atual ? 'Desde quando' : para === 'fora' ? 'Quando saiu' : 'Quando entrou')}${aproximado('aprox')}<p class="menor">Se você esqueceu de anotar na hora, coloque aqui o horário em que aconteceu.</p>${texto()}<div class="acoes"><button class="bt forte">Guardar</button></div>`,
    async d => {
      const q = d.get('quando'), er = conferirQuando(q) || conferirMudanca(q); if (er) return er;
      await mudar(e => { e.eventos.push(eventoLugar(atual ? para : d.get('lugar'), q, d.get('aprox'), d.get('texto').trim())); });
    });
}

export function etapa(dizer, tid) {
  const frases = [['Fiz um movimento', 'Um movimento de dobra', 1], ['Terminei uma rodada de dobras', 'Uma rodada completa', 1], ['Terminei a última rodada de dobras', 'A última rodada de dobras', 1], ['Coloquei o sal', 'Sal incorporado'], ['A massa cresceu', 'A massa cresceu'], ['A massa ainda não cresceu', 'A massa ainda não cresceu'], ['Coloquei a massa na geladeira', 'Massa na geladeira'], ['Tirei a massa da geladeira', 'Massa fora da geladeira'], ['Modelei o pão', 'Pão modelado'], ['Coloquei o pão no forno', 'Pão no forno'], ['Tirei o pão do forno', 'Pão fora do forno'], ['Provei o pão', 'Pão provado, fornada concluída']];
  const f = abrir('Registrar uma etapa', h`<p>Toque no que você acabou de fazer ou ver. O horário será o de agora e pode ser corrigido depois.</p><p class="menor">Uma rodada corresponde a quatro movimentos, um de cada lado da massa.</p><div class="escolhas">${frases.map(([t, r]) => h`<button type="button" class="bt" data-frase="${t}">${r}</button>`)}</div><div class="acoes">${soMarcar(tid)}</div>`,
    async (d, b) => { if (b === 'marcar') await marcar(tid); });
  f.querySelectorAll('[data-frase]').forEach(b => b.onclick = () => { fechar(); dizer(b.dataset.frase); });
}

/* Botão + de Meu levain e de Fornadas */
function menu(titulo, itens) {
  const f = abrir(titulo, h`<div class="escolhas">${itens.map(([r], i) => h`<button type="button" class="bt" data-i="${i}">${r}</button>`)}</div>`);
  f.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => itens[+b.dataset.i][1](); });
}
const linhaTexto = (nome, rot, v = '', extra = '') => h`<label class="campo"><span>${rot}</span><input name="${nome}" value="${v}" maxlength="80" autocomplete="off" ${cru(extra)}></label>`;
/** Lê um peso opcional: vazio vira null, valor inválido vira NaN. */
const peso = v => { if (!String(v ?? '').trim()) return null; const x = n(v); return x > 0 && x <= 20000 ? x : NaN; };
const PESO_RUIM = 'Confira os pesos: eles precisam ser números maiores que zero.';

const rotuloLugar = () => { const l = lugarAgora()?.lugar; return !l ? noGenero(estado().levain, 'Anotar onde ele está') : l === 'geladeira' ? 'Tirar da geladeira' : 'Colocar na geladeira'; };
const camposNome = l => h`${linhaTexto('nome', l ? 'Nome' : 'Nome (opcional)', l?.nome, 'placeholder="Ex.: Fermentina" enterkeyhint="done"')}<fieldset><legend>Como você fala</legend><div class="fila artigos">${[['o', 'É ele'], ['a', 'É ela']].map(([k, r]) => h`<label class="opcao"><input type="radio" name="artigo" value="${k}" ${k === (l?.artigo || 'o') ? cru('checked') : ''}>${r}</label>`)}</div></fieldset>`;
const lerNome = d => ({ nome: d.get('nome').trim().slice(0, 30), artigo: d.get('artigo') === 'a' ? 'a' : 'o' });
/** Batiza o levain. O primeiro nome e cada troca entram no histórico. */
export function batizar() {
  const l = estado().levain; if (!l) return perfilLevain();
  abrir(l.nome ? 'Trocar o nome' : 'Dê um nome ao seu levain', h`<div class="batismo">${cru(desenharPote('Em crescimento', 18, true))}<p class="plaquinha" data-placa aria-live="polite"></p></div>${camposNome(l)}<div class="acoes"><button class="bt forte">${l.nome ? 'Guardar nome' : 'Batizar'}</button></div>`,
    async d => {
      const novo = lerNome(d); if (!novo.nome) return 'Escreva um nome primeiro.';
      await mudar(e => { const antes = e.levain.nome; Object.assign(e.levain, novo); if (antes !== novo.nome) e.eventos.push(novoEvento({ tipo: 'nome', sujeito: 'levain', titulo: `Agora ${novo.artigo === 'a' ? 'ela' : 'ele'} se chama ${novo.nome}`, texto: antes ? `Antes era ${antes}.` : 'Dia do batismo.' })); });
    }, f => { const v = lerNome(new FormData(f)); f.querySelector('[data-placa]').textContent = v.nome ? `Oi, eu sou ${v.artigo} ${v.nome}!` : 'Oi! Como eu me chamo?'; });
}
export const maisLevain = () => !estado().levain ? perfilLevain() : menu('Adicionar em Meu levain', [['Registrar uma alimentação', alimentar], ['Observar o levain', () => observar()], [rotuloLugar(), mudarLugar], ['Adicionar foto', () => foto('levain')], [estado().levain.nome ? 'Trocar o nome' : 'Dar um nome', batizar], ['Editar os dados do levain', perfilLevain]]);
export function perfilLevain() {
  const l = estado().levain, tipos = ['Líquido', 'Sólido', 'Desidratado', 'Não informado'];
  abrir(l ? 'Dados do levain' : 'Adicionar meu levain', h`${l ? '' : camposNome()}<label class="campo"><span>Consistência</span><select name="tipo">${opcoes(tipos.map(x => [x, x === 'Não informado' ? 'Não sei' : x]), l?.tipo || 'Não informado')}</select></label>${linhaTexto('origem', 'De onde veio (opcional)', l?.origem, 'placeholder="Ex.: ganhei de uma amiga"')}<label class="campo"><span>Com você desde (opcional)</span><input type="date" name="desde" max="${dia(new Date())}" value="${l?.recebidoEm || ''}"></label>${linhaTexto('farinha', 'Farinha que ele come (opcional)', l?.farinha, 'placeholder="Ex.: farinha branca comum"')}<div class="acoes"><button class="bt forte">${l ? 'Guardar mudanças' : 'Guardar meu levain'}</button></div>`,
    async d => {
      const desde = d.get('desde'), hoje = dia(new Date()); if (desde && desde > hoje) return 'Essa data ainda não chegou.';
      const novo = { ...(l ? {} : lerNome(d)), tipo: d.get('tipo'), origem: d.get('origem').trim(), farinha: d.get('farinha').trim(), recebidoEm: desde || undefined };
      await mudar(e => {
        const era = e.levain; e.levain = { ...era, ...novo };
        if (!era && desde) e.eventos.push(novoEvento({ tipo: 'chegada', sujeito: 'levain', titulo: 'Levain recebido', quando: desde === hoje ? iso(new Date()) : desde + 'T12:00', precisao: 'dia' }));
      });
    });
}
export function alimentar() {
  const atual = lugarAgora()?.lugar || '';
  abrir('Registrar uma alimentação', h`<div class="tres">${numero('levain', 'Levain (g)')}${numero('farinha', 'Farinha (g)')}${numero('agua', 'Água (g)')}</div><p class="menor" data-prop aria-live="polite"></p>${linhaTexto('tipoFarinha', 'Qual farinha (opcional)', estado().levain?.farinha)}${quando()}${lugares(atual, 'Depois de comer, ele ficou')}${texto()}<div class="acoes"><button class="bt forte">Guardar alimentação</button></div>`,
    async d => {
      const er = conferirQuando(d.get('quando')); if (er) return er;
      const g = { levain: peso(d.get('levain')), farinha: peso(d.get('farinha')), agua: peso(d.get('agua')) }; if (Object.values(g).some(Number.isNaN)) return PESO_RUIM;
      const tf = d.get('tipoFarinha').trim(), t = d.get('texto').trim(), lugar = d.get('lugar'), mudou = lugar && lugar !== atual;
      if (mudou) { const e2 = conferirMudanca(d.get('quando')); if (e2) return e2; }
      await mudar(e => { if (mudou) e.eventos.push(eventoLugar(lugar, d.get('quando'))); e.eventos.push(novoEvento({ tipo: 'alimentacao', sujeito: 'levain', quando: d.get('quando'), titulo: `Alimentação${proporcao(g) ? ' ' + proporcao(g) : ''}`, texto: [tf && `Farinha: ${tf}.`, t].filter(Boolean).join(' '), dados: { subtipo: 'rotina', ...g, temperatura: e.perfil.temperatura } })); });
    }, f => { const d = new FormData(f), p = proporcao({ levain: peso(d.get('levain')), farinha: peso(d.get('farinha')), agua: peso(d.get('agua')) }); f.querySelector('[data-prop]').textContent = p ? `Proporção ${p} (levain, farinha, água).` : 'Se não souber algum peso, deixe em branco.'; });
}

export const maisHoje = dizer => { const e = estado(), f = fornadaAtual(e); menu('Adicionar', [...(e.levain ? [['Alimentação do levain', alimentar], ['Observação do levain', () => observar()], [`Levain: ${rotuloLugar().toLowerCase()}`, mudarLugar], ['Foto do levain', () => foto('levain')]] : [['Meu levain', perfilLevain]]), ...(f ? [['Etapa do pão', () => etapa(dizer)], ['Anotação no diário do pão', () => diario(f.id)], ['Foto do pão', () => foto(f.id)]] : [['Um pão', () => fichaFornada()]])]); };
export function maisFornada(dizer) {
  const f = fornadaAtual(estado());
  return !f ? fichaFornada() : menu(`Adicionar em ${f.nome}`, [['Registrar uma etapa', () => etapa(dizer)], ['Escrever no diário', () => diario(f.id)], ['Adicionar foto', () => foto(f.id)], ['Editar nome e ingredientes', () => fichaFornada(f.id)], ['Adicionar outro pão', () => fichaFornada()]]);
}
const listaIng = f => f.ingredientes.map(i => `${i.nome} ${num(i.g)} g`).join(', ') || 'sem ingredientes';
export function fichaFornada(id) {
  const e0 = estado(), f = e0.fornadas.find(x => x.id === id), atual = !f && fornadaAtual(e0), g = k => { const x = f?.ingredientes.find(i => i.id === k)?.g; return x ? String(x).replace('.', ',') : ''; };
  abrir(f ? 'Nome e ingredientes' : 'Adicionar um pão', h`${atual ? h`<p class="alerta">O app acompanha um pão por vez. Ao guardar este, "${atual.nome}" será marcado como concluído e continuará em Fornadas.</p>` : ''}${linhaTexto('nome', 'Nome do pão', f?.nome, 'placeholder="Ex.: Meu primeiro sourdough"')}
  <div class="tres dois">${numero('farinha', 'Farinha (g)', g('farinha'))}${numero('agua', 'Água (g)', g('agua'))}${numero('levain', 'Levain (g)', g('levain'))}${numero('sal', 'Sal (g)', g('sal'))}</div>${linhaTexto('tipoFarinha', 'Qual farinha (opcional)', f?.farinha)}
  ${f ? '' : h`<label class="campo"><span>Em que etapa está agora</span><select name="etapa">${opcoes(ETAPAS.map(x => [x.id, x.nome]), 'mistura')}</select></label>${quando(undefined, 'Quando você misturou a massa')}<label class="opcao"><input type="checkbox" name="semHora"> Não sei a hora certa</label>`}
  <p class="menor">O que não souber, deixe em branco e complete depois.</p><div class="acoes"><button class="bt forte">${f ? 'Guardar mudanças' : atual ? 'Concluir o atual e guardar' : 'Guardar este pão'}</button></div>`,
    async d => {
      const p = {}; for (const k of ['farinha', 'agua', 'levain', 'sal']) { p[k] = peso(d.get(k)); if (Number.isNaN(p[k])) return PESO_RUIM; }
      const tf = d.get('tipoFarinha').trim(), base = [['farinha', tf || 'Farinha', 'farinha'], ['agua', 'Água'], ['levain', 'Levain'], ['sal', 'Sal']], q = d.get('quando');
      if (!f) { const er = conferirQuando(q); if (er) return er; }
      const ing = (velhos = []) => [...base.filter(([k]) => p[k]).map(([k, nome, curto]) => ({ ...velhos.find(i => i.id === k), id: k, nome, ...(curto && { curto }), g: p[k] })), ...velhos.filter(i => !base.some(([k]) => k === i.id))];
      await mudar(e => {
        if (f) {
          const x = e.fornadas.find(v => v.id === id), antes = `${x.nome}: ${listaIng(x)}`; Object.assign(x, { nome: d.get('nome').trim() || x.nome, farinha: tf, ingredientes: ing(x.ingredientes) });
          if (`${x.nome}: ${listaIng(x)}` !== antes) e.eventos.push(novoEvento({ tipo: 'ficha', sujeito: 'massa', fornadaId: id, titulo: 'Ficha do pão corrigida', texto: `Antes era ${antes}.` }));
          return;
        }
        const ant = fornadaAtual(e); if (ant) e.eventos.push(novoEvento({ tipo: 'etapa', sujeito: 'massa', fornadaId: ant.id, titulo: 'Fornada concluída', texto: 'Concluída ao começar outro pão.', dados: { para: 'concluida' } }));
        const nid = proximaFornada(e), et = ETAPAS.find(x => x.id === d.get('etapa'));
        e.fornadas.push({ id: nid, nome: d.get('nome').trim() || (+nid > 1 ? `Meu pão ${+nid}` : 'Meu pão'), farinha: tf, hidratacaoLevain: 100, ingredientes: ing() });
        e.eventos.push(novoEvento({ tipo: 'mistura', sujeito: 'massa', fornadaId: nid, titulo: 'Massa misturada', quando: q, precisao: d.get('semHora') ? 'dia' : 'exata' }));
        if (et.id !== 'mistura') { const a = iso(new Date()); e.eventos.push(novoEvento({ tipo: 'etapa', sujeito: 'massa', fornadaId: nid, titulo: `Massa em ${et.nome.toLowerCase()}`, texto: 'Etapa em que o pão estava quando entrou no caderno.', quando: a > q ? a : q, dados: { para: et.id } })); }
      });
    });
}
export function diario(id) {
  const f = estado().fornadas.find(x => x.id === id); if (!f) return;
  abrir('Escrever no diário', h`<p><b>${f.nome}</b></p>${texto('', 'O que aconteceu ou o que você percebeu')}${campoFoto('Foto (opcional)')}${quando()}<div class="acoes"><button class="bt forte">Guardar no diário</button></div>`,
    async d => {
      const er = conferirQuando(d.get('quando')), arq = d.get('foto'), t = d.get('texto').trim(); if (er) return er; if (!t && !arq?.size) return 'Escreva alguma coisa ou escolha uma foto.';
      const gravar = fotoId => mudar(e => { e.eventos.push(novoEvento({ tipo: 'nota', sujeito: 'massa', fornadaId: id, quando: d.get('quando'), titulo: 'Anotação no diário', texto: t, dados: fotoId ? { fotoId } : {} })); });
      if (arq?.size) return comFoto(arq, gravar); await gravar();
    }, previa);
}

export function calcular() {
  const conta = f => { const d = new FormData(f), l = n(d.get('levain')), [, a, b] = d.get('prop').split(':').map(Number); return l > 0 && l <= 5000 ? { levain: l, farinha: l * a, agua: l * b, total: l * (1 + a + b) } : null; };
  abrir('Calcular uma alimentação', h`<div class="campo curto">${numero('levain', 'Levain que fica no pote, em g', 20)}</div><label class="campo"><span>Proporção (levain, farinha, água)</span><select name="prop">${opcoes(['1:1:1', '1:2:2', '1:3:3', '1:4:4', '1:5:5', '1:10:10'].map(x => [x, x]), '1:5:5')}</select></label><p class="conta-final" aria-live="polite"></p><p class="menor">Quanto mais farinha nova para o mesmo levain, mais tempo ele costuma levar para crescer.</p><div class="acoes"><button class="bt forte">Já fiz, registrar agora</button></div>`,
    async (d, b, f) => { const c = conta(f); if (!c) return 'Digite um peso entre 1 e 5.000 g.'; await mudar(e => { const { total, ...g } = c; if (!e.levain) e.levain = { tipo: 'Não informado', origem: '' }; e.eventos.push(novoEvento({ tipo: 'alimentacao', sujeito: 'levain', titulo: `Alimentação ${proporcao(g)}`, texto: 'Registrada pela calculadora.', dados: { subtipo: 'rotina', ...g, temperatura: e.perfil.temperatura } })); }); },
    f => { const c = conta(f); f.querySelector('.conta-final').textContent = c ? `${num(c.levain)} g de levain, ${num(c.farinha)} g de farinha e ${num(c.agua)} g de água. Total: ${num(c.total)} g.` : 'Digite o peso do levain para ver a conta.'; });
}

/** Muda a temperatura guardando um registro. Usada em Hoje e em Ajustes. */
export function porTemperatura(e, v) {
  if (v === e.perfil.temperatura) return;
  e.eventos.push(novoEvento({ tipo: 'temperatura', titulo: `Cozinha a ${num(v)} °C`, dados: { valor: v, anterior: e.perfil.temperatura } })); e.perfil.temperatura = v;
}
export const lerTemperatura = v => { const x = n(v); return x >= 0 && x <= 50 ? x : null; };
export function temperatura() {
  const p = estado().perfil;
  abrir('Temperatura da cozinha', h`<div class="campo curto">${numero('valor', 'Agora, em °C', num(p.temperatura))}</div><p class="menor">Cozinha mais quente acelera a fermentação; mais fria, desacelera. O app usa este número para sugerir quando olhar o levain.</p><div class="acoes"><button class="bt forte">Guardar</button></div>`,
    async d => { const v = lerTemperatura(d.get('valor')); if (v == null) return 'Digite uma temperatura entre 0 e 50 °C.'; await mudar(e => porTemperatura(e, v)); });
}

const PARA = [...ETAPAS.map(x => [x.id, x.nome]), ['concluida', 'Fornada concluída']];
const TIT = { segunda: 'Pão modelado', forno: 'Pão no forno', pronto: 'Pão fora do forno', concluida: 'Fornada concluída', fermentacao: 'Dobras encerradas' };
function acertarTemperatura(e, x) { if (x.tipo !== 'temperatura') return; const u = ativos(e, v => v.tipo === 'temperatura').pop(); e.perfil.temperatura = u ? u.dados.valor : x.dados.anterior; }
export const anular = (id, sim = true) => mudar(e => { const x = corrigir(e, id, { anulado: sim }); if (x) acertarTemperatura(e, x); });

export function corrigirRegistro(id) {
  const x = estado().eventos.find(v => v.id === id); if (!x) return;
  const d = x.dados, t = x.tipo;
  const campos = t === 'alimentacao' ? h`<div class="tres">${numero('levain', 'Levain (g)', d.levain)}${numero('farinha', 'Farinha (g)', d.farinha)}${numero('agua', 'Água (g)', d.agua)}</div>`
    : t === 'obs-levain' || (t === 'obs-massa') ? h`${niveis(d.nivel)}<div data-pct>${numero('pct', 'Quanto cresceu, em %', d.pct)}</div>`
    : t === 'rodada' ? h`<div class="campo curto">${numero('numero', 'Número da rodada', d.numero)}</div><label class="opcao"><input type="checkbox" name="ultima" ${d.ultima ? cru('checked') : ''}> Foi a última rodada</label>`
    : t === 'movimento' ? h`<div class="campo curto">${numero('numero', 'Movimento da rodada (1 a 4)', d.numero)}</div>`
    : t === 'etapa' ? h`<label class="campo"><span>A massa passou para</span><select name="para">${opcoes(PARA, d.para)}</select></label>`
    : t === 'local' ? h`<label class="campo"><span>Lugar</span><select name="lugar">${opcoes(Object.entries(LUGARES), d.lugar)}</select></label>`
    : t === 'temperatura' ? h`<div class="campo curto">${numero('valor', 'Temperatura em °C', num(d.valor))}</div>` : '';
  const agora = new Date();
  const f = abrir('Corrigir registro', h`<p><b>${x.titulo}</b></p>${campos}${quando(x.quando)}<label class="campo"><span>Sobre o horário</span><select name="precisao">${opcoes([['exata', 'É o horário certo'], ['aprox', 'É aproximado'], ['dia', 'Só sei o dia']], x.precisao)}</select></label>${texto(x.texto, 'Observação')}
  ${x.versoes.length ? h`<div class="versoes"><b>Versões anteriores</b>${[...x.versoes].reverse().map(v => h`<p class="menor">${v.antes.titulo}, ${quandoTexto(v.antes, agora)}${v.antes.anulado ? ' (anulado)' : ''}</p>`)}</div>` : ''}
  <p class="menor">A versão atual fica guardada junto do registro.</p><div class="acoes"><button class="bt forte" value="guardar">Guardar correção</button><button class="bt leve" value="${x.anulado ? 'restaurar' : 'anular'}">${x.anulado ? 'Restaurar registro' : 'Anular registro'}</button></div>`,
    async (v, b) => {
      if (b === 'anular' || b === 'restaurar') return void await anular(id, b === 'anular');
      const er = conferirQuando(v.get('quando')); if (er) return er;
      const nd = { ...d }; let titulo = x.titulo;
      if (t === 'alimentacao') { for (const k of ['levain', 'farinha', 'agua']) { const y = v.get(k).trim() ? n(v.get(k)) : null; if (v.get(k).trim() && !(y > 0 && y <= 20000)) return 'Confira os pesos: eles precisam ser números maiores que zero.'; nd[k] = y; } if (nd.levain && nd.farinha && nd.agua) nd.proporcao = ''; if (d.subtipo !== 'conversao') titulo = `Alimentação${proporcao(nd) ? ' ' + proporcao(nd) : ''}`; }
      if (t === 'obs-levain' || t === 'obs-massa') { nd.nivel = v.get('nivel') || null; delete nd.pct; if (nd.nivel === 'cresceu' && v.get('pct').trim()) { const y = n(v.get('pct')); if (!(y > 0 && y <= 400)) return 'O crescimento precisa ser um número entre 1 e 400.'; nd.pct = y; } if (nd.nivel !== d.nivel || nd.pct !== d.pct) titulo = nd.nivel ? (t === 'obs-massa' ? 'Massa: ' + nivelTexto(nd).toLowerCase() : nivelTexto(nd)) : t === 'obs-massa' ? 'Observação da massa' : 'Observação do levain'; }
      if (t === 'rodada') { const y = n(v.get('numero')); if (!Number.isInteger(y) || y < 1 || y > 12) return 'O número da rodada precisa estar entre 1 e 12.'; nd.numero = y; nd.ultima = !!v.get('ultima'); titulo = `Rodada ${y} de dobras concluída`; }
      if (t === 'movimento') { const y = n(v.get('numero')); if (![1, 2, 3, 4].includes(y)) return 'Uma rodada tem movimentos de 1 a 4.'; nd.numero = y; titulo = x.titulo.replace(/^\d+/, y); }
      if (t === 'etapa' && v.get('para') !== d.para) { nd.para = v.get('para'); titulo = TIT[nd.para] || `Massa em ${ETAPAS.find(z => z.id === nd.para).nome.toLowerCase()}`; }
      if (t === 'local' && v.get('lugar') !== d.lugar) { nd.lugar = v.get('lugar'); titulo = `${x.sujeito === 'massa' ? 'Massa' : 'Levain'} ${LUGARES[nd.lugar].toLowerCase()}`; }
      if (t === 'temperatura') { const y = n(v.get('valor')); if (!(y >= 0 && y <= 50)) return 'Digite uma temperatura entre 0 e 50 °C.'; nd.valor = y; titulo = `Cozinha a ${num(y)} °C`; }
      const m = { titulo, quando: v.get('quando'), precisao: v.get('precisao'), texto: v.get('texto').trim(), dados: nd };
      if (JSON.stringify([m.titulo, m.quando, m.precisao, m.texto, m.dados]) === JSON.stringify([x.titulo, x.quando, x.precisao, x.texto, x.dados])) return;
      await mudar(e => { const y = corrigir(e, id, m); acertarTemperatura(e, y); });
    }, f => { const p = f.querySelector('[data-pct]'); if (p) p.hidden = new FormData(f).get('nivel') !== 'cresceu'; });
  f.elements.quando.addEventListener('change', () => { if (f.elements.precisao.value === 'dia' && f.elements.quando.value.slice(11) !== x.quando.slice(11)) f.elements.precisao.value = 'exata'; });
}

const mexer = (tid, m) => mudar(e => { const t = e.tarefas.find(t => t.id === tid); if (!t) return; const { versoes, ...antes } = structuredClone(t); t.versoes.push({ em: iso(new Date()), antes }); Object.assign(t, m); });
export function adiar(tid) {
  const t = estado().tarefas.find(t => t.id === tid); if (!t) return;
  const a = new Date(), am = somaDias(a, 1); am.setHours(7, 0, 0, 0);
  abrir('Adiar', h`<p><b>${t.titulo}</b></p><div class="escolhas"><button class="bt" value="${iso(somaMin(a, 30))}">Daqui a 30 minutos</button><button class="bt" value="${iso(somaMin(a, 60))}">Daqui a 1 hora</button><button class="bt" value="${iso(am)}">Amanhã, às 7h</button></div>${quando(iso(somaMin(a, 120)), 'Ou escolha o horário')}<div class="acoes"><button class="bt forte" value="escolhido">Adiar para este horário</button></div><p class="menor">O app não envia lembretes; a tarefa fica na lista com o novo horário.</p>`,
    async (d, b) => { const q = b === 'escolhido' || !b ? d.get('quando') : b; if (!q || q <= iso(new Date())) return 'Escolha um horário que ainda não passou.'; await mexer(tid, { quando: q, soDia: false }); });
}
export function corrigirTarefa(tid) {
  const t = estado().tarefas.find(t => t.id === tid); if (!t) return;
  abrir('Corrigir tarefa', h`<label class="campo"><span>Tarefa</span><input name="titulo" value="${t.titulo}" maxlength="120"></label><label class="campo"><span>Detalhe</span><textarea name="detalhe" rows="2" maxlength="300">${t.detalhe}</textarea></label><label class="campo"><span>Quando (opcional)</span><input type="datetime-local" name="quando" value="${t.quando || ''}"></label><div class="acoes"><button class="bt forte" value="guardar">Guardar</button><button class="bt leve" value="tirar">Tirar da lista</button></div>`,
    async (d, b) => { if (b === 'tirar') return void await mexer(tid, { status: 'cancelada' }); const ti = d.get('titulo').trim(); if (!ti) return 'A tarefa precisa de um nome.'; const q = d.get('quando') || null; await mexer(tid, { titulo: ti, detalhe: d.get('detalhe').trim(), quando: q, soDia: t.soDia && q === t.quando }); });
}
export const reabrir = tid => mexer(tid, { status: 'aberta', fechadaEm: null });
export const concluirSimples = marcar;

export function sos(observarDepois) {
  const f = abrir('Sinais de segurança', h`<div class="alerta"><h3>Descarte tudo e não prove</h3><ul><li>Mofo de qualquer cor, mesmo em um ponto só.</li><li>Manchas ou riscos rosas, laranjas ou de outra cor incomum.</li><li>Cheiro podre.</li></ul><p>Não tente salvar uma parte. Lave bem o pote antes de recomeçar.</p></div>
  <div><h3>Isto não quer dizer que ele morreu</h3><ul class="notas"><li>Ainda não cresceu: depois de comer, o levain pode levar horas para reagir.</li><li>Tem líquido por cima, sem cor estranha: costuma ser sinal de fome.</li><li>Cresceu e baixou: ele já passou do ponto mais alto.</li></ul></div>
  <p class="menor">São orientações gerais, não um diagnóstico do seu pote. Fonte: <a href="https://www.kingarthurbaking.com/blog/2021/09/02/did-i-kill-my-sourdough-starter" target="_blank" rel="noopener">King Arthur Baking</a>, em inglês.</p>${observarDepois ? h`<div class="acoes"><button type="button" class="bt" data-obs>Observar o levain</button></div>` : ''}`);
  const b = f.querySelector('[data-obs]'); if (b) b.onclick = () => observarDepois();
}
export const termo = k => TERMOS[k] && abrir(TERMOS[k].nome, h`<p>${TERMOS[k].texto}</p>`);

/** Pergunta antes de uma ação que apaga ou substitui. */
export const confirmar = (titulo, corpo, rotulo, fazer) => abrir(titulo, h`${corpo}<div class="acoes"><button class="bt forte">${rotulo}</button><button type="button" class="bt" data-nao>Cancelar</button></div>`, fazer).querySelector('[data-nao]').addEventListener('click', fechar);

export const ASSUNTOS = ['Aprender', 'Receitas', 'Descarte', 'Vídeos', 'Equipamentos', 'Outros'];
export function link(id) {
  const l = estado().links.find(x => x.id === id); let escolheu = !!l;
  const f = abrir(l ? 'Editar link' : 'Guardar um link', h`<label class="campo"><span>Endereço</span><small>Vale site, TikTok, Instagram, Pinterest ou YouTube.</small><input name="url" inputmode="url" autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="2000" placeholder="https://" value="${l?.url || ''}"></label><label class="campo"><span>Nome</span><input name="nome" maxlength="100" autocomplete="off" value="${l?.nome || ''}"></label><label class="campo"><span>Assunto</span><select name="assunto">${opcoes(ASSUNTOS.map(x => [x, x]), l?.assunto || 'Aprender')}</select></label><label class="campo"><span>Por que guardei (opcional)</span><textarea name="motivo" rows="2" maxlength="300">${l?.motivo || ''}</textarea></label><label class="campo"><span>Receita ou anotações (opcional)</span><small>Cole a legenda ou anote os ingredientes e o preparo. Assim a receita fica com você, mesmo se o post sair do ar.</small><textarea name="receita" rows="5" maxlength="8000">${l?.receita || ''}</textarea></label><div class="acoes"><button class="bt forte">${l ? 'Guardar mudanças' : 'Guardar link'}</button></div>`,
    async d => {
      let url = acharEndereco(d.get('url')); if (!url) return 'Cole o endereço do site.'; if (!/^[a-z][a-z0-9+.-]*:/i.test(url)) url = 'https://' + url;
      if (/\s/.test(url) || !enderecoValido(url)) return 'Esse endereço não parece completo. Ele precisa ser como https://site.com.';
      url = new URL(url).href; const igual = estado().links.find(x => x.url === url && x.id !== id); if (igual) return `Esse endereço já está guardado como "${igual.nome}".`;
      const novo = { url, nome: d.get('nome').trim() || (rede(url) && `Post do ${rede(url)}`) || new URL(url).hostname.replace(/^www\./, ''), assunto: d.get('assunto'), motivo: d.get('motivo').trim(), receita: d.get('receita').trim() };
      await mudar(e => { const x = e.links.find(x => x.id === id); if (x) Object.assign(x, novo); else e.links.push({ id: novoId(), ...novo, criadoEm: new Date().toISOString() }); });
    });
  // Sugere o assunto pela rede, sem mexer no que a pessoa já escolheu.
  f.elements.assunto.addEventListener('change', () => { escolheu = true; });
  f.elements.url.addEventListener('input', () => { if (escolheu) return; const r = rede(acharEndereco(f.elements.url.value)); if (r) f.elements.assunto.value = r === 'TikTok' || r === 'YouTube' ? 'Vídeos' : 'Receitas'; });
}
export function apagarLink(id, depois) {
  const l = estado().links.find(x => x.id === id); if (!l) return;
  confirmar('Apagar este link?', h`<p><b>${l.nome}</b></p><p>Ele sai da sua lista e não dá para desfazer. O site continua na internet.</p>`, 'Apagar link', async () => { await mudar(e => { e.links = e.links.filter(x => x.id !== id); }); depois?.(); });
}
