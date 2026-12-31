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
