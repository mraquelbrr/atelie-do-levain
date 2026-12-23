// O que a pessoa pode contar em "Registrar" e o que o app responde depois. Regras simples, sem inteligência artificial.
import { data, iso, somaMin, duracao, num } from './util.js';
import { posEtapa, ativos, fornada, levain, lugarEm, noGenero } from './regras.js';

/*
  nome: o que aparece no botão. titulo: como fica no caderno.
  para: leva o pão para essa etapa. desde: o pão está pelo menos nessa etapa, sem voltar.
  dura: [mínimo, máximo] em minutos do que começou agora. ate: etapa que encerra esse andamento; sem ela, qualquer registro novo encerra.
  campos: perguntas extras, todas opcionais. busca: como isso aparece escrito na conversa.
*/
const FORNO = [['grau', 'Temperatura do forno, em °C', '230'], ['com', 'Assando em', ['Panela com tampa', 'Assadeira', 'Pedra ou chapa']]];
const NIVEL = [['nivel', 'Quanto a massa cresceu', ['Ainda não cresceu', 'Cresceu um pouco', 'Cresceu bastante', 'Dobrou']]];
const DEDO = [['dedo', 'A marca do dedo', ['Voltou na hora', 'Voltou devagar', 'Não voltou']]];
export const PASSOS = {
  mistura: [
    { id: 'autolise', nome: 'Farinha e água descansando', titulo: 'Farinha e água descansando', dura: [30, 60], busca: /\bautolise\b|\bfarinha e (a )?agua\b.*\bdescans/, diz: 'Esse descanso deixa a farinha beber a água, e a massa fica mais fácil de esticar.' },
    { id: 'levain-na-massa', nome: 'Coloquei o levain na massa', titulo: 'Levain na massa', diz: 'A fermentação começa a contar daqui. Esse é o horário mais útil para comparar com o próximo pão.' },
    { id: 'sal', nome: 'Coloquei o sal', titulo: 'Sal incorporado', tipo: 'sal', diz: 'O sal dá sabor e deixa a massa mais firme. Se ela parecer esquisita agora, alguns minutos de descanso ajudam.' },
    { id: 'temp-massa', nome: 'Medi a temperatura da massa', titulo: 'Temperatura da massa', campos: [['grau', 'Temperatura da massa, em °C', '26']], diz: 'Com o número da temperatura, dá para saber se ela vai mais rápido ou mais devagar.' },
  ],
  dobras: [
    { id: 'movimento', nome: 'Fiz uma dobra', sub: 'Um movimento, de um lado só' },
    { id: 'rodada', nome: 'Terminei uma rodada', sub: 'Os quatro lados da massa' },
    { id: 'ultima', nome: 'Terminei a última rodada', sub: 'As dobras acabaram' },
    { id: 'descanso', nome: 'Massa descansando entre as dobras', titulo: 'Massa descansando entre as dobras', desde: 'dobras', dura: [30, 45], busca: /\bmassa\b.*\bdescansando\b/, diz: 'Ela relaxa nesse tempo e fica mais fácil de dobrar.' },
  ],
  fermentacao: [
    { id: 'obs-massa', nome: 'Olhei a massa', titulo: 'Olhei a massa', desde: 'fermentacao', campos: [...NIVEL, ['sinais', 'O que você viu', ['Bolhas', 'Bordas arredondadas', 'Balança como gelatina', 'Grudenta', 'Cheiro bom'], 'varios']] },
    { id: 'massa-fria', nome: 'Coloquei a massa na geladeira', titulo: 'Massa na geladeira', tipo: 'local', dados: { lugar: 'geladeira' } },
    { id: 'massa-fora', nome: 'Tirei a massa da geladeira', titulo: 'Massa fora da geladeira', tipo: 'local', dados: { lugar: 'fora' } },
  ],
  modelagem: [
    { id: 'pre-modelei', nome: 'Fiz a pré-modelagem', titulo: 'Pré-modelagem feita', desde: 'modelagem', dura: [20, 30], busca: /\bpre ?-?model/, diz: 'Agora a massa descansa um pouco para aceitar a forma final sem rasgar.' },
    { id: 'modelei', nome: 'Modelei o pão', titulo: 'Pão modelado', para: 'segunda', campos: [['com', 'Ficou em', ['Cesto', 'Forma', 'Tigela com pano']]] },
  ],
  segunda: [
    { id: 'pao-frio', nome: 'Pão modelado foi para a geladeira', titulo: 'Massa na geladeira', tipo: 'local', dados: { lugar: 'geladeira' } },
    { id: 'pao-fora', nome: 'Pão modelado saiu da geladeira', titulo: 'Massa fora da geladeira', tipo: 'local', dados: { lugar: 'fora' } },
    { id: 'dedo', nome: 'Fiz o teste do dedo', titulo: 'Teste do dedo', desde: 'segunda', campos: DEDO, busca: /\bteste do dedo\b/ },
    { id: 'preaquecer', nome: 'Estou pré-aquecendo o forno', titulo: 'Forno pré-aquecendo', dura: [25, 60], ate: 'forno', campos: FORNO, busca: /\bpre ?-?a?que(c|nt)\w*|\besquentando o forno\b|\bliguei o forno\b|\bforno (esta |ta )?(esquentando|aquecendo)\b/ },
    { id: 'risquei', nome: 'Fiz o corte no pão', titulo: 'Corte feito', busca: /\b(risquei|cortei|fiz o corte)\b.*\b(antes|massa|lamina|pestana)\b/, diz: 'O corte mostra ao pão por onde abrir. Quanto menos tempo entre o corte e o forno, melhor.' },
  ],
  forno: [
    { id: 'no-forno', nome: 'Coloquei o pão no forno', titulo: 'Pão no forno', para: 'forno', dura: [20, 45], campos: FORNO, ate: 'pronto' },
    { id: 'sem-tampa', nome: 'Tirei a tampa', titulo: 'Tampa retirada', desde: 'forno', dura: [15, 25], ate: 'pronto', busca: /\b(tirei|retirei) a tampa\b/, diz: 'O vapor já fez o trabalho dele. Agora é a hora da casca ganhar cor.' },
    { id: 'mudei-forno', nome: 'Mudei a temperatura do forno', titulo: 'Temperatura do forno mudou', campos: [['grau', 'Nova temperatura, em °C', '220']] },
    { id: 'saiu', nome: 'Tirei o pão do forno', titulo: 'Pão fora do forno', para: 'pronto', campos: [['cor', 'Cor da casca', ['Clara', 'Dourada', 'Bem escura']], ['miolo', 'Temperatura por dentro, em °C', '98']] },
  ],
  pronto: [
    { id: 'cortei', nome: 'Cortei o pão', titulo: 'Pão cortado', desde: 'pronto', campos: [['dentro', 'Como está o miolo', ['Aberto e leve', 'Fechado', 'Úmido ou grudento', 'Buraco grande em cima']]] },
    { id: 'provei', nome: 'Provei o pão', titulo: 'Fornada concluída', para: 'concluida', campos: [['sabor', 'O sabor', ['Suave', 'Azedinho na medida', 'Azedo demais', 'Faltou sal']]] },
  ],
};
/** Coisas do levain que não têm uma folha própria. */
export const PASSOS_LEVAIN = [
  { id: 'descarte', nome: 'Tirei uma parte do pote', titulo: 'Descarte feito', diz: 'O que ficou no pote é o que vai comer. O descarte pode ir para uma receita, se estiver com cheiro bom e sem mofo.' },
  { id: 'boia', nome: 'Fiz o teste da água', titulo: 'Teste da água', campos: [['boiou', 'Uma colherada na água', ['Boiou', 'Afundou']]] },
  { id: 'mexi', nome: 'Mexi o levain', titulo: 'Levain mexido', diz: 'Mexer tira o gás, então o nível baixa na hora. Marque de novo no pote para não confundir com o pico.' },
  { id: 'pote', nome: 'Troquei ou lavei o pote', titulo: 'Pote trocado', diz: 'Pote limpo facilita ver o nível. Aproveite para marcar onde ele está agora.' },
  { id: 'usei', nome: 'Usei no pão', titulo: 'Usado no pão', diz: 'Confira se sobrou um pouco no pote e dê comida: é esse restinho que continua a história.' },
  { id: 'reserva', nome: 'Separei uma reserva', titulo: 'Reserva separada', diz: 'Boa ideia. Se acontecer algo com o pote principal, você recomeça daqui.' },
];
export const todosPassos = [...Object.values(PASSOS).flat(), ...PASSOS_LEVAIN];
export const acharPasso = id => todosPassos.find(p => p.id === id);

/** Cria o registro de um passo. `s` é a situação da fornada. */
export function eventoDoPasso(p, s, fornadaId, extra) {
  const d = { ...p.dados, ...extra.dados, passo: p.id }, base = { sujeito: fornadaId ? 'massa' : 'levain', ...(fornadaId && { fornadaId }), quando: extra.quando, precisao: extra.precisao, texto: extra.texto };
  if (p.id === 'movimento') { const n = s.movimentos + 1; return { ...base, tipo: 'movimento', titulo: `${n}º movimento da rodada ${s.rodadas + 1}`, dados: { ...d, numero: n } }; }
  if (p.id === 'rodada' || p.id === 'ultima') return { ...base, tipo: 'rodada', titulo: `Rodada ${s.rodadas + 1} de dobras concluída`, dados: { ...d, numero: s.rodadas + 1, ultima: p.id === 'ultima' } };
  if (p.para) return { ...base, tipo: 'etapa', titulo: p.titulo, dados: { ...d, para: p.para } };
  return { ...base, tipo: p.tipo || 'passo', titulo: p.titulo, dados: { ...d, ...(p.desde && { desde: p.desde }) } };
}
/** As respostas dos campos em uma frase, para o caderno. */
export const detalhes = d => {
  const l = (d.passo && acharPasso(d.passo)?.campos || []).flatMap(([k]) => { const v = d[k]; return v == null || v === '' || Array.isArray(v) && !v.length ? [] : [k === 'grau' ? `${num(v)} °C` : k === 'miolo' ? `${num(v)} °C por dentro` : k === 'dedo' ? `A marca ${v.toLowerCase()}` : k === 'cor' ? `Casca ${v.toLowerCase()}` : Array.isArray(v) ? v.join(', ').toLowerCase() : v]; });
  if (!l.length) return ''; const t = l.join(', '); return t[0].toUpperCase() + t.slice(1) + '.';
};

/** O que está acontecendo agora com este pão e ainda não terminou. */
export function emAndamento(e, f, agora) {
  const l = ativos(e, x => x.fornadaId === f.id && x.precisao !== 'dia'), s = fornada(e, f); if (s.concluida) return null;
  for (let i = l.length - 1; i >= 0; i--) {
    const x = l[i], p = x.dados.passo && acharPasso(x.dados.passo); if (!p?.dura) continue;
    if (p.ate ? s.i >= posEtapa(p.ate) : l.slice(i + 1).some(y => !['nota', 'foto', 'ficha'].includes(y.tipo))) continue;
    const min = (agora - data(x.quando)) / 6e4; if (min < -5 || min > 24 * 60) continue;
    return { evento: x, passo: p, min, tempo: min < 1 ? 'começou agora' : min < 5 ? 'há poucos minutos' : `há ${duracao(min)}`, fase: min < p.dura[0] ? 'antes' : min <= p.dura[1] ? 'durante' : 'depois', olhar: iso(somaMin(data(x.quando), p.dura[0])) };
  }
  return null;
}
const faixa = ([a, b]) => `de ${a} a ${b} minutos`;

/** Resposta do app a um registro. Devolve o texto e, se fizer sentido, um lembrete para a lista. */
export function devolutiva(e, x, agora) {
  const d = x.dados, p = d.passo && acharPasso(d.passo), f = x.fornadaId && e.fornadas.find(v => v.id === x.fornadaId), s = f && fornada(e, f), quente = e.perfil.temperatura >= 26;
  const daqui = (min, titulo, detalhe = '') => { const q = iso(somaMin(data(x.quando), min)); return q > iso(agora) ? { titulo, detalhe, quando: q } : null; };
  const r = (texto, lembrete) => ({ texto: x.sujeito === 'levain' ? noGenero(e.levain, texto) : texto, lembrete: x.precisao === 'dia' ? null : lembrete || null });
  if (x.tipo === 'alimentacao') return r(`Barriga cheia! ${lugarEm(e, x.quando)?.lugar === 'geladeira' ? 'Na geladeira ele cresce bem devagar, então pode passar horas sem mudar.' : quente ? 'Com a cozinha quente, ele pode reagir rápido. Marque o nível no pote e olhe mais vezes.' : 'Marque o nível no pote agora: é assim que dá para ver quanto ele cresceu.'}`);
  if (x.tipo === 'obs-levain') return r({ mesmo: `Ainda não subiu, e isso sozinho não é problema.${levain(e, agora)?.lugar?.lugar === 'geladeira' ? ' No frio tudo anda devagar.' : ' Continue olhando o nível e as bolhas.'}`, cresceu: 'Está subindo! Ele está ativo. O melhor momento para usar é perto do ponto mais alto, antes de baixar.', dobrou: 'Dobrou! É um ótimo sinal de força. Se for fazer pão, a hora boa é por agora.', baixou: 'Ele chegou ao ponto mais alto e já baixou. Isso quer dizer fome: quando puder, dê comida.' }[d.nivel] || (d.bolhas ? 'Bolhas são sinal de vida. Na próxima olhada, anote também o nível.' : 'Anotado. Com o nível do pote junto, eu consigo dizer mais.'));
  if (x.tipo === 'local') {
    const frio = d.lugar === 'geladeira';
    if (x.sujeito === 'levain') return r(frio ? 'No frio ele desacelera, mas não para: ainda pode crescer e baixar lá dentro.' : 'Agora ele vai acordando aos poucos. Espere voltar à temperatura da cozinha antes de tirar conclusões.');
    return r(frio ? s?.i >= 4 ? 'O frio segura a fermentação e dá mais sabor. Para o pão já modelado, é comum ficar de 8 a 12 horas.' : 'O frio deixa tudo mais lento. A massa ainda cresce um pouco até esfriar por dentro.' : s?.i >= 4 ? 'Se for assar em panela, o pão pode ir direto do frio para o forno quente. Fica até mais fácil de cortar.' : 'Ela demora para esquentar por dentro. Olhe a massa, não só o relógio.');
  }
  if (x.tipo === 'movimento') return r(d.numero >= 4 ? 'Quarto lado feito: a rodada fechou.' : `${4 - d.numero === 1 ? 'Falta 1 lado' : `Faltam ${4 - d.numero} lados`} para fechar a rodada.`);
  if (x.tipo === 'rodada') return d.ultima ? r('Dobras encerradas! Agora é com a fermentação. Espere a massa ficar mais alta, com bolhas e balançando.', daqui(60, 'Olhar a massa', 'Veja se cresceu, se tem bolhas e se balança.')) : r(`Rodada ${d.numero} feita. Deixe a massa descansar uns 30 minutos e sinta de novo: se ela já segura a forma, pode encerrar.`, daqui(30, 'Sentir a massa', 'Outra rodada ou encerrar as dobras.'));
  if (!p) return r(x.sujeito === 'levain' ? 'Anotado no histórico dele.' : 'Anotado no diário deste pão. Quando for comparar com o próximo, isso ajuda.');
  if (p.id === 'preaquecer') return r(`Forno esquentando${d.grau ? ` para ${num(d.grau)} °C` : ''}. ${d.com === 'Panela com tampa' ? 'Deixe a panela lá dentro desde já, para ela esquentar junto. ' : ''}Conte ${faixa(p.dura)}: muitos fornos avisam que estão prontos antes de aquecer de verdade.${s?.lugar === 'geladeira' ? ' O pão pode continuar na geladeira até a hora de assar.' : ''}`, daqui(p.dura[0], 'Ver se o forno está bem quente', 'Se estiver, é hora de cortar o pão e assar.'));
  if (p.id === 'no-forno') return r(d.com === 'Panela com tampa' ? 'Boa sorte, pãozinho! Deixe a tampa uns 20 minutos, sem abrir: o vapor ajuda o pão a crescer.' : 'Boa sorte, pãozinho! Evite abrir o forno nos primeiros 20 minutos, para não perder calor.', daqui(20, d.com === 'Panela com tampa' ? 'Tirar a tampa' : 'Olhar a cor do pão', d.com === 'Panela com tampa' ? 'Depois disso a casca ganha cor.' : ''));
  if (p.id === 'saiu') return r(`${{ Clara: 'Casca clara costuma pedir mais alguns minutos de forno na próxima vez. ', Dourada: 'Dourado, que beleza! ', 'Bem escura': 'Casca escura tem bastante sabor. Se passou do seu gosto, baixe um pouco o forno na próxima. ' }[d.cor] || 'Que momento bom! '}Agora o difícil: esperar cerca de uma hora e meia para cortar. O miolo ainda está firmando.`, daqui(90, 'Cortar e provar o pão', 'O miolo já deve ter firmado.'));
  if (p.id === 'dedo') return r({ 'Voltou na hora': 'Se a massa está fora da geladeira, voltar na hora costuma dizer que falta mais um pouco.', 'Voltou devagar': 'Voltar devagar é o sinal que a gente quer: está pronta para o forno.', 'Não voltou': 'Se não volta, ela pode ter passado do ponto. O melhor é assar logo.' }[d.dedo] || 'Se a marca volta devagar, está pronta. O teste funciona melhor com a massa fora da geladeira.', d.dedo === 'Voltou na hora' && daqui(20, 'Repetir o teste do dedo'));
  if (p.id === 'obs-massa') {
    const bons = (d.sinais || []).filter(v => /Bolhas|Bordas|Balança/.test(v)).length;
    if (d.nivel === 'Ainda não cresceu') return r('Paciência, ela está trabalhando por dentro. Cozinha mais fria pede mais tempo.', daqui(45, 'Olhar a massa'));
    if (bons >= 2 && d.nivel !== 'Cresceu um pouco') return r('Os sinais estão bons juntos. Parece perto da hora de modelar.');
    if (d.nivel === 'Dobrou') return r(`Dobrou!${quente ? ' Com a cozinha quente ela pode passar do ponto rápido, então vale modelar logo.' : ' Se também tem bolhas e balança, já pode modelar.'}`);
    return r('Está andando. Procure o conjunto: mais volume, bolhas, bordas arredondadas e aquele balanço de gelatina.', daqui(quente ? 30 : 45, 'Olhar a massa'));
  }
  if (p.id === 'modelei') return r('Lindo! Agora ela descansa já com a forma do pão. Na cozinha costuma levar de 1 a 4 horas; na geladeira, uma noite.', quente && daqui(60, 'Fazer o teste do dedo'));
  if (p.id === 'cortei') return r({ 'Aberto e leve': 'Miolo aberto e leve: a fermentação foi bem. Guarde os horários deste pão!', Fechado: 'Miolo fechado pode ser fermentação de menos ou de mais. Os horários e uma foto ajudam a descobrir.', 'Úmido ou grudento': 'Pode ter sido cortado ainda morno ou ter faltado um pouco de forno. Mude uma coisa só na próxima vez.', 'Buraco grande em cima': 'Costuma aparecer quando faltou fermentar. Na próxima, espere a massa crescer um pouco mais antes de modelar.' }[d.dentro] || 'Tire uma foto do miolo: é ela que mais conta como foi a fermentação.');
  if (p.id === 'provei') return r(`Mais um pão para a história!${{ 'Azedo demais': ' Para um sabor mais suave, tente usar o levain mais cedo, antes de ele baixar.', 'Faltou sal': ' Anote quanto sal usou para ajustar na próxima.', Suave: ' Se quiser mais acidez, uma noite na geladeira ajuda.' }[d.sabor] || ''}`);
  if (p.id === 'temp-massa' && d.grau) return r(d.grau >= 27 ? 'Massa quentinha fermenta depressa. Olhe com mais frequência.' : d.grau <= 22 ? 'Massa mais fresca vai devagar. Dê tempo a ela.' : 'Uma temperatura boa para acompanhar com calma.');
  if (p.id === 'mudei-forno') return r('Anotado. Se o resultado agradar, você já sabe repetir.');
  if (p.id === 'boia') return r({ Boiou: 'Boiou: tem bastante gás, bom sinal. Se ele também cresceu bem no pote, pode usar.', Afundou: 'Afundar não é reprovação: o teste erra às vezes. Confie mais no quanto ele cresceu no pote.' }[d.boiou] || 'O crescimento no pote conta mais do que este teste.');
  return r(p.diz + (p.dura ? ` Costuma levar ${faixa(p.dura)}.` : ''), p.dura && daqui(p.dura[0], { autolise: 'Juntar o levain à massa', descanso: 'Fazer a próxima rodada de dobras', 'pre-modelei': 'Modelar o pão', 'sem-tampa': 'Olhar a cor da casca' }[p.id] || p.titulo));
}
