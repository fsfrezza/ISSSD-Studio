# ISSSD Studio Deluxe — Telas R01 (Editor experimental)

Base: branch `feature/deluxe-modular-editor` do repositório
`fsfrezza/ISSSD-Studio`, commit `062399ed4f4e24e16149f4e2998c57ca4978f98f`.
Versão experimental na branch `feature/deluxe-screen-layouts-r01`, sem merge.

## Como executar no Windows

1. Extraia o ZIP em uma pasta nova, sem substituir seu Editor atual.
2. Abra o PowerShell nessa pasta (onde existe package.json).
3. Execute `npm run serve:deluxe`. Node.js precisa estar instalado; não há
   dependências npm novas.
4. Abra http://127.0.0.1:4174/ e carregue sua ROM Deluxe original USA.
5. Se desejar, abra uma cópia do seu .issdproj. Salve um novo projeto após editar.

## Telas integradas

- Menu principal (01): Original, Duas colunas, Lista vertical e Personalizada. Painel lateral, Cartões e Placar foram retirados como disposições redundantes; Composição clássica passa a ser Lista vertical. Os temas Clássico e Placar continuam disponíveis.
- Jogatina (02): Original, Lista vertical, Painel lateral (descrição ao lado), Três colunas e Personalizada. Grade e Abas com detalhe retiradas; rascunhos antigos são lidos como Lista vertical e Três colunas, respectivamente, sem perder cores ou tema.
- Número de jogadores (04): Original, Grade (3×2 ou 4×2), Lista vertical, Faixa horizontal e Personalizada. Duas colunas e Painel de seleção foram retirados; rascunhos antigos usam Grade. Contextos Liga Curta 1–6 e Torneio Curto 1–8 preservados.

Liga Curta e Torneio Curto permanecem opções de Jogatina, sem páginas próprias.
Campeonato e Megacopa serão tratados em etapa posterior. Rascunhos 03/11 de
projetos R01 antigos são preservados como dados inativos, sem prévia ou edição.

Cada tela tem temas Estádio, Transmissão, Arcade, Clássico e Placar, cores
personalizáveis, opção de herdar cores do menu, fonte/tamanho/sombra da prévia,
layout Personalizada, upload de imagem, ajuste de enquadramento, arraste de
textos, campos X/Y, tamanho e alinhamento. Os textos editáveis das telas 01
e 02 continuam vindo de seus campos já existentes no projeto.

O estado novo fica em changes.screenDesigns. O validador aceita os rascunhos
e não os envia ao gerador de ROM. Projetos antigos sem esse campo continuam
compatíveis, mas versões anteriores do Editor podem rejeitar o novo campo.

## Salvamento e geração da ROM

Salvar projeto grava o arquivo .issdproj sem exigir a compilação da ROM;
assim, rascunhos que ainda precisam de correção não são perdidos.
Gerar ROM continua validando todas as alterações. Se houver erro, o motivo
fica na barra superior. Se o download automático for bloqueado pelo
navegador, use o link Baixar exibido nessa mesma barra.

A seleção de equipes apresenta quatro composições que já existiam no
pipeline: Clássico, Otimizado, Misto (escudo + bandeira) e Bandeira superior
com escudos na grade. A combinação mista sem bandeira adicional equivale
a Otimizado e não é mais uma escolha redundante. O seletor sem alternativas
do Handicap foi ocultado; os modos Original/Otimizado de estádio e anúncio
foram preservados por corresponderem a patches reais.

## Limites desta versão

- Os novos desenhos são prévias funcionais do Editor (256 × 224), novas
  composições inspiradas nas propostas; não reproduzem cada mock pixel por pixel.
- A seleção Original de 01/02 reaproveita o renderizador existente e preserva
  cores nativas. Os campos de design se aplicam aos modelos alternativos.
- Original de 04 é uma representação esquemática, com título em português.
  A tradução nativa de número de jogadores ainda não foi implementada. O campo ROM antigo tem capacidade menor que
  a frase NUMERO DE JOGADORES: precisa de análise de fonte e espaço/relocação.
- A tela 05 mantém os recursos da branch atual, sem os novos minimalistas.
- Nenhum novo layout, arte importada, cor ou posição é gravado na ROM.
  Os recursos já implementados no gerador continuam como antes.
- Sem ROM-base nesta sessão, sem teste Mesen e sem validação de aplicação nativa.
- Chromium não estava funcional no ambiente: validação por Node e módulos,
  mas não foi possível testar o Editor completo visualmente no navegador.

## Testes

`node --test tests/deluxe-screen-designs.test.mjs`
Na entrega inicial, 4 testes novos passaram. A suíte `npm run test:deluxe` teve 84 sucessos,
88 saltos (incluindo testes dependentes de ROM) e 2 falhas, ambas reproduzidas
no commit base; referem-se aos mocks DOM dos testes de uniformes que não
implementam document.createTextNode. Nenhuma nova falha na suíte existente.

Não há ROM no pacote. Não substitua sua instalação de produção antes de testar.
