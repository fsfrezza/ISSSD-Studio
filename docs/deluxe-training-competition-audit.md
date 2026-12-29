# Treinos e compatibilidade das competições — auditoria de 28/12/2026

## Editor e transições

A aba Treinos possui dois designs independentes (modo e exercício), cada qual
com as opções Original, Otimizada, Lista vertical, Painel lateral e Personalizada.
A navegação e a confirmação permanecem nativas; os frames selecionados são
compostos pelo runtime de cenas compartilhado. Os textos e avisos são editáveis
na aba; as configurações são persistidas no projeto e no módulo `.issdtraining`.
O layout em duas colunas foi descartado porque o protótipo de sua rotina
direcional travava no emulador. A entrada do nome no Desafio, os recordes e
as telas internas posteriores permanecem nativos.

Validação em Snes9x/libretro, com a ROM-base USA e o projeto de 27/12/2026:
os layouts Lista vertical e Painel lateral avançam por modo, equipe, estádio,
exercício e menu pré-partida; os direcionais verticais selecionam o exercício.
A compilação simultânea de Opções, Regras, Cenários e Treinos exigiu reduzir
a margem de espaços apagados no atlas, preservando seus limites fixos e bancos
reservados. O teste integrado com o projeto confirmou a compilação em 4 MiB.
Isso não constitui uma verificação quadro a quadro de todas as transições do
jogo. Permanecem pendentes o efeito de chama clássico do título com as novas
composições e as combinações de layouts não implementadas no runtime.

## Competições: reprodução inicial

- Projeto com estrutura de 60 equipes, Austrália de índice 52 (ID nativo
  duplicado $0068), grupo regular de índice 2, posição 3.
- Campeonato: escolher um jogador, selecionar Austrália, confirmar. A rotina
  de seleção termina em $85:ADB0 e o fluxo alcança $85:B5B5; a imagem fica
  inteiramente preta e permanece assim após 450 quadros de espera.
- Controle: Brasil (índice 30, ID $003C), no mesmo percurso, alcança a
  rotina $85:C37C e produz a tela seguinte.
- Megacopa: a confirmação da Austrália passa por $8B:93DA e chega a
  $8B:9414. Confirmações posteriores avançam até as telas de preparação;
  não foi validado o calendário inteiro nem a classificação final.
- Teste apenas em memória; nenhum arquivo de ROM foi distribuído.

## Investigação a aprofundar antes das novas telas

A expansão de equipes em `src/core/deluxe-structure.mjs` remapeia dados
das equipes e as tabelas da seleção. A classificação de equipes do Campeonato
em $85:BB55 ainda consulta conjuntos e limites nativos (entre eles
$81:DA69 e $8B:F7B5/$8B:F7C1). A inicialização em $85:C001 usa o resultado
para consultar tabelas nativas de competição. Há também referências de
composição de grupos/partidas em $85:B5CA e rotinas seguintes. Essas são
pistas para rastrear o travamento, não uma prova da instrução exata que falha.

Não basta remover o limite na seleção: a classificação, o sorteio, o
calendário, o avanço, o armazenamento do progresso e a apresentação de
resultados devem usar os mesmos IDs. Primeiro instrumentar as rotinas e
validar equipes nativas/expandidas de todos os grupos, inclusive o secreto
quando desbloqueado. Em seguida estudar capacidade de tabelas e RAM para
formatos configuráveis (mata-mata, grupos com mata-mata ou liga em turno
único/turno e returno). Nenhum formato novo foi implementado nesta revisão.
