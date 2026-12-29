# Telas internas das competições — inventário de referência

A Copa do Mundo e a Liga Mundial reutilizam as telas de jogo existentes.
As abas de composição do Editor continuam restritas aos potes da Copa e
ao formato (turno único / turno e returno) da Liga. Não há nova tela de
sorteio, composição ou calendário antes da competição.

## Inventário observado em Snes9x

As referências abaixo são estados do despachante de telas ($153A:$1538),
não necessariamente os endereços de entrada de um futuro renderer.

| Estado | Tela | Dados e controles a preservar |
|---|---|---|
| 8B:953C | Apresentação da fase (ambas) | Competição/fase/rodada corrente, avanço e animação |
| 85:C37C | Copa: tabela de confrontos e classificação do grupo (duas visualizações) | Quatro equipes, matriz de confrontos, classificação, vitórias/derrotas/empates/pontos, próximo jogo, equipe controlada, alternância nativa |
| 85:D337 | Copa: chaveamento eliminatório | 16/8/4/2 equipes, emparelhamento, conectores, classificados, paginação e seleção |
| 8B:9414 | Liga: jogos da rodada | Rodada dinâmica, equipes e bandeiras, confronto do jogador, navegação por página (três confrontos no original) |
| 8B:9496 | Liga: resultados da rodada | Placares reais, equipes, indicação do jogador, paginação |
| 8B:94EE | Liga: classificação | Posição nativa, equipes, vitórias/derrotas, distinção do jogador, paginação e classificação final |
| 8A:F275 | Senha (ambas) | Token nativo completo, confirmação e continuação; 8A:F260 é estado associado |
| 8B:C4E4 | Celebração da Copa | Campeão, animação e navegação existentes |
| 8B:C201 | Mensagem de eliminação (a mapear visualmente) | Resultado e saída |
| 8B:C8C0 | Menu pós-final da Copa | Tabela do torneio e saída |

A seleção de equipe e a pré-partida (A4:BE46) já possuem áreas de edição.
A pré-partida de eliminatórias inclui a opção adicional **RANKINGS**.
O layout personalizado comum não deve ser simplesmente forçado nessa
variante: é necessário manter a 11ª opção, sua ação nativa e o cursor.
Os estados 85:B31D, 85:B8AE e as telas de fade são transições, não
novos itens de edição.

## Pendências encontradas nas capturas

- A tabela da Copa mostra o cabeçalho inglês **PRELIMINARY ROUND A
  GROUP** mesmo quando o índice interno corresponde ao grupo H. O
  título e a letra devem refletir a fase principal e o grupo efetivo;
  os resultados da classificação não devem ser recalculados pelo renderer.
- Na matriz de confrontos, conferir a correspondência das bandeiras do
  cabeçalho aos IDs e a apresentação de **PRÓX. JOGO**. Há capturas em que
  o par mostrado não permite identificar claramente o próximo confronto.
  A correção deve consumir os IDs reais, não uma lista fixa de equipes.
- As eliminatórias ainda apresentam o menu antigo de pré-partida.
- As apresentações e tabelas ainda têm a aparência e alguns rótulos
  nativos em inglês. Nenhuma opção de desenho nova está instalada nelas.
- Validar navegação, transições sem frames antigos, senha intermediária,
  vitória/derrota e encerramento em ambos os formatos da Liga. O fluxo
  de competição já é funcional no diagnóstico acelerado, mas a
  fidelidade visual ainda não é aprovada.

## Ordem recomendada para implantação

1. Tabela da Copa: corrigir dados exibidos, depois criar opções de aparência
   para as duas visualizações da mesma tela, sem duplicar o Editor.
2. Jogos / resultados / classificação da Liga: editor com estilos e cores,
   aproveitando componentes comuns, sem fixar o número de equipes.
3. Chaveamento: 16→8→4→2 e navegação nativa; incluir a pré-partida de
   eliminatórias no editor existente.
4. Introduções, senha e encerramentos: manter animações e token original.
5. Integrar as opções no fluxo de projeto, importação/exportação modular
   e geração de ROM. Para cada layout, usar a mesma composição na prévia
   e no runtime, respeitar as paletas/tiles do SNES e validar transições.

## Capturas locais

O utilitário `scripts/diagnostics/competition_screen_probe.py` recebe bytes
da compilação normal pelo stdin. Salva apenas PNGs e um manifesto JSON
no diretório indicado. Não modifica a ROM-base nem o projeto; não salva
uma ROM de saída. Requer Snes9x libretro, Python 3 e Node.js, sem pacotes
Python adicionais. Use a ROM-base e o projeto locais que já possui.

Exemplo (Bash; substitua os caminhos pelos locais):

```sh
node scripts/diagnostics/championship-build.mjs BASE.sfc PROJETO.issdproj |
  python scripts/diagnostics/competition_screen_probe.py \
    --core /caminho/snes9x_libretro.so --mode cup --output /tmp/cup-frames
node scripts/diagnostics/megacup-build.mjs BASE.sfc PROJETO.issdproj /tmp/calendar.json single-round |
  python scripts/diagnostics/competition_screen_probe.py \
    --core /caminho/snes9x_libretro.so --mode league-final \
    --calendar /tmp/calendar.json --output /tmp/league-frames
```

Também existem os modos `cup-defeat` e `league` (primeira rodada).
O diagnóstico foi desenhado para a navegação do projeto de referência,
não para uma disposição arbitrária do menu principal. As partidas são
aceleradas e têm resultados controlados; o salto de rodadas só afeta
a WRAM da sessão de teste. A classificação da Liga é comparada com
os resultados esperados. Os arquivos de captura não fazem parte do
repositório.

## Correção da tabela de grupos

O fluxo de geração normal da Copa configurada agora chama um ajuste de
BG3 imediatamente após a tarefa nativa de cabeçalho em $85:C33B. A
composição usa as letras já carregadas pela tela: COPA DO MUNDO e GRUPO
A–H (valor de $165E), sem substituir os dados de partidas ou a
classificação. O cabeçalho não é aplicado em fases diferentes da fase
de grupos. O gráfico decorativo superior e as colunas nativas permanecem
para a próxima etapa visual.

Os dois objetos de bandeira de PRÓX. JOGO em $85:C6A4 e $85:C6CA
recebiam o índice absoluto da equipe na lista de 32; agora recebem o
índice local no grupo de quatro. Assim reutilizam as mesmas bandeiras já
carregadas na tabela. Não há alterações de identidade, sorteio ou
resultado.

A validação executou o cabeçalho para os oito grupos, verificou todos os
32 índices de bandeira em ambos os objetos e a preservação dos
registradores e do tilemap fora do cabeçalho. A captura no emulador
confirmou o grupo H e o próximo adversário nas três rodadas, tanto
na matriz de confrontos quanto na classificação após cada rodada.
A nova composição ainda não inclui estilos personalizáveis ou uma
nova prévia no Editor. A revisão do chaveamento e das telas da Liga
continua na etapa seguinte.

## Estilos da fase de grupos

Nesta etapa, a entrada **Copa · fase de grupos** no Editor ganhou três
opções: Original corrigida, Painéis com textura e Painéis limpos. Os
dois últimos usam um título centralizado, preservam a geometria da
matriz/classificação e permitem escolher tema ou seis cores (inclusive
herdadas do menu principal). O projeto mantém as escolhas em
`changes.cupGroupVisual`, com importação/exportação `.issdcupgroup`
independente dos potes e do formato da Liga. Projetos antigos continuam
com Original corrigida.

Na compilação, a rotina de cabeçalho reaproveita a fonte nativa e
atualiza as duas cópias da paleta de BG, sinalizando o DMA de paleta
nativo. As paletas OBJ, incluindo bandeiras, nomes das equipes e
marcadores, não são editadas. O modo limpo neutraliza a textura
decorativa, sem criar telas ou estados de jogo novos. A prévia é
interativa em 256 × 224, utiliza recursos da ROM aberta e simula os
resultados; não é uma captura pixel a pixel da ROM. Fonte alternativa,
imagem de fundo importada e deslocamento livre dos componentes ainda
não são opções implementadas.

Validação com o projeto de referência: ambos os temas compilam e
aparecem no emulador; matriz e classificação mantêm bandeiras e
adversários. O tema limpo percorreu três partidas de grupos, oitavas,
quartas, semifinal e final por diagnóstico acelerado, alcançando o menu
posterior à final. Essa execução não verifica todos os frames
intermediários de transição nem todos os casos de desempate. Testes
automatizados também cobrem os registradores, limites do tilemap,
paletas OBJ preservadas e importação independente. Três falhas da suíte
geral foram reproduzidas na árvore anterior: dois testes de restauração
de menus e um teste de UI com DOM simulado.

## Estilos das tabelas da Liga Mundial

A área **Liga · tabelas** contém uma prévia única alternável entre jogos
da rodada, resultados e classificação. Os três modos compartilham o
estilo Original (ROM), Painéis com textura ou Painéis limpos e as
opções de tema/cores de fundo, painéis, bordas, textos de BG e sombra.
A escolha fica em `changes.leagueVisual` e pode ser importada/exportada
como `.issdleaguetable`, sem mudar o formato, os times ou outras áreas.
Sem configuração visual, a apresentação original continua selecionada.

Os estilos novos substituem o cabeçalho em inglês com a fonte nativa e
exibem RODADA atual/total, calculada pelo mesmo calendário que o runtime
utiliza. Os resultados e a classificação usam a rodada concluída, não a
próxima. Mantêm-se os três jogos ou seis equipes por página, a navegação
nativa e as bandeiras/sprites originais. As rotinas de fade da Liga
usam o endereço de retorno do chamador: os hooks preservam esse endereço
com um salto longo, e enfileiram a atualização dos cabeçalhos de BG
para o VBlank nativo. A área de competição não recebe telas novas.

Em calendários a partir de 100 rodadas, a formatação nativa de vitórias
e derrotas passa a três dígitos, independentemente do estilo escolhido,
preservando a posição de classificação em dois dígitos e todos os dados de jogo.
Foi observado o truncamento de 106 vitórias para 6 no teste anterior à
correção; após ela, 106 aparece integralmente.

Testado no projeto de referência com 54 equipes: primeira rodada
(jogos, resultados, classificação, mudança de página); última rodada
53/53 com Painéis limpos e 106/106 com Painéis com textura, classificação
comparada aos registros internos e saída da Liga. Os saltos de rodadas
e a aceleração das partidas são exclusivamente de diagnóstico. Os
testes de integração também verificam a capacidade da ROM para o
máximo de 60 equipes e 118 rodadas. Exemplo reproduzível:

```sh
ISSSD_LEAGUE_STYLE=textured node scripts/diagnostics/megacup-build.mjs BASE.sfc PROJETO.issdproj /tmp/calendar.json double-round |
  python scripts/diagnostics/competition_screen_probe.py --mode league-final \
    --core /caminho/snes9x_libretro.so --calendar /tmp/calendar.json --output /tmp/league-final
```

A prévia usa dados simulados e bandeiras do projeto, não é uma captura
pixel a pixel. A fonte dos nomes e os elementos OBJ não são
personalizados pelos novos campos; fontes alternativas, importação de
imagem e geometria livre estão pendentes. A verificação amostral não
constitui análise de todos os frames de transição.
