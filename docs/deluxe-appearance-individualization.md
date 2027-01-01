# Aparência individual — diagnóstico e primeira correção

## Situação verificada
O registro de jogador expõe quatro bits de tipo de cabelo e um bit de conjunto
de cores. Os jogadores de linha usam duas combinações de pele/cabelo por
equipe, compartilhadas entre os uniformes. A paleta inclui cinco tons de pele
e uma cor de cabelo; o goleiro tem configuração própria e quatro tons de pele.
O projeto de 30/12/2026 tem 60 equipes: 53 usam duas combinações e sete usam uma.
A leitura de CGRAM durante o início de uma partida confirmou oito conjuntos
OBJ de 16 entradas, já ocupados por cores do jogo. O primeiro conjunto capturado
coincidiu integralmente com a paleta titular da Argentina no projeto. A mera
expansão de ROM não amplia a quantidade de cores simultâneas do hardware.

## Correções desta etapa
- Ajustar os cinco tons da pele dos jogadores de linha; preservar os quatro
  tons do goleiro.
- Sincronizar pele/cabelo da combinação primária nos dois uniformes, mantendo
  as demais cores de cada uniforme.
- Informar a quantidade real de combinações em uso e recusar alteração inválida
  sem alegar que foi salva.

## Próxima etapa
1. Mapear atributos de paleta dos objetos por jogador, inclusive substitutos,
   goleiros, árbitros e outros objetos, em quadros de jogo normal e replay.
2. Separar identidade visual por jogador no projeto e na tabela de ROM, com
   migração dos projetos existentes. Não alterar as demais habilidades.
3. Prototipar alocação dinâmica de paletas por jogadores visíveis, reutilizando
   perfis idênticos. Medir custo de VBlank e situações com excesso de perfis
   simultâneos. Se a solução não reproduzir a escolha, não apresentar como
   suporte irrestrito: avaliar composição de sprites/corpo e cabeça ou outra
   estratégia de renderização antes da integração.
4. Testar os dois uniformes, todos os tipos de cabelo, goleiros, substituições,
   faltas, comemorações e replays; depois integrar ao Editor e à transferência
   parcial dos jogadores.

O SNES convencional usa RGB555 e oito paletas OBJ de 16 cores (uma entrada
transparente em cada uma). Escolher livremente cores no projeto não equivale
a garantir que 22 perfis únicos sejam exibidos simultaneamente. Nesta etapa
não foi criado um campo que apenas simula uma aparência não aplicada.

## Etapa seguinte — edição de tons e cabelos (31/12/2026)
- Sete tons base escolhidos manualmente, do muito claro rosado/dourado ao
  muito escuro, com gradações RGB555 de quatro (goleiro) ou cinco (linha)
  cores. Não há associação automática de pele com país ou identidade.
- O seletor de cor livre continua disponível. O compilador atual ainda exige
  no máximo duas combinações de pele/cabelo por equipe de jogadores de linha.
- Editor de pixels dos 15 tipos com sobreposição de cabelo (careca não tem
  sobreposição), 24 quadros de 8x8; transparente, lápis, borracha, preenchimento,
  conta-gotas, desfazer/refazer/restaurar. Os desenhos compartilhados são
  guardados em `changes.hairSpriteEdits`, transferidos no módulo jogadores
  e compilados nos tiles nativos ou nos atlas dos tipos 14/15.
- Os pixels podem usar cores diferentes da paleta do jogador, mas a segunda
  cor ainda não é independente das outras partes do sprite. Não alterar as
  cores do uniforme para simular uma segunda cor de cabelo. Todos os 15
  índices visíveis têm uso nos 560+ milhares de pixels dos corpos catalogados.
  Os retratos cinematográficos têm outro atlas e não usam automaticamente
  os 24 quadros de jogo.
- No projeto de 30/12 todos os 16 IDs de tipo estão em uso; 943 jogadores
  de linha usam o tipo 14. Por isso, não reaproveitar silenciosamente um
  ID existente para cadastrar um corte novo.
- Verificamos os bits 5–7 do byte de aparência nos 720 registros da base e
  1.200 registros visuais do projeto: todos zerados. Isso é uma pista para
  extensão de ID (por exemplo, 16–31 com um bit adicional), não prova de
  que são livres no motor. Antes de usar, rastrear todos os consumidores
  do byte; modificar seleção de sobreposição, tabelas de ponteiros, atlas,
  replays, prévia e retratos conjuntamente. Caso exista uso conflitante,
  preferir tabela externa de IDs. Não criar IDs de projeto sem leitor ativo.

## Prova de alocação dinâmica — 31/12/2026

### Correção de uma divergência real entre ROM e Editor
O loader do Deluxe usa a tabela 82:837C para pele (5 words; destino
A=20/28) e 82:83D2 para cabelo (1 word; destino A=22/2A).
O writer expandido estava invertendo as duas. Além disso, o leitor
de prévia sem catálogo ampliado apontava para tabelas diferentes.
Corrigimos os dois caminhos. O probe compara as 16 entradas de cada
uma das quatro paletas OBJ dos jogadores de linha, incluindo os
uniformes principal e reserva, com o catálogo do projeto. Resultado
Argentina x Inglaterra: 4/4 exatas nos dois sentidos de uniforme
(0,1 e 1,0), 8/8 no total.

### Mapeamento de hardware e rotina nativa
- OBJ 0/2: linha lado 1; OBJ 1/3: linha lado 2.
- OBJ 4/5: goleiros e números; OBJ 6: árbitro; OBJ 7: efeitos.
- OAM baixa: WRAM 7E:01E0..03DF lida em sentido inverso pelo DMA
  80:81FF. OAM alta: 7E:03E0..03FF; DMA 80:8214. O buffer produzido
  no quadro anterior coincide byte a byte com o OAM transferido.
- Entrada do renderer perto de 80:9536; no push em 80:9563 X contém
  a página do ator (0500..0F00, 1000..1A00). Os writes de atributo
  em 80:98E3, 80:9971, 80:99E4, 80:9A72 podem ser associados ao ator.
  O slot do ator está em página+68 e os índices de elenco em
  7E:3F90/3FA4. Não inferir identidade pela cor ou posição na tela.
- A fonte da transferência CGRAM é `$42` (2C00 durante jogo) e o
  bit 15 de `$40` solicita transferência no VBlank (80:81B5).
- Alguns objetos não jogadores usam paletas de linha. No quadro
  experimental havia um objeto adicional usando slot 0; mantivemos
  a paleta original 0, mesmo não sendo jogador.

### Prova de conceito em Snes9x
`src/core/deluxe-appearance-palette-plan.mjs` é o algoritmo de
planejamento, ainda não chamado pelo gerador da ROM. Agrupa por 15
cores efetivas, mantém alocações idênticas de quadros anteriores,
e rejeita explicitamente excesso de quatro perfis. Não modifica
atributos de números, goleiros ou árbitro. Não considera cores de
uniforme intercambiáveis.

`scripts/diagnostics/appearance-palette-probe.py` obteve:
- frame 4057: seis jogadores reconhecidos, 27 entradas OBJ
  remapeadas e uma entrada compartilhada nativa preservada;
- três perfis para o lado 1, um para o lado 2;
- três uploads de paletas, 544 bytes de OAM conferidos exatamente;
- 192 words de CGRAM restantes intactos.
O experimento de um quadro usou escritas de diagnóstico na WRAM e
deixou o DMA nativo transferir para a PPU. Não é uma implementação
autônoma dentro da ROM nem uma garantia de desempenho em toda a partida.

Reprodução: gerar o catálogo com `node scripts/diagnostics/appearance-palette-profile.mjs BASE PROJETO`,
e usar `appearance-palette-probe.py --core CORE --catalog CATALOGO`
com ROM compilada em stdin. Para `--experiment`, é necessário
o Snes9x diagnóstico que expõe `retro_camera_palette` e
`retro_camera_trace`; instrumentar CameraTraceWrite para acrescentar
`D=%04x X=%04x Y=%04x S=%04x` com Registers.D.W/X.W/Y.W/S.W.
`--oam-offset` é a diferença de offsets OAMData-CGDATA na estrutura
SPPU do mesmo build (2070 no binário local). Não presumir o offset
para outros binários. Sem `--experiment`, o probe não acessa OAM
nem altera paletas; a segunda execução inverte o bit de uniforme
no anúncio para validar a segunda combinação.

### Pendências antes de liberar a opção por jogador
1. Implementar leitor dos perfis individuais e identificação do
   ator na própria ROM. Usar a rotina de renderização e os buffers
   validados, não depender de APIs do emulador.
2. Aplicar o planejamento por quadro como unidade, incluindo
   objetos não jogadores que compartilham um dos slots 0..3.
3. Resolver a saturação: cinco ou mais perfis distintos em tela não
   cabem em quatro slots. Avaliar compactação de cores e remapeamento
   de tiles, separação de regiões ou outro método que não mude a
   identidade durante a partida. Não substituir cores sem autorização.
4. Medir custo CPU/VBlank, validar partidas/replay/substituições e
   só então retirar o limite nos campos do Editor.

## Prova autônoma no CPU do SNES (31/12/2026)

O script isolado `scripts/diagnostics/appearance-native-prototype.py`
aplica os hooks em uma cópia **em memória** de uma ROM já compilada a
partir do projeto. O gerador do Editor não o chama. O código 65c816
carrega duas novas combinações de pele/cabelo nos slots 2 e 3, copiando
as outras cores do uniforme do lado 1. O lado 2 usa o slot 1.
A atribuição é feita no renderer pelo índice real no elenco, não pela
posição em campo. Para a prova, o mapa fixo é 0/2/3, alternado por
índice de elenco; não são escolhas do projeto. Não há segunda cor de
cabelo. A assinatura dos cinco pontos alterados e a região livre
experimental são verificadas antes de executar.

Resultados (Snes9x diagnóstico, Argentina x Inglaterra, 80 quadros
amostrados de jogo por combinação de uniformes):
- 160 quadros amostrados, 1.714 entradas OBJ de jogadores identificadas;
  todas receberam o slot esperado.
- 12 quadros com três perfis simultâneos de um lado e um do outro.
- As quatro paletas permaneceram exatas em todos os quadros amostrados.
- 158/160 verificações OAM de 544 bytes coincidiram com o buffer
  anterior. Uma divergência por execução, ainda não investigada.
- 74 entradas visíveis não atribuídas a um ator conhecido usaram slots
  2/3 nas duas execuções. Ainda não é seguro modificar essas paletas em
  produção; podem corresponder a objetos compartilhados.
- A primeira execução não escreve na WRAM pelo host. A segunda só
  alterna os bits nativos do uniforme antes de iniciar a partida;
  nenhuma alteração de aparência é injetada pelo emulador.

Reprodução, com o catálogo e o core já descritos:
```sh
python scripts/diagnostics/appearance-native-prototype.py \
  --catalog CATALOGO --core CORE --oam-offset OFFSET_VERIFICADO \
  < ROM_COMPILADA
```

Não se trata de um alocador dinâmico completo. O hook é exclusivamente
diagnóstico: ainda é necessário confirmar a identidade dos objetos
restantes, o contrato de pilha do renderer, o custo VBlank, o caminho
das outras telas (incluindo replay), jogadores substituídos e
saturação de paletas. Não publicar essa ROM de diagnóstico nem habilitar
campos adicionais até que essas condições sejam satisfeitas.

### Expansão dos tipos de cabelo: orçamento de gráficos

O catálogo atual tem 857 corpos e 929 poses (922 com cabeça).
O atlas de corpo original tem 857 blocos distintos, 336.260 bytes;
o atlas Cascão tem 860 blocos distintos, 337.264 bytes (medição
da ROM de teste, sem contar as tabelas de ponteiros). A região
reservada aos dois atlas termina em PC 0x3DC000 e o último bloco
medido termina em 0x3CDCAC. Replicar um atlas de corpo por corte
adicional não cabe em 4 MiB para 16 novos cortes. Já os 24 quadros
8x8 4bpp de um novo cabelo ocupam apenas 768 bytes (12.288 bytes
para 16 cortes, sem tabelas). Portanto a solução deve reutilizar
corpos e compor as cabeças no caminho de cache/upload, ou estender a
sobreposição nativa sem herdar o limite de três titulares especiais.
Não foi alterado o limite de IDs da interface nesta etapa.

### Auditoria dos sprites não classificados

Com leitura de VRAM, OAM e configuração OBSEL pelo core diagnóstico,
66 das 74 entradas não classificadas dos slots 2/3 puderam ter suas
cores de tile examinadas em quadros com OAM coincidente. Dessas, 60
usavam pelo menos um índice de 1 a 6 (cabelo ou rampa de pele).
Portanto não basta presumir que esses objetos usam só cores de
uniforme. A análise adicional do trace associou 11 entradas por
execução a subobjetos nas páginas 0AA0/0AD0 (não às páginas alinhadas
dos atores), e outras 26 não tiveram write de atributo identificado
pelo trace. O próximo passo é mapear os subobjetos e a origem das
entradas restantes, inclusive aquelas que persistem entre quadros.

Para reproduzir a leitura de pixels, acrescentar
`--obj-offsets BASE SELECT SIZE` com os offsets, relativos a
CGDATA, dos campos OBJNameBase, OBJNameSelect e OBJSizeSelect de SPPU
(2052, 2054 e 2056 no build local; não usar cegamente com outro build).
A leitura de VRAM é feita apenas nos quadros de OAM coincidente.

## Remapeamento por ator e geometria de cabelo compactada

### Remapeamento anterior à montagem do OAM

A auditoria contínua recuperou a origem de entradas que não apareciam
no trace de quadros isolados. O renderer tem oito pontos de emissão de
atributos (quatro no caminho 88 e quatro no caminho 7E), e duas entradas
(80:9563/961A). Parte do OAM é montada na pilha, portanto não é seguro
executar JSL/PHA/PHX adicionais na emissão individual de cada tile.
A prova anterior também ignorava a possibilidade de o menu reutilizar
os endereços 1538/153A durante a partida. A nova auditoria usa o teste
`native_menu_state`, não a igualdade desses endereços com zero.

O novo script `scripts/diagnostics/appearance-actor-entry-prototype.py`
troca o atributo de paleta em $0F antes da montagem, com JML nos dois
caminhos e sem novos pushes no renderer. Usa temporariamente $FC para
recuperar X (o contrato de vida de $FC precisa ser validado antes da
integração). Conserva as paletas nativas 0, 1, 2; substitui somente a
3 para obter três perfis do lado 1 e um do lado 2, no confronto
diagnóstico Argentina x Inglaterra. Em especial, preserva o perfil
secundário usado pelos subobjetos 0AA0/0AD0 sem tentar atribuí-los
ao atleta da página 0A00. O perfil novo é fixo, não escolhido no
projeto; a segunda cor do cabelo não faz parte desta etapa.

Execução de 900 quadros consecutivos por combinação de uniformes:
- 1.800 quadros; 1.768 OAM coincidentes com o buffer anterior.
- 28.740 atributos de jogadores verificados nesses quadros,
  sem atribuição de paleta divergente.
- 358 quadros com os três perfis do lado 1 e um do lado 2.
- 428 atributos dos subobjetos 0AA0/0AD0 permaneceram no slot 2
  nativo. Nenhuma entrada do slot 3 ficou sem identificação nos
  quadros OAM coincidentes.
- O controle nativo teve 12 divergências OAM/buffer anterior,
  contra 32 do protótipo. Isso indica que a comparação também
  depende da temporização; a diferença de frequência permanece
  por explicar. O relógio do jogo progrediu de 1280 a 1097 no
  controle e de 1280 a 1109 no protótipo. Os controles e o
  andamento da partida divergem entre execuções, portanto esses
  valores não constituem uma medição isolada de custo CPU.
- 237/240 words fora do slot 3 eram idênticos na primeira
  captura após o início da partida; as três diferenças (253,
  254 e 255) pertencem à paleta de efeitos, cuja fase pode
  variar com o andamento. Não afirmar paridade desses índices
  antes de verificar no mesmo instante do carregador.
- A primeira execução de cada candidato não injeta alterações
  na WRAM; a segunda combinação alterna o uniforme antes do jogo.

O script retorna condição de diagnóstico não aprovado se houver
divergência na comparação das 240 cores iniciais, mesmo que as
atribuições por jogador estejam corretas. Não é a implementação
definitiva nem uma garantia de estabilidade. Reproduzir com

```sh
python scripts/diagnostics/appearance-actor-entry-prototype.py \
  --catalog CATALOGO --core CORE --oam-offset OFFSET_VERIFICADO \
  --frames 900 < ROM_COMPILADA
```

O planejador `planVisibleAppearance` agora aceita reservas explícitas
de slots físicos (terceiro argumento), inclusive quando dois slots
nativos têm cores idênticas. Assim é possível manter subobjetos
sem relocá-los e recusar saturação de maneira explícita. Ainda não
é chamado dinamicamente pelo motor.

### Cabelos: plano compartilhado de 40.159 bytes

`src/core/deluxe-hair-overlay-plan.mjs` calcula mapas de posicionamento
dos 64 pixels da cabeça diretamente nos endereços planares do corpo.
Conserva ordem de desenho, orientação, transparência, cabeçalhos de
tamanho e prioridade de sobreposição da composição existente.
Os mapas independem do tipo de cabelo e podem ser reaproveitados.
O teste calcula os mapas a partir da ROM local fornecida (não há
exportação de gráficos) e compara os bytes completos do corpo com a
composição de referência, usando dois padrões sintéticos por pose.

- 929 poses validadas byte a byte; 444 mapas distintos.
- 56.832 bytes de mapas brutos; compactação por trechos contíguos
  e diretório de offsets reduz a 23.226 bytes.
- 4.645 bytes estimados para descritores (5 bytes por pose).
- 12.288 bytes para 16 estilos adicionais × 24 frames × 32 bytes.
- Total estimado de dados: **40.159 bytes**, contra mais de 5 MiB
  caso fossem replicados 16 atlas de corpos completos.

É um orçamento de dados, não uma alocação definitiva na ROM. A sobra
aparente após o atlas existente está parcialmente ocupada por outros
recursos. A ROM do projeto possui intervalos em branco suficientes
para investigar a distribuição dos blocos, mas ainda é necessário
reservar bancos sem conflitos e respeitar os bancos F0–F3 não
acessíveis de forma confiável em alguns emuladores antigos.
Falta implementar o decodificador/compositor nativo no cache/upload
de gráficos, medir seu custo e testar os IDs 16–31 no jogo,
incluindo replays e cinematics. Não habilitar o campo de novos tipos
no Editor antes disso.

### Próximo ponto do compositor nativo

A inspeção do código compilado identifica os hooks de ponteiro de
corpo em PC 0x266FB e 0x26706, já encadeados com o wrapper da melhoria
do goleiro. A rotina que os consome monta dois registros consecutivos
de 10 bytes na fila de upload gráfico: fonte/banco, destino VRAM e
tamanho lido de cada bloco superior/inferior. Portanto o compositor
deve preparar os dados **antes** de enfileirar as duas metades e
manter o buffer de cada corpo válido até o DMA correspondente.
Um único buffer temporário imediatamente reutilizado pelo próximo
jogador não é suficiente. Esse ponto precisa de trace de consumo e
medição do máximo de blocos pendentes, plano de WRAM sem conflito e
teste com a melhoria do goleiro ativada. Ainda não foi alocada WRAM
para isso.

### Composição nativa: prova de CPU e DMA

O diagnóstico de 300 quadros da fila de objetos observou 702 metades de
corpo consumidas, até seis metades simultaneamente pendentes (três
atores), e nenhuma reutilização prematura do registro. A amostra
estática de WRAM de 600 quadros identificou áreas candidatas, mas
**não prova** que não sejam lidas por outros modos ou durante uma
transição.

Os scripts `scripts/diagnostics/hair-compositor-fixture.mjs` e
`scripts/diagnostics/hair-native-compositor-probe.py` fazem a prova
isolada: a CPU 65c816 copia o bloco de corpo para WRAM, combina a
cabeça sintética com os quatro planos de bits e redireciona os dois
DMAs originais. O resultado é lido diretamente da VRAM pelo emulador
instrumentado. Nenhuma escrita de gráficos pelo host durante a partida.
O hook é específico da compilação analisada e confirma o banco,
ponteiro, ator, pose e confronto antes de intervir. Os dois buffers
experimentais, cada um de 512 bytes, ficam em 7F:DB00 e 7F:EC00,
com área de trabalho em 7F:EE00–EE9F. Não são reservas de produção.

- Primeiro teste de um ator, dois padrões sintéticos, 900 quadros
  por padrão: 28 metades, 6.720 bytes iguais à referência.
- Segundo teste de dois atores, quatro poses, mapa bruto: 40 metades,
  9.440 bytes iguais à referência.
- Terceiro teste: decodificador nativo do mapa compactado, com trechos
  ascendentes e descendentes e opção de mapa bruto de 129 bytes.
  Quatro poses distintas; 40 metades, 9.472 bytes iguais à referência.
- Quarto teste: cabeças em 32 bytes por frame (dois índices de
  paleta por byte, formato nibble canônico), com reflexão horizontal e
  vertical feita na CPU. O modo de cobertura força os quatro sentidos
  e o fallback bruto, mantendo a referência de pixels. Em 900 quadros,
  40 metades e 9.472 bytes idênticos, verificados para todas as quatro
  poses. Em um quadro, os dois atores tiveram transferências verificadas
  juntas. Outras 24 metades foram rastreadas durante a entrada em campo
  (não comparadas byte a byte); quatro ainda pendentes na entrada
  foram consumidas e comparadas no primeiro quadro de teste. Nenhuma
  reutilização de buffer antes do DMA, transferência sem correspondência
  ou parte pendente no término. Relógio avançou de 1113 para 1093;
  isso não é benchmark de custo do compositor.

O teste evita distribuir ROM ou gráficos: o fixture contém a geometria
derivada dos arquivos locais e padrões sintéticos. Nunca versionar o
JSON gerado. Reproduzir somente com a ROM fornecida pelo usuário e
o core instrumentado de diagnóstico:

```sh
node scripts/diagnostics/hair-compositor-fixture.mjs \
  ROM_BASE ROM_COMPILADA 1 multi-coverage > /tmp/hair-fixture.json
python scripts/diagnostics/hair-native-compositor-probe.py \
  --fixture /tmp/hair-fixture.json --core CORE --compact --frames 900 \
  < ROM_COMPILADA
python -m unittest discover -s scripts/diagnostics -p 'test_hair_native_compositor.py'
```

A compactação nativa agora é comprovada para os casos isolados; os
32 bytes por frame continuam compatíveis com o orçamento de dados
do catálogo. Ainda não existe busca de descritor ou escolha de estilo
por atleta em tempo de execução, nem reserva de WRAM compartilhada
com capacidade para todos os atores. Os casos não exercitam todos
os replays, goleiros e cenas. Próximos pontos: identificar o momento
de leitura do ID do atleta (inclusive substituição), integrar lookup
de descritores e frames, reservar um pool de staging que respeite a
vida de cada DMA, medir o custo numa partida com todos os atletas
usando cabelos personalizados e testar as interações com paletas.
O recurso permanece indisponível na compilação de produção.

### Seleção nativa pela identidade do elenco (IDs 16–31)

A leitura da WRAM na partida confirmou os slots de linha: páginas
0600–0F00 (lado 1) e 1100–1A00 (lado 2), índice em `$68` da página.
Os índices 1–10 remetem às posições das duas listas de 20 registros
em 7E:3F90 e 7E:3FA4. As páginas 0500 e 1000 correspondem aos slots
de goleiro; não são tratadas como jogadores de linha. Os words de
equipe em 7E:0DA0/0EA0 contêm o índice multiplicado por dois.

O modo de diagnóstico `roster` acrescenta uma tabela externa de
1.200 bytes (60 × 20 registros) de IDs de cabelo, preservando o byte
nativo de aparência. 0xFF mantém a rota original; 16–31 selecionam
um dos 16 quadros canônicos sintéticos de 32 bytes do descritor em
teste. O hardware consulta a posição do elenco, valida o registro
(sem incluir goleiros), calcula equipe × 20 + registro, e usa o
resultado para escolher o quadro, sem o host escrever os gráficos.
Ainda há guardas de ator, pose, confronto e ponteiro específicas
do protótipo anterior; não constitui lookup geral de poses.

A auditoria de 4 execuções de 900 quadros cada, com o projeto de
30/12, verificou os dois lados. No quadro 60 de cada execução, o
host trocou **apenas** duas posições de cada lista de elenco (7↔12
e 9↔13); os registros ativos passaram a selecionar outros estilos.
É uma simulação controlada da mudança de identidade, não uma
substituição feita pelo menu, e não confere atualização dos demais
campos de um jogador substituído.

| IDs testados | Metades exatas | Bytes exatos |
| --- | ---: | ---: |
| 16–19 | 42 | 9.888 |
| 20–23 | 38 | 8.992 |
| 24–27 | 40 | 9.440 |
| 28–31 | 40 | 9.440 |
| Total | 160 | 37.760 |

Cada ID foi observado na VRAM; nenhum byte divergente e nenhum
erro de fila foi registrado. O campo de estilo é selecionado pela
CPU e a comparação usa a identidade do elenco capturada no fim
do quadro (a troca do teste é entre quadros). O teste não demonstra
que todos os modos usam a mesma tabela de escalação, nem que a
rotina nativa de substituição invalida imediatamente o cache dos
sprites. A tentativa mais tardia de troca (quadro 900) não chegou
a observar as duas novas identidades; por isso o roteiro usa a
janela de quadro 60, verificada em quatro execuções.

Reprodução com os mesmos arquivos locais (não versionar a saída):

```sh
for batch in 0 1 2 3; do
  node scripts/diagnostics/hair-compositor-fixture.mjs \
    ROM_BASE ROM_COMPILADA 1 roster "$batch" > /tmp/hair-roster.json
  python scripts/diagnostics/hair-native-compositor-probe.py \
    --fixture /tmp/hair-roster.json --core CORE --compact \
    --roster-swap --swap-frame 60 --frames 900 < ROM_COMPILADA
done
```

O core deve registrar D/X/Y/S nos eventos WRITE e os eventos ASSET
das transferências OBJ, como nas provas anteriores. Os 16 estilos
são padrões sintéticos diferenciados, não desenhos finais de
cortes. Nenhuma mudança à estrutura do arquivo de projeto ou ao
Editor nesta fase. Continuam pendentes o atlas genérico de poses
e frames, a reserva segura de WRAM (a tabela é de ROM, não de WRAM),
o teste com todos os jogadores, a substituição real e a integração
das paletas. A segunda cor independente continua fora do escopo.

### Compositor genérico e pool de DMA — prova ampliada

Os novos scripts `hair-generic-fixture.mjs` e `hair-generic-probe.py`
substituem os quatro casos fixos por uma consulta de descritor compartilhada.
São 922 poses com cabeça (as outras sete não têm sobreposição), 444 mapas,
16 estilos × 24 frames e uma tabela de 1.200 registros de elenco. O mesmo
código lê a pose atual, verifica os dois tamanhos do corpo nativo, consulta
a identidade do atleta, copia a base careca e aplica os pixels do frame
selecionado. As imagens dos novos estilos continuam sintéticas.

O pool experimental é de quatro blocos de 544 bytes em
7F:DB00, DD20, EB00 e ED20; suporta inclusive corpos de 516 bytes.
O trabalho síncrono usa 192 bytes em 7F:EF40–EFFF.
Antes de alocar, o compositor examina os registros anteriores ao
registro em construção da fila de DMA, verificando banco e ponteiro
de origem. Um buffer referenciado não é reutilizado. A fila observada
manteve até seis metades pendentes; os quatro endereços foram utilizados
em execuções distintas, não se observou ocupação simultânea dos quatro.
O diagnóstico recusa índices de fila fora do intervalo auditado ou
sem buffer livre e conserva a rota nativa. Isso é uma proteção
experimental, **não** um comportamento aceitável para o recurso final:
a escolha de cabelo não pode ser ignorada em silêncio.

A auditoria adicional de leitura/escrita CPU (script
`instrument-hair-scratch-core.py`, para uma cópia do core Snes9x
de diagnóstico já instrumentado) constatou acessos nativos ao
intervalo durante a inicialização e menus. Assim, o compositor agora
rejeita contextos de menus conhecidos, confronto divergente e páginas
não correspondentes aos jogadores de linha **antes de escrever na
área de trabalho**. Nos trechos de partida auditados não houve acesso
CPU estranho ao compositor e aos dois leitores nativos do cabeçalho
do corpo, nem acesso estranho a buffer pendente. O rastreamento CPU
não captura necessariamente todas as rotas internas de DMA/HDMA;
não certifica a área para todos os modos e transições.

Resultados do protótipo com a proteção de contexto ativa:

| Roteiro | Quadros | Poses distintas no roteiro | Metades exatas | Bytes exatos |
| --- | ---: | ---: | ---: | ---: |
| Uniformes iniciais | 1.800 | 198 | 2.252 | 467.936 |
| Uniformes alternados e rotação do pool | 1.800 | 204 | 2.770 | 577.248 |
| Controles direcionais sustentados | 2.400 | 186 | 2.745 | 574.336 |
| Total | 6.000 | — | 7.767 | 1.619.520 |

Nenhuma diferença de VRAM, transferência não identificada ou
reutilização prematura foi detectada. 103 metades foram sobrescritas
por transferências posteriores no mesmo quadro e não entraram na
comparação; seis metades permaneceram pendentes no fim de cada um
dos roteiros inicial e direcional (zero no alternativo). Uma solicitação
do roteiro alternativo retornou à rota nativa por exceder o intervalo
de fila permitido. O conjunto dos testes protegidos chegou a 16
dos 20 jogadores de linha, embora todos os 20 sejam elegíveis.
Uma versão anterior à proteção demonstrou 18 jogadores; não confundir
essa cobertura com a da versão final. Não foram validados goleiros,
substituição real, todas as cenas ou a velocidade em hardware.

O catálogo genérico usa 29.614 bytes para índice direto e descritores
(incluindo origem, tamanhos e frame), 22.336 de mapas, 12.288 de frames,
1.200 de elenco e 1.021 de código, além de 544 bytes de máscaras/tabelas.
Total de **67.003 bytes** de dados e código; a estimativa de 40.159
bytes anterior não incluía o índice direto e os campos de origem
necessários para esta prova. O índice pode ser reduzido em etapa futura.
As faixas ROM 258000, 380000, 388000 e 390000 são bancos que estavam
em branco na compilação auditada, com verificação integral antes de
instalar. Não estão alocados no pipeline de produção.

Reproduzir usando apenas arquivos locais:
```sh
node scripts/diagnostics/hair-generic-fixture.mjs ROM_BASE ROM_COMPILADA > /tmp/hair-generic.json
python scripts/diagnostics/hair-generic-probe.py --fixture /tmp/hair-generic.json \
  --core CORE --frames 1800 --require-scratch-audit < ROM_COMPILADA
python scripts/diagnostics/hair-generic-probe.py --fixture /tmp/hair-generic.json \
  --core CORE --frames 1800 --alternate-kits --rotate-pool 3 \
  --require-scratch-audit < ROM_COMPILADA
python scripts/diagnostics/hair-generic-probe.py --fixture /tmp/hair-generic.json \
  --core CORE --frames 2400 --movement --require-scratch-audit < ROM_COMPILADA
python -m unittest discover -s scripts/diagnostics -p 'test_hair*.py'
```
O core deve ser uma cópia já instrumentalizada com os eventos WRITE/ASSET;
execute `python scripts/diagnostics/instrument-hair-scratch-core.py DIRETORIO_CORE`
e recompile o libretro. A reprodução da instrumentação foi comparada byte
a byte aos arquivos-fonte do core usado nesses testes.

Próximos riscos a resolver: ampliar o intervalo de fila com prova de
vida dos buffers, eliminar a solicitação que retornou ao gráfico nativo,
auditar as transições e substituições, medir custo real de CPU e VBlank,
reduzir o custo das operações por pixel, integrar as paletas individuais
e os desenhos finais, e só então liberar os IDs no Editor. O projeto e
o compilador de produção não foram alterados.

### Otimização de CPU: transferência MVN e composição por trechos de linha

A instrumentação adicional em uma cópia do core
(`instrument-hair-timing-core.py`) mede o intervalo entre a entrada
CB:8000 e o retorno 84:E70E, somando os clocks de referência do SNES
através das mudanças de scanline. A medida inclui interrupções/DMA
ocorridos durante a chamada e não é uma contagem isolada de instruções
ou certificação em hardware. O relatório registra mediana por
ator/descritor para comparar as mesmas geometrias e os mesmos estilos
em trajetórias de jogo diferentes.

1. A cópia de corpo pode usar MVN via tabela de pequenas rotinas por
   banco de ROM, em vez de copiar uma word por iteração. Não modifica
   código durante a execução e preserva a fonte nativa até a fila
   receber o ponteiro composto.
2. A opção experimental `--compose-mode rows` divide mapas em trechos
   contíguos que não cruzam uma linha da cabeça nem um byte planar
   de destino. Os frames são preparados em duas orientações
   horizontais, com máscara de transparência e dois words de planos
   por linha. A CPU alinha as três words por deslocamento, aplica
   a máscara efetiva e modifica apenas os bits opacos do corpo.
   Mantém ordem de desenho, espelhamentos e os quatro planos.
3. O intervalo de fila pode examinar até 12 registros no roteiro de
   testes, em vez de oito, sem ampliar o número de buffers. O guard
   conserva a rota nativa caso um intervalo não auditado ou pool
   saturado seja atingido. A solicitação antiga além de 3250 não
   reapareceu nestes testes; o máximo efetivo foi 3246, portanto
   não há demonstração de que o caso anterior esteja definitivamente
   resolvido. Não habilitar a opção ao usuário até isso ser verificado.

Comparação de 1.200 quadros por implementação, uniformes iniciais e
tabela de estilos sintéticos idêntica:

| Cópia/compositor | Chamadas medidas | Mediana clocks de referência |
| --- | ---: | ---: |
| Words/pixels | 809 | 170.612 |
| MVN/pixels | 674 | 145.229 |
| MVN/linhas | 1.037 | 68.738 |

Comparação de medianas por ator/pose encontrado nas duas amostras:
232 pares em words/pixels vs MVN/pixels (redução mediana de 15,23%);
204 pares em words/pixels vs MVN/linhas (redução mediana de 58,98%);
211 pares em MVN/pixels vs MVN/linhas (redução mediana de 52,48%).
Uma chamada ainda pode custar dezenas de milhares de clocks; três
corpos no mesmo quadro podem ocupar parte substancial do orçamento.
Não afirmar fluidez integral ou ganho equivalente de FPS.

O modelo de referência por linhas coincidiu com a referência por
pixels nas **14.752** combinações (922 poses × 16 estilos),
com os gráficos locais do usuário e padrões de cabelo sintéticos.
Testes nativos da versão MVN/linhas:

| Roteiro | Quadros | Metades exatas | Bytes exatos |
| --- | ---: | ---: | ---: |
| Uniformes iniciais | 1.200 | 2.050 | 421.120 |
| Uniformes alternados | 1.800 | 2.680 | 557.760 |
| Controles direcionais sustentados | 2.400 | 4.144 | 863.744 |
| Total | 5.400 | 8.874 | 1.842.624 |

Nenhum erro de VRAM, vida de buffer ou acesso CPU estranho em partida;
nenhum retorno à rota nativa nos registros elegíveis observados.
146 metades sobrescritas no mesmo quadro foram excluídas; seis
pendentes no fim do roteiro direcional. Cobertura conjunta de 18
dos 20 jogadores de linha; páginas 1300/1400 não observadas na
versão otimizada. Goleiros, outros confrontos, casos de substituição
e todas as transições continuam não validados.

Custo de ROM da versão rápida: 1.570 bytes de código, 29.614
de descritores, 27.809 de mapas por trechos, 36.864 de frames
planares (duas orientações), 1.200 de elenco; total **97.057 bytes**.
É um compromisso tempo/espaço na prova; os dois bancos de frames
e os demais intervalos continuam reservas apenas de diagnóstico.
WRAM de staging e trabalho permanece inalterada. O projeto e
o compilador de produção permanecem intactos.

Reprodução, após preparar o fixture genérico:
```sh
python scripts/diagnostics/instrument-hair-timing-core.py DIRETORIO_CORE
# Recompilar o core já instrumentado para ler a fila e o scratch.
python scripts/diagnostics/hair-generic-probe.py --fixture /tmp/hair-generic.json \
  --core CORE --verify-row-catalog < ROM_COMPILADA
python scripts/diagnostics/hair-generic-probe.py --fixture /tmp/hair-generic.json \
  --core CORE --frames 1200 --copy-mode mvn --compose-mode rows \
  --queue-records 12 --require-timing --require-scratch-audit < ROM_COMPILADA
# Repetir com --frames 1800 --alternate-kits --rotate-pool 3
# e --frames 2400 --movement.
```
