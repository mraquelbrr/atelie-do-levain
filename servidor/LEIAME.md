# Servidor do Ateliê

Pequeno servidor na Cloudflare que o app usa para duas coisas: conversar com a IA e avisar quando um timer termina com o celular bloqueado. Funciona no plano gratuito, sem chave de IA e sem cartão. Quando a cota do dia acaba, o agente para de responder até o dia seguinte.

## Publicar pela Cloudflare

1. Workers & Pages, Create, importar este repositório do GitHub.
2. Nome do projeto: `atelie-do-levain`, o mesmo do `wrangler.jsonc`. Diretório raiz: `servidor`. Comando de publicação: `npx wrangler deploy`.
3. Depois da primeira publicação, em Settings, Variables and Secrets, criar o segredo `SENHA` (tipo Secret): uma senha longa, inventada por você. É a mesma que se digita no app.
4. No app, em Mais > Ajustes > Agente e avisos, colocar o endereço `workers.dev` e a senha.

Nunca escreva a senha em um arquivo deste repositório: ele é público.

## Trocar para a IA mais inteligente

O servidor tem duas versões do agente. A gratuita (`src/agente.js`) é a que funciona. A do Claude (`src/agente-claude.js`), que também procura vídeos na internet, está em espera porque é paga por uso.

Para ligar a do Claude: comprar crédito no Claude Console, criar uma chave lá e guardá-la na Cloudflare como o segredo `ANTHROPIC_API_KEY`. Depois, no app, desligar e ligar o agente em Ajustes. Para voltar à gratuita, apagar esse segredo e ligar o agente de novo.

## O que ele guarda

As chaves dos avisos, o endereço de aviso do aparelho, os horários dos timers abertos e contadores de uso. Perguntas e registros passam por ele e não ficam guardados.

## Vídeos e páginas

O agente só indica o que está em `src/guias.js`. Para incluir outro, confira a página e acrescente uma linha lá.
