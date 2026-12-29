# Campeonato e Megacopa — estado da adaptação

## Campeonato: entrada com equipes ampliadas

Na ROM USA, a inicialização da fase qualificatória chega a $85:B5B5.
A busca em $85:BD11 procura a equipe selecionada em um grupo do sorteio
nativo (quatro grupos de três participantes). Quando não encontra a equipe,
a instrução em $85:BD29 fica em laço infinito. Foi reproduzido com a
Austrália (ID de runtime $0068).

A correção de compatibilidade intercepta a chamada em $85:B61D. Para IDs
de equipes ampliadas (>= $48), a equipe selecionada substitui o primeiro
participante do grupo A em $7E:DC00 e o grupo corrente é ajustado em
$7E:165E. Para IDs nativos, a rotina original é chamada sem alterar esses
dados. É uma correção provisória do formato original, não a implantação
do Campeonato de 32 equipes. O helper fica em $85:FC60, com guardas de
assinatura da chamada e de espaço apagado.

Verificado em Snes9x/libretro com o projeto de 27/12/2026: Brasil e
Austrália avançaram às telas de preparação, anúncio e jogo em campo;
Peru avançou até a tela de competição. O término de uma competição inteira
não foi validado. O código de referência dos quatro potes foi validado
por sorteios repetidos, mas ainda não é chamado pela ROM.

## Megacopa: requisitos e tabelas

Formato aprovado: 54 equipes de grupos regulares, 53 rodadas em turno
único, 27 partidas por rodada, 1.431 pares distintos; sem returno, sem
equipes secretas, sem final adicional All Star. A ordem é sorteada ao
iniciar a competição; pontuação e desempates nativos preservados.

A tabela nativa em $8B:E944 contém 35 linhas de 36 bytes, cada par de
bytes representando os IDs de equipe (slot do projeto vezes dois).
$8B:EE30 contém oito permutações de 35 índices. Ambas foram decodificadas
e verificadas contra a ROM-base: todos os 630 pares distintos aparecem
uma vez no primeiro turno. O segundo turno reutiliza o calendário.

`deluxe-megacup-calendar.mjs` compila a versão ampliada no mesmo formato:
2.862 bytes de confrontos (53 x 54), 424 bytes de ordens (8 x 53). A
ordem das oito tabelas é determinística a partir da semente da compilação;
a escolha pelo RNG do jogo ainda não foi ligada ao runtime. Se for preciso
um sorteio novo de todos os índices, em vez de selecionar uma das oito
ordens, a rotina 65816 deverá embaralhar os índices no início do torneio.
Os IDs são derivados dos slots regulares atuais; não há suposição de que
todos os IDs secretos sejam contíguos ao fim da tabela.

Pendências de runtime, não alterações já aplicadas:

- $8B:95C5 inicializa 36 IDs em $7E:DC00, e $7E:DC24 contém a semente
  da ordem. Ampliar para 54 bytes sem realocar a semente corromperia
  essa área e os resultados que começam em $7E:DC26.
- $8B:967E usa a ordem de 35 rodadas e o tamanho de 36 bytes da linha.
  Os consumidores da tabela de confrontos incluem $8B:964A, $8B:9667,
  $8B:96D0, $8B:9720, $8B:9766 e $8B:99B1.
- Limites de 36 nas buscas, listas e áreas de resultados devem ser
  migrados junto com o mapeamento: há arrays em $7E:DD98 e $7E:DDBC,
  além de metadados próximos, que também não podem simplesmente crescer.
- $8B:9A2C incrementa o contador de rodada ($1652) e o limita pela
  constante nativa. Há comparações adicionais, apresentação das rodadas,
  turno/returno, avanço, classificação, senha e final a investigar.
- Equipes em slots não contíguos exigem um mapeamento ID de runtime para
  índice denso da classificação (ou armazenamento dimensionado pelo ID
  máximo), não indexação ingênua por slot.
- Validar as 53 rodadas e o encerramento sem All Star, inclusive
  retomada do progresso, antes de retirar o aviso de formato pendente.

O compilador e os testes de calendário constituem a preparação dos dados,
sem escrever nem ativar o calendário ampliado na ROM. A configuração
do projeto permanece no mesmo esquema; o Editor continua informando que
o novo formato está pendente. Nenhuma ROM é distribuída nesta etapa.
