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
