// Assistente simples: regras de linguagem, sem inteligência artificial e sem internet.
// Princípio: só registra sozinha quando a ação está clara e já aconteceu. Na dúvida, pergunta.
import { normal, iso, dia, data, somaMin, somaDias, hora, diaRelativo, quandoTexto, num, novoId } from './util.js';
import { ETAPAS, posEtapa, fornada, fornadaAtual, hidratacao, levain, tarefas, horaTarefa, ativos, proporcao, nivelTexto, novoEvento, corrigir, LUGARES, noGenero, proximaFornada } from './regras.js';
import { TERMOS } from './termos.js';
import { PASSOS, eventoDoPasso, devolutiva } from './passos.js';

const NUM = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, quinze: 15, vinte: 20, trinta: 30, quarenta: 40 };
const ORD = { primeira: 1, primeiro: 1, segunda: 2, segundo: 2, terceira: 3, terceiro: 3, quarta: 4, quarto: 4, quinta: 5, quinto: 5, sexta: 6, sexto: 6 };
const nPal = Object.keys(NUM).join('|'), oPal = Object.keys(ORD).join('|');
const val = s => s == null ? null : NUM[s] ?? +s;
const maius = s => s[0].toUpperCase() + s.slice(1);

/** Lê um horário escrito em português. Sem "da manhã/da noite", usa a ocorrência passada mais recente. */
export function lerHora(n, agora) {
  let m;
  if (/\bmeia hora\b/.test(n) && /\b(ha|faz|atras)\b/.test(n)) return { quando: iso(somaMin(agora, -30)), precisao: 'aprox' };
  if ((m = n.match(new RegExp(`\\b(?:ha|faz)\\s+(?:uns |umas |cerca de )?(\\d+|${nPal})\\s+(minuto|hora)`))) || (m = n.match(new RegExp(`\\b(\\d+|${nPal})\\s+(minuto|hora)s?\\s+atras`))))
    return { quando: iso(somaMin(agora, -val(m[1]) * (m[2] === 'hora' ? 60 : 1) - (m[2] === 'hora' && /horas? e meia\b/.test(n) ? 30 : 0))), precisao: 'aprox' };
  const ante = /\banteontem\b/.test(n), ontem = !ante && /\bontem\b/.test(n), hoje = /\bhoje\b/.test(n);
  const base = somaDias(agora, ante ? -2 : ontem ? -1 : 0), passado = ante || ontem;
  let hr, mi = 0, texto = '';
  if (/\bmeio[- ]dia\b/.test(n)) { hr = 12; texto = '24'; if (/meio[- ]dia e meia/.test(n)) mi = 30; }
  else if (/\bmeia[- ]noite\b/.test(n)) { hr = 0; texto = '24'; }
  else if ((m = n.match(/\b(\d{1,2})\s*(?:h|:)\s*(\d{2})?(?!\s*:?\d)/)) && !/\d\s*:\s*\d+\s*:/.test(n)) { texto = m[1]; hr = +m[1]; mi = +(m[2] || 0); }
  else if ((m = n.match(new RegExp(`\\bas\\s+(\\d{1,2}|${nPal})\\b(?:\\s+horas?)?(?:\\s+e\\s+(meia|\\d{1,2}|${nPal}))?(?!\\s*(?:rodada|dobra|moviment|pa[oe]|g\\b|%|:))`)))) { texto = m[1]; hr = val(m[1]); mi = m[2] === 'meia' ? 30 : m[2] ? val(m[2]) : 0; }
  if (hr == null || hr > 24 || mi > 59) return passado ? { quando: dia(base) + 'T12:00', precisao: 'dia' } : null;
  if (hr === 24) hr = 0;
  const per = /\bda (manha|madrugada)\b/.test(n) ? 'm' : /\bda (tarde|noite)\b/.test(n) ? 't' : '';
  const em = (h, d = base) => { const x = new Date(d); x.setHours(h, mi, 0, 0); return x; };
  let cand;
  if (per === 't') cand = [hr < 12 ? hr + 12 : hr]; else if (per === 'm') cand = [hr === 12 ? 0 : hr];
  else if (hr > 12 || hr === 0 || texto === '24' || /^0\d/.test(texto)) cand = [hr]; else cand = [hr % 12, hr % 12 + 12];
  const limite = passado ? em(23) : somaMin(agora, 5);
  let lista = cand.map(c => em(c)).filter(d => passado || d <= limite), virou = false;
  if (!lista.length) { if (hoje) return { futuro: true }; lista = cand.map(c => em(c, somaDias(base, -1))); virou = true; }
  return { quando: iso(lista.sort((a, b) => b - a)[0]), precisao: 'exata', suposto: virou || (cand.length > 1 && passado) };
}

const VERBO = 'alimentei|terminei|fiz|coloquei|botei|pus|tirei|modelei|incorporei|adicionei|acabei|completei|conclui|encerrei|finalizei|assei|guardei|dobrei';
const dividir = t => t.split(new RegExp(`[.;!\\n]+\\s*|,?\\s+(?:e|depois|e depois|e também|e já)\\s+(?=(?:já |depois |também |ja |tambem )?(?:${VERBO})\\b)`, 'i')).map(s => s.trim()).filter(Boolean);

const registrar = (evento, texto) => ({ registrar: [evento], texto });
const responder = (texto, extra) => ({ texto, ...extra });
const nada = 'Certo. Não registrei nada.';
const NAO = { rotulo: 'Não registrar', chaves: ['nao'], acao: { faz: 'nada', texto: nada } };
const comoNota = (t, rot = 'Guardar como anotação') => ({ rotulo: rot, chaves: ['sim', 'guardar', 'anota'], acao: { faz: 'registrar', evento: { tipo: 'nota', titulo: 'Anotação', texto: t } } });

/** Interpreta uma frase. Devolve o que registrar e o que responder. */
export function interpretarFrase(original, e, agora, pergunta = false) {
  const n = normal(original).replace(/\?/g, ' ').trim(), f = fornadaAtual(e), s = f && fornada(e, f);
  if (!n) return null;
  if (/\b(mofo|mofou|mofad[ao]|bolor|embolor\w*)\b|\b(mancha|risco|cor)s?\b.*\b(rosa|rosad[ao]|laranja|alaranjad[ao]|vermelh[ao]|verde|azul|pret[ao]|estranh[ao]|incomu)|\b(ficou|esta|ta)\b.{0,12}\b(rosa|rosad[ao]|laranja|alaranjad[ao])s?\b/.test(n) && (pergunta || !/\b(nao|sem|nenhum\w*)\b/.test(n)))
    return responder('Se há mofo ou manchas rosas, laranjas ou de outra cor incomum, descarte tudo e não prove. Não tente salvar só uma parte. Lave bem o pote antes de recomeçar.', { opcoes: [comoNota(original), NAO], abrir: { rotulo: 'Ver sinais de segurança', dialogo: 'sos' } });
  if (pergunta || /^(o que|oque|como|por ?que|quando|quanto|quantos|quantas|qual|quais|onde|sera|devo|posso|tem como|preciso|voce sabe|me explic|explic)/.test(n)) return { ...duvida(n, original, e, agora, f, s), aberta: true };
  if (/^(oi|ola|bom dia|boa tarde|boa noite|obrigad[ao]|valeu|tudo bem)\b.{0,20}$/.test(n)) return responder('Oi! Conte o que você fez ou viu. Quando a ação estiver clara, eu registro.');

  // Fatos, planos e pedidos
  if (/\breceita\b/.test(n) && /\b(salv|guard|anot)/.test(n)) return responder('A área Receitas ainda não guarda receitas; isso chega na fase 3. Posso guardar o texto como anotação, para você não perder.', { opcoes: [comoNota(original), NAO] });
  if (/\b(procur|busc|pesquis|ach)\w* .*\breceita/.test(n)) return { ...semBusca(), aberta: true };
  if (/^(me )?(ensin|ajud|mostr|mand|explic|indic|suger|procur|pesquis|busc)/.test(n)) return { ...naoEntendi(original), aberta: true };
  if (/\b(so tenho|tenho so|tenho apenas|acabou a|estou sem|nao tenho)\b/.test(n)) {
    const branca = /farinha branca/.test(n) && !/\b(acabou|sem|nao)\b/.test(n);
    return responder(branca && f?.farinha && /branca/i.test(f.farinha) ? 'Dá para seguir: a fornada atual já usa só farinha branca comum. Quer guardar essa informação no caderno?' : 'Entendi. Quer guardar essa informação no caderno?', { opcoes: [comoNota(original, 'Guardar'), NAO] });
  }
  if (/^(quero|queria|gostaria|pretendo|vou|vamos|preciso|planej|amanha|penso em)\b/.test(n) || /\b(vou|pretendo) (alimentar|fazer|assar|terminar|colocar|modelar|dobrar)/.test(n)) return plano(n, original, e, agora, f);
  if (/^(na verdade|corrig|errei|foi as|era as)/.test(n)) return correcao(n, e, agora);

  const talvez = /\b(acho que|talvez|parece que|nao sei se|se eu)\b/.test(n);
  const quase = /\b(quase|terminando|acabando|fazendo|comecei|comecando|falta)\b/.test(n);
  const doLevain = /\b(levain|fermento|pote|isca)\b/.test(n), daMassa = /\b(massa|pao)\b/.test(n);
  const neg = /\b(nao|nunca|nem)\b/.test(n) && !talvez, t = lerHora(n, agora);
  if (t?.futuro) return responder('Esse horário ainda não chegou, então não registrei nada. Me avise quando acontecer ou confira o horário.');
  const q = { quando: t?.quando || iso(agora), precisao: t?.precisao || 'exata' };
  const ev = x => ({ ...q, texto: original, ...x });
  const as = () => t ? ` ${diaRelativo(q.quando, agora)}${q.precisao === 'dia' ? ', sem horário' : `, às ${hora(q.quando)}`}` : ' agora';
  const ok = r => talvez && r?.registrar ? { texto: `Você não pareceu ter certeza. Registro "${r.registrar[0].titulo}"?`, opcoes: [{ rotulo: 'Sim, registrar', chaves: ['sim'], acao: { faz: 'registrar', evento: r.registrar[0] } }, NAO] } : r;

  // Passos detalhados: pré-aquecer o forno, tirar a tampa, teste do dedo...
  const p = !neg && Object.values(PASSOS).flat().find(p => p.busca?.test(n));
  if (p) {
    if (!f) return semFornada(original);
    const gr = n.match(/(\d{2,3})\s*(?:°|graus|º)/), dados = p.campos?.some(([k]) => k === 'grau') && gr ? { grau: +gr[1] } : {}, x = eventoDoPasso(p, s, f.id, { dados, ...q, texto: original });
    return ok(registrar(x, `Registrei: ${p.titulo.toLowerCase()}${as()}. ${devolutiva(e, { ...x, versoes: [] }, agora).texto}`));
  }

  // Crescimento
  const pct = n.match(/(\d{1,3})\s*(?:%|por cento)/), cresc = /\b(cresc|subi|dobrou|triplicou|dobrado|borbulh|bolha|baixou|murchou|desceu|caiu|mesmo nivel|na marca)/.test(n);
  if (cresc) {
    const semCrescer = (neg || /\bnada\b/.test(n)) && /\b(cresc|subi|dobr)/.test(n);
    const d = semCrescer || /mesmo nivel|na marca/.test(n) ? { nivel: 'mesmo' } : /baixou|murchou|desceu|caiu/.test(n) ? { nivel: 'baixou' } : /dobrou|triplicou|dobrado/.test(n) ? { nivel: 'dobrou' } : pct ? { nivel: 'cresceu', pct: +pct[1] } : /metade/.test(n) ? { nivel: 'cresceu', pct: 50 } : /cresc|subi/.test(n) ? { nivel: 'cresceu' } : { nivel: null };
    if (/bolha|borbulh/.test(n) && !(neg && !semCrescer)) d.bolhas = true;
    const evL = ev({ tipo: 'obs-levain', sujeito: 'levain', titulo: d.nivel ? nivelTexto(d) : 'Bolhas no levain', dados: d });
    const evM = ev({ tipo: 'obs-massa', sujeito: 'massa', fornadaId: f?.id, titulo: `Massa: ${d.nivel ? nivelTexto(d).toLowerCase() : 'bolhas'}`, dados: d });
    if (doLevain) {
      const L = levain(e, agora), cedo = L?.alim && (agora - data(L.alim.quando)) / 36e5 < 3;
      const mais = d.nivel === 'mesmo' ? (cedo ? ' Ainda é cedo depois da alimentação, então isso é esperado.' : ' Sozinho, isso não quer dizer que ele morreu. Continue olhando o nível e as bolhas.') : d.nivel === 'dobrou' ? ' É um bom sinal de força.' : d.nivel === 'baixou' ? ' Isso costuma indicar que ele já passou do pico e logo vai querer comer.' : '';
      return ok(registrar(evL, `Registrei a observação do levain${as()}: ${evL.titulo.toLowerCase()}.${mais}`));
    }
    if (daMassa) return f ? ok(registrar(evM, `Registrei a observação da massa${as()}.`)) : semFornada(original);
    const op = []; op.push({ rotulo: 'Do levain', chaves: ['levain'], acao: { faz: 'registrar', evento: evL } }); op.push({ rotulo: 'Da massa', chaves: ['massa', 'pao'], acao: f ? { faz: 'registrar', evento: evM } : { faz: 'comecar', evento: evM } });
    return responder('Você está falando do levain ou da massa?', { opcoes: [...op, NAO] });
  }
  if (neg && new RegExp(`\\b(?:${VERBO})\\b`).test(n)) return responder('Entendi que isso ainda não aconteceu, então não registrei nada. Me conte quando fizer.');
  if (quase && /\b(rodada|dobra|moviment|aliment|massa|forno)/.test(n)) return responder('Parece que isso ainda está em andamento. Não registrei nada; me avise quando terminar.');

  // Alimentação
  if (/\b(alimentei|alimentamos|dei comida|foi alimentado)\b/.test(n)) {
    const p = n.match(/(\d+)\s*:\s*(\d+)\s*:\s*(\d+)/), g = k => { const m = n.match(new RegExp(`(\\d+)\\s*(?:g|gramas?)?\\s*(?:de|do)\\s+(?:${k})`)); return m && +m[1]; };
    const d = { subtipo: 'rotina', levain: g('levain|fermento'), farinha: g('farinha'), agua: g('agua'), proporcao: p ? `${+p[1]}:${+p[2]}:${+p[3]}` : '', temperatura: e.perfil.temperatura };
    if (p && !d.farinha && d.levain) { d.farinha = d.levain * p[2] / p[1]; d.agua = d.levain * p[3] / p[1]; }
    const evA = ev({ tipo: 'alimentacao', sujeito: 'levain', titulo: `Alimentação${proporcao(d) ? ' ' + proporcao(d) : ''}`, dados: d });
    const igual = t && ativos(e, x => x.tipo === 'alimentacao' && x.precisao !== 'dia' && Math.abs(data(x.quando) - data(q.quando)) <= 30 * 6e4).pop();
    if (igual) return responder(`Já existe uma alimentação ${quandoTexto(igual, agora)}. É a mesma?`, { opcoes: [{ rotulo: 'É a mesma', chaves: ['mesma', 'sim'], acao: { faz: 'nada', texto: 'Certo, ela já está no caderno. Não dupliquei.' } }, { rotulo: 'É outra', chaves: ['outra', 'nao'], acao: { faz: 'registrar', evento: evA } }] });
    const falta = !proporcao(d) ? ' Você não disse as quantidades. Se quiser, toque em Corrigir para completar.' : '';
    return ok(registrar(evA, `Registrei a alimentação do levain${as()}.${t?.suposto ? ' Escolhi o horário mais provável; confira.' : ''}${falta}`));
  }

  // Dobras: movimento e rodada são coisas diferentes
  const feito = /\b(termin(ei|amos)|fiz|fizemos|acabei|complet(ei|amos)|conclui|encerr(ei|amos)|finaliz(ei|amos)|dobrei|dei|feit[ao]s?|pront[ao]s?)\b/.test(n);
  if (/\b(rodada|dobra|dobras|dobrei|movimentos?)\b/.test(n) && feito) {
    if (!f) return semFornada(original);
    const rod = /\brodadas?\b/.test(n), mov = /\bmovimentos?\b/.test(n), ult = /\bultim[ao]\b/.test(n);
    const o = n.match(new RegExp(`\\b(${oPal})\\b|\\b(\\d+)\\s?[ao]\\b`)), ord = o ? ORD[o[1]] || +o[2] : null;
    const c = n.match(new RegExp(`\\b(\\d+|${nPal})\\s+(?:rodada|dobra|moviment)`)), card = c ? val(c[1]) : null;
    const base = { fornadaId: f.id, sujeito: 'massa' };
    const evR = (num_, ultima) => ev({ ...base, tipo: 'rodada', titulo: `Rodada ${num_} de dobras concluída`, dados: { numero: num_, ultima: !!ultima } });
    const evMv = k => ev({ ...base, tipo: 'movimento', titulo: `${k}º movimento da rodada ${s.rodadas + 1}`, dados: { numero: k } });
    const dizR = (x, u) => `Registrei a rodada ${x} de dobras${as()}.${x > s.rodadas + 1 ? ` O caderno tinha só ${s.rodadas}.` : ''}${u ? (s.i > 1 ? ' A massa segue na fermentação.' : ' Como foi a última, a massa passou para a fermentação.') : ''}`;
    const dizM = k => k >= 4 ? `Registrei o quarto movimento${as()}. Ele fecha a rodada ${s.rodadas + 1}.` : `Registrei o ${k}º movimento da rodada ${s.rodadas + 1}${as()}. ${4 - k === 1 ? 'Falta 1 movimento' : `Faltam ${4 - k} movimentos`} para fechar a rodada.`;
    const opR = (x, u, r = 'Rodada') => ({ rotulo: r, chaves: ['rodada'], acao: { faz: 'registrar', evento: evR(x, u), texto: dizR(x, u) } });
    const opM = (k, r = 'Movimento') => ({ rotulo: r, chaves: ['movimento'], acao: { faz: 'registrar', evento: evMv(k), texto: dizM(k) } });
    if (rod) {
      if (card > 1 && !ord) return responder(`O caderno tem ${s.rodadas} ${s.rodadas === 1 ? 'rodada' : 'rodadas'}. Você quis dizer ${card} ao todo ou mais ${card}?`, { opcoes: [card > s.rodadas ? { ...opR(card, ult, `${card} ao todo`), chaves: ['ao todo', 'total'] } : { rotulo: `${card} ao todo`, chaves: ['ao todo', 'total'], acao: { faz: 'nada', texto: 'Certo, isso já está no caderno. Não mudei nada.' } }, { ...opR(s.rodadas + card, ult, `Mais ${card}`), chaves: ['mais'] }, NAO] });
      const x = ord || s.rodadas + 1;
      if (s.i > 1 && !(ult && s.i === 2 && !s.ultima)) return responder(`A massa já está em ${s.etapa.nome.toLowerCase()}. Registro mais uma rodada mesmo assim?`, { opcoes: [{ ...opR(x, false, 'Sim, registrar'), chaves: ['sim'] }, NAO] });
      if (x <= s.rodadas) return responder(`A rodada ${x} já está no caderno. Você fez mais uma?`, { opcoes: [{ ...opR(s.rodadas + 1, ult, 'Sim, foi outra'), chaves: ['sim', 'outra'] }, { ...NAO, rotulo: 'É a mesma', chaves: ['nao', 'mesma'] }] });
      return ok(registrar(evR(x, ult), dizR(x, ult)));
    }
    if (mov) {
      const k = ord || (ult ? 4 : card > 1 ? card : s.movimentos + 1);
      if (k > 4) return responder('Uma rodada tem quatro movimentos, um de cada lado da massa. Você quis dizer rodadas?', { opcoes: [opR(s.rodadas + 1, false, 'Uma rodada completa'), NAO] });
      return ok(registrar(evMv(k), dizM(k)));
    }
    if (/\bas dobras\b/.test(n) && !ord && !card && !ult) {
      if (s.i > 1) return responder(`As dobras já estão encerradas no caderno. A massa está em ${s.etapa.nome.toLowerCase()}.`);
      return ok(registrar(ev({ ...base, tipo: 'etapa', titulo: 'Dobras encerradas', dados: { para: 'fermentacao' } }), `Registrei o fim das dobras${as()}, com ${s.rodadas} ${s.rodadas === 1 ? 'rodada' : 'rodadas'} no caderno. A massa passou para a fermentação.`));
    }
    const nomeO = ['', 'primeira', 'segunda', 'terceira', 'quarta', 'quinta', 'sexta'], nomeM = ['', 'primeiro', 'segundo', 'terceiro', 'quarto'];
    if (ord) {
      if (ord > 4) return responder(`Você quis dizer a ${nomeO[ord] || ord + 'ª'} rodada? Uma rodada tem só quatro movimentos.`, { opcoes: [opR(ord, ult, 'Sim, rodada'), NAO] });
      return responder(`Quando você disse “${nomeO[ord]} dobra”, quis dizer o ${nomeM[ord]} movimento ou a ${nomeO[ord]} rodada?`, { opcoes: [opM(ord, maius(nomeM[ord]) + ' movimento'), opR(ord, false, maius(nomeO[ord]) + ' rodada'), NAO] });
    }
    if (ult) return responder('Você terminou o último movimento ou a última rodada de dobras?', { opcoes: [opM(4, 'Último movimento'), opR(s.rodadas + 1, true, 'Última rodada'), NAO] });
    const k = card || 1;
    return responder(`${k > 1 ? `Foram ${k} movimentos ou ${k} rodadas` : 'Foi um movimento ou uma rodada completa'}? Uma rodada corresponde a quatro movimentos, um de cada lado da massa.`, { opcoes: [...(s.movimentos + k <= 4 ? [opM(s.movimentos + k, k > 1 ? `${k} movimentos` : 'Um movimento')] : []), opR(s.rodadas + k, false, k > 1 ? `${k} rodadas` : 'Uma rodada'), NAO] });
  }

  // Outras ações da massa
  const passo = (para, titulo, diz) => {
    if (!f) return semFornada(original);
    const x = ev({ tipo: 'etapa', fornadaId: f.id, sujeito: 'massa', titulo, dados: { para } }), alvo = para === 'concluida' ? 7 : posEtapa(para);
    if (alvo <= s.i) return responder(`O caderno mostra a fornada em ${s.etapa.nome.toLowerCase()}. Registro "${titulo.toLowerCase()}" mesmo assim?`, { opcoes: [{ rotulo: 'Sim, registrar', chaves: ['sim'], acao: { faz: 'registrar', evento: x, texto: diz } }, NAO] });
    return ok(registrar(x, `${diz}${alvo - s.i > (para === 'segunda' ? 2 : 1) && para !== 'concluida' ? ' Algumas etapas entre a anterior e esta não têm registro; dá para anotar depois.' : ''}`));
  };
  const por = /\b(coloquei|botei|pus|guardei|levei|foi para|deixei)\b/.test(n), tirar = /\b(tirei|saiu|retirei)\b/.test(n);
  if (/\bgeladeira\b/.test(n) && (por || tirar)) {
    const lugar = tirar ? 'fora' : 'geladeira', frase = tirar ? 'fora da geladeira' : 'na geladeira';
    const x = (suj, tit) => ev({ tipo: 'local', sujeito: suj, fornadaId: suj === 'massa' ? f?.id : undefined, titulo: tit, dados: { lugar } });
    const m = x('massa', `Massa ${frase}`), l = x('levain', `Levain ${frase}`);
    const dizM = `Registrei a massa ${frase}${as()}. A etapa continua ${s?.etapa.nome.toLowerCase()}.`, dizL = `Registrei o levain ${frase}${as()}.`;
    if (daMassa) return f ? ok(registrar(m, dizM)) : semFornada(original);
    if (doLevain) return ok(registrar(l, dizL));
    return responder(`O que ${tirar ? 'saiu da' : 'foi para a'} geladeira?`, { opcoes: [...(f ? [{ rotulo: 'A massa', chaves: ['massa', 'pao'], acao: { faz: 'registrar', evento: m, texto: dizM } }] : []), { rotulo: 'O levain', chaves: ['levain'], acao: { faz: 'registrar', evento: l, texto: dizL } }, NAO] });
  }
  if (/\bforno\b/.test(n) && tirar || /\b(assei|ficou pronto)\b/.test(n)) return passo('pronto', 'Pão fora do forno', `Registrei o pão fora do forno${as()}. Agora é esperar esfriar.`);
  if (/\bforno\b/.test(n) && por) return passo('forno', 'Pão no forno', `Registrei o pão no forno${as()}.`);
  if (/\b(modelei|modelamos)\b/.test(n)) return passo('segunda', 'Pão modelado', `Registrei a modelagem${as()}. A massa passou para a segunda fermentação.`);
  if (/\b(provei|provamos|cortei|comemos)\b/.test(n) && daMassa) return passo('concluida', 'Fornada concluída', `Registrei a fornada como concluída${as()}.`);
  if (/\bsal\b/.test(n) && /\b(coloquei|incorporei|adicionei|botei|pus)\b/.test(n)) {
    if (!f) return semFornada(original);
    return ok(registrar(ev({ tipo: 'sal', sujeito: 'massa', fornadaId: f.id, titulo: 'Sal incorporado', dados: {} }), `Registrei o sal${as()}.`));
  }
  // Temperatura da cozinha
  const g = n.match(/(\d{1,2}(?:[.,]\d)?)\s*(?:°\s*c?|graus|º)/);
  if (g && !/\bforno\b/.test(n)) {
    const v = +g[1].replace(',', '.'), x = { tipo: 'temperatura', titulo: `Cozinha a ${num(v)} °C`, texto: original, dados: { valor: v, anterior: e.perfil.temperatura } };
    if (/\b(cozinha|ambiente|aqui|casa)\b/.test(n)) return ok(registrar(ev(x), `Atualizei a temperatura da cozinha de ${num(e.perfil.temperatura)} °C para ${num(v)} °C.`));
    return responder(`${num(v)} °C é a temperatura da cozinha agora?`, { opcoes: [{ rotulo: 'Sim, atualizar', chaves: ['sim'], acao: { faz: 'registrar', evento: x } }, NAO] });
  }
  return { ...naoEntendi(original), aberta: true };
}
const naoEntendi = o => responder('Não entendi com segurança, então não registrei nenhuma ação. Quer guardar sua frase como anotação?', { opcoes: [comoNota(o), { ...NAO, rotulo: 'Não guardar' }] });

const semFornada = o => responder('Entendi, mas ainda não há um pão em andamento neste caderno. Começo um agora e registro isso nele?', { opcoes: [{ rotulo: 'Começar um pão', chaves: ['sim', 'comecar'], acao: { faz: 'comecar', frase: o } }, comoNota(o, 'Só anotar'), NAO] });
const semBusca = () => responder('Ainda não pesquiso receitas na internet. Em Descobertas você pode guardar os links que encontrar.', { abrir: { rotulo: 'Ver meus links', rota: 'descobertas' } });

function plano(n, original, e, agora, f) {
  let quando = null, quandoNome = '';
  if (/\bnatal\b/.test(n)) { const a = agora.getFullYear() + (dia(agora) > `${agora.getFullYear()}-12-25` ? 1 : 0); quando = `${a}-12-25T12:00`; quandoNome = 'o Natal'; }
  else if (/\bamanha\b/.test(n)) { quando = dia(somaDias(agora, 1)) + 'T12:00'; quandoNome = 'amanhã'; }
  const q = n.match(new RegExp(`\\b(\\d+|${nPal})\\s+pa(?:o|es)\\b`)), k = q && val(q[1]);
  const conta = k > 1 && f ? ` Com a receita atual, ${k} pães pedem ${f.ingredientes.map(i => `${num(i.g * k)} g de ${i.curto || i.nome.toLowerCase()}`).join(', ')}.` : '';
  return responder(`Entendi como plano, não como algo já feito.${conta} Ainda não monto cronogramas. Coloco na sua lista${quandoNome ? ' para ' + quandoNome : ''}?`, {
    opcoes: [{ rotulo: 'Colocar na lista', chaves: ['sim', 'lista', 'coloc'], acao: { faz: 'tarefa', tarefa: { titulo: original.replace(/[.!]+$/, ''), detalhe: 'Plano anotado pela conversa.', quando, soDia: true } } }, { rotulo: 'Não precisa', chaves: ['nao'], acao: { faz: 'nada', texto: 'Certo. Não coloquei na lista.' } }] });
}

function correcao(n, e, agora) {
  const alvo = [...e.mensagens].reverse().flatMap(m => m.eventoIds || []).map(id => e.eventos.find(x => x.id === id && !x.anulado)).find(Boolean), t = lerHora(n, agora);
  if (!alvo) return responder('Não encontrei um registro recente feito por aqui. No histórico, toque em Corrigir ao lado do registro certo.', { abrir: { rotulo: 'Ver registros', rota: 'registros' } });
  if (t && !t.futuro) return responder(`Mudo "${alvo.titulo}" de ${quandoTexto(alvo, agora)} para ${quandoTexto(t, agora)}? A versão anterior fica guardada.`, { opcoes: [{ rotulo: 'Sim, corrigir', chaves: ['sim'], acao: { faz: 'corrigir', id: alvo.id, mudancas: { quando: t.quando, precisao: t.precisao } } }, { ...NAO, rotulo: 'Não mudar', acao: { faz: 'nada', texto: 'Certo. O registro ficou como estava.' } }] });
  return responder(`O último registro foi "${alvo.titulo}". Toque em Corrigir para mudar o que precisar.`, { corrigirId: alvo.id });
}

function duvida(n, original, e, agora, f, s) {
  const L = levain(e, agora);
  if (/\breceita/.test(n) && /\b(procur|busc|ach|indic|suger|tem)/.test(n)) return semBusca();
  if (/\berrado\b|\bproblema|\bdeu errado|\bsalvar o pao/.test(n)) return responder('Ainda não faço diagnóstico do pão, e seria chute sem mais detalhes. O que ajuda desde já é anotar crosta, miolo, volume e sabor, além dos horários.');
  if (/\b(o que|qual).*\b(agora|proxim|passo|fazer)/.test(n)) {
    const a = tarefas(e, agora).grupos.Hoje.filter(t => t.chave !== 'verificacao').slice(0, 2);
    return responder(a.length ? `Pelo seu caderno: ${a.map(t => t.titulo.toLowerCase() + (t.quando ? ` (${horaTarefa(t, agora)})` : '')).join('; e ')}.` : 'Não há tarefas abertas para hoje no caderno.');
  }
  if (/hidrat/.test(n) && f) { const x = hidratacao(f); return responder(`A hidratação da ${f.nome} é de ${num(x.pct)}%: ${num(x.agua)} g de água para ${num(x.far)} g de farinha, contando o que vem no levain. ${TERMOS.hidratacao.texto}`); }
  if (/\bgeladeira\b/.test(n) && !/\b(massa|pao)\b/.test(n) && /\b(quanto tempo|desde|quando|onde|esta|ta)\b/.test(n) && L) return responder(L.lugar ? `O levain está ${LUGARES[L.lugar.lugar].toLowerCase()}${L.lugar.tempo ? ` há ${L.lugar.tempo}` : ''}${L.lugar.desde ? `, desde ${quandoTexto(L.lugar.desde, agora)}` : ''}.` : 'O caderno ainda não diz onde o levain está. Em Meu levain, toque em Anotar onde ele está.');
  if (/\blevain\b/.test(n) && /\b(nao|demor|cresc|sub|morr)/.test(n)) return responder(`${L ? `No caderno: ${L.status.toLowerCase()}. ${L.porque} ` : ''}Demorar para crescer não quer dizer que ele morreu. Observe nível, bolhas e cheiro. O que pede descarte é mofo ou cor estranha.`, { abrir: { rotulo: 'Ver sinais de segurança', dialogo: 'sos' } });
  if (/\b(como|qual)\b/.test(n) && L && (/\blevain\b/.test(n) || e.levain.nome && n.includes(normal(e.levain.nome)))) return responder(noGenero(e.levain, `${L.status}. ${L.porque}${L.lugar ? ` Ele está ${LUGARES[L.lugar.lugar].toLowerCase()}${L.lugar.tempo ? ` há ${L.lugar.tempo}` : ''}.` : ''}`));
  if (/\b(como|qual|em que).*\b(pao|massa|fornada)\b/.test(n) && f) return responder(`${f.nome}: ${s.etapa.nome.toLowerCase()}, etapa ${s.i + 1} de ${ETAPAS.length}. ${s.rodadas} ${s.rodadas === 1 ? 'rodada' : 'rodadas'} de dobras no caderno.`);
  const T = Object.values(TERMOS).find(t => t.busca.test(n));
  if (T) return responder(`${T.nome}: ${T.texto}`);
  return responder('Ainda não sei responder a isso. Por enquanto reconheço registros, explico termos básicos e leio o seu caderno. Quer guardar a pergunta?', { opcoes: [comoNota('Pergunta: ' + original, 'Guardar a pergunta'), { ...NAO, rotulo: 'Não guardar' }] });
}

const evDe = (x, agora) => { const v = novoEvento(x, agora); if (v.tipo === 'nota' && !v.fornadaId) v.sujeito = 'geral'; return v; };
function executar(e, acao, agora) {
  const msg = { texto: acao.texto };
  if (acao.faz === 'registrar') {
    const v = evDe(acao.evento, agora); e.eventos.push(v); if (v.sujeito === 'levain' && !e.levain) e.levain = { tipo: 'Não informado', origem: '' }; msg.eventoIds = [v.id];
    if (v.tipo === 'temperatura') e.perfil.temperatura = v.dados.valor;
    msg.texto ||= `Registrei: ${v.titulo.toLowerCase()}, ${quandoTexto(v, agora)}.`;
  } else if (acao.faz === 'corrigir') { const v = corrigir(e, acao.id, acao.mudancas); msg.texto = v ? `Corrigi para ${quandoTexto(v, agora)}. A versão anterior está guardada.` : 'Não encontrei mais esse registro.'; msg.eventoIds = v ? [v.id] : []; }
  else if (acao.faz === 'tarefa') { e.tarefas.push({ id: novoId(), chave: 'manual', status: 'aberta', criadaEm: iso(agora), versoes: [], ...acao.tarefa }); msg.texto = 'Coloquei na sua lista de próximos passos.'; }
  return msg;
}
/** Abre uma fornada simples, sem inventar ingredientes nem etapas. */
function comecarFornada(e) {
  const id = proximaFornada(e), f = { id, nome: +id > 1 ? `Meu pão ${+id}` : 'Meu pão', farinha: '', ingredientes: [] };
  e.fornadas.push(f); return f;
}
export const dizer = (e, m, agora) => e.mensagens.push({ id: novoId(), de: 'assistente', quando: iso(agora), ...m });

/** Recebe uma mensagem inteira, altera o caderno e escreve as respostas.
 * Com o agente ligado, registra as ações claras e devolve as frases que ficaram para ele. */
export function conversar(e, texto, agora = new Date(), agente = false) {
  const ult = e.mensagens[e.mensagens.length - 1], n = normal(texto);
  e.mensagens.push({ id: novoId(), de: 'pessoa', texto, quando: iso(agora) });
  if (ult?.opcoes?.length && ult.escolhida == null && !texto.includes('?') && n.length <= 40) {
    const i = ult.opcoes.findIndex(o => o.chaves.some(c => new RegExp(`(^|\\s)${c}`).test(n)));
    if (i >= 0 && !new RegExp(`\\b(${VERBO})\\b`).test(n)) return void escolher(e, ult.id, i, agora);
  }
  // Com o agente, "Fiz X. Como faço Y?" vira um registro e uma pergunta.
  const frases = texto.split(agente ? /(?<=[?.!\n])\s+/ : /(?<=\?)/).flatMap(p => p.trim().endsWith('?') ? [{ t: p.trim(), q: true }] : dividir(p).map(t => ({ t, q: false }))).filter(x => normal(x.t).replace(/[^a-z0-9]/g, ''));
  if (agente && frases.length > 6) return [texto];
  if (frases.length > 6) return void dizer(e, { texto: 'É bastante coisa de uma vez, e eu poderia registrar errado. Me conte uma ação por mensagem ou guarde o texto como anotação.', opcoes: [comoNota(texto), NAO] }, agora);
  // Uma resposta à pergunta do agente também vai para ele.
  const paraEle = frases.filter(({ t, q }) => processar(e, t, q, agora, '', agente) === 'agente').map(x => x.t);
  if (agente && !paraEle.length && ult?.agente && /\?\s*$/.test(ult.texto)) paraEle.push(texto);
  return paraEle;
}
/** Sem conseguir falar com o agente, responde com as regras do aparelho. */
export const semAgente = (e, frases, agora = new Date()) => { for (const t of frases) processar(e, t, t.endsWith('?'), agora); };
function processar(e, t, q, agora, antes = '', agente = false) {
  const r = interpretarFrase(t, e, agora, q); if (!r) return;
  const { registrar: regs = [], aberta, ...m } = r; if (aberta && agente) return 'agente'; const ids = [];
  for (const x of regs) ids.push(...executar(e, { faz: 'registrar', evento: x, texto: '-' }, agora).eventoIds);
  dizer(e, { ...m, texto: antes + m.texto, eventoIds: ids }, agora);
}
/** Responde a uma pergunta da assistente escolhendo uma das opções. */
export function escolher(e, msgId, i, agora = new Date()) {
  const m = e.mensagens.find(x => x.id === msgId); if (!m || m.escolhida != null) return;
  m.escolhida = i; const a = m.opcoes[i].acao;
  if (a.faz !== 'comecar') return dizer(e, executar(e, a, agora), agora);
  const f = fornadaAtual(e) || comecarFornada(e), antes = `Comecei a fornada "${f.nome}". `;
  if (a.frase) return processar(e, a.frase, false, agora, antes);
  const r = executar(e, { faz: 'registrar', evento: { ...a.evento, fornadaId: f.id } }, agora); dizer(e, { ...r, texto: antes + r.texto }, agora);
}
