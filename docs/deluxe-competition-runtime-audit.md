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

## Classificação ampliada: rotina 65816 isolada

A inspeção das rotinas $8B:9B06 e $8B:9B12 mostrou que os registros
nativos guardam vitórias no byte alto e derrotas no baixo; ambas as
contagens são de 6 bits no cálculo de classificação ($8B:9F19).
Quando o placar é igual, a rotina de decisão nativa em $85:DAD6 também
consulta as flags de resultado e os pênaltis. Não se deve inventar um
sistema de três pontos, empate e saldo de gols para esse modo.

O novo `deluxe-megacup-standings.mjs` emite uma rotina 65816 de
classificação de 54 participantes; a tabela de IDs pode incluir qualquer
slot regular de 0 a 59. Mantém o mesmo valor de posição para registros
iguais, conforme $8B:9F83, e dá prioridade visual ao jogador em caso de
igualdade, conforme $8B:9F19. Para demais registros iguais, usa ID de slot
ascendente como desempate visual determinístico; a ordem exata do
ordenador de objetos original em empates não foi reproduzida, mas a
posição numérica permanece igual.

Layout candidato restrito à área de competição já utilizada:

| Endereço WRAM | Final inclusivo | Uso |
| --- | --- | --- |
| $7E:DC26 | $7E:DC9D | 60 registros de duas contagens, incluindo espaços não utilizados por equipes secretas |
| $7E:DCA0 | $7E:DCDB | 60 posições de um byte |
| $7E:DCDC | $7E:DCEB | memória temporária exclusiva do classificador |
| $7E:DD08 | $7E:DD3D | 54 IDs classificados, um byte por equipe |
| $7E:DD50 | $7E:DD85 | pênaltis das 27 partidas da rodada |
| $7E:DD98 | $7E:DDCD | placares das 27 partidas da rodada |

A memória de metadados $7E:DD00, $7E:DD02, $7E:DD04, $7E:DD06,
$7E:DD07 e $7E:DDE0 fica fora dos novos arrays. O reset original
$80:89E6 zera $7E:DC26–$7E:DCFC, portanto também os registros ampliados.
A tabela compacta não deve coexistir com os escritores de palavras
originais $8B:9F19 e $8B:9F83; é necessário substituir ambos e migrar
a inicialização e as rotas de retomada. O layout ainda precisa de
validação de vida útil durante partidas, senha, transições e outros
modos antes de ser usado no jogo.

Foram identificados e preparados leitores 65816 para $8B:95DF,
$8B:A1CE, $8B:9E3C e $8B:9ED7, com preservação dos registradores e
semântica N/Z da carga original. Os consumidores de pênaltis em
$8B:9871 e $8B:9AA7 precisam apontar à nova área; os bytes esperados
das seis chamadas foram confirmados na ROM USA. A função de plano
retorna os patches, sem escrevê-los ou ligá-los à exportação.

Validação:
- Teste em Snes9x/libretro da rotina emitida, em execução isolada
  de CPU 65816. Para 54 IDs não contíguos, em rodada 53, o classificador
  retornou os 54 IDs na ordem esperada e as posições corretas.
- Teste automatizado das 53 rodadas com os incrementadores **originais**
  de vitórias/derrotas ($8B:9B06/$8B:9B12) e o novo classificador,
  executados no harness de opcodes. Cada equipe terminou com exatamente
  53 resultados, 1.431 vitórias e 1.431 derrotas no conjunto; nenhuma
  equipe secreta recebeu resultados.
- Teste de proteção de metadados, posições empatadas, IDs ampliados,
  chamadas de leitura e assinaturas da ROM.
- Nenhuma mudança foi ativada no fluxo do jogo ou no projeto salvo.

Próximos pontos de integração: trocar os consumidores do calendário e o
limite da rodada; adaptar as seis páginas nativas de seis equipes para
nove páginas, inclusive os indicadores/posições e as tabelas de offsets
em $81:F0E3 e $8B:F137. O contador de rodadas e o estado de conclusão
consomem comparações distintas (por exemplo $8B:9A32, $8B:9CF8,
$8B:9DBA e $8B:A29D), que devem ser alteradas conjuntamente. A etapa
de final especial e o segundo turno passam pelos estados em $8B:A1CA,
$8B:A1DA e $8B:A27D. As rotinas de senha e retomada em $83:F7A6 e
seguintes precisam ser analisadas separadamente: o formato nativo não
deve ser assumido capaz de representar os 54 registros ampliados.

## Retificação: formato independente da quantidade de equipes

54 equipes é a configuração do projeto atual, não uma restrição da
Megacopa. A aba **Megacopa** contém duas opções: **TURNO ÚNICO** e
**TURNO E RETURNO**. A quantidade de equipes é derivada dos grupos
regulares do projeto, excluindo o grupo secreto, sem gravar um número
fixo de equipes/rodadas no projeto. Projetos anteriores com
`megaCup.format: "single-round"` continuam compatíveis; a nova opção
é `"double-round"`. Na ausência do campo, o padrão apresentado é
turno e returno (formato original). O módulo independente
`.issdmegacopa` transporta apenas a configuração, sem exigir a
mesma estrutura de equipes.

Para N participantes, o calendário tem N−1 rodadas por turno,
N/2 confrontos por rodada e N(N−1)/2 confrontos por turno. O returno
consulta novamente os mesmos pares, invertendo seus mandos. O compilador
binário mantém uma tabela de um turno, evitando duplicar a área na ROM.
O tamanho das tabelas, a última rodada, os limites de varredura e
paginação devem ser derivados de N e do número de turnos na integração.
Foram testados os algoritmos com 36, 42, 48, 54 e 60 participantes
regulares (60 é capacidade do código, não uma nova estrutura de
equipes habilitada no Editor).

A classificação 65816 também passou a usar N fornecido pelo
compilador, com espaço para até 60 IDs e contagens de sete bits
(máximo de 118 jogos por equipe para N=60 em dois turnos). O formato
de registros segue vitórias/derrotas nativos; o limite de seis bits
anterior não basta para dois turnos. Os buffers compactos de IDs,
placares e pênaltis agora têm capacidade de 60 bytes cada: os fins
inclusivos são $7E:DD43, $7E:DD8B e $7E:DDD3 respectivamente;
não atingem os metadados fixos. O runtime ainda está em preparação,
não foi ativado pela mudança de configuração no Editor.

## Integração experimental dos consumidores nativos

O módulo interno `deluxe-megacup-prototype.mjs` permite testar a
integração em memória, após a compilação normal do projeto. Ele não é
chamado por Gerar ROM. Reserva espaço em banco expandido sem sobrescrever
assets, verifica assinaturas e conflitos e aplica 31 patches. Os seis
leitores de adversários/pares passaram a consultar o calendário gerado;
o returno reutiliza a mesma tabela, invertendo os mandos dos confrontos.
Os limites das varreduras, os offsets e as tabelas de páginas, o
classificador e três comparações de rodadas passaram a depender da
quantidade de equipes/turnos. Correção da anotação acima: a leitura de
$F137 em $8B:96ED usa DB=$81.

Validação: o harness executou as rotinas 65816 de consulta em ambos os
formatos (36, 42, 48, 54 e 60 equipes, oito ordens de calendário).
Com o projeto real de 54 equipes, o protótipo chegou à tela de confrontos
e à pré-partida no Snes9x com Brasil e Austrália, e os adversários
observados coincidiram com os previstos para a rodada inicial. A
Austrália também chegou ao campo. Ainda não está confirmada a passagem
de uma partida jogada para a rodada seguinte, nem a navegação por todas
as páginas da classificação. A conclusão sem All Star, a retomada por
senha, a restrição das equipes elegíveis e a transição ao returno no
jogo ainda exigem validação/integração. Não ativar o protótipo no fluxo
normal antes desses testes.

## Ferramentas de diagnóstico (sem alterações na ROM final)

`scripts/diagnostics/megacup-build.mjs` compila o projeto e o protótipo
somente em memória, emite a ROM por stdout e os metadados do calendário
em JSON (inclui SHA-256 da ROM). `megacup_probe.py` recebe esse fluxo,
abre o core Snes9x/libretro local e verifica o hash. Não cria uma ROM
nem modifica o projeto. Os atalhos alteram somente a WRAM da sessão de
teste; são independentes do Editor.

Exemplo reproduzível (bash, paths de exemplo; as ações de menu abaixo
foram verificadas com o projeto de 27/12/2026):

```bash
set -o pipefail
node scripts/diagnostics/megacup-build.mjs "$BASE" "$PROJETO"   /tmp/megacup-calendar.json single-round |
python scripts/diagnostics/megacup_probe.py --core "$SNES9X_LIBRETRO"   --calendar /tmp/megacup-calendar.json   100 start:160 start:180 down:20 down:20 a:180 down:20 down:20   a:180 a:180 a:220 jump:53 a:220 assert-fixture
```

Ações:
- Número: avançar frames; `a:220`, `y:220` etc.: pressionar botão e
  esperar a quantidade indicada de frames.
- `jump:N`: saltar à rodada N (numeração humana, começando em 1) após
  entrar na tela inicial de confrontos. Preenche os registros de
  vitórias/derrotas de **todos** os confrontos anteriores por simulação
  determinística, excluindo equipes não participantes. Não altera seed,
  ID do jogador ou outras áreas de metadados. O contador e os IDs são
  validados antes da escrita. A tela já desenhada não é reconstruída
  pelo salto; confirme para o jogo consultar o novo adversário.
- `assert-fixture`: compara os dois IDs selecionados na pré-partida
  com o par esperado. Não prova a orientação do mando (o teste aceita
  ambos os lados), nem a passagem real entre rodadas.
- `checkpoint:NOME` / `restore:NOME`: serializa e restaura o estado do
  emulador em memória, sem criar arquivos de save. Permite explorar
  várias rodadas a partir da mesma tela inicial.
- `shorten`: apenas durante gameplay com tempo efetivamente decrescente,
  acelera o relógio até um segundo restante, deixando o jogo processar
  seus próprios eventos. Recusa escrever antes do pontapé inicial ou
  quando o relógio está parado. Não força placar ou apito.

Resultados obtidos em Snes9x, projeto de 54 equipes:
- Turno único: salto à rodada 53 com 1.404 partidas simuladas anteriores;
  pré-partida confirmou Brasil (ID 60) contra ID 96, conforme ordem 7.
- Turno e returno: salto à rodada 54 com 1.431 partidas simuladas;
  pré-partida confirmou Brasil contra ID 90, conforme ordem 7.
- Turno e returno: restauração real do checkpoint inicial e salto à
  rodada 106 com 2.835 partidas simuladas; pré-partida confirmou Brasil
  contra ID 96.
- Atalho de relógio: no segundo cenário, após início do jogo, cronômetro
  confirmado em contagem normal e reduzido a 00:01, atingindo 00:00
  naturalmente. Ainda não houve confirmação de apito, intervalo, fim
  da partida ou processamento de resultado. A tentativa de encurtar
  uma partida sem início foi corretamente bloqueada.
- Testes unitários Python verificam histórico em 36–60 participantes e
  ambos os turnos (inclusive 118 rodadas), guardas de tela, limites e
  endereços de escrita.

O salto simula histórico; não substitui teste da execução nativa das
rodadas anteriores. Próximos diagnósticos: confirmar apito/intervalo,
fim de partida e observar a
passagem real de uma rodada para a seguinte, classificação e último jogo.

## Integração experimental no Editor — Megacopa

A regra de interface é explícita: nenhuma tela intermediária nova na ROM
para Campeonato ou Megacopa. O Campeonato sorteará os grupos internamente
ao selecionar a equipe, sem tela de sorteio. As telas nativas existentes
serão editáveis pelo Editor. A aba Campeonato no Editor só define potes;
a aba Megacopa define o formato, não representa uma tela adicional no jogo.

O fluxo normal de geração passa a aplicar a Megacopa quando o projeto
contém uma escolha explícita em `megaCup`. Projetos sem esse campo mantêm
o comportamento anterior. A geração é experimental, 4 MB, com proteção
de assinaturas e reserva em banco livre; bancos F0–F3 são evitados por
compatibilidade com mapeamentos de SRAM no ZSNES. Não foi criado arquivo
de ROM para distribuição. O Campeonato de 32 equipes continua pendente
de implementação na ROM.

Correções verificadas:
- O relógio exibido ($16D2) e o relógio autoritativo ($16D0) são distintos.
  O diagnóstico reduz os dois durante o jogo, aguarda o apito nativo,
  executa ambos os tempos e, se necessário para evitar prorrogação no
  teste, simula um placar não empatado. Nenhum atalho é incluído na ROM.
- Na rodada 54 do formato duplo, o processamento nativo ($8B:9984)
  registrou os resultados e avançou para a rodada 55. Na rodada 53,
  avançou para a 54 (returno), preservando o estado de competição.
- Nos limites finais 53 (único) e 106 (duplo), os 27 confrontos da última
  rodada foram processados e todos os 54 registros avançaram exatamente
  um resultado. A classificação coincidiu com a referência, e as nove
  páginas ficaram navegáveis com limite correto. Os testes não são
  substitutos de uma competição inteira jogada normalmente.
- O dispatcher em $8B:A29D agora compara o total de rodadas compilado e
  salta para a saída nativa $8B:A2A8, sem rota All Star. Verificou-se o
  encerramento inclusive com Brasil na liderança e retorno à apresentação
  inicial. Nenhuma tela intermediária foi adicionada.
- A confirmação compartilhada $85:AD5B valida os IDs do calendário quando
  o modo é Megacopa. No emulador, uma tentativa com ID 108 (secreto no
  projeto) foi bloqueada e a confirmação regular ID 60 funcionou. A
  validação não reorganiza o catálogo visual; a equipe inelegível não
  pode ser confirmada.

### Salvamento e retomada

A senha original tem campo de rodada de seis bits e uma tabela limitada
de registros em $81:B2E4. Ela não representa 106 rodadas nem os dados
completos de 54 equipes. A extensão experimental utiliza SRAM
$70:1100–11D3, separada da senha nativa e dos buffers gráficos. A senha
exibida serve de identificador do estado salvo no próprio cartucho.
O formato não é uma senha portátil para outra ROM/cartucho/emulador
sem seu arquivo SRAM: um código nativo sem snapshot não pode recuperar
a Megacopa ampliada. As senhas dos outros modos continuam usando o
decodificador original. Para o modo ampliado, a bateria existente é
habilitada automaticamente na geração se não selecionada; o projeto
salvo não sofre alterações nas preferências.

O snapshot contém os 60 registros alocados, metadados da competição,
identificador do calendário, verificação de integridade e o token
completo da senha. O teste real pelo fluxo normal do Editor compilou o
projeto de 54 equipes em turno/returno, concluiu a rodada 53, chegou à
tela nativa de senha, reiniciou o core e retomou pelo menu SENHA + START.
Os 60 registros (inclusive espaços de equipes inelegíveis), seed,
jogador, rodada e o próximo adversário foram comparados com sucesso.

### Limites atuais

Os testes de jogo usaram Snes9x e o projeto de 54 equipes, com histórico
simulado para chegar aos pontos críticos; as quantidades 36–60 e ambos
os formatos foram exercitadas pelas rotinas 65816 e testes binários.
Ainda é preciso validar em jogo outros tamanhos de elenco e outros
emuladores, além das transições visuais internas. A orientação do mando
é invertida na tabela de pares do returno, porém a disposição visual
da equipe controlada segue o comportamento nativo e não foi validada
como mando alternado. O sorteio escolhe entre oito ordens compiladas
como no mecanismo nativo, em vez de uma nova permutação arbitrária a
cada início. Não há senha portátil ampliada nesta versão.

## Campeonato 32 — sorteio e calendário isolados

A fase nativa de grupos posterior às qualificatórias já aceita quatro
participantes (tamanho 4 no índice 2 da tabela $8B:F81E, carregado por
$85:C001). Entretanto, $8B:F856 e $8B:F862 têm apenas seis entradas, de
stride 6, para os IDs de equipes em $7E:DC00–DC23. O oitavo grupo nesse
layout invadiria os registros em $7E:DC24. $85:C1AA também limita a
busca a 36 bytes; $85:BA02 e $85:BD11 assumem o stride nativo, e
$85:C1C4 calcula o endereço dos registros a partir de DC24.
Não é seguro trocar apenas o número de grupos ou a tabela de sorteio.

`deluxe-championship-draw.mjs` compila os IDs estáveis dos quatro potes
em IDs de runtime (slot vezes dois), e emite uma rotina 65816 relocável
com A=semente de 16 bits e X=equipe escolhida. O sorteio Fisher–Yates
independente por pote escreve 32 IDs (palavras, em oito grupos de
quatro), a semente final e o índice de grupo do jogador. A seleção fora
dos potes é detectada sem substituir equipe; a rotina retorna FFFF
nesse campo, preservando o sorteio anterior e os registradores/flags.
O PRNG interno é um LCG de 16 bits com rejeição de valores fora da
faixa divisível. Ainda falta alimentar a semente pelo RNG nativo no
ponto de entrada. A área de trabalho é parametrizada e **não está
reservada nem instalada na ROM**. O teste de execução usa uma área
temporária em memória emulada, não um endereço aprovado para produção.

As funções de referência também geram 3 rodadas com 16 confrontos cada
(48 partidas), recebem os oito grupos *já ordenados pelo classificador
nativo*, e produzem oitavas, quartas, semifinal e final (15 jogos).
Não há nova regra de desempate. O chaveamento candidato cruza A1/B2,
B1/A2 e pares equivalentes, colocando classificados do mesmo grupo em
metades opostas; ainda precisa ser comparado ao encadeamento nativo.
A decisão de vencedores permanece responsabilidade do jogo.

Validação: 128 sementes x 32 seleções em execução de opcodes,
incluindo limites, preservação de estado, elegibilidade e unicidade;
calendário completo e avanço eliminatório em referência JS. Inclui
teste opcional com os potes aprovados do projeto de 27/12/2026.
A aba e o esquema do projeto seguem inalterados. Nenhuma tela adicional
é necessária. O Editor deve continuar indicando Campeonato pendente
até a migração dos acessos a grupos/classificação, qualificatórias,
transição para oitavas, encerramento e salvamento/retomada (senha).

## Copa do Mundo (antigo Campeonato) — protótipo completo em emulador

Sem novas telas: a entrada nativa inicia diretamente a fase principal em
$85:B5B5, usa o RNG $85:83F3, chama o sorteio e a ordenação nativa
$85:BD11. É importante iniciar também o estado de competição $1640 em 2
(e não somente o modo $1648=5): assim o dispatcher $85:B348 usa B47B,
B4A8 e B4CF para processar as três rodadas completas. Não volta à
qualificatória após o segundo jogo.

O formato compacto de quatro vagas permite manter os buffers nativos:
DC00–DC1F (32 IDs), DC24–DCE3 (32 registros de seis bytes),
DCFC–DD9B (32 registros de cinco bytes), DDCF–DDEE (classificação).
Cinco tabelas de oito entradas em $8B:FE60 substituem as referências
de stride seis; $85:C049 limita a oito grupos e $85:CA1C processa
todos os grupos. A ordenação e o desempate continuam nativos.
O sorteio usa temporariamente DC24–DC67; essa área é zerada logo após
copiar a lista para DC00. Não é necessário reservar WRAM adicional.

$85:D927 seleciona os dois primeiros pelo classificador existente,
redirecionado às posições do novo chaveamento. $85:D95B não insere
melhores terceiros. A troca aleatória do jogador na entrada das
oitavas ($85:B73D) foi suprimida para preservar o confronto sorteado.
O cruzamento candidato é A1/B2, C1/D2, E1/F2, G1/H2, B1/A2,
D1/C2, F1/E2, H1/G2. As eliminatórias usam o processamento original.

Validação Snes9x no projeto de 54 equipes com os quatro potes aprovados,
por fluxo nativo de menus. O Brasil enfrentou os outros três do grupo,
os 32 registros tiveram precisamente 1, 2 e 3 resultados nas rodadas
correspondentes, e o chaveamento reuniu duas equipes por grupo, sem
repetição. O adversário das oitavas coincidiu com o slot adjacente no
chaveamento; oitavas, quartas, semifinal e final foram processadas.
O campeão foi confirmado no slot nativo $7E:DDCE (ID 60, Brasil).
As partidas tiveram relógio acelerado e placar favorável simulado no
diagnóstico, sem alterações no tempo normal do jogo. A apresentação
final foi alcançada; retorno completo ao menu ainda não verificado.

`scripts/diagnostics/championship-build.mjs` + `championship_probe.py`
reproduzem o teste por pipe, sem gravar ROM. O protótipo permanece fora
do fluxo normal do Editor: ainda faltam a retomada de progresso,
a coexistência com o hook de elegibilidade da Liga Mundial (antiga
Megacopa), e testes de regressão/navegação visual. Não remover o aviso de
pendência enquanto esses pontos não forem tratados. A troca de nomes
mantém chaves, escopos e extensões antigas para compatibilidade.

### Integração das competições no fluxo normal (29/12/2026)

Esta atualização substitui o aviso de pendência da etapa anterior.
Os quatro potes e o formato da Liga Mundial continuam sendo os únicos
parâmetros de composição das duas competições. O Editor não cria telas
intermediárias na ROM. A geração normal aplica o runtime da Copa quando
os potes estiverem definidos; a opção de diagnóstico
`enableChampionshipRuntime:false` preserva o fluxo antigo para comparação.

A preparação nativa da senha restaura os IDs do chaveamento em
$83:F959/$83:F97F. As duas comparações antigas descartavam IDs ampliados
(como 102). O limite foi atualizado para a quantidade de equipes do
projeto, assim como as verificações de finalistas em $85:D5AC/$85:D5BB.
A retomada por bateria usa a área $70:1200 separada da Liga Mundial,
restaura o índice do grupo e o campo $1658, e chama as rotinas nativas
CF29/C249 (grupos) ou D756 (eliminatórias) sem refazer os resultados.

Validação por Snes9x, com o projeto de 54 equipes e turno único,
incluindo relógios acelerados e resultados controlados: 32 equipes
sorteadas, três rodadas de grupos, 16/8/4/2/1 equipes nas fases
eliminatórias, vitória na final, eliminação nas oitavas e encerramento
do modo. A retomada após a primeira rodada e após as oitavas conferiu
os registros e prosseguiu até a final vencida. A Liga Mundial atingiu
a rodada 53 com 27 partidas, classificou as 54 equipes e encerrou o
modo sem partida secreta adicional. A classificação foi comparada com
o modelo de referência. Não se trata de uma campanha jogada
manualmente; a compatibilidade em outros emuladores, a verificação
visual e a retomada em todos os pontos possíveis permanecem
experimentais. Nenhuma ROM de distribuição é produzida pelo diagnóstico.
