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

Os bytes são da cópia de trabalho. Não comprovam persistência. Os índices 0 e 11 são excluídos pelo código. O teste abrange um jogador de linha por versão. Não é preciso ativar por patch o atalho nativo. Os atalhos ficam somente como referência de compatibilidade.

O teclado fica em Opções → 選手名エディット, separado de Parâmetros. Seleção por equipe e por titular/reserva, com prévia do jogador. Confirmado no Japão o acesso ao campo, a troca de caracteres com A e a mudança de página com L/R. Há 20 páginas, com katakana nas primeiras e hiragana nas páginas 3 e 4. A legenda atribui a X o movimento do cursor do nome e a Y o espaço. A persistência foi confirmada no ensaio posterior abaixo. O limite visual e a tabela completa de caracteres seguem em estudo. Para o editor externo, reaproveitar a divisão titular/reserva e a prévia, mantendo a codificação específica de cada ROM.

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


## Fila e escolha das respostas de gol

O teste cpu registra a fila e os blocos $7E:3FE6–3FF5 e $17C0–17C5. Em fe-fila.log, cada linha Q inclui quadro, IDs já resolvidos e os dois blocos em hexadecimal. Os zeros aqui são esperas. O quadro 8431 mostra defesa, pergunta e resposta já enfileiradas. O 12062 mostra o balanço da partida. Os quadros 12515 e 17018 mostram os gols. Nas duas execuções a escolha já estava feita antes da pergunta.

O código em PC 36B5B consulta $0488 e $19D0. O caminho comum usa $3FE6. Os caminhos especiais alternam bits de $17B2 e podem retornar ao comum. Cada contador avança e volta a zero ao atingir o limite. Em 36CBE–36D7D, oito tabelas selecionam 28 entradas, algumas compartilhadas. fe-gols.csv segue os saltos curtos até RTL e lista as vozes, sem incluir as pausas. Gere com python scripts/fe_records.py "caminho da ROM japonesa".

| Quadro | $17B2 após o lance | Contador alterado | Resposta |
|---|---|---|---|
| 12515 | 0080 | 3FF4 de FFFF para 0 | 59, jogador livre |
| 17018 | 00A0 | 3FF0 de FFFF para 0 | 90, jogada característica |

O primeiro caminho testa a máscara 0400 em $19D0 e o bit baixo de $003A. O segundo testa 1000 em $19D0. São inferências pela rotina e pelos contadores. Ao final do quadro $19D0 já estava zerado. Ainda falta determinar quais ações físicas armam os bits e observar as outras variantes em jogo. Para pacotes sem comentarista, omitir 373, 259, a resposta e as esperas internas desse diálogo antes de enfileirar. Não apagar pausas compartilhadas com o lance anterior.

## Nomes salvos e leitura pré-ROM

Execute python scripts/fe_pad.py jp nameprobe. O teste altera o primeiro nome da Itália, confirma OK, usa B para acessar o menu superior, escolhe salvar com A e confirma com A. O jogo informa 19 equipes restantes. O teste envia 8192 bytes por pipe a um segundo processo, sem gravar arquivos de save. Na reabertura, o nome alterado reapareceu no teclado e na lista. Apenas 1FEA e 1FEB mudaram no boot. Não se atribui função a esses dois bytes ainda.

A tabela original em PC 3875D tem 36 ponteiros regulares little-endian. O primeiro vale 87B3 e aponta para PC 387B3. A SRAM contém os 36 ponteiros em 0100–0147. Ao salvar, o da Itália mudou para 0148. O novo registro começa com 03 03 03 2A 19 00 00 00. Os outros 19 nomes coincidiram byte a byte com a ROM. O segundo time manteve o ponteiro original 8853. A área de 20 blocos de 160 bytes projetada a partir de 0148 termina em 0DC7. Apenas o primeiro bloco foi exercitado. Os bytes 0DC8 e 0DC9 também mudaram ao salvar.

read_names em scripts/fe_records.py resolve a origem por equipe e retorna 20 registros brutos de oito bytes. É uma base para pré-visualizar as diferenças entre ROM e save. Não escreve no projeto, não traduz automaticamente a codificação japonesa e não pressupõe suporte no Deluxe.
