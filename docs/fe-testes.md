# Fighting Eleven e Deluxe | Testes no Snes9x

## Reprodução

Use Python 3.11 x64 e Snes9x Libretro x64 no Windows. Aponte FE_CORE para a DLL local confiável e FE_ROMS para a pasta das ROMs. Em uma pasta de trabalho, o script gera um PNG jp.png ou usa.png no diretório pai. Não carrega nem grava saves. Os CRCs são verificados antes da emulação. Os tempos dependem da versão do núcleo.

    python scripts/fe_pad.py jp pad
    python scripts/fe_pad.py usa pad
    python scripts/fe_pad.py jp names
    python scripts/fe_pad.py jp control
    python scripts/fe_pad.py jp match
    python scripts/fe_pad.py jp cpu

## Editor

Open Game → tela de pré-jogo → パラメーター ou Edit Player Skills → segundo titular. Pressione SELECT junto ao botão indicado. Testes com os times iniciais, sem patches. Valores hexadecimais no registro de sete bytes em $7E:3E0A. O teste confere o registro inteiro depois de cada comando.

| Ação | Itália JP | Brasil USA |
|---|---|---|
| SELECT + L, paleta em +6 | 01 → 11 | 11 → 01 |
| SELECT + R, cabelo em +6 | 11 → 12 | 01 → 02 |
| SELECT + X, posição em +4 | 28 → 38 | 38 → 48 |

Os bytes são da cópia de trabalho. Não comprovam persistência. Os índices 0 e 11 são excluídos pelo código. O teste abrange um jogador de linha por versão. Não é preciso ativar por patch o atalho nativo. Um eventual suporte a sete tons precisa substituir o XOR e respeitar os campos vizinhos.

O teclado fica em Opções → 選手名エディット, separado de Parâmetros. Seleção por equipe e por titular/reserva, com prévia do jogador. Confirmado no Japão o acesso ao campo, a troca de caracteres com A e a mudança de página com L/R. Há 20 páginas, com katakana nas primeiras e hiragana nas páginas 3 e 4. A legenda atribui a X o movimento do cursor do nome e a Y o espaço. O ensaio não confirmou persistência, limites de caracteres nem tabela completa. Para o editor externo, reaproveitar a divisão titular/reserva e a prévia, mantendo a codificação específica de cada ROM.

## Eventos e vozes

O monitor lê $7E:1D08 uma vez por quadro e imprime mudanças de ID, $1D2E, $14A0 e $1900. Pode perder repetições do mesmo ID. O estado de memória indica despacho, não a conclusão da reprodução. Os temas são paráfrases por escuta e a atribuição de voz é aproximada.

| Contexto | IDs em ordem | Evidência |
|---|---|---|
| Título | 40, 41 | quadros 322 e 420 |
| Apresentação diurna CPU × CPU | 467, 469, 570 | quadros 1594, 1625 e 1714. Saudação, narrador e comentarista |
| Início do primeiro tempo | 339, 287 | quadros 1951 e 1988 em match e control |
| Lados e seleções | 24, 150, 426, 156 | quadros 2078 a 2263 nos dois testes. Esquerda, Itália, direita, Inglaterra |
| Recuperação, chute e defesa | 264, 332, 370 | quadros 3266, 3327 e 3382 em match. Associação por escuta e sequência |
| Tempo decorrido | 448 | quadro 5629 em cpu, anúncio de um minuto |

O ID 570 não apareceu na sequência curta com START antecipado. Não atribuir a diferença exclusivamente ao modo CPU, pois os tempos de controle também mudaram.

## Despacho

No PC 359CB, a saudação depende de $1E5C igual a 2, que troca o deslocamento 0435 pelo 0438. Seguem 043B e 0582 (ID 570). Em 3589B, $1E56 ou $17C4 diferente de zero bloqueia a inclusão normal. A fila em $14A0 tem 24 palavras e tamanho em bytes em $17A2. Quando cheia, o escritor usa o último slot. PC 37460 desloca os itens. O índice da fila é um deslocamento em bytes na tabela de registros de três bytes a partir de PC 9264. Há entradas de espera, inclusive 1653 decimal com ID zero. Não remover todas as entradas com ID zero ao adaptar.

O [catálogo](fe-jp-catalogo.csv) liga cada ID ao primeiro ID que compartilha seu endereço e aos deslocamentos decimais encontrados. A [escuta](fe-escuta.csv) usa ! para possível comentário e ? para possível pergunta. Os [98 locais candidatos](fe-chamadas.csv) são ocorrências de A9 com operando compatível com a tabela no intervalo 359CB–3745F. Podem incluir dados, trechos inalcançáveis ou operandos de outra instrução. Não enumeram chamadas indiretas. Um tema como boa defesa não prova por si só a condição que seleciona a frase.

Para uma opção sem comentarista, filtrar antes de inserir o bloco opcional, incluindo a pergunta que depende da resposta. Preservar os tempos das demais falas. Nenhum código de jogo foi alterado.

## Diálogos registrados em CPU × CPU

O arquivo fe-cpu.log contém quadro, entrada ou duração da espera e as quatro leituras de memória na ordem indicada acima. Os quadros são contados desde o boot.

| Sequência observada | IDs | Quadros |
|---|---|---|
| Passe à direita, comentário sobre decisão, cruzamento | 472 → 91 → 340 | 8060–8290 |
| Cabeçada, defesa, pergunta sobre o chute e avaliação de que foi frontal | 409 → 366 → 435 → 1 → 99 | 8378–8654 |
| Balanço parcial e resposta sobre a condição das duas equipes | 323 → 565 → 556 | 12079–12213 |
| Primeiro gol, pergunta, jogador livre e replay | 341 → 373 → 259 → 59 → 324 → 384 | 12999–13363 |
| Ampliação do placar, mesma pergunta, jogada característica e replay | 359 → 373 → 259 → 90 → 324 → 384 | 17418–17820 |

Os IDs 373 e 259 compõem a pergunta. 324 é um fragmento curto ainda sem identificação segura. As sequências estabelecem contexto e ordem, não o predicado exato nem aleatoriedade. Um placar de 2 a 0 foi anunciado depois com 476, 478, 150 e 436.
