# Servidor do Ateliê

Pequeno servidor na Cloudflare que o app usa para duas coisas: conversar com a IA sem expor a chave e avisar quando um timer termina com o celular bloqueado.

## Publicar pela Cloudflare

1. Workers & Pages, Create, importar este repositório do GitHub.
2. Nome do projeto: `atelie-tutor`. Diretório raiz: `servidor`. Comando de publicação: `npx wrangler deploy`.
3. Depois da primeira publicação, em Settings, Variables and Secrets, criar dois segredos (tipo Secret):
   - `ANTHROPIC_API_KEY`: a chave criada no Claude Console.
   - `SENHA`: uma senha longa, inventada por você. É a mesma que se digita no app, em Ajustes.
4. No app, em Mais > Ajustes > Agente e avisos, colocar o endereço `workers.dev` e a senha.

Nunca escreva a chave ou a senha em um arquivo deste repositório: ele é público.

## O que ele guarda

As chaves dos avisos, o endereço de aviso do aparelho, os horários dos timers abertos e contadores de uso. Perguntas e registros passam por ele e não ficam guardados. O limite é de 40 perguntas por dia (`PERGUNTAS_POR_DIA`, em `wrangler.jsonc`).
