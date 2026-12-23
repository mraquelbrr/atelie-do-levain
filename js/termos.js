// Explicações curtas. `busca` serve para a assistente reconhecer a pergunta.
export const TERMOS = {
  rodada: { nome: 'Dobra e rodada de dobras', busca: /rodada|dobra|movimento/, texto: 'Uma dobra é um movimento só: você puxa um lado da massa e dobra sobre ela. Uma rodada corresponde a quatro movimentos, um de cada lado da massa.' },
  hidratacao: { nome: 'Hidratação', busca: /hidrat/, texto: 'É o peso da água comparado com o peso da farinha. Quanto maior, mais mole a massa.' },
  proporcao: { nome: 'Proporção da alimentação', busca: /propor|\d\s*:\s*\d\s*:\s*\d/, texto: 'Os números são pesos, na ordem levain, farinha e água. Em 1:5:5, cada parte de levain recebe cinco de farinha e cinco de água.' },
  padeiro: { nome: 'Porcentagem do padeiro', busca: /porcentagem|padeiro/, texto: 'Compara cada ingrediente com o peso da farinha, que sempre vale 100%. Com 400 g de farinha, 8 g de sal são 2%.' },
  pico: { nome: 'Pico', busca: /\bpico\b/, texto: 'É o ponto mais alto que o levain atinge depois de comer, antes de começar a baixar. O tempo até lá muda com a temperatura, a farinha e a proporção.' },
  conversao: { nome: 'Conversão do levain', busca: /convers|solido|liquido/, texto: 'É mudar a consistência do levain. O sólido leva menos água; o líquido, farinha e água em pesos iguais ou próximos.' },
  fermentacao: { nome: 'Fermentações do pão', busca: /fermenta/, texto: 'A primeira acontece com a massa inteira, antes de modelar. A segunda acontece com o pão já no formato final.' },
  descarte: { nome: 'Descarte', busca: /descarte|sobra/, texto: 'É a parte do levain que sai do pote antes de alimentar, para a quantidade não crescer sem parar.' },
  levain: { nome: 'Levain', busca: /levain|fermento natural/, texto: 'É o fermento natural: farinha e água com leveduras e bactérias vivas, mantidas com novas alimentações.' },
};
